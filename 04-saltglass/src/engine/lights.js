// The lamps of a frame, sorted into a grid of cells of the view (tiles across, slices deep), so that a pixel only
// looks at the few that can reach it. The lists go to the shaders as two small integer textures.

import { Texture } from './gl.js';

export const GRID = [16, 9, 24];
const MAX_LIGHTS = 256;
const LIST = 1024 * 63; // room for this many (cell, lamp) pairs; a cell keeps its place in 16 bits
export const T_POINT = 0,
  T_SPOT = 1,
  T_TUBE = 2,
  T_RECT = 3;

/**
 * @typedef {object} Light
 * @property {number} type T_POINT, T_SPOT, T_TUBE or T_RECT
 * @property {number[]} pos
 * @property {number[]} color linear, times its strength
 * @property {number} range metres; nothing beyond
 * @property {number[]} [dir] where a spot points; the way a panel faces
 * @property {number} [inner] @property {number} [outer] half angles of a spot, radians
 * @property {number[]} [axis] half the length of a tube, as a vector; half the width of a panel
 * @property {number[]} [up] half the height of a panel, as a vector
 * @property {number} [size] radius of the source itself
 * @property {number} [halo] how strongly it lights the air round it
 * @property {boolean} [shadow] may be given a shadow map
 * @property {number} [zone]
 */

export class LightGrid {
  constructor(ctx) {
    this.ctx = ctx;
    this.data = new Float32Array(MAX_LIGHTS * 5 * 4);
    this.tex = new Texture(ctx, { w: 5, h: MAX_LIGHTS, format: 'rgba32f', filter: 'nearest' });
    const [gx, gy, gz] = GRID;
    this.cells = new Uint16Array(gx * gy * gz * 2);
    this.cellTex = new Texture(ctx, { w: gx * gz, h: gy, format: 'rg16ui', filter: 'nearest' });
    this.list = new Uint16Array(LIST);
    this.listTex = new Texture(ctx, { w: 1024, h: LIST / 1024, format: 'r16ui', filter: 'nearest' });
    this.count = new Uint16Array(gx * gy * gz);
    this.shown = [];
  }

