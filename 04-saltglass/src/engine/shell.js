// A sculpted body with crisp things on it: the body is a distance field turned into a smooth skin (sdf.js), and
// windows, seams and lamps are laid on that skin by looking for it along a direction.

import { Sdf } from './sdf.js';
import { norm, lerp } from './math.js';

/** Distance to a closed outline [[u, v], …], negative inside. */
export function poly2(pts) {
  const n = pts.length;
  return (x, y) => {
    let d = 1e18,
      s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = pts[i],
        b = pts[j],
        ex = b[0] - a[0],
        ey = b[1] - a[1],
        wx = x - a[0],
        wy = y - a[1];
      const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))),
        bx = wx - ex * t,
        by = wy - ey * t;
      d = Math.min(d, bx * bx + by * by);
      const c1 = y >= a[1],
        c2 = y < b[1],
        c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
/** The larger of two distances with the corner between them rounded. */
export const smax = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

export class Shell {
  /** @param {(x: number, y: number, z: number) => number} f @param {number[]} lo @param {number[]} hi */
  constructor(f, lo, hi) {
    this.f = f;
    this.lo = lo;
    this.hi = hi;
  }
  /** The skin itself, into a mesh, in the material and colour that mesh has now. */
  skin(m, res) {
    const s = new Sdf();
    s.look = { layer: m.mat.layer, rough: m.mat.rough, flags: m.mat.flags, col: m.col, glow: m.glow };
    s.add(this.f, this.lo, this.hi);
    const b = s.build({ res });
    // the body's own texture runs along it
    for (let i = 0; i < b.mesh.n; i++) {
      const k = i * 8;
      b.mesh.f[k + 4] = b.mesh.f[k + 2];
      b.mesh.f[k + 5] = b.mesh.f[k + 1] + Math.abs(b.mesh.f[k]) * 0.7;
    }
    m.append(b.mesh);
    return this;
  }
  normal(p) {
    const e = 0.006,
      f = this.f;
    return norm([
      f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]),
      f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]),
      f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e),
    ]);
  }
  /** Where a ray from p along d meets the skin, lifted off it by `up`. */
  hit(p, d, up = 0.004) {
    let q = p.slice(),
      t = 0;
    for (let i = 0; i < 90 && t < 6; i++) {
      const v = this.f(q[0], q[1], q[2]);
      if (v < 0.0004) break;
      t += v * 0.85;
      q = [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
    }
    const n = this.normal(q);
    return { p: [q[0] + n[0] * up, q[1] + n[1] * up, q[2] + n[2] * up], n };
  }
  /**
   * A sheet on the skin: four corners (anticlockwise seen against d) given before projection, divided nu by nv.
   * round: corners cut off by this share of the sides.
   */
  sheet(m, c, d, nu = 6, nv = 4, o = {}) {
    const base = m.n,
      up = o.up ?? 0.005,
      r = o.round || 0;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        let u = i / nu,
          v = j / nv;
        if (r) {
          // pull the grid's corners in along an ellipse
          const x = u * 2 - 1,
            y = v * 2 - 1,
            k = Math.max(Math.abs(x), Math.abs(y));
          if (k > 0) {
            const e = 2 / Math.max(0.05, r),
              l = (Math.abs(x / k) ** e + Math.abs(y / k) ** e) ** (-1 / e);
            u = (x * l + 1) / 2;
            v = (y * l + 1) / 2;
          }
        }
        const p = [0, 1, 2].map((k) => lerp(lerp(c[0][k], c[1][k], u), lerp(c[3][k], c[2][k], u), v)),
          h = this.hit(p, d, up);
        m.vert(h.p, h.n, u * (o.w || 1), v * (o.h || 1));
      }
    const w = nu + 1;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * w + i;
        m.tri(a, a + 1, a + w + 1);
        m.tri(a, a + w + 1, a + w);
      }
    return this;
  }
  /** A line drawn on the skin along points given before projection; width in metres. */
  line(m, pts, d, width, o = {}) {
    const up = o.up ?? 0.0025,
      h = pts.map((p) => this.hit(p, d, up)),
      base = m.n;
    h.forEach((q, i) => {
      const a = h[Math.max(0, i - 1)].p,
        b = h[Math.min(h.length - 1, i + 1)].p,
        t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
        n = q.n;
      const s = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]];
      for (const k of [-1, 1])
        m.vert(
          [q.p[0] + s[0] * k * width * 0.5, q.p[1] + s[1] * k * width * 0.5, q.p[2] + s[2] * k * width * 0.5],
          n,
          i * 0.1,
          k,
        );
    });
    for (let i = 0; i + 1 < h.length; i++) {
      const a = base + i * 2;
      m.tri(a, a + 1, a + 3);
      m.tri(a, a + 3, a + 2);
    }
    return this;
  }
}
