// The course in the dry dock: glass floats and painted plates that swing out over the water, and what a tracer does
// to them. State only; Cast draws it and Sound listens.

import { DOCK } from '../assets/dock.js';
import { TOOL } from './config.js';
import { damp, clamp } from '../engine/math.js';

const COLS = ['sea', 'coral', 'apricot', 'violet', 'lime', 'ice'];

export class Range {
  constructor(rng) {
    this.rng = rng;
    this.targets = [];
    this.shots = []; // tracers in the air: from, to, age
    this.bits = []; // splinters
    this.events = [];
    this.state = 'idle'; // idle, ready, run, done
    this.t = 0;
    this.best = 0;
    this.reset();
  }
  reset() {
    this.score = 0;
    this.fired = 0;
    this.hits = 0;
    this.wave = 0;
    this.left = 0;
    this.streak = 0;
    this.targets.length = 0;
  }
  begin() {
    this.reset();
    this.state = 'ready';
    this.t = 3.2;
    this.events.push({ kind: 'count', n: 3 });
  }
  /** Floats hanging about for show, before and between courses. */
  dress() {
    if (this.targets.length) return;
    [
      [-2.1, 9],
      [0, 13],
      [2.1, 17],
      [-2.1, 22],
      [0, 29],
      [2.1, 34],
    ].forEach(([x, z], i) => this.hang(x, z, 'float', i, { still: true }));
  }
  hang(x, z, kind, i, o = {}) {
    const r = this.rng;
    this.targets.push({
      x0: x,
      x,
      z,
      y: 1.15 + (i % 3) * 0.42,
      kind,
      col: COLS[(i * 5 + 2) % COLS.length],
      r: kind === 'float' ? 0.21 : 0.27,
      a: r.next() * 6,
      sway: o.still ? 0.06 : 0.1,
      slide: o.slide || 0,
      rate: o.rate || 0,
      drop: o.still ? 1 : 0,
      life: o.life || 1e9,
      dead: false,
      turn: 0,
      spin: 0,
      gone: 0,
      still: !!o.still,
    });
  }
  next() {
    const w = ++this.wave,
      r = this.rng;
    this.targets.length = 0;
    this.events.push({ kind: 'wave', n: w });
    if (w === 1)
      [
        [-2.1, 8],
        [0, 11],
        [2.1, 14],
        [-2.1, 18],
      ].forEach(([x, z], i) => this.hang(x, z, 'float', i));
    else if (w === 2)
      [
        [0, 9],
        [-2.1, 13],
        [2.1, 13],
        [0, 20],
        [-2.1, 26],
      ].forEach(([x, z], i) =>
        this.hang(x, z, i % 2 ? 'plate' : 'float', i + 4, { slide: 1.15, rate: 0.9 + i * 0.12 }),
      );
    else
      [
        [-2.1, 10],
        [2.1, 12],
        [0, 16],
        [-2.1, 21],
        [2.1, 25],
        [0, 32],
      ].forEach(([x, z], i) =>
        this.hang(x, z, i % 3 === 2 ? 'plate' : 'float', i + 9, { slide: 1.7, rate: 1.4 + r.next() * 0.5 }),
      );
    this.left = 13 + w * 2;
  }
  step(dt) {
    this.t -= dt;
    if (this.state === 'ready') {
      const n = Math.ceil(this.t),
        was = Math.ceil(this.t + dt);
      if (n !== was && n > 0) this.events.push({ kind: 'count', n });
      if (this.t <= 0) {
        this.state = 'run';
        this.next();
      }
    } else if (this.state === 'run') {
      this.left -= dt;
      const up = this.targets.filter((t) => !t.dead).length;
      if (!up || this.left <= 0) {
        if (!up) {
          const b = Math.round(this.left * 12);
          this.score += b;
          this.events.push({ kind: 'clear', bonus: b });
        }
        if (this.wave >= 3) {
          this.state = 'done';
          this.t = 0;
          this.best = Math.max(this.best, this.score);
          this.events.push({ kind: 'done', score: this.score });
        } else this.next();
      }
    }
    for (const t of this.targets) {
      t.a += dt;
      t.drop = damp(t.drop, 1, 4.5, dt);
      t.x = t.x0 + (t.slide ? Math.sin(t.a * t.rate) * t.slide * (t.x0 === 0 ? 1.5 : 0.9) : 0);
      t.x = clamp(t.x, -DOCK.hw + 0.5, DOCK.hw - 0.5);
      t.turn += t.spin * dt;
      t.spin = damp(t.spin, 0, 1.2, dt);
      if (t.dead) t.gone += dt;
    }
    for (const s of this.shots) s.age += dt;
    this.shots = this.shots.filter((s) => s.age < 0.16);
    for (const b of this.bits) {
      b.age += dt;
      b.v[1] -= 9.8 * dt * (b.air ? 0.15 : 1);
      for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt;
      if (b.p[1] < DOCK.water && !b.wet) {
        b.wet = true;
        b.v = [b.v[0] * 0.1, 0, b.v[2] * 0.1];
        b.p[1] = DOCK.water + 0.01;
        b.life = Math.min(b.life, b.age + 0.35);
      }
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }
  /** A tracer from o along d (unit), in the dock's frame. @returns {{at: number[], hit: object|null}} */
  fire(o, d) {
    this.fired++;
    let best = TOOL.range,
      hit = null;
    for (const t of this.targets) {
      if (t.dead) continue;
      const c = [t.x + Math.sin(t.a * 1.3) * t.sway, t.y + (1 - t.drop) * 2.6, t.z],
        v = [c[0] - o[0], c[1] - o[1], c[2] - o[2]],
        b = v[0] * d[0] + v[1] * d[1] + v[2] * d[2],
        h = Math.hypot(...v) ** 2 - b * b;
      if (b > 0 && b < best && h < (t.r * 1.12) ** 2) {
        best = b;
        hit = t;
        hit.off = Math.sqrt(h) / t.r;
      }
    }
    // or a wall, the water, the gate
    if (!hit) {
      const side = (v, dv, lo, hi) => (dv > 1e-6 ? (hi - v) / dv : dv < -1e-6 ? (lo - v) / dv : 1e9);
      best = Math.min(
        side(o[0], d[0], -DOCK.hw, DOCK.hw),
        side(o[1], d[1], o[2] + 0 < 0 && o[2] + d[2] * 2 < 0 ? 0 : DOCK.water, 4.6),
        side(o[2], d[2], DOCK.back, DOCK.L - 0.6),
        TOOL.range,
      );
    }
    const at = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
    if (hit) {
      this.hits++;
      this.streak++;
      const far = hit.z,
        pts = Math.round(
          (hit.kind === 'float' ? 50 : 40) + far * 2 + (hit.off < 0.35 ? 25 : 0) + Math.min(5, this.streak - 1) * 10,
        );
      if (this.state === 'run') this.score += pts;
      this.events.push({
        kind: hit.kind === 'float' ? 'smash' : 'ring',
        at,
        pts,
        col: hit.col,
        scored: this.state === 'run',
        centre: hit.off < 0.35,
      });
      if (hit.kind === 'float') {
        hit.dead = true;
        this.shatter([hit.x, hit.y, hit.z], hit.col, d);
      } else {
        hit.spin = 26;
        hit.dead = true;
        this.spark(at, d);
      }
    } else {
      this.streak = 0;
      this.events.push({ kind: at[1] <= DOCK.water + 0.02 ? 'splash' : 'wall', at });
      this.spark(at, d, at[1] <= DOCK.water + 0.02);
    }
    return { at, hit };
  }
  shatter(p, col, d) {
    const r = this.rng;
    for (let i = 0; i < 34; i++) {
      const a = r.next() * 6.28,
        u = r.next() * 2 - 1,
        s = Math.sqrt(1 - u * u),
        v = 1.2 + r.next() * 3.4,
        n = [Math.cos(a) * s, u, Math.sin(a) * s];
      this.bits.push({
        p: [p[0] + n[0] * 0.15, p[1] + n[1] * 0.15, p[2] + n[2] * 0.15],
        v: [n[0] * v + d[0] * 2.2, n[1] * v + 1.4, n[2] * v + d[2] * 2.6],
        age: 0,
        life: 1.6 + r.next(),
        size: 0.015 + r.next() * 0.045,
        col,
        glass: true,
        spin: r.next() * 9,
      });
    }
  }
  spark(p, d, water) {
    const r = this.rng;
    for (let i = 0; i < 12; i++)
      this.bits.push({
        p: p.slice(),
        v: [(r.next() - 0.5) * 3 - d[0] * 2, r.next() * (water ? 4.5 : 2.5), (r.next() - 0.5) * 3 - d[2] * 2.5],
        age: 0,
        life: 0.25 + r.next() * 0.4,
        size: 0.008 + r.next() * 0.012,
        col: water ? 'ice' : 'apricot',
        glass: false,
      });
  }
}
