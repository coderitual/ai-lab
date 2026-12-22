// The Kittiwake: a courier's line pistol, for putting a tracer line across a gap, and the gloved hands that hold it.
// Enamel and bronze, stoneware coils round the barrel, three glass vials on top that glow with what is left in them.
//
// It lies along +z (towards what it points at), its grip going down, held at the origin.

import { Mesh, GpuMesh, F_COAT, F_WET } from '../engine/mesh.js';
import { Sdf } from '../engine/sdf.js';
import { M, ART } from './materials.js';
import { translate, rotX, rotY, rotZ, chain, TAU, qFromTo, norm, sub, add, mul } from '../engine/math.js';

export const MUZZLE = [0, 0.062, 0.262],
  SIGHT = [0, 0.1195, 0];

function body(A) {
  const m = new Mesh(8192, 24576),
    barrel = 0.062;
  // frame: a bronze casting, chamfered
  m.use(M.STEEL, 0.85).tint('#a8884e');
  m.at(rotY(-Math.PI / 2), (g) => {
    // outline in z (as x) and y, pushed across
    g.extrude(
      [
        [-0.052, 0.02],
        [0.15, 0.026],
        [0.156, 0.04],
        [0.118, 0.046],
        [-0.06, 0.046],
        [-0.074, 0.036],
      ].map(([a, b]) => [a, b]),
      -0.0155,
      0.0155,
      { bevel: 0.0035, crease: 0.3 },
    );
  });
  // slide housing in cream enamel, a stripe of oxblood
  m.use(M.PLAIN, 0.55, F_COAT).tint('#ddd0b2');
  m.at(rotY(-Math.PI / 2), (g) =>
    g.extrude(
      [
        [-0.078, 0.046],
        [0.118, 0.046],
        [0.126, 0.054],
        [0.126, 0.074],
        [0.116, 0.084],
        [0.012, 0.088],
        [-0.066, 0.088],
        [-0.082, 0.078],
      ],
      -0.0185,
      0.0185,
      { bevel: 0.005, crease: 0.35 },
    ),
  );
  m.use(M.PLAIN, 0.5, F_COAT).tint('#8a2f22');
  for (const sg of [-1, 1]) m.bev(sg * 0.0182, 0.0545, 0.02, 0.0016, 0.0048, 0.18, 0.0007);
  // barrel: steel tube in five stoneware coils, warm between them, a flared mouth
  m.at(chain(translate(0, barrel, 0), rotX(Math.PI / 2)), (g) => {
    g.use(M.STEEL, 0.8)
      .tint('#77736a')
      .lathe(
        [
          [0.0105, 0.1],
          [0.0105, 0.25],
        ],
        { seg: 18 },
      );
    g.use(M.PLAIN)
      .tint('#ff7a3a', 2.6)
      .lathe(
        [
          [0.0118, 0.128],
          [0.0118, 0.214],
        ],
        { seg: 16 },
      );
    for (let i = 0; i < 5; i++) {
      const y = 0.134 + i * 0.019;
      g.use(M.GLAZE, 0.6)
        .tint(i === 2 ? '#5a7a80' : '#2f343a')
        .lathe(
          [
            [0.01, y - 0.0066],
            [0.0192, y - 0.0056],
            [0.0212, y],
            [0.0192, y + 0.0056],
            [0.01, y + 0.0066],
          ],
          { seg: 22, crease: 1.2 },
        );
    }
    g.use(M.STEEL, 0.8)
      .tint('#b89a5c')
      .lathe(
        [
          [0.012, 0.222],
          [0.0165, 0.226],
          [0.0165, 0.246],
          [0.0195, 0.258],
          [0.0175, 0.262],
          [0.0115, 0.262],
          [0.0085, 0.252],
          [0.0085, 0.24],
        ],
        { seg: 24, crease: 0.6 },
      );
    g.use(M.PLAIN)
      .tint('#0a0a0c')
      .lathe(
        [
          [0.0086, 0.244],
          [0.0001, 0.244],
        ].reverse(),
        { seg: 14 },
      );
  });
  // lug under the barrel, lamp in it; rails, screws, vents
  m.use(M.STEEL, 0.9).tint('#4a4c50').bev(0, 0.0385, 0.17, 0.018, 0.018, 0.06, 0.004);
  m.use(M.PLAIN, 0.2, F_COAT).tint('#d8f4ff', 1.2).sphere([0, 0.0385, 0.2], 0.0062, 10, 7);
  m.use(M.PLAIN).tint('#141518');
  for (const sg of [-1, 1])
    for (let i = 0; i < 6; i++)
      m.at(chain(translate(sg * 0.0184, 0.0695, -0.062 + i * 0.0085), rotX(-0.35)), (g) =>
        g.bev(0, 0, 0, 0.0016, 0.021, 0.0028, 0.0006),
      );
  m.use(M.STEEL, 0.7).tint('#c8b07a');
  for (const sg of [-1, 1])
    for (const [y, z] of [
      [0.034, -0.046],
      [0.034, 0.066],
      [0.036, 0.132],
      [0.079, 0.1],
    ])
      m.at(chain(translate(sg * (y > 0.05 ? 0.0186 : 0.0158), y, z), rotZ(-Math.PI / 2)), (g) =>
        g.lathe(
          sg > 0
            ? [
                [0.0036, 0],
                [0.003, 0.0014],
                [0.0001, 0.0014],
              ]
            : [
                [0.0001, -0.0014],
                [0.003, -0.0014],
                [0.0036, 0],
              ],
          { seg: 10 },
        ),
      );
  // trigger and its guard, hammer, lanyard ring
  m.use(M.STEEL, 0.85)
    .tint('#a8884e')
    .tube(
      [
        [0, 0.022, 0.066],
        [0, 0.0, 0.066],
        [0, -0.012, 0.052],
        [0, -0.013, 0.026],
        [0, -0.004, 0.01],
      ],
      0.0034,
      7,
    );
  m.use(M.STEEL, 0.7)
    .tint('#c8b07a')
    .tube(
      [
        [0, 0.022, 0.04],
        [0, 0.008, 0.043],
        [0, -0.004, 0.036],
      ],
      0.0032,
      6,
    );
  m.use(M.STEEL, 0.9).tint('#55534e').bev(0, 0.074, -0.082, 0.01, 0.02, 0.012, 0.003);
  // grip: a tilted slab wound with cord, cap and ring
  m.at(chain(translate(0, 0.022, -0.03), rotX(0.24)), (g) => {
    g.use(M.STEEL, 0.9).tint('#a8884e').bev(0, -0.052, 0, 0.022, 0.112, 0.04, 0.007);
    g.use(M.CLOTH, 1).tint('#3a2a20');
    for (let i = 0; i < 12; i++) {
      const p = [],
        y = -0.012 - i * 0.0068;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          e = (Math.abs(c) ** 3.5 + Math.abs(s) ** 3.5) ** (-1 / 3.5);
        p.push([c * e * 0.0142, y + Math.sin(a) * 0.0018, s * e * 0.023]);
      }
      g.tube(p, 0.0036, 5, { closed: true });
    }
    g.use(M.STEEL, 0.8).tint('#b89a5c').bev(0, -0.11, 0, 0.026, 0.01, 0.046, 0.003);
    g.at(translate(0, -0.12, -0.012), (k) =>
      k.tube(
        [...Array(14)].map((_, i) => [0, Math.cos((i / 14) * TAU) * 0.007, Math.sin((i / 14) * TAU) * 0.007]),
        0.0014,
        5,
        { closed: true },
      ),
    );
  });
  // sights: a post behind the mouth, a ring one looks through
  m.use(M.STEEL, 1).tint('#2a2c30').bev(0, 0.0915, 0.104, 0.0044, 0.018, 0.01, 0.001);
  m.use(M.PLAIN).tint('#ff7a3a', 16).sphere([0, 0.1015, 0.0985], 0.0019, 8, 6);
  m.use(M.STEEL, 1).tint('#2a2c30').bev(0, 0.091, -0.06, 0.018, 0.009, 0.012, 0.002);
  m.at(translate(0, 0.1035, -0.06), (g) =>
    g.tube(
      [...Array(22)].map((_, i) => [Math.cos((i / 22) * TAU) * 0.0088, Math.sin((i / 22) * TAU) * 0.0088, 0]),
      0.0013,
      6,
      { closed: true },
    ),
  );
  // cradle of the vials
  m.use(M.STEEL, 0.85).tint('#b89a5c').bev(0, 0.0895, 0.022, 0.02, 0.006, 0.078, 0.0015);
  for (const z of [-0.018, 0.008, 0.036, 0.062])
    m.at(translate(0, 0.0985, z), (g) => g.bev(0, 0, 0, 0.017, 0.016, 0.0036, 0.001));
  const k = A['no.1406'],
    was = m.mat;
  for (const sg of [-1, 1])
    m.at(chain(translate(sg * 0.0187, 0.068, 0.052), rotY((sg * Math.PI) / 2)), (g) => {
      g.mat = { layer: ART + k.page, rough: 1, flags: 0, uv: 1 };
      g.tint('#4a3226').quad(
        [-0.014, -0.0055, 0.0004],
        [0.014, -0.0055, 0.0004],
        [0.014, 0.0055, 0.0004],
        [-0.014, 0.0055, 0.0004],
        {
          uv: [
            [k.u0, k.v0],
            [k.u1, k.v0],
            [k.u1, k.v1],
            [k.u0, k.v1],
          ],
        },
      );
    });
  m.mat = was;
  return m;
}
/** One vial; three are laid in the cradle, each its own mover so that it can dim. */
function vial() {
  const m = new Mesh(512, 1536);
  m.at(rotX(Math.PI / 2), (g) => {
    g.use(M.PLAIN, 0.08, F_COAT)
      .tint([0.36, 1.0, 0.86], 9)
      .lathe(
        [
          [0.0001, -0.0112],
          [0.005, -0.0105],
          [0.0062, -0.008],
          [0.0062, 0.008],
          [0.005, 0.0105],
          [0.0001, 0.0112],
        ],
        { seg: 14, crease: 1.2 },
      );
  });
  return m;
}

