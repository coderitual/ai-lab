// What is seen of the game: the camera, the air of the place, the lamps that matter, everyone on stage, and the
// picture itself. Reads the game, never changes it.

import { Fx } from '../assets/fx.js';
import { airAt } from '../assets/air.js';
import { KIT } from '../assets/kitroom.js';
import { PLAN } from '../assets/kilnhouse.js';
import { DOCK } from '../assets/dock.js';
import { SPOT } from '../assets/quay.js';
import { LIGHT } from '../assets/kit.js';
import { Z } from '../assets/World.js';
import { clamp, lerp, damp, smooth, frameLook, DEG } from '../engine/math.js';
import { T_POINT } from '../engine/lights.js';

const lum = (c) => c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07;
/** The title's shots of the ride: eye and aim, back, right and up of the bike in metres; how wide; for how long. */
const SHOTS = [
  { eye: [6.4, 1.6, 1.35], aim: [-5, -1.1, 1.25], fov: 44, t: 9 },
  { eye: [-5.2, -2.3, 0.75], aim: [0, -0.75, 1.05], fov: 34, t: 7 },
  { eye: [2.0, 3.4, 1.7], aim: [-1.0, -1.0, 1.0], fov: 46, t: 7 },
  { eye: [9.5, -1.5, 5.6], aim: [-14, -2.2, 1.5], fov: 50, t: 8 },
];

/** What stands on the turntable: from how far it is seen at least, where its middle is, the lens; its width, height. */
const KIT_VIEW = {
  coat: { d: 4.4, y: 0.98, f: 30, w: 1.2, h: 2.15 },
  bike: { d: 4.6, y: 0.72, f: 34, w: 2.35, h: 1.7 },
  tool: { d: 3.6, y: 1.15, f: 26, w: 1.2, h: 1.1 },
  box: { d: 3.0, y: 1.0, f: 24, w: 1.05, h: 0.95 },
  vials: { d: 3.0, y: 1.05, f: 24, w: 1.05, h: 0.95 },
};

export class Show {
  constructor(o) {
    Object.assign(this, o); // ctx, R, world, ring, sky, cast, game
    this.fx = new Fx(this.ctx);
    this.scene = {
      chunks: this.world.chunks,
      movers: this.cast.movers,
      mask: Z.CITY | Z.QUAY,
      probes: this.world.probes,
      lights: [],
      after: (R) => this.fx.draw(R),
    };
    this.photo = null; // a staged camera, for stills
    this.places = [];
    this.cutNext = true;
    this.toBake = null;
    this.kitTurn = 0.5;
    this.kitRoom = [0.1, 0.96]; // from where to where, of the picture's height, the kit's sheet leaves room
    this.spin = 0;
    this.shotAt = -1;
    this.flicks = this.world.lights
      .filter((l) => l.flick)
      .map((l) => ({ l, base: l.color.slice(), kind: l.flick, seed: l.pos[0] * 1.7 + l.pos[2] }));
    this.hitLamp = this.cast.lamp({
      type: T_POINT,
      pos: [0, 0, 0],
      color: [1, 1, 1],
      range: 7,
      halo: 0.8,
      size: 0.1,
      zones: 0xffff,
      off: true,
    });
    this.hitT = 0;
    this.stageAir();
  }

  // ---------------------------------------------------------------- steam, spray, splinters

