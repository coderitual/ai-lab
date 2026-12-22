// The couriers' bike, a Petrel: a small boat's hull hung between two covered wheels, a ceramic motor with cooling
// ribs under it, a glass float for a head lamp, and the drybox on its tail. All its measures are in SPEC, which the
// physics, the rider's pose, the cameras and the lamps read too.
//
// The bike stands on y = 0 at the origin, nose towards +z; its left is +x.

import { Mesh, GpuMesh, F_COAT, F_METAL } from '../engine/mesh.js';
import { M, ART } from './materials.js';
import { translate, rotX, rotY, rotZ, chain, TAU, lerp, scaleM } from '../engine/math.js';

export const SPEC = {
  wheelbase: 1.56,
  front: 0.8,
  rear: -0.76,
  radius: 0.335,
  tyreF: 0.13,
  tyreR: 0.19,
  rake: 0.46, // of the fork, from upright
  headTop: [0, 0.98, 0.44], // where the steering turns
  lamp: [0, 0.83, 0.76],
  tail: [0, 0.83, -1.03],
  gripL: [0.335, 1.045, 0.36],
  pegL: [0.225, 0.36, -0.1],
  seat: [0, 0.8, -0.3],
  length: 2.2,
  height: 1.15,
};

export const PAINT = { hull: '#d9cdb2', low: '#7a2a20', trim: '#b89a62', dark: '#24262a' };

const lath = (m, prof, o) => m.at(rotZ(-Math.PI / 2), (g) => g.lathe(prof, o)); // turned about x

/** A wheel standing at the origin, axle along x. */
function wheel(w, r = SPEC.radius) {
  const m = new Mesh(4096, 12288),
    h = w / 2,
    tr = 0.085;
  const p = [];
  for (let i = 0; i <= 14; i++) {
    const a = -1.25 + (i / 14) * 2.5;
    p.push([r - tr * 0.9 + Math.cos(a) * tr * 0.9, Math.sin(a) * h * 1.04]);
  }
  m.use(M.RUBBER, 1).tint('#8f8a84');
  lath(m, [[r - 0.105, -h * 0.72], ...p, [r - 0.105, h * 0.72]], { seg: 44, crease: 1.0 });
  // grooves across the tread
  m.use(M.RUBBER, 1).tint('#2a2826');
  for (let i = 0; i < 40; i++)
    for (const sg of [-1, 1])
      m.at(
        chain(rotX((i / 40) * TAU + (sg > 0 ? 0.08 : 0)), translate(sg * h * 0.42, r - 0.004, 0), rotY(sg * 0.6)),
        (g) => g.cube(0, 0, 0, h * 0.72, 0.01, 0.013, 'y'),
      );
  // rim and dish of thrown bronze, a ring of light let into it
  m.use(M.STEEL, 1.1).tint(PAINT.trim);
  for (const sg of [-1, 1]) {
    lath(
      m,
      sg > 0
        ? [
            [r - 0.1, h * 0.7],
            [r - 0.118, h * 0.74],
            [r - 0.135, h * 0.62],
          ]
        : [
            [r - 0.135, -h * 0.62],
            [r - 0.118, -h * 0.74],
            [r - 0.1, -h * 0.7],
          ],
      { seg: 44 },
    );
    const d = [
      [r - 0.135, h * 0.6],
      [r - 0.16, h * 0.42],
      [0.105, h * 0.62],
      [0.085, h * 0.8],
      [0.03, h * 0.86],
      [0.001, h * 0.86],
    ].map(([a, b]) => [a, b * sg]);
    m.use(M.PANEL, 0.9, F_COAT).tint(PAINT.hull);
    lath(m, sg > 0 ? d : d.slice().reverse(), { seg: 40, crease: 0.8 });
    m.use(M.PLAIN).tint('#ffb066', 5);
    const L = [
      [r - 0.152, h * 0.5],
      [r - 0.16, h * 0.455],
    ].map(([a, b]) => [a, b * sg]);
    m.at(translate(sg * 0.004, 0, 0), (g) => lath(g, sg > 0 ? L : L.slice().reverse(), { seg: 40 }));
    m.use(M.PLAIN, 1).tint('#121316');
    for (let i = 0; i < 7; i++)
      m.at(chain(rotX((i / 7) * TAU), translate(sg * h * 0.565, r * 0.43, 0), rotZ(sg * 0.22)), (g) =>
        g.bev(0, 0, 0, 0.018, r * 0.27, 0.034, 0.006),
      );
    m.use(M.STEEL).tint('#77706a');
    for (let i = 0; i < 5; i++)
      m.at(chain(rotX((i / 5) * TAU), translate(sg * h * 0.84, 0.058, 0)), (g) =>
        g.cube(0, 0, 0, 0.02, 0.014, 0.014),
      );
  }
  return m;
}

