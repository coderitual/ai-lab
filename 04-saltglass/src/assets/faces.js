// Heads. Hedda behind her counter and Marit Sund in her dock are the two one stands close to; the crowd's four are the
// same head under a hood, a storm hat, a cap or a bun, grown in coarser cells. The jaw moves when they speak.
// Everybody wears glass over their eyes, as people here do out of doors and at work.
//
// Built where a figure's head is at rest (see figure.js) and hung on the same bones.

import { Sdf } from '../engine/sdf.js';
import { GpuMesh, F_COAT, F_CLOTH, F_WET } from '../engine/mesh.js';
import { M } from './materials.js';
import { J, DYE } from './figure.js';
import { colorOf } from './kit.js';
import { chain, translate, rotX, rotY, rotZ, qAxis, clamp, TAU } from '../engine/math.js';

export const FACES = {
  hedda: {
    skin: '#b97f5c',
    rose: '#ba7857',
    lip: '#8f4238',
    wide: 1.06,
    full: 1.12,
    age: 0.7,
    hair: '#4a2418',
    brow: '#3a1c12',
    wear: 'kerchief',
    eyes: 'steam',
  },
  marit: {
    skin: '#c39a7c',
    rose: '#c39277',
    lip: '#a87260',
    wide: 0.96,
    full: 0.86,
    age: 1.35,
    hair: '#c9c4ba',
    brow: '#a8a298',
    wear: 'bun',
    eyes: 'loupes',
  },
  // the crowd
  hood: {
    crowd: true,
    skin: '#a5765a',
    rose: '#a87257',
    lip: '#7a4436',
    wide: 1.0,
    full: 0.95,
    age: 1.0,
    hair: '#1c1614',
    brow: '#1c1614',
    wear: 'hood',
    eyes: 'goggles',
    mouth: 'breather',
    scarf: '#3a3630',
  },
  souwester: {
    crowd: true,
    skin: '#a87452',
    rose: '#ab6c4e',
    lip: '#80483a',
    wide: 1.05,
    full: 1.05,
    age: 1.3,
    hair: '#8a8278',
    brow: '#8a8278',
    beard: '#8f877c',
    wear: 'souwester',
    eyes: 'goggles',
    scarf: '#8a3a2a',
  },
  poncho: {
    crowd: true,
    skin: '#8a5c40',
    rose: '#8c553c',
    lip: '#6e352c',
    wide: 0.98,
    full: 1.0,
    age: 0.6,
    hair: '#120e0d',
    brow: '#120e0d',
    wear: 'bun',
    eyes: 'visor',
    edge: '#ff9a6a',
    scarf: '#c08a34',
  },
  // the one who plays
  courier: {
    crowd: true,
    skin: '#a9775a',
    rose: '#ab7056',
    lip: '#8a4f40',
    wide: 1.0,
    full: 0.95,
    age: 0.8,
    hair: '#2a1c16',
    brow: '#2a1c16',
    wear: 'helmet',
    eyes: 'visor',
    tall: 1.75,
    edge: '#ff9a5a',
    scarf: '#8a2f22',
  },
  jacket: {
    crowd: true,
    skin: '#c89a78',
    rose: '#c88e70',
    lip: '#a06a58',
    wide: 1.0,
    full: 0.95,
    age: 0.9,
    hair: '#3a2418',
    brow: '#3a2418',
    wear: 'cap',
    eyes: 'visor',
    edge: '#7df0dc',
    scarf: '#2c3a40',
  },
};

