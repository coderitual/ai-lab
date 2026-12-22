// The bike with its rider, for the turntable (model.html?m=bike).
import { buildBike, bikeParts } from './bike.js';
import { buildFigure, Skeleton } from './figure.js';
import { buildHead, FACES } from './faces.js';
import { RIDER, poseRide } from './rider.js';
import { ident } from '../engine/math.js';

export default async function ({ ctx, book }) {
  const b = buildBike(ctx, book),
    t = performance.now(),
    rider = [buildFigure(ctx, RIDER, 0.0115), buildHead(ctx, FACES.courier, 0.0058)],
    k = new Skeleton();
  console.log('rider ms', Math.round(performance.now() - t), 'tris', rider.map((r) => r.tris).join(' + '));
  return {
    movers(o) {
      const m = ident(),
        p = bikeParts(m, o.steer || 0, 0.3, 0.1),
        out = [];
      for (const n of ['hull', 'fork', 'wheelF', 'wheelR', 'box', 'tail'])
        out.push({
          mesh: b[n],
          surf: 'std',
          zones: 1,
          model: p[n],
          radius: 2,
          tune: (q) => q.f('uPaint', 0, 0, 0, 1),
        });
      if (o.rider !== false) {
        poseRide(k, {
          lean: o.lean || 0,
          speed: o.speed ?? 0.6,
          steer: o.steer || 0,
          foot: o.foot || 0,
          look: o.look || 0,
        });
        const bones = k.bones();
        for (const { mesh } of rider)
          out.push({ mesh, surf: 'skin', zones: 1, model: m, radius: 2, bones, tune: RIDER.tune(book) });
      }
      return out;
    },
  };
}
