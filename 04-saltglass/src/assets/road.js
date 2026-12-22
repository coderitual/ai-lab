// The Ringwall as a thing to look at: decks, edges, piers, paint, lamps, signs. Where it runs is the Ring's business.

import { M } from './materials.js';
import { F_WET } from '../engine/mesh.js';
import { roadLamp, art, colorOf, GLAZE, LIGHT, scale } from './kit.js';
import { T_SPOT } from '../engine/lights.js';
import { TWIN, LANE } from './lanes.js';

/** Painted lines for each kind of carriageway: where, half width, dash, period (0 solid, -1 orange). */
export function roadPaint() {
  const lines = new Float32Array(16 * 4);
  [
    [-1.75, 0.075, 1.5, 9],
    [1.75, 0.075, 1.5, 9],
    [5.42, 0.09, 0, 0],
    [-5.42, 0.09, 0, 0],
  ].forEach((l, i) => lines.set(l, i * 4));
  return { lines, lane: [-5.25, LANE, 0, 5.25] };
}

/** A ribbon of road between two distances. cols: [lat, tint] pairs of its columns; path: s → {point(lat, up)} */
function ribbon(w, path, s0, s1, cols, o = {}) {
  const st = o.step || 4,
    n = Math.max(1, Math.round((s1 - s0) / st));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n,
      b = s0 + ((s1 - s0) * (i + 1)) / n,
      ca = cols(a),
      cb = cols(b);
    const mid = path((a + b) / 2, 0),
      m = w.sink(o.surf || 'road', mid[0], mid[2], { zones: o.zones, cast: o.cast });
    m.use(o.layer ?? M.ASPHALT, 1, o.flags ?? 0);
    for (let k = 0; k + 1 < ca.length; k++) {
      m.tint(ca[k][1] || [0, 0, 0]);
      if (Math.abs(ca[k + 1][0] - ca[k][0]) < 0.02 && Math.abs(cb[k + 1][0] - cb[k][0]) < 0.02) continue;
      m.quad(path(a, ca[k][0]), path(a, ca[k + 1][0]), path(b, cb[k + 1][0]), path(b, cb[k][0]), {
        uv: [
          [ca[k][0], a],
          [ca[k + 1][0], a],
          [cb[k + 1][0], b],
          [cb[k][0], b],
        ],
        n: up(path, a, ca[k][0]),
      });
    }
  }
}
function up(path, s, lat) {
  const p = path(s, lat),
    q = path(s + 1, lat),
    r = path(s, lat + 1);
  const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
    f = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
  const n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]],
    l = Math.hypot(...n) || 1;
  return n.map((v) => v / l);
}

/** Pushes an outline [[lat, height], …] along the road. */
function rail(w, path, s0, s1, prof, use, o = {}) {
  const st = o.step || 4,
    n = Math.max(1, Math.round((s1 - s0) / st));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n,
      b = s0 + ((s1 - s0) * (i + 1)) / n,
      mid = path((a + b) / 2, prof[0][0]);
    const m = w.sink('std', mid[0], mid[2], { zones: o.zones, far: o.far, cast: o.cast });
    use(m, a);
    const pf = o.at ? o.at((a + b) / 2) : 0;
    for (let k = 0; k + 1 < prof.length; k++)
      m.quad(
        path(a, prof[k][0] + pf, prof[k][1]),
        path(a, prof[k + 1][0] + pf, prof[k + 1][1]),
        path(b, prof[k + 1][0] + pf, prof[k + 1][1]),
        path(b, prof[k][0] + pf, prof[k][1]),
      );
  }
}

