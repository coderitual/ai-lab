// People. A skeleton of 19 joints at rest, bodies and clothes grown over it as soft shapes, and the means to pose them.
// Saltglass dresses for the weather: oilskins, hoods, sou'westers, hems of luminous tape, glass over the eyes.
//
// At rest a figure stands at the origin facing +z, 1.78 m tall, arms a little away from the body. Its left is +x.

import { Sdf } from '../engine/sdf.js';
import { GpuMesh, F_CLOTH, F_COAT, F_WET } from '../engine/mesh.js';
import { M } from './materials.js';
import { add, sub, mul, norm, len, dot, cross, clamp, qIdent, qMul, qRot, qFromTo, qAxis } from '../engine/math.js';

export const J = {
  HIPS: 0,
  SPINE: 1,
  CHEST: 2,
  HEAD: 3,
  SHL: 4,
  ELL: 5,
  HAL: 6,
  SHR: 7,
  ELR: 8,
  HAR: 9,
  HPL: 10,
  KNL: 11,
  ANL: 12,
  HPR: 13,
  KNR: 14,
  ANR: 15,
  TAILL: 16,
  TAILR: 17,
  JAW: 18,
};
const A = Math.sin(0.62),
  B = Math.cos(0.62);
/** Where each joint is at rest, and what it hangs on. */
export const REST = [
  [0, 0.96, 0],
  [0, 1.08, 0],
  [0, 1.26, -0.01],
  [0, 1.52, -0.015],
  [0.18, 1.425, -0.015],
  [0.18 + 0.285 * A, 1.425 - 0.285 * B, -0.02],
  [0.18 + 0.545 * A, 1.425 - 0.545 * B, 0.0],
  [-0.18, 1.425, -0.015],
  [-0.18 - 0.285 * A, 1.425 - 0.285 * B, -0.02],
  [-0.18 - 0.545 * A, 1.425 - 0.545 * B, 0.0],
  [0.095, 0.92, 0],
  [0.102, 0.5, 0.012],
  [0.105, 0.085, -0.018],
  [-0.095, 0.92, 0],
  [-0.102, 0.5, 0.012],
  [-0.105, 0.085, -0.018],
  [0.09, 0.98, -0.02],
  [-0.09, 0.98, -0.02],
  [0, 1.632, 0.004],
];
const PARENT = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14, 0, 0, 3];
export const BONES = REST.length;

/** Colours that a figure's owner may choose: painted with these three, they are replaced when it is drawn. */
export const DYE = ['#ff0000', '#00ff00', '#0000ff'];

// ---------------------------------------------------------------- bodies

/**
 * @param {object} o top: 'jacket'|'coat'|'poncho'|'vest'; head: 'helmet'|'hood'|'souwester'|'cap'|'hair'|'bun'; face: 'glass'|'mask'|'scarf'|'bare'|'loupes'
 * @param {number} res size of a cell, metres
 */