/** A gloved hand and sleeve. right: holds the grip; left: wraps round from the other side. */
function hand(side, res) {
  const s = new Sdf(),
    R = side > 0; // +1 right hand (at -x), built in the tool's frame
  const glove = () => s.use(M.OILSKIN, 1.5).tint('#8a5a30').crease(0.0008, 60, 0.8);
  s.melt(0.016);
  const chainOf = (pts, r0, r1) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = r0 + ((r1 - r0) * i) / (pts.length - 1),
        b = r0 + ((r1 - r0) * (i + 1)) / (pts.length - 1);
      s.cap(pts[i], pts[i + 1], a, b, { k: 0.01 });
    }
  };
  if (R) {
    glove();
    // palm behind and beside the grip, web under the tail
    s.box([-0.026, -0.018, -0.046], [0.013, 0.04, 0.028], 0.013, qFromTo([0, 1, 0], norm([0, 1, -0.24])));
    s.egg([-0.018, 0.012, -0.066], [0.02, 0.02, 0.022]);
    // fingers round the front, the first along the guard
    [
      [-0.004, 0.0],
      [-0.024, 0.004],
      [-0.043, 0.008],
    ].forEach(([y], i) => {
      const g = 0.24;
      const base = [-0.034, y, -0.028 - i * 0.02 * g + 0.004];
      s.on(0, 2 + i);
      chainOf(
        [
          base,
          [-0.036, y - 0.002, -0.004 - i * 0.005],
          [-0.022, y - 0.004, 0.016 - i * 0.006],
          [0.004, y - 0.004, 0.017 - i * 0.006],
          [0.02, y - 0.002, 0.003 - i * 0.006],
        ],
        0.0112 - i * 0.0006,
        0.009 - i * 0.0005,
      );
    });
    s.on(0, 6);
    chainOf(
      [
        [-0.034, 0.016, -0.026],
        [-0.031, 0.02, 0.012],
        [-0.024, 0.018, 0.04],
        [-0.01, 0.012, 0.05],
      ],
      0.011,
      0.0082,
    );
    s.on(0, 7);
    chainOf(
      [
        [-0.02, 0.01, -0.06],
        [0.006, 0.03, -0.056],
        [0.021, 0.036, -0.03],
        [0.022, 0.036, -0.004],
      ],
      0.0135,
      0.0095,
    );
    // wrist, cuff, sleeve going down and back
    const W = [-0.03, -0.052, -0.088],
      E = [-0.115, -0.215, -0.3],
      d = norm(sub(E, W));
    glove();
    s.on(0, 1).cap([-0.024, -0.03, -0.066], W, 0.03, 0.029, { k: 0.02 });
    s.use(M.STEEL, 0.9)
      .tint('#b89a5c')
      .crease(0)
      .on(0, 8)
      .ring(add(W, mul(d, 0.01)), 0.031, 0.0042, qFromTo([0, 1, 0], d));
    s.use(M.OILSKIN, 1.45, F_WET)
      .tint('#2f5f66')
      .crease(0.0034, 30, 0.6)
      .on(0, 9)
      .cap(add(W, mul(d, 0.045)), E, 0.044, 0.062, { k: 0.02 });
    s.use(M.PLAIN)
      .tint('#ffb066', 2.0)
      .crease(0)
      .on(0, 10)
      .ring(add(W, mul(d, 0.034)), 0.0465, 0.0032, qFromTo([0, 1, 0], d));
    s.use(M.OILSKIN, 1.45, F_WET)
      .tint('#2f5f66')
      .on(0, 9)
      .ring(add(W, mul(d, 0.045)), 0.04, 0.0095, qFromTo([0, 1, 0], d));
  } else {
    glove();
    s.box([0.036, -0.026, -0.018], [0.012, 0.036, 0.03], 0.012, qFromTo([0, 1, 0], norm([0.1, 1, -0.2])));
    [
      [-0.01, 0],
      [-0.029, 0],
      [-0.047, 0],
    ].forEach(([y], i) => {
      s.on(0, 2 + i);
      chainOf(
        [
          [0.042, y, 0.0 - i * 0.005],
          [0.036, y - 0.003, 0.028 - i * 0.006],
          [0.012, y - 0.005, 0.037 - i * 0.006],
          [-0.016, y - 0.005, 0.033 - i * 0.006],
          [-0.034, y - 0.002, 0.016 - i * 0.006],
        ],
        0.0112 - i * 0.0006,
        0.0088 - i * 0.0005,
      );
    });
    s.on(0, 6);
    chainOf(
      [
        [0.04, 0.008, 0.004],
        [0.036, 0.006, 0.036],
        [0.014, 0.002, 0.05],
        [-0.014, 0.0, 0.047],
      ],
      0.0108,
      0.0086,
    );
    s.on(0, 7);
    chainOf(
      [
        [0.04, 0.0, -0.03],
        [0.036, 0.024, -0.008],
        [0.03, 0.034, 0.022],
        [0.025, 0.034, 0.044],
      ],
      0.013,
      0.0092,
    );
    const W = [0.062, -0.072, -0.066],
      E = [0.185, -0.245, -0.245],
      d = norm(sub(E, W));
    glove();
    s.on(0, 1).cap([0.044, -0.044, -0.034], W, 0.029, 0.029, { k: 0.02 });
    s.use(M.STEEL, 0.9)
      .tint('#b89a5c')
      .crease(0)
      .on(0, 8)
      .ring(add(W, mul(d, 0.01)), 0.031, 0.0042, qFromTo([0, 1, 0], d));
    s.use(M.OILSKIN, 1.45, F_WET)
      .tint('#2f5f66')
      .crease(0.0034, 30, 0.6)
      .on(0, 9)
      .cap(add(W, mul(d, 0.045)), E, 0.044, 0.062, { k: 0.02 });
    s.use(M.PLAIN)
      .tint('#ffb066', 2.0)
      .crease(0)
      .on(0, 10)
      .ring(add(W, mul(d, 0.034)), 0.0465, 0.0032, qFromTo([0, 1, 0], d));
    s.use(M.OILSKIN, 1.45, F_WET)
      .tint('#2f5f66')
      .on(0, 9)
      .ring(add(W, mul(d, 0.045)), 0.04, 0.0095, qFromTo([0, 1, 0], d));
  }
  const b = s.build({ res, reach: 0.02, slack: 0.008 }).mesh;
  // the skin of the glove runs along the arm
  for (let i = 0; i < b.n; i++) {
    const k = i * 8;
    b.f[k + 4] = b.f[k] * 1.0 + b.f[k + 2];
    b.f[k + 5] = b.f[k + 1] - b.f[k + 2] * 0.5;
  }
  return b;
}

export function buildTool(ctx, book, res = 0.0042) {
  const G = (m) => new GpuMesh(ctx, m);
  return { body: G(body(book.a)), vial: G(vial()), right: G(hand(1, res)), left: G(hand(-1, res)) };
}
export const VIALS = [
  [0, 0.0985, 0.049],
  [0, 0.0985, 0.022],
  [0, 0.0985, -0.005],
];
