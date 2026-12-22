// The city's traffic. Everything on wheels here is sealed against spray: skirts, rubbing strakes, round lamps like
// floats, ribs pressed into the roofs. Bodies are sculpted (engine/shell.js) from a side view, a plan and a slope;
// glass, seams and lamps lie on that skin. The paint is chosen when a car is drawn (magenta in the mesh).

import { Mesh, GpuMesh, F_COAT } from '../engine/mesh.js';
import { Shell, poly2, smax } from '../engine/shell.js';
import { M, ART } from './materials.js';
import { translate, rotX, rotY, rotZ, chain, TAU, lerp, smooth } from '../engine/math.js';

const PAINT = '#ff00ff',
  DARK = '#0b0f12';

/** The kinds. side: outline [z, y]; belt: height above which the sides lean in; lean: by how much a metre. */
const KIND = {
  saloon: {
    L: 4.72,
    W: 1.88,
    H: 1.42,
    r: 0.335,
    f: 1.42,
    b: -1.4,
    belt: 0.86,
    lean: 0.52,
    nose: 0.17,
    tail: 0.1,
    fy: 0.64,
    ry: 0.72,
    side: [
      [-2.24, 0.34],
      [2.22, 0.32],
      [2.27, 0.5],
      [2.2, 0.68],
      [1.98, 0.76],
      [1.08, 0.86],
      [0.84, 0.9],
      [0.16, 1.32],
      [-0.1, 1.355],
      [-0.72, 1.345],
      [-1.42, 0.98],
      [-1.52, 0.95],
      [-2.12, 0.9],
      [-2.26, 0.74],
    ],
    glass: [
      [0.84, 0.955],
      [0.2, 1.315],
      [-0.72, 1.32],
      [-1.3, 0.995],
    ],
    post: [-0.26],
    ws: [
      [0.63, 0.955],
      [0.5, 1.31],
    ],
    bw: [
      [0.6, 1.02],
      [0.48, 1.31],
    ],
    doors: [0.86, -0.26, -1.08],
  },
  coupe: {
    L: 4.52,
    W: 1.94,
    H: 1.17,
    r: 0.345,
    f: 1.34,
    b: -1.34,
    belt: 0.76,
    lean: 0.62,
    nose: 0.2,
    tail: 0.12,
    fy: 0.55,
    ry: 0.7,
    side: [
      [-2.14, 0.32],
      [2.14, 0.27],
      [2.19, 0.42],
      [2.04, 0.62],
      [1.4, 0.79],
      [0.8, 0.82],
      [-0.02, 1.075],
      [-0.34, 1.1],
      [-0.86, 1.06],
      [-1.86, 0.85],
      [-2.12, 0.86],
      [-2.17, 0.66],
    ],
    glass: [
      [0.72, 0.85],
      [0.0, 1.05],
      [-0.72, 1.045],
      [-1.18, 0.9],
    ],
    post: [],
    ws: [
      [0.64, 0.845],
      [0.5, 1.055],
    ],
    bw: [
      [0.6, 0.92],
      [0.46, 1.05],
    ],
    doors: [0.7, -0.62],
  },
  van: {
    L: 4.62,
    W: 1.92,
    H: 1.96,
    r: 0.335,
    f: 1.46,
    b: -1.36,
    belt: 1.02,
    lean: 0.17,
    nose: 0.13,
    tail: 0.04,
    fy: 0.76,
    ry: 0.92,
    side: [
      [-2.2, 0.36],
      [2.18, 0.33],
      [2.23, 0.55],
      [2.16, 0.84],
      [1.98, 0.96],
      [1.66, 1.04],
      [0.92, 1.8],
      [0.62, 1.885],
      [-0.6, 1.9],
      [-2.02, 1.86],
      [-2.18, 1.7],
      [-2.24, 0.9],
    ],
    glass: [
      [1.42, 1.12],
      [0.84, 1.74],
      [0.26, 1.76],
      [0.26, 1.12],
    ],
    post: [],
    ws: [
      [0.72, 1.12],
      [0.64, 1.76],
    ],
    bw: [
      [0.62, 1.22],
      [0.58, 1.72],
    ],
    doors: [1.38, 0.2, -0.92],
    port: [-0.62, 1.44, 0.23],
  },
  cab: {
    L: 4.36,
    W: 1.84,
    H: 1.62,
    r: 0.325,
    f: 1.34,
    b: -1.28,
    belt: 0.92,
    lean: 0.34,
    nose: 0.15,
    tail: 0.1,
    fy: 0.7,
    ry: 0.8,
    side: [
      [-2.06, 0.34],
      [2.04, 0.32],
      [2.09, 0.52],
      [2.0, 0.74],
      [1.72, 0.84],
      [1.3, 0.92],
      [0.74, 1.46],
      [0.44, 1.54],
      [-0.8, 1.55],
      [-1.42, 1.4],
      [-1.86, 0.98],
      [-2.04, 0.9],
      [-2.1, 0.74],
    ],
    glass: [
      [1.1, 0.99],
      [0.66, 1.42],
      [-0.8, 1.46],
      [-1.36, 1.02],
    ],
    post: [-0.1],
    ws: [
      [0.66, 0.99],
      [0.58, 1.44],
    ],
    bw: [
      [0.62, 1.05],
      [0.52, 1.42],
    ],
    doors: [1.1, -0.1, -1.02],
  },
  hauler: {
    L: 9.2,
    W: 2.46,
    H: 3.32,
    r: 0.5,
    f: 3.36,
    b: -2.5,
    belt: 1.7,
    lean: 0.1,
    nose: 0.13,
    tail: 0.02,
    fy: 0.98,
    ry: 0.7,
    z0: 2.36,
    side: [
      [2.44, 0.6],
      [4.44, 0.56],
      [4.5, 0.9],
      [4.46, 1.62],
      [4.12, 2.72],
      [3.86, 3.02],
      [2.62, 3.1],
      [2.44, 2.92],
    ],
    glass: [
      [4.02, 1.78],
      [3.8, 2.62],
      [2.9, 2.62],
      [2.9, 1.78],
    ],
    post: [],
    ws: [
      [1.02, 1.8],
      [0.94, 2.66],
    ],
    bw: null,
    doors: [2.8, 4.06],
  },
};