export function buildFigure(ctx, o, res = 0.02) {
  const s = new Sdf(),
    girth = o.girth || 1;
  let g = 1;
  const tape = o.tape || '#ffb066',
    tg = o.tapeGlow ?? 2.2,
    trim = []; // trim: [bone, mesh → …], sewn on once the rest has grown

  // ---- legs: trousers into boots
  s.use(M.CLOTH, 1, F_CLOTH | F_WET)
    .tint(o.legs || DYE[1])
    .melt(0.05)
    .crease(0.0075, 19, 0.32);
  s.on(J.HIPS, g).egg([0, 0.965, 0], [0.172 * girth, 0.125, 0.128 * girth]);
  for (const [sx, hp, kn] of [
    [1, J.HPL, J.KNL],
    [-1, J.HPR, J.KNR],
  ]) {
    s.on(hp).cap([sx * 0.088, 0.91, 0], [sx * 0.102, 0.51, 0.012], 0.098 * girth, 0.074);
    s.on(kn).cap([sx * 0.102, 0.5, 0.012], [sx * 0.105, 0.2, -0.012], 0.072, 0.066);
    if (o.pads) {
      s.use(M.RUBBER, 1)
        .tint('#5a564e')
        .crease(0)
        .box([sx * 0.103, 0.505, 0.072], [0.05, 0.075, 0.022], 0.02, null, { k: 0.01 });
      s.use(M.CLOTH, 1, F_CLOTH | F_WET)
        .tint(o.legs || DYE[1])
        .crease(0.0075, 19, 0.32);
    }
  }
  g++;
  s.melt(0.028).crease(0);
  for (const [sx, kn, an] of [
    [1, J.KNL, J.ANL],
    [-1, J.KNR, J.ANR],
  ]) {
    s.use(M.OILSKIN, 0.9, F_WET).tint(o.boots || '#2c2a28');
    s.on(kn, g).cap([sx * 0.105, 0.31, -0.01], [sx * 0.105, 0.11, -0.018], 0.066, 0.052);
    s.on(an)
      .egg([sx * 0.106, 0.062, 0.045], [0.049, 0.05, 0.135])
      .egg([sx * 0.105, 0.075, -0.025], [0.045, 0.06, 0.062]);
    s.use(M.RUBBER)
      .tint('#4a4640')
      .box([sx * 0.106, 0.018, 0.034], [0.05, 0.018, 0.14], 0.016, null, { k: 0.008 });
    s.use(M.RUBBER)
      .tint('#6a645a')
      .on(kn)
      .ring([sx * 0.105, 0.315, -0.01], 0.066, 0.01, null, { k: 0.01 });
  }
  g++;

  // ---- arms, hands
  const top = o.top || 'jacket',
    cloth = o.cloth ?? M.OILSKIN,
    cf = cloth === M.CLOTH ? F_CLOTH | F_WET : F_WET,
    dye = o.topColor || DYE[0];
  const sleeve = top === 'vest' ? 0 : 1;
  for (const [sx, sh, el, ha] of [
    [1, J.SHL, J.ELL, J.HAL],
    [-1, J.SHR, J.ELR, J.HAR],
  ]) {
    const S0 = REST[sh],
      E0 = REST[el],
      H0 = REST[ha],
      d = norm(sub(H0, E0));
    g++;
    if (o.gloves !== false) s.use(M.OILSKIN, 1.1).tint(o.gloves || '#3a3026');
    else s.use(M.SKIN).tint(o.skin || '#b98768');
    s.melt(0.018).crease(0).on(ha, g);
    // a loosely closed hand
    const p = add(H0, mul(d, 0.05));
    s.box(p, [0.02, 0.046, 0.04], 0.018, qFromTo([0, -1, 0], d));
    for (let i = 0; i < 4; i++) {
      const b = add(add(H0, mul(d, 0.092)), [0, 0, 0.03 - i * 0.02]),
        c = add(b, add(mul(d, 0.03), [-sx * 0.012, 0, 0.002])),
        e = add(c, [-sx * 0.026, -0.012, 0]);
      s.cap(b, c, 0.0105, 0.01).cap(c, e, 0.01, 0.009);
    }
    s.cap(
      add(H0, add(mul(d, 0.03), [0, 0, 0.036])),
      add(H0, add(mul(d, 0.075), [-sx * 0.012, 0, 0.056])),
      0.013,
      0.011,
    );
    if (!sleeve) {
      s.use(M.SKIN)
        .tint(o.skin || '#b98768')
        .on(sh)
        .cap(S0, E0, 0.05, 0.041)
        .on(el)
        .cap(E0, H0, 0.041, 0.027);
    }
    g++;
    if (sleeve) {
      s.use(cloth, 1.15, cf).tint(dye).melt(0.045).crease(0.0072, 23, 0.5);
      s.on(sh, g)
        .egg(add(S0, [-sx * 0.012, 0, 0]), [0.078, 0.076, 0.074])
        .cap(S0, E0, 0.066, 0.058);
      s.on(el).cap(E0, add(E0, mul(d, 0.225)), 0.057, 0.05);
      s.melt(0.01).crease(0);
      if (tg)
        trim.push([el, (m) => band(m, add(E0, mul(d, 0.196)), d, [0, 0, 1], 0.0575, 0.0575, 0.009, tape, tg * 0.7)]);
      s.use(cloth, 1.15, cf)
        .tint(dye)
        .ring(add(E0, mul(d, 0.232)), 0.046, 0.01, qFromTo([0, 1, 0], d));
    }
  }

  // ---- body
  g++;
  const w = girth,
    hem = { jacket: 0.9, vest: 0.94, smock: 0.8, coat: 0.52, poncho: 0.72 }[top];
  s.use(cloth, 1.15, cf).tint(dye).melt(0.07).crease(0.008, 15, 0.34);
  s.on(J.CHEST, g)
    .egg([0, 1.315, -0.004], [0.192 * w, 0.185, 0.142 * w])
    .cap([-0.135, 1.425, -0.012], [0.135, 1.425, -0.012], 0.074);
  s.on(J.SPINE).egg([0, 1.13, 0.002], [0.178 * w, 0.165, 0.138 * w]);
  if (top === 'poncho') {
    s.on(J.CHEST).cap([0, 1.36, -0.01], [0, 1.02, -0.005], 0.2, 0.285, { k: 0.12 });
    s.on(J.SPINE).cap([0, 1.04, 0], [0, 0.8, 0], 0.285, 0.31, { k: 0.1 });
  } else {
    const f = (sx) => [sx > 0 ? J.TAILL : J.TAILR];
    s.on(J.HIPS).egg([0, 1.0, 0], [0.192 * w, 0.12, 0.148 * w]);
    for (const sx of [1, -1]) {
      s.on(f(sx)[0]);
      if (top === 'coat')
        s.cap([sx * 0.062, 1.0, -0.004], [sx * 0.088, hem + 0.06, -0.008], 0.128 * w, 0.15, { k: 0.09 });
      else s.cap([sx * 0.055, 1.0, 0], [sx * 0.062, hem + 0.09, 0], 0.13 * w, 0.128 * w, { k: 0.08 });
    }
  }
  // the hem is cut level
  s.crease(0)
    .on(J.HIPS)
    .box([0, hem - 0.25, 0], [0.6, 0.25, 0.6], 0.001, null, { cut: true });
  // zip, storm flap, pockets, yoke, strap
  s.melt(0.012);
  if (top !== 'poncho') {
    s.use(cloth, 1.1, cf)
      .tint(dye)
      .on(J.CHEST)
      .box([0.012, 1.27, 0.14 * w], [0.03, 0.17, 0.012], 0.01, qAxis([1, 0, 0], -0.08), { k: 0.02 })
      .on(J.SPINE)
      .box([0.012, 1.05, 0.146 * w], [0.03, 0.12, 0.012], 0.01, null, { k: 0.02 });
    s.use(M.STEEL, 1).tint('#b89a62');
    for (let i = 0; i < 4; i++)
      s.on(i < 2 ? J.CHEST : J.SPINE).egg([0.012, 1.38 - i * 0.1, 0.152 * w + 0.004], [0.01, 0.01, 0.007], null, {
        k: 0.002,
      });
    s.use(cloth, 1, cf).tint(dye);
    for (const sx of [1, -1])
      s.on(J.SPINE).box([sx * 0.1 * w, 1.03, 0.125 * w], [0.052, 0.055, 0.02], 0.012, qAxis([0, 1, 0], sx * 0.42), {
        k: 0.015,
      });
  }
  if (o.strap) {
    // a carrying strap across the back and chest, with its buckle
    s.use(M.CLOTH, 1).tint('#2e2822').melt(0.006);
    const P = [
      [0.135, 1.462, 0.02],
      [0.05, 1.38, 0.125],
      [-0.06, 1.24, 0.15],
      [-0.165, 1.08, 0.085],
      [-0.182, 1.06, -0.03],
      [-0.1, 1.16, -0.128],
      [0.03, 1.33, -0.145],
      [0.115, 1.455, -0.085],
    ];
    for (let i = 0; i < 8; i++) {
      const a = P[i],
        b = P[(i + 1) % 8],
        y = (a[1] + b[1]) / 2;
      s.on(y > 1.2 ? J.CHEST : J.SPINE).cap(
        mul(a, 1).map((v, k) => (k === 1 ? v : v * 1.03 * w)),
        b.map((v, k) => (k === 1 ? v : v * 1.03 * w)),
        0.016,
        0.016,
      );
    }
    s.use(M.STEEL)
      .tint('#b89a62')
      .on(J.CHEST)
      .box([-0.005, 1.3, 0.166 * w], [0.026, 0.02, 0.01], 0.006, qAxis([0, 0, 1], 0.75), { k: 0.002 });
  }
  // luminous tape round the hem and over the shoulders
  if (top === 'jacket' && tg)
    trim.push([
      J.HIPS,
      (m) => band(m, [0, 0.945, 0.002], [0, 1, 0], [1, 0, 0], 0.21 * w, 0.166 * w, 0.013, tape, tg),
    ]);
  if (o.stripes)
    for (const sx of [1, -1])
      trim.push([
        J.CHEST,
        (m) =>
          m
            .use(M.PLAIN, 1)
            .tint(tape, tg)
            .tube(
              [
                [sx * 0.092, 1.462, 0.078],
                [sx * 0.103, 1.494, 0.04],
                [sx * 0.116, 1.502, -0.018],
                [sx * 0.112, 1.462, -0.092],
                [sx * 0.092, 1.36, -0.146 * w],
                [sx * 0.064, 1.24, -0.16 * w],
              ],
              0.0062,
              6,
            ),
      ]);

  // ---- collar, neck, head
  g++;
  if (o.head !== 'none') {
    s.melt(0.03)
      .use(M.SKIN)
      .tint(o.skin || '#b98768')
      .on(J.HEAD, g)
      .cap([0, 1.46, -0.018], [0, 1.575, -0.004], 0.054, 0.05);
    s.egg([0, 1.665, -0.012], [0.076, 0.098, 0.096]).egg([0, 1.602, 0.026], [0.054, 0.06, 0.062]);
    s.melt(0.016)
      .cap([0, 1.668, 0.078], [0, 1.628, 0.103], 0.01, 0.014)
      .egg([0, 1.596, 0.082], [0.022, 0.009, 0.012])
      .egg([0, 1.583, 0.078], [0.02, 0.009, 0.012])
      .egg([0, 1.562, 0.07], [0.02, 0.016, 0.018]);
    for (const sx of [1, -1]) {
      s.egg([sx * 0.032, 1.69, 0.074], [0.03, 0.009, 0.014])
        .egg([sx * 0.046, 1.634, 0.06], [0.02, 0.016, 0.018])
        .egg([sx * 0.08, 1.645, -0.008], [0.01, 0.03, 0.018]);
      s.egg([sx * 0.031, 1.668, 0.088], [0.017, 0.01, 0.01], null, { cut: true });
    }
    g++;
    const face = o.face || 'glass',
      head = o.head || 'hood';
    if (face !== 'loupes' && face !== 'bare') {
      // a band of glass over the eyes, lit from inside a little
      s.melt(0.008)
        .use(M.PLAIN, 0.12, F_COAT)
        .tint(o.visor || '#241a30', 0)
        .on(J.HEAD, g)
        .add(
          (x, y, z) => {
            const r = Math.hypot(x / 0.083, (z + 0.004) / 0.108);
            return Math.max(
              Math.hypot(Math.max(Math.abs(r - 1) * 0.09 - 0.004, 0), Math.max(Math.abs(y - 1.668) - 0.021, 0)),
              0.012 - z,
            );
          },
          [-0.1, 1.63, 0],
          [0.1, 1.71, 0.13],
        );
      s.use(M.PLAIN)
        .tint(o.visorLight || '#7df0dc', o.visorGlow ?? 3)
        .add(
          (x, y, z) => {
            const r = Math.hypot(x / 0.085, (z + 0.004) / 0.11);
            return Math.max(
              Math.hypot(Math.max(Math.abs(r - 1) * 0.09 - 0.0025, 0), Math.max(Math.abs(y - 1.645) - 0.0028, 0)),
              0.012 - z,
            );
          },
          [-0.1, 1.63, 0],
          [0.1, 1.71, 0.13],
        );
    } else if (face === 'loupes') {
      // a glazier's magnifiers, pushed down over the eyes
      for (const sx of [1, -1]) {
        s.melt(0.006)
          .use(M.STEEL, 0.9)
          .tint('#b89a62')
          .on(J.HEAD, g)
          .cap([sx * 0.032, 1.67, 0.08], [sx * 0.035, 1.67, 0.122], 0.026, 0.022);
        s.use(M.PLAIN, 0.1)
          .tint('#ffcf8a', 2.4)
          .egg([sx * 0.035, 1.67, 0.14], [0.017, 0.017, 0.006]);
      }
      s.use(M.OILSKIN).tint('#2a221c').ring([0, 1.676, -0.008], 0.094, 0.008);
    }
    if (face === 'mask') {
      s.melt(0.012).use(M.RUBBER).tint('#3a3a3c').on(J.HEAD, g).egg([0, 1.594, 0.082], [0.046, 0.044, 0.04]);
      for (const sx of [1, -1]) {
        s.use(M.STEEL, 1)
          .tint('#8a8478')
          .cap([sx * 0.04, 1.588, 0.092], [sx * 0.062, 1.582, 0.108], 0.022, 0.024);
        s.use(M.PLAIN)
          .tint(o.visorLight || '#7df0dc', 2)
          .egg([sx * 0.064, 1.581, 0.115], [0.01, 0.01, 0.008]);
      }
    }
    if (face === 'scarf' || o.scarf) {
      s.melt(0.03)
        .use(M.CLOTH, 1, F_CLOTH)
        .tint(o.scarf || '#8a3a2a')
        .crease(0.008, 26, 0.4)
        .on(J.HEAD, ++g)
        .ring([0, 1.52, 0.004], 0.074, 0.034)
        .ring([0, 1.562, 0.012], 0.068, 0.028, qAxis([1, 0, 0], 0.18))
        .crease(0);
      if (face === 'scarf') s.egg([0, 1.588, 0.055], [0.06, 0.032, 0.05]);
    }
    g++;
    s.melt(0.02).on(J.HEAD, g);
    if (head === 'helmet') {
      // the couriers': a stoneware shell like half an egg, a fin of light down its back
      s.use(M.PLAIN, 0.55, F_COAT)
        .tint(o.shell || '#e6d9bf')
        .egg([0, 1.69, -0.016], [0.116, 0.126, 0.138])
        .egg([0, 1.628, -0.045], [0.106, 0.09, 0.108]);
      s.box([0, 1.66, 0.15], [0.085, 0.044, 0.085], 0.03, null, { cut: true }).box(
        [0, 1.5, 0.03],
        [0.2, 0.06, 0.2],
        0.01,
        null,
        { cut: true },
      );
      s.melt(0.004)
        .use(M.PLAIN, 0.6)
        .tint('#8a2f22')
        .add(
          (x, y, z) => {
            const d = Math.hypot(x / 0.118, (y - 1.69) / 0.128, (z + 0.016) / 0.14);
            return Math.max(Math.abs(d - 1) * 0.12 - 0.0035, Math.abs(Math.abs(x) - 0.03) - 0.006, 0.02 - (y - 1.6));
          },
          [-0.05, 1.6, -0.17],
          [0.05, 1.83, 0.14],
        );
      s.use(M.PLAIN)
        .tint(o.finLight || '#ff7a4a', 7)
        .cap([0, 1.795, -0.075], [0, 1.655, -0.158], 0.0055, 0.0065);
      s.use(M.STEEL).tint('#5a564c');
      for (const sx of [1, -1]) s.egg([sx * 0.112, 1.655, -0.012], [0.014, 0.03, 0.03], null, { k: 0.004 });
      s.use(M.RUBBER)
        .tint('#3a3632')
        .ring([0, 1.566, -0.032], 0.098, 0.01, qAxis([1, 0, 0], -0.12));
    } else if (head === 'hood') {
      s.use(cloth, 1, cf)
        .tint(dye)
        .melt(0.03)
        .crease(0.007, 20, 0.6)
        .egg([0, 1.672, -0.03], [0.118, 0.142, 0.138])
        .cap([0, 1.56, -0.055], [0, 1.47, -0.04], 0.11, 0.12)
        .crease(0);
      s.egg([0, 1.655, 0.075], [0.086, 0.112, 0.12], null, { cut: true, k: 0 });
      s.melt(0.004)
        .use(M.PLAIN)
        .tint(tape, tg * 0.8)
        .ring([0, 1.657, 0.06], 0.1, 0.005, qAxis([1, 0, 0], Math.PI / 2 - 0.1));
    } else if (head === 'souwester') {
      s.use(M.OILSKIN, 0.9, F_WET)
        .tint(o.hat || DYE[2])
        .egg([0, 1.735, -0.012], [0.104, 0.074, 0.12]);
      s.add(
        (x, y, z) => {
          const r = Math.hypot(x, z + 0.03),
            a = 1.725 - (r - 0.09) * 0.42 - Math.max(0, -z - 0.05) * 0.35;
          return Math.max(Math.abs(y - a) - 0.006, r - (0.175 + Math.max(0, -z) * 0.18));
        },
        [-0.24, 1.58, -0.3],
        [0.24, 1.78, 0.2],
        { k: 0.02 },
      );
    } else if (head === 'cap') {
      s.use(M.CLOTH, 1, F_CLOTH)
        .tint(o.hat || DYE[2])
        .crease(0.004, 24)
        .egg([0, 1.715, -0.018], [0.088, 0.066, 0.106])
        .ring([0, 1.7, -0.016], 0.086, 0.014)
        .crease(0);
    } else if (head === 'hair' || head === 'bun') {
      s.use(M.CLOTH, 0.7)
        .tint(o.hair || '#1c1512')
        .crease(0.006, 40, 2.5)
        .egg([0, 1.7, -0.03], [0.088, 0.082, 0.1])
        .egg([0, 1.655, -0.07], [0.074, 0.075, 0.05])
        .crease(0);
      s.box([0, 1.63, 0.12], [0.09, 0.075, 0.075], 0.03, null, { cut: true });
      if (head === 'bun')
        s.egg([0, 1.775, -0.085], [0.042, 0.04, 0.042]).cap([0.034, 1.8, -0.075], [-0.05, 1.765, -0.1], 0.004, 0.003);
    }
  }
  if (o.collar || (o.head !== 'hood' && o.head !== 'none' && top !== 'poncho'))
    s.melt(0.012)
      .use(cloth, 1, cf)
      .tint(dye)
      .crease(0.005, 22)
      .on(J.CHEST, ++g)
      .ring([0, 1.492, -0.014], 0.082, 0.026)
      .ring([0, 1.512, -0.018], 0.08, 0.018)
      .crease(0);
  if (o.bag) {
    s.melt(0.02)
      .use(M.OILSKIN, 1.1, F_WET)
      .tint(o.bag)
      .on(J.CHEST, ++g)
      .box([0, 1.24, -0.215], [0.135, 0.185, 0.072], 0.05);
    trim.push([J.CHEST, (m) => m.use(M.PLAIN).tint(tape, tg).bev(0, 1.19, -0.292, 0.2, 0.014, 0.01, 0.003)]);
    s.use(M.CLOTH)
      .tint('#2e2822')
      .on(J.CHEST)
      .cap([0.09, 1.46, -0.06], [0.1, 1.3, -0.15], 0.016)
      .cap([-0.09, 1.46, -0.06], [-0.1, 1.3, -0.15], 0.016);
  }

  const { mesh, skin } = s.build(top === 'poncho' ? { res, reach: 0.13, slack: 0.09 } : { res }),
    own = [...skin]; // a poncho's parts melt into each other from further off
  for (const [bone, sew] of trim) {
    const n = mesh.n;
    sew(mesh);
    for (let i = n; i < mesh.n; i++) own.push(bone, 0, 0, 0, 255, 0, 0, 0);
  }
  return { mesh: new GpuMesh(ctx, mesh, { skin: new Uint8Array(own) }), tris: mesh.ni / 3 };
}
/** A strip of tape round something: its middle, the way it is threaded, one way across, half axes, half its width. */
function band(m, c, axis, side, ra, rb, h, color, glow) {
  const y = norm(axis),
    x = norm(sub(side, mul(y, side[0] * y[0] + side[1] * y[1] + side[2] * y[2]))),
    z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
    N = 28;
  const P = (i, up, k = 1) => {
      const a = (i / N) * Math.PI * 2,
        p = Math.cos(a) * ra * k,
        q = Math.sin(a) * rb * k;
      return [0, 1, 2].map((j) => c[j] + x[j] * p + z[j] * q + y[j] * up);
    },
    D = (i) => {
      const a = (i / N) * Math.PI * 2;
      return norm([0, 1, 2].map((j) => (x[j] * Math.cos(a)) / ra + (z[j] * Math.sin(a)) / rb));
    };
  m.use(M.PLAIN, 1).tint(color, glow);
  for (let i = 0; i < N; i++) {
    const n = D(i + 0.5);
    m.quad(P(i + 1, -h), P(i, -h), P(i, h), P(i + 1, h), { n });
    m.quad(P(i + 1, h), P(i, h), P(i, h, 0.93), P(i + 1, h, 0.93), { n: y });
    m.quad(P(i + 1, -h, 0.93), P(i, -h, 0.93), P(i, -h), P(i + 1, -h), { n: mul(y, -1) });
  }
}

