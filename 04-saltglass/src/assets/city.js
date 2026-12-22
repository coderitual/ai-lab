// Saltglass along its road: what stands where. The barrage with its lock towers, the street of towers, the closed tide
// gate under its wall of screens, the quarter of kilns, the harbour basin and what floats on it, the far skyline.

import { Z } from './World.js';
import { M } from './materials.js';
import * as K from './kit.js';
import {
  GLAZE,
  LIGHT,
  scale,
  art,
  screen,
  neon,
  block,
  ringWall,
  drum,
  kiln,
  slab,
  stack,
  blade,
  arcade,
  skyway,
  pipes,
  cable,
  crane,
  colorOf,
  roofClutter,
  float,
  tree,
} from './kit.js';
import { F_WET, F_COAT, Mesh, GpuMesh } from '../engine/mesh.js';
import { T_POINT, T_SPOT, T_TUBE } from '../engine/lights.js';
import { TAU, translate, rotX, rotY, chain } from '../engine/math.js';
import { TWIN } from './lanes.js';
import { buildRoad } from './road.js';

export function buildCity(w, ring, rng, book) {
  const S = ring.marks,
    A = book.a;
  buildRoad(w, ring, rng.fork('road'), book);
  water(w);
  barrage(w, ring, rng.fork('barrage'), A);
  street(w, ring, rng.fork('street'), A);
  gatehouse(w, ring, rng.fork('gate'), A);
  quarter(w, ring, rng.fork('quarter'), A);
  basin(w, rng.fork('basin'));
  skyline(w, rng.fork('skyline'));
  // where the light is taken: over the road every so often
  for (let s = 0, i = 0; s < ring.length - 30; s += 62, i++) {
    const p = ring.point(s, ring.twin(s) ? -5 : 0, 6.5),
      a = ring.at(s),
      street = s > S.curve + 90 && s < S.split + 30,
      l = 46,
      d = street ? 34 : 60;
    w.probes.push({
      pos: p,
      mid: [p[0], p[1] + 14, p[2]],
      half: [Math.abs(a.fx) * l + Math.abs(a.rx) * d, 60, Math.abs(a.fz) * l + Math.abs(a.rz) * d],
      soft: 26,
      zones: Z.CITY,
      s,
      bend: false,
    });
  }
}

/** A site beside the road, z facing it. lat: distance of its front from the middle, + right. */
function beside(w, ring, s, lat, back, y, fn, o) {
  const a = ring.at(s),
    sg = Math.sign(lat),
    p = ring.point(s, lat + sg * back, 0);
  return w.site(p[0], y ?? a.y, p[2], Math.atan2(-sg * a.rx, -sg * a.rz), o || {}, fn);
}

function water(w) {
  const m = (x, z) => w.sink('water', x, z, { cast: false });
  // the sea and the basin in one sheet, finer near the road
  const G = 90,
    X0 = -1500,
    X1 = 1500,
    Z0 = -1500,
    Z1 = 1500;
  for (let x = X0; x < X1; x += G * 2)
    for (let z = Z0; z < Z1; z += G * 2) {
      const q = m(x + G, z + G);
      q.use(0, 0.5, 0)
        .tint([1, 0.1, 0])
        .quad([x, 0, z + G * 2], [x + G * 2, 0, z + G * 2], [x + G * 2, 0, z], [x, 0, z]);
    }
}

// ---------------------------------------------------------------- the barrage

function barrage(w, ring, r, A) {
  const S = ring.marks;
  // the sea wall: a stepped stone face outside, a walk, stoneware bollards
  const out = -TWIN - 7.9;
  for (let s = -60; s < S.curve + 40; s += 8) {
    const a = (l, u) => ring.point(s, l, u),
      b = (l, u) => ring.point(s + 8, l, u),
      mid = a(out, 0),
      m = w.sink('std', mid[0], mid[2]);
    const prof = [
      [out, 0.5],
      [out - 3.4, 0.5],
      [out - 3.4, -1.2],
      [out - 6, -4.6],
      [out - 11, -8.4],
      [out - 17, -13],
      [out - 26, -17.5],
    ];
    m.use(M.SETTS, 1, F_WET).tint('#c4beb0');
    for (let k = 0; k + 1 < prof.length; k++) {
      if (k > 0) m.use(k > 2 ? M.GRIME : M.CAST, 1, F_WET).tint(k > 3 ? '#6f7566' : '#a29c90');
      m.quad(b(...prof[k]), b(...prof[k + 1]), a(...prof[k + 1]), a(...prof[k]));
    }
    // the harbour side drops straight
    const e = ring.width(s).r + 0.5,
      h = w.sink('std', a(e, 0)[0], a(e, 0)[2]);
    h.use(M.CAST, 1, 0).tint('#a8a296').quad(a(e, 0.4), a(e, -18), b(e, -18), b(e, 0.4));
    h.use(M.KELP)
      .tint('#7f9068')
      .quad(a(e + 0.05, -13.6), a(e + 0.05, -18), b(e + 0.05, -18), b(e + 0.05, -13.6));
  }
  // rock armour at its foot, on the sea side
  for (let s = -50; s < S.curve + 30; s += 5) {
    const p = ring.point(s, out - 23 - r.next() * 7, 0),
      m = w.sink('std', p[0], p[2], { cast: false });
    m.use(M.GRIME, 1)
      .tint('#8a887c')
      .at(chain(translate(p[0], 0.2 + r.next() * 0.8, p[2]), rotY(r.next() * 6), rotX(r.next() * 6)), (q) =>
        q.bev(0, 0, 0, r.range(2, 4), r.range(1.6, 3), r.range(2, 4), 0.5),
      );
  }

  // lock towers: pairs of stoneware drums with a lit bridge between them over both carriageways
  const names = ['sg.tide', 'td.0', 'td.4', 'sg.tide'];
  [96, 262, 428, 590].forEach((s, i) => {
    const a = ring.at(s),
      p = ring.point(s, 0, 0);
    w.site(p[0], p[1], p[2], Math.atan2(-a.fx, -a.fz), (q) => {
      // x to the driver's right, z towards him
      const xl = -TWIN - 12.6,
        xr = 13.4,
        tint = [GLAZE.celadon, GLAZE.oxblood, GLAZE.cobalt, GLAZE.cream][i];
      for (const x of [xl, xr]) {
        q.std.at(translate(x, 0, 0), (g) => {
          g.use(M.CAST)
            .tint('#a09a8e')
            .lathe(
              [
                [5.4, -17],
                [5.4, -0.5],
                [4.6, 0.3],
              ],
              { seg: 26 },
            );
          g.use(M.GLAZE, 0.85).tint(tint);
          const pr = [[4.4, 0.3]];
          for (let k = 0; k < 9; k++) {
            const y = 0.8 + k * 2.1;
            pr.push([4.0, y], [4.9 - k * 0.09, y + 0.35], [4.95 - k * 0.09, y + 0.75], [4.0 - k * 0.08, y + 1.15]);
          }
          pr.push(
            [3.2, 19.8],
            [3.2, 21.4],
            [5.2, 22.0],
            [5.3, 22.6],
            [3.0, 23.4],
            [2.2, 25.6],
            [2.6, 26.2],
            [0.8, 27.4],
            [0.3, 33],
            [0.05, 33],
          );
          g.lathe(pr, { seg: 28, crease: 1.2 });
        });
        ringWall(q, 3.22, 19.9, 21.4, { style: 2, x, tint: '#666', seed: 7 + i, seg: 20 });
        q.lit.at(translate(x, 0, 0), (g) =>
          g
            .use(M.PLAIN)
            .tint(colorOf('sodium'), 11)
            .lathe(
              [
                [5.02, 21.86],
                [5.22, 21.98],
              ],
              { seg: 28 },
            ),
        );
        q.light({ type: T_POINT, pos: [x, 24, 0], color: scale(LIGHT.sodium, 170), range: 26, halo: 1.1, size: 0.4 });
        q.lit.at(translate(x, 0, 0), (g) =>
          g.use(M.PLAIN).tint(colorOf('coral'), 60).sphere([0, 33.2, 0], 0.3, 6, 4),
        );
        q.light({ type: T_POINT, pos: [x, 33.2, 0], color: scale(LIGHT.coral, 60), range: 30, halo: 1.5 });
        // uplight on the ribs
        q.light({
          type: T_SPOT,
          pos: [x + (x < 0 ? 7.5 : -7.5), 1.2, 3],
          dir: [x < 0 ? -0.5 : 0.5, 1, -0.2],
          inner: 0.3,
          outer: 0.9,
          color: scale(LIGHT.apricot, 340),
          range: 24,
          halo: 0.5,
        });
      }
      // the bridge: a latticed box, windows, the gate's own machinery
      const y = 13.6,
        y1 = 17.8;
      q.std
        .use(M.PANEL, 1)
        .tint('#5c5f5c')
        .box(xl, y, -2.4, xr, y + 0.6, 2.4)
        .box(xl, y1, -2.6, xr, y1 + 0.5, 2.6);
      block(q, xr - xl, 4.0, y + 0.6, y1, {
        style: 3,
        x: (xl + xr) / 2,
        tint: '#77756c',
        layer: M.PANEL,
        seed: 40 + i,
      });
      q.std.use(M.STEEL, 1.4).tint('#6e6248');
      for (let x = xl + 4; x < xr - 4; x += 4.2)
        q.std
          .cyl([x, y + 0.6, 2.5], [x + 2.1, y1, 2.5], 0.1, 0.1, 6, 0)
          .cyl([x + 2.1, y1, 2.5], [x + 4.2, y + 0.6, 2.5], 0.1, 0.1, 6, 0);
      for (const x of [-22.4, -17.2, -12, -3.5, 0.5, 4.5])
        (q.std
          .use(M.PLAIN)
          .tint('#2a2c30')
          .bev(x, y - 0.25, 1.2, 1.4, 0.5, 0.8, 0.08),
          q.lit
            .use(M.PLAIN)
            .tint(colorOf('ivory'), 18)
            .box(x - 0.55, y - 0.53, 0.9, x + 0.55, y - 0.5, 1.5, 'zZxX'),
          q.light({
            type: T_SPOT,
            pos: [x, y - 0.6, 1.2],
            dir: [0, -1, 0.12],
            inner: 0.4,
            outer: 1.0,
            color: scale(LIGHT.ivory, 150),
            range: 22,
            halo: 0.9,
            shadow: 0.3,
          }));
      if (i === 0 || i === 3) neon(q, A[names[i]], 0.5, y1 + 1.9, 2.2, 2.3, 'sea', { glow: 12 });
      else neon(q, A[names[i]], 0.5, y1 + 1.7, 2.2, 1.9, i === 1 ? 'coral' : 'apricot', { glow: 11 });
      q.std
        .use(M.STEEL)
        .tint('#555')
        .box(xl + 6, y1 + 0.5, 2.0, xr - 6, y1 + 0.62, 2.1);
    });
  });
  // a kiosk of the lock keepers, boats' masts below the harbour wall
  for (const s of [180, 345, 505]) {
    const p = ring.point(s, 13.5, 0),
      a = ring.at(s);
    w.site(p[0], p[1] - 0.2, p[2], Math.atan2(-a.rx, -a.rz), (q) => {
      q.std.use(M.CAST).tint('#9a958a').box(-9, -18, -5, 9, 0, 4.6, 'y');
      q.std
        .use(M.GLAZE)
        .tint(r.pick([GLAZE.cobalt, GLAZE.oxblood]))
        .lathe(
          [
            [2.5, 0],
            [2.5, 0.9],
          ],
          { seg: 18 },
        );
      ringWall(q, 2.4, 0.9, 3.2, { style: 2, tint: '#777', seed: s & 255, seg: 18 });
      q.std
        .use(M.GLAZE)
        .tint(GLAZE.cream)
        .lathe(
          [
            [2.4, 3.15],
            [3.0, 3.2],
            [2.9, 3.5],
            [1.2, 4.6],
            [0.2, 5.0],
            [0.05, 6.6],
          ],
          { seg: 18 },
        );
      q.light({ type: T_POINT, pos: [0, 2.4, 0], color: scale(LIGHT.apricot, 60), range: 14, halo: 0.8 });
    });
  }
}

