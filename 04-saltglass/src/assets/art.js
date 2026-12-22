// Everything flat that carries a picture or words: advertisements, shop signs, posters, notices, labels, screens.
// Drawn on canvases when the page starts and packed into a texture array. All firms, names and pictures are made up.

import { Texture } from '../engine/gl.js';
import { TEXT, DISPLAY, FINE, TIDE } from './typeface.js';

const S = 1024;
const TAU = Math.PI * 2;

/** @typedef {{page: number, u0: number, v0: number, u1: number, v1: number, aspect: number}} Art v0 is the bottom edge */

export class ArtBook {
  constructor(ctx, rng) {
    this.ctx = ctx;
    this.rng = rng;
    this.pages = [];
    /** @type {Record<string, Art>} */
    this.a = {};
  }
  slot(w, h) {
    for (let i = 0; i < this.pages.length; i++) {
      const p = this.pages[i];
      for (const s of p.shelves)
        if (h <= s.h && h > s.h * 0.6 && s.x + w <= S) {
          const r = { page: i, x: s.x, y: s.y };
          s.x += w + 4;
          return r;
        }
      if (p.y + h <= S) {
        const s = { y: p.y, h, x: w + 4 };
        p.shelves.push(s);
        p.y += h + 4;
        return { page: i, x: 0, y: s.y };
      }
    }
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: false });
    this.pages.push({ c, g, y: 0, shelves: [] });
    return this.slot(w, h);
  }
  /** Draws one piece: fn gets a context whose origin is the piece's top left corner, and its size. */
  add(name, w, h, fn) {
    const s = this.slot(w, h),
      g = this.pages[s.page].g;
    g.save();
    g.beginPath();
    g.rect(s.x, s.y, w, h);
    g.clip();
    g.translate(s.x, s.y);
    fn(g, w, h, this.rng.fork(name));
    g.restore();
    const e = 0.75;
    this.a[name] = {
      page: s.page,
      u0: (s.x + e) / S,
      u1: (s.x + w - e) / S,
      v0: (s.y + h - e) / S,
      v1: (s.y + e) / S,
      aspect: w / h,
    };
  }
  upload() {
    this.tex = new Texture(this.ctx, { w: S, h: S, layers: this.pages.length, format: 'srgb8', mips: 7, aniso: 8 });
    const gl = this.ctx.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.pages.forEach((p, i) => this.tex.uploadLayer(p.c, i));
    this.tex.mipmap();
    this.count = this.pages.length;
    this.pages = null;
  }
}

// ---- drawing help

const font = (g, f, size) => (g.font = `${size}px "${f}", sans-serif`);
/**
 * Text squeezed to a width: x is the left edge, centre or right edge by align. Spaced letters are set one by one,
 * because not every browser's canvas can space them.
 */
