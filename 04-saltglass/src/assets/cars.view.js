// The traffic, for the turntable (model.html?m=cars).
import { buildCars, KINDS, PAINTS } from './cars.js';
import { hex } from '../engine/mesh.js';
import { place } from '../engine/math.js';

/** Where one looks from at first. */
export const first = { dist: 16, at: [0, 0.6, 0] };
export default async function ({ ctx, book }) {
  const t = performance.now(),
    c = buildCars(ctx, book);
  console.log('cars ms', Math.round(performance.now() - t));
  console.log(KINDS.map((k) => `${k} ${c[k].tris}`).join(', '));
  return {
    movers: (o) =>
      (o.kinds || KINDS).map((k, i) => {
        const p = hex(PAINTS[(i * 3 + (o.p || 0)) % PAINTS.length]).map((v) => (v / 255) ** 2.2);
        return {
          mesh: o.far ? c[k].far : c[k].near,
          surf: 'std',
          zones: 1,
          model: place((i - ((o.kinds || KINDS).length - 1) / 2) * (o.gap || 2.6), 0, 0, 0),
          radius: 6,
          tune: (q) => q.f('uPaint', ...p, 1),
        };
      }),
  };
}
