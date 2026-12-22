// The parts the city is put together from. Saltglass is built of what the sea cannot eat: salt-glazed stoneware, brick,
// bronze, glass. Its towers look like stacked insulators, its old houses are bottle kilns, its lamps are glass floats.

import { F_METAL, F_COAT, F_CLOTH, F_WET, Mesh } from '../engine/mesh.js';
import { M, ART } from './materials.js';
import { TAU, translate, rotY, rotX, rotZ, chain, place, scaleM } from '../engine/math.js';
import { T_POINT, T_SPOT, T_TUBE, T_RECT } from '../engine/lights.js';
import { STYLES } from './surfaces.js';

export const GLAZE = {
  oxblood: '#7a2a20',
  celadon: '#9fb9a6',
  cobalt: '#2f4f86',
  cream: '#e4d6ba',
  tenmoku: '#46291d',
  slate: '#59626c',
  salt: '#cfd3cf',
  ochre: '#bd8a42',
  moss: '#59654a',
  plum: '#5a3448',
  ink: '#23282f',
};
export const LIGHT = {
  sodium: [1.0, 0.57, 0.24],
  apricot: [1.0, 0.62, 0.32],
  ivory: [1.0, 0.86, 0.66],
  sea: [0.25, 0.95, 0.78],
  coral: [1.0, 0.24, 0.12],
  violet: [0.55, 0.34, 1.0],
  ice: [0.62, 0.84, 1.0],
  rose: [1.0, 0.3, 0.44],
  lime: [0.72, 1.0, 0.32],
  blush: [1.0, 0.47, 0.28],
  straw: [1.0, 0.8, 0.3],
};
const srgb = (c) => c.map((v) => Math.pow(v, 1 / 2.2));
export const colorOf = (n) => srgb(LIGHT[n]);
const scale = (c, k) => c.map((v) => v * k);

// ---- pictures on surfaces

/** A picture on a quad standing in the plane z, its middle at x, y. h: height; glow: radiance, 0 for paint. */
export function art(m, a, x, y, z, h, o = {}) {
  const w = h * a.aspect * (o.sx || 1),
    was = m.mat;
  m.mat = { layer: ART + a.page, rough: o.rough ?? 1, flags: o.flags || 0, uv: 1 };
  m.tint(o.tint || '#ffffff', o.glow || 0);
  const uv = [
    [a.u0, a.v0],
    [a.u1, a.v0],
    [a.u1, a.v1],
    [a.u0, a.v1],
  ];
  if (o.flat)
    m.quad(
      [x - w / 2, z, y + h / 2],
      [x + w / 2, z, y + h / 2],
      [x + w / 2, z, y - h / 2],
      [x - w / 2, z, y - h / 2],
      { uv },
    );
  else
    m.quad(
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
      { uv },
    );
  m.mat = was;
  return w;
}

/** A video screen in its frame, facing +z, lighting what is in front of it. list: 0 wide, 1 tall. */
export function screen(s, x, y, z, w, h, o = {}) {
  const list = o.list ?? (w >= h ? 0 : 1),
    glow = o.glow ?? 7,
    seed = o.seed ?? 1;
  const q = s.screens;
  q.use(list, 1, 0).tint(o.tint || '#ffffff', glow);
  q.ao = seed / 255;
  q.quad(
    [x - w / 2, y - h / 2, z + 0.06],
    [x + w / 2, y - h / 2, z + 0.06],
    [x + w / 2, y + h / 2, z + 0.06],
    [x - w / 2, y + h / 2, z + 0.06],
    {
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  );
  q.ao = 1;
  const f = s.std;
  f.use(M.PLAIN, 0.9).tint('#15171b');
  const b = o.frame ?? Math.min(0.35, h * 0.05);
  f.box(x - w / 2 - b, y - h / 2 - b, z - (o.depth ?? 0.5), x + w / 2 + b, y + h / 2 + b, z, '');
  f.box(x - w / 2 - b, y - h / 2 - b, z, x + w / 2 + b, y - h / 2, z + 0.16, 'z')
    .box(x - w / 2 - b, y + h / 2, z, x + w / 2 + b, y + h / 2 + b, z + 0.16, 'z')
    .box(x - w / 2 - b, y - h / 2, z, x - w / 2, y + h / 2, z + 0.16, 'zyY')
    .box(x + w / 2, y - h / 2, z, x + w / 2 + b, y + h / 2, z + 0.16, 'zyY');
  if (o.light !== false)
    s.light({
      type: T_RECT,
      pos: [x, y, z + 0.1],
      dir: [0, 0, 1],
      axis: [w / 2, 0, 0],
      up: [0, h / 2, 0],
      color: scale(o.lc || [0.95, 0.66, 0.52], glow * w * h * 0.3),
      range: Math.min(60, 10 + Math.max(w, h) * 3.2),
      halo: o.halo ?? 0.35,
    });
}

/** Letters or a mark cut from light, standing off a wall. */
export function neon(s, a, x, y, z, h, color = 'coral', o = {}) {
  const c = LIGHT[color],
    glow = o.glow ?? 14,
    m = s.lit;
  const w = art(m, a, x, y, z + 0.12, h, { tint: srgb(c), glow });
  if (o.back !== false) {
    s.fine.use(M.PANEL, 1).tint('#1d1f24');
    for (const e of [-0.52, 0.5])
      s.fine.box(x - w / 2 - 0.05, y + h * e - 0.03, z - 0.04, x + w / 2 + 0.05, y + h * e + 0.03, z + 0.06, 'z');
  }
  if (o.light !== false)
    s.light({
      type: T_TUBE,
      pos: [x, y, z + 0.35],
      axis: [w * 0.42, 0, 0],
      color: scale(c, glow * w * h * (o.k ?? 0.28)),
      range: 5 + w * 2.6,
      halo: o.halo ?? 0.7,
      size: 0.1,
    });
  return w;
}

/** A straight tube of light between two points. */
export function tubeLight(s, a, b, color, glow, o = {}) {
  const c = Array.isArray(color) ? color : LIGHT[color],
    m = s.lit,
    r = o.r || 0.025;
  m.use(M.PLAIN, 1).tint(srgb(c), glow).cyl(a, b, r, r, 6, 3);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  if (o.light !== false)
    s.light({
      type: T_TUBE,
      pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      axis: [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2],
      color: scale(c, glow * L * r * 2 * (o.k ?? 3)),
      range: o.range || 7,
      halo: o.halo ?? 0.5,
      size: r,
    });
}

// ---- lamps

/** A glass float in its net, lit from inside: hung at a point. */
export function float(s, x, y, z, r, color, glow = 9, o = {}) {
  const c = LIGHT[color],
    m = s.lit;
  m.use(M.PLAIN, 0.5, F_COAT)
    .tint(srgb(c), glow)
    .sphere([x, y, z], r, o.seg || 14, o.rings || 9);
  const n = s.fine;
  n.use(M.CLOTH, 1, F_CLOTH).tint('#6b5a42');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI,
      p = [];
    for (let k = 0; k < 14; k++) {
      const t = (k / 14) * TAU;
      p.push([
        x + Math.cos(t) * Math.cos(a) * r * 1.03,
        y + Math.sin(t) * r * 1.03,
        z + Math.cos(t) * Math.sin(a) * r * 1.03,
      ]);
    }
    n.tube(p, r * 0.035, 4, { closed: true });
  }
  n.cyl([x, y + r, z], [x, y + r * 1.35, z], r * 0.16, r * 0.1, 6);
  if (o.light !== false)
    s.light({
      type: T_POINT,
      pos: [x, y, z],
      color: scale(c, glow * r * r * 5.2 * (o.k || 1)),
      range: o.range || 5 + r * 26,
      halo: o.halo ?? 0.9,
      size: r,
    });
}