function txt(g, s, x, y, size, o = {}) {
  font(g, o.f || TEXT, size);
  g.textAlign = 'left';
  g.textBaseline = o.base || 'alphabetic';
  const gap = (o.track || 0) * size,
    parts = (gap ? [...s] : [s]).map((c) => [c, g.measureText(c).width + gap]),
    w = parts.reduce((a, p) => a + p[1], 0);
  g.save();
  g.translate(x, y);
  if (o.max && w > o.max) g.scale(o.max / w, 1);
  if (o.sx) g.scale(o.sx, 1);
  if (o.stroke) g.lineWidth = o.stroke;
  let at = { center: -w / 2, right: -w }[o.align] || 0;
  for (const [c, step] of parts) {
    if (o.stroke) g.strokeText(c, at, 0);
    else g.fillText(c, at, 0);
    at += step;
  }
  g.restore();
  return Math.min(w, o.max || w);
}
/** A box with round corners, added to the path. */
function roundBox(g, x, y, w, h, r) {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const lin = (g, x0, y0, x1, y1, ...stops) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) =>
    q.addColorStop(Array.isArray(c) ? c[0] : i / (stops.length - 1), Array.isArray(c) ? c[1] : c),
  );
  return q;
};
const rad = (g, x, y, r, ...stops) => {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((c, i) =>
    q.addColorStop(Array.isArray(c) ? c[0] : i / (stops.length - 1), Array.isArray(c) ? c[1] : c),
  );
  return q;
};
const fill = (g, c, x, y, w, h) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const disc = (g, c, x, y, r) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};
const ringS = (g, c, x, y, r, w, a = 0, b = TAU) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, a, b);
  g.stroke();
};
function path(g, c, pts, close = true) {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach((p, i) =>
    p.length === 2
      ? i
        ? g.lineTo(...p)
        : g.moveTo(...p)
      : p.length === 4
        ? g.quadraticCurveTo(...p)
        : g.bezierCurveTo(...p),
  );
  if (close) g.closePath();
  g.fill();
}
function waves(g, c, w, y, amp, n, line = 0, ph = 0) {
  g.beginPath();
  g.moveTo(0, y);
  for (let x = 0; x <= w; x += 4)
    g.lineTo(x, y + Math.sin((x / w) * TAU * n + ph) * amp + Math.sin((x / w) * TAU * n * 2.3 + ph * 2) * amp * 0.3);
  if (line) {
    g.strokeStyle = c;
    g.lineWidth = line;
    g.stroke();
  } else {
    g.lineTo(w, 4000);
    g.lineTo(0, 4000);
    g.fillStyle = c;
    g.fill();
  }
}
function speck(g, w, h, r, n, c, a = 0.2, s = 2) {
  g.fillStyle = c;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * r.next();
    const q = s * (0.3 + r.next());
    g.fillRect(r.next() * w, r.next() * h, q, q);
  }
  g.globalAlpha = 1;
}
/** Weather on paper and paint: runs, scuffs, torn edges cut out of the picture. */
function weather(g, w, h, r, k = 1, tear = 0) {
  g.save();
  for (let i = 0; i < 26 * k; i++) {
    const x = r.next() * w,
      q = 4 + r.next() * 18;
    g.fillStyle = lin(g, 0, 0, 0, h, 'rgba(20,18,16,0)', `rgba(20,18,16,${0.16 * r.next()})`);
    g.fillRect(x, r.next() * h * 0.5, q, h);
  }
  speck(g, w, h, r, 260 * k, '#d8d2c4', 0.35, 3);
  speck(g, w, h, r, 260 * k, '#15120f', 0.45, 3);
  if (tear) {
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (const [ax, sg] of [
      [0, 1],
      [1, 1],
      [0, -1],
      [1, -1],
    ]) {
      g.beginPath();
      const L = ax ? w : h,
        D = ax ? h : w,
        e = (t) => (sg > 0 ? t : D - t),
        P = (a, b) => (ax ? g.lineTo(a, b) : g.lineTo(b, a));
      P(0, e(-5));
      for (let i = 0; i <= 60; i++) P((i / 60) * L, e(tear * (0.1 + r.next() * r.next()) * D * 0.06));
      P(L, e(-5));
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 3 * tear; i++) {
      const x = r.next() * w,
        y = r.next() * h,
        q = 10 + r.next() * 40;
      g.beginPath();
      for (let j = 0; j < 9; j++) {
        const a = (j / 9) * TAU,
          d = q * (0.4 + r.next() * 0.7);
        g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      g.fill();
    }
  }
  g.restore();
}

/** A heron: the couriers' bird. Standing, s: height. */
function heron(g, c, x, y, s, line) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = c;
  g.beginPath(); // body and neck
  g.moveTo(-0.3, -0.36);
  g.bezierCurveTo(-0.16, -0.58, 0.02, -0.62, 0.1, -0.56);
  g.bezierCurveTo(0.2, -0.64, 0.1, -0.74, 0.07, -0.82);
  g.bezierCurveTo(0.03, -0.96, 0.14, -1.01, 0.2, -0.97);
  g.lineTo(0.47, -0.93);
  g.lineTo(0.2, -0.915);
  g.bezierCurveTo(0.13, -0.91, 0.16, -0.84, 0.2, -0.76);
  g.bezierCurveTo(0.27, -0.6, 0.18, -0.46, 0.02, -0.4);
  g.bezierCurveTo(-0.1, -0.36, -0.2, -0.34, -0.4, -0.28);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(0.1, -0.98);
  g.lineTo(-0.14, -0.93);
  g.lineTo(0.1, -0.945);
  g.fill(); // plume
  g.strokeStyle = c;
  g.lineWidth = 0.014;
  g.beginPath();
  g.moveTo(-0.02, -0.42);
  g.lineTo(0.0, -0.2);
  g.lineTo(-0.03, 0);
  g.lineTo(0.06, 0);
  g.moveTo(0.03, -0.43);
  g.lineTo(0.14, -0.3);
  g.lineTo(0.05, -0.22);
  g.stroke();
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = 0.012;
    g.beginPath();
    g.moveTo(-0.26, -0.36);
    g.bezierCurveTo(-0.12, -0.5, 0.0, -0.53, 0.06, -0.5);
    g.moveTo(-0.22, -0.345);
    g.bezierCurveTo(-0.1, -0.45, 0.0, -0.47, 0.06, -0.45);
    g.stroke();
  }
  g.restore();
}
/** An eel in an S, lit along its side. */
function eel(g, x, y, w, h, body, light, r0 = 0.12) {
  const P = [];
  for (let i = 0; i <= 70; i++) {
    const t = i / 70;
    P.push([
      x + t * w,
      y + Math.sin(t * TAU * 1.15 + 0.4) * h * (0.35 + 0.15 * t),
      h * r0 * Math.sin(Math.min(1, t * 3.4 + 0.12) * Math.PI * 0.5) * (1 - t * t * t * 0.92),
    ]);
  }
  g.fillStyle = body;
  g.beginPath();
  P.forEach((p) => g.lineTo(p[0], p[1] - p[2]));
  P.slice()
    .reverse()
    .forEach((p) => g.lineTo(p[0], p[1] + p[2]));
  g.fill();
  g.save();
  g.shadowColor = light;
  g.shadowBlur = 16;
  for (let i = 5; i < 66; i += 3) disc(g, light, P[i][0], P[i][1] + P[i][2] * 0.1, Math.max(0.8, P[i][2] * 0.2));
  g.restore();
  disc(g, '#f6efe0', P[2][0] + 2, P[2][1] - P[2][2] * 0.25, P[4][2] * 0.22);
  disc(g, '#111', P[2][0] + 1, P[2][1] - P[2][2] * 0.25, P[4][2] * 0.11);
}
/** A head in profile facing left with a band of glass over the eyes. */
function profile(g, x, y, s, skin, shade, glass) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const head = [
    [0.52, 1.1],
    [0.5, 0.92, 0.36, 0.86],
    [0.22, 0.86, 0.13, 0.84],
    [0.05, 0.81, 0.08, 0.72],
    [0.09, 0.69, 0.05, 0.67],
    [0.03, 0.64, 0.08, 0.62],
    [0.02, 0.6, 0.05, 0.57],
    [0.07, 0.54, 0.02, 0.51],
    [-0.05, 0.47, -0.03, 0.44],
    [0.03, 0.38, 0.06, 0.33],
    [0.04, 0.1, 0.3, 0.02],
    [0.62, -0.08, 0.82, 0.16],
    [0.96, 0.4, 0.84, 0.62],
    [0.8, 0.82, 0.96, 1.1],
  ];
  path(g, skin, head);
  g.save();
  g.clip();
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(0.5, -0.1);
  g.bezierCurveTo(0.34, 0.3, 0.52, 0.6, 0.3, 0.84);
  g.lineTo(0.5, 1.2);
  g.lineTo(1.2, 1.2);
  g.lineTo(1.2, -0.2);
  g.fill();
  g.restore();
  g.fillStyle = glass;
  g.beginPath();
  g.moveTo(-0.02, 0.3);
  g.lineTo(0.62, 0.25);
  g.lineTo(0.66, 0.36);
  g.lineTo(0.3, 0.43);
  g.lineTo(0.0, 0.43);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath();
  g.moveTo(0.02, 0.315);
  g.lineTo(0.4, 0.285);
  g.lineTo(0.3, 0.325);
  g.lineTo(0.03, 0.345);
  g.fill();
  g.restore();
}
/** Someone in a long hooded coat, from the front. */
function coat(g, x, y, s, c, edge, face = '#0a0a0c') {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  path(g, c, [
    [-0.13, -0.98],
    [0, -1.06, 0.13, -0.98],
    [0.17, -0.84, 0.13, -0.76],
    [0.27, -0.7, 0.3, -0.58],
    [0.36, -0.3, 0.31, -0.22],
    [0.25, -0.24],
    [0.24, -0.42],
    [0.3, -0.02],
    [-0.3, -0.02],
    [-0.24, -0.42],
    [-0.25, -0.24],
    [-0.31, -0.22],
    [-0.36, -0.3, -0.3, -0.58],
    [-0.27, -0.7, -0.13, -0.76],
    [-0.17, -0.84, -0.13, -0.98],
  ]);
  path(g, face, [
    [-0.075, -0.94],
    [0, -0.99, 0.075, -0.94],
    [0.1, -0.84, 0, -0.78],
    [-0.1, -0.84, -0.075, -0.94],
  ]);
  g.strokeStyle = edge;
  g.lineWidth = 0.012;
  g.beginPath();
  g.moveTo(0, -0.76);
  g.lineTo(0.01, -0.04);
  g.moveTo(-0.28, -0.05);
  g.lineTo(0.28, -0.05);
  g.moveTo(-0.11, -0.965);
  g.quadraticCurveTo(0, -1.04, 0.11, -0.965);
  g.stroke();
  path(g, c, [
    [-0.13, -0.03],
    [-0.03, -0.03],
    [-0.04, 0.02],
    [-0.14, 0.02],
  ]);
  path(g, c, [
    [0.13, -0.03],
    [0.03, -0.03],
    [0.04, 0.02],
    [0.14, 0.02],
  ]);
  g.restore();
}