  /**
   * @param {Light[]} lights those that may matter; the nearest and brightest MAX_LIGHTS are used
   * @param {{view: Float32Array, proj: Float32Array, near: number, pos: number[]}} cam
   * @param {number} far depth covered by the grid
   * @param {number} gain how strong lamps are against the day; one marked `steady` keeps its strength
   */
  build(lights, cam, far = 220, gain = 1) {
    const [gx, gy, gz] = GRID,
      v = cam.view,
      p = cam.proj;
    const near = 0.5,
      k = gz / Math.log2(far / near);
    this.k = k;
    const vis = [];
    for (const l of lights) {
      if (l.off) continue;
      const q = l.pos,
        x = v[0] * q[0] + v[4] * q[1] + v[8] * q[2] + v[12],
        y = v[1] * q[0] + v[5] * q[1] + v[9] * q[2] + v[13];
      const z = -(v[2] * q[0] + v[6] * q[1] + v[10] * q[2] + v[14]);
      const r = l.range + (l.reach || 0);
      if (z < -r || z - r > far) continue;
      // far off, a small lamp is only its own glow
      if (z > 70 && r < z * 0.09) continue;
      const w = Math.max(z, 0) + r;
      if (Math.abs(x) - r > w / p[0] + r || Math.abs(y) - r > w / p[5] + r) continue;
      const d = Math.hypot(x, y, z);
      vis.push({ l, x, y, z, r, d, key: d - r * 1.5 - Math.min(30, (l.color[0] + l.color[1] + l.color[2]) * 0.05) });
    }
    if (vis.length > MAX_LIGHTS) {
      vis.sort((a, b) => a.key - b.key);
      vis.length = MAX_LIGHTS;
    }
    this.shown = vis;
    const D = this.data;
    const ranges = [];
    this.count.fill(0);
    vis.forEach((o, i) => {
      const l = o.l,
        b = i * 20;
      D[b] = l.pos[0];
      D[b + 1] = l.pos[1];
      D[b + 2] = l.pos[2];
      D[b + 3] = l.range;
      const lit = l.steady ? 1 : gain;
      D[b + 4] = l.color[0] * lit;
      D[b + 5] = l.color[1] * lit;
      D[b + 6] = l.color[2] * lit;
      D[b + 7] = l.type;
      const dir = l.dir || [0, -1, 0];
      D[b + 8] = dir[0];
      D[b + 9] = dir[1];
      D[b + 10] = dir[2];
      const co = Math.cos(l.outer ?? 1.2),
        ci = Math.cos(l.inner ?? 0.6);
      D[b + 11] = co;
      const ax = l.axis || [0, 0, 0];
      D[b + 12] = ax[0];
      D[b + 13] = ax[1];
      D[b + 14] = ax[2];
      D[b + 15] = 1 / Math.max(1e-3, ci - co);
      const up = l.up || [0, 0, 0];
      D[b + 16] = up[0];
      D[b + 17] = up[1];
      D[b + 18] = up[2];
      D[b + 19] = (l.slot ?? -1) + 1 + Math.min(0.99, l.size || 0.05); // whole part: shadow slot + 1; rest: size
      // the cells it touches
      const z0 = Math.max(0, Math.floor(Math.log2(Math.max(o.z - o.r, near) / near) * k));
      const z1 = Math.min(gz - 1, Math.floor(Math.log2(Math.max(o.z + o.r, near) / near) * k));
      for (let z = z0; z <= z1; z++) {
        const a = z === 0 ? 0.05 : near * 2 ** (z / k),
          c = near * 2 ** ((z + 1) / k);
        // the ball's widest cut within this slice
        const nearest = o.z < a ? a - o.z : o.z > c ? o.z - c : 0;
        const rr = Math.sqrt(Math.max(0, o.r * o.r - nearest * nearest));
        if (rr <= 0) continue;
        const ex = (s, lo) => {
          // extreme of (s ± rr) / depth over the slice
          const q = s + (lo ? -rr : rr);
          return lo ? Math.min(q / a, q / c) : Math.max(q / a, q / c);
        };
        const x0 = Math.floor((ex(o.x, true) * p[0] * 0.5 + 0.5) * gx),
          x1 = Math.floor((ex(o.x, false) * p[0] * 0.5 + 0.5) * gx);
        const y0 = Math.floor((ex(o.y, true) * p[5] * 0.5 + 0.5) * gy),
          y1 = Math.floor((ex(o.y, false) * p[5] * 0.5 + 0.5) * gy);
        const xa = Math.max(0, x0),
          xb = Math.min(gx - 1, x1),
          ya = Math.max(0, y0),
          yb = Math.min(gy - 1, y1);
        if (xa > xb || ya > yb) continue;
        ranges.push(i, z, xa, xb, ya, yb);
        for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) this.count[(z * gy + y) * gx + x]++;
      }
    });
    // offsets, then the lists
    let at = 0;
    const C = this.cells,
      start = new Uint32Array(this.count.length);
    for (let i = 0; i < this.count.length; i++) {
      const n = Math.min(this.count[i], 48, Math.max(0, LIST - at));
      start[i] = at;
      const z = Math.floor(i / (gx * gy)),
        y = Math.floor((i % (gx * gy)) / gx),
        x = i % gx;
      const j = (y * gx * gz + z * gx + x) * 2;
      C[j] = at;
      C[j + 1] = n;
      at += n;
      this.count[i] = 0;
    }
    for (let q = 0; q < ranges.length; q += 6) {
      const [i, z, xa, xb, ya, yb] = [
        ranges[q],
        ranges[q + 1],
        ranges[q + 2],
        ranges[q + 3],
        ranges[q + 4],
        ranges[q + 5],
      ];
      for (let y = ya; y <= yb; y++)
        for (let x = xa; x <= xb; x++) {
          const c = (z * gy + y) * gx + x,
            n = this.count[c];
          const j = (y * gx * gz + z * gx + x) * 2;
          if (n < C[j + 1]) this.list[start[c] + this.count[c]++] = i;
        }
    }
    this.used = at;
    this.tex.upload(D.subarray(0, Math.max(1, vis.length) * 20), 5, Math.max(1, vis.length));
    this.cellTex.upload(C);
    const rows = Math.max(1, Math.ceil(at / 1024));
    this.listTex.upload(this.list.subarray(0, rows * 1024), 1024, rows);
    return vis.length;
  }
}

export const LIGHTS = /* glsl */ `
uniform sampler2D tLights; uniform usampler2D tCells, tList;
uniform vec4 uGrid; // slices per octave of depth, near
struct Lamp {
  vec3 pos; float range; vec3 col; int type; vec3 dir; float co; vec3 ax; float ik; vec3 up; float size; int slot;
};
Lamp lampAt(int i){
  vec4 a=texelFetch(tLights,ivec2(0,i),0), b=texelFetch(tLights,ivec2(1,i),0), c=texelFetch(tLights,ivec2(2,i),0),
    d=texelFetch(tLights,ivec2(3,i),0), e=texelFetch(tLights,ivec2(4,i),0);
  Lamp l; l.pos=a.xyz; l.range=a.w; l.col=b.rgb; l.type=int(b.a+0.5); l.dir=c.xyz; l.co=c.w; l.ax=d.xyz; l.ik=d.w;
  l.up=e.xyz; l.slot=int(floor(e.w))-1; l.size=fract(e.w); return l;
}
uvec2 cellAt(vec2 uv, float z){
  int s = clamp(int(floor(log2(max(z,uGrid.y)/uGrid.y)*uGrid.x)), 0, ${GRID[2] - 1});
  ivec2 t = clamp(ivec2(uv*vec2(${GRID[0]}.0,${GRID[1]}.0)), ivec2(0), ivec2(${GRID[0] - 1},${GRID[1] - 1}));
  return texelFetch(tCells, ivec2(s*${GRID[0]}+t.x, t.y), 0).rg;
}
int lampIndex(uint k){ return int(texelFetch(tList, ivec2(int(k&1023u), int(k>>10u)), 0).r); }
`;
