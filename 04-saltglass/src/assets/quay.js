// Eel Stairs: the market on the quay below the road. Stalls under awnings and strings of glass floats, a canal with
// two small bridges, shops in the arches of an old viaduct, the Kiln House at one end and the dry dock at the other.
//
// Everything is placed in the quay's own frame: x along the road the way it is driven (west), z from the road towards
// the harbour, y up from the paving, which lies 2 m above the sea.

import { Z } from './World.js';
import {
  M,
  F_WET,
  F_COAT,
  F_CLOTH,
  GLAZE,
  LIGHT,
  scale,
  art,
  neon,
  float,
  block,
  colorOf,
  pipes,
  cable,
  chain,
  translate,
  rotX,
  rotZ,
  ringWall,
} from './kit.js';
import { T_POINT, T_SPOT } from '../engine/lights.js';
import { TAU } from '../engine/math.js';

export const LEVEL = 2.0;

/** The frame of the quay: origin at the gap in the kerb. */
export function quayFrame(ring) {
  const s = ring.marks.stairs,
    a = ring.at(s),
    p = ring.point(s, ring.width(s).r + 0.6, 0);
  const yaw = Math.atan2(a.rx, a.rz),
    c = Math.cos(yaw),
    n = Math.sin(yaw),
    y = LEVEL;
  return {
    yaw,
    o: [p[0], y, p[2]],
    road: a.y - y,
    /** quay → world */
    to: (x, up, z) => [p[0] + c * x + n * z, y + up, p[2] - n * x + c * z],
    /** world → quay */
    from: (wx, wy, wz) => {
      const dx = wx - p[0],
        dz = wz - p[2];
      return [c * dx - n * dz, wy - y, n * dx + c * dz];
    },
  };
}

/** Where things happen, in the quay's frame. */
export const SPOT = {
  gap: [0, 1.6],
  hedda: [-7.7, 30.7],
  heddaAt: [-7.7, 0, 33.75],
  kilnDoor: [40.2, 13.0],
  dockDoor: [-37.0, 13.0],
  tower: [58, 13],
  bikeS: 0,
};

/** A crate to sit on, and the corner where someone has gone to sleep: x, z, which way they face. */
export const SEAT = [-19.2, 20.1],
  SLUMP = [-17.2, 19.1, 2.21];

