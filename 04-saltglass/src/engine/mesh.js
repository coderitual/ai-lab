// Building geometry. One vertex format for everything that does not bend, 32 bytes:
//
//   0  position   3 x float32   metres
//   12 normal     10-10-10-2    signed, normalised
//   16 uv         2 x float32   metres across the surface (the materials know their own size), or 0..1 for art
//   24 tint       4 x uint8     sRGB colour, and in alpha the glow: log2(1 + strength) / 10
//   28 material   4 x uint8     layer, roughness x 128, flags, occlusion x 255
//
// Faces wind anticlockwise seen from outside.

import { add, sub, mul, cross, norm, dot, len, lerp, xf, xd, clamp, TAU } from './math.js';

const STRIDE = 32;
export const F_METAL = 1; // reflects like bare metal
export const F_COAT = 2; // lacquered: a clear second gloss over the colour
export const F_CLOTH = 4; // soft: light wraps round it a little, no sharp gloss
export const F_WET = 8; // takes the rain: darker and shinier where it faces up

const glowCode = (e) => clamp(Math.log2(1 + e) / 10);

export class Mesh {
  constructor(verts = 1024, inds = 2048) {
    this.buf = new ArrayBuffer(verts * STRIDE);
    this.f = new Float32Array(this.buf);
    this.u32 = new Uint32Array(this.buf);
    this.u8 = new Uint8Array(this.buf);
    this.idx = new Uint32Array(inds);
    this.n = 0;
    this.ni = 0;
    /** current transform, or null */
    this.m = null;
    this.stack = [];
    this.mat = { layer: 0, rough: 1, flags: 0, uv: 1 };
    this.col = [255, 255, 255];
    this.glow = 0;
    this.ao = 1;
    this.off = [0, 0];
  }

  // ---- state

  push(m) {
    this.stack.push(this.m);
    if (this.m) {
      const r = new Float32Array(16);
      const a = this.m;
      for (let c = 0; c < 4; c++)
        for (let k = 0; k < 4; k++)
          r[c * 4 + k] =
            a[k] * m[c * 4] + a[4 + k] * m[c * 4 + 1] + a[8 + k] * m[c * 4 + 2] + a[12 + k] * m[c * 4 + 3];
      this.m = r;
    } else this.m = m;
    return this;
  }
  pop() {
    this.m = this.stack.pop() || null;
    return this;
  }
  /** Makes m the whole transform, whatever was there before, until the next pop. */
  enter(m) {
    this.stack.push(this.m);
    this.m = m;
    return this;
  }
  /** Runs fn with m on top of the current transform. */
  at(m, fn) {
    this.push(m);
    fn(this);
    return this.pop();
  }
  /** Material: a layer number, how rough against the layer's own (1: as it is), flags, uv scale (repeats per layer size). */
  use(layer, rough = 1, flags = 0, uv = 1) {
    this.mat = { layer, rough, flags, uv };
    return this;
  }
  /** Colour as '#rrggbb' or [r, g, b] 0..1 (sRGB), with an optional glow. */
  tint(c, glow = 0) {
    this.col = typeof c === 'string' ? hex(c) : [c[0] * 255, c[1] * 255, c[2] * 255];
    this.glow = glow;
    return this;
  }
  /** Shifts the texture, so that neighbours do not repeat each other. */
  shift(u, v) {
    this.off = [u, v];
    return this;
  }

  // ---- raw

