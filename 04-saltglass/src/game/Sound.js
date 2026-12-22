// All that is heard, made while it plays: the motor and the wind, the places, what one does, voices without words,
// and music that writes itself to the speed of the evening. No recordings.

import { Rng } from '../engine/rng.js';
import { Z } from '../assets/World.js';
import { BIKE } from './config.js';
import { clamp, lerp } from '../engine/math.js';

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
/** Chords as notes over D: minor ninth, major seventh on the sixth, the open third, a seventh that leans home. */
const CHORDS = [
  [50, 57, 60, 64, 65],
  [46, 53, 57, 60, 62],
  [53, 57, 60, 64, 67],
  [48, 55, 58, 62, 64],
  [50, 57, 60, 64, 69],
  [43, 50, 58, 60, 65],
  [46, 53, 57, 62, 65],
  [45, 52, 55, 61, 64],
];
const SCALE = [62, 64, 65, 67, 69, 72, 74, 76, 77, 81];
/** What the music does in a place: beats a minute and how loud each part is. */
const SCORE = {
  title: { bpm: 96, pad: 0.8, bass: 0.25, kick: 0, hat: 0, arp: 0.45, bell: 0.3, wet: 0.5 },
  ride: { bpm: 116, pad: 0.55, bass: 0.95, kick: 0.9, hat: 0.5, arp: 0.65, bell: 0.15, wet: 0.25 },
  market: { bpm: 84, pad: 0.55, bass: 0.55, kick: 0.45, hat: 0.3, arp: 0.0, bell: 0.55, wet: 0.45 },
  gallery: { bpm: 72, pad: 0.55, bass: 0.1, kick: 0, hat: 0, arp: 0, bell: 0.3, wet: 0.8 },
  cabin: { bpm: 72, pad: 0.42, bass: 0.35, kick: 0.22, hat: 0.14, arp: 0, bell: 0.6, wet: 0.35 },
  dock: { bpm: 80, pad: 0.45, bass: 0.35, kick: 0, hat: 0, arp: 0, bell: 0.2, wet: 0.8 },
  glass: { bpm: 128, pad: 0.35, bass: 0.9, kick: 0.85, hat: 0.55, arp: 0.5, bell: 0, wet: 0.35 },
};
const VOICE = {
  Odile: [208, 1.12],
  Hedda: [172, 1.0],
  'Marit Sund': [150, 0.95],
  Door: [112, 0.86],
  Tern: [138, 0.95],
};
const VOWELS = [
  [730, 1090],
  [530, 1840],
  [270, 2290],
  [570, 840],
  [300, 870],
  [640, 1190],
  [490, 1350],
];

export class Sound {
  constructor(save) {
    this.save = save;
    this.r = new Rng(77);
    this.on = false;
    this.next = 0;
    this.beat = 0;
    this.part = { ...SCORE.title };
  }