/** One stall. Faces +z; w across, 2 deep. */
function stall(s, r, w, o) {
  const m = s.std,
    f = s.fine,
    cloth = o.cloth,
    h = 2.55,
    d = 1.7;
  // poles, counter, shelf behind
  m.use(M.STEEL, 1.4).tint('#6a6458');
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
    m.cyl([x, 0, d / 2], [x, h, d / 2], 0.028, 0.028, 7);
    m.cyl([x, 0, -d / 2], [x, h + 0.35, -d / 2], 0.028, 0.028, 7);
  }
  m.use(M.PLANK, 1)
    .tint(o.wood || '#b89a78')
    .bev(0, 0.86, d / 2 - 0.35, w, 0.07, 0.75, 0.012);
  m.use(o.front || M.CORR, 1)
    .tint(o.paint || '#5a7a78')
    .box(-w / 2 + 0.05, 0.02, d / 2 - 0.62, w / 2 - 0.05, 0.82, d / 2 - 0.08, 'Yy');
  m.use(M.PLANK)
    .tint('#9a8266')
    .bev(0, 1.25, -d / 2 + 0.2, w - 0.2, 0.05, 0.42, 0.01)
    .bev(0, 1.75, -d / 2 + 0.2, w - 0.2, 0.05, 0.36, 0.01);
  m.use(M.PLASTER)
    .tint('#4a4238')
    .quad([-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, h + 0.2, -d / 2], [-w / 2, h + 0.2, -d / 2])
    .quad(
      [w / 2, 0, -d / 2 - 0.02],
      [-w / 2, 0, -d / 2 - 0.02],
      [-w / 2, h + 0.2, -d / 2 - 0.02],
      [w / 2, h + 0.2, -d / 2 - 0.02],
    );
  // awning in stripes, sagging, with a scalloped edge
  const n = Math.round(w / 0.42),
    z0 = -d / 2 - 0.1,
    z1 = d / 2 + 0.75;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 - 0.1 + (i * (w + 0.2)) / n,
      x1 = x0 + (w + 0.2) / n,
      sag = (x) => -0.1 * Math.cos((x / w) * Math.PI);
    m.use(M.CLOTH, 1, F_CLOTH | F_WET).tint(i & 1 ? cloth[0] : cloth[1]);
    const P = (x, t) => [x, h + 0.42 - t * 0.62 + sag(x) * Math.sin(t * Math.PI), z0 + (z1 - z0) * t];
    for (let k = 0; k < 4; k++) {
      const a = k / 4,
        b = (k + 1) / 4;
      m.quad(P(x0, b), P(x1, b), P(x1, a), P(x0, a));
      m.quad(
        P(x1, b).map((v, j) => v - (j === 1 ? 0.012 : 0)),
        P(x0, b).map((v, j) => v - (j === 1 ? 0.012 : 0)),
        P(x0, a).map((v, j) => v - (j === 1 ? 0.012 : 0)),
        P(x1, a).map((v, j) => v - (j === 1 ? 0.012 : 0)),
      );
    }
    const e0 = P(x0, 1),
      e1 = P(x1, 1),
      md = [(x0 + x1) / 2, e0[1] - 0.24, z1];
    m.quad([x0, e0[1] - 0.15, z1], md, [x1, e1[1], z1], [x0, e0[1], z1]);
    m.quad(md, [x1, e1[1] - 0.15, z1], [x1, e1[1], z1], [x1, e1[1], z1 - 0.001]);
  }
  // goods
  const cx = (i, k) => -w / 2 + 0.3 + (i * (w - 0.6)) / Math.max(1, k - 1),
    zf = d / 2 - 0.35,
    y = 0.9;
  if (o.kind === 'eels') {
    for (let i = 0; i < 3; i++) {
      const x = cx(i, 3);
      f.use(M.PANEL)
        .tint('#b8c0c0')
        .box(x - 0.42, y, zf - 0.32, x + 0.42, y + 0.1, zf + 0.32, 'y');
      f.use(M.PLAIN, 0.4).tint('#cfe0e4');
      for (let k = 0; k < 26; k++)
        f.bev(
          x + r.range(-0.38, 0.38),
          y + 0.1 + r.next() * 0.03,
          zf + r.range(-0.28, 0.28),
          0.06,
          0.05,
          0.06,
          0.012,
        );
      f.use(M.OILSKIN, 0.5, F_COAT).tint(r.pick(['#1c2a30', '#2a2420', '#22343a']));
      for (let k = 0; k < 5; k++) {
        const q = [],
          z = zf - 0.22 + k * 0.11,
          a = r.next() * 6;
        for (let j = 0; j <= 10; j++)
          q.push([
            x - 0.36 + j * 0.072,
            y + 0.15 + Math.sin(j * 0.9 + a) * 0.012,
            z + Math.sin(j * 0.75 + a) * 0.035,
          ]);
        f.tube(q, (t) => 0.026 * Math.sin(Math.min(1, t * 4 + 0.2) * 1.57) * (1 - t * t * 0.8) + 0.004, 7);
      }
    }
  } else if (o.kind === 'jars') {
    for (let i = 0; i < 9; i++) {
      const x = cx(i, 9),
        c = r.pick(['sea', 'apricot', 'coral', 'lime', 'violet']),
        hh = r.range(0.16, 0.3),
        R = 0.055 + r.next() * 0.03;
      s.lit
        .use(M.PLAIN, 0.2, F_COAT)
        .tint(colorOf(c), 2.4)
        .cyl([x, y, zf], [x, y + hh, zf], R, R, 10);
      f.use(M.STEEL)
        .tint('#a8946a')
        .cyl([x, y + hh, zf], [x, y + hh + 0.03, zf], R * 1.05, R * 1.05, 10);
      if (i % 3 === 1)
        s.light({ type: T_POINT, pos: [x, y + 0.25, zf + 0.15], color: scale(LIGHT[c], 1.6), range: 2.6, halo: 0.2 });
    }
    for (let q = 0; q < 2; q++)
      for (let i = 0; i < 8; i++) {
        const x = cx(i, 8);
        f.use(M.PLAIN, 0.4, F_COAT)
          .tint(r.pick(['#7a3a24', '#3a5a4a', '#c8a45a', '#5a4a6a']))
          .cyl(
            [x, 1.28 + q * 0.5, -d / 2 + 0.2],
            [x, 1.28 + q * 0.5 + r.range(0.14, 0.26), -d / 2 + 0.2],
            0.05,
            0.05,
            8,
          );
      }
  } else if (o.kind === 'parts') {
    for (let i = 0; i < 5; i++) {
      const x = cx(i, 5);
      f.use(M.PANEL)
        .tint(r.pick(['#8a4a34', '#4a5a5a', '#b89a4a']))
        .box(x - 0.2, y, zf - 0.25, x + 0.2, y + 0.16, zf + 0.25, 'y');
      for (let k = 0; k < 7; k++) {
        const px = x + r.range(-0.14, 0.14),
          pz = zf + r.range(-0.18, 0.18),
          py = y + 0.17 + r.next() * 0.05;
        f.use(r.pick([M.STEEL, M.RUST, M.STEEL]), 1.1).tint(r.pick(['#a8a090', '#c0a468', '#77736a']));
        if (r.chance(0.5))
          f.cyl([px, py, pz], [px + r.range(-0.1, 0.1), py + 0.05, pz + r.range(-0.1, 0.1)], 0.02, 0.02, 7);
        else
          f.at(chain(translate(px, py, pz), rotX(r.next() * 3), rotZ(r.next() * 3)), (g) =>
            g.lathe(
              [
                [0.02, -0.015],
                [0.055, -0.015],
                [0.055, 0.015],
                [0.02, 0.015],
                [0.02, -0.015],
              ],
              { seg: 10 },
            ),
          );
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = cx(i, 6);
      f.use(M.RUBBER)
        .tint('#5a554c')
        .at(chain(translate(x, 2.05, -d / 2 + 0.1), rotX(Math.PI / 2)), (g) =>
          g.lathe(
            [
              [0.1, -0.03],
              [0.17, -0.03],
              [0.17, 0.03],
              [0.1, 0.03],
              [0.1, -0.03],
            ],
            { seg: 14 },
          ),
        );
    }
  } else if (o.kind === 'greens') {
    for (let i = 0; i < 6; i++) {
      const x = cx(i, 6);
      f.use(M.PLANK)
        .tint('#c8a878')
        .box(x - 0.24, y, zf - 0.27, x + 0.24, y + 0.13, zf + 0.27, 'y');
      const c = r.pick(['#d8e890', '#e8a050', '#b0d8a0', '#c85a3a', '#e8d070']);
      for (let k = 0; k < 11; k++)
        f.use(k % 3 ? M.PLAIN : M.KELP, 0.9)
          .tint(c)
          .sphere(
            [x + r.range(-0.18, 0.18), y + 0.14 + r.next() * 0.06, zf + r.range(-0.2, 0.2)],
            r.range(0.04, 0.075),
            7,
            5,
          );
    }
    f.use(M.KELP).tint('#b8d8a0');
    for (let i = 0; i < 7; i++) f.sphere([cx(i, 7), 2.15, d / 2 + 0.05], 0.09, 6, 5, [1, 2.4, 1]);
  } else {
    // cloth and coats on a rail
    f.use(M.STEEL)
      .tint('#8a8070')
      .cyl([-w / 2 + 0.1, 1.95, 0.25], [w / 2 - 0.1, 1.95, 0.25], 0.014, 0.014, 6);
    for (let i = 0; i < 11; i++) {
      const x = cx(i, 11),
        c = r.pick(['#c89a34', '#2f5f66', '#8a3a2a', '#cfc4a8', '#3a4048', '#6a4a5a']);
      f.use(M.OILSKIN, 1, 0).tint(c).bev(x, 1.45, 0.25, 0.055, 0.92, 0.46, 0.025);
      f.use(M.PLAIN)
        .tint(colorOf('apricot'), 1.4)
        .box(x - 0.029, 1.06, 0.02, x + 0.029, 1.08, 0.481);
    }
    for (let i = 0; i < 5; i++)
      f.use(M.CLOTH, 1, F_CLOTH)
        .tint(r.pick(['#a8452c', '#d8cdb4', '#3a5a74', '#8a7a4a']))
        .bev(cx(i, 5), y + 0.07 + (i % 2) * 0.06, zf, 0.44, 0.13 + (i % 2) * 0.12, 0.5, 0.03);
  }
  // lamps under the awning
  for (const x of w > 3 ? [-w * 0.27, w * 0.27] : [0])
    float(s, x, 2.13, d / 2 + 0.12, 0.13, o.lamp || 'apricot', 13, { k: 5.5, range: 6.5, halo: 0.8 });
  s.wall(-w / 2, -d / 2 - 0.1, w / 2, d / 2 + 0.1, 0, 2.4);
}

