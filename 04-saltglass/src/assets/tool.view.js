// The tool in its hands, for the turntable (model.html?m=tool).
import { buildTool, VIALS } from './tool.js';
import { translate } from '../engine/math.js';

/** Where one looks from at first. */
export const first = { dist: 0.95, at: [0, 0.92, 0.05], pitch: 18 };
export default async function ({ ctx, book }) {
  const t0 = performance.now(),
    t = buildTool(ctx, book);
  console.log('tool ms', Math.round(performance.now() - t0));
  const lift = translate(0, 0.9, 0),
    P = (q) => q.f('uPaint', 0, 0, 0, 1);
  return {
    movers: (o) => {
      const out = [{ mesh: t.body, surf: 'std', zones: 1, model: lift, radius: 1, tune: P }];
      for (const v of VIALS)
        out.push({
          mesh: t.vial,
          surf: 'std',
          zones: 1,
          model: translate(v[0], 0.9 + v[1], v[2]),
          radius: 1,
          tune: P,
        });
      if (o.hands !== false)
        for (const n of ['right', 'left'])
          out.push({ mesh: t[n], surf: 'std', zones: 1, model: lift, radius: 1, tune: P });
      return out;
    },
  };
}