function wheel(m, x, z, r, w) {
  const sg = Math.sign(x);
  m.at(chain(translate(x, r, z), rotZ(-Math.PI / 2)), (g) => {
    g.use(M.RUBBER)
      .tint('#8a857e')
      .lathe(
        [
          [r * 0.66, -w / 2],
          [r * 0.93, -w / 2],
          [r, -w * 0.36],
          [r, w * 0.36],
          [r * 0.93, w / 2],
          [r * 0.66, w / 2],
        ],
        { seg: 22, crease: 0.9 },
      );
    g.use(M.STEEL, 1.1).tint('#a8a298');
    const d = [
      [r * 0.67, w * 0.42],
      [r * 0.62, w * 0.26],
      [r * 0.3, w * 0.34],
      [r * 0.12, w * 0.4],
      [0.001, w * 0.4],
    ].map(([a, b]) => [a, b * sg]);
    g.lathe(sg > 0 ? d : d.reverse(), { seg: 22, crease: 0.7 });
    g.use(M.PLAIN).tint('#121316');
    for (let i = 0; i < 6; i++)
      g.at(chain(rotY((i / 6) * TAU), translate(r * 0.46, sg * w * 0.3, 0)), (q) =>
        q.cube(0, 0, 0, r * 0.18, 0.02, r * 0.13),
      );
  });
}
const label = (m, a, mat, w, tint, glow) =>
  m.at(mat, (g) => {
    const h = w / a.aspect,
      was = g.mat;
    g.mat = { layer: ART + a.page, rough: 1, flags: 0, uv: 1 };
    g.tint(tint, glow).quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], {
      uv: [
        [a.u0, a.v0],
        [a.u1, a.v0],
        [a.u1, a.v1],
        [a.u0, a.v1],
      ],
    });
    g.mat = was;
  });