/** Draws the whole book. */
export function drawArt(book) {
  const add = (...v) => book.add(...v);
  const ivory = '#f3e7d0',
    ink = '#0c0f16';

  // ---- advertisements, wide (2 : 1)
  add('ad.eel', 512, 256, (g, w, h) => {
    fill(g, lin(g, 0, 0, w, h, '#0a2a2c', '#04131c'), 0, 0, w, h);
    disc(g, rad(g, 330, 150, 240, 'rgba(255,120,70,0.75)', 'rgba(255,90,60,0)'), 330, 150, 240);
    eel(g, 150, 150, 370, 150, '#06090d', '#ffd27a', 0.2);
    g.fillStyle = ivory;
    txt(g, 'LUMEN', 24, 70, 62, { f: DISPLAY });
    txt(g, 'EEL', 24, 128, 62, { f: DISPLAY });
    txt(g, 'it bites back', 26, 226, 24);
  });
  add('ad.pellucid', 512, 256, (g, w, h) => {
    fill(g, lin(g, 0, 0, w, 0, '#e8653c', '#f3b06a', '#6b4b8c'), 0, 0, w, h);
    profile(g, 270, 14, 250, '#2a1d3a', '#150e22', lin(g, 0, 0, 1, 0, '#b8fff0', '#3aa0a8'));
    g.fillStyle = '#1b1028';
    txt(g, 'PELLUCID', 22, 66, 46, { f: DISPLAY });
    txt(g, 'see through weather', 24, 98, 22);
    g.fillStyle = '#1b1028';
    g.fillRect(24, 200, 150, 30);
    g.fillStyle = '#f3b06a';
    txt(g, 'visors from ¤90', 34, 222, 17);
  });
  add('ad.mutual', 512, 256, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#f2e8d2', '#dcc9a4'), 0, 0, w, h);
    for (let i = 0; i < 6; i++)
      waves(
        g,
        `rgba(${20 + i * 6},${52 + i * 8},${88 + i * 8},${0.35 + i * 0.12})`,
        w,
        150 + i * 16,
        14,
        1.5 + i * 0.25,
        0,
        i * 1.3,
      );
    coat(g, 410, 190, 96, '#c9402a', '#7a2013', '#f2e8d2');
    path(g, '#1c2c44', [
      [340, 100],
      [410, 34, 480, 100],
    ]);
    g.fillStyle = '#1c2c44';
    g.fillRect(408, 70, 3, 80);
    txt(g, 'When,', 26, 74, 58, { f: DISPLAY });
    txt(g, 'not if.', 26, 128, 58, { f: DISPLAY });
    g.fillStyle = ivory;
    txt(g, 'TIDEWELL MUTUAL', 26, 236, 22, { track: 0.08 });
  });
  add('ad.orrery', 512, 256, (g, w, h) => {
    fill(g, '#07080d', 0, 0, w, h);
    const x = 360,
      y = 128;
    for (let i = 0; i < 6; i++) {
      ringS(g, `rgba(243,214,160,${0.25 + i * 0.1})`, x, y, 26 + i * 18, 1.6);
      disc(
        g,
        i === 3 ? '#ff6b45' : '#f3d6a0',
        x + Math.cos(i * 2.1) * (26 + i * 18),
        y + Math.sin(i * 2.1) * (26 + i * 18),
        4 + i * 0.9,
      );
    }
    disc(g, rad(g, x, y, 22, '#fff4d8', '#e59a4c'), x, y, 13);
    g.fillStyle = '#f3d6a0';
    txt(g, 'ORRERY', 28, 120, 54, { f: FINE, track: 0.12 });
    txt(g, 'own an hour', 30, 158, 22);
  });
  add('ad.saltless', 512, 256, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#d8f2ee', '#7fc8cc'), 0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(390, 26);
    g.bezierCurveTo(440, 110, 462, 140, 462, 172);
    g.arc(390, 172, 72, 0, Math.PI);
    g.bezierCurveTo(318, 140, 340, 110, 390, 26);
    g.fill();
    disc(g, rad(g, 370, 178, 70, '#ffffff', '#9fdcdc'), 390, 172, 62);
    g.fillStyle = '#0d3a44';
    txt(g, 'SALT', 24, 90, 74, { f: DISPLAY });
    txt(g, 'LESS', 24, 160, 74, { f: DISPLAY });
    g.fillStyle = '#e2512f';
    g.fillRect(24, 176, 200, 8);
    g.fillStyle = '#0d3a44';
    txt(g, 'drinking water. 0.00 % sea.', 25, 220, 22);
  });
  add('ad.heron', 512, 256, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#26304f', '#c2614a', '#f0b36b'), 0, 0, w, h);
    disc(g, '#ffe2ab', 384, 150, 62);
    heron(g, '#10131f', 400, 246, 214, '#c2614a');
    g.fillStyle = ivory;
    txt(g, 'GREY HERON', 24, 74, 50, { f: DISPLAY, max: 300 });
    txt(g, 'over, not through', 26, 108, 24);
    txt(g, 'ferries · freight · nights', 26, 226, 18);
  });
  add('ad.morrow', 512, 256, (g, w, h) => {
    fill(g, '#f0a92e', 0, 0, w, h);
    g.fillStyle = '#201408';
    for (let i = 0; i < 5; i++) {
      ringS(g, '#201408', 392, 128, 28 + i * 19, 9, i * 0.8, i * 0.8 + 4.2);
    }
    disc(g, '#201408', 392, 128, 16);
    txt(g, 'MORROW', 22, 92, 66, { f: DISPLAY, max: 236 });
    txt(g, 'PUMPS', 22, 154, 66, { f: DISPLAY, max: 236 });
    txt(g, 'dry by morning', 25, 214, 26);
  });
  add('ad.radio', 512, 256, (g, w, h) => {
    fill(g, '#1c0f24', 0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const a = Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31)) * 90 + 6;
      g.fillStyle = i % 7 === 3 ? '#ff5f4a' : '#e6a3ff';
      g.fillRect(24 + i * 11.7, 190 - a / 2, 7, a);
    }
    g.fillStyle = '#f6dcff';
    txt(g, 'BRINE RADIO', 24, 76, 52, { f: DISPLAY, max: 460 });
    txt(g, '88.4', 24, 112, 30, { f: FINE, track: 0.1 });
    txt(g, 'loud water', 380, 112, 22);
  });
  // tall (1 : 2)
  add('ad.hull', 256, 512, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#b9c7c9', '#5f7f8a', '#1f3440'), 0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 1;
      g.beginPath();
      const x = (i * 53) % w,
        y = (i * 97) % h;
      g.moveTo(x, y);
      g.lineTo(x - 8, y + 34);
      g.stroke();
    }
    coat(g, 128, 470, 370, '#e0a21f', '#7a4c08');
    g.fillStyle = ink;
    txt(g, 'HULL', 128, 78, 70, { f: DISPLAY, align: 'center' });
    g.fillStyle = ivory;
    txt(g, 'worn by weather', 128, 500, 20, { align: 'center' });
  });
  add('ad.noctuary', 256, 512, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#0c1030', '#2c1f58', '#7a3a78'), 0, 0, w, h);
    disc(g, '#f6e3c0', 150, 170, 74);
    disc(g, '#1b1746', 124, 156, 68);
    g.fillStyle = '#f6e3c0';
    g.beginPath();
    roundBox(g, 36, 330, 184, 24, 10);
    g.fill();
    g.beginPath();
    roundBox(g, 36, 300, 60, 40, 14);
    g.fill();
    path(g, '#d76a9a', [
      [92, 330],
      [120, 286, 160, 300],
      [210, 306, 220, 330],
    ]);
    txt(g, 'NOCTUARY', 128, 420, 34, { f: DISPLAY, align: 'center', max: 220 });
    txt(g, 'rent a night', 128, 452, 22, { align: 'center' });
  });
  add('ad.vane', 256, 512, (g, w, h) => {
    fill(g, '#e94f2e', 0, 0, w, h);
    g.fillStyle = '#ff7d55';
    for (let i = 0; i < 9; i++) {
      g.save();
      g.translate(0, 80 + i * 52);
      g.rotate(-0.22);
      g.fillRect(-40, 0, 400, 16);
      g.restore();
    }
    path(g, '#160d0c', [
      [26, 300],
      [60, 300, 78, 268],
      [104, 262, 130, 290],
      [170, 320, 224, 322],
      [240, 330, 238, 352],
      [26, 352],
    ]);
    g.fillStyle = '#f6e9d6';
    g.fillRect(24, 352, 216, 14);
    g.fillRect(90, 286, 34, 5);
    g.fillRect(98, 298, 34, 5);
    g.fillRect(108, 310, 34, 5);
    txt(g, 'VANE', 128, 112, 78, { f: DISPLAY, align: 'center' });
    txt(g, 'turn with it', 128, 470, 24, { align: 'center' });
  });
  add('ad.kelp', 256, 512, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#f6d9a0', '#f0a45c'), 0, 0, w, h);
    disc(g, '#7c1f1a', 128, 300, 104);
    disc(g, '#f3e6c8', 128, 292, 90);
    disc(g, '#3a1a10', 128, 292, 76);
    for (let i = 0; i < 9; i++)
      ringS(g, '#f1c878', 128 + Math.sin(i * 2) * 16, 292 + Math.cos(i * 1.7) * 14, 20 + i * 4.6, 4, i, i + 3.4);
    path(g, '#36562a', [
      [150, 240],
      [210, 224, 200, 280],
      [176, 300, 150, 270],
    ]);
    disc(g, '#f6efe0', 104, 316, 20);
    disc(g, '#f09a2a', 104, 316, 11);
    g.strokeStyle = '#5b1512';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(230, 130);
    g.lineTo(140, 270);
    g.moveTo(246, 146);
    g.lineTo(158, 280);
    g.stroke();
    g.fillStyle = '#5b1512';
    txt(g, 'KETTLE', 128, 76, 50, { f: DISPLAY, align: 'center' });
    txt(g, '& KNOT', 128, 122, 50, { f: DISPLAY, align: 'center' });
    txt(g, 'broth until four', 128, 468, 24, { align: 'center' });
  });
  add('ad.glass', 256, 512, (g, w, h) => {
    fill(g, lin(g, 0, 0, w, h, '#021a20', '#06404a'), 0, 0, w, h);
    const c = [
      ['#ff8a4a', 88, 150, 62],
      ['#46d6c0', 170, 250, 78],
      ['#d8b8ff', 84, 340, 54],
    ];
    for (const [k, x, y, r] of c) {
      disc(g, rad(g, x - r * 0.3, y - r * 0.3, r * 1.4, '#ffffff', [0.18, k], [0.8, k], '#02181e'), x, y, r);
      ringS(g, 'rgba(255,255,255,0.5)', x, y, r - 2, 2, 3.6, 5.0);
      g.strokeStyle = 'rgba(230,210,170,0.5)';
      g.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.ellipse(x, y, Math.abs(i) * r * 0.36 + 2, r, 0, 0, TAU);
        g.stroke();
      }
    }
    g.fillStyle = '#e9fff8';
    txt(g, 'FLOAT', 128, 60, 48, { f: DISPLAY, align: 'center' });
    txt(g, 'glassworks, pier nine', 128, 476, 19, { align: 'center' });
  });

  // ---- shop signs (letters cut out of nothing: the background is transparent; lit by their glow)
  const sign = (name, w, h, s, o = {}) =>
    add(name, w, h, (g) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = o.c || '#ffffff';
      if (o.box) {
        g.lineWidth = o.box;
        g.strokeStyle = o.c || '#fff';
        g.beginPath();
        roundBox(g, o.box, o.box, w - 2 * o.box, h - 2 * o.box, h * 0.2);
        g.stroke();
      }
      txt(g, s, w / 2, h * (o.y || 0.74), h * (o.k || 0.66), {
        f: o.f || DISPLAY,
        align: 'center',
        max: w * 0.92,
        track: o.track || 0.02,
      });
    });
  sign('sg.eelmarket', 512, 96, 'EEL MARKET');
  sign('sg.kiln', 512, 96, 'KILN HOUSE');
  sign('sg.drydock', 512, 96, 'DRY DOCK');
  sign('sg.hedda', 384, 96, "Hedda's", { f: TEXT, k: 0.8 });
  sign('sg.allnight', 384, 72, 'ALL NIGHT', { box: 5, k: 0.6, y: 0.7 });
  sign('sg.pawn', 320, 72, 'LENT & LOST', { k: 0.62 });
  sign('sg.nets', 320, 72, 'NETS MENDED', { k: 0.6 });
  sign('sg.tide', 512, 96, 'TIDE GATE 4', { k: 0.7 });
  sign('sg.parts', 256, 72, 'PARTS', { box: 4, k: 0.6, y: 0.7 });
  sign('sg.broth', 256, 72, 'BROTH', { k: 0.7 });
  sign('sg.oysters', 320, 72, 'OYSTERS', { k: 0.7 });
  sign('sg.optik', 256, 72, 'VISORS', { k: 0.66 });
  for (const [i, s] of ['harbour', 'saltglass', 'lantern', 'midnight', 'quayside', 'undertow'].entries())
    sign(`td.${i}`, 384, 72, s, { f: TIDE, k: 0.78, y: 0.76 });
  for (const [i, s] of ['kelpie', 'mooring', 'brackish', 'sluice'].entries())
    add(`tv.${i}`, 72, 384, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#fff';
      [...s].slice(0, 7).forEach((c, j, a) =>
        txt(g, c, w / 2, (j + 0.86) * (h / a.length), (h / a.length) * 0.92, {
          f: TIDE,
          align: 'center',
          max: w * 0.86,
        }),
      );
    });
  add('sg.arrow', 128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.strokeStyle = '#fff';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(22 + i * 30, 28);
      g.lineTo(52 + i * 30, 64);
      g.lineTo(22 + i * 30, 100);
      g.stroke();
    }
  });
  add('sg.eel', 256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#fff';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 60; i++) g.lineTo(18 + i * 3.7, 64 + Math.sin(i * 0.17) * 34);
    g.stroke();
    disc(g, '#fff', 20, 62, 11);
  });
  add('sg.bowl', 128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.strokeStyle = '#fff';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(64, 58, 44, 0.05, Math.PI - 0.05);
    g.closePath();
    g.stroke();
    for (const x of [44, 64, 84]) {
      g.beginPath();
      g.moveTo(x, 44);
      g.quadraticCurveTo(x - 10, 32, x, 22);
      g.quadraticCurveTo(x + 8, 14, x, 6);
      g.stroke();
    }
  });

  // ---- road signs (panel, lit from behind)
  const road = (name, a, b, dist, arrow) =>
    add(name, 512, 192, (g, w, h) => {
      fill(g, '#14233c', 0, 0, w, h);
      g.strokeStyle = ivory;
      g.lineWidth = 5;
      g.beginPath();
      roundBox(g, 9, 9, w - 18, h - 18, 18);
      g.stroke();
      g.fillStyle = ivory;
      txt(g, a, 34, 84, 54, { f: DISPLAY, max: 330 });
      txt(g, b, 36, 142, 32, { max: 330 });
      txt(g, dist, 36, 172, 19, { track: 0.06 });
      g.save();
      g.translate(436, 100);
      g.rotate(arrow);
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(0, 54);
      g.lineTo(0, -44);
      g.moveTo(-34, -10);
      g.lineTo(0, -48);
      g.lineTo(34, -10);
      g.stroke();
      g.restore();
    });
  road('rd.kiln', 'KILN QUARTER', 'Glaziers’ Row · Hospital'.replace('’', "'"), 'RINGWALL NORTH', 0);
  road('rd.eel', 'EEL STAIRS', 'Market · Dry Dock', 'EXIT 9', 0.8);
  road('rd.gate', 'TIDE GATE 4', 'closes at high water', 'RINGWALL WEST', 0);
  add('rd.speed', 128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    disc(g, ivory, 64, 64, 62);
    ringS(g, '#d8452b', 64, 64, 53, 14);
    g.fillStyle = ink;
    txt(g, '90', 64, 86, 58, { f: DISPLAY, align: 'center' });
  });

  // ---- posters (torn paper)
  const poster = (name, w, h, bg, fn) =>
    add(name, w, h, (g, _w, _h, r) => {
      fill(g, bg, 0, 0, w, h);
      fn(g, r);
      weather(g, w, h, r, 1, 0.8);
    });
  poster('po.gate', 256, 384, '#d8452b', (g) => {
    g.fillStyle = ivory;
    txt(g, 'THE GATE', 128, 84, 46, { f: DISPLAY, align: 'center' });
    txt(g, 'CLOSES', 128, 132, 46, { f: DISPLAY, align: 'center' });
    for (let i = 0; i < 5; i++) waves(g, ivory, 256, 190 + i * 24, 7, 3, 6, i);
    txt(g, 'be on the right side of it', 128, 350, 19, { align: 'center' });
  });
  poster('po.race', 256, 384, '#efe2c4', (g) => {
    eel(g, 16, 170, 240, 170, '#17324a', '#e2512f', 0.18);
    g.fillStyle = '#17324a';
    txt(g, 'EEL RACE', 128, 62, 48, { f: DISPLAY, align: 'center' });
    txt(g, 'Sunday, lower stairs', 128, 320, 21, { align: 'center' });
    txt(g, 'no refunds, no gloves', 128, 350, 18, { align: 'center' });
  });
  poster('po.band', 256, 384, '#1a1620', (g) => {
    for (let i = 0; i < 12; i++) ringS(g, `hsl(${18 + i * 6} 80% ${36 + i * 3}%)`, 128, 196, 14 + i * 9, 5);
    g.fillStyle = '#ffd9a8';
    txt(g, 'LAST DRY', 128, 56, 42, { f: DISPLAY, align: 'center' });
    txt(g, 'SUMMER', 128, 98, 42, { f: DISPLAY, align: 'center' });
    txt(g, 'three nights at the sluice', 128, 356, 18, { align: 'center' });
  });
  poster('po.lost', 192, 256, '#e9e2d0', (g) => {
    g.fillStyle = '#1a1a1a';
    txt(g, 'LOST', 96, 50, 44, { f: DISPLAY, align: 'center' });
    g.fillRect(36, 66, 120, 100);
    disc(g, '#e9e2d0', 96, 120, 30);
    path(g, '#e9e2d0', [
      [70, 106],
      [72, 82],
      [90, 96],
    ]);
    path(g, '#e9e2d0', [
      [122, 106],
      [120, 82],
      [102, 96],
    ]);
    g.fillStyle = '#e2512f';
    disc(g, '#e2512f', 86, 118, 5);
    disc(g, '#1a1a1a', 106, 118, 5);
    g.fillStyle = '#1a1a1a';
    txt(g, 'one-eyed, answers to', 96, 192, 16, { align: 'center' });
    txt(g, 'Bilge', 96, 216, 24, { align: 'center' });
  });
  poster('po.tide', 256, 384, '#24506a', (g) => {
    g.fillStyle = ivory;
    txt(g, 'KNOW', 26, 70, 52, { f: DISPLAY });
    txt(g, 'YOUR', 26, 118, 52, { f: DISPLAY });
    txt(g, 'TIDE', 26, 166, 52, { f: DISPLAY });
    g.strokeStyle = '#ffb469';
    g.lineWidth = 6;
    g.beginPath();
    for (let x = 0; x < 256; x += 4) g.lineTo(x, 262 + Math.sin(x * 0.05) * 44);
    g.stroke();
    for (let i = 0; i < 9; i++) {
      g.fillStyle = ivory;
      g.fillRect(14 + i * 28, 320, 2, 12);
    }
    txt(g, 'high water 18:04', 26, 362, 20);
  });
  poster('po.script', 192, 256, '#e6b04a', (g) => {
    g.fillStyle = '#2a1408';
    ['tidal', 'marrow', 'kelp', 'lantern'].forEach((s, i) =>
      txt(g, s, 96, 62 + i * 52, 46, { f: TIDE, align: 'center', max: 170 }),
    );
  });

  // ---- painted walls
  add('mural', 512, 640, (g, w, h, r) => {
    // a heron made of tide lines, over a rust sun: painted by the couriers
    g.clearRect(0, 0, w, h);
    disc(g, '#c4552d', 270, 210, 176);
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) g.fillRect(60, 236 + i * 17, 420, 3 + i * 1.1);
    g.restore();
    for (let i = 0; i < 13; i++)
      waves(
        g,
        i % 3 === 1 ? '#e9dcc0' : i % 3 ? '#1f4a5a' : '#12222e',
        w,
        470 + i * 13,
        10 - i * 0.4,
        2.2 + i * 0.12,
        7,
        i * 0.9,
      );
    heron(g, '#12161c', 250, 560, 480, '#e9dcc0');
    g.strokeStyle = '#e9dcc0';
    g.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(250 - 60 + i * 9, 372 - i * 6, 58 - i * 9, 3.4, 5.6);
      g.stroke();
    }
    g.fillStyle = '#c4552d';
    txt(g, 'waders', 354, 616, 40, { f: TIDE });
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = r.next();
      const q = 1 + r.next() * r.next() * 9;
      g.fillRect(r.next() * w, r.next() * h, q, q * (0.5 + r.next() * 2));
    }
    g.restore();
  });
  for (let k = 0; k < 4; k++)
    add(`tag.${k}`, 256, 128, (g, w, h, r) => {
      g.clearRect(0, 0, w, h);
      g.lineCap = g.lineJoin = 'round';
      const c = ['#e2512f', '#46d6c0', '#f0c04a', '#d8b8ff'][k];
      font(g, TIDE, 90);
      g.textAlign = 'center';
      g.save();
      g.translate(128, 98);
      g.rotate(-0.08 + k * 0.05);
      g.strokeStyle = '#0d0f14';
      g.lineWidth = 20;
      const s = ['brine', 'heron', 'kelpy', 'sluice'][k];
      g.strokeText(s, 0, 0);
      g.strokeStyle = c;
      g.lineWidth = 8;
      g.strokeText(s, 0, 0);
      g.restore();
      for (let i = 0; i < 6; i++) {
        g.fillStyle = c;
        g.fillRect(30 + r.next() * 200, 90, 3, 10 + r.next() * 28);
      }
    });

  // ---- plates, doors, labels
  for (const n of ['1406', '1407', '1408', '1409', '1405', '1410'])
    add(`no.${n}`, 128, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#fff';
      txt(g, n.slice(0, 2) + '·' + n.slice(2), w / 2, 48, 46, { f: DISPLAY, align: 'center', max: 124 });
    });
  add('no.big14', 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    txt(g, '14', w / 2, 214, 240, { f: DISPLAY, align: 'center', max: 240 });
  });
  add('no.pier9', 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    txt(g, '9', w / 2, 220, 250, { f: DISPLAY, align: 'center', max: 240 });
  });
  add('haz', 256, 64, (g, w, h) => {
    fill(g, '#e6a52c', 0, 0, w, h);
    g.fillStyle = '#17130f';
    for (let i = -1; i < 9; i++)
      path(g, '#17130f', [
        [i * 32, h],
        [i * 32 + 16, h],
        [i * 32 + 48, 0],
        [i * 32 + 32, 0],
      ]);
  });
  add('plate', 128, 64, (g, w, h) => {
    fill(g, ivory, 0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = ink;
    txt(g, 'TRN·09', 64, 46, 36, { f: DISPLAY, align: 'center', max: 108 });
  });
  add('plate2', 128, 64, (g, w, h) => {
    fill(g, ivory, 0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = ink;
    txt(g, 'SG 4471', 64, 46, 34, { f: DISPLAY, align: 'center', max: 108 });
  });
  add('box.wader', 256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    heron(g, '#ffffff', 52, 118, 108);
    txt(g, 'WADERS', 96, 66, 42, { f: DISPLAY, max: 150 });
    txt(g, 'keep dry', 98, 98, 26);
  });
  add('label.a', 128, 128, (g, w, h) => {
    fill(g, ivory, 0, 0, w, h);
    g.fillStyle = '#c23c22';
    g.fillRect(0, 0, w, 34);
    g.fillStyle = ivory;
    txt(g, 'FRAGILE', 64, 26, 24, { f: DISPLAY, align: 'center' });
    g.fillStyle = ink;
    for (let i = 0; i < 26; i++) g.fillRect(12 + i * 4, 96, ((i * 7) % 3) + 1, 22);
    txt(g, 'pier 9', 12, 60, 20);
    txt(g, '14·06', 12, 84, 20);
  });
  add('label.b', 128, 128, (g, w, h) => {
    fill(g, '#2a5a52', 0, 0, w, h);
    g.fillStyle = ivory;
    txt(g, 'eel', 64, 70, 60, { f: TIDE, align: 'center' });
    txt(g, 'smoked, sliced', 64, 104, 16, { align: 'center' });
  });
  add('label.c', 128, 128, (g, w, h) => {
    fill(g, '#e6a52c', 0, 0, w, h);
    g.fillStyle = ink;
    txt(g, 'tea', 64, 78, 64, { f: TIDE, align: 'center' });
    g.fillRect(10, 100, 108, 6);
  });

  // ---- vending machine front, control panels, cabin screens
  add('vend', 256, 512, (g, w, h, r) => {
    fill(g, lin(g, 0, 0, 0, h, '#ff8f5a', '#ffd9a0'), 0, 0, w, h);
    g.fillStyle = '#5c1410';
    g.fillRect(0, 0, w, 86);
    g.fillStyle = '#ffe6c0';
    txt(g, 'HOT TINS', 128, 58, 46, { f: DISPLAY, align: 'center', max: 230 });
    const cs = ['#c23c22', '#24506a', '#efe2c4', '#2a5a52', '#e6a52c', '#6a3a78'];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 6; x++) {
        const c = r.pick(cs),
          px = 16 + x * 39,
          py = 104 + y * 66;
        g.fillStyle = lin(g, px, 0, px + 30, 0, '#2a0f0a', c, c, '#2a0f0a');
        g.beginPath();
        roundBox(g, px, py, 30, 48, 5);
        g.fill();
        g.fillStyle = 'rgba(255,240,220,0.85)';
        g.fillRect(px, py + 17, 30, 12);
      }
      g.fillStyle = '#7a2a18';
      g.fillRect(8, 154 + y * 66, w - 16, 6);
      g.fillStyle = '#fff3d8';
      for (let x = 0; x < 6; x++) g.fillRect(24 + x * 39, 155 + y * 66, 14, 4);
    }
    g.fillStyle = '#5c1410';
    g.fillRect(0, 440, w, 72);
    g.fillStyle = '#1a0806';
    g.beginPath();
    roundBox(g, 40, 456, 176, 44, 8);
    g.fill();
  });
  add('scr.chart', 256, 160, (g, w, h) => {
    fill(g, '#04141a', 0, 0, w, h);
    g.strokeStyle = 'rgba(120,240,220,0.22)';
    g.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32, h);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * 20);
      g.lineTo(w, i * 20);
      g.stroke();
    }
    g.strokeStyle = '#7df0dc';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x < w; x += 3) g.lineTo(x, 84 + Math.sin(x * 0.035) * 38 + Math.sin(x * 0.11) * 6);
    g.stroke();
    g.strokeStyle = '#ff8a5a';
    g.beginPath();
    g.moveTo(150, 0);
    g.lineTo(150, h);
    g.stroke();
    g.fillStyle = '#d8fff4';
    txt(g, 'TIDE 3.1 m', 10, 24, 18);
    txt(g, 'rising', 10, 44, 15);
  });
  add('scr.list', 256, 160, (g, w, h, r) => {
    fill(g, '#120a06', 0, 0, w, h);
    g.fillStyle = '#ffb469';
    txt(g, 'MANIFEST', 12, 26, 20, { f: DISPLAY });
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i === 2 ? '#ffe2b8' : '#a86a34';
      g.fillRect(12, 42 + i * 16, 60 + r.next() * 130, 7);
      g.fillRect(220, 42 + i * 16, 24, 7);
    }
  });
  add('scr.cam', 256, 160, (g, w, h, r) => {
    fill(g, lin(g, 0, 0, 0, h, '#1a2a3a', '#0a1018'), 0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(160,200,220,${0.1 + r.next() * 0.3})`;
      const x = r.next() * w;
      g.fillRect(x, 60 + r.next() * 40, 4 + r.next() * 20, 100);
    }
    g.fillStyle = '#ff6b45';
    disc(g, '#ff6b45', 238, 16, 5);
    g.fillStyle = '#d8e8f0';
    txt(g, 'GATE 4', 10, 24, 17);
  });
  add('scr.ring', 256, 256, (g, w, h) => {
    fill(g, '#030b0e', 0, 0, w, h);
    for (let i = 1; i < 5; i++) ringS(g, `rgba(120,240,220,${0.2 + i * 0.05})`, 128, 128, i * 26, 2);
    ringS(g, '#ff9a5a', 128, 128, 104, 8, -1.9, 0.8);
    g.strokeStyle = '#7df0dc';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(196, 70);
    g.stroke();
    disc(g, '#ffe2b8', 160, 150, 5);
    disc(g, '#ffe2b8', 92, 100, 4);
  });
  // targets of the range
  add('tgt', 256, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    disc(g, '#d8452b', 128, 128, 126);
    disc(g, ivory, 128, 128, 98);
    disc(g, '#d8452b', 128, 128, 70);
    disc(g, ivory, 128, 128, 42);
    disc(g, ink, 128, 128, 16);
    speck(g, w, h, r, 200, '#2a1a10', 0.5, 4);
  });
  // framed pictures and book backs for the cabin
  add('pic.a', 192, 256, (g, w, h) => {
    fill(g, '#e9dcc0', 0, 0, w, h);
    fill(g, '#24506a', 14, 14, w - 28, h - 28);
    disc(g, '#e2512f', 96, 100, 46);
    for (let i = 0; i < 6; i++) waves(g, '#e9dcc0', w, 150 + i * 14, 4, 2, 3, i);
    fill(g, '#e9dcc0', 0, 0, 14, h);
    fill(g, '#e9dcc0', w - 14, 0, 14, h);
    fill(g, '#e9dcc0', 0, h - 14, w, 14);
  });
  add('pic.b', 256, 192, (g, w, h) => {
    fill(g, lin(g, 0, 0, 0, h, '#e8b98a', '#a85a4a', '#2a2438'), 0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x = i * 30,
        q = 40 + ((i * 37) % 60);
      fill(g, '#16131f', x, h - q, 24, q);
      disc(g, '#16131f', x + 12, h - q, 12);
    }
  });
  add('books', 512, 96, (g, w, h, r) => {
    fill(g, '#0d0a08', 0, 0, w, h);
    let x = 2;
    while (x < w - 10) {
      const b = 9 + r.next() * 20,
        t = h * (0.7 + r.next() * 0.28),
        c = r.pick(['#7a2a1c', '#24506a', '#c9a35a', '#2a4a3c', '#d8cdb4', '#4a3050', '#8a5a2a', '#1f2430']);
      fill(g, lin(g, x, 0, x + b, 0, '#000000', c, c, '#1a1208'), x, h - t, b, t);
      g.fillStyle = 'rgba(243,231,208,0.7)';
      g.fillRect(x + b * 0.3, h - t * 0.8, b * 0.4, t * 0.3);
      x += b + 0.6;
    }
  });
  add('map', 512, 256, (g, w, h, r) => {
    fill(g, '#d9ccac', 0, 0, w, h);
    g.strokeStyle = '#2a5a6a';
    for (let i = 0; i < 7; i++) {
      g.lineWidth = 1.4;
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, 180 + i * 12 + Math.sin(x * 0.014 + i * 0.3) * (30 - i * 3));
      g.stroke();
    }
    g.strokeStyle = '#8a4a2a';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(260, 110, 170, 70, -0.1, 0, TAU);
    g.stroke();
    g.fillStyle = '#5a4a34';
    for (let i = 0; i < 70; i++)
      g.fillRect(100 + r.next() * 320, 50 + r.next() * 110, 4 + r.next() * 14, 4 + r.next() * 10);
    g.fillStyle = '#c23c22';
    disc(g, '#c23c22', 372, 150, 7);
    txt(g, 'SALTGLASS AND THE RINGWALL', 14, 28, 20, { f: DISPLAY });
  });
  add('num', 1024, 72, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) txt(g, '0123456789ABCDEF'[i], 32 + i * 64, 62, 72, { f: DISPLAY, align: 'center' });
  });
}

/** The lists that the big screens play, by shape. */
export const PLAYLISTS = {
  wide: ['ad.eel', 'ad.pellucid', 'ad.mutual', 'ad.orrery', 'ad.saltless', 'ad.heron', 'ad.morrow', 'ad.radio'],
  tall: ['ad.hull', 'ad.noctuary', 'ad.vane', 'ad.kelp', 'ad.glass'],
};
