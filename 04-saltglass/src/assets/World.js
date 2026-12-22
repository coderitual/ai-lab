// Collects everything that stands still while the world is built, sorted by the program that paints it, by place and
// by zone, and hands it to the GPU as a few hundred pieces that can be drawn or left out one by one.

import { Mesh, GpuMesh } from '../engine/mesh.js';
import { place, xf, xd, norm } from '../engine/math.js';

/** Zones of the demo; a piece is drawn when one of its zones is on. */
export const Z = { CITY: 1, QUAY: 2, KILN: 4, CABIN: 8, DOCK: 16, KIT: 32 };

export class World {
  constructor(ctx, cell = 72) {
    this.ctx = ctx;
    this.cell = cell;
    this.sinks = new Map();
    /** @type {import('../engine/lights.js').Light[]} */
    this.lights = [];
    this.chunks = [];
    /** boxes one cannot walk through: {x0, z0, x1, z1, y0, y1} or turned: {x, z, hw, hd, c, s, y0, y1} */
    this.walls = [];
    /** floors: {test(x, z) → height or null} */
    this.floors = [];
    this.probes = [];
    this.tris = 0;
  }

  /** The mesh that takes surfaces of a kind at a place. o: zones, far (not drawn beyond, metres), cast, noProbe */
  sink(surf, x, z, o = {}) {
    const zones = o.zones || Z.CITY,
      c = zones === Z.CITY ? this.cell : 40;
    const key = `${surf}|${zones}|${o.far || 0}|${o.cast === false ? 0 : 1}|${o.noProbe ? 1 : 0}|${Math.floor(x / c)}|${Math.floor(z / c)}`;
    let s = this.sinks.get(key);
    if (!s)
      this.sinks.set(
        key,
        (s = {
          mesh: new Mesh(512, 1024),
          surf,
          zones,
          far: o.far || 0,
          cast: o.cast !== false,
          noProbe: !!o.noProbe,
        }),
      );
    return s.mesh;
  }

  /** Builds something in its own frame: x right, y up, z towards the viewer; yaw turns z towards (sin, cos). */
  site(x, y, z, yaw, o, fn) {
    if (typeof o === 'function') {
      fn = o;
      o = {};
    }
    const s = new Site(this, x, y, z, yaw, o);
    fn(s);
    s.done();
    return s;
  }

  light(l) {
    l.zones = l.zones || Z.CITY;
    this.lights.push(l);
    return l;
  }

  finish() {
    for (const s of this.sinks.values()) {
      if (!s.mesh.ni) continue;
      const mesh = new GpuMesh(this.ctx, s.mesh);
      this.tris += mesh.count / 3;
      this.chunks.push({
        mesh,
        surf: s.surf,
        zones: s.zones,
        far: s.far,
        cast: s.cast && s.surf !== 'water',
        noProbe: s.noProbe,
        box: mesh.box,
      });
    }
    this.sinks.clear();
    return this;
  }
}

/** One thing being built, with the meshes it needs already turned and moved to its place. */
class Site {
  constructor(world, x, y, z, yaw, o) {
    this.w = world;
    this.p = [x, y, z];
    this.yaw = yaw;
    this.m = place(x, y, z, yaw);
    this.o = o;
    this.used = new Map();
  }
  get(surf, extra = {}) {
    const k = surf + (extra.far || '') + (extra.cast === false ? 'n' : '');
    let m = this.used.get(k);
    if (!m) {
      m = this.w.sink(surf, this.p[0], this.p[2], { ...this.o, ...extra });
      m.enter(this.m);
      this.used.set(k, m);
    }
    return m;
  }
  get std() {
    return this.get('std');
  }
  /** small things, left out at a distance */
  get fine() {
    return this.get('std', { far: this.o.fineFar || 150 });
  }
  /** glowing things: no shadow */
  get lit() {
    return this.get('std', { cast: false });
  }
  get facade() {
    return this.get('facade');
  }
  get screens() {
    return this.get('screen', { cast: false });
  }
  done() {
    for (const m of this.used.values()) m.pop();
  }
  /** A lamp given in the frame of the thing. */
  light(l) {
    const q = { ...l, pos: xf(this.m, l.pos) };
    for (const k of ['dir', 'axis', 'up']) if (l[k]) q[k] = xd(this.m, l[k]);
    if (q.dir) q.dir = norm(q.dir);
    if (this.o.zones && !l.zones) q.zones = this.o.zones;
    return this.w.light(q);
  }
  world(p) {
    return xf(this.m, p);
  }
  /** Something solid to bump into: a box in the frame of the thing. */
  wall(x0, z0, x1, z1, y0 = 0, y1 = 3) {
    const c = xf(this.m, [(x0 + x1) / 2, 0, (z0 + z1) / 2]);
    this.w.walls.push({
      x: c[0],
      z: c[2],
      hw: Math.abs(x1 - x0) / 2,
      hd: Math.abs(z1 - z0) / 2,
      c: Math.cos(this.yaw),
      s: Math.sin(this.yaw),
      y0: this.p[1] + y0,
      y1: this.p[1] + y1,
      zones: this.o.zones || Z.CITY,
    });
  }
}