// ---------------------------------------------------------------- poses

/** A skeleton in a pose: place and turn of the hips, a turn for each joint against its rest. */
export class Skeleton {
  constructor() {
    this.root = [0, 0, 0]; // moves the hips from where they rest
    this.q = REST.map(() => qIdent());
    this.p = REST.map((v) => v.slice());
    this.r = REST.map(() => qIdent());
    this.out = new Float32Array(BONES * 12);
    this.was = new Float32Array(BONES * 12);
    this.fresh = true;
  }
  reset() {
    for (const q of this.q) {
      q[0] = q[1] = q[2] = 0;
      q[3] = 1;
    }
    this.root[0] = this.root[1] = this.root[2] = 0;
    return this;
  }
  set(j, q) {
    this.q[j] = q;
    return this;
  }
  /** Works out where every joint is. */
  solve(from = 0) {
    for (let i = from; i < BONES; i++) {
      const a = PARENT[i];
      if (a < 0) {
        this.p[i] = add(REST[i], this.root);
        this.r[i] = this.q[i];
        continue;
      }
      this.p[i] = add(this.p[a], qRot(this.r[a], sub(REST[i], REST[a])));
      this.r[i] = qMul(this.r[a], this.q[i]);
    }
    return this;
  }
  /** Puts the end of a limb (joints a, b, c) at a place in the figure's space, the middle joint towards `pole`. */
  reach(a, b, c, target, pole, turn = null) {
    const S = this.p[a],
      l1 = len(sub(REST[b], REST[a])),
      l2 = len(sub(REST[c], REST[b]));
    let d = sub(target, S),
      L = len(d);
    const max = (l1 + l2) * 0.9995;
    if (L > max) {
      d = mul(d, max / L);
      L = max;
    }
    const n = norm(d),
      x = clamp((l1 * l1 + L * L - l2 * l2) / (2 * L), -l1, l1),
      h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    let pl = sub(pole, mul(n, dot(pole, n)));
    pl = len(pl) > 1e-5 ? norm(pl) : norm(cross(n, [0, 0, 1]));
    const E = add(S, add(mul(n, x), mul(pl, h))),
      T = add(S, d);
    const u0 = norm(sub(REST[b], REST[a])),
      v0 = norm(sub(REST[c], REST[b]));
    this.r[a] = qFromTo(u0, norm(sub(E, S)));
    this.p[b] = E;
    this.r[b] = qFromTo(v0, norm(sub(T, E)));
    this.p[c] = T;
    this.r[c] = turn || this.r[b];
    return this;
  }
  /** The bones as the shader wants them: three rows each. Keeps the last ones for the movement of the picture. */
  bones() {
    this.was.set(this.out);
    for (let i = 0; i < BONES; i++) {
      const [x, y, z, w] = this.r[i],
        c = REST[i],
        p = this.p[i],
        o = i * 12,
        m = this.out;
      const m00 = 1 - 2 * (y * y + z * z),
        m01 = 2 * (x * y - z * w),
        m02 = 2 * (x * z + y * w),
        m10 = 2 * (x * y + z * w),
        m11 = 1 - 2 * (x * x + z * z),
        m12 = 2 * (y * z - x * w),
        m20 = 2 * (x * z - y * w),
        m21 = 2 * (y * z + x * w),
        m22 = 1 - 2 * (x * x + y * y);
      m[o] = m00;
      m[o + 1] = m01;
      m[o + 2] = m02;
      m[o + 3] = p[0] - (m00 * c[0] + m01 * c[1] + m02 * c[2]);
      m[o + 4] = m10;
      m[o + 5] = m11;
      m[o + 6] = m12;
      m[o + 7] = p[1] - (m10 * c[0] + m11 * c[1] + m12 * c[2]);
      m[o + 8] = m20;
      m[o + 9] = m21;
      m[o + 10] = m22;
      m[o + 11] = p[2] - (m20 * c[0] + m21 * c[1] + m22 * c[2]);
    }
    if (this.fresh) {
      this.was.set(this.out);
      this.fresh = false;
    }
    return this.out;
  }
}

