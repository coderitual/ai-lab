// Vectors, matrices and quaternions. Matrices are column-major Float32Array(16), right-handed, y up.

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mod = (a, n) => ((a % n) + n) % n;
/** Shortest signed way from angle a to angle b. */
export const angleDelta = (a, b) => mod(b - a + Math.PI, TAU) - Math.PI;
/** Frame-rate independent approach: what is left of the distance shrinks by e^-rate every second. */
export const damp = (x, target, rate, dt) => target + (x - target) * Math.exp(-rate * dt);

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const ident = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function mulM(a, b, out = new Float32Array(16)) {
  const r = MUL;
  for (let c = 0; c < 4; c++) {
    const x = b[c * 4],
      y = b[c * 4 + 1],
      z = b[c * 4 + 2],
      w = b[c * 4 + 3];
    r[c * 4] = a[0] * x + a[4] * y + a[8] * z + a[12] * w;
    r[c * 4 + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w;
    r[c * 4 + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w;
    r[c * 4 + 3] = a[3] * x + a[7] * y + a[11] * z + a[15] * w;
  }
  out.set(r);
  return out;
}
const MUL = new Float64Array(16);

export function invM(m, out = new Float32Array(16)) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10,
    b01 = a00 * a12 - a02 * a10,
    b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11,
    b04 = a01 * a13 - a03 * a11,
    b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30,
    b07 = a20 * a32 - a22 * a30,
    b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31,
    b10 = a21 * a33 - a23 * a31,
    b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  det = det ? 1 / det : 0;
  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

export function perspective(fovy, aspect, near, far, out = new Float32Array(16)) {
  const f = 1 / Math.tan(fovy / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

export function ortho(l, r, b, t, n, f, out = new Float32Array(16)) {
  out.fill(0);
  out[0] = 2 / (r - l);
  out[5] = 2 / (t - b);
  out[10] = -2 / (f - n);
  out[12] = -(r + l) / (r - l);
  out[13] = -(t + b) / (t - b);
  out[14] = -(f + n) / (f - n);
  out[15] = 1;
  return out;
}

/** The camera's own frame in the world: looks from eye towards target. Invert it for the view matrix. */
export function frameLook(eye, target, up = [0, 1, 0], out = new Float32Array(16)) {
  const z = norm(sub(eye, target));
  let x = cross(up, z);
  if (len(x) < 1e-6) x = [1, 0, 0];
  x = norm(x);
  const y = cross(z, x);
  out.set([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, eye[0], eye[1], eye[2], 1]);
  return out;
}

/** An object's frame: +z forwards, +y up, at p. */
export function frameAt(p, fwd, up = [0, 1, 0], out = new Float32Array(16)) {
  const z = norm(fwd);
  let x = cross(up, z);
  if (len(x) < 1e-6) x = [1, 0, 0];
  x = norm(x);
  const y = cross(z, x);
  out.set([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]);
  return out;
}

export const xf = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
];
export const xd = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2],
];

export function translate(x, y, z) {
  const m = ident();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}
export function scaleM(x, y = x, z = x) {
  const m = ident();
  m[0] = x;
  m[5] = y;
  m[10] = z;
  return m;
}
export function rotX(a) {
  const m = ident(),
    c = Math.cos(a),
    s = Math.sin(a);
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}
export function rotY(a) {
  const m = ident(),
    c = Math.cos(a),
    s = Math.sin(a);
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}
export function rotZ(a) {
  const m = ident(),
    c = Math.cos(a),
    s = Math.sin(a);
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}
/** Multiplies any number of matrices, left to right. */
export function chain(...ms) {
  let r = ms[0];
  for (let i = 1; i < ms.length; i++) r = mulM(r, ms[i]);
  return r;
}
/** Position, turn about y, then uniform or per-axis scale: what most props need. */
export function place(x, y, z, yaw = 0, s = 1) {
  const c = Math.cos(yaw),
    n = Math.sin(yaw);
  const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
  return new Float32Array([c * sx, 0, -n * sx, 0, 0, sy, 0, 0, n * sz, 0, c * sz, 0, x, y, z, 1]);
}

// quaternions [x, y, z, w]
export const qIdent = () => [0, 0, 0, 1];
export const qAxis = (ax, a) => {
  const s = Math.sin(a / 2);
  return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)];
};
export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
/** Turn about x, then y, then z of the parent (applied in that order). */
export function qRot(q, v) {
  const u = [q[0], q[1], q[2]];
  const t = mul(cross(u, v), 2);
  return add(add(v, mul(t, q[3])), cross(u, t));
}
/** The turn that takes unit vector a to unit vector b the short way. */
export function qFromTo(a, b) {
  const d = dot(a, b);
  if (d < -0.99999) {
    const ax = norm(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]));
    return [ax[0], ax[1], ax[2], 0];
  }
  const c = cross(a, b);
  const l = Math.hypot(c[0], c[1], c[2], 1 + d);
  return [c[0] / l, c[1] / l, c[2] / l, (1 + d) / l];
}

/** Six planes [a, b, c, d] of a view-projection matrix, normals pointing in. */
export function frustum(m, out = new Float32Array(24)) {
  for (let i = 0; i < 6; i++) {
    const row = i >> 1,
      s = i & 1 ? -1 : 1;
    const a = m[3] + s * m[row],
      b = m[7] + s * m[4 + row],
      c = m[11] + s * m[8 + row],
      d = m[15] + s * m[12 + row];
    const l = 1 / Math.hypot(a, b, c);
    out[i * 4] = a * l;
    out[i * 4 + 1] = b * l;
    out[i * 4 + 2] = c * l;
    out[i * 4 + 3] = d * l;
  }
  return out;
}
/** Is any of the box [x0, y0, z0, x1, y1, z1] inside the frustum? (May say yes for a box just outside a corner.) */
export function boxVisible(pl, b) {
  for (let i = 0; i < 24; i += 4) {
    const x = pl[i] > 0 ? b[3] : b[0],
      y = pl[i + 1] > 0 ? b[4] : b[1],
      z = pl[i + 2] > 0 ? b[5] : b[2];
    if (pl[i] * x + pl[i + 1] * y + pl[i + 2] * z + pl[i + 3] < 0) return false;
  }
  return true;
}
