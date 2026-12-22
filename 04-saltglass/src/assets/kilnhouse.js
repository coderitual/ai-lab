// Inside the Kiln House, fourteenth floor: a gallery running round the open middle of the old kiln, hung with floats,
// and the courier's cabin, a slice of the ring with a round window over the harbour.
//
// Built in the tower's own polar frame: r from the axis, a the angle from the harbour side (radians, towards the way
// the road is driven), y from the floor.

import { Z } from './World.js';
import {
  M,
  Mesh,
  F_COAT,
  F_CLOTH,
  GLAZE,
  LIGHT,
  scale,
  art,
  float,
  tubeLight,
  colorOf,
  chain,
  translate,
  rotX,
  rotY,
  rotZ,
} from './kit.js';
import { T_POINT, T_SPOT, T_RECT, T_TUBE } from '../engine/lights.js';
import { quayFrame, SPOT } from './quay.js';
import { GpuMesh } from '../engine/mesh.js';
import { TAU, DEG, lerp } from '../engine/math.js';

export const FLOOR14 = 43.4,
  H = 3.05;
/** Radii: rail of the gallery, its outer wall, the cabin's walls. Angles: lift, cabin and its door, the end of the walk. */
export const PLAN = {
  rail: 8.2,
  wall: 11.0,
  in0: 11.25,
  out: 16.75,
  lift: -112 * DEG,
  cabin: 20 * DEG,
  half: 24 * DEG,
  door: 6 * DEG,
  end: 62 * DEG,
  back: -134 * DEG,
  window: 20 * DEG,
  winR: 1.55,
  winY: 1.62,
};

export function kilnFrame(ring) {
  const q = quayFrame(ring),
    [tx, tz] = SPOT.tower;
  return {
    q,
    yaw: q.yaw,
    /** r, angle, height → world */
    to: (r, a, y = 0) => q.to(tx + Math.sin(a) * r, FLOOR14 + y, tz + Math.cos(a) * r),
    /** world → [r, angle, height] */
    from: (x, y, z) => {
      const p = q.from(x, y, z),
        dx = p[0] - tx,
        dz = p[2] - tz;
      return [Math.hypot(dx, dz), Math.atan2(dx, dz), p[1] - FLOOR14];
    },
    /** heading in the world of someone looking along angle a outwards */
    out: (a) =>
      Math.atan2(
        Math.sin(a) * Math.cos(q.yaw) + Math.cos(a) * Math.sin(q.yaw),
        -(-Math.sin(a) * Math.sin(q.yaw) + Math.cos(a) * Math.cos(q.yaw)),
      ),
  };
}

const P = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
/** Curved wall; faces the axis when inward. */
function wall(m, r, a0, a1, y0, y1, inward, seg) {
  const n = seg || Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.07));
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, i / n),
      b = lerp(a0, a1, (i + 1) / n),
      base = m.n;
    for (const [q, y] of inward
      ? [
          [b, y0],
          [a, y0],
          [a, y1],
          [b, y1],
        ]
      : [
          [a, y0],
          [b, y0],
          [b, y1],
          [a, y1],
        ])
      m.vert(
        P(r, q, y),
        inward ? [-Math.sin(q), 0, -Math.cos(q)] : [Math.sin(q), 0, Math.cos(q)],
        q * r * m.mat.uv,
        y * m.mat.uv,
      );
    m.tri(base, base + 1, base + 2);
    m.tri(base, base + 2, base + 3);
  }
}
/** Ring of floor or ceiling. */
function deck(m, r0, r1, a0, a1, y, up, seg) {
  const n = seg || Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.07)),
    k = Math.max(1, Math.round((r1 - r0) / 2.6));
  for (let j = 0; j < k; j++)
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, i / n),
        b = lerp(a0, a1, (i + 1) / n),
        s0 = lerp(r0, r1, j / k),
        s1 = lerp(r0, r1, (j + 1) / k),
        c = up
          ? [P(s1, a, y), P(s1, b, y), P(s0, b, y), P(s0, a, y)]
          : [P(s0, a, y), P(s0, b, y), P(s1, b, y), P(s1, a, y)],
        base = m.n;
      for (const p of c) m.vert(p, [0, up ? 1 : -1, 0], p[0], p[2]);
      m.tri(base, base + 1, base + 2);
      m.tri(base, base + 2, base + 3);
    }
}
/** Something built flat, stood on the inside of a wall at angle a: x to the right as one faces the wall, z towards the room. outer: on a wall seen from the axis. */
const on = (s, r, a, y, outer, fn) => s.w.site(...s.world(P(r, a, y)), s.yaw + a + (outer ? Math.PI : 0), s.o, fn);

function door(s, r, a, no, o, A) {
  on(s, r, a, 0, true, (g) => {
    const m = g.std,
      W = 1.02,
      HH = 2.12,
      t = o.tint || '#5a6a66';
    m.use(M.GLAZE, 0.9).tint(o.trim || GLAZE.tenmoku);
    const p = [[-W / 2 - 0.12, 0, 0.05]];
    for (let i = 0; i <= 8; i++) {
      const q = Math.PI - (i / 8) * (Math.PI / 2);
      p.push([-W / 2 + 0.16 + Math.cos(q) * 0.28, HH - 0.16 + Math.sin(q) * 0.28, 0.05]);
    }
    for (let i = 0; i <= 8; i++) {
      const q = Math.PI / 2 - (i / 8) * (Math.PI / 2);
      p.push([W / 2 - 0.16 + Math.cos(q) * 0.28, HH - 0.16 + Math.sin(q) * 0.28, 0.05]);
    }
    p.push([W / 2 + 0.12, 0, 0.05]);
    m.tube(p, 0.085, 8);
    if (!o.open) {
      m.use(M.PANEL, 1)
        .tint(t)
        .box(-W / 2 - 0.08, 0, -0.1, W / 2 + 0.08, HH + 0.1, 0.035, 'z');
      m.use(M.STEEL, 1).tint('#a08a5c');
      for (const y of [0.16, 0.95, 1.92]) m.box(-W / 2, y, 0.035, W / 2, y + 0.05, 0.055, 'z');
      m.at(translate(W * 0.34, 1.02, 0.08), (k) => k.bev(0, 0, 0, 0.05, 0.22, 0.04, 0.01));
      m.at(chain(translate(0, 1.52, 0.04), rotX(Math.PI / 2)), (k) =>
        k.lathe(
          [
            [0.13, 0],
            [0.185, 0],
            [0.175, 0.035],
            [0.135, 0.035],
            [0.13, 0],
          ],
          { seg: 20 },
        ),
      );
      (o.lit ? g.lit : m)
        .use(M.PLAIN, 0.2)
        .tint(o.lit ? colorOf(o.lit) : '#0e1316', o.lit ? 3.5 : 0)
        .at(chain(translate(0, 1.52, 0.048), rotX(Math.PI / 2)), (k) =>
          k.lathe(
            [
              [0.135, 0],
              [0.001, 0],
            ],
            { seg: 18 },
          ),
        );
      m.use(M.RUBBER).tint('#6a5a48').bev(0, 0.02, 0.55, 0.85, 0.025, 0.5, 0.008);
    }
    art(g.lit, A[`no.${no}`], W / 2 + 0.4, 1.62, 0.02, 0.17, {
      tint: colorOf(o.num || 'apricot'),
      glow: o.dead ? 0.4 : 8,
    });
    if (!o.dead) {
      m.use(M.STEEL, 1)
        .tint('#8a7a5c')
        .bev(0, HH + 0.32, 0.16, 0.42, 0.1, 0.2, 0.03);
      g.lit
        .use(M.PLAIN)
        .tint(colorOf(o.lamp || 'straw'), 22)
        .box(-0.17, HH + 0.262, 0.09, 0.17, HH + 0.268, 0.24, 'zZxX');
      g.light({
        type: T_SPOT,
        pos: [0, HH + 0.22, 0.2],
        dir: [0, -1, 0.28],
        inner: 0.35,
        outer: 1.05,
        color: scale(LIGHT[o.lamp || 'straw'], o.power || 46),
        range: 7.5,
        halo: 1.3,
        size: 0.08,
        shadow: o.shadow ?? 0.8,
        flick: o.flick,
      });
    }
  });
}

