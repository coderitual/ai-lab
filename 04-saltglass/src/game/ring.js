// The Ringwall: the one road of the demo, as data. Everything that needs to know where the road is asks this: the
// bike, the traffic, the city that is built along it, the round map of the HUD.
//
// x east, z south, y up, metres; the sea lies at y = 0. The road is driven clockwise: north along the barrage with the
// sea on the left, east through the city, round and down to the quay, west past Eel Stairs, up and back.
// Across the road `lat` counts to the right of the middle of the three lanes.

import { clamp, lerp, mod, smooth } from '../engine/math.js';
import { TWIN } from '../assets/lanes.js';

/** Where the road goes: x, z, height of the deck. */
const KNOTS = [
  [-262, 392, 15],
  [-300, 288, 15],
  [-338, 184, 15],
  [-376, 80, 15],
  [-414, -24, 15],
  [-446, -126, 15.5],
  [-448, -226, 16.5],
  [-398, -308, 17.5],
  [-306, -352, 18],
  [-204, -366, 18],
  [-100, -368, 18],
  [4, -362, 18],
  [108, -352, 18],
  [210, -346, 17.6],
  [306, -338, 16.6],
  [388, -302, 14.4],
  [428, -226, 11.4],
  [420, -140, 8.2],
  [368, -70, 5.2],
  [286, -22, 3.4],
  [196, 10, 2.8],
  [104, 42, 2.8],
  [12, 78, 2.8],
  [-66, 126, 3.8],
  [-108, 204, 6.6],
  [-118, 292, 9.8],
  [-128, 372, 12.6],
  [-160, 430, 14.4],
  [-212, 442, 15],
];