/** A lamp over the road: a bent rod like a fishing pole, a float at its end throwing its light down. arm: metres towards +z (and -z when two). */
export function roadLamp(s, o = {}) {
  const h = o.h || 9.5,
    arm = o.arm || 3.4,
    m = s.std,
    both = o.both,
    c = LIGHT[o.color || 'sodium'];
  m.use(M.STEEL, 1.4).tint('#6a6660');
  m.lathe(
    [
      [0, 0],
      [0.24, 0],
      [0.24, 0.5],
      [0.15, 0.62],
      [0.12, 1.4],
    ],
    { seg: 10 },
  );
  for (const sg of both ? [1, -1] : [1]) {
    const p = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      p.push([0, 1.2 + (h - 1.2) * Math.sin((t * Math.PI) / 2) ** 0.8, sg * arm * t ** 3.2]);
    }
    m.tube(p, (t) => 0.1 - 0.055 * t, 7);
    m.use(M.PLAIN, 1)
      .tint('#22262b')
      .lathe(
        [
          [0, 0],
          [0.02, 0],
        ],
        { seg: 3 },
      );
    s.std.at(translate(0, h - 0.18, sg * arm), (q) =>
      q
        .use(M.STEEL, 1.2)
        .tint('#8a7a5c')
        .lathe(
          [
            [0.05, 0.12],
            [0.34, 0.02],
            [0.36, -0.06],
            [0.3, -0.06],
          ].reverse(),
          { seg: 12 },
        ),
    );
    s.lit.at(translate(0, h - 0.3, sg * arm), (q) =>
      q
        .use(M.PLAIN, 0.6)
        .tint(srgb(c), o.glow ?? 34)
        .lathe(
          [
            [0, -0.2],
            [0.12, -0.18],
            [0.22, -0.1],
            [0.27, 0],
            [0.24, 0.1],
          ],
          { seg: 10 },
        ),
    );
    s.light({
      type: T_SPOT,
      pos: [0, h - 0.42, sg * (arm + 0.05)],
      dir: [0, -1, sg * 0.1],
      inner: 0.55,
      outer: 1.22,
      color: scale(c, o.power || 420),
      range: o.range || 26,
      halo: o.halo ?? 1,
      size: 0.2,
      shadow: o.shadow ?? 0.5,
    });
  }
}

// ---- buildings

/** Four walls of windows. w across, d deep, from y0 to y1; made to whole cells. o: style, seed, tint, layer, rough, x, z, sides */
export function block(s, w, d, y0, y1, o = {}) {
  const st = o.style ?? 1,
    cw = STYLES[st][0],
    x = o.x || 0,
    z = o.z || 0,
    m = s.facade;
  const nx = Math.max(1, Math.round(w / cw)),
    nz = Math.max(1, Math.round(d / cw)),
    ux = (nx * cw) / w,
    uz = (nz * cw) / d;
  m.use(o.layer ?? M.GLAZE, o.rough ?? 1, st).tint(o.tint || GLAZE.cream);
  m.ao = (o.seed ?? 1) / 255;
  const hw = w / 2,
    hd = d / 2,
    v0 = o.v0 ?? 0,
    v1 = v0 + (y1 - y0),
    sides = o.sides || 'ZXzx';
  const q = (a, b, u0, u1) =>
    m.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], {
      uv: [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ],
    });
  if (sides.includes('Z')) q([x - hw, z + hd], [x + hw, z + hd], 0, w * ux);
  if (sides.includes('X')) q([x + hw, z + hd], [x + hw, z - hd], 1000 * cw, 1000 * cw + d * uz);
  if (sides.includes('z')) q([x + hw, z - hd], [x - hw, z - hd], 2000 * cw, 2000 * cw + w * ux);
  if (sides.includes('x')) q([x - hw, z - hd], [x - hw, z + hd], 3000 * cw, 3000 * cw + d * uz);
  m.ao = 1;
}