export function buildQuay(w, ring, rng, book) {
  const q = quayFrame(ring),
    A = book.a,
    r = rng,
    o = { zones: Z.QUAY, fineFar: 60 };
  const S = (x, y, z, yaw, fn, e = {}) => {
    const p = q.to(x, y, z);
    return w.site(p[0], p[1], p[2], q.yaw + yaw, { ...o, ...e }, fn);
  };

  // ---- ground: paving, kerbs, the canal's edges, steps down from the road
  S(0, 0, 0, 0, (s) => {
    const m = s.std;
    const pave = (x0, z0, x1, z1, y = 0) => {
      for (let x = x0; x < x1; x += 14) {
        const X = Math.min(x + 14, x1);
        s.w.site(...s.world([x, 0, 0]), s.yaw, o, (g) =>
          g.std
            .use(M.SETTS, 1, F_WET)
            .tint('#c2bcae')
            .shift(x, 0)
            .quad([0, y, z1], [X - x, y, z1], [X - x, y, z0], [0, y, z0]),
        );
      }
    };
    pave(-41, -0.6, 44, 21.6);
    pave(-41, 26.0, 44, 36);
    m.shift(0, 0).use(M.CAST).tint('#9a958a').box(-41, -8, -2, 44, -0.02, -0.6, 'y');
    // coping stones and mossy walls of the canal
    for (const [z, sg] of [
      [21.6, 1],
      [26.0, -1],
    ]) {
      m.use(M.CAST, 0.9, F_WET)
        .tint('#b4ada0')
        .bev(1.5, 0.02, z - sg * 0.22, 85, 0.22, 0.5, 0.05);
      m.use(M.BRICK, 1).tint('#6a5a4c');
      const a = [-41, -5, z],
        b = [44, -5, z];
      sg > 0 ? m.quad(a, b, [44, 0, z], [-41, 0, z]) : m.quad(b, a, [-41, 0, z], [44, 0, z]);
      m.use(M.KELP).tint('#7a8c60');
      const e = z + sg * 0.02;
      sg > 0
        ? m.quad([-41, -2.6, e], [44, -2.6, e], [44, -1.2, e], [-41, -1.2, e])
        : m.quad([44, -2.6, e], [-41, -2.6, e], [-41, -1.2, e], [44, -1.2, e]);
    }
    m.use(M.CAST)
      .tint('#8f8a7e')
      .quad([44, -8, 36], [-41, -8, 36], [-41, 0, 36], [44, 0, 36])
      .quad([44, -8, 36.01], [-41, -8, 36.01], [-41, 0, 36.01], [44, 0, 36.01]);
    m.quad([-41, -8, 36], [44, -8, 36], [44, 0, 36], [-41, 0, 36]);
    // steps from the road
    for (let i = 0; i < 5; i++)
      m.use(M.CAST, 0.9, F_WET)
        .tint('#b8b2a4')
        .box(-4.6, -0.2, -0.6 + i * 0.36, 4.6, q.road - 0.02 - i * 0.165, -0.24 + i * 0.36, 'yz');
    for (const x of [-4.8, 4.8]) {
      m.use(M.GLAZE, 0.9)
        .tint(GLAZE.oxblood)
        .at(translate(x, 0, 0.4), (g) =>
          g.lathe(
            [
              [0.34, 0],
              [0.34, 0.2],
              [0.24, 0.3],
              [0.32, 0.5],
              [0.24, 0.7],
              [0.32, 0.9],
              [0.22, 1.1],
              [0.3, 1.5],
              [0.36, 1.6],
              [0.1, 1.72],
            ],
            { seg: 16, crease: 1.2 },
          ),
        );
      float(s, x, 2.02, 0.4, 0.3, 'apricot', 11, { k: 5, range: 11, halo: 1 });
      s.wall(x - 0.35, 0, x + 0.35, 0.8);
    }
    s.wall(-41, -0.7, -4.6, -0.2, 0, 3);
    s.wall(4.6, -0.7, 44, -0.2, 0, 3);
    // rails along the water, open at the bridges
    m.use(M.GLAZE, 0.95).tint('#c86a24'); // the harbour's own orange
    for (const z of [21.35, 26.25])
      for (const [a, b] of [
        [-40, -16.6],
        [-11.4, 9.6],
        [14.4, 43],
      ]) {
        for (const y of [0.55, 1.02]) m.cyl([a, y, z], [b, y, z], 0.034, 0.034, 8);
        for (let x = a; x <= b + 0.01; x += (b - a) / Math.round((b - a) / 2.1))
          m.cyl([x, 0, z], [x, 1.06, z], 0.042, 0.036, 8);
        s.wall(a, z - 0.1, b, z + 0.1, 0, 1.2);
      }
    // bridges: humped, planked, a lamp on each corner
    for (const x of [-14, 12]) {
      for (let i = 0; i < 12; i++) {
        const a = i / 12,
          b = (i + 1) / 12,
          Y = (t) => 0.05 + Math.sin(t * Math.PI) * 0.42,
          Zz = (t) => 21.3 + t * 5.0;
        m.use(M.PLANK, 1, F_WET)
          .tint('#a8957a')
          .quad([x - 1.9, Y(b), Zz(b)], [x + 1.9, Y(b), Zz(b)], [x + 1.9, Y(a), Zz(a)], [x - 1.9, Y(a), Zz(a)]);
        m.use(M.RUST)
          .tint('#6a6a64')
          .quad(
            [x + 1.9, Y(b) - 0.3, Zz(b)],
            [x - 1.9, Y(b) - 0.3, Zz(b)],
            [x - 1.9, Y(a) - 0.3, Zz(a)],
            [x + 1.9, Y(a) - 0.3, Zz(a)],
          );
      }
      for (const sg of [-1, 1]) {
        const p = [];
        for (let i = 0; i <= 12; i++)
          p.push([x + sg * 1.95, 1.0 + Math.sin((i / 12) * Math.PI) * 0.42, 21.3 + (i / 12) * 5]);
        m.use(M.STEEL, 1.2).tint('#8a5a3a').tube(p, 0.035, 7);
        for (let i = 0; i <= 12; i += 2) m.cyl([p[i][0], p[i][1] - 1.1, p[i][2]], p[i], 0.022, 0.022, 6, 0);
        m.use(M.RUST)
          .tint('#7a5a44')
          .tube(
            p.map(([a, b, c]) => [a, b - 1.05, c]),
            0.09,
            6,
          );
        for (const z of [21.3, 26.3])
          float(s, x + sg * 1.95, 1.32, z, 0.17, sg > 0 ? 'sea' : 'apricot', 12, { k: 4, range: 8 });
        s.wall(x + sg * 2.05 - 0.1, 21.2, x + sg * 2.05 + 0.1, 26.4, 0, 1.6);
      }
    }
  });

  // ---- stalls in two rows, back to back alleys
  const kinds = [
    'eels',
    'jars',
    'coats',
    'greens',
    'parts',
    'eels',
    'greens',
    'jars',
    'parts',
    'coats',
    'jars',
    'eels',
  ];
  const cl = [
    ['#c8452c', '#e8dcc0'],
    ['#24606a', '#e0d4b8'],
    ['#d8a03a', '#efe4c8'],
    ['#5a3a5a', '#d8c8b0'],
    ['#3a5a3a', '#e4d8bc'],
    ['#8a2f22', '#c8b48a'],
  ];
  let k = 0;
  for (const [z, yaw, xs] of [
    [7.4, Math.PI, [-30, -24.5, -19, -12.5, 14, 19.5, 26, 31.5]],
    [10.6, 0, [-28.5, -22.6, -16.2, 12.5, 18.4, 24.4, 30]],
    [17.4, Math.PI, [-26, -7.5, -1.5, 4.5, 21, 27]],
  ])
    for (const x of xs) {
      const kind = kinds[k % kinds.length],
        rr = r.fork(`stall${k}`);
      S(x, 0, z, yaw, (s) =>
        stall(s, rr, rr.range(3.2, 4.4), {
          kind,
          cloth: cl[(k * 5) % cl.length],
          paint: rr.pick(['#5a7a78', '#8a5a3a', '#6a6a62', '#7a3a2e']),
          front: rr.pick([M.CORR, M.PLANK, M.SCALE]),
          lamp: rr.pick(['apricot', 'apricot', 'ivory', 'sea']),
        }),
      );
      k++;
    }

  // ---- the viaduct: brick arches along the water, shops in them
  S(1.5, 0, 31.6, Math.PI, (s) => {
    // faces the market, x runs east
    const n = 9,
      bay = 9.2,
      W = n * bay,
      m = s.std,
      H = 7.4;
    for (let i = 0; i < n; i++) {
      const cx = -W / 2 + (i + 0.5) * bay,
        w2 = bay / 2 - 0.85,
        sp = 3.1,
        rr = r.fork(`arch${i}`);
      for (const sg of [-1, 1]) {
        const p = [
          [cx + (sg * bay) / 2, 0],
          [cx + (sg * bay) / 2, H],
          [cx, H],
        ];
        for (let a = 0; a <= 12; a++) {
          const t = Math.PI / 2 - (a / 12) * (Math.PI / 2);
          p.push([cx + sg * Math.cos(t) * w2, sp + Math.sin(t) * w2 * 0.86]);
        }
        p.push([cx + sg * w2, 0]);
        m.use(M.BRICK)
          .tint('#8a6250')
          .extrude(sg > 0 ? p : p.slice().reverse(), -1.0, 0, { back: false, crease: 0.4 });
      }
      const ring2 = [];
      for (let a = 0; a <= 18; a++) {
        const t = Math.PI - (a / 18) * Math.PI;
        ring2.push([cx + Math.cos(t) * (w2 + 0.2), sp + Math.sin(t) * (w2 * 0.86 + 0.2), 0.03]);
      }
      m.use(M.GLAZE, 0.9)
        .tint(i % 2 ? GLAZE.cobalt : GLAZE.celadon)
        .tube(ring2, 0.2, 7);
      s.wall(cx - bay / 2 - 0.85, -4.4, cx - bay / 2 + 0.85, 0.05, 0, 7);
      // the vault behind, and what is in it
      const open = i === 5; // Hedda's
      m.use(M.BRICK).tint('#7a5a4c');
      for (let a = 0; a < 12; a++) {
        const t0 = (a / 12) * Math.PI,
          t1 = ((a + 1) / 12) * Math.PI,
          P = (t, zz) => [cx + Math.cos(t) * w2, sp + Math.sin(t) * w2 * 0.86, zz];
        m.quad(P(t0, -4.2), P(t0, -0.9), P(t1, -0.9), P(t1, -4.2));
      }
      m.quad([cx - w2, 0, -0.9], [cx - w2, 0, -4.2], [cx - w2, sp, -4.2], [cx - w2, sp, -0.9]).quad(
        [cx + w2, 0, -4.2],
        [cx + w2, 0, -0.9],
        [cx + w2, sp, -0.9],
        [cx + w2, sp, -4.2],
      );
      m.use(M.SCALE)
        .tint(rr.pick(['#c8bfa8', '#8aa8a0', '#b88a6a']))
        .quad([cx - w2, 0, -4.2], [cx + w2, 0, -4.2], [cx + w2, 6.8, -4.2], [cx - w2, 6.8, -4.2]);
      if (open) hedda(s, rr, cx, A);
      else shop(s, rr, cx, w2, i, A);
    }
    m.use(M.GLAZE, 0.9)
      .tint(GLAZE.ochre)
      .box(-W / 2, H, -5.2, W / 2, H + 0.5, 0.35);
    m.use(M.CAST)
      .tint('#8a857a')
      .box(-W / 2, H + 0.5, -5.2, W / 2, H + 1.1, 0.1, 'y');
    m.use(M.BRICK)
      .tint('#7a5a4c')
      .quad([W / 2, 0, -5.2], [-W / 2, 0, -5.2], [-W / 2, H, -5.2], [W / 2, H, -5.2]);
    m.use(M.STEEL, 1.3).tint('#5a5a56');
    for (const y of [1.6, 2.0]) m.cyl([-W / 2, H + y, 0.0], [W / 2, H + y, 0.0], 0.03, 0.03, 6);
    for (let x = -W / 2; x <= W / 2; x += 3) m.cyl([x, H + 1.1, 0], [x, H + 2.05, 0], 0.035, 0.035, 6);
    pipes(s, r, -W / 2, W / 2, 6.55, 0.02, 3);
    neon(s, A['sg.eelmarket'], 4.6, H + 2.75, 0.1, 2.1, 'coral', { glow: 13 });
    art(s.lit, A['sg.eel'], -9.0, H + 2.75, 0.22, 2.1, { tint: colorOf('sea'), glow: 13 });
    s.light({ type: T_POINT, pos: [-9, H + 2.6, 1.2], color: scale(LIGHT.sea, 60), range: 16, halo: 0.8 });
    s.wall(-W / 2, -5.4, W / 2, -4.0, 0, 7);
    for (let i = 0; i < n; i++) if (i !== 5) s.wall(-W / 2 + i * bay, -1.4, -W / 2 + (i + 1) * bay, -0.5, 0, 4);
  });

  // ---- the ends: a wall with the painted heron, the way to the dock, the foot of the Kiln House
  S(-41, 0, 10.4, Math.PI / 2, (s) => {
    const m = s.std;
    m.use(M.PLASTER, 1).tint('#8c8a84').box(-11.2, 0, -0.9, 8.4, 9.5, 0, 'y');
    m.use(M.GLAZE).tint(GLAZE.tenmoku).box(-11.4, 9.5, -1.1, 8.6, 10.0, 0.2);
    art(s.std, A.mural, 3.4, 4.2, 0.012, 7.6, { rough: 1.4 });
    s.light({
      type: T_SPOT,
      pos: [3.4, 8.8, 3.0],
      dir: [0, -0.8, -0.6],
      inner: 0.5,
      outer: 1.0,
      color: scale([1.0, 0.92, 0.8], 68),
      range: 14,
      halo: 0.6,
      shadow: 0.7,
    });
    m.use(M.STEEL).tint('#444').cyl([3.4, 9.2, 0], [3.4, 8.9, 3.0], 0.03, 0.03, 6);
    m.bev(3.4, 8.86, 3.0, 0.5, 0.14, 0.22, 0.03);
    // the dock's gate: a steel door in a round frame of stoneware
    const dx = -2.6;
    m.use(M.GLAZE, 0.85).tint(GLAZE.cobalt);
    const rg = [];
    for (let a = 0; a <= 20; a++) {
      const t = Math.PI - (a / 20) * Math.PI;
      rg.push([dx + Math.cos(t) * 1.75, 1.6 + Math.sin(t) * 1.55, 0.05]);
    }
    m.tube([[dx - 1.75, 0, 0.05], ...rg, [dx + 1.75, 0, 0.05]], 0.24, 8);
    m.use(M.PANEL)
      .tint('#4a5e60')
      .box(dx - 1.55, 0, 0.0, dx + 1.55, 3.0, 0.05, 'z');
    m.use(M.STEEL, 1).tint('#8a8070');
    for (const y of [0.4, 1.3, 2.2]) m.box(dx - 1.5, y, 0.05, dx + 1.5, y + 0.09, 0.1);
    m.at(chain(translate(dx, 1.32, 0.14), rotX(Math.PI / 2)), (g) =>
      g.tube(
        [...Array(16)].map((_, i) => [Math.cos((i / 16) * TAU) * 0.27, 0, Math.sin((i / 16) * TAU) * 0.27]),
        0.024,
        6,
        { closed: true },
      ),
    );
    art(s.fine, A.haz, dx, 0.22, 0.056, 0.38, { sx: 1.0 });
    neon(s, A['sg.drydock'], dx, 4.0, 0.05, 0.95, 'sea', { glow: 14 });
    art(s.lit, A['sg.arrow'], dx, 3.36 + 0.02, 0.1, 0.01, { glow: 0 });
    float(s, dx - 2.5, 2.4, 0.45, 0.2, 'coral', 11, { k: 5, range: 8 });
    float(s, dx + 2.5, 2.4, 0.45, 0.2, 'coral', 11, { k: 5, range: 8 });
    for (const [n, x, y, h] of [
      ['po.race', -6.6, 1.8, 1.25],
      ['po.tide', -7.7, 1.7, 1.2],
      ['po.band', -8.8, 1.85, 1.3],
      ['tag.1', -9.6, 0.9, 0.9],
      ['po.lost', -5.7, 1.5, 0.7],
    ])
      art(s.fine, A[n], x, y, 0.014, h, { rough: 1.3 });
    s.wall(-11.2, -1, 8.4, 0.1, 0, 8);
  });
  // behind that wall the shed over the dry dock, its gable to the traffic on the road
  S(-54.6, 0, 11.8, -Math.PI / 2, (s) => {
    const m = s.std,
      W = 9.8,
      H = 5.4,
      N = 16,
      arc = (k, d = 0) => {
        const t = (k / N) * Math.PI;
        return [Math.cos(t) * (W + d), H + Math.sin(t) * (3.9 + d)];
      },
      g = [
        [-W, -3],
        [W, -3],
      ];
    for (let k = 0; k <= N; k++) g.push(arc(k));
    m.use(M.BRICK, 1).tint('#8a5c48').extrude(g, -0.45, 0, { back: false });
    m.box(-W, -3, -13.4, W, H, -0.44, 'zZyY');
    m.use(M.CORR, 0.9, F_WET).tint('#4c6a68');
    for (let k = 0; k < N; k++) {
      const p = arc(k, 0.25),
        q2 = arc(k + 1, 0.25);
      m.quad([p[0], p[1], 0.35], [p[0], p[1], -13.5], [q2[0], q2[1], -13.5], [q2[0], q2[1], 0.35]);
    }
    m.use(M.GLAZE, 0.85)
      .tint(GLAZE.cobalt)
      .tube(
        [...Array(N + 1)].map((_, k) => [...arc(k, 0.12), 0.2]),
        0.26,
        8,
      );
    // doors one could sail a trawler through, a lit row of panes over them, round windows
    m.use(M.PANEL, 1).tint('#5a6e66').box(-3.7, -3, 0, 3.7, 4.2, 0.1, 'zY');
    m.use(M.STEEL, 1).tint('#8a8070');
    for (let x = -3.6; x <= 3.7; x += 1.2) m.box(x - 0.05, -3, 0.1, x + 0.05, 4.2, 0.18, 'z');
    m.use(M.CAST).tint('#a09a8e').box(-4.2, 4.2, 0, 4.2, 4.75, 0.35, 'z');
    s.lit.use(M.PLAIN).tint(colorOf('apricot'), 4.2);
    for (let i = 0; i < 6; i++) s.lit.box(-3.5 + i * 1.2, 3.35, 0.1, -2.5 + i * 1.2, 3.95, 0.115, 'z');
    for (const x of [-6.7, 6.7]) {
      s.lit.at(chain(translate(x, 2.4, 0.03), rotX(Math.PI / 2)), (k) =>
        k
          .use(M.PLAIN)
          .tint(colorOf(x < 0 ? 'sea' : 'apricot'), 3.6)
          .lathe(
            [
              [1.0, 0],
              [0.001, 0],
            ],
            { seg: 26 },
          ),
      );
      m.at(chain(translate(x, 2.4, 0.03), rotX(Math.PI / 2)), (k) =>
        k
          .use(M.GLAZE, 0.85)
          .tint(GLAZE.oxblood)
          .lathe(
            [
              [1.0, 0],
              [1.28, 0],
              [1.24, 0.16],
              [1.02, 0.16],
              [1.0, 0],
            ],
            { seg: 26 },
          ),
      );
      m.use(M.STEEL)
        .tint('#6a6458')
        .box(x - 1, 2.36, 0.05, x + 1, 2.44, 0.12, 'z')
        .box(x - 0.04, 1.4, 0.05, x + 0.04, 3.4, 0.12, 'z');
    }
    neon(s, A['sg.drydock'], -0.6, 6.35, 0.12, 1.45, 'sea', { glow: 13 });
    neon(s, A['sg.arrow'], 6.0, 6.2, 0.12, 0.8, 'coral', { glow: 12 });
    for (const x of [-5.2, 5.2]) {
      m.use(M.STEEL).tint('#444').cyl([x, 5.4, 0], [x, 5.7, 1.2], 0.04, 0.04, 6);
      s.light({
        type: T_SPOT,
        pos: [x, 5.6, 1.3],
        dir: [0, -1, -0.45],
        inner: 0.4,
        outer: 1.05,
        color: scale(LIGHT.sodium, 120),
        range: 11,
        halo: 0.7,
      });
      s.lit.use(M.PLAIN).tint(colorOf('sodium'), 20).sphere([x, 5.6, 1.25], 0.1, 8, 6);
    }
    pipes(s, r, -W + 0.6, -4.6, 0.5, 0.02, 3);
  });
  tower(A, S);

  // ---- overhead: cables, floats by the dozen, nets, sails of canvas
  S(0, 0, 0, 0, (s) => {
    const m = s.fine;
    for (let i = 0; i < 15; i++) {
      const x = -36 + i * 5.4 + r.range(-0.8, 0.8),
        y = 5.2 + r.range(-0.4, 0.8),
        z1 = i % 2 ? 21.0 : 31.0;
      m.use(M.RUBBER).tint('#5a5650');
      const p = cable(m, [x, y + 0.6, 0.2], [x + r.range(-2, 2), y + 0.5, z1], 0.9, 0.012, 16);
      for (let j = 2; j < 15; j += i % 2 ? 3 : 2) {
        const c = r.pick(['apricot', 'apricot', 'apricot', 'sea', 'coral', 'ivory']),
          rad = r.range(0.11, 0.21),
          lit = (j + i) % 4 === 0;
        float(s, p[j][0], p[j][1] - rad - 0.06, p[j][2], rad, c, 11, {
          light: lit,
          k: 6.5,
          range: 9,
          halo: 0.8,
          seg: 12,
          rings: 8,
        });
      }
    }
    m.use(M.STEEL, 1.4).tint('#5f5a50');
    for (const x of [-35, -21, -8, 8.6, 21.5, 34.5]) {
      s.std.use(M.STEEL, 1.4).tint('#5f5a50').cyl([x, 0, 0.2], [x, 6.4, 0.2], 0.06, 0.045, 8);
      s.std.cyl([x, 0, 20.9], [x, 6.2, 20.9], 0.06, 0.045, 8);
      s.wall(x - 0.1, 20.8, x + 0.1, 21.0);
    }
    // nets drying between the poles
    s.std.use(M.NET, 1).tint('#a89470');
    for (const [x0, x1, z] of [
      [-35, -21, 20.95],
      [21.5, 34.5, 20.95],
    ])
      for (let i = 0; i < 6; i++) {
        const a = x0 + ((x1 - x0) * i) / 6,
          b = x0 + ((x1 - x0) * (i + 1)) / 6,
          d = (x) => 5.6 - Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 1.0;
        s.std.quad(
          [a, 3.0 - Math.sin((i / 6) * 9) * 0.2, z],
          [b, 3.0 - Math.sin(((i + 1) / 6) * 9) * 0.2, z],
          [b, d(b), z],
          [a, d(a), z],
        );
        s.std.quad(
          [b, 3.0 - Math.sin(((i + 1) / 6) * 9) * 0.2, z],
          [a, 3.0 - Math.sin((i / 6) * 9) * 0.2, z],
          [a, d(a), z],
          [b, d(b), z],
        );
      }
    // things that stand about
    const crate = (x, z, a, c) =>
      s.w.site(...s.world([x, 0, z]), s.yaw + a, o, (g) => {
        g.std.use(M.PLANK).tint(c).bev(0, 0.27, 0, 0.8, 0.54, 0.56, 0.015);
        g.fine
          .use(M.RUST)
          .tint('#7a6a5a')
          .box(-0.41, 0.06, -0.285, 0.41, 0.1, 0.285)
          .box(-0.41, 0.42, -0.285, 0.41, 0.46, 0.285);
        g.wall(-0.42, -0.3, 0.42, 0.3, 0, 0.6);
      });
    crate(SEAT[0], SEAT[1], 0.1, '#a88a5a');
    {
      // the corner of the one who sleeps: crates behind, a drum on their right, a lamp over it
      const [x, z, a] = SLUMP,
        B = (d, r, y = 0) => [x - Math.sin(a) * d + Math.cos(a) * -r, y, z - Math.cos(a) * d + Math.sin(a) * r],
        k0 = B(0.74, 0.1),
        k1 = B(1.0, 1.0),
        dr = B(0.98, -0.62),
        bag = B(0.55, -0.75),
        lamp = B(1.3, 0.2);
      crate(k0[0], k0[2], a + 1.57, '#b89a78');
      crate(k1[0], k1[2], a + 1.2, '#8a7a64');
      s.std.use(M.CORR, 0.9).tint('#b0622e').cyl(dr, [dr[0], 0.92, dr[2]], 0.29, 0.29, 16);
      s.wall(dr[0] - 0.28, dr[2] - 0.28, dr[0] + 0.28, dr[2] + 0.28, 0, 1);
      s.fine.use(M.OILSKIN, 1.0, F_WET).tint('#1c1e22').sphere([bag[0], 0.26, bag[2]], 0.36, 10, 7, [1.1, 0.75, 0.9]);
      float(s, lamp[0], 2.3, lamp[2], 0.13, 'apricot', 7, { k: 6, range: 6 });
      const fill = B(-1.7, 0.9, 2.3);
      s.light({ type: T_POINT, pos: fill, color: scale(LIGHT.ivory, 24), range: 5.5, halo: 0, size: 0.4 });
    }
    for (let i = 0; i < 16; i++)
      crate(
        r.range(-36, 38),
        r.pick([1.4, 20.2, 13.8 + r.range(-0.4, 0.4), 27.2]),
        r.range(-0.4, 0.4),
        r.pick(['#b89a78', '#8a7a64', '#a88a5a']),
      );
    for (let i = 0; i < 9; i++) {
      const x = r.range(-36, 38),
        z = r.pick([1.6, 20.3, 27.4]);
      s.std
        .use(M.CORR, 0.9)
        .tint(r.pick(['#b0622e', '#3a5a5a', '#8a8070']))
        .cyl([x, 0, z], [x, 0.92, z], 0.29, 0.29, 14);
      s.wall(x - 0.28, z - 0.28, x + 0.28, z + 0.28, 0, 1);
    }
    for (let i = 0; i < 10; i++) {
      const x = r.range(-36, 38),
        z = r.pick([2.0, 19.8, 27.6]);
      s.fine
        .use(M.OILSKIN, 1.0, F_WET)
        .tint(r.pick(['#1c1e22', '#2a2a28', '#3a3e3a']))
        .sphere([x, 0.24, z], 0.36, 9, 6, [1.1, 0.75, 0.9]);
    }
    for (let i = 0; i < 7; i++) {
      const x = r.range(-34, 36),
        z = r.pick([1.8, 20.0]);
      s.fine
        .use(M.CLOTH, 1)
        .tint('#8a7452')
        .at(translate(x, 0.06, z), (g) => {
          for (let j = 0; j < 3; j++)
            g.tube(
              [...Array(18)].map((_, a) => [
                Math.cos((a / 18) * TAU) * (0.34 - j * 0.03),
                j * 0.055,
                Math.sin((a / 18) * TAU) * (0.34 - j * 0.03),
              ]),
              0.03,
              5,
              { closed: true },
            );
        });
    }
  });
  // small boats in the canal
  for (const [x, a] of [
    [-24, 0.05],
    [0, -0.06],
    [22, 0.04],
    [33, -0.03],
  ])
    S(x, -2, 23.8, Math.PI / 2 + a, (s) => {
      const R = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8,
          b =
            0.72 * Math.sin(Math.min(1, t * 1.3 + 0.1) * 1.57) * (t > 0.65 ? 1 - ((t - 0.65) / 0.35) ** 2 * 0.95 : 1),
          h = 0.62 + 0.35 * t * t;
        R.push(
          [
            [-b, h, (t - 0.5) * 5],
            [-b * 0.8, 0.05, (t - 0.5) * 5],
            [0, -0.2, (t - 0.5) * 4.8],
            [b * 0.8, 0.05, (t - 0.5) * 5],
            [b, h, (t - 0.5) * 5],
          ].reverse(),
        );
      }
      s.std
        .use(M.PLANK, 0.9)
        .tint(r.pick(['#a8452c', '#3a5a6a', '#c8b48a']))
        .loft(R, { closed: false });
      s.std.loft(
        R.map((q2) =>
          q2
            .slice()
            .reverse()
            .map(([p0, p1, p2]) => [p0 * 0.94, p1 - 0.0, p2]),
        ),
        { closed: false },
      );
      s.std
        .use(M.PLANK)
        .tint('#b89a78')
        .bev(0, 0.45, 0.4, 1.2, 0.05, 0.3, 0.01)
        .bev(0, 0.45, -1.0, 1.1, 0.05, 0.3, 0.01);
      float(s, 0, 1.25, -2.0, 0.16, 'apricot', 11, { k: 5, range: 7 });
      s.std.use(M.STEEL).tint('#666').cyl([0, 0.4, -2.0], [0, 1.1, -2.0], 0.02, 0.02, 6);
    });

  // where the light is taken
  for (const [x, z] of [
    [-28, 13],
    [-8, 13],
    [10, 13],
    [30, 13],
    [0, 25],
  ]) {
    const p = q.to(x, 2.4, z),
      c = Math.abs(Math.cos(q.yaw)),
      n = Math.abs(Math.sin(q.yaw)),
      h = [13, 14];
    w.probes.push({
      pos: p,
      mid: [p[0], p[1] + 3, p[2]],
      half: [h[0] * c + h[1] * n, 7, h[0] * n + h[1] * c],
      soft: 6,
      zones: Z.QUAY,
      bend: false,
    });
  }
}