// ---------------------------------------------------------------- the street of towers

function street(w, ring, r, A) {
  const S = ring.marks,
    from = S.curve + 150,
    to = S.split - 18;
  const pal = [
    GLAZE.celadon,
    GLAZE.oxblood,
    GLAZE.cobalt,
    GLAZE.cream,
    GLAZE.slate,
    GLAZE.ochre,
    GLAZE.tenmoku,
    GLAZE.plum,
    GLAZE.salt,
  ];
  let seed = 20;
  // both sides, front row: a foot of arches, then a tower of some kind
  for (const side of [1, -1]) {
    let s = from + (side > 0 ? 6 : 24);
    const kinds =
      side > 0
        ? ['stack', 'drum', 'slab', 'blade', 'kiln', 'slab', 'drum', 'stack', 'blade']
        : ['blade', 'slab', 'drum', 'stack', 'blade', 'drum', 'slab', 'kiln', 'blade'];
    let i = 0;
    while (s < to - 10) {
      const kind = kinds[i % kinds.length],
        rr = r.fork(`${side}/${i}`),
        tint = rr.pick(pal),
        wide = { stack: 30, drum: 34, slab: 36, blade: 32, kiln: 30 }[kind],
        front = side > 0 ? 12.4 : -TWIN - 12.6;
      seed += 7;
      // where the road bends round a house its corners would reach over the kerb: it stands back by as much
      const mid = s + wide / 2,
        deep = side > 0 ? 24 : 28,
        back = (Math.max(0, side * ring.at(mid).k) * (wide / 2 + 1) ** 2) / 2;
      beside(w, ring, mid, front, back, null, (q) => {
        const n = Math.floor(wide / 5);
        // pavement, a ledge along the road
        q.std
          .use(M.SETTS, 1, F_WET)
          .tint('#bcb6a8')
          .box(-wide / 2 - 1, -3, -deep, wide / 2 + 1, 0.12, 4.6, 'yxXz');
        q.std.at(translate(0, 0.12, -1.2), () => 0);
        q.w.site(...q.world([0, 0.12, -1.0]), q.yaw, {}, (g) => {
          arcade(g, rr, {
            n,
            h: 6.6,
            tint: rr.pick(['#8a5c48', '#6a5a58', '#94785a', '#5a6260']),
            trim: rr.pick([GLAZE.cobalt, GLAZE.oxblood, GLAZE.celadon, GLAZE.ochre]),
            seed: seed & 127,
          });
        });
        q.std
          .use(M.CAST)
          .tint('#8e897e')
          .box(-wide / 2, 7.1, -deep, wide / 2, 8.3, -0.6, 'y');
        q.w.site(...q.world([0, 8.3, -deep / 2 - 1]), q.yaw, {}, (g) => {
          const h = rr.range(62, 128) * (side > 0 ? 0.82 : 1);
          if (kind === 'drum')
            drum(g, {
              r: 12.5,
              h: h * 0.95,
              tint,
              tint2: rr.pick(pal),
              seed: seed & 200,
              band: rr.pick(['apricot', 'sea', 'coral']),
              seg: 26,
            });
          else if (kind === 'slab')
            slab(g, rr, {
              w: 32,
              d: 18,
              h: h * 0.85,
              tint: rr.pick(['#a8a294', '#8f9a94', '#a58d78', '#8a8f9a']),
              seed: seed & 200,
              balconies: 42,
              stair: rr.pick(['ivory', 'sea', 'apricot']),
            });
          else if (kind === 'stack') stack(g, rr, { w: 27, d: 17, h: h * 0.62 });
          else if (kind === 'blade')
            blade(g, rr, {
              w: 27,
              d: 17,
              h: h * 1.15,
              tint,
              tint2: rr.pick(pal),
              seed: seed & 200,
              band: rr.pick(['ivory', 'apricot', 'violet']),
            });
          else kiln(g, rr, { r: 12.5, h: 54, seed: seed & 200 });
        });
        dress(q, rr, wide, A, side, i);
      });
      s += wide + rr.range(1.5, 6);
      i++;
    }
  }
  // second and third rows, taller, seen between the first
  for (const [lat, n, h0, h1] of [
    [62, 9, 60, 110],
    [-78, 10, 110, 190],
    [-128, 9, 150, 260],
  ])
    for (let i = 0; i < n; i++) {
      const s = from - 20 + ((to - from + 60) * (i + 0.5)) / n + r.range(-10, 10),
        rr = r.fork(`b${lat}/${i}`);
      if (lat > 0 && s > to - 40) continue;
      beside(w, ring, s, lat, 0, ring.at(s).y - 4, (q) => {
        const k = rr.next(),
          h = rr.range(h0, h1),
          tint = rr.pick(pal);
        seed += 3;
        if (k < 0.45)
          drum(q, {
            r: rr.range(13, 18),
            h,
            tint,
            tint2: rr.pick(pal),
            seed: seed & 200,
            seg: 18,
            every: 2,
            band: 'apricot',
          });
        else if (k < 0.8) blade(q, rr, { w: 34, d: 26, h, tint, seed: seed & 200, band: 'ivory' });
        else block(q, 34, 26, -4, h, { style: 5, tint, seed: seed & 200, layer: M.CAST });
      });
    }

  // covered ways and the tram's viaduct across the street
  const over = (s, y, o) => {
    const a = ring.at(s),
      p = ring.point(s, 0, 0);
    w.site(p[0], p[1], p[2], Math.atan2(a.rx, a.rz), (q) => skyway(q, y, -TWIN - 14, 13.6, o));
  };
  over(from + 96, 17, { tint: GLAZE.celadon, light: 'apricot' });
  over(from + 262, 23, { tint: GLAZE.cobalt, light: 'ivory' });
  over(from + 330, 13.5, { tint: GLAZE.oxblood, light: 'apricot', r: 2.6 });
  tram(w, ring, from + 178, A);
  portal(w, ring, from + 44, r, A, 3);
  portal(w, ring, from + 226, r, A, 17);
  portal(w, ring, from + 388, r, A, 29);

  // cables with floats, slung from side to side
  for (let s = from + 14; s < to - 20; s += 17) {
    const y = 10.5 + r.range(0, 5),
      a = ring.point(s, 12, y),
      b = ring.point(s + r.range(-5, 5), -TWIN - 12, y + r.range(-1, 2)),
      m = w.sink('std', a[0], a[2], { cast: false, far: 220 });
    m.use(M.RUBBER).tint('#777');
    const p = cable(m, a, b, r.range(0.9, 2.2), 0.025, 14);
    if (r.chance(0.55))
      for (const k of [3, 5, 7, 9, 11]) {
        const q = p[k],
          c = r.pick(['apricot', 'apricot', 'sea', 'coral']);
        w.site(q[0], q[1] - 0.32, q[2], 0, (g) =>
          float(g, 0, 0, 0, 0.17, c, 10, { light: k % 4 === 3, seg: 9, rings: 6, k: 2.2, range: 9, halo: 0.7 }),
        );
      }
  }
}

