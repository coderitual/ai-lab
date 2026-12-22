// The frame: surfaces into a thin G-buffer, lamps and sun over it, reflections and lit air, then film.
// docs/engine.md walks through it. Nothing here knows what game it draws.

import { Program, Texture, Target } from './gl.js';
import { perspective, invM, mulM, ortho, frustum, boxVisible, frameLook, clamp } from './math.js';
import { LightGrid, T_SPOT, T_RECT } from './lights.js';
import { VS_FULL, MATHS, OCTA } from './glsl.js';
import * as P from './passes.js';
import { VS_SOLID, VS_DEPTH, FS_DEPTH } from './solid.js';

/**
 * What each quality tier draws.
 *   scale     size of the picture against the canvas          px        most pixels it may have
 *   shadow    edge of the shadow atlas                        taps      samples per shadow
 *   ao        directions and steps of the occlusion, 0: none  ssr       steps of the screen reflections, 0: none
 *   halo      samples per lamp halo                           shaft     steps of the sun's shafts, 0: none
 *   haze      how many pictures' worth of halos may overlap
 *   blur      motion blur samples                             bloom     levels of the glow
 *   far       how far small things are drawn (a factor)       probe     edge of a light probe
 */
export const TIERS = {
  low: {
    px: 0.62e6,
    shadow: 1024,
    taps: 4,
    ao: 0,
    ssr: 0,
    halo: 4,
    haze: 10,
    shaft: 0,
    blur: 0,
    bloom: 5,
    far: 0.6,
    probe: 32,
    dpr: 1.25,
  },
  medium: {
    px: 1.0e6,
    shadow: 2048,
    taps: 5,
    ao: [2, 3],
    ssr: 18,
    halo: 5,
    haze: 26,
    shaft: 6,
    blur: 7,
    bloom: 6,
    far: 0.85,
    probe: 64,
    dpr: 2,
  },
  high: {
    px: 2.1e6,
    shadow: 4096,
    taps: 8,
    ao: [2, 5],
    ssr: 32,
    halo: 8,
    haze: 80,
    shaft: 12,
    blur: 12,
    bloom: 6,
    far: 1,
    probe: 64,
    dpr: 2,
  },
};

const HALTON = Array.from({ length: 16 }, (_, i) => {
  const h = (n, b) => {
    let r = 0,
      f = 1;
    while (n > 0) {
      f /= b;
      r += f * (n % b);
      n = Math.floor(n / b);
    }
    return r;
  };
  return [h(i + 1, 2) - 0.5, h(i + 1, 3) - 0.5];
});

const PROBE_MIPS = 5;