  /** Browsers only let sound begin with a touch or a key; called with each until it has worked. */
  start() {
    if (this.on) {
      this.wake();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    try {
      this.build(new A({ latencyHint: 'interactive' }));
    } catch {
      return;
    }
    this.on = true;
    this.c.resume?.();
  }
  /** Goes on: after the page was out of sight, or after a call or another app has taken the sound away. */
  wake() {
    if (this.on && this.c.state !== 'running') this.c.resume().catch(() => {});
  }
  /** Stops where it is. */
  hush() {
    if (this.on) this.c.suspend().catch(() => {});
  }
  /** @param {BaseAudioContext} c */
  build(c) {
    this.c = c;
    const G = (v, to) => {
      const g = c.createGain();
      g.gain.value = v;
      if (to) g.connect(to);
      return g;
    };
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    comp.connect(c.destination);
    this.master = G(0.0001, comp);
    this.sfx = G(1, this.master);
    this.bed = G(1, this.master);
    this.musicOut = G(1, this.master);
    this.musicLP = c.createBiquadFilter();
    this.musicLP.type = 'lowpass';
    this.musicLP.frequency.value = 9000;
    this.musicLP.connect(this.musicOut);
    this.volume(true);
    // noise to cut things from
    const n = c.sampleRate * 2,
      w = (this.white = c.createBuffer(1, n, c.sampleRate)),
      b = (this.brown = c.createBuffer(1, n, c.sampleRate)),
      wd = w.getChannelData(0),
      bd = b.getChannelData(0);
    let v = 0;
    for (let i = 0; i < n; i++) {
      wd[i] = this.r.next() * 2 - 1;
      v = (v + 0.02 * wd[i]) / 1.02;
      bd[i] = v * 3.5;
    }
    // two rooms: a street at night, a vault
    const room = (s, d, lp) => {
      const L = Math.floor(c.sampleRate * s),
        q = c.createBuffer(2, L, c.sampleRate);
      for (let k = 0; k < 2; k++) {
        const D = q.getChannelData(k);
        let f = 0;
        for (let i = 0; i < L; i++) {
          const t = i / L;
          f += ((this.r.next() * 2 - 1) * (1 - t) ** d - f) * lp;
          D[i] = f;
        }
      }
      const cv = c.createConvolver();
      cv.buffer = q;
      return cv;
    };
    this.street = room(1.3, 3.2, 0.5);
    this.vault = room(3.2, 2.4, 0.35);
    this.wetS = G(0.25, this.master);
    this.wetV = G(0, this.master);
    this.street.connect(this.wetS);
    this.vault.connect(this.wetV);
    this.send = G(0.35);
    this.send.connect(this.street);
    this.send.connect(this.vault);
    this.sfx.connect(this.send);
    this.musicSend = G(0.3);
    this.musicOut.connect(this.musicSend);
    this.musicSend.connect(this.street);
    this.musicSend.connect(this.vault);
    const loop = (buf, type, f, q, to, rate = 1) => {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.playbackRate.value = rate;
      const F = c.createBiquadFilter();
      F.type = type;
      F.frequency.value = f;
      F.Q.value = q;
      const g = G(0, to);
      s.connect(F);
      F.connect(g);
      s.start(0, this.r.next());
      return { s, F, g };
    };
    // the motor: two saws an octave apart through a pipe, a thump under them
    const mo = (this.motor = {});
    mo.out = G(0, this.sfx);
    mo.pipe = c.createBiquadFilter();
    mo.pipe.type = 'lowpass';
    mo.pipe.Q.value = 3;
    mo.pipe.frequency.value = 500;
    const sh = c.createWaveShaper(),
      cu = new Float32Array(257);
    for (let i = 0; i < 257; i++) {
      const x = i / 128 - 1;
      cu[i] = Math.tanh(x * 2.6);
    }
    sh.curve = cu;
    mo.pipe.connect(sh);
    sh.connect(mo.out);
    mo.o = [
      ['sawtooth', 1, 0.42],
      ['sawtooth', 0.501, 0.38],
      ['square', 0.25, 0.22],
      ['triangle', 2.01, 0.12],
    ].map(([type, k, a]) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = 60 * k;
      const g = G(a, mo.pipe);
      o.connect(g);
      o.start();
      return { o, k };
    });
    mo.air = loop(this.white, 'bandpass', 900, 0.8, this.sfx);
    this.wind = loop(this.brown, 'bandpass', 420, 0.4, this.sfx, 1.3);
    this.tyre = loop(this.white, 'highpass', 3200, 0.3, this.sfx);
    this.grind = loop(this.white, 'bandpass', 1900, 1.6, this.sfx);
    this.cars = [0, 1].map(() => {
      const p = c.createStereoPanner?.();
      if (p) p.connect(this.sfx);
      return {
        p,
        n: loop(this.brown, 'lowpass', 700, 0.5, p || this.sfx, 1.1),
        h: loop(this.white, 'bandpass', 1800, 0.6, p || this.sfx),
      };
    });
    // beds
    this.city = loop(this.brown, 'lowpass', 260, 0.3, this.bed, 0.7);
    this.water = loop(this.brown, 'bandpass', 520, 0.5, this.bed, 0.5);
    this.leak = loop(this.white, 'bandpass', 2600, 0.5, this.bed);
    this.crowd = loop(this.brown, 'bandpass', 600, 0.9, this.bed, 1.7);
    this.fry = loop(this.white, 'highpass', 5200, 0.4, this.bed);
    const hum = c.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 100;
    const hf = c.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 240;
    this.hum = G(0, this.bed);
    hum.connect(hf);
    hf.connect(this.hum);
    hum.start();
    this.master.gain.setTargetAtTime(0.9, c.currentTime, 0.5);
    this.next = c.currentTime + 0.1;
  }
  /** Reads the two settings. at once: without gliding there. */
  volume(at) {
    if (!this.sfx) return;
    const s = this.save,
      t = this.c.currentTime;
    for (const [g, v] of [
      [this.sfx, s.sound * 1.1],
      [this.bed, s.sound],
      [this.musicOut, s.music * 1.25],
    ]) {
      if (at) g.gain.value = v;
      else g.gain.setTargetAtTime(v, t, 0.05);
    }
  }

