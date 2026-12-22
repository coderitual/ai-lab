// The dry dock: an old lock chamber under the quay, pumped down to a hand of water, where Marit Sund lets couriers
// calibrate their tools. A steel stage with a bench at one end; forty metres of brick vault; at the far end the lock
// gate, holding back the harbour and not quite managing.
//
// Its own frame: x to the right of the shooter… to his left (the left-hand side is +x), y up from the stage, z down range.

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
  tubeLight,
  colorOf,
  chain,
  translate,
  rotX,
  rotY,
  cable,
} from './kit.js';
import { T_POINT, T_SPOT } from '../engine/lights.js';
import { quayFrame } from './quay.js';

/** Half width, length, height of the vault's spring and crown, water below the stage, back wall; the firing line at z = 0. */
export const DOCK = { hw: 4.1, L: 44, spring: 2.5, crown: 5.4, water: -1.15, back: -7.2, bench: -0.35 };

export function dockFrame(ring) {
  const q = quayFrame(ring),
    o = q.to(-60, -7.5, 13),
    yaw = q.yaw - Math.PI / 2,
    c = Math.cos(yaw),
    n = Math.sin(yaw);
  return {
    o,
    yaw,
    to: (x, y, z) => [o[0] + c * x + n * z, o[1] + y, o[2] - n * x + c * z],
    from: (wx, wy, wz) => {
      const dx = wx - o[0],
        dz = wz - o[2];
      return [c * dx - n * dz, wy - o[1], n * dx + c * dz];
    },
    dir: (x, y, z) => [c * x + n * z, y, -n * x + c * z],
  };
}

