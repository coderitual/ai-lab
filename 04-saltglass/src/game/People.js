// Who is about on foot. Each person is a body, three colours and something to do: walk a round, mind a stall, sit,
// stand talking. Positions are in the world; the paths are given in the frames of the places.

import { buildFigure, Skeleton, poseWalk, poseSit, poseSlump } from '../assets/figure.js';
import { buildHead, FACES } from '../assets/faces.js';
import { BODY, COATS, LEGS, HATS } from '../assets/bodies.js';
import { dyes } from '../assets/rider.js';
import { Z } from '../assets/World.js';
import { SEAT, SLUMP } from '../assets/quay.js';
import { frameAt, angleDelta, damp } from '../engine/math.js';

export class People {
  constructor(cast, rng, frames, tier) {
    this.cast = cast;
    this.rng = rng;
    this.f = frames;
    // the two one talks to are grown in finer cells than the crowd
    const res = {
      low: [0.03, 0.018, 0.009, 0.0046],
      medium: [0.026, 0.015, 0.0076, 0.004],
      high: [0.021, 0.013, 0.006, 0.0034],
    }[tier];
    this.body = {};
    this.heads = {};
    for (const k in BODY) {
      const own = FACES[k].crowd ? 0 : 1;
      this.body[k] = buildFigure(cast.ctx, BODY[k], res[own]);
      this.heads[k] = buildHead(cast.ctx, FACES[k], res[2 + own]);
    }
    this.voice = null; // who is speaking
    this.list = [];
    const r = rng,
      Q = frames.quay,
      kinds = ['hood', 'souwester', 'poncho', 'jacket'];
    const less = tier === 'low' ? 0.6 : 1;
    // the market: stallholders, people on their rounds, talkers, a few who sit
    const keep = [
      [-30, 7.75, 1],
      [-19, 7.75, 1],
      [14, 7.75, 1],
      [26, 7.75, 1],
      [-22.6, 10.25, 0],
      [12.5, 10.25, 0],
      [24.4, 10.25, 0],
      [-7.5, 17.75, 1],
      [4.5, 17.75, 1],
      [27, 17.75, 1],
    ];
    keep
      .filter((_, i) => i < keep.length * less)
      .forEach(([x, z, back], i) =>
        this.add({
          zone: Z.QUAY,
          kind: kinds[(i * 3 + 1) % 4],
          do: 'mind',
          at: Q.to(x, 0, z),
          face: Q.yaw + (back ? Math.PI : 0),
        }),
      );
    const rounds = [
      [
        [-34, 13.6],
        [33, 14.2],
      ],
      [
        [34, 13.2],
        [-20, 14.0],
        [-13.8, 20],
        [-14, 28.4],
        [-30, 28.8],
        [-14, 28.4],
        [-13.8, 20],
      ],
      [
        [-30, 3.9],
        [30, 4.2],
      ],
      [
        [30, 28.6],
        [12, 28.2],
        [12, 19.6],
        [36, 14.6],
        [12, 19.6],
        [12, 28.2],
      ],
      [
        [-6, 4.3],
        [-9.3, 9],
        [-9.6, 14],
        [30, 14.6],
        [-9.6, 14],
        [-9.3, 9],
      ],
      [
        [8, 28.4],
        [-28, 28.0],
      ],
      [
        [36, 12.6],
        [2, 13.3],
        [2, 4.4],
        [34, 4.6],
        [2, 4.4],
        [2, 13.3],
      ],
    ];
    rounds
      .filter((_, i) => i < rounds.length * less)
      .forEach((p, i) => {
        this.add({
          zone: Z.QUAY,
          kind: kinds[(i * 5 + 2) % 4],
          do: 'walk',
          path: p.map(([x, z]) => Q.to(x, 0, z)),
          leg: i % p.length,
          t: r.next(),
          speed: r.range(1.0, 1.45),
        });
      });
    for (const [x, z, a] of [
      [8.3, 14.6, 0.6],
      [9.2, 15.2, -2.4],
      [-33.2, 5.2, 1.2],
      [-32.4, 5.9, -2.0],
      [33.0, 27.9, 2.2],
      [32.2, 27.4, -0.9],
    ])
      this.add({ zone: Z.QUAY, kind: r.pick(kinds), do: 'talk', at: Q.to(x, 0, z), face: Q.yaw + a });
    for (const [x, z, h, a] of [
      [-5.1, 31.86, 0.75, 0.1],
      [-10.3, 31.86, 0.75, -0.2],
      [SEAT[0], SEAT[1], 0.54, Math.PI],
    ])
      this.add({ zone: Z.QUAY, kind: r.pick(kinds), do: 'sit', at: Q.to(x, 0, z), face: Q.yaw + a, h });
    this.hedda = this.add({
      zone: Z.QUAY,
      kind: 'hedda',
      do: 'mind',
      at: Q.to(...frames.heddaAt),
      face: Q.yaw + Math.PI,
      name: 'Hedda',
      dye: ['#8a2f22', '#3a342c', '#c8b48a'],
    });
    // someone for whom the evening is over already
    this.add({
      zone: Z.QUAY,
      kind: 'hood',
      do: 'slump',
      at: Q.to(SLUMP[0], 0, SLUMP[1]),
      face: Q.yaw + SLUMP[2],
      dye: ['#7a7466', '#3a342c', '#5a5a4a'],
    });
    // the gallery
    const K = frames.kiln,
      D = Math.PI / 180;
    for (const [rr, a, face, d] of [
      [8.65, -57, 0, 'talk'],
      [8.75, -51, 180, 'talk'],
      [8.6, 44, 180, 'lean'],
    ])
      this.add({
        zone: Z.KILN,
        kind: r.pick(['hood', 'jacket', 'poncho']),
        do: d,
        at: K.to(rr, a * D, 0),
        face: K.yaw + a * D + (face ? Math.PI : 0) + (d === 'talk' ? (face ? 0.9 : -1.2) : 0),
      });
    this.add({
      zone: Z.KILN,
      kind: 'hood',
      do: 'walk',
      path: [-84, -60, -36, -12, 12, 36, 56, 36, 12, -12, -36, -60].map((a) => K.to(9.55, a * D, 0)),
      leg: 7,
      t: 0,
      speed: 1.05,
    });
    // Marit, on her stage
    const F = frames.dock;
    this.marit = this.add({
      zone: Z.DOCK,
      kind: 'marit',
      do: 'watch',
      at: F.to(2.35, 0, -2.5),
      face: F.yaw + 2.5,
      name: 'Marit Sund',
      dye: ['#6a4a2c', '#2f3a40', '#8a3a2a'],
    });
  }
  add(o) {
    const r = this.rng,
      p = {
        p: o.at ? o.at.slice() : o.path[o.leg].slice(),
        face: 0,
        phase: r.next() * 6,
        seed: r.next() * 20,
        k: new Skeleton(),
        v: 0,
        look: 0,
        ...o,
      };
    const dye = o.dye || [r.pick(COATS), r.pick(LEGS), r.pick(HATS)];
    p.m = this.cast.mover({
      mesh: this.body[o.kind].mesh,
      surf: 'skin',
      zones: o.zone,
      radius: 1.1,
      cy: 0.9,
      noProbe: true,
      far: 90,
      lod: 1,
      tune: dyes(dye),
    });
    p.top = this.cast.mover({
      mesh: this.heads[o.kind].mesh,
      surf: 'skin',
      zones: o.zone,
      radius: 1.1,
      cy: 0.9,
      noProbe: true,
      far: 90,
      lod: 1,
      tune: dyes(dye),
    });
    this.list.push(p);
    return p;
  }
  /** Moves everyone in the zones that are on. eye: where the player stands, so that people make way. */
  step(dt, mask, eye) {
    for (const p of this.list) {
      if (!(p.zone & mask)) continue;
      if (p.name) {
        // turns to whoever talks to them, and back to the work
        p.home ??= p.face;
        const want = p.speaking ? Math.atan2(eye[0] - p.p[0], eye[2] - p.p[2]) : p.home;
        p.face += angleDelta(p.face, want) * (1 - Math.exp(-4.5 * dt));
      }
      if (p.do !== 'walk') continue;
      const to = p.path[(p.leg + 1) % p.path.length],
        dx = to[0] - p.p[0],
        dz = to[2] - p.p[2],
        d = Math.hypot(dx, dz);
      const ex = eye[0] - p.p[0],
        ez = eye[2] - p.p[2],
        near = Math.hypot(ex, ez),
        ahead = (ex * Math.sin(p.face) + ez * Math.cos(p.face)) / (near || 1);
      const want = near < 1.15 && ahead > 0.3 ? 0 : p.speed;
      p.v = damp(p.v, want, 5, dt);
      if (d < 0.35) p.leg = (p.leg + 1) % p.path.length;
      else {
        p.face += angleDelta(p.face, Math.atan2(dx, dz)) * (1 - Math.exp(-4 * dt));
        p.p[0] += Math.sin(p.face) * p.v * dt;
        p.p[2] += Math.cos(p.face) * p.v * dt;
      }
      p.p[1] = this.f.floor(p.p, p.zone);
      p.phase += p.v * dt * 4.25;
    }
  }
  /** Poses those who can be seen. */
  stage(time, mask, eye) {
    for (const p of this.list) {
      const m = p.m,
        dx = eye[0] - p.p[0],
        dz = eye[2] - p.p[2],
        d = Math.hypot(dx, dz);
      if (!(p.zone & mask) || d > 88) {
        m.hidden = true;
        m.fresh = true;
        p.k.fresh = true;
        if (p.top) {
          p.top.hidden = true;
          p.top.fresh = true;
        }
        continue;
      }
      m.hidden = false;
      const jaw =
        this.voice === p.name && p.name
          ? 0.015 + 0.085 * Math.max(0, Math.sin(time * 17 + p.seed) * 0.6 + Math.sin(time * 9.3 + p.seed) * 0.5)
          : 0;
      const k = p.k,
        s = p.seed,
        to = angleDelta(p.face, Math.atan2(dx, dz)),
        see = d < 4.2 && Math.abs(to) < 1.3 ? to * 0.8 : 0;
      p.look = damp(p.look, see, 4, 1 / 60);
      if (p.do === 'walk') poseWalk(k, p.phase, Math.min(1.15, p.v / 1.35), { time, seed: s, look: p.look });
      else if (p.do === 'sit')
        poseSit(k, p.h, {
          time,
          seed: s,
          handL: [0.12, p.h + 0.42, 0.42],
          handR: [
            -0.14,
            p.h + 0.42 + Math.max(0, Math.sin(time * 0.7 + s)) * 0.16,
            0.42 - Math.max(0, Math.sin(time * 0.7 + s)) * 0.12,
          ],
        });
      else if (p.do === 'slump') poseSlump(k, { time, seed: s });
      else {
        const a = Math.sin(time * 1.1 + s),
          b = Math.sin(time * 0.73 + s * 2),
          g = Math.max(0, Math.sin(time * 0.43 + s));
        const o = { time, seed: s, look: p.look || b * 0.25, wide: 0.03, stance: 0.05, jaw };
        if (p.do === 'mind') {
          o.handL = [0.24, 1.02 + g * a * 0.05, 0.4];
          o.handR = [-0.22 + g * b * 0.08, 1.02 + g * 0.1, 0.42];
          o.lean = 0.1;
          o.nod = 0.12;
        } else if (p.do === 'talk') {
          o.handR = g > 0.25 ? [-0.24 + a * 0.05, 1.12 + b * 0.09, 0.34] : undefined;
          o.handL = b > 0.2 ? [0.2, 1.08 + a * 0.04, 0.26] : undefined;
          o.nod = a * 0.06;
          o.twist = b * 0.08;
        } else if (p.do === 'lean') {
          o.lean = 0.42;
          o.handL = [0.26, 1.08, 0.52];
          o.handR = [-0.26, 1.08, 0.52];
          o.nod = -0.2;
        } else if (p.do === 'watch') {
          o.handL = [0.1, 1.1, 0.235];
          o.handR = [-0.1, 1.14, 0.225];
          if (p.speaking) {
            o.handR = [-0.26 + a * 0.06, 1.12 + b * 0.1, 0.36];
            o.nod = a * 0.05;
          }
        }
        poseWalk(k, 0.0, 0, o);
      }
      m.bones0 = k.was;
      m.bones = k.bones();
      const at = frameAt(p.p, [Math.sin(p.face), 0, Math.cos(p.face)]);
      this.cast.put(m, at);
      if (p.top) {
        p.top.hidden = false;
        p.top.bones = m.bones;
        p.top.bones0 = m.bones0;
        this.cast.put(p.top, at);
      }
    }
  }
}