/** A closed shop in an arch: shutters, shelves behind glass, its sign. */
function shop(s, r, cx, w2, i, A) {
  const m = s.std,
    signs = ['sg.nets', 'td.1', 'sg.optik', 'td.3', 'sg.oysters', '', 'sg.parts', 'td.0', 'sg.pawn'],
    cols = ['sea', 'coral', 'ice', 'apricot', 'rose', '', 'lime', 'violet', 'apricot'];
  if (i % 3 === 0) {
    m.use(M.CORR, 1)
      .tint(r.pick(['#7a8a86', '#8a6a54', '#6a6a72']))
      .at(chain(translate(cx, 0, -0.9), rotZ(0)), (g) =>
        g.quad([-w2, 0, 0], [w2, 0, 0], [w2, 3.2, 0], [-w2, 3.2, 0]),
      );
    art(s.fine, A[r.pick(['tag.0', 'tag.1', 'tag.2', 'tag.3'])], cx + r.range(-1, 1), 1.4, -0.86, 1.7, {
      rough: 1.2,
    });
    m.use(M.PANEL)
      .tint('#3a3e42')
      .box(cx - w2, 3.2, -1.0, cx + w2, 3.5, -0.7);
  } else {
    block(s, w2 * 2, 0.2, 0, 4.2, {
      style: 6,
      x: cx,
      z: -1.0,
      tint: '#5a4a40',
      layer: M.PLASTER,
      seed: 30 + i * 9,
      sides: 'Z',
    });
    s.light({ type: T_POINT, pos: [cx, 2.2, 0.8], color: scale(LIGHT.apricot, 14), range: 7, halo: 0.3 });
  }
  if (signs[i]) neon(s, A[signs[i]], cx, 4.75, 0.05, 0.85, cols[i], { glow: 14, k: 0.5 });
}

