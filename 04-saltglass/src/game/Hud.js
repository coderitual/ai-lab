// The HUD: a harbour pilot's instruments. A bearing tape with the clock and the tide across the top; the docket of the
// job on the left; a round scope with the speed running about its rim; the tool's three vials. Ivory for what is, coral
// for what wants something, sea green for places.

import { clamp, mod, TAU, lerp } from '../engine/math.js';
import { CSS } from './style.js';

const IV = '#f3e7d0',
  CO = '#ff6b45',
  SE = '#7df0dc',
  AM = '#ffb469';
const h = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

export class Hud {
  constructor(root) {
    if (!document.getElementById('sg-style')) {
      const s = h('style');
      s.id = 'sg-style';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.root = root;
    const e = (this.e = {});
    const add = (n, cls, html, to = this.layer) => {
      e[n] = h('div', cls, html);
      to.append(e[n]);
      return e[n];
    };
    this.layer = h('div', 'hud');
    root.append(this.layer);
    add(
      'tape',
      'tape',
      '<canvas width="960" height="72"></canvas><div class="clock"><b>17:31</b><i>tide 2.9 m ▲</i></div>',
    );
    add('docket', 'docket', '<h3></h3><ul></ul>');
    add('scope', 'scope', '<canvas width="420" height="420"></canvas><div class="speed"><b>0</b><i>km/h</i></div>');
    add('box', 'box', '<i></i><span></span>');
    add(
      'tool',
      'tool',
      '<div class="name"><b></b><i></i></div><div class="vials"><u><s></s></u><u><s></s></u><u><s></s></u></div><div class="count"><b></b><i></i></div>',
    );
    add('keys', 'keys');
    add('cross', 'cross', '<i></i><i></i><i></i><b></b>');
    add('prompt', 'prompt');
    add(
      'mark',
      'mark',
      '<svg viewBox="0 0 40 40"><path d="M20 3 L37 20 L20 37 L3 20 Z"/><circle cx="20" cy="20" r="5"/></svg><i></i>',
    );
    add('subs', 'subs');
    add('place', 'place');
    add('news', 'news');
    add('score', 'score', '<b>0</b><i></i><div class="bar"><u></u></div>');
    add('pops', 'pops');
    add('fade', 'fade', '', root);
    this.tape = e.tape.querySelector('canvas').getContext('2d');
    this.scope = e.scope.querySelector('canvas').getContext('2d');
    this.was = {};
    this.pops = [];
    this.newsT = 0;
    this.placeT = 0;
  }
  /** Writes into the page only what has changed. */
  set(k, v, fn) {
    if (this.was[k] === v) return;
    this.was[k] = v;
    fn(v);
  }
  show(n, on) {
    this.set(`show:${n}`, !!on, (v) => this.e[n].classList.toggle('off', !v));
  }
  fade(v) {
    this.set('fade', Math.round(v * 100) / 100, (x) => {
      this.e.fade.style.opacity = x;
      this.e.fade.style.display = x > 0 ? 'block' : 'none';
    });
  }
  place(name, sub) {
    this.e.place.innerHTML = `<b>${name}</b><i>${sub}</i>`;
    this.e.place.classList.add('in');
    this.placeT = 4.2;
  }
  news(text, tone = '') {
    this.e.news.innerHTML = text;
    this.e.news.className = `news in ${tone}`;
    this.newsT = 3.4;
  }
  sub(who, text) {
    this.set('sub', who + text, () => {
      this.e.subs.innerHTML = text ? `<b>${who}</b><span>${text}</span>` : '';
      this.e.subs.classList.toggle('in', !!text);
    });
  }
  pop(text, x, y, cls = '') {
    const d = h('div', `pop ${cls}`, text);
    d.style.left = `${x * 100}%`;
    d.style.top = `${y * 100}%`;
    this.e.pops.append(d);
    setTimeout(() => d.remove(), 900);
  }
  docket(title, items) {
    this.set('docket', title + JSON.stringify(items), () => {
      this.e.docket.querySelector('h3').textContent = title;
      this.e.docket.querySelector('ul').innerHTML = items
        .map(
          (i) =>
            `<li class="${i.done ? 'done' : i.opt ? 'opt' : 'now'}"><span>${i.text}</span>${i.note ? `<i>${i.note}</i>` : ''}</li>`,
        )
        .join('');
      this.e.docket.classList.remove('new');
      void this.e.docket.offsetWidth;
      this.e.docket.classList.add('new');
    });
  }
  keys(list, kind) {
    this.set('keys', kind + JSON.stringify(list), () => {
      this.e.keys.innerHTML =
        kind === 'touch'
          ? ''
          : list.map(([t, k, p]) => `<div><span>${t}</span><kbd>${kind === 'pad' ? p || k : k}</kbd></div>`).join('');
    });
  }
  prompt(list, kind) {
    this.set('prompt', kind + JSON.stringify(list), () => {
      this.e.prompt.innerHTML = list
        .map(
          (p) =>
            `<button data-b="${p.b}"><kbd>${kind === 'touch' ? '' : kind === 'pad' ? p.pad : p.key}</kbd><b>${p.verb}</b><span>${p.what || ''}</span></button>`,
        )
        .join('');
      this.e.prompt.classList.toggle('in', !!list.length);
    });
  }

  step(dt) {
    if (this.placeT > 0 && (this.placeT -= dt) <= 0) this.e.place.classList.remove('in');
    if (this.newsT > 0 && (this.newsT -= dt) <= 0) this.e.news.classList.remove('in');
  }

  /** The bearing tape. yaw: where one looks, from north; marks: [{bearing, col, far}] */
  drawTape(yaw, marks) {
    const g = this.tape,
      W = 960,
      H = 72,
      span = (Math.PI * 130) / 180;
    const key = Math.round(yaw * 400) + marks.map((m) => Math.round(m.b * 300)).join();
    if (this.was.tape === key) return;
    this.was.tape = key;
    g.clearRect(0, 0, W, H);
    g.font = '24px "Saltglass Text", sans-serif';
    g.textAlign = 'center';
    const X = (b) => W / 2 + ((mod(b - yaw + Math.PI, TAU) - Math.PI) / span) * W,
      fade = (x) => clamp(1 - Math.abs(x - W / 2) / (W * 0.49)) ** 0.7;
    for (let d = 0; d < 360; d += 5) {
      const x = X((d * Math.PI) / 180);
      if (x < 0 || x > W) continue;
      const big = d % 45 === 0,
        mid = d % 15 === 0;
      g.globalAlpha = fade(x) * (big ? 0.95 : mid ? 0.6 : 0.32);
      g.fillStyle = IV;
      g.fillRect(x - (big ? 1.5 : 1), 34, big ? 3 : 2, big ? 14 : mid ? 10 : 6);
      if (big) g.fillText(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][d / 45], x, 26);
    }
    // the tide's line under the ticks
    g.globalAlpha = 0.5;
    g.strokeStyle = SE;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = W * 0.06; x <= W * 0.94; x += 6) g.lineTo(x, 56 + Math.sin(x * 0.045 + yaw * 9) * 3.2 * fade(x));
    g.stroke();
    for (const m of marks) {
      const x = clamp(X(m.b), 26, W - 26);
      g.globalAlpha = 1;
      g.fillStyle = m.col;
      g.beginPath();
      g.moveTo(x, 34);
      g.lineTo(x + 9, 44);
      g.lineTo(x, 54);
      g.lineTo(x - 9, 44);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = CO;
    g.beginPath();
    g.moveTo(W / 2 - 7, 71);
    g.lineTo(W / 2 + 7, 71);
    g.lineTo(W / 2, 62);
    g.fill();
  }