function carMesh(kind, A, fine = 1) {
  const D = KIND[kind],
    m = new Mesh(32768, 98304),
    h = D.W / 2,
    z0 = kind === 'hauler' ? D.z0 : -D.L / 2,
    z1 = D.L / 2,
    big = kind === 'hauler';
  const side = poly2(D.side),
    rr = 0.055,
    mid = (z0 + z1) / 2,
    half = (z1 - z0) / 2;
  const width = (y, z) => {
    const t = (z - mid) / half;
    return (
      h -
      0.02 -
      D.nose * smooth(0.45, 1.02, t) ** 1.6 * h -
      D.tail * smooth(0.5, 1.02, -t) ** 1.8 * h -
      Math.max(0, y - D.belt) * D.lean -
      Math.max(0, 0.52 - y) * 0.16 +
      0.018 * Math.exp(-(((y - D.belt * 0.8) / 0.07) ** 2))
    );
  };
  const arch = (y, z, f) => Math.hypot(z - f, y - D.r - 0.005) - (D.r + (kind === 'coupe' ? 0.045 : 0.065));
  const f = (x, y, z) => {
    let d = smax(side(z, y) - rr, Math.abs(x) - width(y, z), 0.16);
    const deep = h - 0.34 - Math.abs(x);
    for (const a of big ? [D.f] : [D.f, D.b]) d = smax(d, -Math.max(arch(y, z, a), deep), 0.035);
    // flares over the wheels
    return d;
  };
  const S = new Shell(f, [-h - 0.05, 0.2, z0 - 0.06], [h + 0.05, D.H + 0.06, z1 + 0.06]);
  m.use(M.PLAIN, 0.6, F_COAT).tint(PAINT);
  S.skin(m, (big ? 0.075 : 0.052) / fine);
  const L = [-1, 0, 0],
    Rt = [1, 0, 0],
    B = [0, 0, -1],
    F = [0, 0, 1],
    out = h + 0.4;

  // glass
  const glass = () => m.use(M.PLAIN, 0.1, F_COAT).tint(DARK);
  const g = D.glass,
    cut = [g[0][0], ...D.post, g[3][0]];
  for (const sg of [-1, 1]) {
    // the side window, split at the posts: lines from its foot to its top
    const at = (z, top) => {
      // height of the glass's upper or lower edge above a place
      const e = top ? [g[0], g[1], g[2], g[3]] : [g[0], g[3]];
      for (let i = 0; i + 1 < e.length; i++) {
        const [a, b] = [e[i], e[i + 1]];
        if (z <= Math.max(a[0], b[0]) && z >= Math.min(a[0], b[0])) {
          if (Math.abs(a[0] - b[0]) < 1e-6) continue;
          return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0]));
        }
      }
      return e[e.length - 1][1];
    };
    glass();
    for (let i = 0; i + 1 < cut.length; i++) {
      const a = cut[i] - (i ? 0.045 : 0.03),
        b = cut[i + 1] + (i + 2 < cut.length ? 0.045 : 0.03),
        n = 12,
        base = m.n,
        nv = 4;
      for (let k = 0; k <= n; k++)
        for (let v = 0; v <= nv; v++) {
          const z = lerp(a, b, k / n),
            y = lerp(at(z, false) + 0.012, Math.max(at(z, false) + 0.014, at(z, true) - 0.028), v / nv),
            q = S.hit([sg * out, y, z], sg > 0 ? L : Rt, 0.005);
          m.vert(q.p, q.n, z, y);
        }
      for (let k = 0; k < n; k++)
        for (let v = 0; v < nv; v++) {
          const q = base + k * (nv + 1) + v;
          if (sg > 0) {
            m.tri(q, q + nv + 1, q + nv + 2);
            m.tri(q, q + nv + 2, q + 1);
          } else {
            m.tri(q, q + nv + 2, q + nv + 1);
            m.tri(q, q + 1, q + nv + 2);
          }
        }
    }
    // door seams, handles, a strake of rubber along the flank
    m.use(M.PLAIN, 1).tint('#0b0c0e');
    const d = sg > 0 ? L : Rt;
    for (const z of D.doors) {
      const p = [];
      for (let i = 0; i <= 8; i++) p.push([sg * out, lerp(big ? 0.72 : 0.36, big ? 2.9 : D.belt + 0.03, i / 8), z]);
      S.line(m, p, d, 0.009);
    }
    {
      const p = [];
      for (let i = 0; i <= 10; i++)
        p.push([sg * out, big ? 0.72 : 0.36, lerp(D.doors[0], D.doors[D.doors.length - 1], i / 10)]);
      S.line(m, p, d, 0.009);
    }
    m.use(M.RUBBER).tint('#5a564f');
    {
      const p = [];
      for (let i = 0; i <= 26; i++) p.push([sg * out, D.belt * 0.62, lerp(z1 - 0.62, z0 + 0.3, i / 26)]);
      if (!big) S.line(m, p, d, 0.055, { up: 0.012 });
    }
    m.use(M.STEEL, 0.8).tint('#b8a888');
    for (let i = 0; i + 1 < D.doors.length; i++) {
      const q = S.hit([sg * out, D.belt - 0.055, D.doors[i + 1] + 0.16], d, 0.014);
      m.bev(q.p[0], q.p[1], q.p[2], 0.018, 0.022, 0.13, 0.006);
    }
    if (D.port) {
      const [z, y, r] = D.port,
        q = S.hit([sg * out, y, z], d, 0.004);
      m.at(chain(translate(...q.p), rotZ(-Math.PI / 2 + sg * 0.16)), (k) => {
        k.use(M.STEEL, 0.9).tint('#b8a888');
        const e = [
          [r, -0.03],
          [r + 0.045, -0.012],
          [r + 0.04, 0.018],
          [r, 0.014],
        ].map(([a, b]) => [a, b * sg]);
        k.lathe(sg > 0 ? e : e.reverse(), { seg: 26, crease: 0.8 });
        glass();
        const c = [
          [r + 0.004, 0.006 * sg],
          [0.001, 0.01 * sg],
        ];
        k.lathe(sg > 0 ? c : c.reverse(), { seg: 26 });
      });
    }
  }
  // windscreen and back window
  glass();
  const scr = (w, z, d) => {
    const [a, b] = w,
      s = d[2];
    S.sheet(
      m,
      s < 0
        ? [
            [-a[0], a[1], z],
            [a[0], a[1], z],
            [b[0], b[1], z],
            [-b[0], b[1], z],
          ]
        : [
            [a[0], a[1], z],
            [-a[0], a[1], z],
            [-b[0], b[1], z],
            [b[0], b[1], z],
          ],
      d,
      10,
      6,
      { round: 0.12 },
    );
  };
  scr(D.ws, z1 + 0.4, B);
  if (D.bw) scr(D.bw, z0 - 0.4, F);
  m.use(M.PLAIN, 1).tint('#0b0c0e');
  for (const sg of [-1, 1]) {
    const w = D.ws[0],
      p = [];
    for (let i = 0; i <= 6; i++) p.push([sg * 0.06 + (sg * w[0] * 0.8 * i) / 6, w[1] + 0.03 + i * 0.012, z1 + 0.4]);
    S.line(m, p, B, 0.014, { up: 0.013 });
  }
  if (!big) {
    // seams of bonnet and boot, ribs pressed into the roof
    const down = [0, -1, 0],
      za = D.side.find((p) => p[0] < z1 - 0.35)[0] + 0.02;
    for (const sg of [-1, 1]) {
      m.use(M.PLAIN, 1).tint('#0b0c0e');
      const p = [];
      for (let i = 0; i <= 8; i++) p.push([sg * lerp(h * 0.62, h * 0.7, i / 8), 2.6, lerp(za, g[0][0] + 0.1, i / 8)]);
      S.line(m, p, down, 0.008);
    }
    m.use(M.PLAIN, 0.6, F_COAT).tint(PAINT);
    for (const x of [-0.34, -0.17, 0, 0.17, 0.34]) {
      const p = [];
      for (let i = 0; i <= 8; i++) p.push([x, 2.6, lerp(g[1][0] - 0.12, g[2][0] + 0.1, i / 8)]);
      S.line(m, p, down, 0.05, { up: 0.012 });
    }
    // sills and bumpers of rubber
    m.use(M.RUBBER).tint('#57534d');
    for (const sg of [-1, 1]) m.bev(sg * (h - 0.085), 0.285, (D.f + D.b) / 2, 0.09, 0.11, D.f - D.b - 0.9, 0.03);
    S.sheet(
      m,
      [
        [-h * 0.84, 0.33, z1 + 0.4],
        [h * 0.84, 0.33, z1 + 0.4],
        [h * 0.84, 0.47, z1 + 0.4],
        [-h * 0.84, 0.47, z1 + 0.4],
      ],
      B,
      14,
      2,
      { up: 0.03 },
    );
    S.sheet(
      m,
      [
        [h * 0.88, 0.35, z0 - 0.4],
        [-h * 0.88, 0.35, z0 - 0.4],
        [-h * 0.88, 0.52, z0 - 0.4],
        [h * 0.88, 0.52, z0 - 0.4],
      ],
      F,
      14,
      2,
      { up: 0.032 },
    );
    // the mouth, with a thin line of light over it
    m.use(M.GRATE, 1).tint('#2c2e31');
    S.sheet(
      m,
      [
        [-0.3, 0.5, z1 + 0.4],
        [0.3, 0.5, z1 + 0.4],
        [0.27, 0.59, z1 + 0.4],
        [-0.27, 0.59, z1 + 0.4],
      ],
      B,
      8,
      2,
      { w: 0.6, h: 0.1 },
    );
    m.use(M.PLAIN).tint('#fff0d8', 1.6);
    {
      const p = [];
      for (let i = 0; i <= 10; i++) p.push([lerp(-h * 0.52, h * 0.52, i / 10), D.fy + 0.02, z1 + 0.4]);
      S.line(m, p, B, 0.012, { up: 0.006 });
    }
  } else {
    // a container of corrugated sheet on a frame; its doors, the forwarder's name
    const c0 = -4.6,
      c1 = 2.16;
    m.use(M.CORR, 1).tint(PAINT).box(-h, 0.98, c0, h, 3.32, c1, 'yZz');
    m.use(M.PANEL).tint(PAINT).box(-h, 0.98, c0, h, 3.32, c1, 'xXyY');
    m.use(M.PANEL).tint('#77736a');
    for (const x of [-h, h]) for (const z of [c0, c1]) m.cube(x, 2.15, z, 0.14, 2.42, 0.14);
    for (const y of [0.98, 3.32]) for (const x of [-h, h]) m.cube(x, y, (c0 + c1) / 2, 0.12, 0.12, c1 - c0);
    m.use(M.STEEL, 1.4).tint('#4a4a4a');
    for (const sx of [-0.8, -0.3, 0.3, 0.8]) m.cyl([sx, 1.05, c0 - 0.05], [sx, 3.25, c0 - 0.05], 0.022, 0.022, 6);
    m.box(-0.5, 0.7, c0, 0.5, 0.96, 2.5);
    m.use(M.RUBBER)
      .tint('#4a4844')
      .bev(0, 0.52, c0 + 0.06, D.W * 0.94, 0.17, 0.13, 0.03);
    label(m, A['ad.heron'], chain(translate(h + 0.045, 2.2, -1.2), rotY(Math.PI / 2)), 4.0, '#d8d0c0', 0);
    label(m, A['ad.heron'], chain(translate(-h - 0.045, 2.2, -1.2), rotY(-Math.PI / 2)), 4.0, '#d8d0c0', 0);
    m.use(M.RUBBER).tint('#4a4844');
    for (const sg of [-1, 1]) m.box(sg * (h - 0.06) - 0.03, 0.42, -1.4, sg * (h - 0.06) + 0.03, 0.96, 1.95);
    for (const sg of [-1, 1]) wheel(m, sg * (h - 0.2), -3.62, D.r, 0.34);
    m.use(M.STEEL, 1).tint('#8a8478');
    for (const sg of [-1, 1]) m.cyl([sg * 0.98, 0.9, 2.3], [sg * 0.98, 3.7, 2.3], 0.075, 0.075, 10);
  }
  // wells and wheels
  for (const z of [D.f, D.b])
    for (const sg of [-1, 1]) {
      m.use(M.PLAIN).tint('#0a0b0c');
      if (!(big && z === D.b))
        m.at(chain(translate(sg * (h - 0.36), D.r, z), rotZ(-Math.PI / 2)), (q) =>
          q.lathe(
            [
              [0.001, -0.05],
              [D.r + 0.06, -0.05],
              [D.r + 0.06, 0.05],
              [0.001, 0.05],
            ],
            { seg: 18 },
          ),
        );
      wheel(m, sg * (h - (big ? 0.2 : 0.145)), z, D.r, big ? 0.34 : 0.215);
    }
  // lamps lie on the skin
  const fx = h * (kind === 'coupe' ? 0.68 : big ? 0.76 : 0.66),
    lampR = big ? 0.1 : 0.072;
  let fz = z1;
  for (const sg of [-1, 1]) {
    for (const k of kind === 'coupe' || kind === 'van' ? [0, 0.165] : [0]) {
      const q = S.hit([sg * (fx - k), D.fy, z1 + 0.4], B, -0.02);
      fz = q.p[2];
      m.use(M.STEEL, 0.9)
        .tint('#b8a888')
        .at(chain(translate(...q.p), rotX(Math.PI / 2)), (e) =>
          e.lathe(
            [
              [lampR * 0.8, -0.03],
              [lampR * 1.25, 0.0],
              [lampR * 1.2, 0.03],
              [lampR, 0.036],
            ],
            { seg: 18, crease: 0.8 },
          ),
        );
      m.use(M.PLAIN, 0.3, F_COAT)
        .tint('#fff0d8', 30)
        .sphere([q.p[0], q.p[1], q.p[2] + 0.002], lampR, 14, 9);
    }
    const a = S.hit([sg * out, D.fy - 0.07, z1 - 0.34], sg > 0 ? L : Rt, 0.0);
    m.use(M.PLAIN, 0.4, F_COAT).tint('#ff9a3a', 3).sphere(a.p, 0.026, 8, 6, [0.6, 1, 1.8]);
    // mirrors
    const my = big ? 2.3 : D.belt + 0.1,
      mz = big ? 4.25 : g[0][0] - 0.1,
      mq = S.hit([sg * out, my, mz], sg > 0 ? L : Rt, 0);
    m.use(M.PLAIN, 0.6, F_COAT)
      .tint(PAINT)
      .sphere([mq.p[0] + sg * 0.15, my + 0.02, mz + 0.02], 0.078, 12, 8, [1, big ? 1.7 : 0.75, 0.62]);
    m.use(M.PLAIN)
      .tint('#1d1e21')
      .cyl(mq.p, [mq.p[0] + sg * 0.11, my, mz + 0.02], 0.014, 0.014, 5);
  }
  const back = big ? -4.6 : z0;
  const rear = (x, y) => (big ? [x, y, back - 0.05] : S.hit([x, y, z0 - 0.4], F, 0.004).p);
  m.use(M.PLAIN, 0.4, F_COAT);
  for (const sg of [-1, 1]) {
    if (kind === 'saloon' || big) {
      m.tint('#ff2a18', 13);
      if (big) m.bev(sg * h * 0.62, D.ry, back - 0.03, h * 0.46, 0.07, 0.06, 0.02);
      else
        S.sheet(
          m,
          [
            [sg * h * 0.62 + 0.27, D.ry - 0.03, z0 - 0.4],
            [sg * h * 0.62 - 0.27, D.ry - 0.03, z0 - 0.4],
            [sg * h * 0.62 - 0.27, D.ry + 0.03, z0 - 0.4],
            [sg * h * 0.62 + 0.27, D.ry + 0.03, z0 - 0.4],
          ],
          F,
          8,
          2,
          { up: 0.012, round: 0.4 },
        );
    } else if (kind !== 'coupe')
      for (const k of [0, 0.145]) {
        const p = rear(sg * h * 0.76, D.ry + k);
        m.tint('#ff2a18', 14).sphere(p, 0.052, 12, 8);
        m.use(M.STEEL, 0.9)
          .tint('#b8a888')
          .at(chain(translate(...p), rotX(-Math.PI / 2)), (e) =>
            e.lathe(
              [
                [0.045, -0.02],
                [0.068, 0.0],
                [0.064, 0.022],
                [0.054, 0.026],
              ],
              { seg: 16 },
            ),
          );
        m.use(M.PLAIN, 0.4, F_COAT);
      }
  }
  if (kind === 'coupe') {
    m.tint('#ff2a18', 13);
    const p = [];
    for (let i = 0; i <= 16; i++) p.push([lerp(h * 0.84, -h * 0.84, i / 16), D.ry, z0 - 0.4]);
    S.line(m, p, F, 0.03, { up: 0.01 });
  }
  {
    const p = rear(0, big ? 0.72 : D.ry - 0.14);
    label(m, A.plate2, chain(translate(p[0], p[1], p[2] - 0.016), rotY(Math.PI)), 0.36, '#ffffff', 0.35);
  }
  if (kind === 'cab') {
    m.use(M.PLAIN, 0.4, F_COAT)
      .tint('#7df0dc', 9)
      .sphere([0, D.H + 0.1, -0.15], 0.13, 16, 10, [1.5, 0.8, 0.8]);
    m.use(M.STEEL)
      .tint('#b8a888')
      .bev(0, D.H + 0.005, -0.15, 0.36, 0.04, 0.2, 0.01);
  }
  if (kind === 'van') {
    m.use(M.STEEL, 1.3).tint('#6a665c');
    for (const sg of [-1, 1])
      m.tube(
        [
          [sg * 0.6, 1.93, -1.75],
          [sg * 0.6, 2.03, -1.65],
          [sg * 0.6, 2.03, 0.35],
          [sg * 0.6, 1.93, 0.45],
        ],
        0.018,
        6,
      );
    for (let i = 0; i < 4; i++) m.cyl([-0.6, 2.03, -1.5 + i * 0.55], [0.6, 2.03, -1.5 + i * 0.55], 0.014, 0.014, 5);
    m.use(M.OILSKIN).tint('#8a7a5a').bev(0.05, 2.13, -0.85, 0.85, 0.19, 1.2, 0.08);
  }
  return {
    mesh: m,
    L: D.L,
    W: D.W,
    H: D.H,
    front: [
      [fx, D.fy, fz + 0.12],
      [-fx, D.fy, fz + 0.12],
    ],
    rear: [0, D.ry, back - 0.08],
  };
}