export function buildKilnHouse(w, ring, rng, book) {
  const K = kilnFrame(ring),
    A = book.a,
    r = rng,
    c = K.to(0, 0, 0),
    L = PLAN;
  const both = { zones: Z.KILN, fineFar: 40 };
  w.site(c[0], c[1], c[2], K.yaw, both, (s) => {
    const m = s.std,
      a0 = L.back,
      a1 = L.end;
    // ---- gallery: floor of polished triangles, tiled dado, stained plaster, a low ceiling full of pipes
    m.use(M.TERRAZZO, 1.0).tint('#8a9a90');
    deck(m, L.rail - 0.1, L.wall, a0, a1, 0, true);
    m.use(M.GLAZE, 0.9).tint(GLAZE.oxblood);
    deck(m, L.rail - 0.22, L.rail - 0.02, a0, a1, 0.012, true);
    const doors = [
      [-100, '1410', { tint: '#6a5a4a', dead: true }],
      [-78, '1410', { tint: '#4e6266', lit: 'apricot', lamp: 'sodium', shadow: 1 }],
      [-52, '1409', { tint: '#7a4a38', dead: true, lit: 'sea' }],
      [-28, '1408', { tint: '#5a6a5c', lamp: 'ivory', power: 30, flick: 1 }],
      [40, '1405', { tint: '#5c5668', lamp: 'coral', power: 24, lit: 'rose' }],
    ];
    const gapA = L.door - 0.062,
      gapB = L.door + 0.062;
    for (const [u, v] of [
      [a0, gapA],
      [gapB, a1],
    ]) {
      m.use(M.SCALE, 1).tint('#8a3a2c');
      wall(m, L.wall, u, v, 0, 1.18, true);
      m.use(M.GLAZE, 0.8).tint(GLAZE.ochre);
      wall(m, L.wall - 0.02, u, v, 1.18, 1.3, true);
      m.use(M.PLASTER, 1).tint('#8a8470');
      wall(m, L.wall, u, v, 1.3, H, true);
    }
    m.use(M.PLASTER).tint('#8a8470');
    wall(m, L.wall, gapA, gapB, 2.22, H, true);
    m.use(M.CAST, 1).tint('#7a766c');
    deck(m, L.rail - 0.9, L.wall, a0, a1, H, false);
    for (const [a, sg] of [
      [a0, 1],
      [a1, -1],
    ]) {
      const x = P(L.rail - 0.2, a, 0),
        y = P(L.wall, a, 0);
      m.use(M.BRICK).tint('#7a5a4a');
      sg < 0
        ? m.quad([y[0], 0, y[2]], [x[0], 0, x[2]], [x[0], H, x[2]], [y[0], H, y[2]])
        : m.quad([x[0], 0, x[2]], [y[0], 0, y[2]], [y[0], H, y[2]], [x[0], H, x[2]]);
    }
    for (let i = 0; i < 4; i++) {
      const q = [],
        R0 = L.wall - 0.22 - i * 0.24,
        y = H - 0.14 - (i % 2) * 0.05;
      for (let k = 0; k <= 40; k++) q.push(P(R0, lerp(a0, a1, k / 40), y));
      m.use(i % 2 ? M.RUST : M.STEEL, 1.2)
        .tint(['#8a8070', '#7a5644', '#6a7470', '#a08a5a'][i])
        .tube(q, [0.07, 0.05, 0.085, 0.035][i], 8);
    }
    for (let k = 0; k < 26; k++) {
      const a = lerp(a0, a1, (k + 0.5) / 26),
        p = P(L.wall - 0.6, a, H - 0.1);
      m.use(M.RUST)
        .tint('#5a5048')
        .at(chain(translate(...p), rotY(a)), (g) => g.box(-0.03, -0.12, -0.5, 0.03, -0.09, 0.5));
    }
    // rail over the drop, posts of stoneware, the ring beam
    m.use(M.STEEL, 1.1).tint('#8a7448');
    for (const y of [0.16, 0.42, 0.68]) {
      const q = [];
      for (let k = 0; k <= 48; k++) q.push(P(L.rail, lerp(a0, a1, k / 48), y));
      m.tube(q, 0.014, 5);
    }
    {
      const q = [];
      for (let k = 0; k <= 48; k++) q.push(P(L.rail, lerp(a0, a1, k / 48), 1.06));
      m.use(M.PLANK, 0.6).tint('#9a7048').tube(q, 0.045, 8);
    }
    for (let k = 0; k <= 36; k++)
      m.use(M.STEEL, 1.1)
        .tint('#8a7448')
        .cyl(P(L.rail, lerp(a0, a1, k / 36), 0), P(L.rail, lerp(a0, a1, k / 36), 1.04), 0.014, 0.014, 5, 0);
    for (let a = a0 + 0.1; a < a1; a += 30 * DEG)
      m.use(M.GLAZE, 0.85)
        .tint(GLAZE.celadon)
        .at(translate(...P(L.rail - 0.12, a, 0)), (g) => {
          const p = [
            [0.24, 0],
            [0.24, 0.12],
          ];
          for (let k = 0; k < 7; k++) {
            const y = 0.16 + k * 0.38;
            p.push([0.13, y], [0.2, y + 0.07], [0.2, y + 0.15], [0.13, y + 0.22]);
          }
          p.push([0.14, 2.86], [0.26, 2.95], [0.26, H]);
          g.lathe(p, { seg: 14, crease: 1.2 });
        });
    // ---- the drop: galleries above and below, the lift shaft, floats on long lines
    for (const f of [-3, -2, -1, 1, 2, 3]) {
      const y = f * 3.1;
      m.use(M.CAST).tint('#7f7a70');
      deck(m, L.rail - 0.2, L.wall, 0, TAU, y, f < 0, 40);
      deck(m, L.rail - 0.9, L.wall, 0, TAU, y + H, false, 40);
      m.use(M.GLAZE, 0.9).tint([GLAZE.oxblood, GLAZE.cobalt, GLAZE.ochre][(f + 3) % 3]);
      wall(m, L.rail - 0.9, 0, TAU, y + H, y + H + 0.3, true, 40);
      m.use(M.PLASTER).tint('#8a8470');
      wall(m, L.wall, 0, TAU, y, y + H, true, 40);
      m.use(M.PLANK, 0.7).tint('#8a6a48');
      {
        const q = [];
        for (let k = 0; k < 40; k++) q.push(P(L.rail, (k / 40) * TAU, y + 1.06));
        m.tube(q, 0.045, 6, { closed: true });
      }
      m.use(M.STEEL, 1.1).tint('#6a5a3c');
      for (let k = 0; k < 60; k++)
        m.cyl(P(L.rail, (k / 60) * TAU, y), P(L.rail, (k / 60) * TAU, y + 1.04), 0.014, 0.014, 4, 0);
      for (let k = 0; k < 7; k++) {
        const a = r.next() * TAU,
          cc = r.pick(['apricot', 'apricot', 'sea', 'rose', 'ivory']);
        s.lit
          .use(M.PLAIN)
          .tint(colorOf(cc), 7)
          .at(chain(translate(...P(L.wall - 0.03, a, y + 1.5)), rotY(a), rotX(Math.PI / 2)), (g) =>
            g.lathe(
              [
                [0.001, 0],
                [0.16, 0],
              ],
              { seg: 12 },
            ),
          );
        s.light({
          type: T_POINT,
          pos: P(L.wall - 0.6, a, y + 2.0),
          color: scale(LIGHT[cc], 14),
          range: 7,
          halo: 0.5,
        });
      }
    }
    m.use(M.GLAZE, 0.9).tint(GLAZE.ochre);
    wall(m, L.rail - 0.9, 0, TAU, H, H + 0.3, true, 40);
    m.use(M.BRICK).tint('#6a4c3e');
    wall(m, L.wall, a1, a0 + TAU, 0, H, true, 24);
    m.use(M.CAST).tint('#7a766c');
    deck(m, L.rail - 0.9, L.wall, a1, a0 + TAU, H, false, 24);
    deck(m, L.rail - 0.2, L.wall, a1, a0 + TAU, 0, true, 24);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + 0.3,
        rr = r.range(1.6, 5.6),
        p = P(rr, a, 0);
      s.fine.use(M.RUBBER).tint('#444');
      s.fine.cyl([p[0], -12, p[2]], [p[0], 12, p[2]], 0.012, 0.012, 4, 0);
      for (let y = -9 + r.next() * 2; y < 10; y += r.range(1.5, 2.8)) {
        const cc = r.pick(['apricot', 'sea', 'coral', 'apricot', 'ivory']);
        float(s, p[0], y, p[2], r.range(0.16, 0.32), cc, 9, {
          light: Math.abs(y) < 5 && r.chance(0.55),
          k: 4.5,
          range: 9,
          halo: 0.9,
        });
      }
    }
    // ---- doors, and what stands outside them
    for (const [deg, no, o] of doors) door(s, L.wall - 0.01, deg * DEG, no, o, A);
    door(s, L.wall - 0.01, L.door, '1406', { open: true, num: 'sea', lamp: 'straw', power: 80, shadow: 1.2 }, A);
    // the lift
    on(s, L.wall - 0.02, L.lift, 0, true, (g) => {
      const q = g.std;
      q.use(M.GLAZE, 0.9).tint(GLAZE.cobalt).box(-1.15, 0, -0.1, 1.15, 2.7, 0.05, 'z');
      q.use(M.STEEL, 1)
        .tint('#a88a54')
        .box(-0.86, 0.02, 0.05, -0.01, 2.3, 0.09, 'z')
        .box(0.01, 0.02, 0.05, 0.86, 2.3, 0.09, 'z');
      q.use(M.STEEL, 1.2).tint('#6a5636');
      for (const x of [-0.6, -0.3, 0.3, 0.6]) q.box(x - 0.02, 0.15, 0.09, x + 0.02, 2.2, 0.11, 'z');
      art(g.lit, A['no.big14'], 0, 2.52, 0.07, 0.3, { tint: colorOf('apricot'), glow: 9 });
      g.lit.use(M.PLAIN).tint(colorOf('sea'), 8).box(1.02, 1.12, 0.05, 1.1, 1.3, 0.075, 'z');
      g.light({
        type: T_SPOT,
        pos: [0, 2.7, 0.6],
        dir: [0, -1, 0.3],
        inner: 0.4,
        outer: 1.1,
        color: scale(LIGHT.ivory, 38),
        range: 8,
        halo: 1.0,
        shadow: 0.8,
      });
    });
    // a long tube at the far end, cold; clutter along the wall
    {
      const p = P(L.wall - 0.9, L.end - 0.05, 0);
      tubeLight(s, [p[0], 2.6, p[2]], [p[0] - 0.9, 2.6, p[2] - 1.0], 'ice', 26, {
        r: 0.022,
        range: 10,
        halo: 1.4,
        k: 5,
      });
    }
    const put = (deg, off, fn) => {
      const p = P(L.wall - off, deg * DEG, 0);
      s.w.site(...s.world(p), s.yaw + deg * DEG + Math.PI, s.o, fn);
    };
    put(-66, 0.35, (g) => {
      g.std.use(M.PLANK).tint('#a88a64').bev(0, 0.25, 0, 0.9, 0.5, 0.42, 0.015);
      g.fine.use(M.OILSKIN).tint('#1f2226').sphere([0.75, 0.24, 0.05], 0.33, 9, 6, [1, 0.8, 0.9]);
      art(g.std, A['label.a'], 0.2, 0.26, 0.212, 0.2);
    });
    put(-40, 0.3, (g) => {
      g.std.use(M.STEEL, 1.2).tint('#7a4a3a');
      for (const x of [-0.45, 0.45])
        g.std.at(chain(translate(x, 0.33, 0.05), rotX(Math.PI / 2)), (q) =>
          q.tube(
            [...Array(20)].map((_, i) => [Math.cos((i / 20) * TAU) * 0.31, 0, Math.sin((i / 20) * TAU) * 0.31]),
            0.016,
            5,
            { closed: true },
          ),
        );
      g.std.tube(
        [
          [-0.45, 0.33, 0.05],
          [-0.1, 0.75, 0.05],
          [0.3, 0.72, 0.05],
          [0.45, 0.33, 0.05],
        ],
        0.016,
        6,
      );
      g.std.tube(
        [
          [-0.1, 0.75, 0.05],
          [0, 0.35, 0.05],
          [0.3, 0.72, 0.05],
        ],
        0.014,
        6,
      );
      g.std.cyl([0.3, 0.72, 0.05], [0.33, 0.95, 0.05], 0.013, 0.013, 6);
      g.std.cyl([0.33, 0.95, -0.15], [0.33, 0.95, 0.27], 0.013, 0.013, 6);
    });
    put(-13, 0.28, (g) => {
      for (let i = 0; i < 3; i++) {
        g.std
          .use(M.GLAZE, 0.9)
          .tint([GLAZE.oxblood, GLAZE.cobalt, GLAZE.ochre][i])
          .at(translate(-0.5 + i * 0.5, 0, 0), (q) =>
            q.lathe(
              [
                [0.001, 0],
                [0.13, 0],
                [0.18, 0.26],
                [0.19, 0.3],
                [0.16, 0.3],
                [0.001, 0.28],
              ],
              { seg: 16 },
            ),
          );
        g.fine
          .use(M.KELP)
          .tint('#b8d090')
          .sphere([-0.5 + i * 0.5, 0.58, 0], 0.24, 8, 6, [1, 1.5, 0.9]);
      }
    });
    put(28, 0.32, (g) => {
      g.std.use(M.CORR).tint('#6a7a74').box(-0.5, 0, -0.25, 0.5, 1.1, 0.25, 'yz');
      g.fine.use(M.CARD).tint('#ffffff').bev(-0.15, 1.26, 0, 0.5, 0.3, 0.4, 0.01);
    });
    for (const [n, deg, y, h] of [
      ['po.tide', -90, 1.95, 0.85],
      ['po.lost', -62, 1.85, 0.62],
      ['po.band', -35, 1.95, 0.9],
      ['tag.2', -17, 1.75, 0.6],
      ['po.race', 30, 1.95, 0.85],
      ['po.gate', 52, 1.95, 0.9],
    ])
      on(s, L.wall - 0.012, deg * DEG, 0, true, (g) => art(g.fine, A[n], 0, y, 0, h, { rough: 1.3 }));
    {
      const q = [];
      for (let k = 0; k <= 12; k++) {
        const a = lerp(-46, -20, k / 12) * DEG;
        q.push(P(L.rail + 0.35 + 1.9 * (k / 12), a, 2.3 - Math.sin((k / 12) * Math.PI) * 0.18));
      }
      s.fine.use(M.CLOTH).tint('#8a8070').tube(q, 0.006, 4);
      for (let k = 2; k < 11; k += 2) {
        const p = q[k],
          cc = r.pick(['#a8452c', '#d8cdb4', '#3a5a74', '#c89a34']);
        s.fine
          .use(M.CLOTH, 1, F_CLOTH)
          .tint(cc)
          .at(chain(translate(p[0], p[1], p[2]), rotY(-0.9)), (g) => {
            g.quad([-0.2, -0.62, 0], [0.2, -0.62, 0], [0.2, 0, 0], [-0.2, 0, 0]).quad(
              [0.2, -0.62, -0.004],
              [-0.2, -0.62, -0.004],
              [-0.2, 0, -0.004],
              [0.2, 0, -0.004],
            );
          });
      }
    }
  });
  for (const deg of [-95, -45, 5, 48]) {
    const p = K.to(9.6, deg * DEG, 1.6);
    w.probes.push({ pos: p, mid: [p[0], p[1], p[2]], half: [5.5, 1.75, 5.5], soft: 2.5, zones: Z.KILN, bend: false });
  }

  cabin(w, K, c, r.fork('cabin'), A);
}

