// The evening: who says what, what is asked of the courier, what comes of it. Written as little scripts that wait for
// a time or for something to be true, and run in the fixed step like everything else that has a state.

import { t } from './text.js';
import { GATE } from './config.js';
import { Z } from '../assets/World.js';

const clockOf = (s) =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export { clockOf };

export class Story {
  constructor(game) {
    this.g = game;
    this.reset();
  }
  reset() {
    this.threads = [];
    this.line = null; // {who, text, until}
    this.choice = null;
    this.pick = -1;
    this.call = null; // {who, state: 'ringing' | 'on', t}
    this.job = 0;
    this.done = new Set();
    this.told = new Set();
    this.points = 0;
    this.traits = new Set();
    this.marks = 120;
    this.box = 100; // how whole the drybox is
    this.carrying = true;
    this.gate = 0; // seconds since the ride began
    this.rode = 0;
    this.gateOk = null;
    this.over = false;
  }

  // ---------------------------------------------------------------- scripts

  run(gen) {
    this.threads.push({ gen, wait: 0, until: null });
  }
  step(dt) {
    for (const th of this.threads.slice()) {
      if (th.until) {
        if (!th.until()) continue;
        th.until = null;
      }
      if ((th.wait -= dt) > 0) continue;
      const r = th.gen.next();
      if (r.done) this.threads.splice(this.threads.indexOf(th), 1);
      else if (typeof r.value === 'number') th.wait = r.value;
      else th.until = r.value;
    }
    if (this.line && this.g.time > this.line.until) this.line = null;
    if (this.call) this.call.t += dt;
    if (this.job === 1 && this.g.mode === 'ride') {
      this.gate += dt;
      const past = this.g.bike.s - this.g.ring.marks.split;
      if (this.gateOk === null && past > 62 && past < 500) {
        this.gateOk = true;
        this.g.emit('news', { text: t('n.gate.ok') });
      }
      if (this.gateOk === null && this.gate > this.gateLimit) {
        this.gateOk = false;
        this.g.emit('news', { text: t('n.gate.no'), bad: true });
        this.g.emit('gate');
      }
    }
  }
  get gateLimit() {
    return GATE + (this.traits.has('gate') ? 20 : 0);
  }
  *say(who, key, ...v) {
    const text = t(key, ...v),
      long = 1.25 + text.length * 0.053;
    this.line = { who, key, text, from: this.g.time, until: this.g.time + long };
    this.g.emit('say', { who, text, long });
    const L = this.line;
    yield () => this.line !== L;
    yield 0.12;
  }
  skipLine() {
    if (this.line && this.g.time - this.line.from > 0.25) this.line = null;
  }
  *ask(...keys) {
    this.choice = keys;
    this.pick = -1;
    yield () => this.pick >= 0;
    const p = this.pick;
    this.choice = null;
    yield* this.say('Tern', keys[p]);
  }
  point() {
    this.points++;
    this.g.emit('news', { text: t('n.point') });
    this.g.emit('point');
  }

  // ---------------------------------------------------------------- the docket