/** A few boxes with the same lamps, for far away. */
function farMesh(c) {
  const m = new Mesh(512, 1536),
    h = c.W / 2,
    z0 = -c.L / 2,
    z1 = c.L / 2,
    H = c.H,
    tall = H > 3;
  m.use(M.PLAIN, 0.6, F_COAT)
    .tint(PAINT)
    .bev(0, tall ? 2.0 : 0.62, 0, c.W, tall ? 2.6 : 0.62, c.L - 0.06, 0.12);
  if (!tall)
    (m
      .use(M.PLAIN, 0.15, F_COAT)
      .tint('#0d1114')
      .bev(0, H - 0.28, -0.25, c.W * 0.8, 0.52, c.L * 0.46, 0.14),
      m
        .use(M.PLAIN, 0.6, F_COAT)
        .tint(PAINT)
        .bev(0, H - 0.01, -0.3, c.W * 0.7, 0.05, c.L * 0.32, 0.02));
  m.use(M.PLAIN)
    .tint('#0c0d0f')
    .box(-h * 0.96, 0.05, z0 + 0.5, h * 0.96, 0.4, z1 - 0.5);
  for (const sg of [-1, 1]) {
    m.use(M.PLAIN)
      .tint('#fff0d8', 34)
      .cube(sg * c.front[0][0], c.front[0][1], z1, 0.15, 0.13, 0.05);
    m.use(M.PLAIN)
      .tint('#ff2a18', 15)
      .cube(sg * h * 0.66, c.rear[1], z0, h * 0.5, 0.07, 0.05);
  }
  return m;
}

export const KINDS = ['saloon', 'van', 'coupe', 'cab', 'hauler'];
export const PAINTS = [
  '#6f1f1a',
  '#cfc7b4',
  '#1f2a33',
  '#2f4a5c',
  '#8a8f90',
  '#b98a3a',
  '#3c4a40',
  '#57303f',
  '#a8482c',
  '#e2dccb',
  '#15171a',
  '#5a6a72',
];

export function buildCars(ctx, book, fine = 1, kinds = KINDS) {
  const out = {};
  for (const k of kinds) {
    const c = carMesh(k, book.a, fine);
    out[k] = {
      near: new GpuMesh(ctx, c.mesh),
      far: new GpuMesh(ctx, farMesh(c)),
      tris: Math.round(c.mesh.ni / 3),
      L: c.L,
      W: c.W,
      H: c.H,
      front: c.front,
      rear: c.rear,
    };
  }
  return out;
}