/** The leaf of 14·06: slides into the wall between the gallery and the cabin. Its frame: x right, y up, z to the gallery. */
export function doorLeaf(ctx, book) {
  const m = new Mesh(2048, 6144),
    W = 1.36,
    HH = 2.22;
  m.use(M.PANEL, 0.95)
    .tint('#8a3426')
    .bev(0, HH / 2, 0, W, HH, 0.07, 0.012);
  m.use(M.STEEL, 0.95).tint('#b89a5c');
  for (const z of [0.036, -0.036]) {
    for (const y of [0.14, 1.02, 2.04]) m.bev(0, y, z, W - 0.02, 0.055, 0.018, 0.005);
    m.bev(W * 0.38, 1.06, z * 1.5, 0.045, 0.3, 0.03, 0.008);
  }
  for (const sg of [1, -1])
    m.at(chain(translate(-0.1, 1.55, sg * 0.036), rotX((sg * Math.PI) / 2)), (g) => {
      g.use(M.STEEL, 0.95)
        .tint('#b89a5c')
        .lathe(
          [
            [0.15, 0],
            [0.205, 0],
            [0.195, 0.03],
            [0.155, 0.03],
            [0.15, 0],
          ],
          { seg: 24 },
        );
      g.use(M.PLAIN, 0.15, F_COAT)
        .tint(colorOf('apricot'), 2.4)
        .lathe(
          [
            [0.155, 0.006],
            [0.001, 0.006],
          ],
          { seg: 20 },
        );
    });
  const a = book.a['box.wader'];
  if (a) art(m, a, -0.1, 0.62, 0.037, 0.17, { tint: '#e8dcc0' });
  return new GpuMesh(ctx, m);
}