/** A frame over both carriageways that carries screens, signals and cables: what the driver reads from far away. */
function portal(w, ring, s, r, A, seed) {
  const a = ring.at(s),
    p = ring.point(s, 0, 0);
  w.site(p[0], p[1], p[2], Math.atan2(-a.fx, -a.fz), (q) => {
    // z towards the driver, x to his right
    const xl = -TWIN - 9.2,
      xr = 9.4,
      y = 7.2,
      H = 5.4;
    for (const x of [xl, xr])
      q.std.at(translate(x, 0, 0), (g) => {
        const pr = [
          [1.5, -4],
          [1.5, 0.2],
        ];
        for (let k = 0; k < 6; k++) {
          const v = 0.4 + k * 2.1;
          pr.push([1.05, v], [1.5, v + 0.35], [1.5, v + 0.7], [1.05, v + 1.05]);
        }
        pr.push([0.95, 13], [1.9, 13.5], [1.9, 14.0], [0.1, 14.6]);
        g.use(M.GLAZE, 0.85)
          .tint(seed % 2 ? GLAZE.ochre : GLAZE.celadon)
          .lathe(pr, { seg: 16, crease: 1.2 });
      });
    q.std
      .use(M.PANEL)
      .tint('#4a4f52')
      .box(xl, y, -1.0, xr, y + 0.5, 1.0)
      .box(xl, y + H, -1.0, xr, y + H + 0.5, 1.0);
    q.std.use(M.STEEL, 1.4).tint('#5d5a52');
    for (let x = xl + 1.6; x < xr - 1.6; x += 2.7)
      q.std
        .cyl([x, y + 0.5, -0.8], [x + 1.35, y + H, -0.8], 0.09, 0.09, 6, 0)
        .cyl([x + 1.35, y + H, -0.8], [x + 2.7, y + 0.5, -0.8], 0.09, 0.09, 6, 0);
    screen(q, 3.6, y + 3.0, 0.7, 9.4, 4.7, { seed, glow: 7, halo: 0.3 });
    screen(q, -7.4, y + 3.0, 0.7, 9.4, 4.7, { seed: seed + 11, glow: 6, halo: 0.3 });
    screen(q, -18.6, y + 3.0, 0.7, 9.4, 4.7, { seed: seed + 23, glow: 7, halo: 0.3 });
    screen(q, xr + 0.2, y - 3.1, 1.75, 2.6, 5.2, { list: 1, seed: seed + 5, glow: 7 });
    screen(q, xl - 0.2, y - 3.1, 1.75, 2.6, 5.2, { list: 1, seed: seed + 9, glow: 7 });
    for (const x of [-3.5, 0, 3.5]) {
      q.std
        .use(M.PLAIN)
        .tint('#1b1d20')
        .bev(x, y - 0.35, 0.5, 1.5, 0.6, 0.35, 0.06);
      art(q.lit, A['sg.arrow'], x, y - 0.35, 0.69, 0.44, { tint: colorOf(x < -1 ? 'coral' : 'sea'), glow: 13 });
    }
    q.lit
      .use(M.PLAIN)
      .tint(colorOf('sodium'), 9)
      .box(xl + 1, y + H + 0.55, 0.9, xr - 1, y + H + 0.65, 1.0);
    neon(
      q,
      A[r.pick(['td.0', 'td.2', 'td.4', 'td.5'])],
      -4,
      y + H + 1.7,
      0.6,
      1.7,
      r.pick(['coral', 'sea', 'apricot']),
      { glow: 11 },
    );
  });
}

/** Signs, screens, pipes and awnings on the front of a building on the street. */
function dress(q, r, wide, A, side, i) {
  const big = [
      'td.1',
      'td.2',
      'td.3',
      'td.5',
      'sg.oysters',
      'sg.hedda',
      'sg.pawn',
      'sg.nets',
      'sg.parts',
      'sg.optik',
    ],
    cols = ['coral', 'sea', 'apricot', 'violet', 'ice', 'rose', 'lime'];
  // a video screen on most, high enough for the drivers
  if (i % 2 === 0) {
    const tall = r.chance(0.4),
      W = tall ? 6.4 : 13,
      H = tall ? 12.8 : 6.5,
      x = r.range(-wide / 2 + W / 2 + 1, wide / 2 - W / 2 - 1);
    screen(q, x, 9.6 + H / 2, 0.6, W, H, { seed: 10 + i * 3 + (side > 0 ? 0 : 40), glow: r.range(5, 8) });
    q.std.use(M.STEEL).tint('#444');
    for (const k of [-1, 1]) q.std.cyl([x + (k * W) / 3, 8.4, -0.6], [x + (k * W) / 3, 9.6, 0.3], 0.12, 0.12, 6);
  } else {
    const n = r.pick(big);
    neon(q, A[n], r.range(-wide / 4, wide / 4), 9.6, -0.2, r.range(1.6, 2.6), r.pick(cols), { glow: 12 });
  }
  // upright signs reaching out over the pavement, read from the road
  for (let k = 0; k < 2; k++) {
    const x = r.range(-wide / 2 + 2, wide / 2 - 2),
      a = A[r.pick(['tv.0', 'tv.1', 'tv.2', 'tv.3'])],
      h = r.range(4.5, 8),
      c = r.pick(cols),
      w = h * a.aspect,
      y0 = 8.6;
    q.std
      .use(M.PANEL)
      .tint('#1f2227')
      .box(x - 0.16, y0 - 0.2, 0.1, x + 0.16, y0 + h + 0.2, 0.3 + w + 0.3);
    for (const sg of [-1, 1])
      q.lit.at(chain(translate(x + sg * 0.18, y0 + h / 2, 0.25 + w / 2), rotY((sg * Math.PI) / 2)), (g) =>
        art(g, a, 0, 0, 0, h, { tint: colorOf(c), glow: 11 }),
      );
    q.light({
      type: T_TUBE,
      pos: [x, y0 + h / 2, 1.3 + w],
      axis: [0, h * 0.4, 0],
      color: scale(LIGHT[c], 34 + h * 6),
      range: 15,
      halo: 0.7,
    });
  }
  if (i % 3 !== 1) {
    // on the corner, turned half towards the traffic
    const x = side > 0 ? wide / 2 - 1.5 : -wide / 2 + 1.5,
      W = 5.2,
      H = 10.4;
    q.w.site(...q.world([x, 9.4, 1.4]), q.yaw + (side > 0 ? 0.95 : -0.95), {}, (g) => {
      g.std
        .use(M.STEEL)
        .tint('#3f4246')
        .cyl([0, -1, -0.9], [0, H + 1, -0.9], 0.22, 0.22, 8);
      screen(g, 0, H / 2, -0.2, W, H, { list: 1, seed: 90 + i * 7 + (side > 0 ? 0 : 50), glow: r.range(6, 8.5) });
    });
  }
  // small signs under the arches, blades of light, awnings, bins, pipes
  const small = ['sg.parts', 'sg.broth', 'sg.oysters', 'sg.optik', 'sg.allnight', 'td.0', 'td.4', 'td.5'];
  for (let k = 0; k < 3; k++)
    neon(
      q,
      A[r.pick(small)],
      -wide / 2 + ((k + 0.5) * wide) / 3 + r.range(-1, 1),
      5.1 + r.range(-0.2, 0.5),
      -0.92,
      r.range(0.55, 0.85),
      r.pick(cols),
      { glow: 13, back: false, k: 0.5 },
    );
  pipes(q, r, -wide / 2 + 0.5, wide / 2 - 0.5, 6.4, -0.95, r.int(2, 4));
  for (let k = 0; k < 4; k++) {
    const x = r.range(-wide / 2 + 1, wide / 2 - 1);
    if (r.chance(0.5))
      q.fine
        .use(M.PANEL)
        .tint(r.pick(['#5a6a62', '#8a5a3a', '#77756c']))
        .bev(x, 0.65, 0.4, 1.1, 1.05, 0.8, 0.06);
    else {
      q.fine.use(M.CARD).tint('#ffffff').bev(x, 0.38, 0.6, 0.7, 0.5, 0.6, 0.01);
      q.fine.bev(x + 0.3, 0.8, 0.6, 0.5, 0.36, 0.5, 0.01);
    }
  }
  // posters on the piers
  for (let k = 0; k < 5; k++) {
    const n = r.pick(['po.gate', 'po.race', 'po.band', 'po.lost', 'po.tide', 'po.script']),
      bay = r.int(0, Math.floor(wide / 5));
    art(
      q.fine,
      A[n],
      -Math.floor(wide / 5) * 2.5 + bay * 5 + r.range(-0.1, 0.1),
      1.75 + r.range(-0.2, 0.3),
      -0.985,
      r.range(0.8, 1.1),
      { rough: 1.3 },
    );
  }
}