  stageAir() {
    const q = this.game.frames.quay,
      d = this.game.frames.dock,
      V = this.fx.vents,
      steam = [0.3, 0.26, 0.22],
      cold = [0.1, 0.14, 0.16];
    const hx = SPOT.hedda[0]; // the pots at Hedda's
    for (const x of [hx - 1.2, hx + 0.4, hx + 2.0])
      V.push({
        at: q.to(x, 1.45, 34.9),
        zone: Z.QUAY,
        n: 7,
        rise: 1.8,
        spread: 0.3,
        size: [0.18, 0.75],
        life: 3.2,
        col: [0.55, 0.36, 0.2],
        a: 0.22,
      });
    for (const [x, z] of [
      [-30, 6.6],
      [14, 6.6],
      [-22.6, 11.3],
      [4.5, 16.6],
    ])
      V.push({
        at: q.to(x, 1.05, z),
        zone: Z.QUAY,
        n: 6,
        rise: 1.7,
        spread: 0.7,
        size: [0.16, 0.7],
        life: 3.6,
        col: steam,
        a: 0.16,
      });
    for (const [x, z] of [
      [-8.5, 13.8],
      [21.8, 19.6],
      [-33, 19.8],
      [35, 5.2],
    ])
      V.push({
        at: q.to(x, 0.05, z),
        zone: Z.QUAY,
        n: 9,
        rise: 2.6,
        spread: 0.5,
        size: [0.25, 1.5],
        life: 4.6,
        col: [0.16, 0.15, 0.15],
        a: 0.2,
        drift: [0.5, 0.3],
      });
    for (let i = 0; i < 7; i++)
      V.push({
        at: q.to(-34 + i * 11, -1.2, 23.8),
        zone: Z.QUAY,
        n: 5,
        rise: 0.8,
        spread: 7,
        size: [1.2, 2.6],
        life: 9,
        col: cold,
        a: 0.07,
        drift: [1.4, 0],
      });
    for (let i = 0; i < 9; i++)
      V.push({
        at: d.to((i % 3) * 2.4 - 2.4, DOCK.water + 0.1, 4 + i * 4.4),
        zone: Z.DOCK,
        n: 4,
        rise: 0.7,
        spread: 3,
        size: [0.9, 2.4],
        life: 8,
        col: [0.05, 0.12, 0.13],
        a: 0.1,
        drift: [0.4, 0.4],
      });
    // steam from the road's drains, for the ride
    for (let i = 0; i < 26; i++) {
      const s = 980 + i * 41,
        p = this.ring.point(s, i % 2 ? 7.0 : -5.6, 0.05);
      V.push({
        at: p,
        zone: Z.CITY,
        n: 7,
        rise: 3.4,
        spread: 0.6,
        size: [0.3, 2.2],
        life: 4.2,
        col: [0.13, 0.12, 0.13],
        a: 0.16,
        drift: [0.9, 0.5],
        ride: true,
      });
    }
    const L = DOCK.L - 0.62; // the lock gate leaks
    this.jets = [
      [0.02, 3.1, 0.2, 9],
      [-1.9, 1.5, 0.35, 7],
      [2.3, 2.3, -0.4, 7],
      [0.02, 0.6, 0.1, 8],
      [-3.1, 2.9, 0.4, 6],
    ].map(([x, y, v, n]) => {
      const a = d.to(x, y, L),
        b = d.dir ? d.dir(v, 0.4, -1.7) : [0, 0, 0];
      return { at: a, v: b, n, life: 0.75, fan: 0.5 };
    });
  }

  // ---------------------------------------------------------------- the camera

