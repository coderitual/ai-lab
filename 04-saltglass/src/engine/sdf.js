// Soft shapes: solids given as distances to capsules, balls and boxes melted into each other, turned into a mesh with
// smooth normals, a little baked shade in the folds, and weights for the bones they hang on. Used for everything that
// is grown or sewn: people, their clothes, gloves.

import { Mesh } from './mesh.js';
import { clamp, sub, dot, qRot } from './math.js';
import { noise3 } from './rng.js';

const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
};

const smax = (a, b, k) => -smin(-a, -b, k);

export class Sdf {
  constructor() {
    this.parts = [];
    this.look = { layer: 0, rough: 1, flags: 0, col: [255, 255, 255], glow: 0 };
    this.bone = 0;
    this.group = 0;
    this.k = 0.03;
    this.folds = null;
  }
  /** What the next parts are made of. */
  use(layer, rough = 1, flags = 0) {
    this.look = { ...this.look, layer, rough, flags };
    return this;
  }
  tint(hexColor, glow = 0) {
    const v = parseInt(hexColor.slice(1), 16);
    // pure red, green and blue stand for the owner's three colours: kept as a number, so that they cannot bleed
    const dye = { 0xff0000: 1, 0x00ff00: 2, 0x0000ff: 3 }[v] || 0;
    this.look = { ...this.look, col: dye ? [255, 255, 255] : [(v >> 16) & 255, (v >> 8) & 255, v & 255], glow, dye };
    return this;
  }
  /** Which bone the next parts follow; parts of one group melt together, groups only touch. */
  on(bone, group = this.group) {
    this.bone = bone;
    this.group = group;
    return this;
  }
  /** For parts on two bones [a, b]: how much of b a point follows, 0..1. */
  weigh(fn) {
    this.share = fn;
    return this;
  }
  /** How softly parts melt, metres. */
  melt(k) {
    this.k = k;
    return this;
  }
  /** Creases in the cloth of the next parts: depth in metres, how many per metre, how far stretched along y. */
  crease(depth, freq = 14, stretch = 0.45) {
    this.folds = depth ? { depth, freq, stretch } : null;
    return this;
  }
  add(fn, lo, hi, o = {}) {
    this.parts.push({
      fn,
      lo,
      hi,
      look: this.look,
      bone: this.bone,
      group: this.group,
      k: o.k ?? this.k,
      cut: !!o.cut,
      soft: o.soft || 0,
      folds: o.folds === undefined ? this.folds : o.folds,
      w: o.w || this.share,
    });
    return this;
  }
  /** A bar with round ends of two sizes. */
  cap(a, b, ra, rb = ra, o) {
    const ba = sub(b, a),
      l2 = dot(ba, ba) || 1e-9,
      r = Math.max(ra, rb);
    return this.add(
      (x, y, z) => {
        const px = x - a[0],
          py = y - a[1],
          pz = z - a[2],
          t = clamp((px * ba[0] + py * ba[1] + pz * ba[2]) / l2);
        return Math.hypot(px - ba[0] * t, py - ba[1] * t, pz - ba[2] * t) - (ra + (rb - ra) * t);
      },
      [0, 1, 2].map((i) => Math.min(a[i], b[i]) - r),
      [0, 1, 2].map((i) => Math.max(a[i], b[i]) + r),
      o,
    );
  }
  /** An egg: middle, radii, turn. */
  egg(c, r, q = null, o) {
    const iq = q ? [-q[0], -q[1], -q[2], q[3]] : null,
      m = Math.max(...r),
      mn = Math.min(...r);
    return this.add(
      (x, y, z) => {
        let p = [x - c[0], y - c[1], z - c[2]];
        if (iq) p = qRot(iq, p);
        const k0 = Math.hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2]),
          k1 = Math.hypot(p[0] / (r[0] * r[0]), p[1] / (r[1] * r[1]), p[2] / (r[2] * r[2]));
        return k1 < 1e-9 ? -mn : (k0 * (k0 - 1)) / k1;
      },
      c.map((v) => v - m),
      c.map((v) => v + m),
      o,
    );
  }
  /** A box with rounded edges: middle, half sizes, rounding, turn. */
  box(c, h, r = 0.02, q = null, o) {
    const iq = q ? [-q[0], -q[1], -q[2], q[3]] : null,
      m = Math.hypot(...h);
    return this.add(
      (x, y, z) => {
        let p = [x - c[0], y - c[1], z - c[2]];
        if (iq) p = qRot(iq, p);
        const a = Math.abs(p[0]) - h[0] + r,
          b = Math.abs(p[1]) - h[1] + r,
          d = Math.abs(p[2]) - h[2] + r;
        return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r;
      },
      q ? c.map((v) => v - m) : c.map((v, i) => v - h[i]),
      q ? c.map((v) => v + m) : c.map((v, i) => v + h[i]),
      o,
    );
  }
  /** A ring lying across q's y axis. */
  ring(c, R, r, q = null, o) {
    const iq = q ? [-q[0], -q[1], -q[2], q[3]] : null,
      m = R + r;
    return this.add(
      (x, y, z) => {
        let p = [x - c[0], y - c[1], z - c[2]];
        if (iq) p = qRot(iq, p);
        return Math.hypot(Math.hypot(p[0], p[2]) - R, p[1]) - r;
      },
      c.map((v) => v - m),
      c.map((v) => v + m),
      o,
    );
  }

  /**
   * Distance and owner at a point, over the parts given.
   * @returns {number} and leaves the nearest part in this.hit
   */
  eval(x, y, z, list) {
    let best = 1e9,
      hit = null,
      g = null,
      gd = 1e9,
      gh = null,
      ghd = 1e9;
    for (const p of list) {
      if (p.group !== g) {
        if (gd < best) {
          best = gd;
          hit = gh;
        }
        g = p.group;
        gd = 1e9;
        gh = null;
        ghd = 1e9;
      }
      let d = p.fn(x, y, z);
      if (p.folds && d < 0.06 && d > -0.06) {
        const f = p.folds,
          n = noise3(x * f.freq, y * f.freq * f.stretch, z * f.freq);
        d += (1 - Math.abs(n) * 2) * f.depth;
      }
      if (p.cut) {
        gd = p.soft ? smax(gd, -d, p.soft) : Math.max(gd, -d);
        continue;
      }
      if (d < ghd) {
        ghd = d;
        gh = p;
      }
      gd = smin(gd, d, p.k);
    }
    if (gd < best) {
      best = gd;
      hit = gh;
    }
    this.hit = hit;
    return best;
  }

  /**
   * Turns the shape into a mesh. o.res: size of a cell in metres. o.reach: how far off a part still matters (its melt
   * and the shade it throws); o.slack: how wrong the distances may be. Small shapes are built faster with small ones.
   * @returns {{mesh: Mesh, skin: Uint8Array}} skin: four joints and four weights a vertex
   */
  build(o = {}) {
    const h = o.res || 0.015,
      P = this.parts.slice().sort((a, b) => a.group - b.group),
      pad = h * 2.5;
    // cuts belong after what they cut, within their group
    const G = new Map();
    for (const p of P) {
      if (!G.has(p.group)) G.set(p.group, []);
      G.get(p.group).push(p);
    }
    const parts = [...G.values()].flatMap((l) => [...l.filter((p) => !p.cut), ...l.filter((p) => p.cut)]);
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const p of parts)
      if (!p.cut)
        for (let i = 0; i < 3; i++) {
          lo[i] = Math.min(lo[i], p.lo[i] - pad);
          hi[i] = Math.max(hi[i], p.hi[i] + pad);
        }
    const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1),
      B = 8;
    const mesh = new Mesh(8192, 32768),
      skin = [];
    const field = new Map(); // values at grid corners, block by block
    const nb = n.map((v) => Math.ceil(v / B)),
      blocks = [];
    for (let bz = 0; bz < nb[2]; bz++)
      for (let by = 0; by < nb[1]; by++)
        for (let bx = 0; bx < nb[0]; bx++) {
          const b0 = [lo[0] + bx * B * h, lo[1] + by * B * h, lo[2] + bz * B * h],
            e = B * h,
            m = o.reach ?? 0.07;
          const list = parts.filter(
            (p) =>
              p.lo[0] - m < b0[0] + e + h &&
              p.hi[0] + m > b0[0] - h &&
              p.lo[1] - m < b0[1] + e + h &&
              p.hi[1] + m > b0[1] - h &&
              p.lo[2] - m < b0[2] + e + h &&
              p.hi[2] + m > b0[2] - h,
          );
          if (!list.some((p) => !p.cut)) continue;
          // is the surface anywhere near?
          const c = [b0[0] + e / 2, b0[1] + e / 2, b0[2] + e / 2];
          if (Math.abs(this.eval(c[0], c[1], c[2], list)) > e * 0.87 + (o.slack ?? 0.035) + h) continue;
          const v = new Float32Array((B + 1) ** 3);
          for (let k = 0, q = 0; k <= B; k++)
            for (let j = 0; j <= B; j++)
              for (let i = 0; i <= B; i++, q++) v[q] = this.eval(b0[0] + i * h, b0[1] + j * h, b0[2] + k * h, list);
          const key = (bz * nb[1] + by) * nb[0] + bx;
          field.set(key, { v, b0, list, bx, by, bz, ids: new Int32Array(B * B * B).fill(-1) });
          blocks.push(key);
        }
    // one vertex in each cell the surface crosses
    const E = [
        [0, 1],
        [2, 3],
        [4, 5],
        [6, 7],
        [0, 2],
        [1, 3],
        [4, 6],
        [5, 7],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ],
      w = B + 1;
    const pos = [];
    for (const key of blocks) {
      const b = field.get(key),
        v = b.v;
      for (let k = 0; k < B; k++)
        for (let j = 0; j < B; j++)
          for (let i = 0; i < B; i++) {
            const q = (k * w + j) * w + i,
              c = [
                v[q],
                v[q + 1],
                v[q + w],
                v[q + w + 1],
                v[q + w * w],
                v[q + w * w + 1],
                v[q + w * w + w],
                v[q + w * w + w + 1],
              ];
            let neg = 0;
            for (const x of c) if (x < 0) neg++;
            if (!neg || neg === 8) continue;
            let x = 0,
              y = 0,
              z = 0,
              t = 0;
            for (const [a, d] of E) {
              if (c[a] < 0 === c[d] < 0) continue;
              const f = c[a] / (c[a] - c[d]);
              x += (a & 1) + ((d & 1) - (a & 1)) * f;
              y += ((a >> 1) & 1) + (((d >> 1) & 1) - ((a >> 1) & 1)) * f;
              z += (a >> 2) + ((d >> 2) - (a >> 2)) * f;
              t++;
            }
            const p = [b.b0[0] + (i + x / t) * h, b.b0[1] + (j + y / t) * h, b.b0[2] + (k + z / t) * h];
            const e = h * 0.55,
              L = b.list,
              d0 = this.eval(p[0], p[1], p[2], L),
              hit = this.hit;
            let nx = this.eval(p[0] + e, p[1], p[2], L) - this.eval(p[0] - e, p[1], p[2], L),
              ny = this.eval(p[0], p[1] + e, p[2], L) - this.eval(p[0], p[1] - e, p[2], L),
              nz = this.eval(p[0], p[1], p[2] + e, L) - this.eval(p[0], p[1], p[2] - e, L);
            const l = Math.hypot(nx, ny, nz) || 1;
            nx /= l;
            ny /= l;
            nz /= l;
            // onto the surface proper
            p[0] -= nx * d0;
            p[1] -= ny * d0;
            p[2] -= nz * d0;
            let ao = 1;
            for (const s of [0.02, 0.05])
              ao -= Math.max(0, s - this.eval(p[0] + nx * s, p[1] + ny * s, p[2] + nz * s, L)) * (0.5 / s) * 0.9;
            b.ids[(k * B + j) * B + i] = this.put(mesh, skin, p, [nx, ny, nz], clamp(ao, 0.25, 1), hit, L);
            pos.push(0);
          }
    }
    const cell = (x, y, z) => {
      const bx = Math.floor(x / B),
        by = Math.floor(y / B),
        bz = Math.floor(z / B);
      if (bx < 0 || by < 0 || bz < 0 || bx >= nb[0] || by >= nb[1] || bz >= nb[2]) return -1;
      const b = field.get((bz * nb[1] + by) * nb[0] + bx);
      return b ? b.ids[((z - bz * B) * B + (y - by * B)) * B + (x - bx * B)] : -1;
    };
    // a face across every grid edge the surface crosses
    for (const key of blocks) {
      const b = field.get(key),
        v = b.v;
      for (let k = 0; k < B; k++)
        for (let j = 0; j < B; j++)
          for (let i = 0; i < B; i++) {
            const q = (k * w + j) * w + i,
              c = v[q] < 0,
              X = b.bx * B + i,
              Y = b.by * B + j,
              Zz = b.bz * B + k;
            const face = (a, d, e2, f, flip) => {
              if (a < 0 || d < 0 || e2 < 0 || f < 0) return;
              if (flip) {
                mesh.tri(a, e2, d);
                mesh.tri(a, f, e2);
              } else {
                mesh.tri(a, d, e2);
                mesh.tri(a, e2, f);
              }
            };
            if (c !== v[q + 1] < 0)
              face(cell(X, Y, Zz), cell(X, Y - 1, Zz), cell(X, Y - 1, Zz - 1), cell(X, Y, Zz - 1), !c);
            if (c !== v[q + w] < 0)
              face(cell(X, Y, Zz), cell(X, Y, Zz - 1), cell(X - 1, Y, Zz - 1), cell(X - 1, Y, Zz), !c);
            if (c !== v[q + w * w] < 0)
              face(cell(X, Y, Zz), cell(X - 1, Y, Zz), cell(X - 1, Y - 1, Zz), cell(X, Y - 1, Zz), !c);
          }
    }
    this.seams(mesh, skin);
    return { mesh, skin: new Uint8Array(skin) };
  }
  /** Where a triangle has corners of two materials it is given wholly to one, so that nothing is mixed between them. */
  seams(mesh, skin) {
    const look = (v) => (mesh.u32[v * 8 + 7] & 0xff) | (mesh.u8[v * 32 + 30] << 8),
      made = new Map();
    for (let t = 0; t < mesh.ni; t += 3) {
      const v = [mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]],
        l = v.map(look);
      if (l[0] === l[1] && l[1] === l[2]) continue;
      const c = v[l[1] === l[2] ? 1 : 0];
      for (let i = 0; i < 3; i++) {
        if (look(v[i]) === look(c)) continue;
        const tint = mesh.u32[c * 8 + 6],
          key = `${v[i]}|${tint}|${look(c)}`;
        let n = made.get(key);
        if (n === undefined) {
          mesh.grow(1, 0);
          n = mesh.n++;
          mesh.u8.copyWithin(n * 32, v[i] * 32, v[i] * 32 + 32);
          mesh.u32[n * 8 + 6] = tint;
          for (let b = 28; b < 31; b++) mesh.u8[n * 32 + b] = mesh.u8[c * 32 + b];
          for (let b = 0; b < 8; b++) skin.push(skin[v[i] * 8 + b]);
          made.set(key, n);
        }
        mesh.idx[t + i] = n;
      }
    }
  }

  put(mesh, skin, p, n, ao, hit, list) {
    const L = hit.look;
    mesh.mat = { layer: L.layer, rough: L.rough, flags: L.flags | ((L.dye || 0) << 5), uv: 1 };
    mesh.col = L.col;
    mesh.glow = L.glow;
    const id = mesh.vert(p, n, p[0], p[1], ao);
    // bones: by how near their parts are, own clothes first
    const near = {};
    for (const q of list) {
      if (q.cut || q.group !== hit.group) continue;
      const d = Math.max(0, q.fn(p[0], p[1], p[2]) + 0.004),
        w = Math.exp(-d / 0.022);
      if (Array.isArray(q.bone)) {
        const t = clamp(q.w(p));
        near[q.bone[0]] = Math.max(near[q.bone[0]] || 0, w * (1 - t));
        near[q.bone[1]] = Math.max(near[q.bone[1]] || 0, w * t);
      } else near[q.bone] = Math.max(near[q.bone] || 0, w);
    }
    const top = Object.entries(near)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
      sum = top.reduce((a, b) => a + b[1], 0) || 1;
    const j = [0, 0, 0, 0],
      w = [0, 0, 0, 0];
    let left = 255;
    top.forEach(([b, v], i) => {
      j[i] = +b;
      w[i] = i === top.length - 1 ? Math.max(0, left) : Math.min(left, Math.round((v / sum) * 255));
      left -= w[i];
    });
    if (!top.length) w[0] = 255;
    skin.push(...j, ...w);
    return id;
  }
}
