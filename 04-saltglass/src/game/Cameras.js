// Where the picture is taken from. On the bike: behind the rider, swinging round late, dropping back and opening its
// lens with speed. On foot: the courier's own eyes, with their step and the kick of the tool.

import { CHASE, FOOT } from './config.js';
import { frameLook, damp, clamp, lerp, angleDelta, DEG, norm } from '../engine/math.js';

export class Chase {
  constructor() {
    this.h = 0;
    this.dy = 0; // turned aside by hand
    this.dp = 0;
    this.idle = 9;
    this.far = 0; // 0 near, 1 far, 2 from the saddle
    this.t = 0;
    this.k = 0;
    this.roll = 0;
    this.y = 0;
  }
  snap(b) {
    this.h = b.h;
    this.y = b.p[1];
    this.k = clamp(b.v / CHASE.at);
    this.roll = 0;
  }
  look(dx, dy) {
    this.dy = clamp(this.dy + dx, -2.9, 2.9);
    this.dp = clamp(this.dp + dy, -0.35, 0.75);
    this.idle = 0;
  }
  step(dt, b) {
    this.t += dt;
    this.idle += dt;
    this.h += angleDelta(this.h, b.h + b.yaw * 0.0) * (1 - Math.exp(-CHASE.yaw * dt));
    this.k = damp(this.k, clamp(b.v / CHASE.at), 1.8, dt);
    this.roll = damp(this.roll, b.lean * 0.16, 4, dt);
    this.y = damp(this.y, b.p[1], 14, dt);
    if (this.idle > 1.4 && b.v > 2) {
      this.dy = damp(this.dy, 0, 2.6, dt);
      this.dp = damp(this.dp, 0, 2.6, dt);
    }
  }
  /** @returns {{frame: Float32Array, fov: number, near: number, far: number}} */
  camera(b) {
    const C = this.far === 1 ? { ...CHASE, ...CHASE.far } : CHASE,
      k = this.k,
      L = (a) => lerp(a[0], a[1], k * k * (3 - 2 * k));
    if (this.far === 2) {
      // over the bars
      const fx = Math.sin(b.h),
        fz = -Math.cos(b.h),
        rx = -fz,
        rz = fx,
        l = Math.sin(b.lean) * 1.25;
      const e = [b.p[0] - fx * 0.02 + rx * l, b.p[1] + 1.5 * Math.cos(b.lean), b.p[2] - fz * 0.02 + rz * l],
        a = b.h + this.dy,
        p = -0.1 + b.g - this.dp;
      const to = [
          e[0] + Math.sin(a) * Math.cos(p) * 10,
          e[1] + Math.sin(p) * 10,
          e[2] - Math.cos(a) * Math.cos(p) * 10,
        ],
        up = [rx * Math.sin(b.lean * 0.7), Math.cos(b.lean * 0.7), rz * Math.sin(b.lean * 0.7)];
      return { frame: frameLook(e, to, up), fov: lerp(62, 74, k) * DEG, near: 0.08, far: 2600 };
    }
    const a = this.h + this.dy,
      d = L(C.dist),
      pitch = this.dp,
      fx = Math.sin(a),
      fz = -Math.cos(a),
      sh = b.shake * 0.05 + k ** 3 * 0.004;
    const j = (f) => Math.sin(this.t * f) * sh;
    const hgt = L(C.height) + Math.sin(pitch) * d,
      flat = Math.cos(pitch) * d;
    const eye = [b.p[0] - fx * flat + j(71), this.y + hgt - b.g * flat * 0.7 + j(83), b.p[2] - fz * flat + j(67)];
    // look past the rider, a little to the inside of the bend
    const ah = L(C.ahead) * Math.cos(this.dy) ** 2,
      lh = L(C.look),
      hx = Math.sin(b.h),
      hz = -Math.cos(b.h);
    const to = [b.p[0] + hx * ah * 0.5, this.y + lh + b.g * ah * 0.5, b.p[2] + hz * ah * 0.5];
    const up = norm(
      [-fz * -Math.sin(this.roll), Math.cos(this.roll), fx * -Math.sin(this.roll)].map((v, i) => (i === 1 ? v : -v)),
    );
    return { frame: frameLook(eye, to, up), fov: L(C.fov) * DEG, near: CHASE.near, far: 2600 };
  }
}

export class Eyes {
  constructor() {
    this.bob = 0;
    this.kick = [0, 0];
    this.fov = FOOT.fov;
    this.h = FOOT.eye;
    this.sway = [0, 0];
  }
  step(dt, w, aim) {
    this.bob += w.speed * dt * 2.35;
    this.h = damp(this.h, w.low ? FOOT.low : FOOT.eye, 9, dt);
    this.fov = damp(this.fov, aim ? FOOT.aimFov : FOOT.fov + Math.min(6, w.speed * 0.9), 12, dt);
    this.kick[0] = damp(this.kick[0], 0, 9, dt);
    this.kick[1] = damp(this.kick[1], 0, 9, dt);
    this.sway[0] = damp(this.sway[0], clamp(w.turn * 0.02, -0.05, 0.05), 8, dt);
  }
  camera(w) {
    const amp = Math.min(1, w.speed / 4),
      y = Math.abs(Math.sin(this.bob * 0.5 + 0.8)) * 0.035 * amp,
      x = Math.cos(this.bob * 0.5 + 0.8) * 0.018 * amp;
    const yaw = w.yaw + this.kick[1],
      pit = clamp(w.pitch + this.kick[0], -1.45, 1.45),
      fx = Math.sin(yaw) * Math.cos(pit),
      fy = Math.sin(pit),
      fz = -Math.cos(yaw) * Math.cos(pit),
      rx = Math.cos(yaw),
      rz = Math.sin(yaw);
    const e = [w.p[0] + rx * x, w.p[1] + this.h - y, w.p[2] + rz * x];
    return {
      frame: frameLook(e, [e[0] + fx, e[1] + fy, e[2] + fz], [rx * this.sway[0] * 0.4, 1, rz * this.sway[0] * 0.4]),
      fov: this.fov * DEG,
      near: FOOT.near,
      far: 2600,
      eye: e,
      dir: [fx, fy, fz],
    };
  }
}