  // ---------------------------------------------------------------- small makers

  tone(f, d, a, o = {}) {
    const c = this.c,
      t = o.at || c.currentTime,
      s = c.createOscillator(),
      g = c.createGain();
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.bend || d));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(a, t + (o.up || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g);
    let q = g;
    if (o.lp) {
      const F = c.createBiquadFilter();
      F.type = 'lowpass';
      F.frequency.setValueAtTime(o.lp, t);
      if (o.lpTo) F.frequency.exponentialRampToValueAtTime(o.lpTo, t + d);
      F.Q.value = o.q || 0.7;
      g.connect(F);
      q = F;
    }
    q.connect(o.out || this.sfx);
    s.start(t);
    s.stop(t + d + 0.05);
  }
  puff(d, a, o = {}) {
    const c = this.c,
      t = o.at || c.currentTime,
      s = c.createBufferSource(),
      F = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = o.brown ? this.brown : this.white;
    s.playbackRate.value = o.rate || 1;
    F.type = o.type || 'bandpass';
    F.frequency.setValueAtTime(o.f || 1500, t);
    if (o.to) F.frequency.exponentialRampToValueAtTime(o.to, t + d);
    F.Q.value = o.q || 0.8;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(a, t + (o.up || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(F);
    F.connect(g);
    g.connect(o.out || this.sfx);
    s.start(t, this.r.next() * 1.5);
    s.stop(t + d + 0.05);
  }
  now(d = 0) {
    return this.c.currentTime + d;
  }
  /** A voice without words: vowels at a pitch, as long as the line. phone: thin, as down a wire. */
  murmur(who, long, phone) {
    const c = this.c,
      [f0, k] = VOICE[who] || VOICE.Tern,
      r = this.r,
      out = c.createGain();
    out.gain.value = who === 'Tern' ? 0.34 : 0.62;
    if (phone) {
      const b = c.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 1400;
      b.Q.value = 0.9;
      out.connect(b);
      b.connect(this.sfx);
    } else out.connect(this.sfx);
    let t = this.now(0.03);
    const end = t + long * 0.86,
      o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f0;
    const F = [0, 1].map((i) => {
        const b = c.createBiquadFilter();
        b.type = 'bandpass';
        b.Q.value = 7 + i * 3;
        const g = c.createGain();
        g.gain.value = i ? 0.55 : 1;
        o.connect(b);
        b.connect(g);
        return { b, g };
      }),
      g = c.createGain();
    g.gain.value = 0;
    F.forEach((x) => x.g.connect(g));
    g.connect(out);
    let i = 0;
    while (t < end) {
      const d = r.range(0.09, 0.19),
        v = r.pick(VOWELS),
        p = (t - end + long) / long;
      o.frequency.linearRampToValueAtTime(f0 * (1 + r.range(-0.08, 0.14) - p * 0.12), t + d * 0.5);
      F.forEach((x, q) => x.b.frequency.setTargetAtTime(v[q] * k, t, 0.02));
      g.gain.setTargetAtTime(r.range(0.6, 1), t, 0.014);
      g.gain.setTargetAtTime(0.02, t + d * 0.72, 0.018);
      if (r.chance(0.3)) this.puff(0.05, 0.05, { at: t + d * 0.9, f: 4200, out });
      t += d + (++i % r.int(5, 8) === 0 ? r.range(0.1, 0.24) : 0.012);
    }
    o.start();
    o.stop(end + 0.2);
  }

  // ---------------------------------------------------------------- what happens

  hear(events, game) {
    if (!this.on) return;
    const r = this.r;
    for (const e of events) {
      const loud = e.world
        ? clamp(1.15 - Math.hypot(e.world[0] - game.walker.p[0], e.world[2] - game.walker.p[2]) / 60, 0.25, 1)
        : 1;
      switch (e.kind) {
        case 'shot':
          this.puff(0.1, 0.55, { f: 2600, to: 700, q: 0.6 });
          this.tone(1900, 0.16, 0.3, { to: 240, type: 'triangle' });
          this.tone(150, 0.12, 0.5, { to: 52 });
          this.tone(3400 + r.next() * 500, 0.35, 0.05);
          break;
        case 'smash': {
          const t = 0.03 + (1 - loud) * 0.06;
          this.puff(0.22, 0.42 * loud, { at: this.now(t), f: 5200, type: 'highpass' });
          for (let i = 0; i < 13; i++)
            this.tone(r.range(1700, 7600), r.range(0.12, 0.7), 0.055 * loud, {
              at: this.now(t + r.next() ** 2 * 0.34),
            });
          break;
        }
        case 'ring': {
          const t = this.now(0.03 + (1 - loud) * 0.06),
            f = r.range(330, 420);
          for (const [k, a, d] of [
            [1, 0.24, 1.6],
            [2.32, 0.16, 1.2],
            [4.25, 0.1, 0.8],
            [6.63, 0.07, 0.5],
            [9.4, 0.04, 0.3],
          ])
            this.tone(f * k, d, a * loud, { at: t });
          break;
        }
        case 'wall':
          this.puff(0.07, 0.22 * loud, { at: this.now(0.04), f: 3000 });
          this.tone(r.range(2200, 3600), 0.2, 0.05, { at: this.now(0.04) });
          break;
        case 'splash':
          this.puff(0.35, 0.3 * loud, { at: this.now(0.05), f: 1400, to: 500 });
          break;
        case 'reload':
          this.puff(0.05, 0.3, { f: 2400 });
          this.tone(620, 0.05, 0.1, { type: 'square', lp: 1800 });
          for (let i = 0; i < 3; i++) this.tone(2300 + i * 420, 0.2, 0.07, { at: this.now(0.34 + i * 0.16) });
          break;
        case 'loaded':
          this.puff(0.04, 0.3, { f: 1800 });
          this.tone(880, 0.25, 0.07);
          this.tone(1320, 0.4, 0.05, { at: this.now(0.05) });
          break;
        case 'empty':
          this.puff(0.03, 0.25, { f: 3000 });
          break;
        case 'safe':
          this.tone(220, 0.12, 0.12, { type: 'square', lp: 700 });
          this.tone(196, 0.16, 0.12, { type: 'square', lp: 700, at: this.now(0.12) });
          break;
        case 'draw':
        case 'stow':
          this.puff(0.14, 0.16, { f: e.kind === 'draw' ? 900 : 1900, to: e.kind === 'draw' ? 2600 : 600 });
          break;
        case 'step': {
          const w =
            e.zone === Z.DOCK
              ? [1500, 0.1]
              : e.zone === Z.QUAY
                ? [900, 0.1]
                : e.zone === Z.CABIN
                  ? [520, 0.09]
                  : [700, 0.09];
          this.puff(0.07, w[1] * (e.run ? 1.7 : 1), { f: w[0] * r.range(0.85, 1.15) });
          this.tone(92, 0.07, 0.1 * (e.run ? 1.6 : 1), { to: 55 });
          if (e.zone === Z.QUAY) this.puff(0.09, 0.03, { f: 4600 });
          break;
        }
        case 'door':
          this.puff(0.55, 0.2, { f: e.open ? 420 : 900, to: e.open ? 1100 : 380, brown: true });
          this.tone(70, 0.22, 0.32, { at: this.now(0.42), to: 44 });
          this.puff(0.06, 0.2, { at: this.now(0.42), f: 1200 });
          break;
        case 'lift':
          this.tone(660, 0.7, 0.1);
          this.tone(880, 0.9, 0.08, { at: this.now(0.14) });
          this.tone(58, 1.6, 0.25, { up: 0.5, type: 'triangle' });
          break;
        case 'hatch':
          for (const [f, a] of [
            [118, 0.3],
            [273, 0.16],
            [471, 0.12],
            [860, 0.06],
          ])
            this.tone(f, 1.1, a);
          this.puff(0.2, 0.25, { f: 700 });
          break;
        case 'knock':
          for (let i = 0; i < 3; i++) {
            this.tone(190, 0.08, 0.35, { at: this.now(i * 0.19), to: 120 });
            this.puff(0.03, 0.18, { at: this.now(i * 0.19), f: 1100 });
          }
          break;
        case 'take':
          this.puff(0.08, 0.25, { f: 2000 });
          [523, 659, 988].forEach((f, i) => this.tone(f, 0.5, 0.09, { at: this.now(0.1 + i * 0.08) }));
          break;
        case 'fill':
          for (let i = 0; i < 7; i++) this.tone(420 + i * 85, 0.1, 0.1, { at: this.now(i * 0.07), to: 620 + i * 90 });
          break;
        case 'feed':
          for (let i = 0; i < 9; i++)
            this.tone(r.range(300, 800), 0.09, 0.1, { at: this.now(r.next() * 1.4), to: r.range(900, 1500) });
          break;
        case 'sit':
          this.puff(0.22, 0.55, { f: 420, brown: true });
          break;
        case 'use':
        case 'tick':
          this.tone(1180, 0.045, 0.1, { type: 'triangle' });
          break;
        case 'menu':
          this.puff(0.12, 0.24, { f: e.open ? 900 : 1800, to: e.open ? 2200 : 700 });
          break;
        case 'news':
          this.tone(e.bad ? 294 : 784, 0.16, 0.1, { type: 'triangle' });
          break;
        case 'chime':
        case 'point':
        case 'learn':
          [587, 880, 1175, 1760].forEach((f, i) => this.tone(f, 0.9 - i * 0.1, 0.07, { at: this.now(i * 0.085) }));
          break;
        case 'paid':
          for (let i = 0; i < 6; i++) this.tone(r.range(2600, 4200), 0.18, 0.06, { at: this.now(i * 0.055) });
          break;
        case 'count':
          this.tone(440, 0.16, 0.14, { type: 'triangle' });
          break;
        case 'wave':
          this.tone(880, 0.5, 0.12, { type: 'triangle' });
          this.tone(1318, 0.5, 0.07);
          break;
        case 'clear':
        case 'done':
          [659, 880, 1109, 1318].forEach((f, i) =>
            this.tone(f, 0.7, 0.08, { at: this.now(i * 0.07), type: 'triangle' }),
          );
          break;
        case 'gate':
          this.tone(98, 2.6, 0.3, { type: 'sawtooth', lp: 380, up: 0.4 });
          this.tone(98 * 1.5, 2.6, 0.14, { type: 'sawtooth', lp: 420, up: 0.4 });
          break;
        case 'hit': {
          const f = clamp(e.force / 9, 0.2, 1);
          this.tone(88, 0.3, 0.7 * f, { to: 38 });
          this.puff(0.26, 0.6 * f, { f: 900, q: 0.4 });
          this.puff(0.12, 0.3 * f, { f: 3600 });
          for (const k of [410, 733, 1190]) this.tone(k * r.range(0.9, 1.1), 0.35, 0.07 * f);
          break;
        }
        case 'pickup':
          this.tone(1046, 0.09, 0.07);
          this.tone(1568, 0.12, 0.06, { at: this.now(0.09) });
          break;
        case 'hangup':
          this.tone(1046, 0.09, 0.09);
          this.tone(698, 0.14, 0.09, { at: this.now(0.09) });
          break;
        case 'say':
          this.murmur(e.who, e.long, e.who === 'Odile');
          break;
        default:
      }
    }
  }

  // ---------------------------------------------------------------- once a frame

  frame(game) {
    if (!this.on) return;
    const c = this.c,
      t = c.currentTime,
      g = game,
      b = g.bike,
      foot = g.mode === 'foot',
      road = !foot && !g.menu,
      set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k),
      quiet = g.menu ? 0.25 : 1;
    // motor: five gears, the pitch falling back at each
    const u = b.v / BIKE.top,
      gear = Math.min(4, Math.floor(u * 5.6)),
      lo = gear / 5.6,
      rev = clamp(((u - lo * 0.82) / (1 / 5.6 + lo * 0.18)) * 0.62 + 0.22 + (b.gas || 0) * 0.06, 0.16, 1.1),
      f = 42 + rev * 118,
      gas = b.gas || 0,
      title = g.mode === 'title' ? 0.35 : 1;
    if (gear !== this.gear) {
      if (this.gear !== undefined && road && b.v > 4) this.puff(0.06, 0.08, { f: 700, brown: true });
      this.gear = gear;
    }
    for (const o of this.motor.o) set(o.o.frequency, f * o.k, 0.045);
    set(this.motor.pipe.frequency, 260 + rev * 900 + gas * 1500, 0.08);
    set(this.motor.out.gain, road ? (0.075 + gas * 0.085 + rev * 0.03) * title : 0, 0.08);
    set(this.motor.air.g.gain, road ? gas * rev * 0.045 * title : 0);
    set(this.motor.air.F.frequency, 500 + rev * 1500);
    set(this.wind.g.gain, road ? u * u * 0.85 * title : 0);
    set(this.wind.F.frequency, 260 + u * 900);
    set(this.tyre.g.gain, road ? Math.min(1, u * 2) * 0.035 * title : 0);
    set(this.grind.g.gain, road ? b.scrape * 0.35 : 0, 0.03);
    // the two nearest cars
    const eye = foot ? g.walker.p : b.p,
      h = foot ? g.walker.yaw : g.chase.h,
      near = [];
    if (!g.menu && (road || g.zone === Z.QUAY))
      for (const q of g.traffic.cars) {
        if (q.off) continue;
        const p = g.traffic.where(q),
          dx = p[0] - eye[0],
          dz = p[2] - eye[2],
          d = Math.hypot(dx, dz);
        if (d < 60) near.push([d, dx, dz, q]);
      }
    near.sort((x, y) => x[0] - y[0]);
    this.cars.forEach((v, i) => {
      const n = near[i];
      if (!n) {
        set(v.n.g.gain, 0, 0.1);
        set(v.h.g.gain, 0, 0.1);
        return;
      }
      const [d, dx, dz, q] = n,
        a = (1 / (1 + (d / 6) ** 2)) * (0.4 + Math.abs(q.v) / 40),
        side = (dx * Math.cos(h) + dz * Math.sin(h)) / Math.max(d, 1),
        rel = q.dir > 0 ? Math.abs(q.v - b.v) : q.v + b.v;
      if (v.p) set(v.p.pan, clamp(side, -0.9, 0.9), 0.08);
      set(v.n.g.gain, a * 1.3 * title, 0.05);
      set(v.h.g.gain, a * Math.min(1, rel / 30) * 0.22 * title, 0.05);
      set(v.n.F.frequency, 380 + rel * 12);
    });
    // places
    const zone = foot ? g.zone : 0,
      q = foot && zone === Z.QUAY ? g.frames.quay.from(...g.walker.p) : null,
      d = zone === Z.DOCK ? g.frames.dock.from(...g.walker.p) : null;
    set(this.city.g.gain, (!foot ? 0.13 : zone === Z.QUAY ? 0.2 : zone === Z.CABIN ? 0.045 : 0.02) * quiet, 0.3);
    set(
      this.water.g.gain,
      (q ? 0.08 + 0.22 * Math.exp(-Math.abs(q[2] - 23.8) / 6) : d ? 0.16 : foot ? 0.01 : 0.03) *
        quiet *
        (0.8 + 0.2 * Math.sin(t * 0.9)),
      0.3,
    );
    set(this.leak.g.gain, d ? 0.022 * quiet : 0, 0.3);
    set(this.crowd.g.gain, q ? 0.17 * quiet : 0, 0.4);
    set(this.fry.g.gain, q ? 0.04 * Math.exp(-Math.hypot(q[0] + 7.7, q[2] - 32) / 5) * quiet : 0, 0.3);
    set(this.hum.gain, (zone === Z.KILN ? 0.022 : d ? 0.012 : 0) * quiet, 0.3);
    set(this.wetS.gain, zone === Z.QUAY ? 0.3 : zone === Z.CABIN ? 0.1 : 0.16, 0.3);
    set(this.wetV.gain, d ? 0.55 : zone === Z.KILN ? 0.45 : 0, 0.3);
    this.sprinkle(g, zone, t);
    // the telephone
    if (g.story.call?.state === 'ringing' && t > (this.rang || 0)) {
      this.rang = t + 1.5;
      for (let k = 0; k < 2; k++)
        for (const [n, m] of [
          [988, 0],
          [1318, 0.07],
          [988, 0.14],
          [1318, 0.21],
        ])
          this.tone(n, 0.12, 0.055, { at: this.now(k * 0.42 + m), type: 'triangle' });
    }
    this.music(g, zone, u);
  }
  /** Now and then: a horn over the harbour, a voice in the crowd, drops from the vault. */
  sprinkle(g, zone, t) {
    if (t < (this.odd || 0) || g.menu) return;
    const r = this.r;
    this.odd = t + r.range(0.25, 0.8);
    if (zone === Z.DOCK)
      this.tone(r.range(900, 1900), 0.12, r.range(0.02, 0.07), { to: r.range(1500, 2600), out: this.bed });
    if (zone === Z.QUAY && r.chance(0.55)) {
      const f = r.pick([118, 140, 176, 205]),
        v = r.pick(VOWELS);
      this.tone(f, r.range(0.12, 0.35), 0.05, {
        type: 'sawtooth',
        lp: v[0],
        to: f * r.range(0.86, 1.15),
        up: 0.03,
        q: 4,
        out: this.bed,
      });
    }
    if (zone === Z.CABIN && r.chance(0.35))
      this.tone(r.range(240, 520), 0.07, 0.03, { to: r.range(600, 900), out: this.bed });
    if (zone !== Z.DOCK && zone !== Z.KILN && r.chance(0.022)) {
      const f = r.pick([73.4, 87.3, 98]);
      this.tone(f, 3.4, 0.16, { type: 'sawtooth', lp: 300, up: 0.5, out: this.bed });
      this.tone(f * 1.5, 3.2, 0.05, { type: 'sawtooth', lp: 320, up: 0.6, out: this.bed });
    }
  }

  // ---------------------------------------------------------------- music

  music(g, zone, u) {
    const c = this.c,
      foot = g.mode === 'foot',
      run = foot && (g.range.state === 'run' || g.range.state === 'ready') && zone === Z.DOCK,
      name =
        g.mode === 'title'
          ? 'title'
          : !foot
            ? 'ride'
            : run
              ? 'glass'
              : { [Z.QUAY]: 'market', [Z.KILN]: 'gallery', [Z.CABIN]: 'cabin', [Z.DOCK]: 'dock' }[zone],
      S = SCORE[name],
      P = this.part;
    for (const k in S) if (k !== 'bpm') P[k] = lerp(P[k], S[k], 0.02);
    if (name !== this.name) {
      this.name = name;
      this.bpm = S.bpm;
    }
    const drive = name === 'ride' ? 0.55 + 0.6 * u : 1,
      talk = g.story.line ? 0.55 : 1;
    this.musicLP.frequency.setTargetAtTime(
      g.menu ? 700 : zone === Z.KILN ? 1600 : name === 'ride' ? 2400 + u * 9000 : 9000,
      c.currentTime,
      0.3,
    );
    this.musicSend.gain.setTargetAtTime(P.wet * 0.6, c.currentTime, 0.4);
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.18) {
      this.tick(this.next, drive, talk);
      this.next += 60 / this.bpm / 4;
    }
  }
  /** One sixteenth. */
  tick(t, drive, talk) {
    const P = this.part,
      r = this.r,
      i = this.beat++,
      s16 = i % 16,
      bar = Math.floor(i / 16),
      ch = CHORDS[Math.floor(bar / 2) % 8],
      out = this.musicLP,
      sec = 60 / this.bpm;
    if (i % 32 === 0 && P.pad > 0.02)
      for (const [j, n] of ch.entries())
        for (const d of [-0.07, 0.06])
          this.tone(hz(n + 12 + d), sec * 8.6, 0.042 * P.pad * talk, {
            at: t,
            type: 'sawtooth',
            lp: 420 + j * 130,
            lpTo: 900 + j * 160,
            up: sec * 1.6,
            out,
          });
    if (P.bass > 0.04) {
      const pat = [1, 0, 0, 0.7, 0, 0, 1, 0, 0.8, 0, 0.6, 0, 0, 0.9, 0, 0.5][s16];
      if (pat && (P.bass > 0.6 || s16 % 8 === 0)) {
        const n = ch[0] - 12 + (s16 === 13 ? 12 : s16 === 6 && bar % 4 === 3 ? 7 : 0);
        this.tone(hz(n), sec * 0.42, 0.2 * P.bass * pat * talk, {
          at: t,
          type: 'sawtooth',
          lp: 260 + 900 * drive * pat,
          lpTo: 130,
          q: 5,
          out,
        });
        this.tone(hz(n), sec * 0.5, 0.16 * P.bass * pat, { at: t, out });
      }
    }
    if (
      P.kick > 0.04 &&
      ((s16 % 4 === 0 && (P.kick > 0.6 || s16 % 8 === 0)) || (s16 === 14 && bar % 2 && P.kick > 0.6))
    ) {
      this.tone(132, 0.2, 0.55 * P.kick, { at: t, to: 42, bend: 0.09, out });
      this.puff(0.015, 0.1 * P.kick, { at: t, f: 2600, out });
    }
    if (P.kick > 0.3 && s16 % 8 === 4) {
      this.puff(0.13, 0.17 * P.kick, { at: t, f: 1900, q: 0.5, out });
      this.tone(196, 0.09, 0.1 * P.kick, { at: t, to: 150, type: 'triangle', out });
    }
    if (P.hat > 0.04 && (s16 % 2 === 0 || r.chance(0.3 * drive)))
      this.puff(s16 % 4 === 2 ? 0.07 : 0.028, (s16 % 4 === 2 ? 0.09 : 0.05) * P.hat, {
        at: t,
        f: 8200,
        type: 'highpass',
        out,
      });
    if (P.arp > 0.04 && r.chance(0.25 + 0.55 * drive * P.arp)) {
      const n = ch[(i * 3) % ch.length] + 12 * (1 + (i % 3 === 2 ? 1 : 0));
      this.tone(hz(n + 12), 0.16 + 0.1 * drive, 0.045 * P.arp * talk, {
        at: t,
        type: 'square',
        lp: 900 + 2600 * drive,
        lpTo: 500,
        q: 3,
        out,
      });
    }
    if (P.bell > 0.04 && s16 % 2 === 0 && r.chance(P.bell * (s16 % 8 === 0 ? 0.42 : 0.15))) {
      // a small tune that keeps coming back to where it was
      this.at = clamp((this.at ?? 4) + r.pick([-2, -1, -1, 1, 1, 2]), 0, SCALE.length - 1);
      const f = hz(SCALE[Math.floor(this.at)]);
      this.tone(f, 1.5, 0.11 * P.bell * talk, { at: t, out });
      this.tone(f * 3.01, 0.5, 0.022 * P.bell, { at: t, out });
      this.tone(f * 2, 0.9, 0.018 * P.bell, { at: t + sec * 0.75, out });
    }
  }
}