  grow(v, i) {
    if ((this.n + v) * STRIDE > this.buf.byteLength) {
      const b = new ArrayBuffer(Math.max(this.buf.byteLength * 2, (this.n + v) * STRIDE));
      new Uint8Array(b).set(new Uint8Array(this.buf, 0, this.n * STRIDE));
      this.buf = b;
      this.f = new Float32Array(b);
      this.u32 = new Uint32Array(b);
      this.u8 = new Uint8Array(b);
    }
    if (this.ni + i > this.idx.length) {
      const b = new Uint32Array(Math.max(this.idx.length * 2, this.ni + i));
      b.set(this.idx.subarray(0, this.ni));
      this.idx = b;
    }
  }
  vert(p, n, u, v, ao = 1) {
    this.grow(1, 0);
    if (this.m) {
      p = xf(this.m, p);
      n = norm(xd(this.m, n));
    }
    const i = this.n * 8,
      b = this.n * 32;
    this.f[i] = p[0];
    this.f[i + 1] = p[1];
    this.f[i + 2] = p[2];
    this.u32[i + 3] = packN(n);
    this.f[i + 4] = u;
    this.f[i + 5] = v;
    const c = this.col,
      m = this.mat;
    this.u8[b + 24] = c[0];
    this.u8[b + 25] = c[1];
    this.u8[b + 26] = c[2];
    this.u8[b + 27] = glowCode(this.glow) * 255;
    this.u8[b + 28] = m.layer;
    this.u8[b + 29] = clamp(m.rough * 128, 0, 255);
    this.u8[b + 30] = m.flags;
    this.u8[b + 31] = clamp(ao * this.ao) * 255;
    return this.n++;
  }
  tri(a, b, c) {
    this.grow(0, 3);
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  // ---- shapes

  /** Four corners, anticlockwise from outside; uv in metres along the first edge and up the last. */
  quad(a, b, c, d, o = {}) {
    const e1 = sub(b, a),
      e2 = sub(d, a);
    const n = o.n || norm(cross(e1, e2));
    const s = this.mat.uv;
    const [ou, ov] = this.off;
    let uv;
    if (o.uv) uv = o.uv;
    else {
      const w = len(e1) * s,
        h = len(e2) * s,
        x = norm(e1),
        y = norm(sub(e2, mul(x, dot(e2, x))));
      const pr = (p) => [dot(sub(p, a), x) * s + ou, dot(sub(p, a), y) * s + ov];
      uv = [
        [ou, ov],
        [ou + w, ov],
        pr(c),
        [dot(e2, x) * s + ou, h * (dot(e2, y) * s ? dot(e2, y) / (len(e2) || 1) : 1) + ov],
      ];
    }
    const ao = o.ao || [1, 1, 1, 1];
    const i = this.vert(a, n, uv[0][0], uv[0][1], ao[0]);
    this.vert(b, n, uv[1][0], uv[1][1], ao[1]);
    this.vert(c, n, uv[2][0], uv[2][1], ao[2]);
    this.vert(d, n, uv[3][0], uv[3][1], ao[3]);
    this.tri(i, i + 1, i + 2);
    this.tri(i, i + 2, i + 3);
    return this;
  }

  /** Axis-aligned box. skip: letters of faces to leave out, of x X y Y z Z (capital: the positive side). */
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const q = (f, ...p) => skip.includes(f) || this.quad(...p);
    q('Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    q('z', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q('X', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    q('x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q('Y', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    q('y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  /** Box by centre and size. */
  cube(cx, cy, cz, sx, sy, sz, skip) {
    return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip);
  }

  /** Box by centre and size with rounded-looking edges: chamfers that carry the neighbours' normals. */
  bev(cx, cy, cz, sx, sy, sz, b = 0.02, skip = '') {
    b = Math.min(b, sx * 0.49, sy * 0.49, sz * 0.49);
    const h = [sx / 2, sy / 2, sz / 2],
      c = [cx, cy, cz],
      s = this.mat.uv,
      [ou, ov] = this.off;
    const ids = {};
    // each of the 8 corners has three vertices, one per face
    for (let i = 0; i < 8; i++) {
      const sg = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
      for (let ax = 0; ax < 3; ax++) {
        const p = [0, 1, 2].map((k) => c[k] + sg[k] * (k === ax ? h[k] : h[k] - b));
        const n = [0, 0, 0];
        n[ax] = sg[ax];
        const u = ax === 0 ? p[2] : p[0],
          v = ax === 1 ? p[2] : p[1];
        ids[i * 3 + ax] = this.vert(p, n, u * s + ou, v * s + ov);
      }
    }
    const V = (i, ax) => ids[i * 3 + ax];
    const quad = (a, b2, c2, d, flip) => {
      if (flip) [b2, d] = [d, b2];
      this.tri(a, b2, c2);
      this.tri(a, c2, d);
    };
    const faces = 'xXyYzZ';
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3,
        w = (ax + 2) % 3;
      for (let sd = 0; sd < 2; sd++) {
        if (skip.includes(faces[ax * 2 + sd])) continue;
        const base = sd << ax;
        quad(V(base, ax), V(base | (1 << u), ax), V(base | (1 << u) | (1 << w), ax), V(base | (1 << w), ax), !sd);
      }
      // edges running along ax, between the faces u and w
      for (let e = 0; e < 4; e++) {
        const su = e & 1,
          sw = e >> 1;
        const lo = (su << u) | (sw << w),
          hi = lo | (1 << ax);
        quad(V(lo, u), V(hi, u), V(hi, w), V(lo, w), su === sw);
      }
    }
    for (let i = 0; i < 8; i++) {
      const odd = ((i & 1) + ((i >> 1) & 1) + ((i >> 2) & 1)) & 1;
      if (odd) this.tri(V(i, 0), V(i, 1), V(i, 2));
      else this.tri(V(i, 0), V(i, 2), V(i, 1));
    }
    return this;
  }

  /** Round bar from p0 to p1. */
  cyl(p0, p1, r0, r1 = r0, seg = 12, caps = 3) {
    const ax = sub(p1, p0),
      L = len(ax),
      z = norm(ax);
    const x = norm(Math.abs(z[1]) < 0.9 ? cross([0, 1, 0], z) : cross([1, 0, 0], z)),
      y = cross(z, x);
    const s = this.mat.uv,
      [ou, ov] = this.off,
      sl = (r0 - r1) / (L || 1);
    const base = this.n;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU,
        c = Math.cos(a),
        t = Math.sin(a);
      const d = [x[0] * c + y[0] * t, x[1] * c + y[1] * t, x[2] * c + y[2] * t];
      const n = norm([d[0] + z[0] * sl, d[1] + z[1] * sl, d[2] + z[2] * sl]);
      const u = (i / seg) * TAU * Math.max(r0, r1) * s + ou;
      this.vert(add(p0, mul(d, r0)), n, u, ov);
      this.vert(add(p1, mul(d, r1)), n, u, L * s + ov);
    }
    for (let i = 0; i < seg; i++) {
      const a = base + i * 2;
      this.tri(a, a + 2, a + 3);
      this.tri(a, a + 3, a + 1);
    }
    const cap = (p, r, n, flip) => {
      if (r <= 0) return;
      const c = this.vert(p, n, ou, ov);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU,
          cc = Math.cos(a) * r,
          ss = Math.sin(a) * r;
        this.vert(
          [p[0] + x[0] * cc + y[0] * ss, p[1] + x[1] * cc + y[1] * ss, p[2] + x[2] * cc + y[2] * ss],
          n,
          cc * s + ou,
          ss * s + ov,
        );
      }
      for (let i = 0; i < seg; i++) flip ? this.tri(c, c + 2 + i, c + 1 + i) : this.tri(c, c + 1 + i, c + 2 + i);
    };
    if (caps & 1) cap(p0, r0, mul(z, -1), true);
    if (caps & 2) cap(p1, r1, z, false);
    return this;
  }

