// The other people on the road. A set number of cars is kept about the rider: whoever falls too far behind is taken
// out of sight and comes back far ahead. They keep their distance, change lanes when held up, merge where a lane ends.

import { TRAFFIC } from './config.js';
import { PAINTS } from '../assets/cars.js';
import { hex } from '../engine/mesh.js';
import { mod, damp, clamp } from '../engine/math.js';
import { TWIN } from '../assets/lanes.js';

const lin = (c) => hex(c).map((v) => (v / 255) ** 2.2);
const SIZE = { saloon: [4.72, 1.88], coupe: [4.52, 1.94], van: [4.62, 1.92], cab: [4.36, 1.84], hauler: [9.2, 2.46] };
const MIX = ['saloon', 'van', 'saloon', 'coupe', 'cab', 'saloon', 'van', 'hauler', 'coupe', 'saloon', 'cab', 'van'];

export class Traffic {
  constructor(ring, rng, amount = 1) {
    this.ring = ring;
    this.rng = rng;
    this.cars = [];
    const n = Math.round(TRAFFIC.own * amount),
      m = Math.round(TRAFFIC.other * amount);
    for (let i = 0; i < n + m; i++) this.cars.push(this.make(i, i < n ? 1 : -1));
  }
  make(i, dir) {
    const r = this.rng,
      kind = MIX[(i * 5 + (dir < 0 ? 3 : 0)) % MIX.length],
      [lo, hi] = dir > 0 ? TRAFFIC.speed : TRAFFIC.otherSpeed;
    return {
      i,
      dir,
      kind,
      L: SIZE[kind][0],
      W: SIZE[kind][1],
      paint: lin(kind === 'cab' ? '#e2dccb' : PAINTS[(i * 7 + 1) % PAINTS.length]),
      s: 0,
      lane: r.int(0, 2),
      lat: 0,
      v: 0,
      want: r.range(lo, hi) * (kind === 'hauler' ? 0.82 : 1),
      slip: 0,
      brake: 0,
      spin: 0,
      nudge: 0,
      off: false,
      wait: r.range(1, 6),
    };
  }
  laneLat(lane, s) {
    // where the left lane has gone, its cars move over
    const two = this.ring.width(s).two;
    return lane === 0 ? TRAFFIC.lanes[0] + (TRAFFIC.lanes[1] - TRAFFIC.lanes[0]) * two : TRAFFIC.lanes[lane];
  }
  /** Deals the cars out along the road round a place. */
  scatter(s0) {
    const own = this.cars.filter((c) => c.dir > 0),
      other = this.cars.filter((c) => c.dir < 0),
      r = this.rng;
    own.forEach((c, i) => {
      c.s = mod(s0 - 60 + ((TRAFFIC.ahead + 40) * (i + r.range(0.1, 0.9))) / own.length, this.ring.length);
      c.lane = (i * 2 + r.int(0, 1)) % 3;
      c.lat = this.laneLat(c.lane, c.s);
      c.v = c.want;
      c.off = false;
    });
    other.forEach((c, i) => {
      c.s = s0 - 60 + ((TRAFFIC.ahead + 60) * (i + r.range(0.1, 0.9))) / other.length;
      c.lane = (i * 2 + 1) % 3;
      c.lat = -TWIN + TRAFFIC.lanes[c.lane];
      c.v = c.want;
    });
    // nobody on top of the rider, or of each other
    for (const c of own)
      for (let k = 0; k < 40; k++) {
        const d = this.gap(s0, c.s);
        if (
          Math.abs(d) > 9 + c.L / 2 &&
          !own.some((o) => o !== c && o.lane === c.lane && Math.abs(this.gap(o.s, c.s)) < (o.L + c.L) / 2 + 3)
        )
          break;
        c.s = mod(c.s + 5, this.ring.length);
        c.lat = this.laneLat(c.lane, c.s);
      }
  }
  gap(a, b) {
    const L = this.ring.length;
    return mod(b - a + L / 2, L) - L / 2;
  }
  step(dt, rider) {
    const { ring, rng, cars } = this,
      dark = ring.marks.split + 95; // where the tunnel hides who comes and goes
    for (const c of cars) {
      if (c.dir < 0) {
        // the other carriageway: from the tunnel to the south gate
        c.v = damp(c.v, c.want, 0.5, dt);
        let near = 1e9;
        for (const o of cars)
          if (o !== c && o.dir < 0 && o.lane === c.lane && o.s < c.s)
            near = Math.min(near, c.s - o.s - (c.L + o.L) / 2);
        if (near < 22) c.v = Math.min(c.v, c.want * clamp((near - 4) / 18));
        c.s -= c.v * dt;
        c.spin += (c.v / 0.335) * dt;
        const lo = Math.max(-58, rider.s - TRAFFIC.behind - 60),
          hi = Math.min(dark, rider.s + TRAFFIC.ahead + 90);
        if (c.s < lo) {
          c.s = hi + rng.range(0, 40);
          c.lane = rng.int(0, 2);
        }
        if (c.s > hi + 60) c.s = lo + rng.range(0, 60);
        c.lat = -TWIN + TRAFFIC.lanes[c.lane];
        c.off = c.s > dark - 2 || c.s < -56 || rider.s > ring.marks.ramp + 80;
        continue;
      }
      // who is in front, in my lane?
      let gap = 1e9,
        lead = c.want;
      const see = (s, lat, W, L, v) => {
        const d = this.gap(c.s, s) - (c.L + L) / 2;
        if (d > -2 && d < gap && Math.abs(lat - c.lat) < (c.W + W) / 2 + 0.15) {
          gap = d;
          lead = v;
        }
      };
      for (const o of cars) if (o !== c && o.dir > 0) see(o.s, o.lat, o.W, o.L, o.v);
      see(rider.s, rider.lat, 0.9, 2.2, rider.v);
      // the left lane is given up ahead of the split: whoever is in it finds a gap in good time, and hangs back for one
      const toEnd = this.gap(c.s, ring.marks.close),
        leave = c.lane === 0 && toEnd < 330 && toEnd > -900;
      if (leave && (this.clear(c, 1, rider) || toEnd < 6)) c.lane = 1;
      const bend = 1 - Math.min(0.55, Math.abs(ring.at(c.s, T).k) * 34),
        goal = c.want * bend * (leave && c.lane === 0 ? 0.35 + 0.5 * clamp(toEnd / 300) : 1),
        safe = 3.5 + c.v * 0.9;
      let a = 1.8 * (1 - (c.v / goal) ** 4);
      if (gap < 90) {
        const close = c.v - lead,
          star = safe + (c.v * close) / 6;
        a -= 1.8 * (Math.max(star, 0) / Math.max(gap, 0.8)) ** 2;
      }
      a = clamp(a, -9, 2.2);
      c.v = Math.max(0, c.v + a * dt + c.nudge * dt * 6);
      c.nudge = damp(c.nudge, 0, 4, dt);
      c.brake = damp(c.brake, a < -0.9 ? 1 : 0, 9, dt);
      c.s = mod(c.s + c.v * dt, ring.length);
      c.spin += (c.v / 0.335) * dt;
      // held up: look for a lane
      c.wait -= dt;
      if (c.wait < 0) {
        c.wait = rng.range(1.5, 5);
        if (gap < 26 && lead < c.want - 1.5) {
          const opt = [c.lane - 1, c.lane + 1].filter(
            (l) => l >= ring.first(c.s) && l <= 2 && this.clear(c, l, rider),
          );
          if (opt.length) c.lane = rng.pick(opt);
        }
      }
      const to = this.laneLat(c.lane, c.s),
        was = c.lat;
      c.lat += clamp(to - c.lat, -1.25 * dt, 1.25 * dt) * Math.min(1, c.v / 6);
      c.slip = damp(c.slip, (c.lat - was) / dt / Math.max(c.v, 5), 6, dt);
      // round again
      const d = this.gap(rider.s, c.s);
      if (d < -TRAFFIC.behind || d > TRAFFIC.ahead + 40) this.renew(c, rider, d < 0);
    }
  }
  clear(c, lane, rider) {
    const lat = TRAFFIC.lanes[lane];
    const near = (s, l, L) => Math.abs(l - lat) < 2 && Math.abs(this.gap(c.s, s)) < (c.L + L) / 2 + 7;
    if (near(rider.s, rider.lat, 2.2)) return false;
    return !this.cars.some(
      (o) => o !== c && o.dir > 0 && (near(o.s, o.lat, o.L) || (o.lane === lane && near(o.s, lat, o.L))),
    );
  }
  /** Deals a car in again far ahead (or behind a slow rider), where there is room for it. */
  renew(c, rider, ahead) {
    const base = ahead || rider.v > 14 ? TRAFFIC.ahead - 30 : -TRAFFIC.behind + 4,
      dir = base > 0 ? 1 : -1,
      first = this.rng.int(0, 2);
    for (let i = 0; i < 9; i++) {
      const s = mod(
          rider.s + base + dir * (Math.floor(i / 3) * 16 + (i === 0 ? this.rng.range(0, 14) : 0)),
          this.ring.length,
        ),
        lane = this.ring.first(s) ? 1 + ((first + i) % 2) : (first + i) % 3,
        lat = this.laneLat(lane, s);
      if (
        this.cars.some(
          (o) =>
            o !== c && o.dir > 0 && Math.abs(o.lat - lat) < 2.4 && Math.abs(this.gap(o.s, s)) < (o.L + c.L) / 2 + 5,
        )
      )
        continue;
      c.s = s;
      c.lane = lane;
      c.lat = lat;
      c.v = c.want;
      c.brake = 0;
      c.slip = 0;
      return true;
    }
    return false; // no room: it goes on where it is, out of sight, and asks again
  }
  /** The road under a car, and where on it the car stands. */
  under(c, out) {
    return c.dir < 0 ? this.ring.atOther(c.s, out) : this.ring.at(c.s, out);
  }
  where(c) {
    return c.dir < 0 ? this.ring.other(c.s, c.lat) : this.ring.point(c.s, c.lat);
  }
  /** Those the rider could touch. */
  near(s) {
    return this.cars.filter((c) => c.dir > 0 && Math.abs(this.gap(s, c.s)) < 14);
  }
}
const T = {};