/** A round wall of windows. */
export function ringWall(s, r, y0, y1, o = {}) {
  const st = o.style ?? 2,
    cw = STYLES[st][0],
    seg = o.seg || 28,
    m = s.facade,
    a0 = o.a0 || 0,
    a1 = o.a1 ?? TAU;
  const n = Math.max(3, Math.round((r * (a1 - a0)) / cw)),
    v1 = y1 - y0,
    x = o.x || 0,
    z = o.z || 0;
  m.use(o.layer ?? M.GLAZE, o.rough ?? 1, st).tint(o.tint || GLAZE.cream);
  m.ao = (o.seed ?? 1) / 255;
  const base = m.n;
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg,
      c = Math.cos(a),
      t = -Math.sin(a),
      u = (i / seg) * n * cw;
    m.vert([x + c * r, y0, z + t * r], [c, 0, t], u, o.v0 || 0);
    m.vert([x + c * r, y1, z + t * r], [c, 0, t], u, (o.v0 || 0) + v1);
  }
  for (let i = 0; i < seg; i++) {
    const a = base + i * 2;
    m.tri(a, a + 2, a + 3);
    m.tri(a, a + 3, a + 1);
  }
  m.ao = 1;
}

/** What gathers on a roof. */
export function roofClutter(s, r, w, d, y, n) {
  const m = s.std;
  for (let i = 0; i < n; i++) {
    const x = r.range(-w / 2 + 1.2, w / 2 - 1.2),
      z = r.range(-d / 2 + 1.2, d / 2 - 1.2),
      k = r.next();
    if (k < 0.35) {
      m.use(M.PANEL, 1).tint(r.pick(['#8d9590', '#6f6a60', '#a59a86']));
      const a = r.range(1, 2.6),
        h = r.range(0.9, 2.2);
      m.cube(x, y + h / 2, z, a, h, r.range(1, 2.4), 'y');
      m.use(M.GRATE, 1).tint('#4a4a4a');
      m.quad(
        [x - a * 0.4, y + 0.25, z + 1.3],
        [x + a * 0.4, y + 0.25, z + 1.3],
        [x + a * 0.4, y + h * 0.8, z + 1.3],
        [x - a * 0.4, y + h * 0.8, z + 1.3],
      );
    } else if (k < 0.6) {
      const h = r.range(2.2, 4),
        q = r.range(0.8, 1.5);
      m.use(M.CORR, 1)
        .tint(r.pick(['#8a8478', '#7a4a34', '#5a6a6a']))
        .cyl([x, y + 0.7, z], [x, y + 0.7 + h, z], q, q, 12, 3);
      m.cyl([x, y + 0.7 + h, z], [x, y + 1.2 + h, z], q, 0.05, 12, 0);
      m.use(M.RUST).tint('#8a7a6a');
      for (const [a, b] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        m.box(
          x + a * q * 0.6 - 0.06,
          y,
          z + b * q * 0.6 - 0.06,
          x + a * q * 0.6 + 0.06,
          y + 0.75,
          z + b * q * 0.6 + 0.06,
          'yY',
        );
    } else if (k < 0.85) {
      const h = r.range(4, 11);
      m.use(M.STEEL, 1.6)
        .tint('#4a4d50')
        .cyl([x, y, z], [x, y + h, z], 0.07, 0.03, 5, 0);
      for (let j = 0; j < 3; j++) {
        const q = y + h * (0.5 + j * 0.16),
          l = 0.9 - j * 0.2;
        m.box(x - l, q, z - 0.02, x + l, q + 0.04, z + 0.02);
      }
      if (r.chance(0.5)) {
        s.lit
          .use(M.PLAIN)
          .tint(colorOf('coral'), 30)
          .sphere([x, y + h + 0.1, z], 0.13, 6, 4);
        s.light({
          type: T_POINT,
          pos: [x, y + h + 0.1, z],
          color: scale(LIGHT.coral, 9),
          range: 9,
          halo: 1.6,
          size: 0.1,
        });
      }
    } else
      m.use(M.CAST)
        .tint('#8a8880')
        .cube(x, y + 0.7, z, r.range(1.5, 3.5), 1.4, r.range(1.5, 3), 'y');
  }
}

/** An insulator tower: floors of glass between thrown stoneware collars. */
export function drum(s, o) {
  const R = o.r,
    H = o.h,
    tint = o.tint,
    fl = 3.8,
    n = Math.floor(H / fl),
    seg = o.seg || 26,
    m = s.std,
    every = o.every || 1;
  const top = o.taper || 0.82,
    rad = (y) => R * (1 - (1 - top) * Math.max(0, (y / H - 0.55) / 0.45) ** 1.5);
  s.std
    .use(M.CAST)
    .tint('#8d8a84')
    .lathe(
      [
        [R + 1.1, -4],
        [R + 1.1, 0.6],
        [R + 0.4, 1.0],
      ],
      { seg },
    );
  for (let i = 0; i < n; i += every) {
    const y = i * fl,
      a = rad(y),
      big = i % 9 === 8;
    ringWall(s, a, y + 0.55 * every, y + fl * every, { style: o.style ?? 2, tint, seed: o.seed + i, seg, v0: 0 });
    const w = big ? 2.2 : 0.75 + 0.3 * Math.sin(i * 0.7 + o.seed),
      t = big ? 1.3 : 0.95;
    m.use(M.GLAZE, 0.8, 0)
      .tint(big ? o.tint2 || tint : tint)
      .shift(i * 0.7, i * 0.3);
    m.lathe(
      [
        [a - 0.05, y - 0.25],
        [a + w * 0.55, y - 0.18],
        [a + w, y + t * 0.18],
        [a + w * 1.02, y + t * 0.45],
        [a + w * 0.6, y + t * 0.74],
        [a - 0.05, y + t * 0.9],
      ],
      { seg, crease: 1.3 },
    );
    if (big)
      s.lit
        .use(M.PLAIN)
        .tint(colorOf(o.band || 'apricot'), 5)
        .lathe(
          [
            [a + w * 0.5, y - 0.3],
            [a + w * 0.72, y - 0.24],
          ],
          { seg },
        );
  }
  m.shift(0, 0);
  const y = n * fl,
    a = rad(H);
  m.use(M.GLAZE, 0.9)
    .tint(tint)
    .lathe(
      [
        [a + 0.6, y - 0.2],
        [a + 0.7, y + 0.5],
        [a * 0.72, y + 1.4],
        [a * 0.5, y + 3.2],
        [a * 0.46, y + 5.5],
        [a * 0.62, y + 6.1],
        [a * 0.44, y + 6.8],
        [a * 0.3, y + 9.5],
        [a * 0.42, y + 10],
        [a * 0.24, y + 10.8],
        [a * 0.1, y + 16],
        [0.05, y + 24],
      ],
      { seg: 18, crease: 0.9 },
    );
  s.lit
    .use(M.PLAIN)
    .tint(colorOf('coral'), 40)
    .sphere([0, y + 24.2, 0], 0.35, 6, 5);
  s.light({ type: T_POINT, pos: [0, y + 24.2, 0], color: scale(LIGHT.coral, 60), range: 26, halo: 1.2 });
}

/** A bottle kiln turned into a house: brick, iron hoops, round windows, warmth from its mouth. */
export function kiln(s, r, o) {
  const R = o.r,
    H = o.h,
    m = s.std,
    seg = o.seg || 30,
    body = H * 0.46,
    tint = o.tint || '#9a6a52';
  const floors = Math.floor(body / 3.1),
    yb = floors * 3.1;
  ringWall(s, R, 0, yb, { style: 0, layer: M.BRICK, tint, seed: o.seed, seg });
  const prof = [[R, yb]];
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    prof.push([
      R * (0.27 + 0.73 * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, t * 1.08))) ** 0.9),
      yb + (H - yb) * t,
    ]);
  }
  const q = prof[prof.length - 1];
  prof.push([q[0] + 0.5, H + 0.2], [q[0] + 0.55, H + 0.9], [q[0] - 0.2, H + 1.0], [q[0] - 0.3, H - 2]);
  m.use(M.BRICK, 1).tint(tint).lathe(prof, { seg, crease: 0.9 });
  m.use(M.RUST, 0.8).tint('#6a5a50');
  for (let y = 3.1; y < H - 1; y += 3.1 * (y < yb ? 1 : 1.4)) {
    let a = R;
    for (let i = 0; i + 1 < prof.length - 4; i++)
      if (y >= prof[i][1] && y <= prof[i + 1][1])
        a = prof[i][0] + ((prof[i + 1][0] - prof[i][0]) * (y - prof[i][1])) / (prof[i + 1][1] - prof[i][1]);
    m.lathe(
      [
        [a - 0.02, y - 0.16],
        [a + 0.12, y - 0.13],
        [a + 0.12, y + 0.13],
        [a - 0.02, y + 0.16],
      ],
      { seg },
    );
  }
  s.lit
    .use(M.PLAIN)
    .tint(colorOf('sodium'), 16)
    .lathe(
      [
        [0, H - 1.6],
        [q[0] - 0.25, H - 1.6],
      ].reverse(),
      { seg: 16 },
    );
  s.light({ type: T_POINT, pos: [0, H + 1.5, 0], color: scale(LIGHT.sodium, 260), range: 24, halo: 1.6, size: 0.6 });
  // portholes up the shoulder
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 8; i++) {
      const t = 0.12 + k * 0.17,
        a = ((i + (k & 1) * 0.5) / 8) * TAU,
        y = yb + (H - yb) * t,
        rr = R * (0.27 + 0.73 * (0.5 + 0.5 * Math.cos(Math.PI * t * 1.08)) ** 0.9);
      if (rr < 3) continue;
      s.std.at(chain(rotY(a), translate(0, y, rr - 0.05), rotX(-0.25 - k * 0.12)), (g) => {
        g.use(M.STEEL, 1.4)
          .tint('#7a6a50')
          .lathe(
            [
              [0.62, 0],
              [0.8, 0],
              [0.8, 0.16],
              [0.62, 0.16],
            ].map(([u, v]) => [u, v]),
            { seg: 3 },
          );
        g.at(rotX(Math.PI / 2), (g2) =>
          g2.lathe(
            [
              [0.55, -0.1],
              [0.8, -0.1],
              [0.8, 0.18],
              [0.55, 0.18],
              [0.55, -0.1],
            ],
            { seg: 14 },
          ),
        );
      });
      const on = r.chance(0.55);
      s.lit.at(chain(rotY(a), translate(0, y, rr + 0.02), rotX(-0.25 - k * 0.12)), (g) => {
        g.use(M.PLAIN, 0.3).tint(on ? colorOf(r.pick(['apricot', 'apricot', 'sea'])) : '#10151a', on ? 5 : 0);
        g.at(rotX(Math.PI / 2), (g2) =>
          g2.lathe(
            [
              [0.56, 0.04],
              [0.001, 0.04],
            ],
            { seg: 14 },
          ),
        );
      });
    }
}

