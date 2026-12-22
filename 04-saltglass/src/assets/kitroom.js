// Where things are looked at: a turntable of tiles hung in the dark, floats behind it. The Kit screen shows the
// courier, the bike and what they carry on it.

import { Z } from './World.js';
import { M, GLAZE, LIGHT, scale, float } from './kit.js';
import { T_SPOT, T_RECT } from '../engine/lights.js';
import { TAU } from '../engine/math.js';

export const KIT = [0, 600, 0];

export function buildKitRoom(w, rng) {
  const r = rng,
    o = { zones: Z.KIT };
  w.site(...KIT, 0, o, (s) => {
    const m = s.std;
    m.use(M.SCALE, 0.85).tint('#2f5f66');
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU,
        b = ((i + 1) / 40) * TAU,
        P = (q, R) => [Math.cos(q) * R, 0, Math.sin(q) * R];
      m.quad(P(b, 0.02), P(b, 1.35), P(a, 1.35), P(a, 0.02), {
        uv: [P(b, 0.02), P(b, 1.35), P(a, 1.35), P(a, 0.02)].map((p) => [p[0], p[2]]),
      });
    }
    m.use(M.STEEL, 0.9)
      .tint('#b89a5c')
      .lathe(
        [
          [1.35, -0.4],
          [1.42, -0.35],
          [1.42, 0.0],
          [1.35, 0.012],
        ],
        { seg: 64, crease: 0.6 },
      );
    m.use(M.GLAZE, 0.9)
      .tint(GLAZE.oxblood)
      .lathe(
        [
          [1.42, -0.5],
          [1.5, -0.45],
          [1.5, -0.12],
          [1.42, -0.08],
        ],
        { seg: 64, crease: 0.6 },
      );
    // a shaft round it, too far off for any of the lamps
    m.use(M.PLAIN, 1.6).tint('#070d11');
    m.quad([-16, -12, 16], [16, -12, 16], [16, -12, -16], [-16, -12, -16]);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU,
        b = ((i + 1) / 28) * TAU,
        P = (q, R, y) => [Math.sin(q) * R, y, Math.cos(q) * R];
      m.quad(P(b, 15, -12), P(a, 15, -12), P(a, 15, 9), P(b, 15, 9));
      m.quad(P(b, 15, 9), P(a, 15, 9), P(a, 0.01, 9), P(b, 0.01, 9));
    }
    const c = [
      'sea',
      'apricot',
      'coral',
      'apricot',
      'violet',
      'ice',
      'sea',
      'apricot',
      'coral',
      'ivory',
      'sea',
      'apricot',
    ];
    c.forEach((k, i) => {
      const x = -6.5 + i * 1.18,
        y = 0.9 + r.next() * 2.4,
        z = -4.5 - r.next() * 5.5,
        R = 0.14 + r.next() * 0.16;
      m.use(M.RUBBER)
        .tint('#444')
        .cyl([x, y + R, z], [x, 7, z], 0.006, 0.006, 4, 0);
      float(s, x, y, z, R, k, 8, { k: 3, range: 6, halo: 0.7 });
    });
    s.light({
      type: T_RECT,
      pos: [2.2, 3.0, 2.4],
      dir: [-0.6, -0.6, -0.6],
      axis: [0.7, 0, -0.7],
      up: [-0.3, 0.7, -0.3],
      color: scale([1.0, 0.92, 0.8], 78),
      range: 11,
      halo: 0,
    });
    s.light({
      type: T_RECT,
      pos: [-2.8, 1.8, -1.0],
      dir: [0.88, -0.3, 0.35],
      axis: [0.35, 0, -0.9],
      up: [0.2, 0.9, 0.1],
      color: scale(LIGHT.sea, 14),
      range: 10,
      halo: 0,
    });
    s.light({
      type: T_SPOT,
      pos: [0.6, 4.2, -2.6],
      dir: [-0.16, -0.8, 0.55],
      inner: 0.3,
      outer: 0.62,
      color: scale(LIGHT.coral, 60),
      range: 11,
      halo: 0.5,
      shadow: 1,
    });
    s.light({
      type: T_SPOT,
      pos: [0, 4.8, 1.0],
      dir: [0, -1, -0.15],
      inner: 0.2,
      outer: 0.5,
      color: scale(LIGHT.ivory, 36),
      range: 9,
      halo: 0.6,
      shadow: 1,
    });
  });
  const p = [KIT[0], KIT[1] + 1.2, KIT[2] + 0.6];
  w.probes.push({ pos: p, mid: p, half: [6, 5, 6], soft: 4, zones: Z.KIT, bend: false });
}