const X = (a) => qAxis([1, 0, 0], a),
  Y = (a) => qAxis([0, 1, 0], a),
  Zq = (a) => qAxis([0, 0, 1], a);

/** Standing or walking. phase in radians, stride 0..1.3, o.talk, o.lean, o.look (turn of the head) */
export function poseWalk(k, phase, stride, o = {}) {
  k.reset();
  const s = Math.sin(phase),
    c = Math.cos(phase),
    breathe = Math.sin((o.time || 0) * 1.6 + (o.seed || 0)) * 0.012,
    sway = (1 - Math.min(1, stride)) * Math.sin((o.time || 0) * 0.5 + (o.seed || 0) * 3);
  k.root = [sway * 0.018 - s * 0.012 * stride, -0.018 - 0.022 * stride + Math.abs(c) * 0.03 * stride, 0];
  k.set(0, qMul(Y(s * 0.1 * stride), Zq(sway * 0.03)));
  k.set(1, X(0.04 + 0.05 * stride + (o.lean || 0) + breathe))
    .set(2, qMul(Y(-s * 0.2 * stride + (o.twist || 0)), X(breathe)))
    .set(3, qMul(Y((o.look || 0) + sway * 0.12), X((o.nod || 0) - 0.04)));
  k.set(16, X(-c * 0.1 * stride)).set(17, X(c * 0.1 * stride));
  if (o.jaw) k.set(J.JAW, X(o.jaw));
  k.solve();
  // feet along the ground: back while down, up and forward while lifted
  for (const [sg, a, b, d] of [
    [1, J.HPL, J.KNL, J.ANL],
    [-1, J.HPR, J.KNR, J.ANR],
  ]) {
    const ph = phase + (sg > 0 ? 0 : Math.PI),
      up = Math.max(0, Math.cos(ph)),
      f = Math.sin(ph) * 0.34 * stride,
      pitch = stride * (up * 0.5 - Math.max(0, -Math.sin(ph)) * 0.45 * (1 - up) + Math.max(0, Math.sin(ph)) * 0.22);
    const w = 0.105 + (o.wide || 0);
    k.reach(
      a,
      b,
      d,
      [sg * w + (o.stance ? sg * 0.02 : 0), 0.085 + up * 0.11 * stride, f - 0.018 + (o.stance ? sg * o.stance : 0)],
      [sg * 0.1, 0, 1],
      qMul(Y(sg * 0.12), X(pitch)),
    );
  }
  // arms swing against the legs, or do what they are told
  for (const [sg, a, b, d] of [
    [1, J.SHL, J.ELL, J.HAL],
    [-1, J.SHR, J.ELR, J.HAR],
  ]) {
    const S0 = k.p[a],
      sw = -Math.sin(phase + (sg > 0 ? 0 : Math.PI)) * stride,
      want = sg > 0 ? o.handL : o.handR;
    const t = want ? want : [S0[0] + sg * 0.075, S0[1] - 0.515 + Math.abs(sw) * 0.035, S0[2] + 0.05 + sw * 0.2];
    k.reach(a, b, d, t, want ? [sg * 0.8, -1, -0.5] : [sg * 0.25, 0, -1]);
  }
  return k;
}