  /**
   * The scope. o: {yaw, at: [x, z], scale (px a metre), roads: [[[x, z], …]], lines, dots: [{x, z, col, r}], goal: {x, z}, speed 0..1 or null}
   */
  drawScope(o) {
    const g = this.scope,
      S = 420,
      C = S / 2,
      R = 158;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(C, C, R, 0, TAU);
    g.clip();
    g.fillStyle = 'rgba(8,14,20,0.62)';
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(125,240,220,0.14)';
    g.lineWidth = 1.5;
    for (const r of [R * 0.33, R * 0.66]) {
      g.beginPath();
      g.arc(C, C, r, 0, TAU);
      g.stroke();
    }
    const c = Math.cos(-o.yaw),
      s = Math.sin(-o.yaw),
      k = o.scale,
      cy = C + (o.low || 0);
    const P = (x, z) => {
      const dx = (x - o.at[0]) * k,
        dz = (z - o.at[1]) * k;
      return [C + dx * c - dz * s, cy + dx * s + dz * c];
    };
    const path = (pts, w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      pts.forEach((p, i) => {
        const q = P(p[0], p[1]);
        i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      });
      g.stroke();
    };
    for (const r of o.roads || []) path(r.pts, r.w * k + 5, 'rgba(8,14,20,0.9)');
    for (const r of o.roads || []) path(r.pts, r.w * k, r.col);
    if (o.route) path(o.route, 5, AM);
    if (o.lines) {
      g.strokeStyle = 'rgba(243,231,208,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      for (const l of o.lines) {
        const a = P(l[0], l[1]),
          b = P(l[2], l[3]);
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
      }
      g.stroke();
    }
    for (const d of o.dots || []) {
      const q = P(d.x, d.z);
      g.fillStyle = d.col;
      g.beginPath();
      g.arc(q[0], q[1], d.r, 0, TAU);
      g.fill();
    }
    g.restore();
    if (o.goal) {
      const q = P(o.goal.x, o.goal.z);
      let dx = q[0] - C,
        dy = q[1] - C;
      const l = Math.hypot(dx, dy);
      if (l > R - 12) {
        dx *= (R - 12) / l;
        dy *= (R - 12) / l;
      }
      g.fillStyle = CO;
      g.strokeStyle = '#0a1016';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(C + dx, C + dy - 14);
      g.lineTo(C + dx + 12, C + dy);
      g.lineTo(C + dx, C + dy + 14);
      g.lineTo(C + dx - 12, C + dy);
      g.closePath();
      g.stroke();
      g.fill();
    }
    // oneself: a small keel
    g.fillStyle = IV;
    g.strokeStyle = '#0a1016';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(C, cy - 15);
    g.quadraticCurveTo(C + 10, cy, C + 7, cy + 11);
    g.lineTo(C, cy + 6);
    g.lineTo(C - 7, cy + 11);
    g.quadraticCurveTo(C - 10, cy, C, cy - 15);
    g.stroke();
    g.fill();
    // rim: bearings, and the speed running round it
    g.strokeStyle = 'rgba(243,231,208,0.75)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(C, C, R + 2, 0, TAU);
    g.stroke();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU - o.yaw - Math.PI / 2,
        big = i % 18 === 0,
        r0 = R + 4,
        r1 = R + (big ? 15 : i % 3 ? 7 : 10);
      g.strokeStyle = big ? IV : 'rgba(243,231,208,0.45)';
      g.lineWidth = big ? 4 : 2;
      g.beginPath();
      g.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
      g.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
      g.stroke();
    }
    if (o.speed !== null && o.speed !== undefined) {
      const a0 = Math.PI * 0.75,
        a1 = Math.PI * 2.25,
        r = R + 32;
      g.lineCap = 'butt';
      g.strokeStyle = 'rgba(243,231,208,0.16)';
      g.lineWidth = 15;
      g.beginPath();
      g.arc(C, C, r, a0, a1);
      g.stroke();
      const n = 44,
        m = Math.round(o.speed * n);
      for (let i = 0; i < m; i++) {
        const t = i / n;
        g.strokeStyle = t > 0.82 ? CO : t > 0.6 ? AM : IV;
        g.beginPath();
        g.arc(C, C, r, lerp(a0, a1, t) + 0.012, lerp(a0, a1, (i + 1) / n) - 0.018);
        g.stroke();
      }
    }
  }
}