/** A ring of points: a rounded, slightly keeled section of the hull. n points from the keel round. */
function rib(z, w, y0, y1, o = {}) {
  const p = [],
    n = 20,
    mid = o.mid ?? 0.55,
    top = o.top ?? 0.72,
    keel = o.keel ?? 0.45,
    e = o.e ?? 2.4;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      r = (Math.abs(c) ** e + Math.abs(s) ** e) ** (-1 / e);
    let x = c * r,
      y = s * r;
    x *= y > 0 ? lerp(1, top, y ** 1.4) : lerp(1, keel, (-y) ** 1.3);
    p.push([x * w, lerp(y0, y1, y > 0 ? mid + y * (1 - mid) : mid + y * mid), z]);
  }
  return p;
}

function hull() {
  const m = new Mesh(16384, 49152),
    S = SPEC;
  // the tank and body: one skin from the head to the tail
  m.use(M.PLAIN, 0.72, F_COAT).tint(PAINT.hull);
  const R = [
    rib(0.6, 0.035, 0.8, 0.9),
    rib(0.55, 0.095, 0.72, 0.97),
    rib(0.44, 0.145, 0.66, 1.02, { top: 0.66 }),
    rib(0.28, 0.172, 0.63, 1.03, { top: 0.68 }),
    rib(0.1, 0.178, 0.62, 0.99, { top: 0.72 }),
    rib(-0.06, 0.15, 0.62, 0.9, { top: 0.8 }),
    rib(-0.2, 0.122, 0.63, 0.8, { top: 0.88 }),
    rib(-0.42, 0.128, 0.64, 0.785, { top: 0.9 }),
    rib(-0.62, 0.12, 0.66, 0.8),
    rib(-0.8, 0.092, 0.69, 0.81),
    rib(-0.92, 0.05, 0.72, 0.8),
  ];
  m.loft(R.slice().reverse(), { caps: 3, crease: 0.9 });
  // oxblood below the waterline, a bronze strip along it
  m.use(M.GLAZE, 0.7, F_COAT).tint(PAINT.low);
  m.loft(
    [
      rib(0.5, 0.1, 0.6, 0.74, { mid: 0.7, keel: 0.35 }),
      rib(0.34, 0.158, 0.545, 0.72, { mid: 0.75, keel: 0.35 }),
      rib(0.1, 0.17, 0.52, 0.71, { mid: 0.75, keel: 0.4 }),
      rib(-0.14, 0.142, 0.54, 0.7, { mid: 0.75 }),
      rib(-0.36, 0.115, 0.58, 0.69),
    ].reverse(),
    { caps: 3, crease: 0.9 },
  );
  m.use(M.STEEL, 0.9).tint(PAINT.trim);
  for (const sg of [-1, 1])
    m.tube(
      [
        [0.1, 0.795, 0.54],
        [0.155, 0.775, 0.42],
        [0.182, 0.755, 0.24],
        [0.187, 0.745, 0.08],
        [0.158, 0.735, -0.08],
        [0.132, 0.725, -0.22],
        [0.134, 0.72, -0.44],
        [0.122, 0.735, -0.64],
        [0.085, 0.752, -0.82],
      ].map(([x, y, z]) => [x * sg, y, z]),
      0.0065,
      6,
    );
  // filler, seams, two rows of vents
  m.use(M.STEEL, 0.8).tint(PAINT.trim).cyl([0, 1.015, 0.3], [0, 1.036, 0.302], 0.045, 0.04, 18);
  m.use(M.PLAIN, 1).tint('#141518');
  for (const sg of [-1, 1])
    for (let i = 0; i < 5; i++)
      m.at(
        chain(translate(sg * 0.171, 0.845 - i * 0.006, 0.3 - i * 0.052), rotY(sg * (0.12 - i * 0.03)), rotX(0.5)),
        (g) => g.bev(0, 0, 0, 0.012, 0.075, 0.014, 0.004),
      );
  // the motor: a stack of stoneware ribs, warm in the gaps
  m.at(chain(translate(0, 0.4, 0.02), rotX(0.1)), (g) => {
    g.use(M.PLAIN).tint('#ff7a3a', 3.2);
    lath(
      g,
      [
        [0.001, -0.135],
        [0.115, -0.135],
        [0.115, 0.135],
        [0.001, 0.135],
      ],
      { seg: 22 },
    );
    for (let i = 0; i < 9; i++) {
      const x = -0.148 + i * 0.037;
      g.use(M.GLAZE, 0.8).tint(i % 4 === 0 ? '#5a6a72' : '#33383f');
      lath(
        g,
        [
          [0.1, x - 0.012],
          [0.158, x - 0.01],
          [0.166, x],
          [0.158, x + 0.01],
          [0.1, x + 0.012],
        ],
        { seg: 30, crease: 1.2 },
      );
    }
    for (const sg of [-1, 1]) {
      g.use(M.STEEL, 1).tint('#8a857c');
      const e = [
        [0.13, 0.152],
        [0.12, 0.178],
        [0.07, 0.196],
        [0.001, 0.2],
      ].map(([a, b]) => [a, b * sg]);
      lath(g, sg > 0 ? e : e.reverse(), { seg: 26, crease: 0.5 });
      g.use(M.STEEL).tint('#5a564e');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.cyl(
          [sg * 0.17, Math.cos(a) * 0.1, Math.sin(a) * 0.1],
          [sg * 0.192, Math.cos(a) * 0.1, Math.sin(a) * 0.1],
          0.009,
          0.009,
          6,
          3,
        );
      }
    }
  });
  // frame rails, a cradle under the motor, stays
  m.use(M.STEEL, 1.3).tint('#4a4a4c');
  for (const sg of [-1, 1]) {
    m.tube(
      [
        [0.055, 0.93, 0.47],
        [0.13, 0.7, 0.36],
        [0.175, 0.44, 0.26],
        [0.17, 0.225, 0.14],
        [0.165, 0.21, -0.1],
        [0.15, 0.34, -0.3],
        [0.125, 0.62, -0.4],
      ].map(([x, y, z]) => [x * sg, y, z]),
      0.019,
      9,
    );
    m.cyl([sg * 0.12, 0.66, -0.36], [sg * 0.1, 0.74, -0.86], 0.014, 0.012, 8);
    // pegs, brake lever
    m.use(M.RUBBER)
      .tint('#6a645c')
      .cyl([sg * 0.165, S.pegL[1], S.pegL[2]], [sg * 0.265, S.pegL[1], S.pegL[2]], 0.017, 0.017, 9);
    m.use(M.STEEL, 1.3)
      .tint('#4a4a4c')
      .cyl([sg * 0.15, S.pegL[1], S.pegL[2]], [sg * 0.17, S.pegL[1] + 0.03, S.pegL[2] - 0.06], 0.013, 0.013, 7);
    m.tube(
      [
        [0.19, 0.345, -0.06],
        [0.205, 0.33, 0.05],
        [0.205, 0.345, 0.11],
      ].map(([x, y, z]) => [x * sg, y, z]),
      0.008,
      6,
    );
  }
  // the arm that holds the back wheel, on the left only, and its strut
  m.use(M.PANEL, 0.9).tint('#3a3e44');
  m.loft(
    [
      [-0.1, 0.155, 0.355, 0.075, 0.062],
      [-0.3, 0.175, 0.352, 0.066, 0.05],
      [-0.52, 0.18, 0.34, 0.058, 0.04],
      [-0.72, 0.172, 0.335, 0.062, 0.036],
      [-0.83, 0.165, 0.335, 0.045, 0.028],
    ].map(([z, x, y, h, w]) => {
      const r = [];
      for (let i = 0; i < 12; i++) {
        const a = -(i / 12) * TAU;
        r.push([x + Math.cos(a) * w * 0.6, y + Math.sin(a) * h, z]);
      }
      return r;
    }),
    { caps: 3, crease: 0.9 },
  );
  m.use(M.STEEL, 0.9).tint(PAINT.trim).cyl([0.12, 0.62, -0.34], [0.165, 0.39, -0.56], 0.03, 0.026, 12);
  m.use(M.PLAIN, 0.8).tint('#a8402c');
  for (let i = 0; i < 9; i++) {
    const t = 0.12 + i * 0.085;
    m.at(
      chain(translate(lerp(0.12, 0.165, t), lerp(0.62, 0.39, t), lerp(-0.34, -0.56, t)), rotX(-0.76), rotZ(-0.12)),
      (g) =>
        g.lathe(
          [
            [0.03, -0.006],
            [0.04, 0],
            [0.03, 0.006],
          ],
          { seg: 14 },
        ),
    );
  }
  m.use(M.STEEL).tint('#6a665e');
  lathAt(m, S.rear, S.radius, [
    [0.001, 0.1],
    [0.034, 0.1],
    [0.034, 0.175],
    [0.001, 0.175],
  ]);
  // belt cover on the right
  m.use(M.PANEL, 1).tint('#2c2f34').bev(-0.15, 0.375, -0.4, 0.03, 0.09, 0.62, 0.02);
  // mudguard over the back wheel, held by a stay; plate and its lamp
  m.use(M.PLAIN, 0.8, F_COAT).tint('#2a2c31');
  const guard = [];
  for (let i = 0; i <= 14; i++) {
    const a = -0.35 + (i / 14) * 1.75,
      r = 0.405,
      y = S.radius + Math.cos(a) * r,
      z = S.rear - Math.sin(a) * r,
      ring = [];
    for (const [x, d] of [
      [0.112, -0.03],
      [0.114, 0.0],
      [0.085, 0.022],
      [0, 0.03],
      [-0.085, 0.022],
      [-0.114, 0.0],
      [-0.112, -0.03],
      [-0.08, 0.006],
      [0, 0.014],
      [0.08, 0.006],
    ])
      ring.push([x, y + Math.cos(a) * d, z - Math.sin(a) * d]);
    guard.push(ring);
  }
  m.loft(guard, { caps: 3, crease: 0.8 });
  // seat
  m.use(M.OILSKIN, 1.1).tint('#4a3226');
  m.loft(
    [
      [0.02, 0.085, 0.86, 0.915],
      [-0.06, 0.12, 0.8, 0.868],
      [-0.18, 0.14, 0.765, 0.825],
      [-0.32, 0.158, 0.755, 0.812],
      [-0.46, 0.152, 0.765, 0.832],
      [-0.54, 0.12, 0.78, 0.862],
      [-0.57, 0.07, 0.8, 0.86],
    ]
      .map(([z, w, a, b]) => rib(z, w, a, b, { top: 0.9, keel: 0.9, e: 2.8 }))
      .reverse(),
    { caps: 3, crease: 1.1 },
  );
  m.use(M.CLOTH).tint('#d9cdb2');
  for (let i = 0; i < 4; i++) {
    const z = -0.14 - i * 0.085;
    m.tube(
      [
        [-0.135, 0.812, z],
        [-0.07, 0.832, z],
        [0, 0.836, z],
        [0.07, 0.832, z],
        [0.135, 0.812, z],
      ],
      0.0026,
      4,
    );
  }
  // stand
  m.use(M.STEEL, 1.4).tint('#3a3a3c').cyl([0.16, 0.22, -0.02], [0.17, 0.2, -0.3], 0.012, 0.01, 7);
  return m;
}
function lathAt(m, z, y, prof) {
  m.at(translate(0, y, z), (g) => lath(g, prof, { seg: 16 }));
}