export function buildRoad(w, ring, r, book) {
  const own = (s, lat, up = 0) => ring.point(s, lat, up),
    L = ring.length,
    K = ring.marks;
  const twin = (s, lat, up = 0) => ring.other(s, lat - TWIN, up),
    mouth = K.split + 58; // where it goes into its tunnel
  const H = [1, 0, 0],
    O = [0, 0, 0],
    B1 = [0, 1, 0],
    DRY = [0, 0, 1]; // hatched, bare, the ochre band along the kerbs, under a roof

  // ---- our carriageway
  ribbon(
    w,
    own,
    0,
    L,
    (s) => {
      // ahead of the split the left lane is painted shut: hatching, with a broad ochre line on the side of the traffic
      const e = ring.width(s),
        x = ring.shut(s),
        free = s > K.split - 44 && s < K.split + 40; // no kerb on the left where the apron lies beside it
      const h0 = e.l + (free ? 0 : 0.66),
        h1 = Math.max(h0, (x ?? h0) - 0.7),
        h2 = Math.max(h1, x ?? h0);
      return [
        [e.l, free ? H : B1],
        [h0, H],
        [h1, B1],
        [h2, O],
        [Math.max(h2, 0), O],
        [3.5, O],
        [e.r - 1.02, B1],
        [e.r, B1],
      ];
    },
    { step: 3 },
  );
  // ---- the other one, up to the gatehouse and through it
  ribbon(
    w,
    twin,
    -60,
    mouth,
    () => [
      [-7.2, B1],
      [-6.4, O],
      [-3.5, O],
      [0, O],
      [3.5, O],
      [5.8, B1],
      [6.3, B1],
    ],
    { step: 4 },
  );
  ribbon(
    w,
    twin,
    mouth,
    mouth + 60,
    () => [
      [-7.6, DRY],
      [-3.5, DRY],
      [0, DRY],
      [3.5, DRY],
      [7.6, DRY],
    ],
    { step: 6 },
  );

  // ---- edges: a stoneware kerb with a strip of light let into it
  const wall = (m) => m.use(M.CAST, 1, 0).tint('#b9b4a8');
  const cap = (m, s) => m.use(M.GLAZE, 0.8).tint(Math.floor(s / 12) % 2 ? '#a83c28' : '#d9cfb8');
  const P = [
      [0.0, 0],
      [0.12, 0.16],
      [0.18, 0.82],
      [0.1, 0.92],
    ],
    C = [
      [0.1, 0.92],
      [0.12, 1.06],
      [0.3, 1.12],
      [0.48, 1.06],
      [0.5, 0.92],
    ],
    B = [
      [0.5, 0.92],
      [0.42, 0.6],
      [0.5, -1.7],
    ];
  const mirror = (p) => p.map(([a, b]) => [-a, b]).reverse();
  const edgeR = (s) => ring.width(s).r - 0.05,
    edgeL = (s) => ring.width(s).l + 0.05;
  const gap = [K.stairs - 5, K.stairs + 5];
  for (const [p, u] of [
    [P, wall],
    [C, cap],
    [B, wall],
  ]) {
    rail(w, own, 0, gap[0], p, u, { at: edgeR, step: 4 });
    rail(w, own, gap[1], L, p, u, { at: edgeR, step: 4 });
    rail(w, own, K.split + 40, L, mirror(p), u, { at: edgeL, step: 4 });
    rail(w, twin, -60, mouth, mirror(p), u, { at: () => -7.15, step: 4 });
  }
  // light in the kerbs, broken into dashes
  const glowR = (m) => m.use(M.PLAIN).tint(colorOf('apricot'), 5.5),
    glowL = (m) => m.use(M.PLAIN).tint(colorOf('apricot'), 5.5);
  for (let s = 2; s < L; s += 14) {
    if (s + 7 < gap[0] || s > gap[1])
      rail(
        w,
        own,
        s,
        s + 6.5,
        [
          [0.145, 0.6],
          [0.16, 0.7],
        ],
        glowR,
        { at: edgeR, step: 3.3, cast: false, far: 260 },
      );
    if (s > K.split + 40)
      rail(
        w,
        own,
        s,
        s + 6.5,
        [
          [-0.16, 0.7],
          [-0.145, 0.6],
        ],
        glowL,
        { at: edgeL, step: 3.3, cast: false, far: 260 },
      );
  }

  // ---- the strip between the carriageways: low wall, ducts, lamps, kelp in troughs
  const ml = -6.3,
    mr = -TWIN + 6.3; // -10.9
  rail(
    w,
    own,
    0,
    K.split - 40,
    [
      [mr, 0],
      [mr + 0.1, 0.55],
      [mr + 0.4, 0.62],
      [ml - 0.4, 0.62],
      [ml - 0.1, 0.55],
      [ml, 0],
    ],
    (m, s) =>
      m
        .use(Math.floor(s / 24) % 3 === 1 ? M.GLAZE : M.CAST, 1, F_WET)
        .tint(Math.floor(s / 24) % 3 === 1 ? GLAZE.celadon : '#a9a59a'),
    { step: 4 },
  );
  for (let s = 8; s < K.split - 48; s += 32) {
    const a = ring.at(s),
      p = ring.point(s, (ml + mr) / 2, 0.6);
    w.site(p[0], p[1], p[2], Math.atan2(a.rx, a.rz), (q) => {
      roadLamp(q, { both: true, h: 10.5, arm: 4.6, power: 1100, range: 34, shadow: 0.7 });
    });
  }
  for (let s = 20; s < K.split - 60; s += 16) {
    const p = ring.point(s, (ml + mr) / 2, 0.62),
      a = ring.at(s),
      kelp = r.chance(0.7);
    w.site(p[0], p[1], p[2], Math.atan2(a.rx, a.rz), { fineFar: 130 }, (q) => {
      q.fine
        .use(M.GLAZE, 0.9)
        .tint(r.pick([GLAZE.oxblood, GLAZE.cobalt, GLAZE.celadon]))
        .bev(0, 0.35, 0, 3.4, 0.7, 1.5, 0.1);
      if (kelp) {
        q.fine.use(M.KELP).tint(r.pick(['#d0e4a8', '#e8d090', '#b8d8b0']));
        for (let i = 0; i < 6; i++)
          q.fine.sphere([r.range(-1.5, 1.5), 0.85 + r.next() * 0.3, r.range(-0.4, 0.4)], r.range(0.35, 0.7), 8, 6, [
            1.2,
            r.range(0.7, 1.5),
            1,
          ]);
      }
    });
  }
  // single lamps on the way down and along the quay, on the outside
  for (let s = K.split + 60; s < L - 10; s += 30) {
    const e = ring.width(s),
      left = s > K.quay - 60 && s < K.rise + 40,
      lat = left ? e.l - 0.9 : e.r + 0.9,
      a = ring.at(s),
      p = ring.point(s, lat, 0);
    if (s > K.stairs - 60 && s < K.stairs + 60 && !left) continue;
    const yaw = left ? Math.atan2(a.rx, a.rz) : Math.atan2(-a.rx, -a.rz);
    w.site(p[0], p[1] - (left ? 0.1 : 0), p[2], yaw, (q) =>
      roadLamp(q, { h: 8.6, arm: 3.6, power: 800, range: 30, shadow: 0.7 }),
    );
  }

  // ---- what carries it: a box girder and flared piers standing in the harbour or on the ground
  const high = (s) => ring.at(s).y > 5.2;
  const belly = [
    [0.5, -1.7],
    [-3.2, -2.9],
    [-9.4, -2.9],
    [-13.2, -1.7],
  ];
  rail(
    w,
    own,
    0,
    L,
    belly.map(([a, b]) => [a, b]),
    (m) => m.use(M.CAST).tint('#9b968c'),
    { at: edgeR, step: 8 },
  );
  rail(
    w,
    twin,
    -60,
    K.split - 36,
    [
      [7.0, -1.7],
      [2.5, -2.9],
      [-3, -2.9],
      [-7.6, -1.7],
    ],
    (m) => m.use(M.CAST).tint('#9b968c'),
    { step: 8 },
  );
  for (let s = 24; s < L; s += 36) {
    if (!high(s) || (s > K.curve - 60 && s < K.split - 80)) continue;
    const a = ring.at(s),
      e = ring.width(s),
      top = a.y - 2.8;
    for (const lat of s < K.split - 60 ? [(e.l + e.r) / 2, -TWIN] : [(e.l + e.r) / 2]) {
      const p = ring.point(s, lat, 0);
      w.site(p[0], 0, p[2], Math.atan2(a.fx, a.fz), (q) => {
        q.std
          .use(M.CAST)
          .tint('#a39e93')
          .lathe(
            [
              [3.2, -6],
              [3.2, 0.4],
              [2.6, 1.0],
              [1.35, 1.6],
              [1.15, top * 0.55],
              [1.5, top - 2.2],
              [3.0, top - 0.6],
              [3.4, top],
            ],
            { seg: 14 },
          );
        q.std
          .use(M.KELP, 1)
          .tint('#8fa070')
          .lathe(
            [
              [3.26, -3],
              [3.26, 0.2],
            ],
            { seg: 14 },
          );
      });
    }
  }

  // ---- signs over the road
  const gantry = (s, names) => {
    const a = ring.at(s),
      e = ring.width(s),
      p = ring.point(s, 0, 0);
    w.site(p[0], p[1], p[2], Math.atan2(-a.fx, -a.fz), (q) => {
      // faces the traffic: x to the driver's right
      const x0 = e.l - 0.9 - (ring.twin(s) ? 1.2 : 0),
        x1 = e.r + 1.0;
      q.std.use(M.STEEL, 1.4).tint('#6a6a68');
      for (const x of [x0, x1]) q.std.cyl([x, 0, 0], [x, 7.6, 0], 0.22, 0.16, 10);
      for (const y of [6.4, 7.5]) q.std.cyl([x0, y, 0], [x1, y, 0], 0.11, 0.11, 8);
      for (let x = x0; x < x1 - 1; x += 1.3)
        q.std
          .cyl([x, 6.4, 0], [x + 0.65, 7.5, 0], 0.05, 0.05, 5, 0)
          .cyl([x + 0.65, 7.5, 0], [x + 1.3, 6.4, 0], 0.05, 0.05, 5, 0);
      names.forEach((n, i) => {
        const x = names.length === 1 ? -1 : i ? -3.6 : 2.4;
        q.std
          .use(M.PANEL)
          .tint('#2a2f36')
          .box(x - 2.75, 5.95, 0.16, x + 2.75, 8.05, 0.34);
        art(q.lit, book.a[n], x, 7.0, 0.36, 1.95, { glow: 2.6 });
        q.light({
          type: T_SPOT,
          pos: [x, 6.9, 0.9],
          dir: [0, -0.8, 0.6],
          inner: 0.4,
          outer: 1.2,
          color: scale(LIGHT.ice, 24),
          range: 12,
          halo: 0.2,
        });
      });
    });
  };
  gantry(420, ['rd.gate']);
  gantry(K.city + 60, ['rd.kiln', 'rd.eel']);
  gantry(K.split - 130, ['rd.eel']);
  // round plates by the road
  for (const s of [180, K.curve - 60, K.ramp - 60, K.rise + 70]) {
    const a = ring.at(s),
      p = ring.point(s, ring.width(s).r + 0.7, 0);
    w.site(p[0], p[1], p[2], Math.atan2(-a.fx, -a.fz), (q) => {
      q.std.use(M.STEEL).tint('#777').cyl([0, 0, 0], [0, 3.2, 0], 0.04, 0.04, 6);
      art(q.std, book.a['rd.speed'], 0, 3.1, 0.06, 0.9, { flags: 0 });
    });
  }
}