/** One balcony with what people keep on it. */
function balcony(s, r, x, y, z, w, tint) {
  const m = s.fine;
  m.use(M.CAST)
    .tint('#9a968c')
    .box(x - w / 2, y - 0.16, z, x + w / 2, y, z + 1.15, 'z');
  const k = r.next();
  if (k < 0.4) {
    m.use(M.PLAIN, 1)
      .tint(tint)
      .box(x - w / 2, y, z + 1.1, x + w / 2, y + 0.95, z + 1.15, 'yz')
      .box(x - w / 2, y, z, x - w / 2 + 0.05, y + 0.95, z + 1.12, 'yzZ')
      .box(x + w / 2 - 0.05, y, z, x + w / 2, y + 0.95, z + 1.12, 'yzZ');
  } else {
    m.use(M.STEEL, 1.6)
      .tint('#3a3c40')
      .box(x - w / 2, y + 0.98, z + 1.08, x + w / 2, y + 1.03, z + 1.14);
    for (let i = 0; i <= 8; i++)
      m.box(
        x - w / 2 + (i * (w - 0.03)) / 8,
        y,
        z + 1.1,
        x - w / 2 + (i * (w - 0.03)) / 8 + 0.03,
        y + 0.98,
        z + 1.13,
        'yY',
      );
    m.box(x - w / 2, y + 0.98, z, x - w / 2 + 0.05, y + 1.03, z + 1.12).box(
      x + w / 2 - 0.05,
      y + 0.98,
      z,
      x + w / 2,
      y + 1.03,
      z + 1.12,
    );
  }
  if (r.chance(0.35)) {
    m.use(M.PANEL)
      .tint('#b8b4a8')
      .cube(x + r.range(-0.6, 0.6), y + 0.35, z + 0.42, 0.85, 0.6, 0.34);
  }
  if (r.chance(0.35)) {
    const n = r.int(2, 5);
    for (let i = 0; i < n; i++) {
      const c = r.pick(['#c7bca4', '#8a3a2a', '#3a5a74', '#d0a24a', '#6a7a6a', '#a89ab0']),
        l = r.range(0.5, 0.9),
        px = x - w * 0.4 + (i / n) * w * 0.8;
      m.use(M.CLOTH, 1, F_CLOTH).tint(c);
      m.quad(
        [px, y + 1.75 - l, z + 0.9],
        [px + 0.42, y + 1.75 - l, z + 0.9],
        [px + 0.42, y + 1.75, z + 0.88],
        [px, y + 1.75, z + 0.88],
      ).quad(
        [px + 0.42, y + 1.75 - l, z + 0.89],
        [px, y + 1.75 - l, z + 0.89],
        [px, y + 1.75, z + 0.87],
        [px + 0.42, y + 1.75, z + 0.87],
      );
    }
    m.use(M.STEEL)
      .tint('#555')
      .box(x - w / 2, y + 1.76, z + 0.87, x + w / 2, y + 1.775, z + 0.885);
  }
  if (r.chance(0.3)) {
    m.use(M.KELP, 1).tint(r.pick(['#c8e0a0', '#e0c890', '#a8d0b0']));
    const q = x + r.range(-0.8, 0.8);
    m.sphere([q, y + 0.95, z + 1.12], 0.32, 7, 5, [1.6, 1.1, 0.7]);
    m.sphere([q + 0.3, y + 0.62, z + 1.18], 0.26, 6, 4, [1, 1.7, 0.5]);
  }
}