export class Renderer {
  /**
   * @param {{gl: WebGL2RenderingContext, caps: object}} ctx
   * @param {{tier: 'low'|'medium'|'high', surfaces: Record<string, {fs: string, skin?: boolean, bind?: Function, cull?: boolean, vs?: string}>, probes?: number}} o
   */
  constructor(ctx, o) {
    this.ctx = ctx;
    this.gl = ctx.gl;
    this.tier = { ...TIERS[o.tier], ...(o.override || {}) };
    this.name = o.tier;
    this.frameNo = 0;
    this.good = false; // is the history worth anything
    // 1: without mirrored pictures and motion blur; 2: without soft shade too, and fewer halos; small things nearer by
    this.lite = 0;
    this.ubo = this.gl.createBuffer();
    this.uf = new Float32Array(16 * 6 + 4 * 9);
    this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, this.ubo);
    this.gl.bufferData(this.gl.UNIFORM_BUFFER, this.uf.byteLength, this.gl.DYNAMIC_DRAW);
    this.gl.bindBufferBase(this.gl.UNIFORM_BUFFER, 0, this.ubo);
    this.empty = this.gl.createVertexArray();
    this.grid = new LightGrid(ctx);
    this.stats = { draws: 0, tris: 0, lamps: 0, halos: 0 };
    this.vp = new Float32Array(16);
    this.prevVP = null;
    this.buildPrograms(o.surfaces);
    this.buildShadow();
    this.buildProbes(o.probes || 1);
    this.sky = null;
  }

  // ---------------------------------------------------------------- programs

  buildPrograms(surfaces) {
    const gl = this.gl,
      t = this.tier;
    const full = (name, fs, d = {}) => new Program(gl, name, VS_FULL, fs, d);
    const sh = { SH_TAPS: t.taps, SPOT_SHADOWS: true, PROBE_MIPS, PROBE_SIZE: `${t.probe}.0` };
    const ao = !!t.ao,
      ssr = !!t.ssr;
    this.p = {
      linz: full('linz', P.FS_LINZ),
      light: full('light', P.FS_LIGHT, { ...sh, USE_AO: ao }),
      lightP: ao ? full('light for probes', P.FS_LIGHT, { ...sh, SH_TAPS: 2 }) : null,
      compose: full('compose', P.FS_COMPOSE, { ...sh, USE_AO: ao, USE_SSR: ssr }),
      composeP: ao || ssr ? full('compose for probes', P.FS_COMPOSE, sh) : null,
      copy: full('copy', P.FS_COPY),
      halo: new Program(gl, 'halo', P.VS_HALO, P.FS_HALO.replace('in vec2 vUV;', P.HALO_HELP + 'in vec2 vUV;'), {
        ...sh,
        HALO_STEPS: t.halo,
        HALO_SHADOW: true,
      }),
      taa: full('taa', P.FS_TAA),
      down: full('down', P.FS_DOWN),
      up: full('up', P.FS_UP),
      final: full('final', P.FS_FINAL),
      octa: full('probe', FS_OCTA, { PROBE_SIZE: `${t.probe}.0` }),
      irr: full('irradiance', FS_IRR),
      depth: new Program(gl, 'depth', VS_DEPTH, FS_DEPTH, { STATIC: true }),
      depthD: new Program(gl, 'depth moving', VS_DEPTH, FS_DEPTH),
      depthS: new Program(gl, 'depth skin', VS_DEPTH, FS_DEPTH, { SKIN: true }),
    };
    if (ao) {
      this.p.ao = full('ao', P.FS_AO, { AO_DIRS: t.ao[0], AO_STEPS: t.ao[1] });
      this.p.aoblur = full('ao blur', P.FS_AOBLUR);
    }
    if (ssr) {
      this.p.ssr = full('ssr', P.FS_SSR, { SSR_STEPS: t.ssr });
      this.p.ssrblur = full('ssr blur', P.FS_SSRBLUR);
    }
    if (t.shaft) this.p.shaft = full('shaft', P.FS_SHAFT, { ...sh, SHAFT_STEPS: t.shaft });
    if (t.blur) this.p.blur = full('motion blur', P.FS_MBLUR, { BLUR_TAPS: t.blur });
    this.s = {};
    for (const k in surfaces) {
      const u = surfaces[k];
      const e = { def: u };
      if (u.skin) e.dyn = new Program(gl, k, u.vs || VS_SOLID, u.fs, { SKIN: true, ...(u.defines || {}) });
      else {
        e.st = new Program(gl, k, u.vs || VS_SOLID, u.fs, { STATIC: true, ...(u.defines || {}) });
        if (u.moving) e.dyn = new Program(gl, k + ' moving', u.vs || VS_SOLID, u.fs, u.defines || {});
      }
      this.s[k] = e;
    }
  }

  /** Every program, for the loading line. */
  programs() {
    const all = Object.values(this.p).filter(Boolean);
    for (const e of Object.values(this.s)) for (const q of [e.st, e.dyn]) if (q) all.push(q);
    return all;
  }

  // ---------------------------------------------------------------- targets

  resize(cw, ch, scale = 1) {
    this.cw = cw;
    this.ch = ch;
    const k = Math.min(1, Math.sqrt(this.tier.px / (cw * ch))) * scale;
    const w = Math.max(64, Math.round((cw * k) / 2) * 2),
      h = Math.max(64, Math.round((ch * k) / 2) * 2);
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    for (const q of this.owned || []) q.free();
    this.owned = [];
    const { ctx } = this;
    const T = (o) => {
      const t = new Texture(ctx, o);
      this.owned.push(t);
      return t;
    };
    const F = (o) => {
      const t = new Target(ctx, o);
      this.owned.push(t);
      return t;
    };
    const hw = w >> 1,
      hh = h >> 1;
    const t = (this.t = {
      g0: T({ w, h, format: 'rgba8', filter: 'linear' }),
      g1: T({ w, h, format: 'rgb10', filter: 'linear' }),
      g2: T({ w, h, format: 'rgba16f', filter: 'nearest' }),
      g3: T({ w, h, format: 'rg16f', filter: 'linear' }),
      depth: T({ w, h, format: 'depth', filter: 'nearest' }),
      lit: T({ w, h, format: 'rgba16f' }),
      scene: T({ w, h, format: 'rgba16f' }),
      h0: T({ w, h, format: 'rgba16f' }),
      h1: T({ w, h, format: 'rgba16f' }),
      linz: T({ w: hw, h: hh, format: 'r32f', filter: 'nearest' }),
      vol: T({ w: hw, h: hh, format: 'rgba16f' }),
    });
    const f = (this.f = {
      g: F({ color: [t.g0, t.g1, t.g2, t.g3], depth: t.depth }),
      lit: F({ color: [t.lit] }),
      scene: F({ color: [t.scene] }),
      sceneD: F({ color: [t.scene], depth: t.depth }),
      h0: F({ color: [t.h0] }),
      h1: F({ color: [t.h1] }),
      linz: F({ color: [t.linz] }),
      vol: F({ color: [t.vol] }),
    });
    if (this.tier.ao) {
      t.ao0 = T({ w: hw, h: hh, format: 'rg16f' });
      t.ao1 = T({ w: hw, h: hh, format: 'rg16f' });
      f.ao0 = F({ color: [t.ao0] });
      f.ao1 = F({ color: [t.ao1] });
    }
    if (this.tier.ssr) {
      t.ssr = T({ w: hw, h: hh, format: 'rgba16f' });
      f.ssr = F({ color: [t.ssr] });
      t.ssr0 = T({ w: hw, h: hh, format: 'rgba16f' });
      f.ssr0 = F({ color: [t.ssr0] });
      t.litm = T({ w: hw, h: hh, format: 'rgba16f', mips: Math.min(6, 1 + Math.floor(Math.log2(Math.min(hw, hh)))) });
      f.litm = F({ color: [t.litm] });
    }
    if (this.tier.blur) {
      t.mb = T({ w, h, format: 'rgba16f' });
      f.mb = F({ color: [t.mb] });
    }
    this.bloom = [];
    let bw = hw,
      bh = hh;
    for (let i = 0; i < this.tier.bloom && Math.min(bw, bh) >= 4; i++) {
      const tex = T({ w: bw, h: bh, format: 'rgba16f' });
      this.bloom.push({ tex, fb: F({ color: [tex] }) });
      bw >>= 1;
      bh >>= 1;
    }
    this.good = false;
  }

  buildShadow() {
    const s = this.tier.shadow;
    this.shadowTex = new Texture(this.ctx, { w: s, h: s, format: 'depth', compare: true });
    this.shadowFb = new Target(this.ctx, { depth: this.shadowTex });
    this.sunM = new Float32Array(48);
    this.spM = new Float32Array(16 * 8);
    this.sunT = new Float32Array([0, 0, 0.5, 0.5, 0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0.5]);
    this.spT = new Float32Array(32);
    this.sunR = new Float32Array([16, 55, 190, 0.02]);
  }

  buildProbes(n) {
    const s = this.tier.probe,
      { ctx } = this;
    this.probeTex = new Texture(ctx, { w: s, h: s, layers: n, format: 'rgba16f', mips: PROBE_MIPS });
    this.irrTex = new Texture(ctx, { w: 16, h: 16, layers: n, format: 'rgba16f' });
    this.probeFb = [];
    this.irrFb = [];
    this.probeCount = n;
    this.prPos = new Float32Array(32).fill(-1);
    this.prBox = new Float32Array(32);
    this.prMid = new Float32Array(32);
    const T = (o) => new Texture(ctx, o);
    const fs = Math.max(32, s);
    const g = [
      T({ w: fs, h: fs, format: 'rgba8', filter: 'linear' }),
      T({ w: fs, h: fs, format: 'rgb10' }),
      T({ w: fs, h: fs, format: 'rgba16f' }),
      T({ w: fs, h: fs, format: 'rg16f' }),
    ];
    const depth = T({ w: fs, h: fs, format: 'depth', filter: 'nearest' });
    const lit = T({ w: fs, h: fs, format: 'rgba16f' }),
      vol = T({ w: fs >> 1, h: fs >> 1, format: 'rgba16f' }),
      linz = T({ w: fs >> 1, h: fs >> 1, format: 'r32f', filter: 'nearest' });
    const atlas = T({ w: fs * 3, h: fs * 2, format: 'rgba16f' });
    this.pr = {
      size: fs,
      g,
      depth,
      lit,
      vol,
      linz,
      atlas,
      fg: new Target(ctx, { color: g, depth }),
      flit: new Target(ctx, { color: [lit] }),
      fvol: new Target(ctx, { color: [vol] }),
      flinz: new Target(ctx, { color: [linz] }),
      fatlas: new Target(ctx, { color: [atlas] }),
    };
  }

  // ---------------------------------------------------------------- one frame

  /** Works out the camera's matrices. cam: {frame, fov (radians, top to bottom), near, far} */
  aim(cam, w, h, jitter) {
    const c =
      this.c ||
      (this.c = {
        view: new Float32Array(16),
        proj: new Float32Array(16),
        projJ: new Float32Array(16),
        vp: new Float32Array(16),
        vpj: new Float32Array(16),
        inv: new Float32Array(16),
      });
    invM(cam.frame, c.view);
    perspective(cam.fov, w / h, cam.near, cam.far, c.proj);
    c.projJ.set(c.proj);
    c.projJ[8] += (jitter[0] * 2) / w;
    c.projJ[9] += (jitter[1] * 2) / h;
    mulM(c.proj, c.view, c.vp);
    mulM(c.projJ, c.view, c.vpj);
    invM(c.vpj, c.inv);
    c.pos = [cam.frame[12], cam.frame[13], cam.frame[14]];
    c.near = cam.near;
    c.far = cam.far;
    return c;
  }

  writeFrame(c, prevVP, env, w, h, jit, time, o = {}) {
    const u = this.uf,
      gl = this.gl;
    u.set(c.view, 0);
    u.set(c.projJ, 16);
    u.set(c.vpj, 32);
    u.set(c.inv, 48);
    u.set(c.vp, 64);
    u.set(prevVP, 80);
    const s = env.sun,
      f = env.fog;
    u.set([...c.pos, time, w, h, 1 / w, 1 / h, jit[0] / w, jit[1] / h, f.near || 0, env.skySeen ?? 1], 96);
    u.set([...s.dir, s.on, s.color[0], s.color[1], s.color[2], s.soft ?? 1], 108);
    u.set([f.density, f.falloff, f.base, o.noHalo ? 0 : f.halo, f.room[0], f.room[1], f.room[2], f.roomMix], 116);
    u.set([env.wet, c.near, c.far, this.frameNo, env.exposure, env.room ?? 0, env.glow ?? 1, env.skyLight ?? 1], 124);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, u);
  }

  /** One triangle over the whole picture. */
  quad() {
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  setShadowUniforms(p) {
    const gl = this.gl;
    if (!p.loc.uSpM && !p.loc.uSunM) return p;
    p.tex('tShadow', this.shadowTex);
    if (p.loc.uSunM) gl.uniformMatrix4fv(p.loc.uSunM, false, this.sunM);
    p.v4('uSunT', this.sunT).v4('uSunR', this.sunR);
    if (p.loc.uSpM) gl.uniformMatrix4fv(p.loc.uSpM, false, this.spM);
    p.v4('uSpT', this.spT);
    return p;
  }
  setProbeUniforms(p) {
    p.tex('tProbe', this.probeTex).tex('tIrr', this.irrTex).tex('tSky', this.sky);
    p.v4('uPrPos', this.prPos)
      .v4('uPrBox', this.prBox)
      .v4('uPrMid', this.prMid)
      .f('uPrGain', this.probeGain ?? 1, 0, 0, 0);
    return p;
  }
  setLightUniforms(p) {
    p.tex('tLights', this.grid.tex).tex('tCells', this.grid.cellTex).tex('tList', this.grid.listTex);
    p.f('uGrid', this.grid.k, 0.5, 0, 0);
    return p;
  }

  /** Draws everything solid that the camera can see. */
  drawSolids(scene, c, far = 1, probe = false) {
    const gl = this.gl,
      pl = frustum(c.vpj),
      e = c.pos,
      mask = scene.mask;
    const lists = {};
    const add = (it, moving) => {
      const k = it.surf + (moving ? '*' : '');
      (lists[k] || (lists[k] = [])).push(it);
    };
    for (const it of scene.chunks) {
      if (!(it.zones & mask) || (probe && it.noProbe)) continue;
      const b = it.box;
      if (it.far) {
        const dx = Math.max(b[0] - e[0], 0, e[0] - b[3]),
          dy = Math.max(b[1] - e[1], 0, e[1] - b[4]),
          dz = Math.max(b[2] - e[2], 0, e[2] - b[5]);
        if (dx * dx + dy * dy + dz * dz > (it.far * far) ** 2) continue;
      }
      if (boxVisible(pl, b)) add(it, false);
    }
    for (const it of scene.movers) {
      if (it.hidden || !(it.zones & mask) || (probe && it.noProbe)) continue;
      const m = it.model,
        r = it.radius,
        x = m[12],
        y = m[13] + (it.cy || 0),
        z = m[14];
      if (it.far && Math.hypot(x - e[0], z - e[2]) > it.far * (it.lod ? 1 : far)) continue;
      if (it.min && Math.hypot(x - e[0], z - e[2]) < it.min) continue;
      if (boxVisible(pl, [x - r, y - r, z - r, x + r, y + r, z + r])) add(it, true);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    for (const k in lists) {
      const moving = k.endsWith('*'),
        s = this.s[moving ? k.slice(0, -1) : k];
      const p = (moving ? s.dyn : s.st).use();
      if (s.def.bind) s.def.bind(p, this);
      if (s.def.cull === false) gl.disable(gl.CULL_FACE);
      for (const it of lists[k]) {
        if (moving) {
          p.m4('uModel', it.model).m4('uModel0', it.prev || it.model);
          if (it.bones) p.v4('uBones', it.bones).v4('uBones0', it.bones0 || it.bones);
          if (it.tune) it.tune(p);
        }
        it.mesh.draw();
        this.stats.draws++;
        this.stats.tris += it.mesh.count / 3;
      }
      if (s.def.cull === false) gl.enable(gl.CULL_FACE);
    }
  }

  /** Shadow maps: three nested boxes for the sun, a tile for each lamp chosen to cast. */
  drawShadows(scene, c, env, lights) {
    const gl = this.gl,
      S = this.tier.shadow,
      sun = env.sun.on > 0;
    this.shadowFb.bind(0, 0, S, S);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2.2, 4);
    const draw = (m, x, y, s, eye, reach, minSize) => {
      gl.viewport(x, y, s, s);
      const pl = frustum(m);
      const vis = (b) => boxVisible(pl, b);
      let p = this.p.depth.use();
      p.m4('uLight', m);
      for (const it of scene.chunks) {
        if (!(it.zones & scene.mask) || it.cast === false) continue;
        if (it.far && minSize > 1) continue;
        if (reach && !near(it.box, eye, reach)) continue;
        if (vis(it.box)) {
          it.mesh.draw();
          this.stats.draws++;
        }
      }
      for (const skin of [false, true]) {
        p = (skin ? this.p.depthS : this.p.depthD).use();
        p.m4('uLight', m);
        for (const it of scene.movers) {
          if (
            it.hidden ||
            it.cast === false ||
            !(it.zones & scene.mask) ||
            !!it.bones !== skin ||
            (it.lod && it.lod > 1)
          )
            continue;
          const r = it.radius,
            q = it.model,
            cy = q[13] + (it.cy || 0),
            b = [q[12] - r, cy - r, q[14] - r, q[12] + r, cy + r, q[14] + r];
          if (reach && !near(b, eye, reach)) continue;
          if (!vis(b)) continue;
          p.m4('uModel', q);
          if (skin) p.v4('uBones', it.bones);
          it.mesh.draw();
          this.stats.draws++;
        }
      }
    };
    if (sun) {
      const half = S / 2,
        ends = [this.sunR[0], this.sunR[1], this.sunR[2]];
      const fwd = [-c.view[2], -c.view[6], -c.view[10]];
      const tx = 1 / c.proj[0],
        ty = 1 / c.proj[5];
      let a = 0.1;
      for (let i = 0; i < 3; i++) {
        const b = ends[i];
        // the ball round this slice of the view
        const k2 = tx * tx + ty * ty,
          mid = Math.min(b, 0.5 * (a + b) * (1 + k2)),
          r = Math.ceil(Math.sqrt((b - mid) ** 2 + b * b * k2) * 4) / 4;
        const ctr = [c.pos[0] + fwd[0] * mid, c.pos[1] + fwd[1] * mid, c.pos[2] + fwd[2] * mid];
        const view = invM(frameLook(env.sun.dir, [0, 0, 0]));
        const px = (2 * r) / half;
        let lx = view[0] * ctr[0] + view[4] * ctr[1] + view[8] * ctr[2],
          ly = view[1] * ctr[0] + view[5] * ctr[1] + view[9] * ctr[2];
        const lz = view[2] * ctr[0] + view[6] * ctr[1] + view[10] * ctr[2];
        lx = Math.round(lx / px) * px;
        ly = Math.round(ly / px) * px;
        const m = mulM(ortho(lx - r, lx + r, ly - r, ly + r, -lz - 420, -lz + r + 60), view);
        this.sunM.set(m, i * 16);
        if (i === 0) this.sunR[3] = px;
        draw(m, (i % 2) * half, (i >> 1) * half, half, null, 0, i);
        a = b;
      }
    }
    // lamps: the nearest few that ask for it
    const q = S / 4,
      tiles = [
        [2, 2],
        [3, 2],
        [2, 3],
        [3, 3],
      ];
    if (!sun) tiles.push([0, 0], [1, 0], [0, 1], [1, 1]);
    const want = [];
    for (const l of lights) {
      l.slot = -1;
      if (!l.shadow || l.off || l.type !== T_SPOT) continue;
      const d = Math.hypot(l.pos[0] - c.pos[0], l.pos[1] - c.pos[1], l.pos[2] - c.pos[2]);
      if (d > l.range + 30) continue;
      want.push([d / Math.sqrt(l.shadow === true ? 1 : l.shadow), l]);
    }
    want.sort((a, b) => a[0] - b[0]);
    want.slice(0, tiles.length).forEach(([, l], i) => {
      const [x, y] = tiles[i];
      l.slot = i;
      const up = Math.abs(l.dir[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
      const view = invM(frameLook(l.pos, [l.pos[0] + l.dir[0], l.pos[1] + l.dir[1], l.pos[2] + l.dir[2]], up));
      const m = mulM(perspective(Math.min(2.7, l.outer * 2 + 0.06), 1, l.near || 0.12, l.range), view);
      this.spM.set(m, i * 16);
      this.spT.set([x / 4, y / 4, 0.25, 0.25], i * 4);
      draw(m, x * q, y * q, q, l.pos, l.range, 0);
    });
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  /** Chooses the light probes that matter round the camera. */
  pickProbes(probes, pos, mask) {
    const near = [];
    for (const q of probes || []) {
      if (!q.done || !(q.zones & mask)) continue;
      const d = Math.max(0, ...[0, 1, 2].map((k) => Math.abs(pos[k] - q.mid[k]) - q.half[k]));
      near.push([d, q]);
    }
    near.sort((a, b) => a[0] - b[0]);
    this.prPos.fill(-1);
    near.slice(0, P.PROBES).forEach(([, q], i) => {
      this.prPos.set([...q.pos, q.layer], i * 4);
      this.prBox.set([...q.half, q.soft || 3], i * 4);
      this.prMid.set([...q.mid, q.bend ? 1 : 0], i * 4);
    });
  }

  /** Light in the air round the lamps, the brightest first until the room for it is used up. */
  halos(c, linz, fb, first) {
    const gl = this.gl;
    fb.bind();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    first?.(); // the sun's shafts go under them
    const p = this.p.halo.use();
    this.setShadowUniforms(p);
    p.tex('tLinZ', linz);
    gl.bindVertexArray(this.empty);
    const pr = c.projJ,
      list = [];
    let n = 0;
    for (const o of this.grid.shown) {
      const l = o.l;
      if (!l.halo) continue;
      const r = l.range * 0.85;
      const z = o.z;
      if (z < -r) continue;
      let box = [0, 0, 1, 1];
      if (z > r * 1.05) {
        const f = (s, q, sh) => [
          (s * q) / z - (r * q * 1.08) / (z - r) - sh,
          (s * q) / z + (r * q * 1.08) / (z - r) - sh,
        ];
        const [x0, x1] = f(o.x, pr[0], pr[8]),
          [y0, y1] = f(o.y, pr[5], pr[9]);
        box = [x0, y0, x1, y1].map((q) => clamp(q * 0.5 + 0.5));
        if (box[2] <= box[0] || box[3] <= box[1]) continue;
      }
      const area = (box[2] - box[0]) * (box[3] - box[1]),
        lit = (l.color[0] + l.color[1] + l.color[2]) * l.halo;
      list.push({ l, r, box, area, worth: lit / Math.max(1, o.d * o.d) / (area + 0.02) });
    }
    // the ones that show least for the room they take are left out first, fading as they go
    const room = this.tier.haze * (this.lite > 1 ? 0.4 : 1);
    let used = 0;
    list.sort((a, b) => b.worth - a.worth);
    for (const { l, r, box, area } of list) {
      used += area;
      if (used > room) break;
      const dir = l.dir || [0, -1, 0],
        spot = l.type === T_SPOT || l.type === T_RECT;
      const co = l.type === T_RECT ? -0.1 : spot ? Math.cos(l.outer) : -1,
        ci = l.type === T_RECT ? 0.9 : Math.cos(l.inner ?? 0.5);
      const k =
        l.halo * (l.type === T_RECT ? 0.7 : 1) * (l.steady ? 1 : this.lampGain) * clamp((1 - used / room) * 5);
      p.f('uBox', ...box)
        .f('uL0', ...l.pos, r)
        .f('uL1', l.color[0] * k, l.color[1] * k, l.color[2] * k, 0)
        .f('uL2', ...dir, co)
        .f('uL3', 1 / Math.max(1e-3, ci - co), l.slot ?? -1, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      n++;
    }
    gl.disable(gl.BLEND);
    this.stats.halos = n;
  }

  /**
   * @param {{chunks: any[], movers: any[], mask: number, probes?: any[], lights: any[], after?: Function}} scene
   * @param {{frame: Float32Array, fov: number, near: number, far: number}} cam
   * @param {object} env what the air, the sun and the film are like here
   * @param {{time: number, shutter?: number, cut?: boolean, blend?: number}} o
   */
  render(scene, cam, env, o) {
    const gl = this.gl,
      { w, h, t, f, tier } = this;
    this.stats.draws = this.stats.tris = 0;
    if (o.cut) this.good = false;
    const jit = HALTON[this.frameNo % HALTON.length];
    const c = this.aim(cam, w, h, jit);
    const prev = this.prevVP && !o.cut ? this.prevVP : c.vp;
    const lights = scene.lights;
    this.drawShadows(scene, c, env, lights);
    this.writeFrame(c, prev, env, w, h, jit, o.time);
    this.pickProbes(scene.probes, c.pos, scene.mask);

    // surfaces
    f.g.bind();
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0.5, 0]);
    gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 3, [0, 0, 0, 0]);
    gl.depthMask(true);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
    this.drawSolids(scene, c, tier.far * (1 - 0.16 * this.lite));

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    f.linz.fresh();
    this.p.linz.use().tex('gDepth', t.depth);
    this.quad();
    const ao = tier.ao && this.lite < 2,
      ssr = tier.ssr && this.lite < 1,
      blur = tier.blur && this.lite < 1;
    for (const [has, on, k, v] of [
      [tier.ao, ao, 'ao0', 1],
      [tier.ssr, ssr, 'ssr', 0],
    ])
      if (has && !on && this.blank?.[k] !== t[k]) {
        f[k].bind();
        gl.clearBufferfv(gl.COLOR, 0, [v, v, v, v]);
        (this.blank ||= {})[k] = t[k];
      }
    if (ao) {
      if (this.blank) this.blank.ao0 = null;
      f.ao0.fresh();
      this.p.ao
        .use()
        .tex('tLinZ', t.linz)
        .tex('g1', t.g1)
        .f('uAo', env.aoRadius || 1.4, env.aoPower || 1.5, 0, 0);
      this.quad();
      for (const [dst, src, d] of [
        [f.ao1, t.ao0, [1 / t.ao0.w, 0]],
        [f.ao0, t.ao1, [0, 1 / t.ao0.h]],
      ]) {
        dst.fresh();
        this.p.aoblur.use().tex('tAo', src).f('uDir', d[0], d[1], 0, 0);
        this.quad();
      }
    }

    // light
    this.lampGain = env.lamps ?? 1;
    this.stats.lamps = this.grid.build(lights, { view: c.view, proj: c.projJ, pos: c.pos }, 220, this.lampGain);
    f.lit.fresh();
    let p = this.p.light.use();
    p.tex('g0', t.g0).tex('g1', t.g1).tex('g2', t.g2).tex('gDepth', t.depth).tex('tAo', t.ao0);
    this.setShadowUniforms(this.setLightUniforms(this.setProbeUniforms(p)));
    this.quad();

    if (ssr) {
      if (this.blank) this.blank.ssr = null;
      f.litm.fresh();
      this.p.copy.use().tex('tSrc', t.lit).f('uLod', 0);
      this.quad();
      t.litm.mipmap();
      f.ssr0.fresh();
      this.p.ssr.use().tex('tLinZ', t.linz).tex('g0', t.g0).tex('g1', t.g1).tex('tLit', t.litm);
      this.quad();
      f.ssr.fresh();
      this.p.ssrblur.use().tex('tSrc', t.ssr0).tex('tLinZ', t.linz).tex('g0', t.g0).tex('g1', t.g1);
      this.quad();
    }

    // lit air
    this.halos(c, t.linz, f.vol, () => {
      if (tier.shaft && env.sun.on > 0) {
        this.setShadowUniforms(this.p.shaft.use().tex('tLinZ', t.linz));
        this.quad();
      }
    });

    // all of it together
    f.scene.fresh();
    p = this.p.compose.use();
    p.tex('g0', t.g0)
      .tex('g1', t.g1)
      .tex('g2', t.g2)
      .tex('gDepth', t.depth)
      .tex('tLit', t.lit)
      .tex('tVol', t.vol)
      .tex('tLinZ', t.linz)
      .tex('tAo', t.ao0)
      .tex('tSsr', t.ssr)
      .f('uDisc', ...(env.sun.disc || [0, 0, 0, 0]));
    this.setProbeUniforms(p);
    this.quad();

    if (scene.after) {
      f.sceneD.bind();
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      scene.after(this, c);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
    }

    // steady it
    const odd = this.frameNo & 1,
      now = odd ? 'h1' : 'h0',
      was = odd ? 'h0' : 'h1';
    f[now].fresh();
    this.p.taa
      .use()
      .tex('tCur', t.scene)
      .tex('tHist', t[was])
      .tex('g3', t.g3)
      .tex('gDepth', t.depth)
      .f('uTaa', o.blend || 0.085, this.good ? 1 : 0, 0, 0);
    this.quad();
    let src = t[now];
    this.good = true;

    if (blur && o.shutter) {
      f.mb.fresh();
      this.p.blur
        .use()
        .tex('tSrc', src)
        .tex('g3', t.g3)
        .tex('gDepth', t.depth)
        .tex('tLinZ', t.linz)
        .f('uBlur', o.shutter, 0.06, 0, 0);
      this.quad();
      src = t.mb;
    }

    // glow
    let from = src,
      fw = w,
      fh = h;
    this.bloom.forEach((b, i) => {
      b.fb.fresh();
      this.p.down
        .use()
        .tex('tSrc', from)
        .f('uPx', 1 / fw, 1 / fh, i === 0 ? 1 : 0, 0);
      this.quad();
      from = b.tex;
      fw = b.tex.w;
      fh = b.tex.h;
    });
    const small = this.bloom[this.bloom.length - 1].tex;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
    for (let i = this.bloom.length - 2; i >= 0; i--) {
      const b = this.bloom[i],
        a = this.bloom[i + 1];
      b.fb.bind();
      const k = env.grade.spread ?? 0.62;
      this.p.up
        .use()
        .tex('tSrc', a.tex)
        .f('uPx', 1 / a.tex.w, 1 / a.tex.h, k, 1 - k);
      this.quad();
    }
    gl.disable(gl.BLEND);

    // film
    const g = env.grade;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.cw, this.ch);
    p = this.p.final.use().tex('tSrc', src).tex('tBloom', this.bloom[0].tex).tex('tSmall', small);
    p.f('uOut', this.cw, this.ch, g.sharp ?? 0.5, g.fringe ?? 0.012).f(
      'uLens',
      g.bloom,
      g.halation,
      g.vignette,
      g.grain,
    );
    p.f('uTone', g.contrast, g.sat, g.auto, g.key)
      .f('uShad', ...g.shad, 0)
      .f('uMid', ...(g.mid || [1, 1, 1]), 0)
      .f('uHigh', ...g.high, 0);
    this.quad();

    if (!this.prevVP) this.prevVP = new Float32Array(16);
    this.prevVP.set(c.vp);
    this.frameNo++;
  }

  // ---------------------------------------------------------------- light probes

  /** Looks at the scene in six directions from q.pos and keeps it, blurred for every roughness. */
  bakeProbe(scene, q, env, time = 0) {
    const gl = this.gl,
      r = this.pr,
      s = r.size;
    const dirs = [
      [
        [1, 0, 0],
        [0, 1, 0],
      ],
      [
        [-1, 0, 0],
        [0, 1, 0],
      ],
      [
        [0, 1, 0],
        [0, 0, 1],
      ],
      [
        [0, -1, 0],
        [0, 0, -1],
      ],
      [
        [0, 0, 1],
        [0, 1, 0],
      ],
      [
        [0, 0, -1],
        [0, 1, 0],
      ],
    ];
    const keep = this.stats;
    this.stats = { draws: 0, tris: 0 };
    const lights = scene.lights;
    if (!q.passes) q.passes = 0;
    // earlier bounces of its neighbours are allowed in; its own old picture too
    this.pickProbes(scene.probes, q.pos, scene.mask);
    let shadowed = false;
    dirs.forEach(([d, up], i) => {
      const cam = {
        frame: frameLook(q.pos, [q.pos[0] + d[0], q.pos[1] + d[1], q.pos[2] + d[2]], up),
        fov: Math.PI / 2,
        near: 0.08,
        far: 1500,
      };
      const c = this.aim(cam, s, s, [0, 0]);
      if (!shadowed) {
        const was = this.sunR.slice();
        this.sunR.set([30, 80, 200, 0]);
        this.drawShadows(scene, { ...c, proj: perspective(2.4, 1, 0.1, 100) }, env, lights);
        shadowed = true;
        this.probeR = this.sunR.slice();
        this.sunR.set(was);
      }
      const sr = this.sunR.slice();
      this.sunR.set(this.probeR);
      this.writeFrame(c, c.vp, env, s, s, [0, 0], time, { noHalo: true });
      r.fg.bind();
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
      gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0.5, 0]);
      gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 3, [0, 0, 0, 0]);
      gl.depthMask(true);
      gl.clearBufferfv(gl.DEPTH, 0, [1]);
      this.drawSolids(scene, c, 0.6, true);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      r.flinz.bind();
      this.p.linz.use().tex('gDepth', r.depth);
      this.quad();
      r.fvol.bind();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.grid.build(lights, { view: c.view, proj: c.projJ, pos: c.pos }, 220, env.lamps ?? 1);
      r.flit.bind();
      let p = (this.p.lightP || this.p.light).use();
      p.tex('g0', r.g[0]).tex('g1', r.g[1]).tex('g2', r.g[2]).tex('gDepth', r.depth);
      this.setShadowUniforms(this.setLightUniforms(this.setProbeUniforms(p)));
      this.quad();
      r.fatlas.bind((i % 3) * s, ((i / 3) | 0) * s, s, s);
      p = (this.p.composeP || this.p.compose).use();
      p.tex('g0', r.g[0])
        .tex('g1', r.g[1])
        .tex('g2', r.g[2])
        .tex('gDepth', r.depth)
        .tex('tLit', r.lit)
        .tex('tVol', r.vol)
        .tex('tLinZ', r.linz);
      this.setProbeUniforms(p);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor((i % 3) * s, ((i / 3) | 0) * s, s, s);
      this.quad();
      gl.disable(gl.SCISSOR_TEST);
      this.sunR.set(sr);
    });
    for (let m = 0; m < PROBE_MIPS; m++) {
      const key = q.layer * 16 + m;
      const fb =
        this.probeFb[key] ||
        (this.probeFb[key] = new Target(this.ctx, { color: [this.probeTex], layer: q.layer, level: m }));
      fb.bind();
      this.p.octa
        .use()
        .tex('tAtlas', r.atlas)
        .f('uP', m / (PROBE_MIPS - 1), m === 0 ? 1 : 24, m, 0);
      this.quad();
    }
    const fb =
      this.irrFb[q.layer] || (this.irrFb[q.layer] = new Target(this.ctx, { color: [this.irrTex], layer: q.layer }));
    fb.bind();
    // reads a level of the same probe that no framebuffer is bound to
    this.p.irr.use().tex('tProbe', this.probeTex).f('uP', q.layer, 2, 0, 0);
    this.quad();
    q.done = true;
    q.passes++;
    this.stats = keep;
  }
}

