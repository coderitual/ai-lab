// How the bike moves. It lives on the road: a distance along it, an offset across it, an angle to it. The road's own
// bends are followed by themselves; the rider's steering moves the bike about within it. Pure numbers, no pictures.

import { BIKE } from './config.js';
import { clamp, damp } from '../engine/math.js';
import { SPEC } from '../assets/bike.js';

export class Bike {
  constructor(ring) {
    this.ring = ring;
    this.r = {};
    this.reset(0, 0);
  }
  reset(s, lat, v = 0) {
    this.s = s;
    this.lat = lat;
    this.v = v;
    this.yaw = 0; // against the road
    this.bar = 0;
    this.lean = 0;
    this.pitch = 0;
    this.steer = 0;
    this.spinF = 0;
    this.spinR = 0;
    this.wobble = 0;
    this.shake = 0;
    this.odo = 0;
    this.accel = 0;
    this.foot = v < 0.5 ? 1 : 0;
    this.hit = null; // what was touched in this step: {kind, force, side}
    this.scrape = 0;
    this.place();
  }
  /** @param {{x: number, gas: number, brake: number}} c steer -1 left … 1 right */
  step(dt, c, obstacles) {
    const B = BIKE,
      ring = this.ring;
    this.hit = null;
    const gas = clamp(c.gas),
      brake = clamp(c.brake),
      x = clamp(c.x, -1, 1);
    // push falls off with speed so that it meets the drag at the top
    const T = this.traits,
      top = B.top * (T?.has('top') ? 1.06 : 1),
      hold = B.grip * (T?.has('grip') ? 1.1 : 1);
    const u = this.v / top,
      a =
        gas * B.power * (1 - u ** 1.7) -
        brake * B.brake * (this.v > 0.2 ? 1 : 0) -
        (gas < 0.05 ? B.coast * Math.min(1, this.v) * (0.4 + u * 2.2) : 0);
    const v0 = this.v;
    this.v = Math.max(0, this.v + a * dt);
    this.accel = damp(this.accel, (this.v - v0) / dt, 8, dt);
    this.bar += clamp(
      x - this.bar,
      -(Math.abs(x) > Math.abs(this.bar) ? B.steerIn : B.steerOut) * dt,
      (Math.abs(x) > Math.abs(this.bar) ? B.steerIn : B.steerOut) * dt,
    );
    // a yaw rate from the bars: limited by grip when fast, by the lock when slow
    const e = ring.at(this.s, this.r),
      slow = Math.min(1, this.v / 3),
      w = this.bar * Math.min(B.turnLow * slow, (hold * 0.62) / Math.max(this.v, 4));
    // let go, it lines itself up with the road again
    const free = 1 - Math.abs(this.bar),
      back = -this.yaw * B.align * (0.5 + free * 2.2) * slow;
    const rate = w + back + this.wobble * Math.sin(this.odo * 1.7) * 0.5;
    this.yaw = clamp(this.yaw + rate * dt, -0.95, 0.95);
    const along = (this.v * Math.cos(this.yaw)) / Math.max(0.3, 1 - this.lat * e.k);
    this.s += along * dt;
    if (this.s >= ring.length) this.s -= ring.length;
    this.lat += this.v * Math.sin(this.yaw) * dt;
    this.odo += this.v * dt;
    // what the rider leans against: the bend of the path through the world
    const turn = rate + along * e.k,
      want = clamp(Math.atan((this.v * turn) / 9.81) * 0.92 + this.bar * 0.1 * slow, -0.82, 0.82);
    this.lean = damp(this.lean, want, 7.5, dt);
    this.steer = damp(this.steer, clamp((SPEC.wheelbase * turn) / Math.max(this.v, 1.2), -0.55, 0.55) * 1.2, 12, dt);
    this.pitch = damp(this.pitch, clamp(-this.accel * 0.0052, -0.075, 0.06), 6, dt);
    this.spinF += (this.v / SPEC.radius) * dt;
    this.spinR = this.spinF;
    this.wobble = damp(this.wobble, 0, 2.6, dt);
    this.shake = damp(this.shake, 0, 5, dt);
    this.scrape = damp(this.scrape, 0, 9, dt);
    this.foot = damp(this.foot, this.v < 0.8 ? 1 : 0, this.v < 0.8 ? 5 : 9, dt);

    // the kerbs
    const lim = ring.edge(this.s),
      l = lim.l + 0.25 + B.halfW,
      r = lim.r - 0.25 - B.halfW;
    if (this.lat < l || this.lat > r) {
      const sd = this.lat < l ? -1 : 1,
        into = Math.max(0, this.v * Math.sin(this.yaw) * sd);
      this.lat = sd < 0 ? l : r;
      if (this.yaw * sd > 0) this.yaw *= -B.bounce;
      this.v = Math.max(0, this.v - into * 0.8 - B.scrape * dt);
      this.scrape = Math.min(1, this.v / 20);
      if (into > 1.2) {
        this.shake = Math.min(1, into * 0.16);
        this.hit = { kind: 'kerb', force: into, side: sd };
      }
    }
    // other people's cars, as boxes in the road's own coordinates
    for (const o of obstacles || []) {
      let ds = this.s - o.s;
      if (ds > ring.length / 2) ds -= ring.length;
      if (ds < -ring.length / 2) ds += ring.length;
      const dl = this.lat - o.lat,
        ox = o.L / 2 + B.halfL - Math.abs(ds),
        oy = o.W / 2 + B.halfW - Math.abs(dl);
      if (ox <= 0 || oy <= 0) continue;
      const rel = this.v * Math.cos(this.yaw) - o.v * (o.dir || 1);
      if (oy < ox * 0.8 || Math.abs(ds) < o.L * 0.35) {
        // brushed along the side
        const sd = Math.sign(dl) || 1,
          into = Math.max(0, -this.v * Math.sin(this.yaw) * sd);
        this.lat += sd * oy;
        if (this.yaw * sd < 0) this.yaw *= -0.4;
        this.v = Math.max(0, this.v - into * 0.5 - 3 * dt);
        this.wobble = Math.min(1, this.wobble + into * 0.12);
        if (into > 0.8) {
          this.shake = Math.min(1, into * 0.2);
          this.hit = { kind: 'side', force: into, side: -sd };
        }
      } else if (ds < 0 && rel > 0) {
        // into its back
        this.s -= ox;
        this.v = Math.max(0, o.v * 0.92 - rel * 0.12);
        this.wobble = Math.min(1, rel * 0.07);
        this.shake = Math.min(1, rel * 0.1);
        if (rel > 1.5) this.hit = { kind: 'rear', force: rel, side: 0 };
        o.nudge = Math.min(1.2, rel * 0.1);
      } else if (ds > 0 && rel < 0) {
        this.s += ox;
        this.v = Math.max(this.v, o.v);
      }
    }
    this.place();
  }
  /** Where that is in the world. */
  place() {
    const e = this.ring.at(this.s, this.r),
      p = this.ring.point(this.s, this.lat, 0),
      h = e.h + this.yaw;
    this.p = p;
    this.h = h;
    this.g = e.g;
    this.bank = e.bank;
  }
}