/** Flats: a tall slab with balconies, a stair tower, tanks on the roof. */
export function slab(s, r, o) {
  const { w, d, h, tint, seed } = o,
    nf = Math.floor(h / 3),
    H = nf * 3,
    y0 = o.y0 || 0;
  block(s, w, d, y0, y0 + H, { style: 1, tint, seed, layer: o.layer ?? M.GRIME });
  const m = s.std,
    nx = Math.max(1, Math.round(w / 3.2)),
    cw = w / nx;
  m.use(o.layer ?? M.GRIME).tint(tint);
  // cross walls and bands give the front its depth
  for (let i = 0; i <= nx; i += o.fin || 2)
    m.box(-w / 2 + i * cw - 0.14, y0, d / 2, -w / 2 + i * cw + 0.14, y0 + H + 0.8, d / 2 + 0.55, 'zy');
  for (let f = 4; f < nf; f += 5)
    m.box(-w / 2 - 0.12, y0 + f * 3 - 0.2, -d / 2 - 0.12, w / 2 + 0.12, y0 + f * 3 + 0.14, d / 2 + 0.6);
  m.box(-w / 2 - 0.2, y0 + H, -d / 2 - 0.2, w / 2 + 0.2, y0 + H + 1.0, d / 2 + 0.6, 'y');
  const top = Math.min(nf, Math.floor((o.balconies ?? 34) / 3));
  for (let f = 1; f < top; f++)
    for (let i = 0; i < nx; i++)
      if (r.chance(0.42))
        balcony(
          s,
          r,
          -w / 2 + (i + 0.5) * cw,
          y0 + f * 3 - 0.02,
          d / 2,
          cw - 0.4,
          r.pick([tint, '#7a8a86', '#a88a5a', '#8a4a3a']),
        );
  for (let i = 0; i < 6; i++) {
    const f = r.int(1, Math.max(1, top - 1)),
      x = r.pick([-1, 1]) * (w / 2 + 0.25);
    s.fine
      .use(M.PANEL)
      .tint('#aaa69a')
      .cube(x, y0 + f * 3 + 1.2, r.range(-d / 2 + 1, d / 2 - 1), 0.5, 0.6, 0.9);
  }
  // a stair tower with a strip of light
  const sx = r.sign() * (w / 2 + 1.5);
  m.use(M.CAST)
    .tint('#a39f96')
    .box(sx - 1.5, y0, -d / 2 + 1, sx + 1.5, y0 + H + 3.2, d / 2 - 1.4, 'y');
  s.lit
    .use(M.PLAIN)
    .tint(colorOf(o.stair || 'ivory'), 5)
    .box(sx - 0.28, y0 + 3, d / 2 - 1.42, sx + 0.28, y0 + H + 1.5, d / 2 - 1.34, 'z');
  roofClutter(s, r, w, d, y0 + H + 0.9, r.int(3, 6));
}