/** The tram's viaduct: brick arches turned into steel over the road, lit from below; a tram stands on it. */
function tram(w, ring, s, A) {
  const a = ring.at(s),
    p = ring.point(s, -8.6, 0);
  w.site(p[0], p[1], p[2], Math.atan2(-a.fx, -a.fz), (q) => {
    const y = 9.6,
      W = 64;
    q.std
      .use(M.PANEL)
      .tint('#4d5a56')
      .box(-W, y, -2.6, W, y + 1.3, 2.6);
    q.std
      .use(M.GLAZE)
      .tint(GLAZE.ochre)
      .box(-W, y + 1.3, 2.3, W, y + 1.75, 2.7)
      .box(-W, y + 1.3, -2.7, W, y + 1.75, -2.3);
    q.std.use(M.RUST).tint('#7a6a5e');
    for (let x = -W; x < W; x += 2.2) q.std.box(x, y + 0.05, 2.6, x + 0.12, y + 1.25, 2.78, 'z');
    for (const x of [-22.6, 22.6])
      q.std
        .use(M.BRICK)
        .tint('#7d5a48')
        .box(x - 1.6, -14, -2.4, x + 1.6, y, 2.4, 'Yy');
    q.std.use(M.STEEL, 1.5).tint('#6a6a66');
    for (const z of [-1.0, 0.45]) q.std.box(-W, y + 1.32, z, W, y + 1.46, z + 0.08);
    for (let x = -18; x <= 18; x += 9) {
      q.std
        .use(M.STEEL)
        .tint('#5a5a56')
        .box(x - 0.6, y - 0.18, 1.6, x + 0.6, y, 2.1);
      q.lit
        .use(M.PLAIN)
        .tint(colorOf('ice'), 14)
        .box(x - 0.5, y - 0.2, 1.65, x + 0.5, y - 0.18, 2.05, 'zZxX');
      q.light({
        type: T_SPOT,
        pos: [x, y - 0.25, 1.9],
        dir: [0, -1, 0.35],
        inner: 0.4,
        outer: 1.05,
        color: scale(LIGHT.ice, 90),
        range: 16,
        halo: 0.6,
      });
    }
    // the tram
    const tx = 6,
      T = 26;
    q.std
      .use(M.PLAIN, 0.6, F_COAT)
      .tint('#b84a2a')
      .bev(tx, y + 2.55, 0, T, 1.5, 2.3, 0.3);
    q.std
      .use(M.PLAIN, 0.5, F_COAT)
      .tint('#e8dcc0')
      .bev(tx, y + 4.35, 0, T - 0.2, 0.7, 2.2, 0.28);
    q.lit
      .use(M.PLAIN, 0.3)
      .tint(colorOf('ivory'), 4.5)
      .box(tx - T / 2 + 0.5, y + 3.2, -1.08, tx + T / 2 - 0.5, y + 4.05, 1.08, 'yY');
    q.std.use(M.PLAIN).tint('#2a2420');
    for (let x = tx - T / 2 + 0.5; x < tx + T / 2; x += 1.7)
      q.std.box(x, y + 3.15, -1.12, x + 0.16, y + 4.1, 1.12, 'yY');
    q.light({
      type: T_TUBE,
      pos: [tx, y + 3.6, 1.9],
      axis: [T * 0.45, 0, 0],
      color: scale(LIGHT.ivory, 70),
      range: 15,
      halo: 0.3,
    });
    neon(q, A['sg.arrow'], -16, y + 0.65, 2.78, 0.9, 'coral', { glow: 12 });
    neon(q, A['td.2'], 20, y + 0.65, 2.78, 0.95, 'sea', { glow: 11 });
  });
}

// ---------------------------------------------------------------- the closed gate and its wall of screens

/** The frame of the gatehouse: the street as it goes straight on from the split. x to the driver's right, z towards him. */
export function gateFrame(ring) {
  const E = ring.marks.split - 60,
    a = ring.at(E, {});
  return { p: ring.point(E, 0, 0), yaw: Math.atan2(-a.fx, -a.fz) };
}
/** The bay our own road goes through, and how high the leaf of Tide Gate 4 hangs in it: open, and come down. */
export const BAY = { x0: 17.2, x1: 37.6, z: -118, open: 7.1, shut: 1.7 };
/** That leaf: riveted plate, its lower edge striped and set with lamps. Its origin is the middle of that edge. */
export function gateLeaf(ctx, book) {
  const m = new Mesh(2048, 4096),
    W = BAY.x1 - BAY.x0 - 0.3,
    H = 8.6;
  m.use(M.PANEL, 1, F_WET)
    .tint('#54706a')
    .box(-W / 2, 0, -0.5, W / 2, H, 0);
  m.use(M.RUST, 0.9).tint('#7d8a82');
  for (let y = 1.1; y < H; y += 1.7) m.box(-W / 2, y, 0, W / 2, y + 0.3, 0.34, 'z');
  for (let x = -W / 2 + 1.2; x < W / 2; x += 2.5) m.box(x, 0.95, 0, x + 0.3, H, 0.26, 'z');
  m.use(M.PANEL)
    .tint('#3a3f40')
    .box(-W / 2, -0.05, 0, W / 2, 0.9, 0.36, 'z');
  for (let i = 0; i < 6; i++)
    art(m, book.a.haz, -W / 2 + ((i + 0.5) * W) / 6, 0.43, 0.372, 0.78, { sx: W / 6 / (0.78 * book.a.haz.aspect) });
  for (const x of [-8.6, -4.3, 0, 4.3, 8.6])
    m.use(M.PLAIN, 0.4, F_COAT).tint(colorOf('coral'), 26).sphere([x, 0.43, 0.42], 0.13, 10, 7);
  return new GpuMesh(ctx, m);
}