/** Stretches by name; filled in with distances below. */
const MARKS = {
  start: 0,
  gateA: 1,
  curve: 5,
  city: 9,
  split: 14,
  ramp: 16,
  quay: 19,
  stairs: 20.55,
  rise: 23,
  back: 27,
};

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t,
    t3 = t2 * t;
  return p1.map(
    (_, k) =>
      0.5 *
      (2 * p1[k] +
        (p2[k] - p0[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
        (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3),
  );
}

export class Ring {
  constructor() {
    const n = KNOTS.length,
      raw = [],
      knotAt = [];
    for (let i = 0; i < n; i++) {
      knotAt.push(raw.length);
      for (let k = 0; k < 40; k++)
        raw.push(catmull(KNOTS[mod(i - 1, n)], KNOTS[i], KNOTS[(i + 1) % n], KNOTS[(i + 2) % n], k / 40));
    }
    // even steps along it, then ironed smooth
    const len = [0];
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1],
        b = raw[i % raw.length];
      len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const total = len[raw.length],
      N = Math.round(total);
    let pts = [];
    for (let i = 0, j = 0; i < N; i++) {
      const s = (i / N) * total;
      while (len[j + 1] < s) j++;
      const t = (s - len[j]) / (len[j + 1] - len[j]),
        a = raw[j],
        b = raw[(j + 1) % raw.length];
      pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
    }
    for (let q = 0; q < 220; q++)
      pts = pts.map((p, i) => {
        const a = pts[(i - 1 + N) % N],
          b = pts[(i + 1) % N];
        return [
          p[0] * 0.5 + (a[0] + b[0]) * 0.25,
          p[1] * 0.5 + (a[1] + b[1]) * 0.25,
          p[2] * 0.5 + (a[2] + b[2]) * 0.25,
        ];
      });
    this.n = N;
    let L = 0;
    this.s = new Float32Array(N + 1);
    for (let i = 0; i < N; i++) {
      const b = pts[(i + 1) % N];
      this.s[i] = L;
      L += Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]);
    }
    this.s[N] = L;
    this.length = L;
    this.step = L / N;
    this.x = new Float32Array(N);
    this.z = new Float32Array(N);
    this.y = new Float32Array(N);
    this.h = new Float32Array(N);
    this.k = new Float32Array(N);
    this.g = new Float32Array(N);
    pts.forEach((p, i) => {
      this.x[i] = p[0];
      this.z[i] = p[1];
      this.y[i] = p[2];
    });
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N,
        b = (i + 1) % N;
      this.h[i] = Math.atan2(this.x[b] - this.x[a], -(this.z[b] - this.z[a])); // heading from north, clockwise
      this.g[i] = (this.y[b] - this.y[a]) / (2 * this.step);
    }
    for (let i = 0; i < N; i++) {
      const a = this.h[(i - 2 + N) % N],
        b = this.h[(i + 2) % N];
      this.k[i] = (mod(b - a + Math.PI, Math.PI * 2) - Math.PI) / (4 * this.step);
    }
    for (let q = 0; q < 8; q++) {
      const c = this.k.slice();
      for (let i = 0; i < N; i++) this.k[i] = (c[(i - 3 + N) % N] + 2 * c[i] + c[(i + 3) % N]) / 4;
    }
    /** @type {Record<string, number>} distances of the named places */
    this.marks = {};
    for (const m in MARKS) {
      const i = Math.floor(MARKS[m]),
        f = MARKS[m] - i,
        a = raw[knotAt[i]],
        b = raw[knotAt[(i + 1) % n]];
      this.marks[m] = this.find(lerp(a[0], b[0], f), lerp(a[1], b[1], f)).s;
    }
    this.marks.start = 0;
    this.marks.close = this.marks.split - 118; // from here the left lane is painted shut
    this.fork = this.at(this.marks.split - 60, {}); // from here the other carriageway goes straight on
  }

  /** Everything about the road at a distance: place, unit vectors ahead and to the right, bend, slope, banking. */
  at(s, out = {}) {
    s = mod(s, this.length);
    const f = s / this.step,
      i = Math.floor(f) % this.n,
      j = (i + 1) % this.n,
      t = f - Math.floor(f);
    out.x = lerp(this.x[i], this.x[j], t);
    out.z = lerp(this.z[i], this.z[j], t);
    out.y = lerp(this.y[i], this.y[j], t);
    const d = mod(this.h[j] - this.h[i] + Math.PI, Math.PI * 2) - Math.PI;
    out.h = this.h[i] + d * t;
    out.k = lerp(this.k[i], this.k[j], t);
    out.g = lerp(this.g[i], this.g[j], t);
    out.fx = Math.sin(out.h);
    out.fz = -Math.cos(out.h);
    out.rx = -out.fz;
    out.rz = out.fx;
    out.bank = clamp(out.k * 4.6, -0.07, 0.07); // rises to the outside
    out.s = s;
    return out;
  }
  /** A point of the deck. */
  point(s, lat, up = 0) {
    const a = this.at(s, TMP);
    return [a.x + a.rx * lat, a.y + up - lat * a.bank, a.z + a.rz * lat];
  }
  /** The nearest distance along the road and the offset to the right. hint: a distance to look near. */
  find(x, z, hint) {
    let best = 0,
      bd = Infinity;
    const N = this.n,
      go = (i) => {
        const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      };
    if (hint === undefined) for (let i = 0; i < N; i += 1) go(i);
    else {
      const c = Math.round(hint / this.step);
      for (let i = -30; i <= 30; i++) go(mod(c + i, N));
    }
    const h = this.h[best],
      dx = x - this.x[best],
      dz = z - this.z[best];
    const along = dx * Math.sin(h) - dz * Math.cos(h),
      lat = dx * Math.cos(h) + dz * Math.sin(h);
    return { s: mod(best * this.step + along, this.length), lat };
  }
  /** The paved width and lanes at a distance: { l, r: edges, n: lanes, c: middle of the lanes }. */
  width(s) {
    const m = this.marks || {},
      a = m.split ?? 1e9,
      b = m.rise ?? 1e9;
    s = mod(s, this.length);
    // three lanes on the wall and in the city; the left one ends at the split, and comes back on the way up
    const two = smooth(a - 30, a + 50, s) * (1 - smooth(b + 60, b + 150, s));
    return { l: lerp(-6.3, -2.9, two), r: lerp(7.2, 7.4, two), two };
  }
  /** The leftmost lane that is open: 0, or 1 from where the left one is given up until it is back on the way up. */
  first(s) {
    s = mod(s, this.length);
    return s > this.marks.close - 20 && s < this.marks.rise + 150 ? 1 : 0;
  }
  /** Ahead of the split the left lane is hatched from the kerb to this line; null where nothing is painted. */
  shut(s) {
    const a = this.marks.split,
      w = this.width(s);
    if (s < this.marks.close || s > a + 48) return null;
    return Math.max(w.l, lerp(w.l, -1.9, smooth(this.marks.close, a - 84, s)));
  }
  /** Like at(), for the other carriageway: beside ours as far as the split, then straight on into its tunnel. */
  atOther(s, out = {}) {
    const f = this.fork,
      d = s - f.s;
    this.at(s, out);
    if (d <= 0) return out;
    // it goes down with ours at first, then keeps to the level of the apron before the gates
    const side = out.y + TWIN * out.bank,
      low = f.y - 0.98,
      y = Math.max(side, low),
      bank = f.bank * (1 - smooth(0, 30, d));
    out.x = f.x + f.fx * d;
    out.z = f.z + f.fz * d;
    out.h = f.h;
    out.fx = f.fx;
    out.fz = f.fz;
    out.rx = f.rx;
    out.rz = f.rz;
    out.k = 0;
    out.bank = bank;
    out.g = side > low ? out.g : 0;
    out.y = y - TWIN * bank;
    out.s = s;
    return out;
  }
  /** A point of the other carriageway; lat still counts from the middle of ours. */
  other(s, lat, up = 0) {
    const a = this.atOther(s, TMP);
    return [a.x + a.rx * lat, a.y + up - lat * a.bank, a.z + a.rz * lat];
  }
  /** How far a rider can go: the kerbs, and at the split a few metres out over the painted wedge. */
  edge(s) {
    const w = this.width(s),
      a = this.marks.split;
    s = mod(s, this.length);
    return { l: w.l - 3.2 * smooth(a - 14, a + 8, s) * (1 - smooth(a + 14, a + 36, s)), r: w.r };
  }
  /** Is this stretch one with the other carriageway beside it? */
  twin(s) {
    s = mod(s, this.length);
    return s < this.marks.split - 40;
  }
}
const TMP = {};