/** The courier's own place. */
function cabin(w, K, c, r, A) {
  const L = PLAN,
    a0 = L.cabin - L.half,
    a1 = L.cabin + L.half,
    o = { zones: Z.CABIN, fineFar: 30 };
  w.site(c[0], c[1], c[2], K.yaw, o, (s) => {
    const m = s.std;
    // shell
    m.use(M.TERRAZZO, 0.85).tint('#6e7a7c');
    deck(m, L.in0 - 0.25, L.out, a0, a1, 0, true);
    m.use(M.PLASTER, 1).tint('#8e8372');
    deck(m, L.in0, L.out, a0, a1, H, false);
    const gA = L.door - 0.05,
      gB = L.door + 0.05;
    m.use(M.PLASTER).tint('#a08a6c');
    wall(m, L.in0, a0, gA, 0, H, false);
    wall(m, L.in0, gB, a1, 0, H, false);
    wall(m, L.in0, gA, gB, 2.2, H, false);
    m.use(M.PLANK).tint('#7a5a40');
    wall(m, L.in0 + 0.02, a0, gA, 0, 1.0, false);
    wall(m, L.in0 + 0.02, gB, a1, 0, 1.0, false);
    // reveal of the door
    for (const [a, sg] of [
      [gA, 1],
      [gB, -1],
    ]) {
      const p = P(L.wall - 0.01, a, 0),
        q = P(L.in0, a, 0);
      m.use(M.STEEL, 1.1).tint('#8a7448');
      sg > 0
        ? m.quad([q[0], 0, q[2]], [p[0], 0, p[2]], [p[0], 2.2, p[2]], [q[0], 2.2, q[2]])
        : m.quad([p[0], 0, p[2]], [q[0], 0, q[2]], [q[0], 2.2, q[2]], [p[0], 2.2, p[2]]);
    }
    // outer wall with the round hole: a fan from the circle to a square, then plain wall either side
    const wa = 2.15 / L.out,
      seg = 48,
      sq = (t) => {
        const x = Math.cos(t),
          y = Math.sin(t),
          k = 1 / Math.max(Math.abs(x) / 2.15, y > 0 ? y / (H - L.winY) : -y / L.winY);
        return [x * k, y * k];
      };
    m.use(M.PLASTER).tint('#7e8a88');
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * TAU,
        t1 = ((i + 1) / seg) * TAU,
        V = (x, y) => P(L.out, L.window + x / L.out, L.winY + y),
        c0 = [Math.cos(t0) * L.winR, Math.sin(t0) * L.winR],
        c1 = [Math.cos(t1) * L.winR, Math.sin(t1) * L.winR];
      m.quad(V(...sq(t0)), V(...c0), V(...c1), V(...sq(t1)), { uv: [sq(t0), c0, c1, sq(t1)] });
    }
    m.use(M.PLASTER).tint('#7e8a88');
    wall(m, L.out, a0, L.window - wa, 0, H, true);
    wall(m, L.out, L.window + wa, a1, 0, H, true);
    // bronze ring, deep reveal, two bars, a sill with cushions
    on(s, L.out, L.window, L.winY, true, (g) => {
      const q = g.std;
      q.at(rotX(Math.PI / 2), (k) => {
        k.use(M.STEEL, 0.9)
          .tint('#b89a5c')
          .lathe(
            [
              [L.winR + 0.16, -0.02],
              [L.winR + 0.16, 0.05],
              [L.winR + 0.06, 0.09],
              [L.winR - 0.02, 0.05],
              [L.winR - 0.02, -0.02],
            ],
            { seg: 56, crease: 0.8 },
          );
        k.use(M.GLAZE, 0.9)
          .tint(GLAZE.cobalt)
          .lathe(
            [
              [L.winR, -0.42],
              [L.winR, 0.0],
            ]
              .map(([a, b]) => [a, b])
              .reverse(),
            { seg: 56 },
          );
      });
      q.use(M.STEEL, 1)
        .tint('#8a7448')
        .box(-0.035, -L.winR, -0.32, 0.035, L.winR, -0.24)
        .box(-L.winR, 0.38, -0.32, L.winR, 0.45, -0.24);
      q.use(M.PLANK, 0.7)
        .tint('#9a7450')
        .bev(0, -1.28, 0.32, 3.6, 0.09, 0.78, 0.02)
        .box(-1.8, -L.winY, -0.05, 1.8, -1.32, 0.62, 'yz');
      for (const [x, t] of [
        [-0.86, '#a8452c'],
        [0.02, '#2f5f66'],
        [0.88, '#c89a44'],
      ])
        q.use(M.CLOTH, 1, F_CLOTH).tint(t).bev(x, -1.17, 0.32, 0.84, 0.17, 0.68, 0.07);
      q.use(M.CLOTH, 1, F_CLOTH)
        .tint('#d8cdb0')
        .at(chain(translate(-1.35, -0.92, 0.16), rotZ(0.3), rotX(-0.3)), (k) =>
          k.bev(0, 0, 0, 0.46, 0.44, 0.15, 0.07),
        );
      q.tint('#7a2f3a').at(chain(translate(1.36, -0.93, 0.14), rotZ(-0.25), rotX(-0.35)), (k) =>
        k.bev(0, 0, 0, 0.44, 0.42, 0.15, 0.07),
      );
      g.wall(-1.9, -0.1, 1.9, 0.7);
      g.light({
        type: T_RECT,
        pos: [0, 0.1, -0.15],
        dir: [0, -0.15, 1],
        axis: [L.winR * 0.8, 0, 0],
        up: [0, L.winR * 0.8, 0],
        color: scale([0.42, 0.56, 1.0], 2.6),
        range: 8,
        halo: 0.18,
      });
    });
    // ribs of the old kiln across the ceiling
    for (let i = 0; i <= 6; i++) {
      const a = lerp(a0, a1, i / 6),
        p = P((L.in0 + L.out) / 2, a, H - 0.08);
      m.use(M.PLANK, 0.8)
        .tint('#6a4c34')
        .at(chain(translate(...p), rotY(a)), (g) => g.bev(0, 0, 0, 0.16, 0.17, L.out - L.in0, 0.02));
    }
    // end walls
    const flat = (a, sg, fn) => {
      const p = P(L.in0, a, 0),
        l = L.out - L.in0;
      s.w.site(...s.world(p), s.yaw + a - (sg > 0 ? 0 : Math.PI) + Math.PI / 2, s.o, (g) => fn(g, l, sg));
    };
    // ---- left: the bunk, a lit niche with rounded corners. Here x runs from the outer wall (-) to the inner (+)… see sg
    flat(a0, 1, (g, l) => {
      // z into the room; x: 0 at the inner wall, -l at the window side
      const q = g.std,
        N = { x0: -4.6, x1: -2.2, y0: 0.52, y1: 2.06, d: 1.25 };
      q.use(M.PLASTER).tint('#a08a6c');
      q.quad([-l, 0, 0], [0, 0, 0], [0, N.y0, 0], [-l, N.y0, 0])
        .quad([-l, N.y1, 0], [0, N.y1, 0], [0, H, 0], [-l, H, 0])
        .quad([-l, N.y0, 0], [N.x0, N.y0, 0], [N.x0, N.y1, 0], [-l, N.y1, 0])
        .quad([N.x1, N.y0, 0], [0, N.y0, 0], [0, N.y1, 0], [N.x1, N.y1, 0]);
      // inside of the niche
      q.use(M.PLANK, 0.8)
        .tint('#c08a58')
        .quad([N.x0, N.y0, -N.d], [N.x1, N.y0, -N.d], [N.x1, N.y1, -N.d], [N.x0, N.y1, -N.d])
        .quad([N.x0, N.y0, 0], [N.x0, N.y0, -N.d], [N.x0, N.y1, -N.d], [N.x0, N.y1, 0])
        .quad([N.x1, N.y0, -N.d], [N.x1, N.y0, 0], [N.x1, N.y1, 0], [N.x1, N.y1, -N.d])
        .quad([N.x0, N.y1, -N.d], [N.x1, N.y1, -N.d], [N.x1, N.y1, 0], [N.x0, N.y1, 0])
        .quad([N.x0, N.y0, 0], [N.x1, N.y0, 0], [N.x1, N.y0, -N.d], [N.x0, N.y0, -N.d]);
      const cx = (N.x0 + N.x1) / 2,
        W = N.x1 - N.x0;
      q.use(M.STEEL, 0.9).tint('#b89a5c');
      {
        const p = [],
          R = 0.24,
          X = W / 2,
          Y = (N.y1 - N.y0) / 2;
        for (const [sx, sy, t] of [
          [1, 1, 0],
          [-1, 1, 1],
          [-1, -1, 2],
          [1, -1, 3],
        ])
          for (let i = 0; i <= 6; i++) {
            const a = (t + i / 6) * (Math.PI / 2);
            p.push([cx + sx * (X - R) + Math.cos(a) * R, (N.y0 + N.y1) / 2 + sy * (Y - R) + Math.sin(a) * R, 0.02]);
          }
        q.tube(p, 0.055, 8, { closed: true });
      }
      for (const [x, y, t] of [
        [N.x0, N.y0, 0],
        [N.x1, N.y0, 1],
        [N.x1, N.y1, 2],
        [N.x0, N.y1, 3],
      ]) {
        const R = 0.24,
          k = [];
        const C = [x + (t === 0 || t === 3 ? R : -R), y + (t < 2 ? R : -R)];
        for (let i = 0; i <= 6; i++) {
          const a = Math.PI + (t + i / 6) * (Math.PI / 2);
          k.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]);
        }
        q.use(M.PLASTER)
          .tint('#a08a6c')
          .extrude([[x, y], ...k.reverse()], -0.05, 0.0, { back: false, crease: 0.3 });
      }
      // bed
      q.use(M.CLOTH, 1, F_CLOTH)
        .tint('#d8cdb4')
        .bev(cx, N.y0 + 0.1, -N.d / 2, W - 0.05, 0.2, N.d - 0.06, 0.06);
      q.tint('#7a2f28')
        .bev(cx - 0.25, N.y0 + 0.21, -N.d / 2 + 0.05, W - 0.75, 0.1, N.d - 0.02, 0.05)
        .tint('#c89a54')
        .bev(cx - 0.75, N.y0 + 0.27, -N.d / 2 + 0.06, 0.6, 0.07, N.d + 0.02, 0.03);
      q.tint('#efe6d0').at(chain(translate(N.x1 - 0.33, N.y0 + 0.32, -N.d * 0.55), rotZ(-0.35)), (k) =>
        k.bev(0, 0, 0, 0.42, 0.15, 0.72, 0.07),
      );
      q.use(M.PLANK)
        .tint('#8a5c38')
        .bev(cx - 0.2, N.y1 - 0.42, -N.d + 0.12, W - 0.6, 0.03, 0.2, 0.006);
      art(g.fine, A.books, cx - 0.35, N.y1 - 0.265, -N.d + 0.215, 0.24, { sx: 1.25, tint: '#8a7a66' });
      art(g.fine, A['pic.a'], cx + 0.72, N.y0 + 0.86, -N.d + 0.012, 0.42);
      float(g, N.x1 - 0.32, N.y1 - 0.36, -N.d + 0.3, 0.13, 'blush', 12, { k: 11, range: 5.5, halo: 0.5 });
      g.light({
        type: T_SPOT,
        pos: [cx, N.y1 - 0.06, -0.35],
        dir: [0.0, -0.72, 0.85],
        inner: 0.5,
        outer: 1.15,
        color: scale(LIGHT.blush, 44),
        range: 9,
        halo: 0.5,
        shadow: 1.4,
      });
      g.light({
        type: T_POINT,
        pos: [cx, N.y1 - 0.45, -0.55],
        color: scale(LIGHT.blush, 9),
        range: 4.5,
        halo: 0.2,
        size: 0.3,
      });
      // drawers under it, a curtain drawn back, a hanging chair of net
      for (let i = 0; i < 3; i++) {
        const x = N.x0 + 0.42 + i * 0.78;
        q.use(M.PLANK, 0.8).tint('#7a5638').bev(x, 0.27, 0.012, 0.72, 0.4, 0.035, 0.008);
        q.use(M.STEEL, 0.9).tint('#b89a5c').bev(x, 0.33, 0.04, 0.16, 0.018, 0.02, 0.004);
      }
      q.use(M.CLOTH, 1, F_CLOTH).tint('#2f5f66');
      for (let i = 0; i < 7; i++)
        q.cyl(
          [N.x0 - 0.02 - i * 0.055, 0.55, 0.07 + (i % 2) * 0.03],
          [N.x0 - 0.02 - i * 0.055, 2.16, 0.07 + (i % 2) * 0.03],
          0.04,
          0.036,
          7,
          0,
        );
      q.use(M.STEEL)
        .tint('#b89a5c')
        .cyl([N.x0 - 0.5, 2.19, 0.085], [N.x1 + 0.1, 2.19, 0.085], 0.014, 0.014, 7);
      art(g.fine, A['pic.b'], -1.15, 1.75, 0.012, 0.5);
      art(g.fine, A.map, -1.15, 1.2, 0.012, 0.44);
      g.wall(-l, -1.4, 0, 0.12);
    });
    // ---- right: galley and eel tank
    flat(a1, -1, (g, l) => {
      // x: 0 at the inner wall, +l at the window side
      const q = g.std;
      q.use(M.PLASTER).tint('#8e9a90').quad([0, 0, 0], [l, 0, 0], [l, H, 0], [0, H, 0]);
      q.use(M.SCALE, 0.9)
        .tint('#8ab0a0')
        .quad([0.3, 0.92, 0.012], [3.2, 0.92, 0.012], [3.2, 1.62, 0.012], [0.3, 1.62, 0.012]);
      q.use(M.PLANK, 0.9).tint('#6a4a34').box(0.3, 0, 0, 3.2, 0.86, 0.62, 'yz');
      q.use(M.TERRAZZO, 0.7).tint('#c8bfa8').bev(1.75, 0.9, 0.33, 2.96, 0.07, 0.7, 0.015);
      for (let i = 0; i < 4; i++) {
        q.use(M.PLANK, 0.8)
          .tint('#80583c')
          .bev(0.68 + i * 0.72, 0.45, 0.63, 0.66, 0.72, 0.03, 0.008);
        q.use(M.STEEL, 0.9)
          .tint('#b89a5c')
          .bev(0.68 + i * 0.72, 0.72, 0.655, 0.2, 0.018, 0.02, 0.004);
      }
      q.use(M.PLANK).tint('#7a5638').bev(1.75, 1.68, 0.16, 2.9, 0.045, 0.3, 0.01);
      g.lit.use(M.PLAIN).tint(colorOf('apricot'), 12).box(0.5, 1.645, 0.2, 3.0, 1.655, 0.23, 'zZxX');
      g.light({
        type: T_TUBE,
        pos: [1.75, 1.62, 0.3],
        axis: [1.2, 0, 0],
        color: scale(LIGHT.apricot, 7),
        range: 4.5,
        halo: 0.2,
      });
      for (let i = 0; i < 9; i++) {
        const x = 0.5 + i * 0.31;
        g.fine
          .use(M.PLAIN, 0.3, F_COAT)
          .tint(r.pick(['#c86a34', '#3a6a4a', '#d8c8a0', '#24506a', '#7a2f28']))
          .cyl([x, 1.705, 0.15], [x, 1.705 + r.range(0.12, 0.24), 0.15], 0.05, 0.05, 10);
      }
      q.use(M.STEEL, 0.9)
        .tint('#c0b498')
        .at(translate(0.85, 0.94, 0.34), (k) => {
          k.lathe(
            [
              [0.001, 0],
              [0.12, 0],
              [0.135, 0.05],
              [0.11, 0.14],
              [0.05, 0.17],
              [0.02, 0.2],
              [0.001, 0.2],
            ],
            { seg: 20 },
          );
          k.tube(
            [
              [0.1, 0.06, 0],
              [0.18, 0.12, 0],
              [0.2, 0.16, 0],
            ],
            0.014,
            6,
          );
          k.tube(
            [
              [-0.08, 0.14, 0],
              [-0.08, 0.27, 0],
              [0.08, 0.27, 0],
              [0.08, 0.14, 0],
            ],
            0.009,
            6,
          );
        });
      g.lit
        .use(M.PLAIN)
        .tint(colorOf('coral'), 7)
        .at(translate(0.85, 0.938, 0.34), (k) =>
          k.lathe(
            [
              [0.15, 0.001],
              [0.12, 0.001],
            ].reverse(),
            { seg: 20 },
          ),
        );
      q.use(M.PLAIN, 0.4, F_COAT)
        .tint('#e8dcc0')
        .at(translate(1.35, 0.94, 0.42), (k) =>
          k.lathe(
            [
              [0.025, 0],
              [0.04, 0.004],
              [0.044, 0.08],
              [0.04, 0.08],
              [0.036, 0.01],
              [0.001, 0.008],
            ],
            { seg: 14 },
          ),
        );
      g.wall(0.2, -0.2, 3.3, 0.72);
      // the tank: a slab of green water in bronze, on a brick foot
      const T = [4.35, 1.15];
      q.use(M.BRICK)
        .tint('#7a5a4a')
        .box(T[0] - 0.75, 0, 0.02, T[0] + 0.75, 0.72, 0.6, 'yz');
      q.use(M.STEEL, 0.9)
        .tint('#b89a5c')
        .bev(T[0], 0.74, 0.31, 1.56, 0.06, 0.64, 0.012)
        .bev(T[0], 1.6, 0.31, 1.56, 0.06, 0.64, 0.012);
      for (const x of [-0.75, 0.75]) for (const z of [0.03, 0.59]) q.bev(T[0] + x, 1.17, z, 0.04, 0.82, 0.04, 0.008);
      g.lit
        .use(M.PLAIN, 0.05, F_COAT)
        .tint([0.1, 0.62, 0.52], 1.6)
        .box(T[0] - 0.74, 0.77, 0.06, T[0] + 0.74, 1.55, 0.56, 'yYz');
      g.lit.tint(colorOf('sea'), 16).box(T[0] - 0.7, 1.552, 0.1, T[0] + 0.7, 1.562, 0.5, 'zZxX');
      g.light({
        type: T_RECT,
        pos: [T[0], T[1], 0.62],
        dir: [0, -0.1, 1],
        axis: [0.72, 0, 0],
        up: [0, 0.38, 0],
        color: scale(LIGHT.sea, 15),
        range: 8,
        halo: 0.6,
      });
      for (let i = 0; i < 6; i++) {
        const x = T[0] - 0.6 + i * 0.24;
        g.lit.use(M.PLAIN).tint('#0a3a30', 0.02);
        g.lit.tube(
          [
            [x, 0.78, 0.565],
            [x + 0.03, 1.0, 0.566],
            [x - 0.02, 1.2, 0.565],
            [x + 0.03, 1.35 + (i % 3) * 0.06, 0.566],
          ],
          (t) => 0.012 * (1 - t * 0.7),
          5,
        );
      }
      g.wall(T[0] - 0.8, -0.2, T[0] + 0.8, 0.68);
    });
    // ---- inner wall, right of the door: the locker, open, with the tool on its hooks
    on(s, L.in0, L.door + 0.215, 0, false, (g) => {
      const q = g.std;
      q.use(M.PANEL, 0.9)
        .tint('#4e5c5c')
        .box(-0.85, 0, 0, 0.85, 2.3, 0.05, 'z')
        .box(-0.85, 0, 0, -0.8, 2.3, 0.45, 'z')
        .box(0.8, 0, 0, 0.85, 2.3, 0.45, 'z')
        .box(-0.85, 2.25, 0, 0.85, 2.3, 0.45, 'z')
        .box(-0.85, 0, 0, 0.85, 0.12, 0.45, 'z');
      q.use(M.CORR, 1)
        .tint('#5a6a68')
        .quad([-0.8, 0.12, 0.055], [0.8, 0.12, 0.055], [0.8, 2.25, 0.055], [-0.8, 2.25, 0.055]);
      g.lit.use(M.PLAIN).tint(colorOf('ice'), 8).box(-0.7, 2.235, 0.2, 0.7, 2.245, 0.26, 'zZxX');
      g.light({
        type: T_SPOT,
        pos: [0, 2.2, 0.36],
        dir: [0, -1, -0.12],
        inner: 0.5,
        outer: 1.25,
        color: scale(LIGHT.ice, 14),
        range: 4.5,
        halo: 0.3,
        shadow: 0.9,
      });
      q.use(M.PLANK)
        .tint('#8a6444')
        .bev(0.4, 1.62, 0.24, 0.78, 0.03, 0.36, 0.006)
        .bev(0.4, 0.95, 0.24, 0.78, 0.03, 0.36, 0.006);
      q.use(M.STEEL).tint('#b89a5c').cyl([-0.8, 2.0, 0.24], [0, 2.0, 0.24], 0.012, 0.012, 6);
      for (const [x, t] of [
        [-0.68, '#c89a34'],
        [-0.52, '#2f5f66'],
        [-0.36, '#7a2f28'],
        [-0.2, '#3a4048'],
      ])
        q.use(M.OILSKIN).tint(t).bev(x, 1.45, 0.25, 0.09, 1.0, 0.34, 0.035);
      q.use(M.RUBBER)
        .tint('#6a645a')
        .bev(-0.5, 0.24, 0.24, 0.14, 0.24, 0.3, 0.05)
        .bev(-0.3, 0.24, 0.26, 0.14, 0.24, 0.3, 0.05);
      q.use(M.PANEL, 1).tint('#c8502e').bev(0.42, 0.28, 0.25, 0.6, 0.3, 0.32, 0.03);
      art(q, A['box.wader'], 0.42, 0.28, 0.412, 0.16);
      g.wall(-0.9, -0.1, 0.9, 0.5);
    });
    // ---- bench under the screens, by the window on the right
    on(s, L.out, L.window + 0.21, 0, true, (g) => {
      const q = g.std;
      q.use(M.PLANK, 0.8).tint('#7a5638').bev(0, 0.78, 0.42, 1.7, 0.06, 0.78, 0.012);
      q.use(M.STEEL, 1.2).tint('#4a4c4c');
      for (const x of [-0.78, 0.78]) for (const z of [0.1, 0.74]) q.cyl([x, 0, z], [x, 0.76, z], 0.024, 0.024, 7);
      const sc = (n, x, y, h, ry, gl) =>
        g.std.at(chain(translate(x, y, 0.2), rotY(ry)), (k) => {
          const W = h * A[n].aspect;
          k.use(M.PLAIN, 0.8)
            .tint('#17191c')
            .bev(0, 0, -0.02, W + 0.04, h + 0.04, 0.045, 0.012);
          art(k, A[n], 0, 0, 0.005, h, { glow: gl });
        });
      sc('scr.chart', -0.42, 1.18, 0.4, 0.18, 4.2);
      sc('scr.list', 0.32, 1.12, 0.32, -0.14, 4.0);
      sc('scr.cam', 0.34, 1.52, 0.26, -0.14, 3.6);
      g.light({
        type: T_RECT,
        pos: [0, 1.25, 0.32],
        dir: [0, -0.2, 1],
        axis: [0.6, 0, 0],
        up: [0, 0.25, 0],
        color: scale([0.45, 0.9, 0.85], 3.4),
        range: 4,
        halo: 0.3,
      });
      q.use(M.STEEL, 0.9)
        .tint('#b89a5c')
        .tube(
          [
            [0.72, 0.8, 0.3],
            [0.74, 1.15, 0.22],
            [0.62, 1.32, 0.36],
          ],
          0.011,
          6,
        );
      q.at(chain(translate(0.6, 1.3, 0.38), rotZ(0.3)), (k) =>
        k.lathe(
          [
            [0.02, 0.06],
            [0.09, 0.0],
            [0.092, -0.01],
          ].reverse(),
          { seg: 16 },
        ),
      );
      g.lit.use(M.PLAIN).tint(colorOf('apricot'), 26).sphere([0.6, 1.285, 0.38], 0.035, 8, 6);
      g.light({
        type: T_SPOT,
        pos: [0.6, 1.27, 0.38],
        dir: [-0.15, -1, 0.1],
        inner: 0.5,
        outer: 1.1,
        color: scale(LIGHT.apricot, 5),
        range: 3,
        halo: 0.6,
      });
      for (let i = 0; i < 12; i++) {
        const x = r.range(-0.7, 0.6),
          z = r.range(0.4, 0.75);
        g.fine
          .use(r.pick([M.STEEL, M.PLAIN, M.RUST]), 1)
          .tint(r.pick(['#a8a090', '#c0a468', '#a8452c', '#3a5a6a']))
          .at(chain(translate(x, 0.825, z), rotY(r.next() * 6)), (k) =>
            k.bev(0, 0, 0, r.range(0.02, 0.09), 0.02, r.range(0.02, 0.05), 0.004),
          );
      }
      q.use(M.OILSKIN, 1)
        .tint('#4a3226')
        .at(translate(-0.1, 0, 1.15), (k) => {
          k.lathe(
            [
              [0.001, 0.46],
              [0.2, 0.46],
              [0.21, 0.5],
              [0.18, 0.55],
              [0.001, 0.56],
            ],
            { seg: 18 },
          );
          k.use(M.STEEL, 1).tint('#6a665c').cyl([0, 0, 0], [0, 0.46, 0], 0.025, 0.025, 8);
          k.lathe(
            [
              [0.2, 0],
              [0.2, 0.02],
              [0.03, 0.05],
            ],
            { seg: 14 },
          );
        });
      g.wall(-0.9, -0.1, 0.9, 0.85);
      g.wall(-0.32, 0.95, 0.12, 1.35);
    });
    // ---- the middle: a rug, a low table, the hanging chair, a small stove
    {
      const p = P(13.9, L.cabin - 0.05, 0.012);
      s.w.site(...s.world(p), s.yaw + L.cabin + 0.2, s.o, (g) => {
        const q = g.std;
        q.use(M.RUG, 1).tint('#c86a44').box(-1.5, 0, -1.0, 1.5, 0.018, 1.0, 'y');
        q.use(M.PLANK, 0.7).tint('#a87848').bev(0.25, 0.36, 0.1, 1.05, 0.05, 0.6, 0.02);
        q.use(M.PLANK).tint('#7a5638');
        for (const x of [-0.2, 0.7]) q.bev(x, 0.17, 0.1, 0.05, 0.34, 0.5, 0.008);
        art(g.fine, A.map, 0.12, 0.09, 0.387, 0.3, { flat: true });
        g.fine
          .use(M.PLAIN, 0.4, F_COAT)
          .tint('#24506a')
          .at(translate(0.62, 0.386, 0.2), (k) =>
            k.lathe(
              [
                [0.025, 0],
                [0.04, 0.004],
                [0.044, 0.08],
                [0.04, 0.08],
                [0.036, 0.01],
                [0.001, 0.008],
              ],
              { seg: 14 },
            ),
          );
        g.wall(-0.35, -0.25, 0.85, 0.45, 0, 0.5);
      });
    }
    {
      const p = P(14.6, L.cabin - 0.235, 0);
      s.w.site(...s.world(p), s.yaw + L.cabin + 2.2, s.o, (g) => {
        // a chair of netting hung from a rib
        const q = g.std;
        q.use(M.STEEL, 0.9)
          .tint('#b89a5c')
          .at(chain(translate(0, 1.05, 0), rotX(Math.PI / 2 - 0.25)), (k) =>
            k.tube(
              [...Array(28)].map((_, i) => [Math.cos((i / 28) * TAU) * 0.52, 0, Math.sin((i / 28) * TAU) * 0.52]),
              0.018,
              7,
              { closed: true },
            ),
          );
        q.use(M.NET, 1).tint('#d8c8a0');
        const n = 10;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const f = (u, v) => {
              const x = (u / n) * 2 - 1,
                y = (v / n) * 2 - 1,
                k = Math.max(Math.abs(x), Math.abs(y)) / (Math.hypot(x, y) || 1);
              const X = x * k * 0.5,
                Y = y * k * 0.5;
              const b = (1 - Math.min(1, Math.hypot(X, Y) / 0.5) ** 2) * 0.42;
              return [X, 1.05 + Y * 0.96 - 0.05 * Y, -Y * 0.24 - b];
            };
            q.quad(f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1));
            q.quad(f(i + 1, j), f(i, j), f(i, j + 1), f(i + 1, j + 1));
          }
        q.use(M.CLOTH).tint('#c8b890');
        for (const x of [-0.4, 0, 0.4])
          q.cyl([x, 1.05 + Math.sqrt(0.27 - x * x), 0.1], [0, 2.95, 0], 0.008, 0.008, 4, 0);
        q.use(M.CLOTH, 1, F_CLOTH)
          .tint('#c89a44')
          .at(chain(translate(0, 0.78, -0.18), rotX(-0.5)), (k) => k.bev(0, 0, 0, 0.6, 0.12, 0.5, 0.055));
        g.wall(-0.45, -0.45, 0.45, 0.35, 0, 1.6);
      });
    }
    on(s, L.in0, L.door - 0.21, 0, false, (g) => {
      // the stove: a kiln the size of a dog
      const q = g.std;
      q.use(M.GLAZE, 0.9)
        .tint(GLAZE.oxblood)
        .at(translate(0, 0, 0.55), (k) => {
          k.lathe(
            [
              [0.3, 0.08],
              [0.33, 0.12],
              [0.33, 0.72],
              [0.28, 0.86],
              [0.12, 1.05],
              [0.085, 1.12],
              [0.085, H],
            ],
            { seg: 26, crease: 0.7 },
          );
        });
      q.use(M.RUST)
        .tint('#5a4c44')
        .at(translate(0, 0, 0.55), (k) => {
          for (const y of [0.2, 0.68])
            k.lathe(
              [
                [0.33, y - 0.02],
                [0.345, y],
                [0.33, y + 0.02],
              ],
              { seg: 26 },
            );
        });
      q.use(M.BRICK).tint('#8a5c48').box(-0.5, 0, 0.05, 0.5, 0.08, 1.15, 'y');
      g.lit
        .use(M.PLAIN)
        .tint(colorOf('sodium'), 13)
        .at(chain(translate(0, 0.42, 0.885), rotX(Math.PI / 2)), (k) =>
          k.lathe(
            [
              [0.11, 0],
              [0.001, 0],
            ],
            { seg: 16 },
          ),
        );
      q.use(M.STEEL, 1.1)
        .tint('#6a5a40')
        .at(chain(translate(0, 0.42, 0.885), rotX(Math.PI / 2)), (k) =>
          k.lathe(
            [
              [0.11, -0.02],
              [0.15, -0.02],
              [0.145, 0.02],
              [0.11, 0.02],
              [0.11, -0.02],
            ],
            { seg: 18 },
          ),
        );
      for (const x of [-0.05, 0, 0.05]) q.cyl([x, 0.33, 0.895], [x, 0.51, 0.895], 0.006, 0.006, 4, 0);
      g.light({
        type: T_POINT,
        pos: [0, 0.42, 1.05],
        color: scale(LIGHT.sodium, 3.4),
        range: 4,
        halo: 0.6,
        flick: 3,
      });
      g.fine.use(M.PLANK).tint('#8a6444');
      for (let i = 0; i < 6; i++)
        g.fine.cyl(
          [0.62 + (i % 3) * 0.09, 0.05 + Math.floor(i / 3) * 0.09, 0.2],
          [0.62 + (i % 3) * 0.09, 0.05 + Math.floor(i / 3) * 0.09, 0.6],
          0.042,
          0.042,
          7,
        );
      g.wall(-0.55, 0, 0.9, 1.0);
    });
    {
      const p = P(15.0, L.cabin - 0.1, 0);
      s.std.use(M.RUBBER).tint('#444').cyl([p[0], 2.5, p[2]], [p[0], H, p[2]], 0.006, 0.006, 4, 0);
      float(s, p[0], 2.4, p[2], 0.15, 'blush', 2.4, { k: 5.5, range: 8.5, halo: 0.25 });
    }
    {
      const a = P(12.5, L.door + 0.36, 2.58),
        b = P(12.5, L.door + 0.27, 2.58);
      tubeLight(s, a, b, 'ice', 9, { r: 0.016, range: 7, halo: 0.3, k: 7 });
    } // a cold tube under the ceiling by the locker // a lantern over the rug
    // floats on a line above the window
    {
      const q = [];
      for (let k = 0; k <= 10; k++)
        q.push(P(L.out - 0.25, L.window + ((k - 5) / 10) * 0.3, 2.86 - Math.sin((k / 10) * Math.PI) * 0.12));
      s.fine.use(M.RUBBER).tint('#555').tube(q, 0.005, 4);
      [1, 3, 5, 7, 9].forEach((k, i) =>
        float(s, q[k][0], q[k][1] - 0.08, q[k][2], 0.06, ['apricot', 'sea', 'coral', 'apricot', 'ivory'][i], 10, {
          light: i % 2 === 0,
          k: 10,
          range: 3,
          halo: 0.6,
          seg: 10,
          rings: 7,
        }),
      );
    }
  });
  const p = K.to(14.0, L.cabin, 1.5),
    v = K.to(13.2, L.cabin - 0.2, 1.4);
  w.probes.push(
    { pos: p, mid: [p[0], p[1], p[2]], half: [6.2, 1.8, 6.2], soft: 2.2, zones: Z.CABIN, bend: false },
    { pos: v, mid: v, half: [4, 1.8, 4], soft: 2.5, zones: Z.CABIN, bend: false },
  );
}