  /**
   * A profile [[r, y], …] turned about the y axis. Listed from the bottom up with the outside to the right, it faces
   * out. Corners sharper than `crease` (radians) stay sharp. o: seg, a0, a1, crease
   */
  lathe(profile, o = {}) {
    const seg = o.seg || 24,
      a0 = o.a0 || 0,
      a1 = o.a1 ?? TAU,
      crease = o.crease ?? 0.6;
    const s = this.mat.uv,
      [ou, ov] = this.off;
    const segs = [];
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i],
        [r1, y1] = profile[i + 1];
      const l = Math.hypot(r1 - r0, y1 - y0) || 1e-9;
      segs.push({ n: [(y1 - y0) / l, -(r1 - r0) / l], l });
    }
    const rmax = Math.max(...profile.map((p) => p[0]));
    let vAt = ov;
    for (let i = 0; i < segs.length; i++) {
      const pick = (j) => {
        const q = segs[j];
        if (!q) return segs[i].n;
        const d = q.n[0] * segs[i].n[0] + q.n[1] * segs[i].n[1];
        if (Math.acos(clamp(d, -1, 1)) > crease) return segs[i].n;
        const nx = q.n[0] + segs[i].n[0],
          ny = q.n[1] + segs[i].n[1],
          l = Math.hypot(nx, ny) || 1;
        return [nx / l, ny / l];
      };
      const n0 = pick(i - 1),
        n1 = pick(i + 1),
        base = this.n;
      const [r0, y0] = profile[i],
        [r1, y1] = profile[i + 1];
      for (let k = 0; k <= seg; k++) {
        const a = lerp(a0, a1, k / seg),
          c = Math.cos(a),
          t = Math.sin(a),
          u = a * rmax * s + ou;
        this.vert([c * r0, y0, -t * r0], [c * n0[0], n0[1], -t * n0[0]], u, vAt);
        this.vert([c * r1, y1, -t * r1], [c * n1[0], n1[1], -t * n1[0]], u, vAt + segs[i].l * s);
      }
      for (let k = 0; k < seg; k++) {
        const a = base + k * 2;
        if (r0 > 1e-6) this.tri(a, a + 2, a + 3);
        if (r1 > 1e-6) this.tri(a, a + 3, a + 1);
      }
      vAt += segs[i].l * s;
    }
    return this;
  }

  sphere(c, r, seg = 16, rings = 10, sq = [1, 1, 1]) {
    const base = this.n,
      s = this.mat.uv,
      [ou, ov] = this.off;
    for (let j = 0; j <= rings; j++) {
      const th = (j / rings) * Math.PI,
        st = Math.sin(th),
        ct = Math.cos(th);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU,
          n = [Math.cos(a) * st, ct, -Math.sin(a) * st];
        this.vert(
          [c[0] + n[0] * r * sq[0], c[1] + n[1] * r * sq[1], c[2] + n[2] * r * sq[2]],
          norm([n[0] / sq[0], n[1] / sq[1], n[2] / sq[2]]),
          a * r * s + ou,
          (Math.PI - th) * r * s + ov,
        );
      }
    }
    const w = seg + 1;
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < seg; i++) {
        const a = base + j * w + i;
        if (j > 0) this.tri(a, a + w + 1, a + 1);
        if (j < rings - 1) this.tri(a, a + w, a + w + 1);
      }
    return this;
  }

  /** A round bar along a path; radius a number or a function of 0..1. */
  tube(pts, radius, seg = 8, o = {}) {
    const n = pts.length,
      closed = !!o.closed,
      s = this.mat.uv,
      [ou, ov] = this.off;
    const tan = (i) =>
      norm(
        sub(pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)]),
      );
    let t = tan(0);
    let x = norm(Math.abs(t[1]) < 0.9 ? cross([0, 1, 0], t) : cross([1, 0, 0], t));
    const base = this.n;
    let L = 0;
    const m = closed ? n + 1 : n;
    for (let i = 0; i < m; i++) {
      const p = pts[i % n];
      t = tan(i % n);
      x = norm(sub(x, mul(t, dot(x, t))));
      const y = cross(t, x);
      if (i) L += len(sub(p, pts[(i - 1) % n]));
      const r = typeof radius === 'function' ? radius(i / (m - 1)) : radius;
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * TAU,
          c = Math.cos(a),
          q = Math.sin(a);
        const d = [x[0] * c + y[0] * q, x[1] * c + y[1] * q, x[2] * c + y[2] * q];
        this.vert(add(p, mul(d, r)), d, a * r * s + ou, L * s + ov);
      }
    }
    const w = seg + 1;
    for (let i = 0; i + 1 < m; i++)
      for (let k = 0; k < seg; k++) {
        const a = base + i * w + k;
        this.tri(a, a + 1, a + w + 1);
        this.tri(a, a + w + 1, a + w);
      }
    if (!closed && o.caps !== false) {
      for (const [i, flip] of [
        [0, true],
        [n - 1, false],
      ]) {
        const r = typeof radius === 'function' ? radius(i / (n - 1)) : radius;
        if (r < 1e-4) continue;
        const d = mul(tan(i), flip ? -1 : 1),
          c = this.vert(pts[i], d, ou, ov),
          first = base + i * w;
        for (let k = 0; k <= seg; k++) this.copyVert(first + k, d);
        for (let k = 0; k < seg; k++) flip ? this.tri(c, c + 2 + k, c + 1 + k) : this.tri(c, c + 1 + k, c + 2 + k);
      }
    }
    return this;
  }
  copyVert(i, n) {
    this.grow(1, 0);
    this.u8.copyWithin(this.n * 32, i * 32, i * 32 + 32);
    if (n) this.u32[this.n * 8 + 3] = packN(this.m ? norm(xd(this.m, n)) : n);
    return this.n++;
  }

  /**
   * An outline [[x, y], …] (anticlockwise seen from +z) pushed from z0 to z1, with a chamfer of `bevel` round both
   * faces. Corners sharper than `crease` stay sharp along the sides.
   */
  extrude(poly, z0, z1, o = {}) {
    const n = poly.length,
      b = o.bevel || 0,
      crease = o.crease ?? 0.5,
      s = this.mat.uv,
      [ou, ov] = this.off;
    const en = poly.map((p, i) => {
      const q = poly[(i + 1) % n],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    });
    const vn = poly.map((_, i) => {
      const a = en[(i - 1 + n) % n],
        c = en[i],
        x = a[0] + c[0],
        y = a[1] + c[1],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l, 1 / Math.max(0.35, (a[0] * x + a[1] * y) / l)];
    });
    const inner = b ? poly.map((p, i) => [p[0] - vn[i][0] * b * vn[i][2], p[1] - vn[i][1] * b * vn[i][2]]) : poly;
    const tris = triangulate(inner);
    for (const [z, sg] of [
      [z1, 1],
      [z0, -1],
    ]) {
      if ((sg > 0 && o.front === false) || (sg < 0 && o.back === false)) continue;
      const base = this.n;
      for (const p of inner) this.vert([p[0], p[1], z], [0, 0, sg], p[0] * s + ou, p[1] * s + ov);
      for (const [i, j, k] of tris)
        sg > 0 ? this.tri(base + i, base + j, base + k) : this.tri(base + i, base + k, base + j);
    }
    const ring = (pa, za, pb, zb, na, nb) => {
      let run = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          e = en[i];
        const at = (k) => {
          const q = en[k === i ? (i - 1 + n) % n : j],
            sharp = Math.acos(clamp(q[0] * e[0] + q[1] * e[1], -1, 1)) > crease;
          return sharp ? e : vn[k];
        };
        const n0 = at(i),
          n1 = at(j),
          l = Math.hypot(poly[j][0] - poly[i][0], poly[j][1] - poly[i][1]);
        const mk = (p, z, nn, w, u) =>
          this.vert(
            [p[0], p[1], z],
            norm([nn[0] * (1 - Math.abs(w)), nn[1] * (1 - Math.abs(w)), w]),
            u * s + ou,
            z * s + ov,
          );
        const a = mk(pa[i], za, n0, na, run),
          c = mk(pa[j], za, n1, na, run + l),
          d = mk(pb[j], zb, n1, nb, run + l),
          f = mk(pb[i], zb, n0, nb, run);
        this.tri(a, c, d);
        this.tri(a, d, f);
        run += l;
      }
    };
    ring(poly, z0 + b, poly, z1 - b, 0, 0);
    if (b) {
      if (o.front !== false) ring(poly, z1 - b, inner, z1, 0, 0.98);
      if (o.back !== false) ring(inner, z0, poly, z0 + b, -0.98, 0);
    }
    return this;
  }

  /**
   * A skin over rings of points (each the same number, going round anticlockwise seen from the end of the loft).
   * o: closed (rings close on themselves), caps, crease in radians (edges folded sharper than this stay sharp)
   */
  loft(rings, o = {}) {
    const m = rings.length,
      k = rings[0].length,
      closed = o.closed !== false,
      s = this.mat.uv,
      [ou, ov] = this.off;
    const w = closed ? k : k - 1,
      cr = Math.cos(o.crease ?? 0.7);
    const at = (i, j) => rings[i][closed ? (j + k) % k : j];
    const fn = [];
    for (let i = 0; i + 1 < m; i++) {
      fn.push([]);
      for (let j = 0; j < w; j++) {
        const a = at(i, j),
          b = at(i, j + 1),
          c = at(i + 1, j + 1),
          d = at(i + 1, j);
        const nn = cross(sub(c, a), sub(d, b));
        fn[i].push(len(nn) > 1e-12 ? norm(nn) : null);
      }
    }
    const F = (i, j) => {
      if (i < 0 || i >= m - 1) return null;
      if (closed) j = (j + w) % w;
      else if (j < 0 || j >= w) return null;
      return fn[i][j];
    };
    const corner = (i, j, own) => {
      // the faces meeting at ring i, point j, that are not folded away from the face asking
      let x = 0,
        y = 0,
        z = 0;
      for (const q of [F(i - 1, j - 1), F(i - 1, j), F(i, j - 1), F(i, j)])
        if (q && dot(q, own) > cr) {
          x += q[0];
          y += q[1];
          z += q[2];
        }
      return norm([x, y, z]);
    };
    const us = [];
    for (let i = 0; i < m; i++) {
      let r = 0;
      us.push([0]);
      for (let j = 0; j < w; j++) us[i].push((r += len(sub(at(i, j + 1), at(i, j)))));
    }
    let L = 0;
    for (let i = 0; i + 1 < m; i++) {
      const dl = len(sub(at(i + 1, 0), at(i, 0))) || 0.01;
      for (let j = 0; j < w; j++) {
        const own = fn[i][j];
        if (!own) continue;
        const a = this.vert(at(i, j), corner(i, j, own), us[i][j] * s + ou, L * s + ov);
        this.vert(at(i, j + 1), corner(i, j + 1, own), us[i][j + 1] * s + ou, L * s + ov);
        this.vert(at(i + 1, j + 1), corner(i + 1, j + 1, own), us[i + 1][j + 1] * s + ou, (L + dl) * s + ov);
        this.vert(at(i + 1, j), corner(i + 1, j, own), us[i + 1][j] * s + ou, (L + dl) * s + ov);
        this.tri(a, a + 1, a + 2);
        this.tri(a, a + 2, a + 3);
      }
      L += dl;
    }
    if (o.caps) {
      for (const [i, flip] of [
        [0, true],
        [m - 1, false],
      ]) {
        if (!(o.caps & (flip ? 1 : 2))) continue;
        const r = rings[i],
          c = mul(r.reduce(add, [0, 0, 0]), 1 / k);
        let n = [0, 0, 0];
        for (let j = 0; j < k; j++) n = add(n, cross(sub(r[j], c), sub(r[(j + 1) % k], c)));
        n = norm(flip ? mul(n, -1) : n);
        const ci = this.vert(c, n, ou, ov);
        const ex = norm(Math.abs(n[1]) < 0.9 ? cross([0, 1, 0], n) : [1, 0, 0]),
          ey = cross(n, ex);
        for (const p of r) this.vert(p, n, dot(sub(p, c), ex) * s + ou, dot(sub(p, c), ey) * s + ov);
        for (let j = 0; j < k; j++)
          flip ? this.tri(ci, ci + 1 + ((j + 1) % k), ci + 1 + j) : this.tri(ci, ci + 1 + j, ci + 1 + ((j + 1) % k));
      }
    }
    return this;
  }

  /** Copies another mesh in, through the current transform and m. o.tint multiplies its colours. */
  append(src, m = null, o = {}) {
    if (m) this.push(m);
    this.grow(src.n, src.ni);
    const base = this.n,
      M = this.m,
      from = src.n * 32;
    this.u8.set(src.u8.subarray(0, from), base * 32);
    const t = o.tint ? (typeof o.tint === 'string' ? hex(o.tint) : o.tint.map((x) => x * 255)) : null;
    for (let i = 0; i < src.n; i++) {
      const k = (base + i) * 8;
      if (M) {
        const x = this.f[k],
          y = this.f[k + 1],
          z = this.f[k + 2];
        this.f[k] = M[0] * x + M[4] * y + M[8] * z + M[12];
        this.f[k + 1] = M[1] * x + M[5] * y + M[9] * z + M[13];
        this.f[k + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
        this.u32[k + 3] = packN(norm(xd(M, unpackN(this.u32[k + 3]))));
      }
      if (t) for (let c = 0; c < 3; c++) this.u8[k * 4 + 24 + c] = (this.u8[k * 4 + 24 + c] * t[c]) / 255;
      if (o.glow !== undefined && this.u8[k * 4 + 27]) this.u8[k * 4 + 27] = glowCode(o.glow) * 255;
    }
    const mirrored =
      M &&
      M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) <
        0;
    for (let i = 0; i < src.ni; i += 3) {
      this.idx[this.ni + i] = base + src.idx[i];
      this.idx[this.ni + i + 1] = base + src.idx[i + (mirrored ? 2 : 1)];
      this.idx[this.ni + i + 2] = base + src.idx[i + (mirrored ? 1 : 2)];
    }
    this.n += src.n;
    this.ni += src.ni;
    if (m) this.pop();
    return this;
  }

  bounds() {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < this.n; i++)
      for (let k = 0; k < 3; k++) {
        const v = this.f[i * 8 + k];
        if (v < b[k]) b[k] = v;
        if (v > b[k + 3]) b[k + 3] = v;
      }
    return b;
  }
}