/** The drybox: what the courier carries. Its own mesh, so that it can be taken off. */
function drybox(A) {
  const m = new Mesh(4096, 12288),
    W = 0.46,
    H = 0.36,
    D = 0.42,
    y = 1.045,
    z = -0.8;
  m.use(M.STEEL, 1.3).tint('#3f4246');
  for (const sx of [-0.15, 0.15]) m.bev(sx, 0.852, z, 0.03, 0.025, 0.4, 0.006);
  m.bev(0, 0.862, z + 0.12, 0.36, 0.018, 0.03, 0.005).bev(0, 0.862, z - 0.14, 0.36, 0.018, 0.03, 0.005);
  m.use(M.PANEL, 0.85, F_COAT)
    .tint('#c8502e')
    .shift(0.3, 0.2)
    .bev(0, y - 0.03, z, W, H - 0.1, D, 0.035);
  m.use(M.PANEL, 0.85, F_COAT)
    .tint('#e2d6ba')
    .bev(0, y + 0.115, z, W + 0.012, 0.115, D + 0.012, 0.035);
  m.use(M.RUBBER)
    .tint('#4a4640')
    .bev(0, y + 0.05, z, W + 0.006, 0.014, D + 0.006, 0.004);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      m.use(M.STEEL, 1)
        .tint(PAINT.trim)
        .bev(sx * (W / 2 - 0.012), y - 0.135, z + sz * (D / 2 - 0.012), 0.05, 0.062, 0.05, 0.012);
  m.use(M.STEEL, 0.9).tint(PAINT.trim);
  for (const sx of [-0.12, 0.12]) m.bev(sx, y + 0.045, z - D / 2 - 0.008, 0.038, 0.085, 0.016, 0.005);
  // luminous tape round it, labels on three sides, scuffs
  m.use(M.PLAIN).tint('#ffb066', 3.2);
  m.box(-W / 2 - 0.003, y - 0.02, z - D / 2 - 0.003, W / 2 + 0.003, y - 0.008, z + D / 2 + 0.003, 'yY');
  const lab = (mat, a, w, tint, glow = 0) =>
    m.at(mat, (g) => {
      const h = w / a.aspect,
        was = g.mat;
      g.mat = { layer: ART + a.page, rough: 1.1, flags: 0, uv: 1 };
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
  lab(chain(translate(0, y - 0.085, z - D / 2 - 0.0015), rotY(Math.PI)), A['box.wader'], 0.27, '#f3e7d0', 0.5);
  lab(chain(translate(W / 2 + 0.0015, y - 0.085, z), rotY(Math.PI / 2)), A['box.wader'], 0.27, '#f3e7d0', 0.5);
  lab(chain(translate(-W / 2 - 0.0015, y - 0.085, z), rotY(-Math.PI / 2)), A['box.wader'], 0.27, '#f3e7d0', 0.5);
  lab(chain(translate(0.13, y + 0.115, z - D / 2 - 0.0075), rotY(Math.PI)), A['label.a'], 0.075, '#ffffff');
  return m;
}

/** Fork, front guard, bars, dash and lamp: all that turns with the steering. Origin at the head, y along its axis. */
function fork(A) {
  const m = new Mesh(8192, 24576),
    S = SPEC,
    top = S.headTop,
    L = (top[1] - S.radius) / Math.cos(S.rake);
  // in this frame the axle lies at y = -L and a little forward
  const ax = [0, -L, 0.02];
  m.use(M.STEEL, 0.9).tint(PAINT.trim);
  for (const sg of [-1, 1]) {
    m.loft(
      [
        [0.05, 0.062, 0.0, 0.03, 0.016],
        [-0.12, 0.072, 0.012, 0.042, 0.016],
        [-0.34, 0.09, 0.03, 0.044, 0.014],
        [-0.56, 0.098, 0.03, 0.034, 0.013],
        [ax[1] - 0.03, 0.1, 0.02, 0.03, 0.012],
      ]
        .map(([y, x, z, d, w]) => {
          const r = [];
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            r.push([sg * x + Math.cos(a) * w, y, z - Math.sin(a) * d]);
          }
          return r;
        })
        .reverse(),
      { caps: 3, crease: 1.2 },
    );
    m.use(M.STEEL)
      .tint('#77706a')
      .cyl([sg * 0.085, ax[1], ax[2]], [sg * 0.125, ax[1], ax[2]], 0.022, 0.022, 10);
    m.use(M.STEEL, 0.9).tint(PAINT.trim);
  }
  // spring between the blades
  m.use(M.PLAIN, 0.8).tint('#a8402c');
  const sp = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * TAU * 7;
    sp.push([Math.cos(a) * 0.028, -0.05 - (i / 90) * 0.2, -0.02 + Math.sin(a) * 0.028]);
  }
  m.tube(sp, 0.0055, 5);
  m.use(M.STEEL, 1.1)
    .tint('#4a4a4c')
    .cyl([0, 0.06, 0], [0, -0.3, -0.01], 0.014, 0.014, 8)
    .bev(0, 0.045, 0.005, 0.17, 0.03, 0.075, 0.01)
    .bev(0, -0.155, 0.01, 0.19, 0.026, 0.07, 0.01);
  // guard round the wheel
  m.at(translate(0, ax[1], ax[2]), (g) => {
    g.use(M.PLAIN, 0.72, F_COAT).tint(PAINT.hull);
    const k = [];
    for (let i = 0; i <= 12; i++) {
      const a = -0.95 + (i / 12) * 1.75,
        r = 0.385,
        ring = [];
      for (const [x, d] of [
        [0.082, -0.026],
        [0.084, 0],
        [0.06, 0.018],
        [0, 0.026],
        [-0.06, 0.018],
        [-0.084, 0],
        [-0.082, -0.026],
        [-0.055, 0.004],
        [0, 0.011],
        [0.055, 0.004],
      ])
        ring.push([x, Math.cos(a) * (r + d), -Math.sin(a) * (r + d)]);
      k.push(ring);
    }
    g.loft(k, { caps: 3, crease: 0.8 });
    g.use(M.GLAZE, 0.7, F_COAT).tint(PAINT.low);
    g.at(translate(0, 0.412, 0.0), (q) => q.bev(0, 0, 0.02, 0.028, 0.01, 0.2, 0.004));
  });
  // bars: up, out, back to the grips; levers, switches, mirrors
  const un = rotX(-S.rake); // upright within the leaning frame
  m.at(un, (g) => {
    const gx = S.gripL[0],
      gy = S.gripL[1] - top[1],
      gz = S.gripL[2] - top[2];
    g.use(M.STEEL, 1).tint('#5a5a5c');
    for (const sg of [-1, 1]) {
      g.tube(
        [
          [0.03, 0.045, 0.0],
          [0.09, 0.085, 0.015],
          [0.18, 0.09, 0.0],
          [gx - 0.05, gy + 0.008, gz + 0.012],
        ].map(([x, y, z]) => [x * sg, y, z]),
        0.0125,
        8,
      );
      g.use(M.RUBBER, 1)
        .tint('#5a4a3c')
        .cyl(
          [sg * (gx - 0.06), gy + 0.008, gz + 0.012],
          [sg * (gx + 0.065), gy - 0.012, gz - 0.018],
          0.0185,
          0.0185,
          10,
        );
      g.use(M.STEEL, 1)
        .tint(PAINT.trim)
        .cyl(
          [sg * (gx + 0.065), gy - 0.012, gz - 0.018],
          [sg * (gx + 0.082), gy - 0.015, gz - 0.022],
          0.021,
          0.017,
          10,
        );
      g.use(M.PLAIN, 0.9)
        .tint('#1c1d20')
        .bev(sg * (gx - 0.085), gy + 0.012, gz + 0.016, 0.045, 0.04, 0.042, 0.01);
      g.use(M.STEEL, 1)
        .tint('#8a857c')
        .tube(
          [
            [gx - 0.08, gy + 0.01, gz + 0.045],
            [gx - 0.02, gy + 0.004, gz + 0.065],
            [gx + 0.05, gy - 0.008, gz + 0.04],
          ].map(([x, y, z]) => [x * sg, y, z]),
          0.0055,
          5,
        );
      g.use(M.STEEL, 1.2)
        .tint('#5a5a5c')
        .tube(
          [
            [gx - 0.09, gy + 0.03, gz + 0.014],
            [gx - 0.06, gy + 0.12, gz + 0.05],
            [gx + 0.02, gy + 0.165, gz + 0.04],
          ].map(([x, y, z]) => [x * sg, y, z]),
          0.0055,
          5,
        );
      g.at(
        chain(translate(sg * (gx + 0.035), gy + 0.18, gz + 0.034), rotX(Math.PI / 2 + 0.06), scaleM(1, 1, 0.72)),
        (q) => {
          q.use(M.PANEL, 0.75, F_COAT)
            .tint(PAINT.hull)
            .lathe(
              [
                [0.001, 0.034],
                [0.04, 0.028],
                [0.062, 0.006],
                [0.062, -0.004],
              ].reverse(),
              { seg: 20, crease: 1 },
            );
          q.use(M.STEEL, 0.15, F_METAL)
            .tint('#e8eef0')
            .lathe(
              [
                [0.058, -0.003],
                [0.001, -0.003],
              ].reverse(),
              { seg: 20 },
            );
        },
      );
    }
    // dash: a round scope, lit
    g.at(chain(translate(0, 0.11, 0.045), rotX(-0.95)), (q) => {
      q.use(M.STEEL, 0.9)
        .tint(PAINT.trim)
        .at(rotX(Math.PI / 2), (k) =>
          k.lathe(
            [
              [0.05, -0.03],
              [0.064, -0.022],
              [0.066, 0.006],
              [0.056, 0.01],
            ],
            { seg: 24, crease: 0.8 },
          ),
        );
      const a = A['scr.ring'],
        was = q.mat;
      q.mat = { layer: ART + a.page, rough: 0.4, flags: 0, uv: 1 };
      q.tint('#ffffff', 4).quad(
        [-0.056, -0.056, 0.004],
        [0.056, -0.056, 0.004],
        [0.056, 0.056, 0.004],
        [-0.056, 0.056, 0.004],
        {
          uv: [
            [a.u0, a.v0],
            [a.u1, a.v0],
            [a.u1, a.v1],
            [a.u0, a.v1],
          ],
        },
      );
      q.mat = was;
    });
    // the lamp: a float in a bronze cage
    const lp = [0, S.lamp[1] - top[1], S.lamp[2] - top[2]];
    g.use(M.PLAIN, 0.3, F_COAT).tint('#ffe2b4', 42).sphere(lp, 0.082, 20, 14);
    g.use(M.STEEL, 0.9).tint(PAINT.trim);
    g.at(chain(translate(...lp), rotX(Math.PI / 2)), (q) => {
      q.lathe(
        [
          [0.084, -0.085],
          [0.104, -0.06],
          [0.106, -0.01],
          [0.096, 0.012],
          [0.088, 0.0],
          [0.086, -0.06],
        ],
        { seg: 26, crease: 0.7 },
      );
    });
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) {
      const p = [];
      for (let i = 0; i <= 12; i++) {
        const t = -1.25 + (i / 12) * 2.5;
        p.push([
          lp[0] + Math.sin(t) * 0.092 * Math.cos(a),
          lp[1] + Math.sin(t) * 0.092 * Math.sin(a),
          lp[2] + Math.cos(t) * 0.092,
        ]);
      }
      g.tube(p, 0.0042, 5);
    }
    for (const sg of [-1, 1])
      g.cyl([sg * 0.1, lp[1], lp[2] - 0.03], [sg * 0.075, lp[1] - 0.01, lp[2] - 0.22], 0.01, 0.01, 7);
  });
  return m;
}