export function buildDock(w, ring, rng, book) {
  const F = dockFrame(ring),
    A = book.a,
    r = rng,
    D = DOCK,
    o = { zones: Z.DOCK, fineFar: 40 };
  w.site(F.o[0], F.o[1], F.o[2], F.yaw, o, (s) => {
    const m = s.std,
      hw = D.hw,
      vault = (t) => {
        const a = Math.PI - t * Math.PI;
        return [Math.cos(a) * hw, D.spring + Math.sin(a) * (D.crown - D.spring)];
      };
    // ---- the vault, from behind the stage to the gate: glazed brick, a band of scales, ribs of stoneware
    const Z0 = D.back,
      Z1 = D.L;
    for (let z = Z0; z < Z1; z += 6.4) {
      const z1 = Math.min(z + 6.4, Z1),
        y0 = -2.2;
      for (const sg of [-1, 1]) {
        const x = sg * hw,
          q = (ya, yb) =>
            sg < 0
              ? m.quad([x, ya, z1], [x, ya, z], [x, yb, z], [x, yb, z1])
              : m.quad([x, ya, z], [x, ya, z1], [x, yb, z1], [x, yb, z]);
        m.use(M.GRIME, 0.9, 0).tint('#6f7a72');
        q(y0, -0.5);
        m.use(M.SCALE, 0.9).tint('#3f7f86');
        q(-0.5, 0.9);
        m.use(M.GLAZE, 0.8).tint(GLAZE.cream);
        q(0.9, 1.06);
        m.use(M.BRICK, 0.9).tint('#7f8f92');
        q(1.06, D.spring);
      }
      m.use(M.BRICK, 0.9).tint('#7a8488');
      for (let i = 0; i < 14; i++) {
        const a = vault(i / 14),
          b = vault((i + 1) / 14);
        m.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z1], [a[0], a[1], z1]);
      }
      if (z > Z0) {
        const rib = [];
        m.use(M.GLAZE, 0.85).tint(GLAZE.cobalt);
        for (let i = 0; i <= 18; i++) {
          const a = vault(i / 18);
          rib.push([a[0] * 0.985, a[1] * 0.99, z]);
        }
        m.tube([[-hw * 0.985, -1.2, z], ...rib, [hw * 0.985, -1.2, z]], 0.16, 7);
      }
    }
    // water over the old floor of the lock
    s.get('water', { cast: false })
      .use(0, 1.6, 0)
      .tint([0.55, 0.16, 0])
      .quad([-hw, D.water, Z1], [hw, D.water, Z1], [hw, D.water, 0.1], [-hw, D.water, 0.1]);
    m.use(M.GRIME).tint('#4a504a').quad([-hw, -2.2, Z1], [hw, -2.2, Z1], [hw, -2.2, 0], [-hw, -2.2, 0]);
    // ledges each side with cold tubes under their lip, lamps in the crown
    for (const sg of [-1, 1]) {
      m.use(M.CAST, 0.9, F_WET)
        .tint('#8f938c')
        .box(sg < 0 ? -hw : hw - 0.55, -0.72, 0.2, sg < 0 ? -hw + 0.55 : hw, -0.52, Z1);
      for (let z = 2.2; z < Z1 - 1; z += 6.4)
        tubeLight(s, [sg * (hw - 0.62), -0.66, z], [sg * (hw - 0.62), -0.66, z + 3.6], 'sea', 9, {
          r: 0.022,
          range: 8.5,
          halo: 0.9,
          k: 9,
        });
      pipesOn(s, r, sg, hw, Z1);
    }
    for (const z of [7, 15, 23, 31, 39]) {
      m.use(M.STEEL, 1.1)
        .tint('#5a6260')
        .bev(0, D.crown - 0.24, z, 0.5, 0.16, 1.5, 0.03);
      s.lit
        .use(M.PLAIN)
        .tint([0.55, 1.0, 0.94], 10)
        .box(-0.17, D.crown - 0.335, z - 0.68, 0.17, D.crown - 0.325, z + 0.68, 'zZxX');
      s.light({
        type: T_SPOT,
        pos: [0, D.crown - 0.4, z],
        dir: [0, -1, 0],
        inner: 0.5,
        outer: 1.15,
        color: scale([0.17, 0.86, 0.8], 120),
        range: 12,
        halo: 0.9,
        shadow: z < 20 ? 0.5 : false,
      });
    }
    // ---- the gate at the end: two leaves of riveted plate, water in every seam
    for (const sg of [-1, 1]) {
      m.use(M.PANEL, 1, F_WET).tint('#5f7a72');
      const x0 = sg < 0 ? -hw : 0.03,
        x1 = sg < 0 ? -0.03 : hw;
      m.quad([x1, -2.2, Z1 - 0.35], [x0, -2.2, Z1 - 0.35], [x0, 5.4, Z1 - 0.35], [x1, 5.4, Z1 - 0.35]);
      m.use(M.RUST, 0.9).tint('#8a9488');
      for (let y = -1.6; y < 5; y += 0.95) m.box(x0, y, Z1 - 0.62, x1, y + 0.2, Z1 - 0.35, 'Z');
      for (let k = 0; k < 4; k++)
        m.box(x0 + 0.15 + k * 1.2, -2.2, Z1 - 0.72, x0 + 0.34 + k * 1.2, 5.4, Z1 - 0.35, 'Z');
    }
    m.use(M.GLAZE)
      .tint(GLAZE.oxblood)
      .box(-hw, D.spring + 0.2, Z1 - 0.9, hw, D.spring + 0.65, Z1 - 0.3);
    s.light({
      type: T_SPOT,
      pos: [0, 4.6, Z1 - 2.6],
      dir: [0, -0.75, 0.65],
      inner: 0.5,
      outer: 1.2,
      color: scale([0.22, 0.9, 0.84], 190),
      range: 14,
      halo: 1.3,
    });
    art(s.fine, A['no.pier9'], -2.2, 2.0, 0, 0.001);
    s.std.at(chain(translate(-2.05, 1.35, Z1 - 0.37), rotY(Math.PI)), (g) =>
      art(g, A['no.pier9'], 0, 0, 0, 1.7, { tint: '#d8d0b8' }),
    );
    neon(s, A['sg.eel'], 0, 0, 0, 0.0001, 'coral', { light: false, back: false });
    // ---- rails for the targets
    m.use(M.STEEL, 1.2).tint('#6a6c66');
    for (const x of [-2.1, 0, 2.1]) {
      m.bev(x, 3.62, Z1 / 2 + 1, 0.07, 0.11, Z1 - 4, 0.01);
      for (let z = 4; z < Z1 - 2; z += 6.4)
        m.cyl(
          [x, 3.66, z],
          [x, Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)) * (D.crown - D.spring) + D.spring - 0.05, z],
          0.018,
          0.018,
          5,
          0,
        );
    }
    for (const z of [12, 24, 36]) m.bev(0, 3.54, z, 6.4, 0.07, 0.09, 0.01);

    // ---- the stage: grating over the water, planks along the line, a rail; the bench one shoots from
    m.use(M.GRATE, 1).tint('#8f938c').quad([-hw, 0, 0.1], [hw, 0, 0.1], [hw, 0, -3.2], [-hw, 0, -3.2]);
    m.use(M.PLANK, 0.9, F_WET).tint('#9a866c').quad([-hw, 0.0, -3.2], [hw, 0.0, -3.2], [hw, 0.0, Z0], [-hw, 0.0, Z0]);
    m.use(M.RUST).tint('#6a5a50').box(-hw, -0.3, 0.02, hw, -0.02, 0.14);
    for (const x of [-2.7, 0, 2.7]) m.cyl([x, -2.2, 0], [x, -0.05, 0], 0.11, 0.11, 8, 0);
    m.use(M.GRIME).tint('#5a5c54').box(-hw, -2.2, -3.25, hw, -0.03, -3.15, 'yxX');
    m.use(M.PLANK, 0.7).tint('#a07a52').bev(-1.2, 1.0, D.bench, 4.6, 0.085, 0.62, 0.02);
    m.use(M.PANEL, 1)
      .tint('#8a3426')
      .box(-3.45, 0, D.bench - 0.2, 1.05, 0.95, D.bench + 0.24, 'yY');
    art(s.std, A.haz, -1.2, 0.86, D.bench - 0.205, 0.0001);
    s.std.at(chain(translate(-1.2, 0.8, D.bench - 0.206), rotY(Math.PI)), (g) =>
      art(g, A.haz, 0, 0, 0, 0.17, { sx: 1.0 }),
    );
    for (const x of [-3.5, -1.2, 1.1]) {
      m.use(M.GLAZE, 0.9)
        .tint(GLAZE.tenmoku)
        .box(x - 0.05, 0, D.bench - 0.36, x + 0.05, 2.1, D.bench + 0.36, 'y');
      m.use(M.STEEL).tint('#b89a5c').bev(x, 2.11, D.bench, 0.13, 0.04, 0.78, 0.01);
    }
    // what lies on it
    m.use(M.CLOTH, 1, F_CLOTH).tint('#3a4a44').bev(-0.1, 1.048, D.bench, 0.95, 0.012, 0.52, 0.004);
    for (let i = 0; i < 6; i++) {
      s.lit
        .use(M.PLAIN, 0.1, F_COAT)
        .tint(colorOf('sea'), 3.0)
        .cyl([-1.64 + i * 0.065, 1.045, D.bench - 0.1], [-1.64 + i * 0.065, 1.125, D.bench - 0.1], 0.016, 0.016, 9);
      s.fine
        .use(M.STEEL, 0.9)
        .tint('#c0a468')
        .cyl([-1.64 + i * 0.065, 1.125, D.bench - 0.1], [-1.64 + i * 0.065, 1.14, D.bench - 0.1], 0.018, 0.018, 9);
    }
    m.use(M.PANEL).tint('#c89a3c').bev(-2.9, 1.14, D.bench, 0.62, 0.2, 0.38, 0.02);
    s.std.at(chain(translate(-2.9, 1.15, D.bench - 0.192), rotY(Math.PI)), (g) =>
      art(g, A['label.a'], 0, 0, 0, 0.16),
    );
    s.fine.use(M.STEEL).tint('#a8a090');
    for (let i = 0; i < 9; i++)
      s.fine.at(
        chain(translate(-2.2 + r.next() * 0.8, 1.055, D.bench + r.range(-0.2, 0.2)), rotY(r.next() * 6)),
        (g) => g.bev(0, 0, 0, r.range(0.03, 0.12), 0.02, 0.025, 0.005),
      );
    // lamps over it
    for (const x of [-2.35, -0.05]) {
      m.use(M.STEEL)
        .tint('#333')
        .cyl([x, 2.55, D.bench - 0.1], [x, 4.6, D.bench - 0.1], 0.008, 0.008, 4, 0);
      m.use(M.PANEL, 0.8)
        .tint('#24584f')
        .at(translate(x, 2.42, D.bench - 0.1), (g) =>
          g.lathe(
            [
              [0.05, 0.16],
              [0.3, 0.0],
              [0.31, -0.02],
            ].reverse(),
            { seg: 22 },
          ),
        );
      s.lit
        .use(M.PLAIN)
        .tint(colorOf('apricot'), 28)
        .sphere([x, 2.43, D.bench - 0.1], 0.062, 10, 7);
      s.light({
        type: T_SPOT,
        pos: [x, 2.41, D.bench - 0.1],
        dir: [0, -1, -0.06],
        inner: 0.5,
        outer: 1.12,
        color: scale(LIGHT.apricot, 15),
        range: 6.5,
        halo: 1.2,
        size: 0.06,
        shadow: 1.3,
      });
    }

    {
      const x = 1.75,
        z = -3.15;
      m.use(M.STEEL).tint('#333').cyl([x, 2.62, z], [x, 5.0, z], 0.008, 0.008, 4, 0);
      m.use(M.PANEL, 0.8)
        .tint('#8a3426')
        .at(translate(x, 2.5, z), (g) =>
          g.lathe(
            [
              [0.05, 0.16],
              [0.26, 0.0],
              [0.27, -0.02],
            ].reverse(),
            { seg: 22 },
          ),
        );
      s.lit.use(M.PLAIN).tint(colorOf('apricot'), 26).sphere([x, 2.51, z], 0.055, 10, 7);
      s.light({
        type: T_SPOT,
        pos: [x, 2.48, z],
        dir: [0.12, -1, 0.16],
        inner: 0.6,
        outer: 1.2,
        color: scale(LIGHT.apricot, 13),
        range: 6,
        halo: 0.9,
        size: 0.06,
        shadow: 1.1,
      });
    }
    // ---- Marit's side: her bench, tools on the wall, floats on racks
    const wx = hw - 0.02;
    m.use(M.PLANK, 0.8)
      .tint('#80603f')
      .box(hw - 0.72, 0.84, -6.4, hw, 0.92, -3.4);
    m.use(M.STEEL, 1.2).tint('#4a4c4a');
    for (const z of [-6.3, -4.9, -3.5])
      for (const x of [hw - 0.66, hw - 0.06]) m.cyl([x, 0, z], [x, 0.84, z], 0.024, 0.024, 6);
    s.w.site(...s.world([wx, 0, -4.9]), s.yaw - Math.PI / 2, s.o, (g) => {
      // her wall, seen from the room
      const q = g.std;
      q.use(M.PLANK, 0.9).tint('#5a4636').box(-1.5, 1.05, 0.02, 1.5, 2.35, 0.05, 'z');
      for (let i = 0; i < 22; i++) {
        const x = -1.35 + (i % 11) * 0.27,
          y = i < 11 ? 2.1 : 1.6,
          l = r.range(0.14, 0.34),
          t = r.pick(['#a8a090', '#c0a468', '#8a4a34', '#6a7470']);
        g.fine
          .use(M.STEEL, 1)
          .tint(t)
          .bev(x, y - l / 2, 0.075, 0.024, l, 0.018, 0.005);
        if (i % 3)
          g.fine
            .use(M.PLANK)
            .tint(r.pick(['#a8452c', '#2f5f66', '#c89a44']))
            .bev(x, y - l - 0.05, 0.075, 0.036, 0.11, 0.03, 0.01);
        else
          g.fine.at(chain(translate(x, y, 0.075), rotX(Math.PI / 2)), (k) =>
            k.lathe(
              [
                [0.025, -0.01],
                [0.05, -0.01],
                [0.05, 0.01],
                [0.025, 0.01],
                [0.025, -0.01],
              ],
              { seg: 10 },
            ),
          );
      }
      neon(g, A['sg.drydock'], 0, 2.62, 0.06, 0.34, 'coral', { glow: 13, back: false, k: 0.8 });
      art(g.fine, A['po.race'], 1.95, 1.7, 0.03, 0.75, { rough: 1.2 });
      art(g.fine, A.map, -2.05, 1.65, 0.03, 0.42);
      q.use(M.STEEL, 0.9)
        .tint('#8a9088')
        .bev(0.7, 1.02, 0.36, 0.34, 0.2, 0.24, 0.03)
        .cyl([0.55, 1.06, 0.36], [0.42, 1.06, 0.36], 0.05, 0.05, 10);
      g.lit.use(M.PLAIN).tint(colorOf('apricot'), 24).sphere([-0.55, 1.36, 0.3], 0.04, 8, 6);
      q.use(M.STEEL, 0.9)
        .tint('#b89a5c')
        .tube(
          [
            [-0.9, 0.93, 0.12],
            [-0.88, 1.35, 0.12],
            [-0.55, 1.42, 0.3],
          ],
          0.011,
          6,
        );
      g.light({
        type: T_POINT,
        pos: [-0.5, 1.33, 0.42],
        color: scale(LIGHT.apricot, 6),
        range: 5,
        halo: 0.7,
        size: 0.05,
      });
      g.wall(-1.6, -0.1, 1.6, 0.8);
    });
    // racks of floats waiting to be shot, a net full of them, crates, the steps one came down
    for (let q = 0; q < 3; q++) {
      m.use(M.PLANK)
        .tint('#7a5c40')
        .bev(-hw + 0.28, 0.55 + q * 0.55, -4.9, 0.46, 0.04, 2.6, 0.008);
      for (let i = 0; i < 9; i++) {
        const cc = r.pick(['sea', 'coral', 'apricot', 'violet', 'lime', 'ice']);
        s.lit
          .use(M.PLAIN, 0.12, F_COAT)
          .tint(colorOf(cc), 0.55)
          .sphere([-hw + 0.28, 0.69 + q * 0.55, -6.0 + i * 0.275], 0.115, 12, 8);
      }
    }
    for (const z of [-6.15, -3.65])
      m.use(M.STEEL, 1.2)
        .tint('#5a5a54')
        .cyl([-hw + 0.5, 0, z], [-hw + 0.5, 1.9, z], 0.02, 0.02, 6);
    s.light({ type: T_POINT, pos: [-hw + 0.8, 1.7, -4.9], color: scale(LIGHT.violet, 5), range: 4.5, halo: 0.4 });
    s.wall(-hw, -6.3, -hw + 0.55, -3.5);
    m.use(M.BRICK, 1)
      .tint('#7a6a5c')
      .quad([hw, -0.1, Z0], [-hw, -0.1, Z0], [-hw, 5.5, Z0], [hw, 5.5, Z0])
      .quad([-hw, -0.1, Z0 + 0.001], [hw, -0.1, Z0 + 0.001], [hw, 5.5, Z0 + 0.001], [-hw, 5.5, Z0 + 0.001]);
    s.w.site(...s.world([0.4, 0, Z0 + 0.02]), s.yaw, s.o, (g) => {
      const q = g.std;
      q.use(M.PANEL).tint('#4a5e60').box(-0.8, 0, 0, 0.8, 2.3, 0.05, 'z');
      q.use(M.STEEL, 1).tint('#b89a5c');
      for (const y of [0.3, 1.1, 1.9]) q.box(-0.78, y, 0.05, 0.78, y + 0.06, 0.08, 'z');
      art(g.lit, A['sg.arrow'], 0, 2.52, 0.04, 0.22, { tint: colorOf('sea'), glow: 9 });
      g.light({
        type: T_SPOT,
        pos: [0, 2.9, 0.7],
        dir: [0, -1, 0.1],
        inner: 0.4,
        outer: 1.0,
        color: scale(LIGHT.sea, 13),
        range: 6,
        halo: 0.8,
      });
    });
    s.wall(-hw - 0.4, Z0 - 0.3, hw + 0.4, Z0 + 0.1);
    s.wall(-hw - 0.4, Z0, -hw + 0.02, 1);
    s.wall(hw - 0.02, Z0, hw + 0.4, 1);
    s.wall(-3.7, D.bench - 0.4, 1.2, D.bench + 0.5, 0, 1.1);
    s.wall(1.2, D.bench + 0.1, hw, 0.5, 0, 1.1);
    m.use(M.STEEL, 1.2).tint('#6a6c66');
    for (const y of [0.5, 1.02]) m.cyl([1.1, y, 0.05], [hw, y, 0.05], 0.022, 0.022, 7);
    for (let i = 0; i < 3; i++) {
      m.use(M.PLANK)
        .tint(r.pick(['#b89a78', '#8a7a64']))
        .bev(2.6 - i * 0.1, 0.22 + i * 0.42, -1.15 + (i % 2) * 0.05, 0.75, 0.42, 0.55, 0.012);
    }
    s.wall(2.2, -1.45, 3.05, -0.85);
    s.fine.use(M.RUBBER).tint('#555');
    cable(s.fine, [-hw, 3.4, -2], [hw, 3.6, -3], 0.4, 0.014);
    cable(s.fine, [-hw, 3.2, -4], [hw, 3.8, -5.6], 0.5, 0.012);
    for (const [x, y, z] of [
      [-2.6, 3.0, -2.6],
      [2.4, 3.1, -5.6],
    ])
      float(s, x, y, z, 0.17, x < 0 ? 'coral' : 'apricot', 10, { k: 2.6, range: 5.5, halo: 0.6 });
  });
  for (const z of [-3.6, 6, 20, 34]) {
    const p = F.to(0, 1.4, z);
    w.probes.push({ pos: p, mid: p, half: [9, 5, 9], soft: 3, zones: Z.DOCK, bend: false });
  }
}

function pipesOn(s, r, sg, hw, L) {
  const m = s.std;
  for (let i = 0; i < 2; i++) {
    const y = 1.45 + i * 0.32,
      q = 0.05 + r.next() * 0.05,
      x = sg * (hw - q - 0.03);
    m.use(i ? M.RUST : M.STEEL, 1.1)
      .tint(i ? '#8a6a54' : '#77807a')
      .cyl([x, y, 0.3], [x, y, L - 0.5], q, q, 8, 0);
  }
  m.use(M.RUST).tint('#5a5048');
  for (let z = 1.5; z < L; z += 3.2)
    m.box(sg * hw - 0.02 - (sg > 0 ? 0.2 : 0), 1.32, z, sg * hw + 0.02 + (sg < 0 ? 0.2 : 0), 1.38, z + 0.05);
}