  view() {
    const g = this.game;
    if (g.menu === 'kit') return this.kitCamera();
    if (this.photo) return this.photoCamera(this.photo);
    if (g.mode === 'title') {
      let t = g.shot % SHOTS.reduce((a, s) => a + s.t, 0),
        i = 0;
      while (t > SHOTS[i].t) t -= SHOTS[i++].t;
      if (i !== this.shotAt) {
        this.shotAt = i;
        this.cutNext = true;
      }
      const s = SHOTS[i],
        k = t / s.t - 0.5;
      return this.photoCamera({ ...s, eye: [s.eye[0] + k * 0.8, s.eye[1] * (1 + k * 0.12), s.eye[2] + k * 0.12] });
    }
    if (g.mode === 'ride') return g.chase.camera(g.bike);
    const cam = g.eyes.camera(g.walker);
    if (g.sit > 0.001) {
      // down on the cushions by the window
      const k = smooth(0, 1, g.sit),
        K = g.frames.kiln,
        p = K.to(15.95, PLAN.window + 0.045, 1.42);
      const e = cam.eye.map((v, i) => lerp(v, p[i], k));
      return {
        ...cam,
        frame: frameLook(e, [e[0] + cam.dir[0], e[1] + cam.dir[1], e[2] + cam.dir[2]]),
        eye: e,
        fov: lerp(cam.fov, 58 * DEG, k),
      };
    }
    if (g.talk) {
      // closer to whoever speaks, a little to one side
      const k = smooth(0, 1, g.talk.k),
        p = g.talk.who.p,
        dx = cam.eye[0] - p[0],
        dz = cam.eye[2] - p[2],
        l = Math.hypot(dx, dz) || 1,
        r = Math.min(l, 1.12),
        face = [p[0], p[1] + 1.55, p[2]];
      const e = [p[0] + (dx / l) * r - (dz / l) * 0.24, p[1] + 1.6, p[2] + (dz / l) * r + (dx / l) * 0.24],
        at = [face[0] + (dz / l) * 0.1, face[1] - 0.02, face[2] - (dx / l) * 0.1];
      const E = cam.eye.map((v, i) => lerp(v, e[i], k)),
        A = [0, 1, 2].map((i) => lerp(cam.eye[i] + cam.dir[i] * l, at[i], k));
      return { ...cam, frame: frameLook(E, A), eye: E, fov: lerp(cam.fov, 40 * DEG, k) };
    }
    return cam;
  }
  /** A camera placed about the bike: back, right, up in metres; or anywhere: {at, to}. */
  photoCamera(q) {
    const b = this.game.bike,
      fx = Math.sin(b.h),
      fz = -Math.cos(b.h),
      rx = -fz,
      rz = fx,
      P = (v) => [b.p[0] - fx * v[0] + rx * v[1], b.p[1] + v[2], b.p[2] - fz * v[0] + rz * v[1]];
    if (q.at) return { frame: frameLook(q.at, q.to), fov: (q.fov || 50) * DEG, near: q.near || 0.1, far: 2600 };
    return { frame: frameLook(P(q.eye), P(q.aim || [0, 0, 0.9])), fov: (q.fov || 40) * DEG, near: 0.1, far: 2600 };
  }
  kitCamera() {
    const { d, y, f, w, h } = KIT_VIEW[this.kit] || KIT_VIEW.coat,
      half = Math.tan((f * DEG) / 2),
      [top, bottom] = this.kitRoom,
      wide = this.R.cw / this.R.ch,
      // metres from the top of the picture to its bottom, so that the thing fits into the room its sheet leaves
      see = Math.max(h / (bottom - top), wide < 1 ? w / wide : 2 * d * half),
      far = see / 2 / half,
      at = KIT[1] + y + ((top + bottom) / 2 - 0.5) * see;
    return {
      frame: frameLook([KIT[0], at + 0.42, KIT[2] + far], [KIT[0], at - 0.03, KIT[2]]),
      fov: f * DEG,
      near: 0.1,
      far: 80,
    };
  }

  // ---------------------------------------------------------------- air and lamps