/** Tail lamps, on their own so that they can brighten: a lit bar between two coral floats. */
function tail() {
  const m = new Mesh(1024, 3072),
    t = SPEC.tail;
  for (const sg of [-1, 1])
    m.use(M.PLAIN, 0.4, F_COAT)
      .tint('#ff3a22', 26)
      .sphere([sg * 0.115, t[1] - 0.045, t[2] + 0.045], 0.03, 14, 10);
  m.use(M.PLAIN, 0.4)
    .tint('#ff3a22', 16)
    .bev(0, t[1] - 0.045, t[2] + 0.03, 0.17, 0.016, 0.02, 0.006);
  return m;
}
function tailHolder(m, A) {
  const t = SPEC.tail;
  m.use(M.STEEL, 0.9).tint(PAINT.trim);
  for (const sg of [-1, 1])
    m.at(chain(translate(sg * 0.115, t[1] - 0.045, t[2] + 0.05), rotX(-Math.PI / 2)), (g) =>
      g.lathe(
        [
          [0.022, -0.03],
          [0.037, -0.022],
          [0.038, 0.0],
          [0.031, 0.004],
        ],
        { seg: 16, crease: 0.7 },
      ),
    );
  m.use(M.PLAIN, 0.8)
    .tint('#1c1d20')
    .bev(0, t[1] - 0.045, t[2] + 0.055, 0.21, 0.034, 0.045, 0.01)
    .bev(0, t[1] - 0.135, t[2] + 0.055, 0.06, 0.14, 0.02, 0.006);
  const a = A.plate,
    w = 0.185,
    h = w / a.aspect;
  m.at(chain(translate(0, t[1] - 0.205, t[2] + 0.025), rotY(Math.PI), rotX(-0.22)), (g) => {
    g.use(M.PLAIN)
      .tint('#1c1d20')
      .bev(0, 0, -0.006, w + 0.014, h + 0.014, 0.008, 0.003);
    const was = g.mat;
    g.mat = { layer: ART + a.page, rough: 1, flags: 0, uv: 1 };
    g.tint('#ffffff', 0.55).quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], {
      uv: [
        [a.u0, a.v0],
        [a.u1, a.v0],
        [a.u1, a.v1],
        [a.u0, a.v1],
      ],
    });
    g.mat = was;
  });
}

/** Builds the bike's pieces for the GPU. */
export function buildBike(ctx, book) {
  const h = hull();
  tailHolder(h, book.a);
  const G = (m) => new GpuMesh(ctx, m);
  return {
    hull: G(h),
    fork: G(fork(book.a)),
    wheelF: G(wheel(SPEC.tyreF)),
    wheelR: G(wheel(SPEC.tyreR)),
    box: G(drybox(book.a)),
    tail: G(tail()),
    tris: 0,
  };
}

/** Where the pieces are for a bike at `m`: steer and the turn of the wheels in radians. */
export function bikeParts(m, steer, spinF, spinR, sink = [0, 0]) {
  const S = SPEC,
    head = chain(m, translate(...S.headTop), rotX(S.rake)),
    f = chain(head, rotY(steer)),
    L = (S.headTop[1] - S.radius) / Math.cos(S.rake);
  return {
    hull: m,
    box: m,
    tail: m,
    fork: f,
    wheelF: chain(f, translate(0, -L + sink[0], 0.02), rotX(spinF)),
    wheelR: chain(m, translate(0, S.radius + sink[1], S.rear), rotX(spinR)),
  };
}