function gatehouse(w, ring, r, A) {
  const S = ring.marks,
    E = S.split - 60,
    { p, yaw } = gateFrame(ring);
  // our own road bends away from this frame to the right
  w.site(p[0], p[1], p[2], yaw, (q) => {
    const D = BAY.z,
      LOW = -0.98,
      c0 = Math.cos(q.yaw),
      n0 = Math.sin(q.yaw),
      loc = (P) => {
        const dx = P[0] - p[0],
          dz = P[2] - p[2];
        return [c0 * dx - n0 * dz, P[1] - p[1], n0 * dx + c0 * dz];
      };
    /** Our left kerb, `d` metres on. */
    const kerb = (d) => {
      let e = E + d,
        R;
      for (let i = 0; i < 6; i++) {
        R = loc(ring.point(e, ring.width(e).l, 0));
        e += d + R[2];
      }
      return [...R, e];
    };
    // ---- the apron before the shut gate: hatched as far as the barriers, with an ochre line on its left
    const m = q.get('road'),
      L0 = -10.9,
      L1 = -6.3,
      O = [0, 0, 0],
      B1 = [0, 1, 0],
      H = [1, 0, 0],
      rows = [];
    for (let d = 17; d <= 119; d += 3) {
      const k = kerb(d),
        g = loc(ring.other(E + d, L0))[1],
        x1 = d < 107 ? k[0] : Math.min(k[0], 17.4);
      rows.push({
        d,
        x1,
        s: k[3],
        kx: k[0] - ring.width(k[3]).l + 99.5556,
        y: (x) => g + ((k[1] - g) * (x - L0)) / (k[0] - L0),
      });
    }
    const strip = (u, v, xa, xb, tint) => {
      // from xa (left) to xb (right), each for the near and the far row
      const P = (rw, x) => [x, rw.y(x), -rw.d];
      m.use(M.ASPHALT, 1, 0)
        .tint(tint)
        .quad(P(u, xa[0]), P(u, xb[0]), P(v, xb[1]), P(v, xa[1]), {
          uv: [
            [xa[0] - u.kx, u.s],
            [xb[0] - u.kx, u.s],
            [xb[1] - v.kx, v.s],
            [xa[1] - v.kx, v.s],
          ],
        });
    };
    for (let i = 0; i + 1 < rows.length; i++) {
      const u = rows[i],
        v = rows[i + 1],
        shut = u.x1 - L1 > 0.75 && u.d < 94,
        b0 = shut ? L1 + 0.7 : L1;
      strip(u, v, [L0, L0], [L1, L1], O);
      if (shut) strip(u, v, [L1, L1], [b0, b0], B1);
      strip(u, v, [b0, Math.min(b0, v.x1)], [u.x1, v.x1], shut ? H : O);
    }
    // what carries it, and the wall on the harbour side
    q.std
      .use(M.CAST)
      .tint('#8f8a80')
      .box(-TWIN - 8.2, -20, D, -6.4, -1.15, 20, 'Yz')
      .box(-6.4, -20, D, 2.6, -1.15, -76, 'Yz')
      .box(2.6, -20, D, 8.4, -1.15, -93, 'Yz');
    // the end of the wall between the carriageways: a drum with a lamp on a mast and a plate that sends one to the right
    q.std.at(translate(-8.6, 0, -21.4), (g) => {
      g.use(M.GLAZE, 0.85, F_WET)
        .tint(GLAZE.ochre)
        .lathe(
          [
            [1.5, -0.8],
            [1.5, 0.15],
            [1.25, 0.3],
            [1.45, 0.55],
            [1.25, 0.8],
            [1.4, 1.05],
            [0.3, 1.25],
          ],
          { seg: 20 },
        );
      g.use(M.STEEL).tint('#6a6a68').cyl([0, 1.2, 0], [0, 6.4, 0], 0.13, 0.1, 10);
    });
    art(q.lit, A['sg.arrow'], -8.6, 2.5, -21.1, 0.7, { tint: colorOf('sea'), glow: 12 });
    q.lit.at(translate(-8.6, 6.6, -21.4), (g) =>
      g.use(M.PLAIN).tint(colorOf('sodium'), 30).sphere([0, 0, 0], 0.26, 12, 8),
    );
    q.light({
      type: T_POINT,
      pos: [-8.6, 6.6, -21.0],
      color: scale(LIGHT.sodium, 260),
      range: 26,
      halo: 1.0,
      size: 0.26,
    });
    // drums filled with sand where our kerb begins again
    for (let k = 0; k < 6; k++) {
      const e = S.split + 38.4 - Math.floor(k / 2) * 1.15,
        R = loc(ring.point(e, ring.width(e).l - 0.15 - (k % 2) * 1.0, 0)),
        [x, y, z] = R;
      q.std
        .use(M.PLAIN, 0.9, F_COAT)
        .tint('#d8902a')
        .cyl([x, y - 0.1, z], [x, y + 1.05, z], 0.46, 0.42, 14, 2);
      q.std
        .use(M.PLAIN, 0.8)
        .tint('#1c1d20')
        .cyl([x, y + 0.45, z], [x, y + 0.66, z], 0.452, 0.446, 14, 0);
    }
    // barriers with running lamps across the shut way
    for (let k = 0; k < 9; k++) {
      const x = -9.4 + k * 2.12,
        z = -96.5;
      q.std
        .use(M.PLAIN, 1)
        .tint(k & 1 ? '#c8432a' : '#e6dcc4')
        .bev(x, LOW + 0.5, z, 1.95, 0.95, 0.55, 0.12);
      q.lit
        .use(M.PLAIN)
        .tint(colorOf('coral'), 40)
        .sphere([x, LOW + 1.12, z], 0.11, 8, 6);
      q.light({ type: T_POINT, pos: [x, LOW + 1.2, z], color: scale(LIGHT.coral, 7), range: 6, halo: 1.2, blink: k });
    }

    // ---- the gatehouse: from the left the tunnel of the other carriageway, the shut gate, and the bay our road goes through
    const z = D,
      W0 = -46.5,
      W1 = 47,
      HT = 34,
      T0 = -26.2,
      T1 = -9.6,
      G0 = -5.8,
      G1 = 8.7,
      R0 = BAY.x0,
      R1 = BAY.x1,
      back = z - 24,
      thin = z - 8;
    q.std
      .use(M.CAST)
      .tint('#8c877d')
      .box(W0, 15.5, back, 14, HT, z, 'y')
      .box(14, 15.5, thin, W1, HT, z, 'yY')
      .box(W0, -4, back, T0, 15.5, z, 'yY')
      .box(T1, -4, back, G0, 15.5, z, 'yY')
      .box(G1, -4, back, 14, 15.5, z, 'yY')
      .box(14, -6, thin, R0, 15.5, z, 'yY')
      .box(R0, 8.0, thin, R1, 15.5, z, 'yxX')
      .box(R1, -20, thin, W1, 15.5, z, 'yY')
      .box(14, 15.5, back, 14.4, HT, thin, 'xyYzZ');
    q.lit
      .use(M.PLAIN)
      .tint(colorOf('sodium'), 9)
      .box(R0 + 1, 7.88, z - 7.4, R1 - 1, 7.96, z - 7.0, 'zZxX')
      .box(R0 + 1, 7.88, z - 1.2, R1 - 1, 7.96, z - 0.8, 'zZxX');
    for (const x of [22, 32])
      q.light({
        type: T_TUBE,
        pos: [x, 7.5, z - 4],
        axis: [4, 0, 0],
        color: scale(LIGHT.sodium, 210),
        range: 20,
        halo: 0.5,
      });
    for (const [x, y0] of [
      [-27.8, -1],
      [-7.7, -1],
      [14.5, -3],
      [40.4, -4],
    ])
      q.std.at(translate(x, 0, z + 1.6), (g) => {
        const pr = [
          [2.4, y0],
          [2.4, 0],
        ];
        for (let k = 0; k < 7; k++) {
          const y = 0.3 + k * 2.1;
          pr.push([1.8, y], [2.5, y + 0.4], [2.5, y + 0.8], [1.8, y + 1.2]);
        }
        pr.push([1.6, 15.6], [2.9, 16.2], [2.9, 16.8], [0.1, 17.4]);
        g.use(M.GLAZE, 0.85).tint(GLAZE.oxblood).lathe(pr, { seg: 20, crease: 1.2 });
      });
    // the leaves of the gate, shut, with their ribs; water is held behind them
    for (const x0 of [G0, (G0 + G1) / 2]) {
      const x1 = x0 + (G1 - G0) / 2;
      q.std
        .use(M.PANEL, 1)
        .tint('#54706a')
        .box(x0, -1, z - 1.6, x1, 15.2, z - 0.8, 'yYz');
      for (let y = 0.4; y < 15; y += 1.9)
        q.std
          .use(M.RUST, 0.9)
          .tint('#7d8a82')
          .box(x0, y, z - 0.8, x1, y + 0.32, z - 0.2, 'z');
      for (let k = 0; k < 4; k++) q.std.box(x0 + 0.2 + k * 2.2, -1, z - 0.8, x0 + 0.5 + k * 2.2, 15.2, z - 0.05, 'z');
    }
    const gx = (G0 + G1) / 2;
    art(q.fine, A['haz'], gx, 0.9, z - 0.04, 1.4, { sx: 2.3 });
    // the tunnel, lit
    q.std
      .use(M.SCALE, 1)
      .tint('#c9c4b2')
      .quad([T0, LOW, z], [T0, LOW, z - 60], [T0, 9, z - 60], [T0, 9, z])
      .quad([T1, LOW, z - 60], [T1, LOW, z], [T1, 9, z], [T1, 9, z - 60]);
    q.std
      .use(M.PANEL)
      .tint('#77736a')
      .quad([T0, 9, z], [T0, 9, z - 60], [T1, 9, z - 60], [T1, 9, z])
      .quad([T0, 9, z + 0.02], [T1, 9, z + 0.02], [T1, 15.5, z + 0.02], [T0, 15.5, z + 0.02]);
    q.std
      .use(M.PLAIN)
      .tint('#101214')
      .quad([T0, LOW, z - 60], [T1, LOW, z - 60], [T1, 9, z - 60], [T0, 9, z - 60]);
    for (let k = 0; k < 7; k++) {
      const zz = z - 3 - k * 8;
      for (const x of [T0 + 2.4, T1 - 2.4])
        q.lit
          .use(M.PLAIN)
          .tint(colorOf('sodium'), 16)
          .box(x - 0.25, 8.6, zz - 2, x + 0.25, 8.8, zz + 2);
      q.light({
        type: T_TUBE,
        pos: [(T0 + T1) / 2, 8.2, zz],
        axis: [0, 0, 2],
        color: scale(LIGHT.sodium, 150),
        range: 16,
        halo: 0.6,
      });
    }
    q.std
      .use(M.CAST)
      .tint('#8c877d')
      .box(T0 - 0.6, LOW - 3, z - 61, T1 + 0.6, 10, z - 24, 'yZ'); // the rock over it
    // the wall of screens
    const put = [
      [-37, 24.8, 15.6, 7.8, 81],
      [-18.4, 24.8, 15.6, 7.8, 110],
      [0.2, 24.8, 15.6, 7.8, 128],
      [18.8, 24.8, 15.6, 7.8, 115],
      [37.4, 24.8, 15.6, 7.8, 91],
      [-41.2, 9.2, 6.2, 12.4, 80],
      [-33.6, 9.2, 6.2, 12.4, 85],
      [11.2, 8.8, 4.7, 9.4, 90],
      [43.6, 9.0, 5.8, 11.6, 95],
      [-4, 39.4, 28, 14, 125],
    ]; // x, y, size, which picture comes when
    for (const [x, y, sw, sh, seed] of put)
      screen(q, x, y, z + 0.9, sw, sh, { seed, glow: sw > 20 ? 6.5 : 4.4, halo: 0.25 });
    q.std
      .use(M.PANEL)
      .tint('#3c4046')
      .box(-20, HT, z - 6, 12, HT + 13, z - 0.3, 'yz');
    q.std
      .use(M.GLAZE)
      .tint(GLAZE.cream)
      .box(W0 - 1, HT, back - 1, 14, HT + 1.2, z + 0.9)
      .box(14, HT, thin - 1, W1 + 1, HT + 1.2, z + 0.9);
    neon(q, A['td.3'], gx, 17.5, z + 0.5, 1.9, 'coral', { glow: 11 });
    neon(q, A['sg.tide'], (R0 + R1) / 2, 12.5, z + 0.5, 2.3, 'sea', { glow: 13 });
    for (const x of [gx - 5.6, gx, gx + 5.6]) {
      q.std
        .use(M.STEEL)
        .tint('#444')
        .bev(x, 16.1, z + 0.7, 0.9, 0.5, 1.2, 0.06);
      q.lit
        .use(M.PLAIN)
        .tint(colorOf('coral'), 26)
        .box(x - 0.36, 15.83, z + 0.3, x + 0.36, 15.85, z + 1.2, 'zZxX');
      q.light({
        type: T_SPOT,
        pos: [x, 15.7, z + 1.4],
        dir: [0, -1, 0.25],
        inner: 0.35,
        outer: 0.95,
        color: scale(LIGHT.coral, 240),
        range: 24,
        halo: 1.0,
      });
    }
    for (const x of [-6.6, 6.6]) neon(q, A['sg.arrow'], (R0 + R1) / 2 + x, 9.5, z + 0.3, 0.9, 'sea', { glow: 12 });
    roofClutter(q, r, 50, 16, HT + 1.2, 6);

    // ---- a long house closes the street on the left: arches below, flats and screens above
    q.w.site(...q.world([-TWIN - 25.5, LOW + 0.1, -78]), q.yaw + Math.PI / 2, {}, (g) => {
      // x straight on, z towards the road
      const x0 = -26,
        x1 = 40;
      g.std
        .use(M.SETTS, 1, F_WET)
        .tint('#b2ac9e')
        .box(x0 - 2, -18, -24, x1, 0.05, 16.6, 'yxXz');
      g.w.site(...g.world([(x0 + x1) / 2, 0, 0]), g.yaw, {}, (k) =>
        arcade(k, r, { n: 13, h: 6.2, tint: '#7d5a48', trim: GLAZE.celadon, seed: 140 }),
      );
      g.std
        .use(M.CAST)
        .tint('#8a857a')
        .box(x0 + 0.5, 6.6, -18, x1 - 0.5, 7.8, 0.8, 'y');
      g.w.site(...g.world([-6.5, 7.8, -8]), g.yaw, {}, (k) =>
        slab(k, r, { w: 38.4, d: 15, h: 42, tint: '#8f9a94', seed: 141, balconies: 36, stair: 'sea' }),
      );
      g.std.use(M.PANEL).tint('#33373c').box(14.5, 7.8, -16, 39, 27, 0.2, 'yz');
      screen(g, 26.8, 17.6, 0.9, 22, 11, { seed: 97, glow: 6.5, halo: 0.25 });
      screen(g, -16, 15.4, 0.9, 5.8, 11.6, { seed: 113, glow: 6.5, halo: 0.25 });
      neon(g, A['sg.allnight'], 0, 9.0, 0.9, 1.7, 'sea', { glow: 12 });
    });
    // on the right, past the last house, a terrace over the harbour with trees in tubs: it carries the outer end of the gatehouse
    for (let e = S.split - 6; e < S.split + 66; e += 3) {
      const o = (x) => {
          const w0 = ring.width(x).r + 0.42;
          return [loc(ring.point(x, w0, 0)), loc(ring.point(x, w0 + 13.5, 0))];
        },
        [u0, u1] = o(e),
        [v0, v1] = o(e + 3),
        y0 = u0[1] + 0.16,
        y1 = v0[1] + 0.16;
      q.std
        .use(M.SETTS, 1, F_WET)
        .tint('#bcb6a8')
        .quad([u0[0], y0, u0[2]], [u1[0], y0, u1[2]], [v1[0], y1, v1[2]], [v0[0], y1, v0[2]]);
      q.std
        .use(M.CAST)
        .tint('#8f8a80')
        .quad([u1[0], y0 - 21, u1[2]], [v1[0], y1 - 21, v1[2]], [v1[0], y1 + 0.9, v1[2]], [u1[0], y0 + 0.9, u1[2]])
        .quad([u1[0], y0 + 0.9, u1[2]], [v1[0], y1 + 0.9, v1[2]], [v1[0], y1, v1[2]], [u1[0], y0, u1[2]]);
    }
    for (let k = 0; k < 5; k++) {
      const e = S.split + 8 + k * 11,
        R = loc(ring.point(e, ring.width(e).r + 3.4, 0));
      tree(q, r, R[0], R[1] + 0.16, R[2], r.range(4.6, 6.2));
    }
    // and behind the trees a block of flats that stands in the harbour on its own foot, with two screens to the road
    beside(q.w, ring, S.split + 34, 24, 0, p[1] - 0.6, (g) => {
      const W = 46;
      g.std
        .use(M.CAST)
        .tint('#8a857a')
        .box(-W / 2, -22, -20, W / 2, 1.2, 0, 'y');
      g.w.site(...g.world([0, 1.2, -9.5]), g.yaw, {}, (k) =>
        slab(k, r, { w: 44.8, d: 18, h: 54, tint: '#6f7a78', seed: 171, balconies: 48, stair: 'apricot' }),
      );
      g.std.use(M.PANEL).tint('#2f3438').box(-20, 3, -2, 6, 21, 1.3, 'z');
      screen(g, -10.5, 14.6, 1.9, 15.6, 7.8, { seed: 131, glow: 6, halo: 0.25 });
      screen(g, 2.2, 12.4, 1.9, 5.6, 11.2, { seed: 149, glow: 6, halo: 0.25 });
      neon(g, A['sg.pawn'], -11, 6.8, 1.9, 1.9, 'rose', { glow: 12 });
    });
    // behind the gatehouse two tall ones close the view, clear of the road that goes round them
    q.w.site(...q.world([-20, -3, z - 82]), q.yaw, {}, (g) =>
      blade(g, r, { w: 40, d: 26, h: 205, tint: GLAZE.salt, tint2: GLAZE.oxblood, seed: 66, band: 'ivory' }),
    );
    q.w.site(...q.world([-58, -3, z - 50]), q.yaw, {}, (g) =>
      drum(g, { r: 15, h: 118, tint: GLAZE.celadon, tint2: GLAZE.ochre, seed: 33, seg: 24, band: 'sea' }),
    );
  });
}