/** Capsules plugged into a core. */
export function stack(s, r, o) {
  const { w, d, h } = o,
    m = s.std,
    c = 2.45,
    nx = Math.max(2, Math.floor(w / c)),
    nf = Math.floor(h / c);
  m.use(M.PANEL)
    .tint('#4a4e54')
    .box(-w / 2 + 0.6, 0, -d / 2, w / 2 - 0.6, nf * c + 1.5, d / 2 - 0.9, 'y');
  const cols = o.cols || ['#cfc7b2', '#b8c4bc', '#c9a27a', '#8f9ea6', '#b46a4c'];
  for (let f = 0; f < nf; f++)
    for (let i = 0; i < nx; i++) {
      if (r.chance(0.1)) continue;
      const x = -w / 2 + (i + 0.5) * (w / nx),
        y = f * c + c / 2 + 0.1,
        z = d / 2 - 0.2 + r.range(-0.35, 0.75),
        t = r.pick(cols),
        a = 1.12;
      m.use(M.PANEL, 0.9, 0)
        .tint(t)
        .shift(r.next() * 3, r.next() * 3);
      m.extrude(
        [
          [a, -a + 0.35],
          [a, a - 0.35],
          [a - 0.35, a],
          [-a + 0.35, a],
          [-a, a - 0.35],
          [-a, -a + 0.35],
          [-a + 0.35, -a],
          [a - 0.35, -a],
        ].map(([u, v]) => [u + x, v + y]),
        z - 2,
        z,
        { bevel: 0.09, front: true, back: false, crease: 0.4 },
      );
      const on = r.chance(0.45),
        lc = colorOf(r.pick(['apricot', 'apricot', 'ivory', 'sea', 'rose']));
      m.at(chain(translate(x, y, z), rotX(Math.PI / 2)), (g) =>
        g
          .use(M.STEEL, 1.3)
          .tint('#5f5a52')
          .lathe(
            [
              [0.6, -0.02],
              [0.78, -0.02],
              [0.78, 0.13],
              [0.6, 0.13],
              [0.6, -0.02],
            ],
            { seg: 16 },
          ),
      );
      s.lit.at(chain(translate(x, y, z), rotX(Math.PI / 2)), (g) =>
        g
          .use(M.PLAIN, 0.2)
          .tint(on ? lc : '#141a1f', on ? r.range(1.5, 5) : 0)
          .lathe(
            [
              [0.62, 0.05],
              [0.001, 0.05],
            ],
            { seg: 16 },
          ),
      );
      if (r.chance(0.25))
        s.fine
          .use(M.PANEL)
          .tint('#8a877c')
          .cube(x + 0.7, y - 0.95, z + 0.2, 0.6, 0.4, 0.4);
    }
  m.shift(0, 0);
  roofClutter(s, r, w - 2, d - 2, nf * c + 1.5, 4);
}

/** Offices: a blade with ribs of stoneware, gardens cut into it, a lantern on top. */
export function blade(s, r, o) {
  const { w, d, h, tint, seed } = o,
    fl = 3.8,
    nf = Math.floor(h / fl),
    m = s.std;
  let y = 0;
  const cuts = [];
  while (y < nf) {
    const n = Math.min(nf - y, r.int(7, 13));
    cuts.push([y, y + n]);
    y += n + 1;
  }
  for (const [a, b] of cuts) {
    const k = 1 - (a / nf) * (o.taper || 0.16),
      W = w * k,
      D = d * k;
    block(s, W, D, a * fl, b * fl, { style: 2, tint, seed: seed + a, layer: M.GLAZE });
    m.use(M.GLAZE, 0.8).tint(tint);
    const n = Math.round(W / 3.2);
    for (let i = 0; i <= n; i++) {
      const x = -W / 2 + (i * W) / n;
      m.at(rotX(-Math.PI / 2), (g) =>
        g.extrude(
          [
            [x - 0.2, -D / 2],
            [x, -D / 2 - 0.78],
            [x + 0.2, -D / 2],
          ],
          a * fl,
          b * fl + 0.6,
          { front: false, back: false, crease: 0.2 },
        ),
      );
    }
    m.use(M.GLAZE, 0.9).tint(o.tint2 || tint);
    m.box(-W / 2 - 0.5, b * fl, -D / 2 - 0.5, W / 2 + 0.5, b * fl + 0.7, D / 2 + 0.9);
    m.box(-W / 2 - 0.5, a * fl - 0.5, -D / 2 - 0.5, W / 2 + 0.5, a * fl, D / 2 + 0.9);
    if (b < nf) {
      // the garden floor
      m.use(M.CAST)
        .tint('#8a8780')
        .box(-W / 2 + 1.5, b * fl + 0.7, -D / 2 + 1.5, W / 2 - 1.5, (b + 1) * fl - 0.5, D / 2 - 2.5, 'yY');
      s.fine.use(M.KELP).tint('#c8dca0');
      for (let i = 0; i < 7; i++)
        s.fine.sphere([r.range(-W / 2, W / 2), b * fl + 0.9, D / 2 + 0.2], r.range(0.5, 1.0), 7, 5, [1.4, 0.8, 0.8]);
      s.lit
        .use(M.PLAIN)
        .tint(colorOf(o.band || 'ivory'), 5)
        .box(-W / 2 + 1.5, (b + 1) * fl - 0.72, D / 2 - 2.0, W / 2 - 1.5, (b + 1) * fl - 0.62, D / 2 - 1.9);
    }
  }
  const H = nf * fl;
  m.use(M.GLAZE, 0.9)
    .tint(tint)
    .box(-w * 0.3, H, -d * 0.3, w * 0.3, H + 7, d * 0.3, 'y');
  s.lit
    .use(M.PLAIN)
    .tint(colorOf(o.band || 'apricot'), 4)
    .box(-w * 0.31, H + 5.2, -d * 0.31, w * 0.31, H + 6.2, d * 0.31, 'yY');
  roofClutter(s, r, w * 0.8, d * 0.8, H + 0.5, 4);
}