/** Hedda's: a counter with stools, pots steaming behind it. */
function hedda(s, r, cx, A) {
  const m = s.std,
    w2 = 3.6;
  m.use(M.SCALE, 0.9)
    .tint('#a8452c')
    .box(cx - w2, 0, -1.55, cx + w2, 1.02, -1.0, 'y');
  m.use(M.PLANK, 0.7)
    .tint('#c8a074')
    .bev(cx, 1.06, -1.2, w2 * 2 + 0.1, 0.09, 0.85, 0.03);
  m.use(M.STEEL, 0.9)
    .tint('#c0a468')
    .cyl([cx - w2, 0.22, -0.82], [cx + w2, 0.22, -0.82], 0.022, 0.022, 7);
  for (let i = 0; i < 5; i++) {
    const x = cx - 2.6 + i * 1.3;
    m.use(M.STEEL, 1).tint('#8a8070').cyl([x, 0, -0.25], [x, 0.66, -0.25], 0.03, 0.03, 8);
    m.use(M.OILSKIN, 0.9)
      .tint('#7a2a20')
      .at(translate(x, 0.66, -0.25), (g) =>
        g.lathe(
          [
            [0.001, 0],
            [0.19, 0],
            [0.2, 0.04],
            [0.17, 0.09],
            [0.001, 0.1],
          ],
          { seg: 16 },
        ),
      );
  }
  // bowls, bottles, the back bar
  for (let i = 0; i < 4; i++) {
    const x = cx - 2.4 + i * 1.5;
    s.fine
      .use(M.PLAIN, 0.4, F_COAT)
      .tint(r.pick(['#e8dcc0', '#24506a', '#a8452c']))
      .at(translate(x, 1.11, -1.05), (g) =>
        g.lathe(
          [
            [0.03, 0],
            [0.05, 0.005],
            [0.095, 0.06],
            [0.09, 0.062],
            [0.045, 0.015],
            [0.001, 0.012],
          ],
          { seg: 16 },
        ),
      );
  }
  m.use(M.STEEL, 1)
    .tint('#a8a498')
    .bev(cx, 0.45, -3.4, w2 * 1.8, 0.9, 0.8, 0.02);
  for (let i = 0; i < 3; i++) {
    const x = cx - 2 + i * 1.6;
    m.use(M.STEEL, 0.9).tint('#b8b0a0').cyl([x, 0.9, -3.4], [x, 1.4, -3.4], 0.27, 0.27, 16, 2);
    s.lit.use(M.PLAIN).tint(colorOf('sodium'), 9).cyl([x, 0.86, -3.4], [x, 0.9, -3.4], 0.24, 0.24, 12, 0);
  }
  for (let y = 0; y < 3; y++) {
    m.use(M.PLANK)
      .tint('#8a6a4c')
      .bev(cx, 1.85 + y * 0.5, -4.0, w2 * 1.7, 0.04, 0.26, 0.01);
    for (let i = 0; i < 17; i++) {
      const x = cx - w2 * 0.8 + i * 0.36;
      if (r.chance(0.2)) continue;
      s.fine
        .use(M.PLAIN, 0.25, F_COAT)
        .tint(r.pick(['#3a6a4a', '#8a4a24', '#d8c8a0', '#24506a', '#a83c28', '#5a4a6a']))
        .at(translate(x, 1.87 + y * 0.5, -4.0), (g) =>
          g.lathe(
            [
              [0.045, 0],
              [0.048, 0.16],
              [0.02, 0.22],
              [0.018, 0.29],
              [0.001, 0.3],
            ],
            { seg: 9 },
          ),
        );
    }
    s.lit
      .use(M.PLAIN)
      .tint(colorOf('apricot'), 6)
      .box(cx - w2 * 0.84, 1.875 + y * 0.5, -4.12, cx + w2 * 0.84, 1.885 + y * 0.5, -4.1, 'zxX');
  }
  s.light({ type: T_POINT, pos: [cx, 2.7, -3.3], color: scale(LIGHT.apricot, 46), range: 8, halo: 0.5, size: 0.4 });
  for (const x of [cx - 2.2, cx, cx + 2.2]) {
    m.use(M.STEEL).tint('#333').cyl([x, 3.0, -1.3], [x, 5.4, -1.3], 0.008, 0.008, 4, 0);
    float(s, x, 2.75, -1.3, 0.19, 'apricot', 14, { k: 7, range: 7, halo: 0.9 });
  }
  s.light({
    type: T_SPOT,
    pos: [cx, 4.3, -0.9],
    dir: [0, -1, 0.35],
    inner: 0.5,
    outer: 1.15,
    color: scale(LIGHT.apricot, 95),
    range: 10,
    halo: 0.6,
    shadow: 1,
  });
  neon(s, A['sg.hedda'], cx, 4.6, 0.1, 1.15, 'rose', { glow: 16 });
  art(s.lit, A['sg.bowl'], cx + 3.0, 4.45, 0.2, 0.9, { tint: colorOf('apricot'), glow: 14 });
  art(s.fine, A['label.b'], cx - 3.3, 1.7, -1.5, 0.4);
  s.wall(cx - w2 - 0.2, -1.7, cx + w2 + 0.2, -0.75, 0, 1.2);
  s.wall(cx - w2 - 0.5, -4.4, cx + w2 + 0.5, -3.9, 0, 4);
}