// ---------------------------------------------------------------- kilns, warehouses, the outside of the way down

function quarter(w, ring, r, A) {
  const S = ring.marks,
    cols = ['coral', 'sea', 'apricot', 'violet', 'ice', 'rose'];
  // outside of the bend and along the quay: left of the road
  const list = [
    [S.split + 96, -26, 'kiln', 46],
    [S.split + 142, -30, 'slab', 58],
    [S.ramp + 16, -24, 'kiln', 38],
    [S.ramp + 62, -30, 'stack', 46],
    [S.ramp + 104, -27, 'kiln', 52],
    [S.ramp + 150, -30, 'slab', 70],
    [S.ramp + 200, -27, 'stack', 38],
    [S.ramp + 240, -28, 'kiln', 44],
    [S.quay + 24, -30, 'slab', 62],
    [S.quay + 66, -27, 'kiln', 40],
    [S.quay + 106, -29, 'stack', 44],
    [S.stairs - 2, -30, 'slab', 66],
    [S.stairs + 42, -27, 'kiln', 48],
    [S.stairs + 84, -29, 'stack', 36],
    [S.stairs + 126, -30, 'slab', 54],
    [S.stairs + 170, -27, 'kiln', 42],
    [S.stairs + 212, -30, 'slab', 48],
    [S.rise + 40, -28, 'kiln', 40],
    [S.rise + 92, -30, 'stack', 34],
    [S.rise + 140, -28, 'kiln', 46],
    [S.rise + 196, -30, 'slab', 44],
  ];
  list.forEach(([s, lat, kind, h], i) => {
    const rr = r.fork(`q${i}`),
      e = ring.at(s),
      g = Math.max(2.4, Math.min(e.y, 40) * 0 + 2.4),
      low = e.y > 5.5;
    beside(w, ring, s, lat, 0, low ? g : e.y, (q) => {
      q.std
        .use(M.SETTS, 1, F_WET)
        .tint('#b2ac9e')
        .box(-24, -5, -34, 24, 0.1, low ? 18 : Math.abs(lat) - 4.2, 'yxXz');
      const wide = kind === 'kiln' ? 25 : 30;
      if (kind === 'kiln')
        q.w.site(...q.world([0, 0.1, -14]), q.yaw, {}, (k) =>
          kiln(k, rr, {
            r: 12.4,
            h,
            seed: (i * 13) & 255,
            tint: rr.pick(['#9a6a52', '#8a5a4a', '#a88464', '#7a6258']),
          }),
        );
      else {
        q.w.site(...q.world([0, 0.1, -1.6]), q.yaw, {}, (k) =>
          arcade(k, rr, {
            n: 6,
            h: 6,
            tint: rr.pick(['#8a5c48', '#6a5a58', '#94785a']),
            trim: rr.pick([GLAZE.cobalt, GLAZE.oxblood, GLAZE.celadon]),
            seed: i + 50,
          }),
        );
        q.std.use(M.CAST).tint('#8a857a').box(-15, 6.4, -21, 15, 7.4, -1.2, 'y');
        q.w.site(...q.world([0, 7.4, -11]), q.yaw, {}, (k) =>
          kind === 'slab'
            ? slab(k, rr, {
                w: 28.8,
                d: 17,
                h,
                tint: rr.pick(['#a8a294', '#8f9a94', '#a58d78']),
                seed: (i * 17) & 255,
                balconies: 46,
                stair: rr.pick(['ivory', 'sea']),
              })
            : stack(k, rr, { w: 27, d: 16, h }),
        );
        dress(q, rr, wide, A, -1, i + 1);
      }
      if (kind === 'kiln') {
        neon(q, A[rr.pick(['td.1', 'td.3', 'sg.pawn', 'sg.nets', 'sg.hedda'])], 0, 7.2, -1.2, 1.7, rr.pick(cols), {
          glow: 12,
        });
        q.light({ type: T_POINT, pos: [0, 4, 3], color: scale(LIGHT.apricot, 90), range: 20, halo: 0.6 });
      }
      if (low)
        q.light({
          type: T_POINT,
          pos: [rr.range(-8, 8), 5, 6],
          color: scale(LIGHT.sodium, 120),
          range: 22,
          halo: 0.8,
        });
    });
    // a second row, higher
    if (i % 2 === 0)
      beside(w, ring, s + 14, lat - 44, 0, g, (q) => {
        const k = rr.next();
        if (k < 0.5)
          drum(q, {
            r: 14,
            h: rr.range(70, 130),
            tint: rr.pick([GLAZE.celadon, GLAZE.slate, GLAZE.oxblood]),
            seed: i * 9,
            seg: 18,
            every: 2,
          });
        else
          blade(q, rr, {
            w: 30,
            d: 22,
            h: rr.range(80, 150),
            tint: rr.pick([GLAZE.cream, GLAZE.cobalt, GLAZE.tenmoku]),
            seed: i * 9,
          });
      });
  });
  // land under all this
  const land = (x0, z0, x1, z1, y, t = '#a8a294') => {
    for (let x = x0; x < x1; x += 60)
      for (let z = z0; z < z1; z += 60) {
        const X = Math.min(x + 60, x1),
          Zz = Math.min(z + 60, z1),
          m = w.sink('std', (x + X) / 2, (z + Zz) / 2, { cast: false });
        m.use(M.SETTS, 1, F_WET).tint(t).quad([x, y, Zz], [X, y, Zz], [X, y, z], [x, y, z]);
      }
  };
  land(-470, -900, 900, -412, 2.2);
  land(462, -412, 900, 140, 2.2);
  land(-60, 140, 900, 700, 2.2);
  land(300, 60, 462, 140, 2.2);
  land(60, 110, 300, 140, 2.2);
  land(-100, 440, 0, 700, 2.2);
}