  /** What is to be done now, for the HUD. */
  docket() {
    const g = this.g,
      d = this.done,
      L = [];
    if (this.job === 1) {
      const m = Math.max(0, g.toStairs());
      L.push({
        text: t(g.nearStairs() ? 't.stop' : 't.carry'),
        note: m > 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`,
      });
      const left = this.gateLimit - this.gate;
      L.push(
        this.gateOk
          ? { text: t('t.gate'), done: true, opt: true }
          : { text: t('t.gate'), note: left > 0 ? t('t.gate.in', clockOf(left)) : t('t.gate.shut'), opt: true },
      );
      if (this.call?.state === 'ringing') L.push({ text: t('t.odile'), opt: true });
    } else if (this.job === 2) L.push({ text: t('t.hedda') });
    else if (this.job === 3) {
      L.push({ text: t('t.home'), note: t('t.home.n') });
      if (g.zone === Z.CABIN || d.has('eels')) L.push({ text: t('t.eels'), opt: true, done: d.has('eels') });
    } else if (this.job === 4) L.push({ text: t(g.zone === Z.DOCK && d.has('marit') ? 't.string' : 't.marit') });
    else if (this.job === 5) L.push({ text: t('t.free'), note: t('t.free.n') });
    if (this.job >= 2 && g.zone === Z.QUAY && g.mode === 'foot')
      L.push({ text: t('t.heron'), opt: true, done: d.has('heron') });
    return { title: t(`j${this.job || 1}`), items: L };
  }

  // ---------------------------------------------------------------- the ride

  begin() {
    this.job = 1;
    this.run(this.phone());
  }
  *phone() {
    const g = this.g;
    yield 3.4;
    this.call = { who: 'Odile', state: 'ringing', t: 0 };
    g.emit('ring');
    yield () => !this.call || this.call.state === 'on' || this.call.t > 7;
    if (!this.call || this.job !== 1) return;
    this.call.state = 'on';
    g.emit('pickup');
    yield 0.4;
    for (const k of ['o.1', 'o.2', 'o.3', 'o.4']) {
      if (this.job !== 1) break;
      yield* this.say('Odile', k);
      yield 0.25;
    }
    if (this.call) {
      this.call = null;
      g.emit('hangup');
    }
  }
  *remark(key) {
    const g = this.g;
    if (this.told.has(key) || this.call || this.line) return;
    this.told.add(key);
    this.call = { who: 'Odile', state: 'on', t: 0 };
    g.emit('pickup');
    yield 0.35;
    yield* this.say('Odile', key);
    this.call = null;
    g.emit('hangup');
  }
  knock(force) {
    if (!this.carrying || this.job !== 1) return;
    const was = this.box;
    this.box = Math.max(
      12,
      this.box - Math.round(Math.min(16, 1 + force * 1.1) * (this.traits.has('soft') ? 0.5 : 1)),
    );
    if (this.box !== was) this.g.emit('news', { text: t('n.box', this.box), bad: this.box < 60 });
    if (force > 4) this.run(this.remark('o.bump'));
  }
  arrive() {
    if (this.job !== 1) return;
    if (this.gateOk === null) {
      this.gateOk = true;
      this.g.emit('news', { text: t('n.gate.ok') });
    }
    this.rode = this.gate;
    this.call = null;
    this.line = null;
    this.job = 2;
  }

  // ---------------------------------------------------------------- people

  *hedda() {
    const g = this.g,
      who = 'Hedda';
    if (this.job === 2) {
      yield* this.say(who, 'h.1');
      yield* this.ask('h.1a', 'h.1b');
      yield* this.say(who, this.box > 70 ? 'h.2' : 'h.2x');
      const pay = 80 + this.box + (this.gateOk ? 60 : 0);
      this.marks += pay;
      this.carrying = false;
      g.emit('news', { text: t('n.paid', pay) });
      g.emit('paid');
      yield* this.say(who, 'h.3');
      yield* this.say(who, 'h.4');
      yield* this.ask('h.4a', 'h.4b');
      yield* this.say(who, 'h.5');
      this.job = 3;
      this.point();
    } else yield* this.say(who, this.job === 3 ? 'h.idle' : this.job === 4 ? 'h.idle2' : 'h.idle3');
    g.endTalk();
  }
  *marit() {
    const g = this.g,
      who = 'Marit Sund';
    if (!g.tool.have) {
      yield* this.say(who, 'm.no');
      g.endTalk();
      return;
    }
    if (this.job === 4 && !this.done.has('marit')) {
      yield* this.say(who, 'm.1');
      yield* this.say(who, 'm.2');
      yield* this.ask('m.2a', 'm.2b');
      yield* this.say(who, 'm.3');
      yield* this.say(who, 'm.4');
      this.done.add('marit');
    } else yield* this.say(who, 'm.idle');
    g.endTalk();
  }
  *judged(score) {
    const g = this.g;
    yield 1.0;
    if (score > g.save.glass) {
      g.save.glass = score;
      g.emit('save');
      yield 0.6;
      g.emit('news', { text: t('n.best') });
    }
    g.people.marit.speaking = true;
    yield* this.say('Marit Sund', score >= 1500 ? 'm.5a' : score >= 900 ? 'm.5b' : 'm.5c');
    g.people.marit.speaking = false;
    for (const [need, key] of [
      [600, 'g600'],
      [1500, 'g1500'],
    ])
      if (score >= need && !this.done.has(key)) {
        this.done.add(key);
        this.point();
        yield 1.2;
      }
    if (this.job === 4) {
      this.job = 5;
      this.glass = score;
      yield 2.2;
      this.over = true;
      g.emit('end');
    }
  }
  *neighbour(n) {
    this.g.emit('knock');
    yield 1.1;
    yield* this.say('Door', `d.${n}`);
  }
}