  /** 0 on the open wall, 1 down among the towers. */
  street(s) {
    return smooth(530, 730, s) * (1 - smooth(2380, 2620, s));
  }
  air() {
    const g = this.game,
      hour = this.sky.set(g.clock);
    let places = this.places;
    if (!places.length) {
      if (g.menu === 'kit') places = [{ place: 'kit', amount: 1 }];
      else if (g.mode === 'foot')
        places = [
          {
            place: { [Z.QUAY]: 'market', [Z.KILN]: 'corridor', [Z.CABIN]: 'cabin', [Z.DOCK]: 'range' }[g.zone],
            amount: g.zone === Z.QUAY ? smooth(17.9, 18.4, g.clock) : 1,
          },
        ]; // the market has an air of its own once the lamps have won
    }
    const env = airAt(hour, g.clock, places, g.mode === 'foot' ? 1 : this.street(g.bike.s));
    // the probes were taken at another hour: follow the brightness of the sky since
    const now = lum(hour.away) * 0.6 + lum(hour.sunward) * 0.3 + lum(hour.zen) + lum(hour.city),
      inside = env.room > 0.5;
    this.R.probeGain = this.probeRef && !inside ? clamp(lerp(1, now / this.probeRef, 0.7), 0.12, 1.6) : 1;
    this.skyNow = now;
    this.tune?.(env); // for trying a look out from the console
    return env;
  }
  mask() {
    const g = this.game;
    if (this.maskSet) return this.maskSet;
    if (g.menu === 'kit') return Z.KIT;
    let m = g.mask();
    if (m & Z.CABIN && this.windowSeen()) m |= Z.CITY;
    return m;
  }
  /** Is the round window in the picture? Only then is the city beyond it drawn. */
  windowSeen() {
    const c = this.cam;
    if (!c) return true;
    const K = this.game.frames.kiln,
      w = K.to(PLAN.out, PLAN.window, PLAN.winY),
      f = c.frame,
      dx = w[0] - f[12],
      dy = w[1] - f[13],
      dz = w[2] - f[14],
      d = Math.hypot(dx, dy, dz),
      co = -(dx * f[8] + dy * f[9] + dz * f[10]) / d;
    return (
      Math.acos(clamp(co, -1, 1)) <
      Math.atan(Math.tan(c.fov / 2) * Math.hypot(1, this.R.cw / this.R.ch)) + Math.atan(1.7 / Math.max(d, 0.5))
    );
  }
  /** The lamps that may matter from here. */
  gather(eye) {
    const L = this.scene.lights,
      mask = this.scene.mask,
      t = this.game.time;
    L.length = 0;
    for (const f of this.flicks) {
      let k = 1;
      if (f.kind === 3) k = 0.8 + 0.2 * Math.sin(t * 9 + f.seed) * Math.sin(t * 13.7 + f.seed * 2);
      else {
        const n = Math.sin(t * 1.3 + f.seed) + Math.sin(t * 0.41 + f.seed * 2);
        k = n > 0.9 ? (Math.sin(t * 47) * Math.sin(t * 31.3) > 0 ? 1 : 0.12) : 1;
      }
      for (let i = 0; i < 3; i++) f.l.color[i] = f.base[i] * k;
    }
    for (const l of this.world.lights) {
      if (!(l.zones & mask)) continue;
      const dx = l.pos[0] - eye[0],
        dz = l.pos[2] - eye[2];
      if (dx * dx + dz * dz < (230 + l.range) ** 2) L.push(l);
    }
    for (const l of this.cast.lights) if (l.zones & mask && !l.off) L.push(l);
  }
  /** Takes the light round a place anew. */
  bake(pos, n = 4, passes = 2, range = 1e9) {
    const l = this.world.probes
      .filter((p) => p.zones & this.scene.mask)
      .map((p) => [Math.hypot(p.pos[0] - pos[0], p.pos[1] - pos[1], p.pos[2] - pos[2]), p])
      .filter((p) => p[0] < range)
      .sort((a, b) => a[0] - b[0])
      .slice(0, n)
      .map((p) => p[1]);
    this.begin(pos);
    for (let k = 0; k < passes; k++) for (const p of l) this.bakeOne(p);
    return l.length;
  }
  begin(pos) {
    this.bakeEnv = this.air();
    this.gather(pos);
    this.R.probeGain = 1;
    this.probeRef = this.bakeEnv.room > 0.5 ? this.probeRef : this.skyNow;
  }
  /** Along the road each is taken in the air of its own place, with the sky as bright as it is: that is what the wet road gives back. */
  bakeOne(p) {
    this.R.bakeProbe(
      this.scene,
      p,
      p.s === undefined
        ? this.bakeEnv
        : { ...airAt(this.sky.hour, this.game.clock, [], this.street(p.s)), skySeen: 1 },
      this.game.time,
    );
  }
  /** What to take anew after a cut to this place. */
  arrive() {
    const g = this.game;
    this.scene.mask = this.mask();
    if (g.mode === 'foot') {
      const p = [g.walker.p[0], g.walker.p[1] + 1.5, g.walker.p[2]];
      if (g.zone === Z.QUAY) this.bake(p, 5, 1);
      else if (g.zone === Z.DOCK) {
        if (!this.dockLit) this.bake(p, 4, 2);
        this.dockLit = true;
      } else if (!this.homeLit) {
        this.scene.mask = Z.KILN;
        this.bake(p, 4, 2);
        this.scene.mask = Z.CABIN | Z.CITY;
        this.bake(g.frames.kiln.to(14, PLAN.cabin, 1.5), 2, 2);
        this.homeLit = true;
      }
    } else if (this.roadHour === undefined || Math.abs(this.roadHour - g.clock) > 0.35) {
      this.roadHour = g.clock;
      this.bake([g.bike.p[0], g.bike.p[1] + 2, g.bike.p[2]], this.R.name === 'low' ? 6 : 12, 1);
    }
  }

