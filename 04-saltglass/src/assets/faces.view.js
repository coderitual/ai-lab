// Hedda and Marit, for the turntable (model.html?m=faces).
import { buildFigure, Skeleton, poseWalk } from './figure.js';
import { buildHead, FACES } from './faces.js';
import { dyes } from './rider.js';
import { BODY } from './bodies.js';
import { place } from '../engine/math.js';

/** Where one looks from at first. */
export const first = { dist: 1.7, at: [0, 1.55, 0], yaw: 12, pitch: 4 };
export default async function ({ ctx }) {
  const t0 = performance.now(),
    H = {},
    B = {},
    k = {};
  for (const n of ['hedda', 'marit']) {
    H[n] = buildHead(ctx, FACES[n]);
    B[n] = buildFigure(ctx, BODY[n], 0.012);
    k[n] = new Skeleton();
    console.log(n, H[n].tris);
  }
  console.log('faces ms', Math.round(performance.now() - t0));
  return {
    movers: (o) =>
      ['hedda', 'marit'].flatMap((n, i) => {
        poseWalk(k[n], 0, 0, {
          time: 1,
          jaw: o.jaw || 0,
          look: o.look || 0,
          handL: [0.24, 1.02, 0.4],
          handR: [-0.22, 1.02, 0.42],
        });
        const b = k[n].bones(),
          model = place((i - 0.5) * (o.gap ?? 0.75), 0, 0, 0),
          q = {
            surf: 'skin',
            zones: 1,
            model,
            radius: 2,
            bones: b,
            tune: dyes(n === 'hedda' ? ['#8a2f22', '#3a342c', '#c8b48a'] : ['#6a4a2c', '#2f3a40', '#8a3a2a']),
          };
        return [
          { ...q, mesh: B[n].mesh },
          { ...q, mesh: H[n].mesh },
        ];
      }),
  };
}
