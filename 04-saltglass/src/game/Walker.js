// The courier on foot: where they stand, where they look, what they bump into. Places are bounded by turned boxes
// (World.walls), and the Kiln House by rings and angles.

import { FOOT } from './config.js';
import { Z } from '../assets/World.js';
import { PLAN, FLOOR14 } from '../assets/kilnhouse.js';
import { LEVEL } from '../assets/quay.js';
import { clamp, damp } from '../engine/math.js';

export class Walker {
  constructor(world, frames) {
    this.w = world;
    this.f = frames;
    this.p = [0, 0, 0];
    this.vx = this.vz = 0;
    this.yaw = this.pitch = 0;
    this.speed = 0;
    this.turn = 0;
    this.low = false;
    this.stepAt = 0;
    this.foot = 0; // counts footfalls, for the sound
    this.zone = Z.QUAY;
    this.cabinOpen = false;
  }
  put(p, yaw, zone) {
    this.p = p.slice();
    this.yaw = yaw;
    this.pitch = 0;
    this.vx = this.vz = this.speed = 0;
    this.zone = zone;
    this.p[1] = this.floor(this.p, zone);
  }
  /** Height of the floor under a point. */
  floor(p, zone) {
    if (zone === Z.QUAY) {
      const q = this.f.quay.from(p[0], p[1], p[2]);
      if (q[2] < 1.2 && Math.abs(q[0]) < 4.6)
        return LEVEL + Math.max(0, Math.min(this.f.quay.road, (1.2 - q[2]) * 0.46));
      for (const x of [-14, 12])
        if (Math.abs(q[0] - x) < 2.0 && q[2] > 21.3 && q[2] < 26.3)
          return LEVEL + 0.05 + Math.sin(((q[2] - 21.3) / 5) * Math.PI) * 0.42;
      return LEVEL;
    }
    if (zone === Z.DOCK) return this.f.dock.o[1];
    return LEVEL + FLOOR14;
  }
  look(dx, dy) {
    this.yaw += dx;
    this.pitch = clamp(this.pitch - dy, -1.35, 1.35);
    this.turn += dx * 60;
  }
  /** @param {{x: number, y: number, run: boolean, low: boolean}} c x to the right, y forwards */
  step(dt, c) {
    this.low = !!c.low;
    const l = Math.hypot(c.x, c.y),
      k = l > 1 ? 1 / l : 1,
      max = (this.low ? FOOT.crouch : c.run && c.y > 0.3 ? FOOT.run : FOOT.walk) * (this.pace || 1);
    const fx = Math.sin(this.yaw),
      fz = -Math.cos(this.yaw),
      rx = -fz,
      rz = fx;
    const tx = (fx * c.y + rx * c.x) * k * max,
      tz = (fz * c.y + rz * c.x) * k * max;
    this.vx = damp(this.vx, tx, FOOT.accel, dt);
    this.vz = damp(this.vz, tz, FOOT.accel, dt);
    this.turn = damp(this.turn, 0, 12, dt);
    const n = [this.p[0] + this.vx * dt, this.p[1], this.p[2] + this.vz * dt];
    this.collide(n);
    this.speed = Math.hypot(n[0] - this.p[0], n[2] - this.p[2]) / dt;
    this.p[0] = n[0];
    this.p[2] = n[2];
    this.p[1] = damp(this.p[1], this.floor(n, this.zone), 14, dt);
    this.stepAt += this.speed * dt;
    const stride = this.low ? 0.62 : this.speed > 3.6 ? 1.35 : 0.82;
    if (this.stepAt > stride) {
      this.stepAt = 0;
      this.foot++;
    }
  }
  collide(n) {
    const R = FOOT.radius,
      zone = this.zone;
    if (zone === Z.KILN || zone === Z.CABIN) {
      const K = this.f.kiln,
        L = PLAN,
        q = K.from(n[0], n[1], n[2]);
      let [r, a] = q;
      const at = (lo, hi) => {
        const m = R / r;
        if (a < lo + m) a = lo + m;
        if (a > hi - m) a = hi - m;
      };
      const gap = Math.abs(a - L.door) < 0.052 - (R * 0.55) / r + 0.012;
      if (r < (L.wall + L.in0) / 2) {
        // on the gallery
        if (r > L.wall - R && !(gap && this.cabinOpen)) r = L.wall - R;
        r = Math.max(L.rail + R + 0.06, r);
        at(L.back, L.end);
        if (r >= L.wall - R) a = clamp(a, L.door - 0.02, L.door + 0.02);
        this.zone = Z.KILN;
      } else {
        if (r < L.in0 + R && !(gap && this.cabinOpen)) r = L.in0 + R;
        if (r < L.in0 + R) a = clamp(a, L.door - 0.02, L.door + 0.02);
        r = Math.min(L.out - R, r);
        at(L.cabin - L.half, L.cabin + L.half);
        this.zone = Z.CABIN;
      }
      const w = K.to(r, a, 0);
      n[0] = w[0];
      n[2] = w[2];
    }
    for (let it = 0; it < 2; it++)
      for (const w of this.w.walls) {
        if (!(w.zones & this.zone) || n[1] + 1.2 < w.y0 || n[1] + 0.2 > w.y1) continue;
        if (w.r !== undefined) {
          const dx = n[0] - w.x,
            dz = n[2] - w.z,
            d = Math.hypot(dx, dz);
          if (d < w.r + R) {
            n[0] = w.x + (dx / d) * (w.r + R);
            n[2] = w.z + (dz / d) * (w.r + R);
          }
          continue;
        }
        const dx = n[0] - w.x,
          dz = n[2] - w.z,
          lx = w.c * dx - w.s * dz,
          lz = w.s * dx + w.c * dz;
        const px = clamp(lx, -w.hw, w.hw),
          pz = clamp(lz, -w.hd, w.hd);
        let ox = lx - px,
          oz = lz - pz,
          d = Math.hypot(ox, oz);
        if (d >= R) continue;
        let mx, mz;
        if (d > 1e-5) {
          mx = px + (ox / d) * R;
          mz = pz + (oz / d) * R;
        } else {
          const ex = w.hw - Math.abs(lx),
            ez = w.hd - Math.abs(lz);
          if (ex < ez) {
            mx = Math.sign(lx || 1) * (w.hw + R);
            mz = lz;
          } else {
            mz = Math.sign(lz || 1) * (w.hd + R);
            mx = lx;
          }
        }
        n[0] = w.x + w.c * mx + w.s * mz;
        n[2] = w.z - w.s * mx + w.c * mz;
        ox = oz = d = 0;
      }
    if (zone === Z.QUAY) {
      // nobody falls into the canal: off the bridges its edges are walls
      const q = this.f.quay.from(n[0], n[1], n[2]),
        on = [-14, 12].some((x) => Math.abs(q[0] - x) < 1.95 - R);
      if (!on && q[2] > 21.35 - R && q[2] < 26.25 + R) q[2] = q[2] < 23.8 ? 21.35 - R : 26.25 + R;
      q[0] = clamp(q[0], -40.5, 43.4);
      q[2] = clamp(q[2], 0.1, 35);
      const w = this.f.quay.to(q[0], 0, q[2]);
      n[0] = w[0];
      n[2] = w[2];
    }
  }
}