/** A salt pine in a glazed tub, bent by the wind off the water: a trunk, its arms, flat clouds of needles. */
export function tree(s, r, x, y, z, h) {
  const m = s.std,
    lean = r.range(0.5, 1.3),
    dir = r.range(-0.5, 0.5),
    tint = r.pick([GLAZE.oxblood, GLAZE.cobalt, GLAZE.ochre]);
  m.at(translate(x, y, z), (g) =>
    g
      .use(M.GLAZE, 0.9, F_WET)
      .tint(tint)
      .lathe(
        [
          [0.62, 0],
          [0.7, 0.06],
          [0.86, 0.5],
          [0.94, 0.78],
          [0.94, 0.88],
          [0.8, 0.88],
          [0.74, 0.72],
          [0.02, 0.72],
        ],
        { seg: 18, crease: 1.0 },
      ),
  );
  const at = (t, out = 0, a = 0) => [
    x + dir * t * t * 0.8 + Math.cos(a) * out,
    y + 0.7 + t * (h - 1.4),
    z + lean * t * t + Math.sin(a) * out,
  ];
  m.use(M.PLANK, 1)
    .tint('#5a4636')
    .tube(
      [0, 0.25, 0.5, 0.75, 1].map((t) => at(t)),
      (t) => 0.15 - 0.1 * t,
      8,
    );
  const heads = [[at(1.02), 1.15]];
  for (let i = 0; i < 4; i++) {
    const t = 0.48 + i * 0.13,
      a = r.next() * TAU,
      o = r.range(0.8, 1.5) * (1.25 - t * 0.5),
      b = at(t),
      e = at(t + 0.1, o, a);
    m.tube([b, [(b[0] + e[0]) / 2, (b[1] + e[1]) / 2 + 0.05, (b[2] + e[2]) / 2], e], (u) => 0.07 - 0.045 * u, 6);
    heads.push([e, r.range(0.8, 1.15)]);
  }
  const f = s.fine;
  f.use(M.PLAIN, 1.25);
  for (const [c, k] of heads)
    for (let i = 0; i < 95; i++) {
      const a = r.next() * TAU,
        v = r.range(-0.55, 1),
        w = Math.sqrt(1 - v * v) * r.range(0.72, 1),
        n = [Math.cos(a) * w, v, Math.sin(a) * w],
        q = [c[0] + n[0] * k * 1.15, c[1] + n[1] * k * 0.48, c[2] + n[2] * k * 1.15];
      const b = a + r.range(-0.9, 0.9),
        l = r.range(0.16, 0.3),
        g = r.range(0.05, 0.09),
        u = [Math.cos(b) * l, r.range(-0.08, 0.16), Math.sin(b) * l],
        t = [-Math.sin(b) * g, r.range(-0.05, 0.05), Math.cos(b) * g];
      f.tint(r.pick(['#3d4a2c', '#4a5632', '#2f3f2c', '#56603a']));
      const A = [q[0] - u[0] - t[0], q[1] - u[1] - t[1], q[2] - u[2] - t[2]],
        B = [q[0] + u[0] - t[0], q[1] + u[1] - t[1], q[2] + u[2] - t[2]],
        C = [q[0] + u[0] + t[0], q[1] + u[1] + t[1], q[2] + u[2] + t[2]],
        D = [q[0] - u[0] + t[0], q[1] - u[1] + t[1], q[2] - u[2] + t[2]];
      f.quad(A, B, C, D, { n }).quad(D, C, B, A, { n });
    }
}

/** The foot of a building on the road: brick arches over shops. n arches of a bay each. */
export function arcade(s, r, o) {
  const { n, z = 0, h = 6.4, bay = 5, depth = 3.2, tint = '#8a5c48' } = o,
    W = n * bay,
    m = s.std;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + i * bay,
      w2 = bay / 2 - 0.55,
      cx = x0 + bay / 2,
      sp = 3.0;
    // a bay of wall with a round-headed hole in it, as two halves
    for (const sg of [-1, 1]) {
      const p = [
        [cx + (sg * bay) / 2, 0],
        [cx + (sg * bay) / 2, h],
        [cx, h],
      ];
      for (let k = 0; k <= 9; k++) {
        const a = Math.PI / 2 - (k / 9) * (Math.PI / 2);
        p.push([cx + sg * Math.cos(a) * w2, sp + Math.sin(a) * w2 * 0.95]);
      }
      p.push([cx + sg * w2, 0]);
      m.use(M.BRICK)
        .tint(tint)
        .extrude(sg > 0 ? p : p.slice().reverse(), z - 0.6, z, { back: false, crease: 0.4 });
    }
    // the ring of voussoirs, glazed
    const rr = [];
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI - (k / 12) * Math.PI;
      rr.push([cx + Math.cos(a) * (w2 + 0.13), sp + Math.sin(a) * (w2 * 0.95 + 0.13), z + 0.03]);
    }
    m.use(M.GLAZE, 0.9)
      .tint(o.trim || GLAZE.cobalt)
      .tube(rr, 0.13, 6);
    pts.push(cx);
  }
  m.use(M.GLAZE, 0.9)
    .tint(o.trim || GLAZE.cobalt)
    .box(-W / 2 - 0.1, h, z - 0.8, W / 2 + 0.1, h + 0.45, z + 0.22);
  block(s, W, 0.4, 0, 4.2, {
    style: 6,
    x: 0,
    z: z - depth,
    tint: '#5a4a42',
    layer: M.PLASTER,
    seed: o.seed || 3,
    sides: 'Z',
  });
  m.use(M.PLASTER)
    .tint('#6a5c50')
    .quad([-W / 2, 4.2, z - depth + 0.2], [W / 2, 4.2, z - depth + 0.2], [W / 2, h, z - 0.6], [-W / 2, h, z - 0.6]);
  m.use(M.SETTS, 1, F_WET)
    .tint('#b8b4aa')
    .quad([-W / 2, 0.01, z], [W / 2, 0.01, z], [W / 2, 0.01, z - depth], [-W / 2, 0.01, z - depth]);
  for (const cx of pts)
    if (r.chance(0.8))
      s.light({
        type: T_POINT,
        pos: [cx, 3.2, z - 1.6],
        color: scale(LIGHT[r.pick(['apricot', 'apricot', 'ivory', 'sea', 'coral'])], 34),
        range: 11,
        halo: 0.5,
        size: 0.3,
      });
  return pts;
}