function packN(n) {
  const q = (v) => Math.round(clamp(v, -1, 1) * 511) & 1023;
  return (q(n[0]) | (q(n[1]) << 10) | (q(n[2]) << 20)) >>> 0;
}
export function unpackN(u) {
  const s = (v) => (((v & 1023) << 22) >> 22) / 511;
  return [s(u), s(u >>> 10), s(u >>> 20)];
}
export function hex(c) {
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Ear clipping for a simple outline, anticlockwise. */
function triangulate(poly) {
  const idx = poly.map((_, i) => i),
    out = [];
  const ar = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i - 1 + idx.length) % idx.length],
        i1 = idx[i],
        i2 = idx[(i + 1) % idx.length];
      const a = poly[i0],
        b = poly[i1],
        c = poly[i2];
      if (ar(a, b, c) <= 1e-12) continue;
      let clear = true;
      for (const j of idx) {
        if (j === i0 || j === i1 || j === i2) continue;
        const p = poly[j];
        if (ar(a, b, p) >= 0 && ar(b, c, p) >= 0 && ar(c, a, p) >= 0) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      out.push([i0, i1, i2]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) idx.splice(0, 1);
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

/** A mesh on the GPU. */
export class GpuMesh {
  /** @param {{gl: WebGL2RenderingContext}} ctx @param {Mesh} mesh @param {{skin?: Uint8Array}} [o] skin: 8 bytes a vertex, 4 joints and 4 weights */
  constructor(ctx, mesh, o = {}) {
    const gl = ctx.gl;
    this.gl = gl;
    this.count = mesh.ni;
    this.box = mesh.bounds();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.u8.subarray(0, mesh.n * STRIDE), gl.STATIC_DRAW);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.vertexAttribPointer(1, 4, gl.INT_2_10_10_10_REV, true, STRIDE, 12);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE, 16);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 24);
    gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, STRIDE, 28);
    if (o.skin) {
      this.sb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sb);
      gl.bufferData(gl.ARRAY_BUFFER, o.skin, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5);
      gl.enableVertexAttribArray(6);
      gl.vertexAttribIPointer(5, 4, gl.UNSIGNED_BYTE, 8, 0);
      gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, 8, 4);
    }
    this.ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    const small = mesh.n < 65536;
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      small ? new Uint16Array(mesh.idx.subarray(0, mesh.ni)) : mesh.idx.subarray(0, mesh.ni),
      gl.STATIC_DRAW,
    );
    this.type = small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    gl.bindVertexArray(null);
  }
  draw() {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawElements(this.gl.TRIANGLES, this.count, this.type, 0);
  }
}