  // ---------------------------------------------------------------- everyone in their places

  /** What just happened, for the lights it makes. */
  hear(events) {
    for (const e of events) {
      if (e.kind === 'cut') {
        this.cutNext = true;
        this.fresh = true;
      }
      if ((e.kind === 'smash' || e.kind === 'ring' || e.kind === 'wall') && e.world) {
        const c = LIGHT[e.col] || LIGHT.sea;
        this.hitLamp.pos = e.world;
        this.hitCol = c;
        this.hitT = 1;
      }
    }
  }
  stage(cam, dt) {
    const g = this.game,
      C = this.cast,
      time = g.time,
      foot = g.mode === 'foot',
      eye = [cam.frame[12], cam.frame[13], cam.frame[14]],
      mask = this.scene.mask;
    const out = mask & (Z.CITY | Z.QUAY) && !(mask & Z.CABIN);
    C.setBike(g.bike, time, {
      alone: foot,
      hidden: !out || (g.chase.far === 2 && g.mode === 'ride' && !this.photo),
      dark: foot,
      look: 0,
    });
    C.setTraffic(g.traffic, !out);
    g.people.voice = g.story.line?.who;
    g.people.stage(time, foot || this.photo ? mask : 0, eye);
    C.setDoor(this.ring, g.door.k);
    C.setGate(this.ring, g.leaf);
    C.setRange(g.range, g.frames.dock, time);
    const w = g.walker,
      amp = Math.min(1, w.speed / 3);
    if (foot)
      C.setTool(cam, g.tool, {
        hide: !!g.talk || !!g.menu || g.sit > 0.02 || !!(this.photo && !this.photo.tool),
        max: g.charges,
        bob: g.eyes.bob,
        amp,
        sway: g.eyes.sway[0],
        run: smooth(3.2, 5, w.speed) * (1 - g.tool.aim),
        tuck: g.wall,
        time,
      });
    else C.setTool(cam, { up: 0, flash: 0 }, {});
    C.setKit(
      g.menu === 'kit' ? this.kit || 'coat' : null,
      this.kitTurn,
      this.menuTime || 0,
      g.tool.charges / g.charges,
    );
    // light where a thread struck
    this.hitT = damp(this.hitT, 0, 7, dt);
    this.hitLamp.off = this.hitT < 0.03;
    if (!this.hitLamp.off) this.hitLamp.color = this.hitCol.map((v) => v * 46 * this.hitT);
    // the air
    const fx = this.fx;
    fx.begin();
    if (!g.menu) {
      fx.puffs(time, mask, eye, g.mode === 'foot' ? 34 : 60);
      if (mask & Z.DOCK) {
        fx.jets(time, this.jets);
        fx.bits(g.range, (p) => g.frames.dock.to(...p));
      } else if (g.range.bits.length) fx.bits(g.range, (p) => g.frames.dock.to(...p));
      for (const s of g.range.shots) {
        if (!s.from) s.from = C.muzzle ? C.muzzle.slice() : eye;
        const k = 1 - s.age / 0.16,
          d = [s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2]],
          c = [2.2, 9, 7.4];
        fx.put(s.from, 0.012 + 0.008 * k, c, k * k, 2, ...d);
        fx.put(s.to, 0.35 * k, c, k * 0.5, 3);
      }
      if (g.tool.flash > 0 && C.muzzle && foot)
        fx.put(C.muzzle, 0.11 + 0.1 * g.tool.flash, [5, 15, 12], g.tool.flash * 0.8, 3);
      if (g.bike.scrape > 0.15 && g.mode !== 'foot') {
        const b = g.bike,
          sd = b.lat < 0 ? -1 : 1,
          rx = Math.cos(b.h),
          rz = Math.sin(b.h);
        for (let i = 0; i < 14; i++) {
          const r = Math.sin(i * 57 + Math.floor(time * 60) * 13.7) * 0.5 + 0.5,
            q = Math.sin(i * 91 + Math.floor(time * 60) * 7.1) * 0.5 + 0.5;
          fx.put(
            [
              b.p[0] + rx * sd * 0.5 - Math.sin(b.h) * r * 1.8,
              b.p[1] + 0.25 + q * 0.7 * r,
              b.p[2] + rz * sd * 0.5 + Math.cos(b.h) * r * 1.8,
            ],
            0.02 + q * 0.03,
            [16, 8, 3],
            b.scrape * (1 - r),
            3,
          );
        }
      }
      if (mask & Z.CABIN) this.eels(time);
    }
  }
  /** Eels in the tank: dark ribbons that come up to the glass when they are fed. */
  eels(time) {
    const K = this.game.frames.kiln,
      L = PLAN,
      a1 = L.cabin + L.half,
      f = this.game.eels,
      fx = this.fx;
    for (let e = 0; e < 5; e++) {
      const dir = e % 2 ? 1 : -1,
        v = 0.1 + e * 0.022 + f * 0.25,
        ph = time * v + e * 1.7;
      for (let i = 0; i < 16; i++) {
        const t = i / 15,
          u = Math.sin(ph - t * 0.42 * dir * 0.9),
          x = u * 0.56,
          y =
            1.1 +
            Math.sin(ph * 1.9 + e * 2.3 - t * 0.7) * 0.22 +
            Math.sin(time * (3 + f * 5) - t * 7 + e) * 0.022 +
            f * 0.1;
        const r = 15.6 + x,
          q = K.to(r, a1 - 0.6 / r, y);
        fx.put(q, (0.026 * (1 - t * t * 0.8) + 0.004) * 1.15, [0.004, 0.018, 0.016], 0.94, 4);
      }
    }
  }

  // ---------------------------------------------------------------- one picture

  draw(dt = 0) {
    const g = this.game;
    if (this.fresh) {
      this.fresh = false;
      this.cam = null;
      this.arrive();
    }
    if (g.menu !== this.menuWas) {
      if (g.menu === 'kit' || this.menuWas === 'kit') this.cutNext = true;
      this.menuWas = g.menu;
      if (g.menu === 'kit' && !this.kitLit) {
        this.scene.mask = Z.KIT;
        this.bake([KIT[0], KIT[1] + 1.2, KIT[2]], 1, 2);
        this.kitLit = true;
      }
    }
    this.menuTime = (this.menuTime || 0) + dt;
    if (g.menu === 'kit') {
      this.kitTurn += dt * 0.35 + this.spin;
      this.spin *= Math.exp(-4 * dt);
    }
    const cam = (this.cam = this.view());
    this.scene.mask = this.mask();
    if (this.cutNext) this.cast.cut();
    this.stage(cam, dt);
    const env = this.air();
    this.gather([cam.frame[12], cam.frame[13], cam.frame[14]]);
    this.R.render(this.scene, cam, env, {
      time: g.menu === 'kit' ? this.menuTime : g.time,
      cut: this.cutNext,
      shutter: g.menu ? 0 : (this.photo?.shutter ?? 0.55),
      blend: this.settling ? 0.12 : undefined,
    });
    this.cutNext = false;
  }
}