/** A covered way over the road: a glazed tube on two hoops. Spans from z0 to z1 at height y. */
export function skyway(s, y, z0, z1, o = {}) {
  const m = s.std,
    R = o.r || 2.3,
    L = z1 - z0,
    mid = (z0 + z1) / 2;
  s.std.at(chain(translate(0, y + R, z0), rotX(Math.PI / 2)), (g) => {
    g.use(M.GLAZE, 0.9).tint(o.tint || GLAZE.celadon);
    g.lathe(
      [
        [R, 0],
        [R, L],
      ],
      { seg: 20, a0: Math.PI * 0.1, a1: Math.PI * 0.9 },
    );
  });
  m.use(M.PANEL)
    .tint('#6a6c6c')
    .box(-R * 0.95, y - 0.1, z0, R * 0.95, y + 0.35, z1);
  for (let z = z0; z <= z1 + 0.1; z += 3)
    m.at(chain(translate(0, y + R, z), rotX(Math.PI / 2)), (g) =>
      g
        .use(M.STEEL, 1.3)
        .tint('#7a6c54')
        .lathe(
          [
            [R - 0.06, -0.12],
            [R + 0.14, -0.12],
            [R + 0.14, 0.12],
            [R - 0.06, 0.12],
          ],
          { seg: 24 },
        ),
    );
  for (const sg of [-1, 1]) {
    s.lit
      .use(M.PLAIN, 0.3)
      .tint(colorOf(o.light || 'ivory'), 2.6)
      .box(sg * R * 0.98 - 0.02, y + 0.9, z0, sg * R * 0.98 + 0.02, y + 2.5, z1, 'yYzZ');
    m.use(M.STEEL, 1.4).tint('#5a5248');
    for (let z = z0; z < z1; z += 1.5)
      m.box(sg * R * 0.99 - 0.05, y + 0.85, z, sg * R * 0.99 + 0.05, y + 2.55, z + 0.08);
  }
  s.light({
    type: T_TUBE,
    pos: [0, y + 1.6, mid],
    axis: [0, 0, L * 0.45],
    color: scale(LIGHT[o.light || 'ivory'], 60),
    range: 16,
    halo: 0.4,
  });
}

/** Pipes along a wall: n of them from (x0) to (x1) at height y, with brackets and a drop now and then. */
export function pipes(s, r, x0, x1, y, z, n = 3) {
  const m = s.std;
  for (let i = 0; i < n; i++) {
    const q = r.range(0.06, 0.16),
      yy = y + i * 0.38;
    m.use(r.pick([M.STEEL, M.RUST, M.PLAIN]), 1.2).tint(r.pick(['#8a8478', '#7a5a44', '#5a6a68', '#9a8a6a']));
    m.cyl([x0, yy, z + q], [x1, yy, z + q], q, q, 8, 0);
    if (r.chance(0.5)) {
      const x = r.range(x0, x1);
      m.cyl([x, yy, z + q], [x, yy - 2.6, z + q], q * 0.8, q * 0.8, 7, 0);
    }
  }
  m.use(M.RUST).tint('#8a7a70');
  for (let x = x0 + 0.5; x < x1; x += 2.6) m.box(x - 0.04, y - 0.2, z, x + 0.04, y + n * 0.38, z + 0.36, 'z');
}

/** Cables slung between two points, sagging. */
export function cable(m, a, b, sag, r = 0.02, seg = 10) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  m.tube(p, r, 4, { caps: false });
  return p;
}

/** A tower crane of the harbour, jib along +z. */
export function crane(s, h, jib, tint = '#c06a34') {
  const m = s.std,
    leg = 0.32;
  m.use(M.RUST, 0.9).tint(tint);
  for (const [a, b] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ])
    m.cyl([a * 2.6, 0, b * 2.6], [a * 1.2, h, b * 1.2], leg, leg * 0.7, 6, 0);
  for (let y = 0; y < h - 2; y += h / 7)
    for (const [a, b, c, d] of [
      [1, 1, 1, -1],
      [1, -1, -1, -1],
      [-1, -1, -1, 1],
      [-1, 1, 1, 1],
    ]) {
      const f = (q) => 2.6 - (1.4 * q) / h;
      m.cyl([a * f(y), y, b * f(y)], [c * f(y + h / 7), y + h / 7, d * f(y + h / 7)], 0.11, 0.11, 5, 0);
    }
  m.use(M.PANEL)
    .tint(tint)
    .cube(0, h + 1.3, 0, 3.4, 2.6, 4.6);
  s.lit
    .use(M.PLAIN, 0.3)
    .tint(colorOf('apricot'), 5)
    .box(-1.4, h + 0.9, 2.31, 1.4, h + 2.0, 2.34);
  m.use(M.RUST, 0.9).tint(tint);
  for (const x of [-0.9, 0.9]) {
    m.cyl([x, h + 2.4, -jib * 0.3], [x, h + 3.2, jib], 0.16, 0.12, 5);
    m.cyl([0, h + 5.2, 0], [x, h + 3.2, jib], 0.06, 0.06, 4, 0);
  }
  m.cyl([0, h + 5.2, -jib * 0.2], [0, h + 4.4, jib * 0.98], 0.14, 0.1, 5);
  for (let i = 0; i < 14; i++) {
    const z0 = (i / 14) * jib,
      z1 = ((i + 1) / 14) * jib;
    m.cyl([i & 1 ? 0.9 : -0.9, h + 2.7, z0], [0, h + 5, z1], 0.06, 0.06, 4, 0);
    m.cyl([i & 1 ? -0.9 : 0.9, h + 2.7, z0], [0, h + 5, z1], 0.06, 0.06, 4, 0);
  }
  m.use(M.CAST)
    .tint('#8a8880')
    .cube(0, h + 1.8, -jib * 0.28, 3, 2.4, 3);
  m.use(M.STEEL).tint('#333');
  m.cyl([0, h + 2.8, jib * 0.8], [0, h * 0.45, jib * 0.8], 0.04, 0.04, 4, 0);
  s.lit
    .use(M.PLAIN)
    .tint(colorOf('coral'), 50)
    .sphere([0, h + 3.8, jib], 0.25, 6, 4);
  s.light({ type: T_POINT, pos: [0, h + 3.8, jib], color: scale(LIGHT.coral, 40), range: 20, halo: 1.4 });
}

export {
  F_METAL,
  F_COAT,
  F_CLOTH,
  F_WET,
  Mesh,
  M,
  ART,
  rotY,
  rotX,
  rotZ,
  chain,
  translate,
  place,
  scaleM,
  scale,
  srgb,
};