export function buildHead(ctx, o, res = 0.0034) {
  const s = new Sdf(),
    W = o.wide,
    F = o.full,
    both = (fn) => {
      fn(1);
      fn(-1);
    };
  // what is below the line of the lips, back to the hinge under the ear, goes with the jaw
  s.on([J.HEAD, J.JAW], 1).weigh((p) => {
    const line = 1.5996 + clamp((0.085 - p[2]) / 0.085) * 0.03;
    return clamp((line + 0.0016 - p[1]) / 0.005) * clamp((p[1] - 1.518) / 0.026) * clamp((p[2] + 0.03) / 0.03);
  });
  const skin = (r = 1.05) => s.use(M.SKIN, r, F_CLOTH).tint(o.skin),
    rose = () => s.use(M.SKIN, 0.95, F_CLOTH).tint(o.rose),
    lip = () => s.use(M.SKIN, 0.86, F_CLOTH).tint(o.lip);
  // ---- the bones of it
  skin().melt(0.03);
  s.egg([0, 1.692, -0.018], [0.0735 * W, 0.09, 0.092]).egg([0, 1.642, 0.02], [0.058 * W, 0.07, 0.066]);
  both((q) => {
    s.cap([q * 0.004, 1.571, 0.06], [q * 0.049 * W, 1.606, 0.002], 0.019 * F, 0.023 * F);
    s.egg([q * 0.041 * W, 1.647, 0.05], [0.023, 0.016, 0.022], null, { k: 0.022 });
  });
  s.egg([0, 1.5595, 0.0735], [0.0165, 0.013, 0.013], null, { k: 0.018 }).egg(
    [0, 1.6005, 0.073],
    [0.0262, 0.02, 0.0208],
    null,
    { k: 0.018 },
  );
  s.cap([-0.034 * W, 1.6905, 0.0705], [0.034 * W, 1.6905, 0.0705], 0.0112, 0.0112, { k: 0.022 });
  rose();
  both((q) => s.egg([q * 0.037 * W, 1.6195, 0.0545], [0.0225 * F, 0.0215, 0.0225 * F], null, { k: 0.026 }));
  // nose
  skin();
  s.cap([0, 1.685, 0.079], [0, 1.644, 0.101], 0.0068, 0.0092, { k: 0.014 });
  rose();
  s.egg([0, 1.6385, 0.1045], [0.0108, 0.0092, 0.0092], null, { k: 0.009 });
  both((q) => s.egg([q * 0.0112, 1.6345, 0.0945], [0.007, 0.0066, 0.0085], null, { k: 0.007 }));
  // lids, closed behind the glass; pouches under them
  skin();
  both((q) => {
    s.egg([q * 0.0315, 1.6675, 0.0725], [0.0148, 0.0118, 0.0118], null, { k: 0.008 });
    s.egg([q * 0.0325, 1.6525, 0.0735], [0.0135, 0.005 * o.age, 0.007], null, { k: 0.008 });
  });
  // ears
  both((q) => {
    s.egg([q * 0.0735 * W, 1.652, -0.008], [0.0072, 0.0295, 0.0165], qAxis([1, 0, 0], -0.18), { k: 0.01 });
    s.egg([q * 0.0745 * W, 1.6285, 0.001], [0.0062, 0.009, 0.0075], null, { k: 0.008 });
    s.egg([q * 0.0805 * W, 1.6535, -0.0065], [0.004, 0.0175, 0.0085], qAxis([1, 0, 0], -0.18), {
      cut: true,
      soft: 0.006,
    });
  });
  // neck
  s.melt(0.028).cap([0, 1.455, -0.022], [0, 1.585, -0.01], 0.054 * F, 0.05 * F);
  both((q) => s.cap([q * 0.044, 1.59, -0.012], [q * 0.012, 1.462, 0.03], 0.01, 0.0088, { k: 0.014 }));
  // hollows: eyes, nostrils, beside the mouth, over the lip, the brow's lines
  both((q) => {
    s.egg([q * 0.0305, 1.6735, 0.0985], [0.019, 0.0115, 0.0165], null, { cut: true, soft: 0.014 });
    s.egg([q * 0.0062, 1.6288, 0.1], [0.003, 0.0024, 0.0046], null, { cut: true, soft: 0.003 });
    s.cap([q * 0.019, 1.6395, 0.09], [q * 0.0345 * W, 1.604, 0.0705], 0.0016, 0.0012, {
      cut: true,
      soft: 0.0055 * o.age,
    });
    s.cap([q * 0.029, 1.595, 0.077], [q * 0.031, 1.579, 0.068], 0.001, 0.0008, { cut: true, soft: 0.004 * o.age });
    s.cap([q * 0.0545 * W, 1.664, 0.056], [q * 0.064 * W, 1.66, 0.042], 0.0006, 0.0006, {
      cut: true,
      soft: 0.0035 * o.age,
    });
  });
  s.cap([0, 1.624, 0.1005], [0, 1.612, 0.0985], 0.0022, 0.0022, { cut: true, soft: 0.005 });
  s.cap([-0.012, 1.58, 0.09], [0.012, 1.58, 0.09], 0.001, 0.001, { cut: true, soft: 0.007 });
  for (const y of [1.709, 1.719])
    s.cap([-0.03, y, 0.0765 - (y - 1.7) * 0.4], [0.03, y, 0.0765 - (y - 1.7) * 0.4], 0.0007, 0.0007, {
      cut: true,
      soft: 0.0035 * o.age,
    });
  // lips, the line between them, the dark behind it
  lip();
  both((q) => {
    s.cap([q * 0.0045, 1.6052, 0.0948], [q * 0.015, 1.6036, 0.0908], 0.0034, 0.0029, { k: 0.005 }).cap(
      [q * 0.015, 1.6036, 0.0908],
      [q * 0.0245, 1.6002, 0.0806],
      0.0029,
      0.0013,
      { k: 0.004 },
    );
    s.cap([q * 0.01, 1.5946, 0.0928], [q * 0.0165, 1.5964, 0.0895], 0.0044 * F, 0.0032, { k: 0.005 }).cap(
      [q * 0.0165, 1.5964, 0.0895],
      [q * 0.0245, 1.5996, 0.0806],
      0.0032,
      0.0012,
      { k: 0.004 },
    );
  });
  s.cap([-0.01, 1.5946, 0.0928], [0.01, 1.5946, 0.0928], 0.0046 * F, 0.0046 * F, { k: 0.005 });
  both((q) =>
    s
      .cap([0, 1.6, 0.099], [q * 0.015, 1.5999, 0.0945], 0.0012, 0.0011, { cut: true, soft: 0.0022 })
      .cap([q * 0.015, 1.5999, 0.0945], [q * 0.0262, 1.5998, 0.082], 0.0011, 0.0007, { cut: true, soft: 0.0022 }),
  );
  s.use(M.SKIN, 0.8).tint('#2a0e0c').on(J.HEAD, 2).melt(0.004).egg([0, 1.5985, 0.078], [0.02, 0.0085, 0.013]);
  // brows
  s.use(M.CLOTH, 0.8, F_CLOTH).tint(o.brow).on(J.HEAD, 3).melt(0.003).crease(0.001, 260, 0.35);
  both((q) =>
    s
      .cap([q * 0.0135, 1.693, 0.0815], [q * 0.033, 1.6975, 0.0755], 0.0034, 0.003)
      .cap([q * 0.033, 1.6975, 0.0755], [q * 0.049 * W, 1.6915, 0.061], 0.003, 0.0014),
  );
  s.crease(0);
  const face = s.build({ res, reach: 0.032, slack: 0.01 });

  // ---- hair, cloth: coarser
  const h = new Sdf();
  let g = 1;
  const strands = () => h.use(M.PLAIN, 1.0, F_CLOTH).tint(o.hair).crease(0.0026, 120, 0.1);
  h.on(J.HEAD, g).melt(0.014);
  strands();
  if (o.wear === 'kerchief') {
    both((q) => {
      h.cap([q * 0.05, 1.718, 0.044], [q * 0.069 * W, 1.686, 0.02], 0.007, 0.0085);
      h.cap([q * 0.069 * W, 1.686, 0.02], [q * 0.0735 * W, 1.648, 0.017], 0.007, 0.0035);
    });
    h.on(J.HEAD, ++g).use(M.CLOTH, 1.1, F_CLOTH).tint('#c98f2e').melt(0.022).crease(0.0036, 34, 0.7);
    h.egg([0, 1.712, -0.023], [0.088 * W, 0.088, 0.101])
      .egg([0, 1.67, -0.06], [0.07, 0.08, 0.056])
      .egg([0, 1.61, 0.07], [0.09, 0.108, 0.09], null, { cut: true, soft: 0.006 })
      .box([0, 1.56, 0.02], [0.2, 0.06, 0.2], 0.01, null, { cut: true, soft: 0.01 });
    h.crease(0.0018, 60).add(
      (x, y, z) => {
        const R = Math.hypot(x / (0.089 * W), (z + 0.022) / 0.1),
          a = 1.722 - (0.078 - z) * 0.42;
        return Math.hypot((R - 1) * 0.092, y - a) - 0.0082;
      },
      [-0.11, 1.61, -0.14],
      [0.11, 1.75, 0.1],
      { k: 0.006 },
    ); // the rolled edge
    h.crease(0.003, 40)
      .egg([0, 1.615, -0.118], [0.019, 0.015, 0.015], null, { k: 0.01 })
      .cap([0.008, 1.61, -0.122], [0.04, 1.545, -0.125], 0.013, 0.006, { k: 0.01 })
      .cap([-0.008, 1.61, -0.122], [-0.034, 1.555, -0.132], 0.012, 0.005, { k: 0.01 })
      .crease(0);
  } else if (o.wear === 'hood') {
    // oilskin over the head and down on the shoulders, open for the face, its edge rolled round a cord
    h.on(J.HEAD, ++g)
      .use(M.OILSKIN, 1, F_WET)
      .tint(DYE[0])
      .melt(0.03)
      .crease(0.005, 24, 0.7)
      .egg([0, 1.682, -0.03], [0.108, 0.13, 0.128])
      .cap([0, 1.57, -0.042], [0, 1.472, -0.03], 0.1, 0.118);
    h.egg([0, 1.656, 0.105], [0.08, 0.102, 0.118], null, { cut: true, soft: 0.004 })
      .crease(0.002, 60)
      .add(
        (x, y, z) => {
          const e = Math.hypot(x / 0.083, (y - 1.656) / 0.105);
          return Math.hypot((e - 1) * 0.092, z - 0.048 + (y - 1.656) * 0.22 + x * x * 2.2) - 0.0088;
        },
        [-0.12, 1.52, -0.02],
        [0.12, 1.8, 0.12],
        { k: 0.008 },
      )
      .crease(0);
  } else if (o.wear === 'helmet') {
    // the couriers': a stoneware shell like half an egg, open for the glass
    h.on(J.HEAD, ++g)
      .use(M.PLAIN, 0.55, F_COAT)
      .tint('#e6d9bf')
      .melt(0.02)
      .crease(0)
      .egg([0, 1.69, -0.016], [0.116, 0.126, 0.138])
      .egg([0, 1.628, -0.045], [0.106, 0.09, 0.108]);
    h.box([0, 1.66, 0.15], [0.085, 0.044, 0.085], 0.03, null, { cut: true, soft: 0.004 }).box(
      [0, 1.5, 0.03],
      [0.2, 0.06, 0.2],
      0.01,
      null,
      { cut: true, soft: 0.003 },
    );
  } else if (o.wear === 'cap') {
    // a docker's knitted cap, turned up twice
    both((q) => {
      h.cap([q * 0.056, 1.708, 0.036], [q * 0.071 * W, 1.676, 0.006], 0.006, 0.008);
      h.cap([q * 0.071 * W, 1.676, 0.006], [q * 0.0745 * W, 1.638, 0.006], 0.007, 0.0035).cap(
        [q * 0.0745 * W, 1.69, -0.018],
        [q * 0.056, 1.642, -0.07],
        0.011,
        0.015,
      );
    });
    h.egg([0, 1.678, -0.056], [0.08 * W, 0.064, 0.058]);
    h.on(J.HEAD, ++g)
      .use(M.CLOTH, 1.6, F_CLOTH)
      .tint(DYE[2])
      .melt(0.016)
      .crease(0.0016, 150, 0.35)
      .egg([0, 1.734, -0.024], [0.085 * W, 0.078, 0.098])
      .box([0, 1.6, 0.0], [0.2, 0.098, 0.2], 0.01, null, { cut: true, soft: 0.006 });
    h.add(
      (x, y, z) => {
        const e = Math.hypot(x / (0.089 * W), (z + 0.023) / 0.103);
        return (
          Math.hypot(
            Math.max(Math.abs(e - 1) * 0.095 - 0.0035, 0),
            Math.max(Math.abs(y - 1.715 - z * 0.1) - 0.015, 0),
          ) - 0.006
        );
      },
      [-0.12, 1.67, -0.16],
      [0.12, 1.76, 0.11],
      { k: 0.006 },
    ).crease(0);
  } else if (o.wear === 'souwester') {
    // the crown of a storm hat; its brim is turned further down
    both((q) => {
      h.cap([q * 0.058, 1.7, 0.033], [q * 0.072 * W, 1.67, 0.004], 0.008, 0.01);
      h.cap([q * 0.072 * W, 1.67, 0.004], [q * 0.074 * W, 1.62, 0.006], 0.01, 0.008);
    });
    h.egg([0, 1.635, -0.07], [0.072, 0.056, 0.044]);
    h.on(J.HEAD, ++g)
      .use(M.OILSKIN, 0.9, F_WET)
      .tint(DYE[2])
      .melt(0.012)
      .crease(0.002, 30, 0.5)
      .egg([0, 1.73, -0.018], [0.09 * W, 0.076, 0.104])
      .box([0, 1.6, 0.0], [0.2, 0.106, 0.2], 0.01, null, { cut: true, soft: 0.004 })
      .crease(0);
  } else {
    h.egg([0, 1.702, -0.019], [0.0815 * W, 0.088, 0.099]).egg([0, 1.658, -0.064], [0.074, 0.07, 0.052]);
    h.egg([0, 1.626, 0.08], [0.086, 0.101, 0.08], null, { cut: true, soft: 0.004 }).box(
      [0, 1.552, 0.02],
      [0.2, 0.05, 0.2],
      0.01,
      null,
      { cut: true, soft: 0.01 },
    );
    h.on(J.HEAD, ++g)
      .egg([0.004, 1.776, -0.09], [0.041, 0.038, 0.04])
      .ring([0.004, 1.76, -0.076], 0.031, 0.0085, qAxis([1, 0, 0], -0.7), { k: 0.008 })
      .crease(0);
  }
  if (o.beard) {
    h.on([J.HEAD, J.JAW], ++g)
      .weigh((p) => clamp((1.6 - p[1]) / 0.005) * clamp((p[2] + 0.03) / 0.03))
      .use(M.CLOTH, 1.4, F_CLOTH)
      .tint(o.beard)
      .melt(0.012)
      .crease(0.003, 130, 0.35)
      .egg([0, 1.556, 0.066], [0.042, 0.036, 0.036]);
    both((q) =>
      h
        .cap([q * 0.02, 1.568, 0.064], [q * 0.056 * W, 1.602, 0.02], 0.02, 0.017)
        .cap([q * 0.056 * W, 1.602, 0.02], [q * 0.07 * W, 1.648, 0.006], 0.01, 0.005)
        .cap([0, 1.6125, 0.096], [q * 0.025, 1.602, 0.085], 0.0045, 0.003),
    );
    h.crease(0);
  }
  // a scarf wound twice
  if (o.wear !== 'hood')
    h.on(J.HEAD, ++g)
      .use(M.CLOTH, 1.2, F_CLOTH)
      .tint(o.scarf || (o.wear === 'bun' ? '#a8452c' : '#2f5f66'))
      .melt(0.012)
      .crease(0.005, 40, 0.5)
      .ring([0, 1.488, 0.0], 0.076, 0.023)
      .ring([0.002, 1.518, 0.001], 0.069, 0.019, qAxis([0, 0, 1], 0.12))
      .cap([0.045, 1.5, 0.07], [0.06, 1.36, 0.15], 0.026, 0.03)
      .crease(0);
  const more = h.build({ res: res * 2, reach: 0.032, slack: 0.012 });

  // ---- glass and metal, turned rather than grown
  const m = face.mesh,
    skinOf = [...face.skin],
    only = (from) => {
      for (let i = from; i < m.n; i++) skinOf.push(J.HEAD, 0, 0, 0, 255, 0, 0, 0);
    };
  m.append(more.mesh);
  skinOf.push(...more.skin);
  const n0 = m.n,
    z = Math.PI / 2;
  if (o.eyes === 'steam') {
    // round spectacles, clouded from the pots
    for (const q of [1, -1])
      m.at(chain(translate(q * 0.0335, 1.6665, 0.0985), rotY(q * 0.13), rotX(z - 0.04)), (k) => {
        k.use(M.STEEL, 0.85)
          .tint('#c0a060')
          .lathe(
            [
              [0.0232, -0.0014],
              [0.0252, -0.0006],
              [0.0252, 0.0012],
              [0.0232, 0.002],
              [0.0222, 0.0004],
              [0.0232, -0.0014],
            ],
            { seg: 40, crease: 0.7 },
          );
        k.use(M.PLAIN, 0.34, F_COAT)
          .tint('#b9c8c2', 0.05)
          .lathe(
            [
              [0.0226, 0.0006],
              [0.015, 0.0021],
              [0.0001, 0.0028],
            ],
            { seg: 36, crease: 2 },
          );
        k.lathe(
          [
            [0.0001, -0.0006],
            [0.0226, 0.0],
          ],
          { seg: 36 },
        );
      });
    m.use(M.STEEL, 0.85)
      .tint('#c0a060')
      .tube(
        [
          [-0.0088, 1.669, 0.101],
          [-0.0045, 1.6725, 0.1042],
          [0.0045, 1.6725, 0.1042],
          [0.0088, 1.669, 0.101],
        ],
        0.0013,
        7,
      );
    for (const q of [1, -1])
      m.tube(
        [
          [q * 0.0582, 1.669, 0.0945],
          [q * 0.069, 1.6685, 0.08],
          [q * 0.08 * W, 1.665, 0.005],
          [q * 0.08 * W, 1.648, -0.019],
        ],
        0.0012,
        6,
      );
    for (const q of [1, -1]) {
      m.use(M.STEEL, 0.8)
        .tint('#c0a060')
        .cyl([q * 0.0765 * W, 1.6205, 0.001], [q * 0.0765 * W, 1.608, 0.001], 0.0006, 0.0006, 5, 0);
      m.use(M.PLAIN, 0.12, F_COAT)
        .tint(colorOf('coral'), 1.1)
        .sphere([q * 0.0765 * W, 1.6005, 0.001], 0.0078, 14, 10);
    }
  } else if (o.eyes === 'goggles') {
    // round storm glasses, dark, on a rubber strap
    for (const q of [1, -1])
      m.at(chain(translate(q * 0.0335, 1.669, 0.088), rotY(q * 0.22), rotX(z - 0.04)), (k) => {
        k.use(M.RUBBER)
          .tint('#2a2624')
          .lathe(
            [
              [0.024, -0.01],
              [0.0275, 0.0],
              [0.0262, 0.007],
              [0.024, 0.008],
            ],
            { seg: 26, crease: 0.7 },
          );
        k.use(M.STEEL, 0.9)
          .tint('#a88a54')
          .lathe(
            [
              [0.0262, 0.007],
              [0.0258, 0.011],
              [0.0222, 0.0118],
              [0.0218, 0.0085],
            ],
            { seg: 26, crease: 0.7 },
          );
        k.use(M.PLAIN, 0.07, F_COAT)
          .tint('#0d1c20')
          .lathe(
            [
              [0.0224, 0.0086],
              [0.014, 0.0112],
              [0.0001, 0.0122],
            ],
            { seg: 26 },
          );
      });
    m.use(M.RUBBER)
      .tint('#2a2624')
      .tube(
        [
          [-0.01, 1.674, 0.096],
          [0, 1.677, 0.0985],
          [0.01, 1.674, 0.096],
        ],
        0.0032,
        6,
      );
    if (o.wear !== 'hood')
      m.tube(
        [
          [0.056, 1.674, 0.079],
          [0.077 * W, 1.679, 0.03],
          [0.084 * W, 1.686, -0.025],
          [0.062, 1.692, -0.096],
          [0, 1.694, -0.12],
          [-0.062, 1.692, -0.096],
          [-0.084 * W, 1.686, -0.025],
          [-0.077 * W, 1.679, 0.03],
          [-0.056, 1.674, 0.079],
        ],
        0.005,
        6,
      );
    else
      for (const q of [1, -1])
        m.tube(
          [
            [q * 0.056, 1.674, 0.079],
            [q * 0.078, 1.678, 0.042],
            [q * 0.086, 1.68, 0.02],
          ],
          0.005,
          6,
        );
  } else if (o.eyes === 'visor') {
    // a band of smoked glass from temple to temple, a line of light along its lower edge
    const N = 22,
      T = o.tall || 1,
      vy = 1.669 - (T - 1) * 0.01,
      P = (i, y, d) => {
        const a = ((i / N) * 2 - 1) * (T > 1 ? 1.05 : 1.38),
          k = 1 + d / 0.09;
        return [
          Math.sin(a) * (T > 1 ? 0.098 : 0.084) * W * k,
          y - Math.abs(Math.sin(a)) * 0.004,
          -0.006 + Math.cos(a) * 0.113 * k,
        ];
      };
    for (let i = 0; i < N; i++) {
      const e = (j) => 0.0205 * T * (1 - 0.35 * Math.abs((j / N) * 2 - 1) ** 3),
        A = [
          P(i, vy - e(i), 0),
          P(i + 1, vy - e(i + 1), 0),
          P(i + 1, vy + e(i + 1), -0.004),
          P(i, vy + e(i), -0.004),
        ],
        nn = (j) => {
          const c = ((j / N) * 2 - 1) * 1.38;
          return [Math.sin(c), 0.05, Math.cos(c)];
        };
      m.use(M.PLAIN, 0.06, F_COAT)
        .tint('#120e1a')
        .quad(A[0], A[1], A[2], A[3], { n: nn(i + 0.5) });
      m.use(M.STEEL, 0.9)
        .tint('#6a6660')
        .quad(
          A[3],
          A[2],
          [A[2][0] * 0.95, A[2][1] + 0.001, A[2][2] * 0.95 - 0.001],
          [A[3][0] * 0.95, A[3][1] + 0.001, A[3][2] * 0.95 - 0.001],
        );
    }
    m.use(M.PLAIN)
      .tint(o.edge, 3)
      .tube(
        [...Array(N + 1)].map((_, i) => P(i, vy - 0.021 * T * (1 - 0.35 * Math.abs((i / N) * 2 - 1) ** 3), 0.0004)),
        0.0016,
        5,
      );
    m.use(M.PANEL, 0.9).tint('#2c2a30');
    if (T === 1) for (const q of [1, -1]) m.bev(q * 0.0835 * W, 1.665, 0.008, 0.009, 0.03, 0.036, 0.003);
  } else {
    // a glazier's loupes on a leather band
    for (const q of [1, -1])
      m.at(chain(translate(q * 0.0325, 1.6675, 0.086), rotY(q * 0.1), rotX(z)), (k) => {
        k.use(M.STEEL, 0.85)
          .tint('#b89a5c')
          .lathe(
            [
              [0.0225, -0.004],
              [0.0235, 0.004],
              [0.0205, 0.01],
              [0.0205, 0.024],
              [0.0225, 0.026],
              [0.0225, 0.034],
              [0.0195, 0.036],
              [0.0185, 0.031],
              [0.0185, 0.02],
            ],
            { seg: 36, crease: 0.6 },
          );
        k.use(M.RUBBER)
          .tint('#2c2826')
          .lathe(
            [
              [0.0222, 0.0275],
              [0.0232, 0.0285],
              [0.0232, 0.0315],
              [0.0222, 0.0325],
            ],
            { seg: 36 },
          );
        k.use(M.PLAIN, 0.1, F_COAT)
          .tint(colorOf('apricot'), 0.55)
          .lathe(
            [
              [0.0186, 0.026],
              [0.011, 0.0288],
              [0.0001, 0.0298],
            ],
            { seg: 32, crease: 2 },
          );
      });
    m.use(M.STEEL, 0.85)
      .tint('#b89a5c')
      .tube(
        [
          [-0.0125, 1.6715, 0.101],
          [0, 1.6755, 0.1035],
          [0.0125, 1.6715, 0.101],
        ],
        0.0022,
        7,
      );
    m.use(M.OILSKIN, 1).tint('#3a2a20');
    for (const q of [1, -1])
      m.tube(
        [
          [q * 0.054, 1.669, 0.08],
          [q * 0.0735 * W, 1.672, 0.048],
          [q * 0.0845 * W, 1.678, -0.01],
          [q * 0.07, 1.686, -0.09],
          [0, 1.689, -0.124],
        ],
        0.0046,
        7,
      );
  }
  if (o.mouth === 'breather') {
    // rubber over nose and mouth, a valve, a can of charcoal on each side
    m.at(chain(translate(0, 1.606, 0.077), rotX(z + 0.1)), (k) => {
      k.use(M.RUBBER, 1)
        .tint('#34343a')
        .lathe(
          [
            [0.045, -0.016],
            [0.047, 0.004],
            [0.04, 0.023],
            [0.025, 0.036],
            [0.016, 0.04],
          ],
          { seg: 24 },
        );
      k.use(M.PANEL, 0.9)
        .tint('#8a8478')
        .lathe(
          [
            [0.017, 0.036],
            [0.017, 0.045],
            [0.014, 0.047],
            [0.012, 0.044],
            [0.0001, 0.044],
          ],
          { seg: 20, crease: 0.7 },
        );
    });
    for (const q of [1, -1])
      m.at(chain(translate(q * 0.037, 1.596, 0.092), rotY(q * 0.85), rotX(z)), (k) => {
        k.use(M.PANEL, 0.9)
          .tint('#4c4a48')
          .lathe(
            [
              [0.015, -0.01],
              [0.016, 0.006],
              [0.0235, 0.008],
              [0.0235, 0.024],
              [0.0215, 0.026],
              [0.0001, 0.026],
            ],
            { seg: 24, crease: 0.7 },
          );
        k.use(M.PLAIN, 0.7)
          .tint('#c8602c')
          .lathe(
            [
              [0.0238, 0.012],
              [0.0238, 0.0165],
            ],
            { seg: 24 },
          );
      });
    for (const q of [1, -1])
      m.use(M.RUBBER)
        .tint('#2a2624')
        .tube(
          [
            [q * 0.04, 1.612, 0.083],
            [q * 0.064, 1.618, 0.048],
            [q * 0.08, 1.622, 0.02],
          ],
          0.0036,
          6,
        );
  }
  if (o.wear === 'hood')
    m.use(M.PLAIN, 1)
      .tint('#ffb066', 1.2)
      .tube(
        [...Array(40)].map((_, i) => {
          const a = (i / 40) * TAU,
            x = Math.sin(a) * 0.085,
            y = Math.cos(a) * 0.107;
          return [x, 1.656 + y, 0.056 - y * 0.22 - x * x * 2.2];
        }),
        0.0026,
        5,
        { closed: true },
      ); // a luminous cord
  if (o.wear === 'helmet') {
    // two stripes over it, a fin of light down the back, caps on the ears, a rim
    const Y = 1.69,
      Zc = -0.016,
      at = (x, a, d = 0.0012) => {
        const k = Math.sqrt(Math.max(0, 1 - (x / 0.116) ** 2));
        return [x, Y + Math.sin(a) * (0.126 * k + d), Zc + Math.cos(a) * (0.138 * k + d)];
      },
      N = 26,
      A = (i) => 0.42 + (i / N) * 2.95;
    m.use(M.PLAIN, 0.6, F_COAT).tint('#8a2f22');
    for (const x of [-0.03, 0.03])
      for (let i = 0; i < N; i++) {
        const a = A(i),
          b = A(i + 1),
          n = [x * 4, Math.sin((a + b) / 2), Math.cos((a + b) / 2)],
          l = Math.hypot(...n);
        m.quad(at(x - 0.0062, a), at(x + 0.0062, a), at(x + 0.0062, b), at(x - 0.0062, b), {
          n: n.map((v) => v / l),
        });
      }
    m.use(M.PLAIN)
      .tint('#ff7a4a', 5)
      .tube(
        [...Array(9)].map((_, i) => at(0, 1.92 + i * 0.17, 0.002)),
        0.005,
        7,
      );
    for (const q of [1, -1])
      m.at(chain(translate(q * 0.108, 1.652, -0.014), rotZ(-q * z)), (k) => {
        k.use(M.STEEL, 0.9)
          .tint('#6a665c')
          .lathe(
            [
              [0.033, -0.004],
              [0.033, 0.007],
              [0.025, 0.012],
              [0.0001, 0.0125],
            ],
            { seg: 26, crease: 0.8 },
          );
        k.use(M.PLAIN, 0.6)
          .tint('#8a2f22')
          .lathe(
            [
              [0.015, 0.0128],
              [0.0001, 0.013],
            ],
            { seg: 22 },
          );
      });
    m.use(M.RUBBER)
      .tint('#2e2a26')
      .tube(
        [...Array(30)].map((_, i) => {
          const a = (i / 30) * TAU;
          return [Math.sin(a) * 0.093, 1.562, -0.026 + Math.cos(a) * 0.1];
        }),
        0.0075,
        6,
        { closed: true },
      );
  }
  if (o.wear === 'souwester') {
    // the brim, long at the back, and the band
    const N = 34,
      up = (r, a) => 1.712 - (r - 0.088) * 0.42 - Math.max(0, -Math.cos(a)) ** 2 * (r - 0.088) * 0.75,
      far = (a) => 0.152 + Math.max(0, -Math.cos(a)) * 0.056,
      Q = (i, t, d = 0) => {
        const a = (i / N) * TAU,
          r0 = 0.086,
          r = r0 + (far(a) - r0) * t;
        return [Math.sin(a) * r * W, up(r, a) + d, -0.018 + Math.cos(a) * r * 1.1];
      };
    m.use(M.OILSKIN, 0.9, F_WET | (3 << 5)).tint('#ffffff'); // the third dye
    for (let i = 0; i < N; i++)
      for (let j = 0; j < 3; j++) {
        const a = j / 3,
          b = (j + 1) / 3;
        m.quad(Q(i, b), Q(i + 1, b), Q(i + 1, a), Q(i, a), { n: [0, 0.9, 0.1] });
        m.quad(Q(i, a, -0.004), Q(i + 1, a, -0.004), Q(i + 1, b, -0.004), Q(i, b, -0.004), { n: [0, -0.9, 0.1] });
      }
    m.tube(
      [...Array(N)].map((_, i) => Q(i, 1, -0.002)),
      0.0042,
      6,
      { closed: true },
    );
    m.use(M.CLOTH, 1, F_CLOTH)
      .tint('#2a2420')
      .tube(
        [...Array(N)].map((_, i) => {
          const p = Q(i, 0.05);
          return [p[0], p[1] + 0.006, p[2]];
        }),
        0.006,
        6,
        { closed: true },
      );
  }
  if (o.wear === 'bun') {
    // a pin through the bun, strands that got away
    m.use(M.STEEL, 0.85).tint('#c0a060').cyl([0.062, 1.796, -0.076], [-0.058, 1.754, -0.106], 0.0019, 0.0013, 7);
    m.use(M.PLAIN, 0.15, F_COAT).tint(colorOf('sea'), 1.0).sphere([0.0665, 1.7975, -0.075], 0.007, 12, 8);
    m.use(M.PLAIN, 1, F_CLOTH).tint(o.hair);
    for (const [q, y, z1, l] of [
      [1, 1.69, 0.036, 0.074],
      [-1, 1.694, 0.034, 0.06],
      [1, 1.7, 0.044, 0.05],
      [-1, 1.688, 0.028, 0.086],
    ])
      m.tube(
        [
          [q * 0.066, y, z1],
          [q * 0.0735, y - l * 0.4, z1 - 0.004],
          [q * 0.0755, y - l * 0.8, z1 - 0.012],
          [q * 0.073, y - l, z1 - 0.008],
        ],
        (t) => 0.0011 * (1 - t * 0.7),
        5,
      );
  }
  only(n0);
  return { mesh: new GpuMesh(ctx, m, { skin: new Uint8Array(skinOf) }), tris: m.ni / 3 };
}