/** The Kiln House from outside: the tallest bottle kiln of the quarter, its door on the market. */
function tower(A, S) {
  const [tx, tz] = SPOT.tower;
  S(
    tx,
    0,
    tz,
    0,
    (s) => {
      const m = s.std,
        R = 17;
      // brick drum with round windows, hoops of iron, the bottle above
      for (let f = 0; f < 15; f++)
        ringWall(s, R, f * 3.1, f * 3.1 + 3.1, {
          style: 0,
          layer: M.BRICK,
          tint: '#a06a50',
          seed: 70 + f,
          seg: 44,
          v0: 0,
        });
      m.use(M.RUST, 0.8).tint('#5f5048');
      for (let y = 3.1; y < 47; y += 3.1)
        m.lathe(
          [
            [R - 0.02, y - 0.16],
            [R + 0.14, y - 0.12],
            [R + 0.14, y + 0.12],
            [R - 0.02, y + 0.16],
          ],
          { seg: 44 },
        );
      const p = [[R, 46.5]];
      for (let i = 1; i <= 18; i++) {
        const t = i / 18;
        p.push([R * (0.28 + 0.72 * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, t * 1.06))) ** 0.9), 46.5 + 38 * t]);
      }
      p.push([5.4, 85], [5.4, 86], [4.6, 86], [4.4, 82]);
      m.use(M.BRICK).tint('#a06a50').lathe(p, { seg: 44, crease: 0.9 });
      m.use(M.GLAZE, 0.8)
        .tint(GLAZE.oxblood)
        .lathe(
          [
            [R + 0.1, 46.3],
            [R + 0.9, 46.6],
            [R + 0.9, 47.3],
            [R - 0.3, 47.9],
          ],
          { seg: 44 },
        );
      s.lit
        .use(M.PLAIN)
        .tint(colorOf('sodium'), 15)
        .lathe(
          [
            [4.4, 83],
            [0.001, 83],
          ],
          { seg: 20 },
        );
      s.light({
        type: T_POINT,
        pos: [0, 87, 0],
        color: scale(LIGHT.sodium, 420),
        range: 40,
        halo: 1.4,
        zones: Z.CITY | Z.QUAY,
      });
      s.w.walls.push({ x: s.p[0], z: s.p[2], r: R + 0.2, y0: 0, y1: 90, zones: Z.QUAY });
    },
    { zones: Z.CITY | Z.QUAY },
  );
  // the porch
  S(tx - 17.2, 0, tz, -Math.PI / 2, (s) => {
    const m = s.std;
    m.use(M.CAST).tint('#a8a296').box(-3.6, 0, -1.6, 3.6, 5.2, 0.9, 'y');
    m.use(M.GLAZE, 0.85).tint(GLAZE.oxblood);
    for (const x of [-2.5, 2.5])
      m.at(translate(x, 0, 1.2), (g) => {
        const p = [[0.55, 0]];
        for (let k = 0; k < 6; k++) {
          const y = 0.25 + k * 0.72;
          p.push([0.36, y], [0.52, y + 0.14], [0.52, y + 0.28], [0.36, y + 0.42]);
        }
        p.push([0.6, 4.6], [0.6, 4.8], [0.3, 4.9]);
        g.lathe(p, { seg: 18, crease: 1.2 });
      });
    m.use(M.GLAZE, 0.9).tint(GLAZE.ochre).box(-3.8, 5.0, -1.6, 3.8, 5.6, 1.9);
    m.use(M.SCALE, 1).tint('#d8ccb0').quad([-1.7, 0, 0.91], [1.7, 0, 0.91], [1.7, 3.5, 0.91], [-1.7, 3.5, 0.91]);
    // doors of the lift: bronze leaves with a line of light between
    m.use(M.STEEL, 1.0)
      .tint('#a88a54')
      .box(-1.12, 0.05, 0.92, -0.01, 2.75, 1.0, 'z')
      .box(0.01, 0.05, 0.92, 1.12, 2.75, 1.0, 'z');
    m.use(M.STEEL, 1.2).tint('#6a5636');
    for (const x of [-0.9, -0.55, -0.2, 0.2, 0.55, 0.9]) m.box(x - 0.03, 0.2, 1.0, x + 0.03, 2.6, 1.03, 'z');
    s.lit.use(M.PLAIN).tint(colorOf('apricot'), 9).box(-1.3, 2.82, 0.93, 1.3, 2.9, 1.02, 'z');
    s.lit.use(M.PLAIN).tint(colorOf('sea'), 7).box(1.36, 1.15, 0.92, 1.46, 1.35, 0.97, 'z');
    neon(s, A['sg.kiln'], 0, 4.35, 1.95, 0.95, 'coral', { glow: 14 });
    float(s, 0, 3.55, 1.5, 0.26, 'apricot', 13, { k: 7, range: 11 });
    s.light({
      type: T_SPOT,
      pos: [0, 4.7, 1.7],
      dir: [0, -1, 0.25],
      inner: 0.4,
      outer: 1.0,
      color: scale(LIGHT.apricot, 130),
      range: 11,
      halo: 0.7,
      shadow: 1,
    });
    s.wall(-3.8, -2, 3.8, 1.0, 0, 6);
    s.wall(-3.1, 0.7, -1.95, 1.8);
    s.wall(1.95, 0.7, 3.1, 1.8);
  });
}