// ---------------------------------------------------------------- the basin

function basin(w, r) {
  // the foot of the street's harbour side: quay wall, sheds, cranes
  for (let x = -150; x < 330; x += 40) {
    const m = w.sink('std', x + 20, -290);
    m.use(M.CAST)
      .tint('#8f8a7e')
      .box(x, -4, -330, x + 40, 2.4, -286, 'yzxX');
    m.use(M.KELP)
      .tint('#7a8a64')
      .quad([x, -1, -285.95], [x + 40, -1, -285.95], [x + 40, 1.0, -285.95], [x, 1.0, -285.95]);
  }
  [
    [-96, -296, 24, 30, 0.2, '#b86434'],
    [70, -297, 30, 36, -0.1, '#4a7a78'],
    [214, -296, 26, 32, 0.3, '#b08a3c'],
  ].forEach(([x, z, h, j, yaw, c]) => w.site(x, 2.4, z, yaw, (q) => crane(q, h, j, c)));
  for (const [x, z, n] of [
    [-30, -300, 4],
    [130, -302, 5],
    [270, -300, 3],
    [-130, -304, 3],
  ])
    w.site(x, 2.4, z, 0, (q) => {
      for (let i = 0; i < n * 2; i++) {
        const l = 6.1,
          c = r.pick(['#a8452c', '#3a5a74', '#c89a3c', '#5a6a5a', '#8a8478', '#6a3a4a']);
        q.std
          .use(M.CORR, 1)
          .tint(c)
          .shift(r.next() * 4, 0);
        q.std.box(
          -n * 1.4 + (i % n) * 2.7,
          Math.floor(i / n) * 2.6,
          -l / 2,
          -n * 1.4 + (i % n) * 2.7 + 2.44,
          Math.floor(i / n) * 2.6 + 2.59,
          l / 2,
          'y',
        );
      }
      q.std.shift(0, 0);
    });
  // moored boats, houses on pontoons, buoys
  const boat = (x, z, yaw, k) =>
    w.site(x, 0, z, yaw, (q) => {
      const L = 11 + k * 5,
        B = 3.6 + k,
        rings = [],
        hull = r.pick(['#8a2f22', '#24506a', '#d0c4a4', '#3a4a42', '#2a2e34']);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8,
          bw =
            B *
            0.5 *
            Math.min(
              1,
              Math.sin(Math.min(1, t * 1.35 + 0.12) * Math.PI * 0.5) *
                (t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 2 * 0.96 : 1),
            ),
          sh = 1.5 + 0.9 * t * t;
        rings.push(
          [
            [-bw, sh, (t - 0.5) * L],
            [-bw * 0.9, 0.2, (t - 0.5) * L],
            [0, -0.7, (t - 0.5) * L * 0.96],
            [bw * 0.9, 0.2, (t - 0.5) * L],
            [bw, sh, (t - 0.5) * L],
          ].reverse(),
        );
      }
      q.std.use(M.PANEL, 0.8).tint(hull).loft(rings, { closed: false });
      q.std.use(M.PLANK).tint('#c8b89a');
      for (let i = 0; i < 8; i++) {
        const a = rings[i],
          b = rings[i + 1];
        q.std.quad(
          [a[4][0], a[4][1] - 0.15, a[4][2]],
          [b[4][0], b[4][1] - 0.15, b[4][2]],
          [b[0][0], b[0][1] - 0.15, b[0][2]],
          [a[0][0], a[0][1] - 0.15, a[0][2]],
        );
      }
      q.std
        .use(M.PANEL)
        .tint('#d8cfb8')
        .bev(0, 2.7, -L * 0.16, B * 0.62, 2.3, L * 0.3, 0.12);
      q.lit
        .use(M.PLAIN, 0.3)
        .tint(colorOf('apricot'), 5)
        .box(-B * 0.32, 2.7, -L * 0.29, B * 0.32, 3.4, -L * 0.03, 'yY');
      q.std
        .use(M.STEEL)
        .tint('#666')
        .cyl([0, 3.8, -L * 0.14], [0, 8 + k * 2, -L * 0.14], 0.07, 0.04, 6);
      q.lit
        .use(M.PLAIN)
        .tint(colorOf(r.pick(['sea', 'coral', 'ivory'])), 30)
        .sphere([0, 8.1 + k * 2, -L * 0.14], 0.16, 6, 5);
      q.light({ type: T_POINT, pos: [0, 4.4, 0], color: scale(LIGHT.apricot, 46), range: 16, halo: 0.7 });
    });
  for (let i = 0; i < 9; i++)
    boat(-330 + i * 11 + r.range(-3, 3), -120 + i * 34 + r.range(-8, 8), 1.9 + r.range(-0.2, 0.2), r.int(0, 2));
  for (let i = 0; i < 8; i++)
    boat(-120 + i * 46, -262 + r.range(-6, 6), Math.PI / 2 + r.range(-0.15, 0.15), r.int(0, 2));
  // a village of floats in the middle: huts on pontoons joined by gangways, strung with lamps
  const huts = [];
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      d = 14 + i * 6.2;
    huts.push([10 + Math.cos(a) * d * 1.5, -130 + Math.sin(a) * d * 0.72]);
  }
  huts.forEach(([x, z], i) =>
    w.site(x, 0, z, r.next() * TAU, (q) => {
      const a = r.range(4, 7),
        b = r.range(4, 6.5),
        h = r.range(2.6, 5.4),
        c = r.pick(['#7a4a34', '#4a6a6a', '#b89a64', '#6a6a72', '#8a3c2c']);
      q.std
        .use(M.PLANK, 1, F_WET)
        .tint('#b8a88c')
        .bev(0, 0.35, 0, a + 3, 0.6, b + 3, 0.06);
      q.std.use(M.RUST).tint('#8a7a6a');
      for (const [u, v] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        q.std.cyl([u * (a / 2 + 1), -3, v * (b / 2 + 1)], [u * (a / 2 + 1), 2.2, v * (b / 2 + 1)], 0.16, 0.16, 7);
      block(q, a, b, 0.65, 0.65 + h, { style: 4, tint: c, layer: M.CORR, seed: i * 11 });
      q.std
        .use(M.CORR)
        .tint('#8a8074')
        .quad(
          [-a / 2 - 0.5, 0.6 + h, b / 2 + 0.6],
          [a / 2 + 0.5, 0.6 + h, b / 2 + 0.6],
          [a / 2 + 0.5, 1.9 + h, 0],
          [-a / 2 - 0.5, 1.9 + h, 0],
        )
        .quad(
          [a / 2 + 0.5, 0.6 + h, -b / 2 - 0.6],
          [-a / 2 - 0.5, 0.6 + h, -b / 2 - 0.6],
          [-a / 2 - 0.5, 1.9 + h, 0],
          [a / 2 + 0.5, 1.9 + h, 0],
        );
      float(q, a / 2 + 1, 2.7, b / 2 + 1, 0.26, r.pick(['apricot', 'sea', 'coral', 'apricot']), 11, {
        k: 2.4,
        range: 13,
      });
    }),
  );
  for (let i = 1; i < huts.length; i++) {
    const a = huts[i - 1],
      b = huts[i],
      m = w.sink('std', a[0], a[1]);
    m.use(M.PLANK, 1, F_WET).tint('#a8987c');
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz),
      nx = (-dz / l) * 0.6,
      nz = (dx / l) * 0.6;
    if (l < 60)
      (m.quad(
        [a[0] + nx, 0.6, a[1] + nz],
        [b[0] + nx, 0.6, b[1] + nz],
        [b[0] - nx, 0.6, b[1] - nz],
        [a[0] - nx, 0.6, a[1] - nz],
        { n: [0, 1, 0] },
      ),
        m.quad(
          [a[0] - nx, 0.59, a[1] - nz],
          [b[0] - nx, 0.59, b[1] - nz],
          [b[0] + nx, 0.59, b[1] + nz],
          [a[0] + nx, 0.59, a[1] + nz],
          { n: [0, 1, 0] },
        ));
  }
}

