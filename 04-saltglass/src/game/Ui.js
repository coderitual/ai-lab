// The page over the picture: title, the four sheets (Kit, Traits, Chart, Options), what one may answer, touch
// controls, the telephone, the card at the end; and the reading of the game into the HUD once a frame.

import { Hud } from './Hud.js';
import { t, LANGS, setLanguage } from './text.js';
import { TOOL, TRAITS, BIKE, kmh } from './config.js';
import { clockOf } from './Story.js';
import { Z } from '../assets/World.js';
import { SPOT } from '../assets/quay.js';
import { PLAN } from '../assets/kilnhouse.js';
import { DOCK } from '../assets/dock.js';
import { TWIN } from '../assets/lanes.js';
import { clamp } from '../engine/math.js';

const el = (tag, cls, inner) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (inner !== undefined) e.innerHTML = inner;
  return e;
};
/** Markup written over several lines: the breaks and the indentation between its tags do not become text. */
const html = (parts, ...values) =>
  parts
    .reduce((out, p, i) => out + p + (values[i] ?? ''), '')
    .replace(/\n\s*/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
const IV = '#f3e7d0',
  CO = '#ff6b45',
  SE = '#7df0dc',
  AM = '#ffb469';
const SHEETS = ['kit', 'traits', 'chart', 'options'];

/** Small drawings for the drawers of the kit, on 68 x 50. */
const ICON = {
  tool: '<path d="M4 16h38l4-4h6v3h12v8H46v3H24l-2 5h-4l3 14H9L6 26H4z"/><path d="M50 10v18M55 10v18M60 10v18"/>',
  box: '<path d="M10 14h48v26H10zM10 22h48M22 14v26M46 14v26"/>',
  coat: '<path d="M26 6c3 5 13 5 16 0l14 8 6 22-9 3-4-12v17H19V27l-4 12-9-3 6-22zM34 11v33"/>',
  bike: '<circle cx="14" cy="34" r="9"/><circle cx="54" cy="34" r="9"/><path d="M14 34l10-15h18l12 15M30 19l-6-6h-8M42 19l4-9h7"/>',
  vials:
    '<path d="M14 8h8v30a4 4 0 0 1-8 0zM30 8h8v30a4 4 0 0 1-8 0zM46 8h8v30a4 4 0 0 1-8 0zM14 22h8M30 16h8M46 28h8"/>',
};

export class Ui {
  /** @param {{root: HTMLElement, game: any, show: any, input: any, save: any, store: Function, caps: any, onStart: Function}} o */
  constructor(o) {
    Object.assign(this, o);
    this.hud = new Hud(this.root);
    this.build();
    this.item = 'coat';
    this.trait = 'top';
    this.pressed = new Set();
    this.scopeT = 0;
    this.lines = {};
    this.words();
  }

  // ---------------------------------------------------------------- the elements

  build() {
    const R = this.root,
      e = (this.e = {});
    e.title = el('div', 'title gone');
    R.append(e.title);
    e.sheet = el('div', 'sheet panel');
    R.append(e.sheet);
    e.talk = el('div', 'talk panel');
    R.append(e.talk);
    e.end = el('div', 'endcard panel');
    R.append(e.end);
    e.call = el('div', 'call panel', '<canvas width="168" height="208"></canvas><div><b></b><i></i><u></u></div>');
    this.hud.layer.append(e.call);
    e.touch = el('div', 'touch');
    R.insertBefore(e.touch, e.title);
    const B = (id, right, bottom, d) =>
      html`<div data-b="${id}" style="
        right:calc(env(safe-area-inset-right) + ${right}px);
        bottom:calc(env(safe-area-inset-bottom) + ${bottom}px);
        --d:${d}px"></div>`;
    e.touch.innerHTML = `<div class="stick"><u></u></div>
      <div class="set ride">${B('gas', 26, 30, 92)}${B('brake', 132, 22, 70)}${B('camera', 34, 140, 50)}</div>
      <div class="set foot">${B('fire', 26, 34, 88)}${B('aim', 128, 22, 66)}${B('reload', 122, 100, 52)}${B('draw', 40, 134, 52)}${B('low', 206, 20, 48)}</div>
      <div data-b="menu" class="mb" style="right:calc(env(safe-area-inset-right) + 14px);top:calc(env(safe-area-inset-top) + 10px);--d:50px"></div>`;
    this.input.onPad = (x, y, dx, dy) => {
      const s = e.touch.querySelector('.stick'),
        u = s.firstChild;
      if (x === null) {
        s.classList.remove('live');
        s.style.left = s.style.top = '';
        u.style.transform = '';
        return;
      }
      s.classList.add('live');
      const r = R.getBoundingClientRect();
      s.style.left = `${x - r.left}px`;
      s.style.top = `${y - r.top}px`;
      u.style.transform = `translate(${dx}px,${dy}px)`;
    };
    const press = (ev) => {
      const b = ev.target.closest('[data-a]');
      if (b) {
        ev.preventDefault();
        this.act(b.dataset.a, b.dataset.v);
      }
    };
    for (const n of ['title', 'sheet', 'talk', 'end']) e[n].addEventListener('click', press);
    this.hud.e.prompt.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) this.pressed.add('use');
    });
    e.call.addEventListener('click', () => this.pressed.add('call'));
    // the kit's turntable can be turned by hand
    let drag = null;
    e.sheet.addEventListener('pointerdown', (ev) => {
      if (!ev.target.closest('button, .card, .drawer')) drag = ev.clientX;
    });
    addEventListener('pointermove', (ev) => {
      if (drag !== null) {
        this.show.kitTurn += (ev.clientX - drag) * 0.008;
        this.show.spin = (ev.clientX - drag) * 0.0016;
        drag = ev.clientX;
      }
    });
    addEventListener('pointerup', () => (drag = null));
    addEventListener('pointerdown', () => {
      this.chosen = null; // a hand on the glass or the mouse needs no mark
      this.showChosen();
    });
    addEventListener('resize', () => this.sheet()); // turned over: the sheets are laid out for one way up or the other
  }
  /** All that is written on it, in the language that is on. */
  words() {
    const e = this.e,
      B = (id, k) => {
        const b = e.touch.querySelector(`[data-b="${id}"]`);
        if (b) b.textContent = t(k);
      };
    B('gas', 'gas');
    B('brake', 'brake');
    B('camera', 'cam');
    B('fire', 'fire');
    B('aim', 'aim');
    B('reload', 'load');
    B('draw', 'draw');
    B('low', 'low');
    B('menu', 'menu');
    this.titleCard();
    this.hud.was = {};
    document.documentElement.lang = setLanguage.now;
  }
  titleCard() {
    const go = (v, k, cls = '') => `<button class="btn ${cls}" data-a="go" data-v="${v}">${t(k)}</button>`;
    this.e.title.innerHTML = html`
      <h1><em>${t('tag')}</em>${t('name')}<small>${t('blurb')}</small></h1>
      <div class="row">
        ${go('ride', this.save.done ? 'goAgain' : 'go', 'main')}
        ${go('market', 'p.market')}${go('home', 'p.cabin')}${go('dock', 'p.dock')}
        <button class="btn" data-a="open" data-v="options">${t('options')}</button>
        <div class="fine">${t('hintSound')}<br>${t('fine.keys')}</div>
      </div>`;
  }

  // ---------------------------------------------------------------- what is pressed

  act(a, v) {
    const g = this.game;
    this.onStart();
    this.click();
    if (a === 'go') {
      g.cut(() => {
        this.e.end.classList.remove('in');
        g.chapter(v);
      });
      if (!this.input.touch) this.input.lock();
    } else if (a === 'open') this.open(v);
    else if (a === 'close') this.close();
    else if (a === 'item') {
      this.item = v;
      this.show.kit = v;
      this.sheet();
    } else if (a === 'trait') {
      this.trait = v;
      this.sheet();
    } else if (a === 'learn') {
      g.learn(v);
      this.sheet();
    } else if (a === 'pick') this.pressed.add(`pick${v}`);
    else if (a === 'on') {
      this.e.end.classList.remove('in');
      g.story.over = false;
      if (!this.input.touch) this.input.lock();
    } else if (a === 'title') {
      this.close();
      this.e.end.classList.remove('in');
      g.cut(() => g.toTitle());
    } else if (a === 'set') this.set(...v.split('='));
  }
  click() {
    this.game.emit('tick');
  }
  set(k, v) {
    const s = this.save,
      n = parseFloat(v);
    s[k] = Number.isNaN(n) ? v : n;
    if (k === 'lang') {
      setLanguage(v);
      this.words();
    }
    this.store();
    this.onSet?.(k, s[k]);
    this.sheet();
  }
  open(n) {
    const g = this.game;
    if (this.e.end.classList.contains('in')) return;
    g.menu = n;
    this.show.kit = this.item;
    this.input.release();
    this.e.sheet.classList.add('in');
    this.sheet();
    g.emit('menu', { open: true });
  }
  close() {
    if (!this.game.menu) return;
    this.game.menu = null;
    this.e.sheet.classList.remove('in');
    this.game.emit('menu', { open: false });
    if (this.game.mode !== 'title' && !this.input.touch) this.input.lock();
  }
  /** Turns what was pressed into actions, once a frame. */
  actions() {
    const I = this.input,
      g = this.game,
      p = this.pressed,
      foot = g.mode === 'foot';
    const map = [
      ['use', 'KeyF', 'KeyE', 'Enter', 'G2', 'T:use'],
      ['camera', 'KeyC', 'G3', 'T:camera'],
      ['call', 'KeyT', 'G12', 'T:call'],
      ['fire', 'Mouse0', 'G7', 'T:fire'],
      ['reload', 'KeyR', 'G2', 'T:reload'],
      ['draw', 'KeyQ', 'G3', 'T:draw'],
      ['skip', 'Space', 'G0', 'T:tap'],
      ['menu', 'Tab', 'KeyI', 'G9', 'T:menu'],
      ['chart', 'KeyM', 'G8'],
      ['traits', 'KeyK'],
      ['esc', 'Escape'],
    ];
    if (this.front() && this.choose()) {
      p.clear();
      return new Set();
    }
    for (const [a, ...c] of map) if (I.p(...c)) p.add(a);
    ['1', '2', '3'].forEach((d, i) => {
      if (I.p(`Digit${d}`, `Numpad${d}`)) p.add(`pick${i}`);
    });
    if (g.story.choice && I.p('G0')) p.add('pick0');
    if (g.story.choice && I.p('G3')) p.add('pick1');
    if (!foot) p.delete('fire');
    if (g.mode === 'title' && !g.menu && I.p('Space', 'G9')) this.act('go', 'ride');
    if (g.menu) {
      if (
        p.has('menu') ||
        p.has('esc') ||
        I.p('G1') ||
        (p.has('chart') && g.menu === 'chart') ||
        (p.has('traits') && g.menu === 'traits')
      )
        this.close();
      else if (I.p('KeyQ', 'KeyA', 'G4')) this.open(SHEETS[(SHEETS.indexOf(g.menu) + 3) % 4]);
      else if (I.p('KeyE', 'KeyD', 'G5')) this.open(SHEETS[(SHEETS.indexOf(g.menu) + 1) % 4]);
    } else if (g.mode !== 'title') {
      if (p.has('menu')) this.open('kit');
      else if (p.has('chart')) this.open('chart');
      else if (p.has('traits')) this.open('traits');
      else if (p.has('esc') && !I.locked) this.open('options');
    }
    const out = new Set(p);
    p.clear();
    return out;
  }

  // ---------------------------------------------------------------- choosing without a pointer

  /** The panel that lies on top and waits for a choice, if one does. */
  front() {
    if (this.e.end.classList.contains('in')) return this.e.end;
    if (this.game.menu) return this.e.sheet;
    return this.game.mode === 'title' ? this.e.title : null;
  }
  /** Arrows and the D-pad go from one thing that can be pressed to the next; Enter and A press it. True: it did. */
  choose() {
    const I = this.input,
      dx = (I.p('ArrowRight', 'G15') ? 1 : 0) - (I.p('ArrowLeft', 'G14') ? 1 : 0),
      dy = (I.p('ArrowDown', 'G13') ? 1 : 0) - (I.p('ArrowUp', 'G12') ? 1 : 0),
      top = this.front(),
      all = [...top.querySelectorAll('[data-a]')].filter((e) => e.getClientRects().length),
      now = all.find((e) => e.classList.contains('sel'));
    if (I.p('Enter', 'G0')) {
      // with nothing chosen: the main thing, where there is one that cannot surprise
      const e = now || (top !== this.e.sheet && all.find((q) => q.classList.contains('main')));
      if (e) this.act(e.dataset.a, e.dataset.v);
      return !!e;
    }
    if (!(dx || dy) || !all.length) return false;
    const mid = (e) => {
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    };
    let best = null,
      least = 1e9;
    if (now) {
      const [x, y] = mid(now);
      for (const e of all) {
        const [u, v] = mid(e),
          along = (u - x) * dx + (v - y) * dy,
          aside = Math.abs((u - x) * dy) + Math.abs((v - y) * dx);
        if (along > 4 && along + aside * 2.5 < least) {
          best = e;
          least = along + aside * 2.5;
        }
      }
    } else best = all.find((e) => e.classList.contains('main') || e.classList.contains('on')) || all[0];
    if (best) {
      this.chosen = [best.dataset.a, best.dataset.v];
      this.showChosen();
      this.click();
    }
    return true;
  }
  /** Marks what is chosen, also after its panel has been written anew. */
  showChosen() {
    for (const e of this.root.querySelectorAll('.sel')) e.classList.remove('sel');
    const p = this.chosen && this.front();
    if (!p) return;
    const [a, v] = this.chosen;
    for (const e of p.querySelectorAll('[data-a]'))
      if (e.dataset.a === a && e.dataset.v === v) {
        e.classList.add('sel');
        e.scrollIntoView?.({ block: 'nearest' });
        return;
      }
  }

  // ---------------------------------------------------------------- the sheets

  upright() {
    return this.root.clientHeight > this.root.clientWidth;
  }
  sheet() {
    const g = this.game,
      n = g.menu,
      S = this.e.sheet;
    if (!n) return;
    S.classList.toggle('dim', n !== 'kit');
    const k = this.kind() === 'touch' ? '' : ' <kbd>Esc</kbd>';
    const tabs = g.mode === 'title' ? ['options'] : SHEETS;
    const beside = n === 'traits' ? t('tr.points', g.story.points) : n === 'kit' ? `${g.story.marks} ♦` : '';
    const tab = (s) => `<button data-a="open" data-v="${s}" class="${s === n ? 'on' : ''}">${t(s)}</button>`;
    S.innerHTML = html`
      <div class="tabs">
        ${tabs.map(tab).join('')}<span>${beside}</span>
        <button class="x" data-a="close">${t('back')}${k}</button>
      </div>
      ${this[`page_${n}`]()}
      <div class="foot"></div>`;
    this.showChosen();
    if (n === 'chart') this.drawChart(S.querySelector('canvas'));
    this.kitRoom();
  }
  /** Tells the show where the kit's sheet leaves room for the thing itself (it moves when the list is pushed up). */
  kitRoom() {
    const r = this.game.menu === 'kit' && this.e.sheet.querySelector('.mid')?.getBoundingClientRect();
    if (r) this.show.kitRoom = [r.top / innerHeight, r.bottom / innerHeight];
  }
  page_kit() {
    const g = this.game,
      s = g.story,
      tr = s.traits,
      T = g.tool;
    const items = [T.have && 'tool', s.carrying && 'box', 'coat', 'bike', T.have && 'vials'].filter(Boolean);
    if (!items.includes(this.item)) {
      this.item = items[0];
      this.show.kit = this.item;
    }
    const count = { tool: `${T.charges}/${g.charges}`, box: `${s.box}%`, coat: '', bike: '', vials: `${T.spare}` };
    const row = (i) =>
      html`<button class="drawer ${i === this.item ? 'on' : ''}" data-a="item" data-v="${i}">
        <svg viewBox="0 0 68 50" fill="none" stroke="${i === this.item ? CO : IV}" stroke-width="2.6"
          stroke-linejoin="round" stroke-linecap="round">${ICON[i]}</svg>
        <span><b>${t(`i.${i}`)}</b><i>${t(`i.${i}.k`)}</i></span>
        <u>${count[i]}</u>
      </button>`;
    const bar = (k, v, txt) =>
      `<div class="stat"><span>${t(k)}</span><div><u style="width:${clamp(v) * 100}%"></u></div><span>${txt}</span></div>`;
    const stat = {
      tool: () =>
        bar('s.reach', TOOL.range / 120, `${TOOL.range} m`) +
        bar('s.steady', 1 - TOOL.spread[1] * 180 * (tr.has('steady') ? 0.6 : 1), tr.has('steady') ? 'A' : 'B') +
        bar(
          's.speed',
          0.5 + (tr.has('load') ? 0.25 : 0),
          `${(TOOL.reload * (tr.has('load') ? 0.68 : 1)).toFixed(1)} s`,
        ) +
        bar('s.charge', g.charges / 18, `${g.charges}`),
      box: () => bar('s.dry', 1, '100') + bar('s.corners', s.box / 100, `${s.box}`),
      coat: () => bar('s.warm', 0.62, '62') + bar('s.dry', 0.84, '84') + bar('s.seen', 0.95, '95'),
      bike: () =>
        bar('s.push', BIKE.power / 14, `${BIKE.power}`) +
        bar('s.top', tr.has('top') ? 0.92 : 0.86, `${Math.round(kmh(BIKE.top * (tr.has('top') ? 1.06 : 1)))}`) +
        bar(
          's.grip',
          (BIKE.grip * (tr.has('grip') ? 1.1 : 1)) / 13,
          `${(BIKE.grip * (tr.has('grip') ? 1.1 : 1)).toFixed(1)}`,
        ),
      vials: () => bar('s.left', T.spare / TOOL.spare, `${T.spare}`),
    }[this.item]();
    return html`<div class="kit">
      <div><h4>${t('carried')}</h4>${items.map(row).join('')}</div>
      <div class="mid"></div>
      <div class="card">
        <h2>${t(`i.${this.item}`)}</h2>
        <p>${t(`i.${this.item}.d`)}</p>
        <h4>${t('numbers')}</h4>${stat}
      </div>
    </div>`;
  }
  page_traits() {
    // a sounding chart: three lines let down into the dark, floats on them
    const g = this.game,
      s = g.story,
      up = this.upright(),
      W = up ? 480 : 900,
      H = up ? 590 : 470,
      keys = Object.keys(TRAITS),
      dx = up ? 160 : 262,
      dy = up ? 156 : 122;
    // beside its float; upright, under it, on two lines where it is long
    const label = (n, x, y, a) => {
      if (!up) return `<text x="${x + 54}" y="${y + 6}" font-size="19" opacity="${a}">${n}</text>`;
      const w = n.split(' '),
        cut = w.length > 1 && n.length > 13 ? Math.ceil(w.length / 2) : w.length;
      return [w.slice(0, cut), w.slice(cut)]
        .filter((l) => l.length)
        .map(
          (l, i) =>
            `<text x="${x}" y="${y + 56 + i * 21}" font-size="20" text-anchor="middle" opacity="${a}">${l.join(' ')}</text>`,
        )
        .join('');
    };
    const wave = (x, y, i) => y + Math.sin(x * 0.012 + i * 1.3) * (15 + i * 2) + Math.cos(x * 0.031 + i) * 5;
    let o = '';
    for (let i = 0; i < 7; i++) {
      const y = 66 + i * (up ? 80 : 62);
      let p = '';
      for (let x = 0; x <= W; x += 30) p += `${x ? 'L' : 'M'}${x} ${wave(x, y, i).toFixed(1)}`;
      o += html`<path d="${p}" fill="none" stroke="${SE}"
          stroke-opacity="${0.42 - i * 0.045}" stroke-width="${i ? 1.4 : 3}"/>
        <text x="2" y="${y - 7}" font-size="13" opacity=".5">${i * 4} m</text>`;
    }
    keys.forEach((k, c) => {
      const x = (up ? 80 : 120) + c * dx;
      o += html`<text class="h" x="${x}" y="34" font-size="27" text-anchor="middle">${t(`tr.${k}`)}</text>
        <path d="M${x} 46 V${H - 26}" stroke="${IV}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="7 6"/>
        <path d="M${x - 8} ${H - 28} h16 l-5 20 h-6z" fill="${IV}" opacity=".8"/>`;
      TRAITS[k].forEach((id, i) => {
        const y = 122 + i * dy + (c % 2) * 16,
          has = s.traits.has(id),
          can = !has && (i === 0 || s.traits.has(TRAITS[k][i - 1])),
          sel = id === this.trait;
        const ring = `<circle cx="${x}" cy="${y}" r="42" fill="none" stroke="${CO}" stroke-width="3"/>`;
        const seams = `M${x - 31} ${y}h62M${x} ${y - 31}v62M${x - 22} ${y - 22}Q${x} ${y} ${x + 22} ${y - 22}M${x - 22} ${y + 22}Q${x} ${y} ${x + 22} ${y + 22}`;
        o += html`<g class="flt" data-a="trait" data-v="${id}">
            <circle cx="${x}" cy="${y}" r="56" fill="transparent"/>${sel ? ring : ''}
            <circle cx="${x}" cy="${y}" r="31" fill="${has ? AM : '#0a141b'}"
              stroke="${can || has ? IV : 'rgba(243,231,208,.4)'}" stroke-width="3"/>
            <path d="${seams}" fill="none" stroke="${has ? '#5a3410' : IV}"
              stroke-opacity="${has ? 0.8 : can ? 0.55 : 0.25}" stroke-width="1.6"/>
            ${label(t(`tr.${id}`), x, y, can || has ? 1 : 0.55)}
          </g>`;
      });
    });
    const id = this.trait,
      line = keys.find((k) => TRAITS[k].includes(id)),
      i = TRAITS[line].indexOf(id),
      has = s.traits.has(id),
      can = !has && (i === 0 || s.traits.has(TRAITS[line][i - 1]));
    const take = has
      ? `<b style="color:${AM}">${t('tr.have')}</b>`
      : !can
        ? `<i>${t('tr.need')}</i>`
        : s.points
          ? `<button class="btn main" data-a="learn" data-v="${id}">${t('tr.take')}</button>`
          : `<i>${t('tr.none')}</i>`;
    return html`<div class="traits">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${o}</svg>
      <div class="card">
        <h4>${t(`tr.${line}`)}</h4>
        <h2>${t(`tr.${id}`)}</h2>
        <p>${t(`tr.${id}.d`)}</p>
        ${take}
      </div>
    </div>`;
  }
  page_chart() {
    const d = this.game.story.docket(),
      b = this.save,
      small = this.root.clientHeight < 500; // a phone on its side: a smaller sheet, so that the names stay readable
    const [w, h] = this.upright() ? [760, 860] : small ? [860, 600] : [1200, 860];
    const note = (i) => (i.note ? ` <span style="color:${AM}">${i.note}</span>` : '');
    const jobs = d.items.map((i) => `<li class="${i.done ? 'done' : ''}">${i.text}${note(i)}</li>`).join('');
    const lap = b.lap ? `${t('p.wall')}: ${clockOf(b.lap)}<br>` : '';
    const glass = b.glass ? `${t('end.glass')}: ${b.glass}` : '';
    return html`<div class="chart">
      <canvas width="${w}" height="${h}"></canvas>
      <div><h4>${d.title}</h4><ol>${jobs}</ol><p style="opacity:.8">${lap}${glass}</p></div>
    </div>`;
  }
  page_options() {
    const s = this.save,
      title = this.game.mode === 'title';
    const row = (name, key, choices) => {
      const button = ([v, n]) =>
        `<button class="${String(s[key]) === v ? 'on' : ''}" data-a="set" data-v="${key}=${v}">${n}</button>`;
      return `<label><span>${name}</span><div class="seg">${choices.map(button).join('')}</div></label>`;
    };
    const steps = [
      ['0', t('op.off')],
      ['0.4', '1'],
      ['0.7', '2'],
      ['1', '3'],
    ];
    const pictures = [
      ['', 'Auto'],
      ['low', t('op.low')],
      ['medium', t('op.medium')],
      ['high', t('op.high')],
    ];
    const speeds = [
      ['0.6', t('op.slow')],
      ['1', t('op.normal')],
      ['1.6', t('op.fast')],
    ];
    const ways = [
      ['0', t('op.normal')],
      ['1', t('op.flipped')],
    ];
    return html`<div class="opts">
      ${row(t('op.lang'), 'lang', Object.entries(LANGS))}
      ${row(`${t('op.pic')} <small style="opacity:.6">${t('op.reload')}</small>`, 'pic', pictures)}
      ${row(t('op.sound'), 'sound', steps)}${row(t('op.music'), 'music', steps)}
      ${row(t('op.look'), 'look', speeds)}${row(t('op.invert'), 'invert', ways)}
      <div class="row" style="margin-top:1em">
        <button class="btn main" data-a="close">${t(title ? 'back' : 'op.resume')}</button>
        ${title ? '' : `<button class="btn" data-a="title">${t('op.title')}</button>`}
      </div>
    </div>`;
  }
  /** The whole wall on paper. */
  drawChart(cv) {
    const g = cv.getContext('2d'),
      R = this.game.ring,
      M = R.marks,
      W = cv.width,
      H = cv.height,
      up = W < H,
      small = H < 700;
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < R.n; i += 9) {
      x0 = Math.min(x0, R.x[i]);
      x1 = Math.max(x1, R.x[i]);
      z0 = Math.min(z0, R.z[i]);
      z1 = Math.max(z1, R.z[i]);
    }
    const k = Math.min((W - (up ? 130 : 240)) / (x1 - x0), (H - 150) / (z1 - z0)),
      P = (x, z) => [(x - (x0 + x1) / 2) * k + W / 2 - (up ? 0 : 20), (z - (z0 + z1) / 2) * k + H / 2];
    g.fillStyle = 'rgba(5,14,20,.55)';
    g.fillRect(0, 0, W, H);
    for (let q = 9; q > 0; q--) {
      g.strokeStyle = `rgba(125,240,220,${0.05 + (9 - q) * 0.018})`;
      g.lineWidth = 2;
      g.beginPath();
      for (let j = 0; j < R.n; j += 14) {
        const i = j,
          h = R.h[j],
          d = -34 - q * 17 - Math.sin(i * 0.013 + q) * 9,
          p = P(R.x[j] + Math.cos(h) * d, R.z[j] + Math.sin(h) * d);
        i ? g.lineTo(...p) : g.moveTo(...p);
      }
      g.closePath();
      g.stroke();
    }
    const path = (a, b, lat, w, c) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      for (let s = a; s <= b; s += 6) {
        const e = R.at(s, {}),
          p = P(e.x + e.rx * lat, e.z + e.rz * lat);
        s === a ? g.moveTo(...p) : g.lineTo(...p);
      }
      g.stroke();
    };
    path(-60, M.split, -TWIN, 6, 'rgba(243,231,208,.4)');
    path(0, R.length, 0, 14, '#0a1218');
    path(0, R.length, 0, 9, IV);
    const b = this.game.bike,
      foot = this.game.mode === 'foot',
      job = this.game.story.job;
    if (job === 1) path(b.s, M.stairs, 0, 9, CO);
    g.font = `${up ? 31 : 27}px "Saltglass Text", sans-serif`;
    g.textBaseline = 'middle';
    // a name stands dx, dy off its place, on a thin line of its own where places crowd
    const mark = (s, lat, n, dx, dy = 0, hot = false) => {
      const e = R.at(s, {}),
        p = P(e.x + e.rx * lat, e.z + e.rz * lat),
        c = hot ? CO : SE,
        to = Math.sign(dx);
      if (dy) {
        g.strokeStyle = c;
        g.globalAlpha = 0.6;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(...p);
        g.lineTo(p[0] + dx * 0.55, p[1] + dy);
        g.lineTo(p[0] + dx - 8 * to, p[1] + dy);
        g.stroke();
        g.globalAlpha = 1;
      }
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(p[0], p[1] - 13);
      g.lineTo(p[0] + 11, p[1]);
      g.lineTo(p[0], p[1] + 13);
      g.lineTo(p[0] - 11, p[1]);
      g.fill();
      g.textAlign = to > 0 ? 'left' : 'right';
      g.fillStyle = IV;
      g.fillText(n, p[0] + dx, p[1] + dy);
    };
    mark(M.gateA + 40, 0, t('c.bar'), up || small ? -30 : 26);
    mark(M.city + 40, 0, t('p.kiln'), 26, 48);
    mark(M.split, 0, t('c.gate'), small ? 40 : -26, small ? -30 : up ? 96 : 40);
    mark(M.stairs + 74, 46, t('p.gallery'), -70, -78, job === 3);
    mark(M.stairs, 20, t('p.market'), -96, -30, job === 1 || job === 2);
    mark(M.stairs - 66, -30, t('p.dock'), 40, 62, job === 4);
    const at = foot ? this.game.walker.p : b.p,
      yaw = foot ? this.game.walker.yaw : b.h,
      p = P(at[0], at[2]);
    g.save();
    g.translate(...p);
    g.rotate(yaw);
    g.fillStyle = CO;
    g.strokeStyle = '#0a1016';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, -24);
    g.lineTo(14, 16);
    g.lineTo(0, 8);
    g.lineTo(-14, 16);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
    g.fillStyle = IV;
    g.textAlign = 'center';
    g.font = '34px "Saltglass Display", sans-serif';
    g.fillText('N', W - 60, 52);
    g.beginPath();
    g.moveTo(W - 60, 78);
    g.lineTo(W - 48, 118);
    g.lineTo(W - 60, 108);
    g.lineTo(W - 72, 118);
    g.fill();
  }

  // ---------------------------------------------------------------- the game's news

  hear(events) {
    const H = this.hud;
    for (const e of events) {
      if (e.kind === 'news') H.news(e.text, e.bad ? 'bad' : '');
      else if (e.kind === 'place') H.place(t(e.name), t(`${e.name}.s`));
      else if (e.kind === 'save') this.store();
      else if ((e.kind === 'smash' || e.kind === 'ring') && e.scored) {
        const p = this.onScreen(e.world);
        if (p) H.pop(`+${e.pts}`, clamp(p[0], 0.05, 0.95), clamp(p[1], 0.1, 0.9), e.centre ? 'big' : '');
        this.crossHit = 0.18;
      } else if (e.kind === 'count') H.pop(String(e.n), 0.5, 0.36, 'big');
      else if (e.kind === 'end') {
        this.save.done = 1;
        this.store();
        this.endCard();
      } else if (e.kind === 'cut') {
        this.lines = {};
        if (this.game.mode === 'title') this.titleCard();
      }
    }
  }
  endCard() {
    const s = this.game.story,
      row = (k, v) => `<div><i>${t(k)}</i><b>${v}</b></div>`;
    this.e.end.innerHTML = html`
      <h2>${t('end.t')}</h2>
      <p>${t('end.s')}</p>
      <div class="sum">
        ${row('end.ride', clockOf(s.rode))}${row('end.box', `${s.box}%`)}${row('end.glass', s.glass || 0)}
      </div>
      <div class="row">
        <button class="btn main" data-a="on">${t('end.on')}</button>
        <button class="btn" data-a="go" data-v="ride">${t('end.again')}</button>
      </div>`;
    this.e.end.classList.add('in');
    this.input.release();
  }
  onScreen(p) {
    const c = this.show.R.c,
      m = c?.vp;
    if (!m) return null;
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    if (w < 0.1) return null;
    return [
      ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5,
      0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5,
    ];
  }
  kind() {
    return this.input.touch && this.input.last !== 'pad' ? 'touch' : this.input.last === 'pad' ? 'pad' : 'keys';
  }

  // ---------------------------------------------------------------- once a frame: the game, read into the instruments

  frame(dt) {
    const g = this.game,
      H = this.hud,
      s = g.story,
      kind = this.kind(),
      foot = g.mode === 'foot',
      ride = g.mode === 'ride',
      on = (foot || ride) && !g.menu && !this.e.end.classList.contains('in'),
      T = g.tool;
    H.step(dt);
    H.fade(g.fade);
    H.set('titled', g.mode === 'title' && !g.menu, (v) => {
      this.e.title.classList.toggle('gone', !v);
      if (v) this.input.release();
    });
    H.set('touch', this.input.touch, (v) => this.root.classList.toggle('is-touch', v));
    H.set('layer', on, (v) => (H.layer.style.opacity = v ? 1 : 0));
    H.set('pads', on && kind === 'touch' ? (g.talk ? 'talk' : g.mode) : '', (v) => {
      this.e.touch.classList.toggle('in', !!v);
      this.e.touch.dataset.for = v;
    });
    H.set('armed', `${T.have}${T.out}`, () => (this.e.touch.dataset.tool = T.have ? (T.out ? 'out' : 'have') : 'no'));
    // answers
    const ch = s.choice && on ? s.choice.join() : '';
    H.set('choice', ch, () => {
      const key = (i) => (kind === 'touch' ? '' : kind === 'pad' ? ['A', 'Y'][i] : i + 1);
      const answer = (k, i) => `<button data-a="pick" data-v="${i}"><kbd>${key(i)}</kbd>${t(k)}</button>`;
      this.e.talk.innerHTML = ch ? s.choice.map(answer).join('') : '';
      this.e.talk.classList.toggle('in', !!ch);
      if (ch) this.input.release();
      else if (on && kind === 'keys' && this.hadChoice) this.input.lock();
      this.hadChoice = !!ch;
    });
    if (!on) {
      H.sub('', '');
      this.kitRoom();
      return;
    }

    if (g.talk && H.placeT > 0.05) H.placeT = 0.05;
    H.show('tape', !g.talk);
    H.show('docket', !g.talk);
    H.show('scope', !g.talk && !g.sitting);
    H.show('keys', !g.talk);
    H.show('tool', foot && T.out && !g.talk);
    H.show('box', ride && s.carrying);
    H.show('cross', foot && !g.talk && !g.sitting && T.aim < 0.6);
    const run = g.range.state === 'run';
    H.show('score', foot && g.zone === Z.DOCK && (run || g.range.state === 'ready'));
    H.sub(s.line ? t(s.line.who) : '', s.line ? s.line.text : '');
    const near = g.within()[0];
    H.prompt(
      near && !s.choice
        ? [{ b: 'use', key: 'F', pad: 'X', verb: t(near.verb), what: near.what ? t(near.what) : '' }]
        : [],
      kind,
    );

    // clock and tide
    const c = g.clock % 24,
      mm = Math.floor(c * 60) % 60;
    H.set(
      'clock',
      `${Math.floor(c)}:${String(mm).padStart(2, '0')}`,
      (v) => (H.e.tape.querySelector('b').textContent = v),
    );
    const tide = 3.1 + 1.7 * Math.sin(((g.clock - 17.2) / 6.2) * Math.PI);
    H.set(
      'tide',
      tide.toFixed(1),
      (v) => (H.e.tape.querySelector('i').textContent = `${t('tide', v)} ${g.clock < 20.3 ? '▲' : '▼'}`),
    );
    const d = s.docket();
    H.docket(d.title, d.items);

    // where the next thing is
    const cam = this.show.cam,
      f = cam.frame,
      yaw = Math.atan2(-f[8], f[10]),
      here = foot ? g.walker.p : g.bike.p,
      goal = this.goal(),
      marks = [];
    if (goal) marks.push({ b: Math.atan2(goal[0] - here[0], -(goal[2] - here[2])), col: CO });
    if (foot && g.zone === Z.QUAY && s.job >= 2 && !s.done.has('heron') && s.traits.has('ear')) {
      const q = g.frames.quay.to(-41, 0, 7);
      marks.push({ b: Math.atan2(q[0] - here[0], -(q[2] - here[2])), col: SE });
    }
    H.drawTape(yaw, marks);
    const sp =
        goal && !near && !g.talk && !g.sitting
          ? this.onScreen([goal[0], goal[1] + (foot ? 1.9 : 3.2), goal[2]])
          : null,
      inView = sp && sp[0] > 0.03 && sp[0] < 0.97 && sp[1] > 0.06 && sp[1] < 0.9;
    H.show('mark', inView);
    if (inView) {
      const dist = Math.hypot(goal[0] - here[0], goal[2] - here[2]);
      H.e.mark.style.transform = `translate(${(sp[0] * 100).toFixed(2)}vw,${(sp[1] * 100).toFixed(2)}vh)`;
      H.set(
        'markd',
        dist > 950 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`,
        (v) => (H.e.mark.querySelector('i').textContent = v),
      );
    }

    // the scope, twenty times a second
    this.scopeT -= dt;
    if (this.scopeT <= 0) {
      this.scopeT = 0.05;
      this.scope(yaw, here, goal);
    }
    H.set('speed', ride ? Math.round(kmh(g.bike.v)) : null, (v) => {
      H.e.scope.querySelector('.speed').style.display = v === null ? 'none' : '';
      if (v !== null) H.e.scope.querySelector('b').textContent = v;
    });
    if (ride)
      H.set('boxv', s.box, (v) => {
        H.e.box.querySelector('i').style.setProperty('--v', `${v}%`);
        H.e.box.querySelector('span').textContent = `${v}%`;
        H.e.box.classList.toggle('low', v < 60);
      });
    if (foot && T.out) {
      const u = H.e.tool.querySelectorAll('.vials u'),
        full = T.load > 0 ? 0 : (T.charges / g.charges) * 3;
      H.set('vials', `${T.charges}/${T.spare}/${T.load > 0}`, () => {
        u.forEach((x, i) => {
          const v = clamp(full - i);
          x.firstChild.style.transform = `scaleX(${v})`;
          x.classList.toggle('out', v === 0);
        });
        H.e.tool.querySelector('.count b').textContent = T.load > 0 ? '··' : T.charges;
        H.e.tool.querySelector('.count i').textContent = T.spare;
        H.e.tool.querySelector('.name b').textContent = t('i.tool');
        H.e.tool.querySelector('.name i').textContent = t('i.tool.k');
      });
    }
    if (foot) {
      const open = 9 + Math.min(16, g.walker.speed * 3.2) + T.kick * 10;
      H.set('cross', Math.round(open), (v) => H.e.cross.style.setProperty('--s', `${v}px`));
      this.crossHit = Math.max(0, (this.crossHit || 0) - dt);
      H.set('chit', this.crossHit > 0, (v) => H.e.cross.classList.toggle('hit', v));
      H.set('unarmed', !T.out, (v) => H.e.cross.classList.toggle('bare', v));
    }
    if (g.zone === Z.DOCK) {
      const W = 13 + g.range.wave * 2;
      H.set('score', g.range.score, (v) => (H.e.score.querySelector('b').textContent = v));
      H.set(
        'scoreb',
        run ? Math.round((g.range.left / W) * 100) : 100,
        (v) => (H.e.score.querySelector('u').style.width = `${clamp(v, 0, 100)}%`),
      );
      H.set(
        'scoren',
        this.save.glass,
        (v) => (H.e.score.querySelector('i').textContent = v ? `${t('end.glass')} ${v}` : ''),
      );
    }
    // which keys
    const ring = s.call?.state === 'ringing',
      K = [];
    if (ring) K.push([t('k.call'), 'T', '▲']);
    if (ride) {
      K.push([t('k.ride'), 'W', 'RT'], [t('k.brake'), 'S', 'LT'], [t('k.cam'), 'C', 'Y']);
      if (near) K.push([t('k.off'), 'F', 'X']);
    } else if (g.sitting) K.push([t('v.stand'), 'F', 'X']);
    else {
      if (T.have)
        K.push(
          ...(T.out
            ? [
                [t('k.fire'), '◐', 'RT'],
                [t('k.aim'), '◑', 'LT'],
                [t('k.load'), 'R', 'X'],
                [t('k.away'), 'Q', 'Y'],
              ]
            : [[t('k.draw'), 'Q', 'Y']]),
        );
      K.push([t('k.run'), 'Shift', 'LS'], [t('k.low'), 'Ctrl', 'B']);
    }
    K.push([t('k.kit'), 'Tab', '≡']);
    H.keys(K, kind);
    this.phone(s.call, s.line, dt);
  }
  /** Where one is wanted next, in the world. */
  goal() {
    const g = this.game,
      s = g.story,
      F = g.frames,
      q = F.quay,
      k = F.kiln,
      foot = g.mode === 'foot';
    if (!foot) return s.job === 1 ? q.to(0, 0.5, 0) : null;
    const lead = { 2: 'hedda', 3: 'home', 4: 'dock' }[s.job];
    if (!lead) return null;
    if (g.zone === Z.QUAY)
      return lead === 'hedda'
        ? q.to(SPOT.hedda[0], 0, SPOT.hedda[1] + 1.6)
        : lead === 'home'
          ? q.to(SPOT.kilnDoor[0] + 1, 0, SPOT.kilnDoor[1])
          : q.to(SPOT.dockDoor[0] - 2, 0, SPOT.dockDoor[1]);
    if (g.zone === Z.KILN) return lead === 'home' ? k.to(11.1, PLAN.door) : k.to(10.6, PLAN.lift);
    if (g.zone === Z.CABIN) return lead === 'home' ? k.to(11.8, PLAN.door + 0.215) : k.to(11.1, PLAN.door);
    if (lead === 'dock')
      return s.done.has('marit')
        ? g.range.state === 'idle'
          ? F.dock.to(-0.05, 0, DOCK.bench)
          : null
        : F.dock.to(2.35, 0, -2.5);
    return F.dock.to(0.4, 0, -7);
  }
  scope(yaw, here, goal) {
    const g = this.game,
      R = g.ring,
      ride = g.mode === 'ride',
      o = { yaw, at: [here[0], here[2]], speed: ride ? g.bike.v / BIKE.top : null };
    if (ride) {
      const pts = (a, b, lat, step = 9) => {
          const L = [];
          for (let s = a; s <= b; s += step) {
            const e = R.at(s, {});
            L.push([e.x + e.rx * lat, e.z + e.rz * lat]);
          }
          return L;
        },
        s = g.bike.s;
      o.scale = 0.85;
      o.low = 46;
      o.roads = [{ pts: pts(s - 190, s + 330, 0.4), w: 13.5, col: 'rgba(125,240,220,.42)' }];
      if (R.twin(s) || R.twin(s + 200))
        o.roads.unshift({
          pts: pts(Math.max(-50, s - 190), Math.min(R.marks.split - 40, s + 330), -TWIN),
          w: 13,
          col: 'rgba(243,231,208,.24)',
        });
      if (g.story.job === 1) o.route = pts(s, Math.min(s + 330, s + g.toStairs()), 0.4);
      o.dots = g.traffic.cars
        .filter((c) => !c.off && Math.abs(g.traffic.gap(s, c.s)) < 300)
        .map((c) => {
          const p = g.traffic.where(c);
          return { x: p[0], z: p[2], col: c.dir > 0 ? IV : 'rgba(243,231,208,.5)', r: 4 };
        });
      if (goal) o.goal = { x: goal[0], z: goal[2] };
    } else {
      const zone = g.zone === Z.CABIN ? Z.KILN | Z.CABIN : g.zone;
      if (!this.lines[zone]) this.lines[zone] = this.plan(zone);
      o.scale = g.zone === Z.QUAY ? 5.2 : g.zone === Z.DOCK ? 6.5 : 13;
      o.lines = this.lines[zone];
      o.dots = g.people.list
        .filter((p) => p.zone & g.zone)
        .map((p) => ({ x: p.p[0], z: p.p[2], col: p.name ? AM : 'rgba(243,231,208,.55)', r: p.name ? 6 : 4 }));
      if (g.story.traits.has('ear'))
        for (const q of g.spots()) o.dots.push({ x: q.at[0], z: q.at[2], col: SE, r: 5 });
      if (goal) o.goal = { x: goal[0], z: goal[2] };
    }
    this.hud.drawScope(o);
  }
  /** The ground plan of a place as strokes, from what one bumps into. */
  plan(zone) {
    const L = [],
      K = this.game.frames.kiln,
      P = PLAN;
    for (const w of this.game.world.walls) {
      if (!(w.zones & zone) || w.hw === undefined) continue;
      const c = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => [w.x + w.c * w.hw * a + w.s * w.hd * b, w.z - w.s * w.hw * a + w.c * w.hd * b]);
      for (let i = 0; i < 4; i++) L.push([...c[i], ...c[(i + 1) % 4]]);
    }
    if (zone & (Z.KILN | Z.CABIN)) {
      const arc = (r, a, b) => {
          for (let x = a; x < b - 1e-6; x += 0.06) {
            const p = K.to(r, x),
              q = K.to(r, Math.min(b, x + 0.06));
            L.push([p[0], p[2], q[0], q[2]]);
          }
        },
        ray = (a, r0, r1) => {
          const p = K.to(r0, a),
            q = K.to(r1, a);
          L.push([p[0], p[2], q[0], q[2]]);
        };
      arc(P.rail, P.back, P.end);
      arc(P.wall, P.back, P.door - 0.06);
      arc(P.wall, P.door + 0.06, P.end);
      arc(P.out, P.cabin - P.half, P.cabin + P.half);
      ray(P.cabin - P.half, P.in0, P.out);
      ray(P.cabin + P.half, P.in0, P.out);
      ray(P.back, P.rail, P.wall);
      ray(P.end, P.rail, P.wall);
    }
    if (zone === Z.DOCK) {
      const F = this.game.frames.dock,
        q = [
          [-DOCK.hw, DOCK.back],
          [DOCK.hw, DOCK.back],
          [DOCK.hw, DOCK.L],
          [-DOCK.hw, DOCK.L],
        ].map(([x, z]) => F.to(x, 0, z));
      for (let i = 0; i < 4; i++) L.push([q[i][0], q[i][2], q[(i + 1) % 4][0], q[(i + 1) % 4][2]]);
    }
    return L;
  }
  /** Odile on the line: a face made of soundings. */
  phone(call, line, dt) {
    const e = this.e.call;
    this.hud.set('callon', call ? call.state : '', (v) => {
      e.classList.toggle('in', !!v);
      e.classList.toggle('ringing', v === 'ringing');
      if (v) {
        e.querySelector('b').textContent = t(call.who);
        e.querySelector('i').textContent = v !== 'ringing' ? '88.4' : this.kind() === 'touch' ? t('k.call') : '· · ·';
      }
    });
    if (!call) return;
    this.callT = (this.callT || 0) + dt;
    const g = e.querySelector('canvas').getContext('2d'),
      W = 168,
      H = 208,
      T = this.callT,
      talk = line && line.who === call.who ? 0.55 + 0.45 * Math.sin(T * 23) * Math.sin(T * 9.1) : 0;
    g.fillStyle = '#081219';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < 46; y++) {
      // her profile, drawn by the lines it bends
      const v = y / 45,
        Y = 12 + y * 4.1;
      g.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const u = x / W,
          hx = 0.52,
          hy = 0.42,
          d = Math.hypot((u - hx) / 0.27, (v - hy) / 0.33),
          head = Math.max(0, 1 - d * d),
          neck = Math.max(0, 1 - Math.abs(u - 0.53) / 0.13) * (v > 0.6 && v < 0.86 ? 1 : 0),
          sh = v > 0.78 ? Math.max(0, 1 - Math.abs(u - 0.5) / (0.18 + (v - 0.78) * 1.7)) : 0,
          eye =
            Math.exp(-(((u - 0.42) / 0.05) ** 2 + ((v - 0.39) / 0.022) ** 2)) +
            Math.exp(-(((u - 0.62) / 0.05) ** 2 + ((v - 0.39) / 0.022) ** 2)),
          mouth = Math.exp(-(((u - 0.52) / 0.075) ** 2 + ((v - 0.565) / (0.016 + talk * 0.022)) ** 2)),
          nose = Math.exp(-(((u - 0.525) / 0.03) ** 2 + ((v - 0.47) / 0.06) ** 2)),
          set = Math.exp(-(((u - 0.79) / 0.035) ** 2 + ((v - 0.42) / 0.07) ** 2));
        const lift =
          Math.sqrt(head) * 9 +
          neck * 4 +
          Math.sqrt(sh) * 6 -
          eye * 6 +
          nose * 4 -
          mouth * (3 + talk * 5) +
          set * 7 +
          Math.sin(u * 40 + T * 3 + y) * 0.4 * (call.state === 'ringing' ? 4 : 1);
        x ? g.lineTo(x, Y - lift) : g.moveTo(x, Y - lift);
      }
      g.strokeStyle = v > 0.36 && v < 0.42 ? AM : SE;
      g.globalAlpha = 0.35 + 0.6 * Math.max(0, 1 - Math.abs(v - 0.45) * 1.3);
      g.lineWidth = 1.7;
      g.stroke();
    }
    g.globalAlpha = 1;
    e.querySelector('u').style.transform =
      `scaleX(${call.state === 'ringing' ? (Math.sin(T * 18) > 0 ? 1 : 0.2) : 0.15 + talk * 0.85})`;
  }
}
