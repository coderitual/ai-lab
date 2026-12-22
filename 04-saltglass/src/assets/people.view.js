// The crowd, for the turntable (model.html?m=people).
import { buildFigure, Skeleton, poseWalk } from './figure.js';
import { buildHead, FACES } from './faces.js';
import { dyes } from './rider.js';
import { BODY } from './bodies.js';
import { place } from '../engine/math.js';

/** Where one looks from at first. */
export const first = { dist: 5.2, at: [0, 0.95, 0], yaw: 14, pitch: 6 };
export default async function ({ ctx }) {
  const N = Object.keys(BODY).filter((n) => FACES[n].crowd),
    t0 = performance.now(),
    D = [
      ['#5a2a24', '#2a2a30', '#5a5a4a'],
      ['#8a6a2a', '#3a342c', '#c89a34'],
      ['#24484c', '#24303a', '#8a3a2a'],
      ['#5c6a5a', '#4a4238', '#8a3a2a'],
    ];
  const P = N.map((n, i) => ({
    body: buildFigure(ctx, BODY[n], 0.021),
    head: buildHead(ctx, FACES[n], 0.006),
    k: new Skeleton(),
    dye: D[i % 4],
  }));
  console.log(
    'people ms',
    Math.round(performance.now() - t0),
    P.map((p) => `${p.body.tris}+${p.head.tris}`).join(' '),
  );
  return {
    movers: (o) =>
      P.flatMap((p, i) => {
        poseWalk(p.k, o.phase || 0, o.stride || 0, { time: 1 + i, look: o.look || 0 });
        const q = {
          surf: 'skin',
          zones: 1,
          model: place((i - (P.length - 1) / 2) * (o.gap ?? 0.7), 0, 0, o.turn || 0),
          radius: 2,
          bones: p.k.bones(),
          tune: dyes(p.dye),
        };
        return [
          { ...q, mesh: p.body.mesh },
          { ...q, mesh: p.head.mesh },
        ];
      }),
  };
}