// ---------------------------------------------------------------- far away

function skyline(w, r) {
  const pal = ['#8f9ba4', '#a09a90', '#7f8a94', '#9a8f8a', '#87939a'];
  const put = (x, z, h, k, wd) =>
    w.site(x, 0, z, r.next() * 1.5, { cast: false }, (q) => {
      const t = r.pick(pal),
        sd = r.int(1, 250);
      if (k === 0) block(q, wd, wd * 0.8, 0, h, { style: 5, tint: t, layer: M.CAST, seed: sd });
      else if (k === 1) {
        ringWall(q, wd * 0.5, 0, h, { style: 5, tint: t, layer: M.CAST, seed: sd, seg: 14 });
        q.std.use(M.GLAZE).tint(t);
        for (let y = 12; y < h; y += 15)
          q.std.lathe(
            [
              [wd * 0.5, y],
              [wd * 0.5 + 2.4, y + 0.9],
              [wd * 0.5 + 2.4, y + 1.8],
              [wd * 0.5, y + 3],
            ],
            { seg: 14 },
          );
        q.std.lathe(
          [
            [wd * 0.5, h],
            [wd * 0.2, h + 6],
            [wd * 0.24, h + 8],
            [0.1, h + 34],
          ],
          { seg: 10 },
        );
      } else {
        block(q, wd, wd * 0.7, 0, h * 0.6, { style: 5, tint: t, layer: M.CAST, seed: sd });
        block(q, wd * 0.7, wd * 0.5, h * 0.6, h, { style: 5, tint: t, layer: M.CAST, seed: sd + 1 });
        q.std
          .use(M.STEEL)
          .tint('#666')
          .cyl([0, h, 0], [0, h + 30, 0], 0.7, 0.1, 5, 0);
      }
      if (r.chance(0.5)) {
        q.lit
          .use(M.PLAIN)
          .tint(colorOf('coral'), 90)
          .sphere([0, h + (k === 1 ? 34 : 30), 0], 0.9, 6, 4);
      }
      if (r.chance(0.3)) {
        const c = r.pick(['sea', 'coral', 'apricot', 'violet']);
        q.lit
          .use(M.PLAIN)
          .tint(colorOf(c), 7)
          .box(-wd * 0.3, h - 9, wd * 0.52, wd * 0.3, h - 4, wd * 0.52 + 0.4);
      }
    });
  for (let i = 0; i < 46; i++)
    put(
      -430 + i * 27 + r.range(-10, 10),
      -560 - r.range(0, 260),
      r.range(90, 330) * (i > 8 ? 1 : 0.6),
      r.int(0, 2),
      r.range(24, 46),
    );
  for (let i = 0; i < 26; i++)
    put(560 + r.range(0, 260), -440 + i * 36, r.range(80, 260), r.int(0, 2), r.range(24, 44));
  for (let i = 0; i < 26; i++)
    put(-20 + i * 32 + r.range(-8, 8), 230 + r.range(0, 180), r.range(60, 190), r.int(0, 2), r.range(22, 40));
  // out at sea: towers of the wind farm, a line of ships
  for (let i = 0; i < 9; i++)
    w.site(-980 - r.range(0, 260), 0, -900 + i * 190, 0, { cast: false }, (q) => {
      q.std.use(M.PLAIN).tint('#c8ccd0').cyl([0, 0, 0], [0, 88, 0], 2.4, 1.4, 8);
      q.lit.use(M.PLAIN).tint(colorOf('coral'), 160).sphere([0, 90, 0], 1.4, 6, 4);
      const a = r.next() * 2;
      q.std.use(M.PLAIN).tint('#c8ccd0');
      for (let k = 0; k < 3; k++)
        q.std.at(chain(translate(0, 88, 3), K.rotZ(a + (k * TAU) / 3)), (g) =>
          g.cyl([0, 0, 0], [0, 46, 0], 1.1, 0.2, 5),
        );
    });
  for (let i = 0; i < 4; i++)
    w.site(-760 - i * 90, 0, -520 + i * 260, 0.4, { cast: false }, (q) => {
      q.std.use(M.PANEL).tint('#3a3f46').bev(0, 5, 0, 16, 12, 92, 2);
      q.std.use(M.PANEL).tint('#b8b4a8').bev(0, 17, -34, 14, 14, 14, 0.5);
      for (let k = 0; k < 9; k++)
        q.lit
          .use(M.PLAIN)
          .tint(colorOf(k % 3 ? 'ivory' : 'apricot'), 60)
          .sphere([8.4, 9 + (k % 2) * 6, -40 + k * 9], 0.5, 5, 4);
    });
}