const near = (b, e, r) => {
  const dx = Math.max(b[0] - e[0], 0, e[0] - b[3]),
    dy = Math.max(b[1] - e[1], 0, e[1] - b[4]),
    dz = Math.max(b[2] - e[2], 0, e[2] - b[5]);
  return dx * dx + dy * dy + dz * dz < r * r;
};

/** Six faces to an octahedral picture, blurred to a roughness (uP.x) with uP.y samples. */
const FS_OCTA =
  MATHS +
  OCTA +
  /* glsl */ `
in vec2 vUV; uniform sampler2D tAtlas; uniform vec4 uP; out vec4 o;
vec3 face(vec3 d){ // the same six cameras as bakeProbe
  vec3 a=abs(d); vec2 u; float f, m;
  if(a.x>=a.y&&a.x>=a.z){ m=a.x; if(d.x>0.0){f=0.0;u=vec2(d.z,d.y);}else{f=1.0;u=vec2(-d.z,d.y);} }
  else if(a.y>=a.z){ m=a.y; if(d.y>0.0){f=2.0;u=vec2(d.x,d.z)*vec2(1.0,1.0);}else{f=3.0;u=vec2(d.x,-d.z);} }
  else { m=a.z; if(d.z>0.0){f=4.0;u=vec2(-d.x,d.y);}else{f=5.0;u=vec2(d.x,d.y);} }
  u=u/m*0.5+0.5; float h=0.5/PROBE_SIZE; u=clamp(u,h,1.0-h);
  return min(textureLod(tAtlas,(u+vec2(mod(f,3.0),floor(f/3.0)))/vec2(3.0,2.0),0.0).rgb, vec3(60.0));
}
void main(){
  vec3 N=unocta(vUV); if(uP.y<1.5){ o=vec4(face(N),1); return; }
  float a=uP.x*uP.x; vec3 T=normalize(abs(N.y)<0.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))), B=cross(N,T);
  vec3 s=vec3(0); float w=0.0; int n=int(uP.y);
  for(int i=0;i<n;i++){
    float u=(float(i)+0.5)/uP.y, v=fract(float(i)*0.61803399+0.13);
    float c=sqrt((1.0-u)/(1.0+(a*a-1.0)*u)), si=sqrt(1.0-c*c);
    vec3 H=T*(si*cos(v*6.28318))+B*(si*sin(v*6.28318))+N*c, L=reflect(-N,H); float nl=dot(N,L);
    if(nl>0.0){ vec3 q=face(L); s+=q*nl; w+=nl; }
  }
  o=vec4(s/max(w,1e-3),1);
}`;
/** The light a surface facing each way gets from a probe: every texel of a small level, weighted by its angle. */
const FS_IRR =
  MATHS +
  OCTA +
  /* glsl */ `
in vec2 vUV; uniform sampler2DArray tProbe; uniform vec4 uP; out vec4 o;
void main(){
  vec3 N=unocta(clamp((vUV-0.0625)/0.875,0.0,1.0)); vec3 s=vec3(0); float w=0.0;
  ivec2 sz=textureSize(tProbe,int(uP.y)).xy;
  for(int y=0;y<sz.y;y++) for(int x=0;x<sz.x;x++){
    vec2 u=(vec2(x,y)+0.5)/vec2(sz); vec3 d=unocta(u); vec2 e=u*2.0-1.0; vec3 q=vec3(e.x,1.0-abs(e.x)-abs(e.y),e.y);
    float c=max(dot(N,d),0.0)*pow(dot(q,q),-1.5); s+=texelFetch(tProbe,ivec3(x,y,int(uP.x)),int(uP.y)).rgb*c; w+=c;
  }
  o=vec4(s/max(w,1e-4),1); }`;