/** Asleep on the ground against a crate: legs out, chin down, one hand open beside them. */
export function poseSlump(k, o = {}) {
  k.reset();
  const b = Math.sin((o.time || 0) * 0.9 + (o.seed || 0)) * 0.016;
  k.root = [0, -0.83, 0.06];
  k.set(0, X(-0.42))
    .set(1, X(-0.02 + b))
    .set(2, qMul(Zq(0.1), X(0.1 + b)))
    .set(3, qMul(Zq(0.24), X(0.52 - b)));
  k.set(16, X(-1.25)).set(17, X(-1.15));
  k.solve();
  k.reach(J.HPL, J.KNL, J.ANL, [0.2, 0.09, 0.92], [0.5, 0.8, 0.2], qMul(Y(0.35), X(-0.25)));
  k.reach(J.HPR, J.KNR, J.ANR, [-0.26, 0.09, 0.52], [-0.35, 1, 0.5], qMul(Y(-0.25), X(0.05)));
  k.reach(J.SHL, J.ELL, J.HAL, [0.42, 0.09, 0.22], [0.9, 0.2, -0.5]);
  k.reach(J.SHR, J.ELR, J.HAR, [-0.1, 0.34, 0.3], [-0.9, 0.1, -0.3]);
  return k;
}

/** Sitting on a crate or a stool at a height. */
export function poseSit(k, h, o = {}) {
  k.reset();
  const t = o.time || 0,
    b = Math.sin(t * 1.5 + (o.seed || 0)) * 0.012;
  k.root = [0, h - 0.96 + 0.12, 0];
  k.set(0, X(-0.12))
    .set(1, X(0.18 + (o.lean || 0) + b))
    .set(2, X(0.12))
    .set(3, qMul(Y(Math.sin(t * 0.4 + (o.seed || 0)) * 0.35 + (o.look || 0)), X((o.nod || 0) - 0.12)));
  k.set(16, X(-1.0)).set(17, X(-1.0));
  k.solve();
  for (const [sg, a, c, d] of [
    [1, J.HPL, J.KNL, J.ANL],
    [-1, J.HPR, J.KNR, J.ANR],
  ])
    k.reach(a, c, d, [sg * 0.15, 0.085, (o.feet ?? 0.42) + sg * 0.05], [sg * 0.25, 0.6, 1], Y(sg * 0.2));
  for (const [sg, a, c, d] of [
    [1, J.SHL, J.ELL, J.HAL],
    [-1, J.SHR, J.ELR, J.HAR],
  ])
    k.reach(a, c, d, (sg > 0 ? o.handL : o.handR) || [sg * 0.13, h + 0.2, 0.3], [sg, -0.4, -0.6]);
  return k;
}
