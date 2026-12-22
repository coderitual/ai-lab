// The game: what state it is in and how it moves on. Nothing here draws; Show.js reads this and makes the picture.
// Everything that has a state moves in step(), 120 times a second, so that the same inputs give the same evening.

import { STEP, BIKE, CLOCK, FOOT, TOOL, TRAITS } from './config.js';
import { Bike } from './Bike.js';
import { Traffic } from './Traffic.js';
import { Chase, Eyes } from './Cameras.js';
import { Walker } from './Walker.js';
import { People } from './People.js';
import { Range } from './Range.js';
import { Story } from './Story.js';
import { autopilot } from './autopilot.js';
import { t } from './text.js';
import { Z } from '../assets/World.js';
import { quayFrame, SPOT } from '../assets/quay.js';
import { kilnFrame, PLAN } from '../assets/kilnhouse.js';
import { dockFrame, DOCK } from '../assets/dock.js';
import { clamp, damp, lerp, mod, DEG } from '../engine/math.js';

const NONE = { x: 0, y: 0, lookX: 0, lookY: 0, gas: 0, brake: 0, fire: false, aim: false, run: false, low: false };
/** A heading (from north, clockwise) from a facing given as a turn of the z axis. */
export const headingOf = (face) => Math.PI - face;

export class Game {
  constructor(o) {
    Object.assign(this, o); // world, ring, cast, rng, save, tier
    this.events = [];
    this.time = 0;
    this.left = 0; // of the last frame, not yet stepped
    const f = (this.frames = {
      quay: quayFrame(this.ring),
      kiln: kilnFrame(this.ring),
      dock: dockFrame(this.ring),
      heddaAt: SPOT.heddaAt,
    });
    this.bike = new Bike(this.ring);
    this.traffic = new Traffic(this.ring, this.rng.fork('traffic'), { low: 0.62, medium: 0.85, high: 1 }[this.tier]);
    this.chase = new Chase();
    this.eyes = new Eyes();
    this.walker = new Walker(this.world, f);
    f.floor = (p, zone) => this.walker.floor(p, zone);
    this.people = new People(this.cast, this.rng.fork('people'), f, this.tier);
    this.range = new Range(this.rng.fork('range'));
    this.story = new Story(this);
    this.input = { ...NONE };
    this.assist = false; // aimed with a thumb or a stick: shots bend a little
    this.glass = false; // ridden with two thumbs on glass
    this.auto = false;
    this.menu = null;
    this.toTitle();
  }

  emit(kind, data = {}) {
    this.events.push({ kind, ...data });
  }

  reset() {
    this.story.reset();
    this.tool = {
      have: false,
      out: false,
      up: 0,
      aim: 0,
      charges: TOOL.charges,
      spare: TOOL.spare,
      cool: 0,
      load: 0,
      kick: 0,
      flash: 0,
      held: false,
    };
    this.door = { open: false, k: 0 };
    this.leaf = 0; // of Tide Gate 4: 0 hung up, 1 down
    this.talk = null; // whom one is talking to
    this.sit = 0;
    this.sitting = false;
    this.near = [];
    this.fade = 0;
    this.cutting = null;
    this.eels = 0;
    this.lap = { on: false, t: 0, last: 0, far: 0 };
    this.range.state = 'idle';
    this.range.reset();
    this.range.dress();
    this.wall = 0;
  }
  toTitle() {
    this.reset();
    this.mode = 'title';
    this.zone = Z.CITY;
    this.clock = 17.5;
    this.shot = 0;
    this.menu = null;
    this.bike.reset(330, 1.75, 19);
    this.traffic.scatter(330);
    this.chase.snap(this.bike);
    this.emit('cut');
  }

  // ---------------------------------------------------------------- going places

  /** Black, then somewhere else. */
  cut(fn) {
    if (this.cutting) return;
    this.cutting = { t: 0, fn, done: false };
  }
  toRide(s = 8, lat = 1.75, v = 0) {
    this.mode = 'ride';
    this.zone = Z.CITY;
    this.tool.out = false;
    this.bike.reset(s, lat, v);
    this.traffic.scatter(s);
    this.chase.snap(this.bike);
    this.chase.dy = this.chase.dp = 0;
    this.lap = { on: false, t: 0, last: s, far: 0 };
    this.emit('cut');
  }
  startRide() {
    this.reset();
    this.clock = CLOCK.start;
    this.toRide(610, 1.75, 20);
    this.story.begin();
    this.emit('place', { name: 'p.wall' });
  }
  /** On foot at one of the places. at: 'stairs' | 'kiln' | 'dock' | 'tower' | 'gate' | 'cabin' */
  toFoot(at) {
    const { quay: q, kiln: k, dock: d } = this.frames,
      w = this.walker,
      L = PLAN;
    this.mode = 'foot';
    this.sitting = false;
    this.sit = 0;
    this.talk = null;
    this.tool.out = false;
    if (at === 'stairs' || at === 'tower' || at === 'gate') {
      const [x, z, a] =
        at === 'stairs'
          ? [0, 2.0, -0.18]
          : at === 'tower'
            ? [SPOT.kilnDoor[0] - 1.2, SPOT.kilnDoor[1], -Math.PI / 2]
            : [SPOT.dockDoor[0] + 0.6, SPOT.dockDoor[1], Math.PI / 2];
      w.put(q.to(x, 0, z), headingOf(q.yaw + a), Z.QUAY);
      this.clock = Math.max(this.clock, CLOCK.market);
      if (at === 'stairs') {
        this.bike.reset(this.ring.marks.stairs, 5.9, 0);
        this.traffic.scatter(this.ring.marks.stairs);
      }
    } else if (at === 'kiln') {
      w.put(k.to(9.75, -103 * DEG), headingOf(k.yaw + -103 * DEG + Math.PI / 2), Z.KILN);
      this.clock = Math.max(this.clock, CLOCK.kiln);
    } else if (at === 'cabin') {
      w.put(k.to(12.2, L.door + 0.03), headingOf(k.yaw + 0.42), Z.CABIN);
      this.clock = Math.max(this.clock, CLOCK.kiln);
    } else {
      w.put(d.to(0.3, 0, -5.9), headingOf(d.yaw), Z.DOCK);
      this.clock = Math.max(this.clock, CLOCK.range);
    }
    this.zone = w.zone;
    this.door.open = false;
    this.door.k = 0;
    this.emit('cut');
    this.emit('place', {
      name: at === 'kiln' ? 'p.gallery' : at === 'cabin' ? 'p.cabin' : at === 'dock' ? 'p.dock' : 'p.market',
    });
  }
  /** From the title straight to a part of the evening. */
  chapter(n) {
    this.reset();
    const s = this.story;
    this.clock = CLOCK.start;
    if (n === 'ride') return this.startRide();
    s.gateOk = true;
    s.rode = 74;
    if (n === 'market') {
      s.job = 2;
      this.toFoot('stairs');
    } else if (n === 'home') {
      s.job = 3;
      s.carrying = false;
      this.toFoot('kiln');
    } else {
      s.job = 4;
      s.carrying = false;
      this.tool.have = true;
      this.toFoot('dock');
    }
  }

  /** Metres left to Eel Stairs, along the road. */
  toStairs() {
    return mod(this.ring.marks.stairs - this.bike.s, this.ring.length);
  }
  nearStairs() {
    const d = this.traffic.gap(this.bike.s, this.ring.marks.stairs);
    return d < 90 && d > -26;
  }

  // ---------------------------------------------------------------- what can be done here

  spots() {
    const L = [],
      s = this.story,
      { quay: q, kiln: k, dock: d } = this.frames,
      P = PLAN;
    const add = (id, at, r, verb, what, o = {}) => L.push({ id, at, r, verb, what, ...o });
    if (this.mode === 'ride') {
      const g = this.traffic.gap(this.bike.s, this.ring.marks.stairs);
      if (Math.abs(g) < 26 && this.bike.v < 13 && s.job) add('off', this.bike.p, 9, 'v.off', 'v.off.w');
      return L;
    }
    if (this.sitting) {
      add('stand', this.walker.p, 9, 'v.stand', '', { key: 'use' });
      return L;
    }
    switch (this.zone) {
      case Z.QUAY:
        if (s.job !== 2) add('ride', q.to(0, 0, 0.2), 2.6, 'v.ride', 'v.ride.w');
        add('hedda', q.to(SPOT.hedda[0], 0, SPOT.hedda[1]), 2.6, 'v.talk', 'Hedda');
        if (s.job >= 3) {
          add('tower', q.to(SPOT.kilnDoor[0], 0, SPOT.kilnDoor[1]), 2.8, 'v.in', 'v.in.w');
          add('dock', q.to(SPOT.dockDoor[0] - 0.8, 0, SPOT.dockDoor[1]), 2.8, 'v.down', 'v.down.w');
        }
        break;
      case Z.KILN:
      case Z.CABIN: {
        const w = this.walker,
          r = k.from(...w.p)[0];
        add('door', k.to(11.1, P.door), 1.75, this.door.open ? 'v.close' : 'v.open', 'v.door');
        if (r < 11.1) {
          add('lift', k.to(10.4, P.lift), 1.9, 'v.lift', 'v.lift.w');
          [
            [-78, 1],
            [-52, 2],
            [-28, 3],
          ].forEach(([a, n]) => {
            if (!s.told.has(`d${n}`)) add(`knock${n}`, k.to(10.6, a * DEG), 1.3, 'v.knock', '');
          });
        } else {
          if (!this.tool.have) add('locker', k.to(12.2, P.door + 0.215), 2.1, 'v.take', 'v.take.w');
          if (!s.done.has('eels')) add('eels', k.to(15.4, P.cabin + P.half - 0.075), 1.9, 'v.feed', 'v.feed.w');
          add('window', k.to(15.7, P.window), 1.7, 'v.sit', 'v.sit.w');
          if (s.job === 5) add('bunk', k.to(14.6, P.cabin - P.half + 0.07), 1.6, 'v.sleep', 'v.sleep.w');
        }
        break;
      }
      case Z.DOCK: {
        const run = this.range.state === 'run' || this.range.state === 'ready';
        if (run) break;
        add('marit', d.to(2.0, 0, -2.4), 1.9, 'v.talk', 'Marit Sund');
        if (this.tool.have && (s.done.has('marit') || s.job === 5))
          add('start', d.to(-0.05, 0, DOCK.bench - 0.7), 2.3, 'v.start', 'v.start.w');
        if (this.tool.have && this.tool.spare < TOOL.spare * 0.6)
          add('fill', d.to(hwOf(), 0, -4.9), 1.9, 'v.fill', 'v.fill.w');
        add('up', d.to(0.4, 0, -6.7), 1.8, 'v.up', 'v.up.w');
        break;
      }
      default:
    }
    return L;
  }
  /** Those within reach and in sight, the nearest first. */
  within() {
    if (this.mode === 'title' || this.talk || this.cutting) return [];
    const all = this.spots();
    if (this.mode === 'ride' || this.sitting) return all;
    const w = this.walker,
      fx = Math.sin(w.yaw),
      fz = -Math.cos(w.yaw);
    return all
      .map((s) => {
        const dx = s.at[0] - w.p[0],
          dz = s.at[2] - w.p[2],
          d = Math.hypot(dx, dz);
        return [d, s, d < 0.9 ? 1 : (dx * fx + dz * fz) / d];
      })
      .filter(([d, s, c]) => d < s.r && c > 0.25)
      .sort((a, b) => a[0] - a[2] * 0.6 - (b[0] - b[2] * 0.6))
      .map((x) => x[1])
      .slice(0, 1);
  }
  use(id) {
    const s = this.story,
      g = this;
    if (id.startsWith('knock')) {
      s.told.add(`d${id[5]}`);
      s.run(s.neighbour(id[5]));
      return;
    }
    const go = {
      off: () =>
        g.cut(() => {
          s.arrive();
          g.toFoot('stairs');
        }),
      ride: () =>
        g.cut(() => {
          g.toRide(g.ring.marks.stairs, 5.6, 0);
          g.people.step(0, 0, [0, 0, 0]);
        }),
      hedda: () => g.startTalk(g.people.hedda, s.hedda()),
      marit: () => g.startTalk(g.people.marit, s.marit()),
      tower: () => {
        g.emit('lift');
        g.cut(() => g.toFoot('kiln'));
      },
      lift: () => {
        g.emit('lift');
        g.cut(() => g.toFoot('tower'));
      },
      dock: () => {
        g.emit('hatch');
        g.cut(() => g.toFoot('dock'));
      },
      up: () => {
        g.emit('hatch');
        g.cut(() => g.toFoot('gate'));
      },
      door: () => {
        g.door.open = !g.door.open;
        g.emit('door', { open: g.door.open });
        if (g.door.open && !s.told.has('home')) {
          s.told.add('home');
          g.emit('place', { name: 'p.cabin' });
        }
      },
      locker: () => {
        g.tool.have = true;
        g.tool.out = true;
        g.emit('take');
        g.emit('news', { text: t('n.tool') });
        if (s.job === 3) s.job = 4;
      },
      eels: () => {
        s.done.add('eels');
        g.eels = 1;
        g.emit('feed');
        g.emit('news', { text: t('n.eels') });
        s.run(
          (function* () {
            yield 2.2;
            s.point();
          })(),
        );
      },
      window: () => {
        g.sitting = true;
        g.tool.out = false;
        g.walker.yaw = headingOf(g.frames.kiln.yaw + PLAN.window);
        g.walker.pitch = 0;
        g.emit('sit');
      },
      stand: () => {
        g.sitting = false;
        g.emit('sit');
      },
      bunk: () =>
        g.cut(() => {
          g.clock = CLOCK.start;
          s.job = 5;
          g.toFoot('cabin');
          g.clock = CLOCK.start;
        }),
      start: () => {
        g.range.begin();
        g.tool.out = true;
        g.tool.charges = g.charges;
        g.tool.spare = TOOL.spare;
      },
      fill: () => {
        g.tool.spare = TOOL.spare;
        g.tool.charges = g.charges;
        g.emit('fill');
        g.emit('news', { text: t('n.full') });
      },
    }[id];
    if (go) {
      this.emit('use');
      go();
    }
  }
  startTalk(who, gen) {
    if (this.talk) return;
    this.talk = { who, k: 0 };
    this.tool.out = false;
    who.speaking = true;
    this.story.line = null;
    this.story.run(gen);
  }
  endTalk() {
    if (this.talk) this.talk.who.speaking = false;
    this.talk = null;
  }

  // ---------------------------------------------------------------- what the player presses, once a frame

  /** @param {object} c what Input.read() gives @param {Set<string>} p actions pressed since the last frame */
  control(c, p) {
    this.input = c;
    if (this.mode === 'title' || this.menu) return;
    const s = this.story;
    if (p.has('call') && s.call?.state === 'ringing') {
      s.call.state = 'on';
      this.emit('pickup');
    }
    if (s.choice) {
      for (let i = 0; i < s.choice.length; i++)
        if (p.has(`pick${i}`)) {
          s.pick = i;
          this.emit('use');
          return;
        }
    } else if (this.talk && (p.has('use') || p.has('fire') || p.has('skip'))) {
      s.skipLine();
      return;
    }
    if (p.has('use') && !this.talk) {
      const n = this.within()[0];
      if (n) {
        this.use(n.id);
        return;
      }
    }
    if (this.mode === 'ride') {
      if (p.has('camera')) {
        this.chase.far = (this.chase.far + 1) % 3;
        this.emit('tick');
      }
      if (Math.abs(c.lookX) + Math.abs(c.lookY) > 0.01)
        this.chase.look(c.lookX * FOOT.look, c.lookY * FOOT.look * 0.7);
    } else if (this.mode === 'foot' && !this.talk) {
      const k = FOOT.look * lerp(1, 0.55, this.tool.aim) * this.save.look;
      let dx = c.lookX * k,
        dy = c.lookY * k * (this.save.invert ? -1 : 1);
      if (this.sitting) {
        const h = headingOf(this.frames.kiln.yaw + PLAN.window),
          to = clamp(mod(this.walker.yaw + dx - h + Math.PI, Math.PI * 2) - Math.PI, -1.0, 1.0);
        dx = h + to - this.walker.yaw;
      }
      this.walker.look(dx, dy);
      const g = this.tool;
      if (g.have && p.has('draw') && !this.sitting) {
        g.out = !g.out;
        this.emit(g.out ? 'draw' : 'stow');
      }
      if (g.have && p.has('fire') && !g.out && !this.sitting) {
        g.out = true;
        this.emit('draw');
      }
      if (p.has('reload')) this.reload();
      if (p.has('fire')) this.trigger = 0.12;
    }
  }
  get charges() {
    return TOOL.charges + (this.story.traits.has('deep') ? 3 : 0);
  }
  reload() {
    const g = this.tool;
    if (!g.out || g.load > 0 || g.charges >= this.charges || g.spare <= 0) return;
    g.load = 1e-4;
    this.emit('reload');
  }
  /** Spends a point. */
  learn(id) {
    const s = this.story;
    if (s.points < 1 || s.traits.has(id)) return false;
    for (const k in TRAITS) {
      const i = TRAITS[k].indexOf(id);
      if (i > 0 && !s.traits.has(TRAITS[k][i - 1])) return false;
    }
    s.points--;
    s.traits.add(id);
    if (id === 'deep') this.tool.charges = this.charges;
    this.emit('learn');
    return true;
  }

  // ---------------------------------------------------------------- state, in fixed steps

  step(dt) {
    if (this.menu) return;
    this.time += dt;
    const s = this.story;
    if (this.cutting) {
      const c = this.cutting;
      c.t += dt;
      if (!c.done) {
        this.fade = clamp(c.t / 0.32);
        if (c.t >= 0.36) {
          c.done = true;
          c.t = 0;
          c.fn();
        }
      } else {
        this.fade = 1 - clamp((c.t - 0.12) / 0.55);
        if (this.fade <= 0) this.cutting = null;
      }
    }
    s.step(dt);
    if (this.mode === 'foot') this.stepFoot(dt);
    else this.stepRide(dt);
    this.eels = damp(this.eels, 0, 0.25, dt);
    if (this.mode === 'foot' && this.clock < 23.9) this.clock += dt / 900;
  }

  /** What two thumbs ask of the bike. It rolls by itself, at a pace one can steer at; GO asks for more. */
  thumbs(i) {
    const v = this.bike.v,
      brake = i.y < -0.6 ? 1 : i.brake,
      own = this.story.job === 1 && this.nearStairs() ? (v < 7 ? 0.3 : 0) : clamp((BIKE.cruise - v) * 0.12, 0, 0.62);
    return { x: i.x, gas: brake ? 0 : Math.max(i.gas, own, i.y > 0.5 ? 1 : 0), brake };
  }
  stepRide(dt) {
    const b = this.bike,
      i = this.input,
      s = this.story,
      title = this.mode === 'title';
    const c =
      this.auto || title
        ? autopilot(b, this.traffic, this.pace ?? (title ? 0.5 : 0.8), this.wish ?? (title ? 1.75 : null))
        : this.cutting
          ? { x: 0, gas: 0, brake: 0.6 }
          : this.glass
            ? this.thumbs(i)
            : { x: i.x, gas: i.gas, brake: i.brake };
    b.braking = c.brake > 0.1;
    b.gas = c.gas;
    b.traits = s.traits;
    b.step(dt, c, this.traffic.near(b.s));
    this.traffic.step(dt, b);
    this.chase.step(dt, b);
    if (title) {
      this.shot += dt;
      return;
    }
    if (b.hit) {
      this.emit('hit', b.hit);
      s.knock(b.hit.force);
    }
    this.leaf = damp(this.leaf, s.job === 1 && s.gateOk === false ? 1 : 0, 0.55, dt);
    // on the way with the box the evening goes on by itself
    if (!this.freeze && s.job === 1)
      this.clock = Math.max(this.clock, Math.min(18.2, lerp(CLOCK.start, 18.0, s.gate / CLOCK.six)));
    else if (!this.freeze) this.clock += dt / 240;
    const M = this.ring.marks;
    if (s.job === 1) {
      if (b.s > M.split - 330 && b.s < M.split - 200) this.once('o.split');
      if (b.s > M.quay - 60 && b.s < M.quay + 20) this.once('o.near');
      if (b.s > M.stairs + 45 && b.s < M.stairs + 90) this.once('o.miss');
    }
    if (b.s > M.city - 160 && b.s < M.city - 140 && !s.told.has('kilnst')) {
      s.told.add('kilnst');
      this.emit('place', { name: 'p.kiln' });
    }
    // laps, for those who go round
    const l = this.lap,
      d = this.traffic.gap(l.last, b.s);
    l.last = b.s;
    l.far += d;
    if (l.on) l.t += dt;
    else if (b.v > 1) {
      l.on = true;
      l.t = 0;
      l.far = 0;
    }
    if (l.far >= this.ring.length) {
      const best = !this.save.lap || l.t < this.save.lap;
      if (best) {
        this.save.lap = l.t;
        this.emit('save');
      }
      const m = `${Math.floor(l.t / 60)}:${(l.t % 60).toFixed(1).padStart(4, '0')}`;
      this.emit('news', { text: t(best ? 'n.lapbest' : 'n.lap', m) });
      l.t = 0;
      l.far -= this.ring.length;
    }
  }
  once(key) {
    if (!this.story.told.has(key)) this.story.run(this.story.remark(key));
  }

  stepFoot(dt) {
    const w = this.walker,
      i = this.input,
      g = this.tool,
      s = this.story,
      still = !!this.talk || this.sitting || !!this.cutting;
    this.door.k = damp(this.door.k, this.door.open ? 1 : 0, 5.5, dt);
    w.cabinOpen = this.door.k > 0.55;
    w.pace = s.traits.has('stride') ? 1.15 : 1;
    const feet = w.foot;
    w.step(dt, still ? NONE : { x: i.x, y: i.y, run: i.run && g.aim < 0.3, low: i.low });
    if (w.foot !== feet) this.emit('step', { zone: w.zone, run: w.speed > 3.6 });
    this.zone = w.zone;
    const eye = w.p;
    this.people.step(dt, this.mask(), eye);
    if (this.zone === Z.QUAY) this.traffic.step(dt, this.bike);
    this.sit = damp(this.sit, this.sitting ? 1 : 0, 3.2, dt);
    if (this.talk) {
      this.talk.k = Math.min(1, this.talk.k + dt / 0.7);
      // turn to whoever speaks
      const p = this.talk.who.p,
        to = Math.atan2(p[0] - w.p[0], -(p[2] - w.p[2]));
      w.yaw += (mod(to - w.yaw + Math.PI, Math.PI * 2) - Math.PI) * (1 - Math.exp(-5 * dt));
      w.pitch = damp(w.pitch, 0, 5, dt);
    }
    // ---- the tool
    const ready = g.out && !still,
      aim = ready && i.aim && g.load === 0;
    g.up = damp(g.up, ready ? 1 : 0, 9, dt);
    g.aim = damp(g.aim, aim ? 1 : 0, 13, dt);
    g.kick = damp(g.kick, 0, 11, dt);
    g.flash = Math.max(0, g.flash - dt * 14);
    g.cool = Math.max(0, g.cool - dt);
    this.trigger = Math.max(0, (this.trigger || 0) - dt);
    if (g.load > 0) {
      g.load += dt / (TOOL.reload * (s.traits.has('load') ? 0.68 : 1));
      if (g.load >= 1) {
        const n = Math.min(this.charges - g.charges, g.spare);
        g.charges += n;
        g.spare -= n;
        g.load = 0;
        this.emit('loaded');
      }
    }
    // tuck it in where there is no room before one
    this.wall = damp(this.wall, clamp(1 - (this.room(0.75) - 0.32) / 0.4), 10, dt);
    if (ready && g.up > 0.85 && g.load === 0 && g.cool === 0 && (this.trigger > 0 || i.fire) && this.wall < 0.6) {
      if (g.charges > 0) this.shoot();
      else {
        g.cool = 0.3;
        this.trigger = 0;
        if (g.spare > 0) this.reload();
        else {
          this.emit('empty');
          this.emit('news', { text: t('n.empty'), bad: true });
        }
      }
    }
    this.eyes.step(dt, w, g.aim > 0.5 && ready);
    if (this.zone === Z.DOCK) this.stepRange(dt);
    // the heron on the wall, seen from near enough
    if (this.zone === Z.QUAY && s.job >= 2 && !s.done.has('heron')) {
      const m = this.frames.quay.to(-41, 4.0, 7.0),
        dx = m[0] - eye[0],
        dz = m[2] - eye[2],
        d = Math.hypot(dx, dz);
      if (d < 8.5 && (dx * Math.sin(w.yaw) - dz * Math.cos(w.yaw)) / d > 0.86) {
        this.gaze = (this.gaze || 0) + dt;
        if (this.gaze > 0.9) {
          s.done.add('heron');
          this.emit('news', { text: t('n.heron') });
          this.emit('chime');
          s.run(
            (function* () {
              yield 2.4;
              s.point();
            })(),
          );
        }
      } else this.gaze = 0;
    }
  }
  /** How far it is to the next thing in the way of the tool. */
  room(max) {
    const w = this.walker,
      dx = Math.sin(w.yaw),
      dz = -Math.cos(w.yaw);
    return this.ray([w.p[0], w.p[1] + 1.3, w.p[2]], [dx, 0, dz], max);
  }
  /** Distance along a ray to a wall of the place one is in; a rough one, for the tool and its threads. */
  ray(o, d, max) {
    let best = max;
    const hit = (t0) => {
      if (t0 > 0.02 && t0 < best) best = t0;
    };
    for (const w of this.world.walls) {
      if (!(w.zones & this.zone)) continue;
      const px = o[0] - w.x,
        pz = o[2] - w.z;
      if (Math.hypot(px, pz) > max + w.hw + w.hd) continue;
      const lx = w.c * px - w.s * pz,
        lz = w.s * px + w.c * pz,
        ux = w.c * d[0] - w.s * d[2],
        uz = w.s * d[0] + w.c * d[2];
      let a = -1e9,
        b = 1e9;
      for (const [p, u, h] of [
        [lx, ux, w.hw],
        [lz, uz, w.hd],
      ]) {
        if (Math.abs(u) < 1e-6) {
          if (Math.abs(p) > h) {
            a = 1e9;
          }
          continue;
        }
        const t0 = (-h - p) / u,
          t1 = (h - p) / u;
        a = Math.max(a, Math.min(t0, t1));
        b = Math.min(b, Math.max(t0, t1));
      }
      if (a < b && a > 0) {
        const y = o[1] + d[1] * a;
        if (y > w.y0 && y < w.y1) hit(a);
      }
    }
    if (d[1] < -1e-4) hit((o[1] - this.walker.floor(o, this.zone)) / -d[1]);
    if (this.zone === Z.KILN || this.zone === Z.CABIN) {
      // the rings of the Kiln House
      const c = this.frames.kiln.to(0, 0, 0),
        px = o[0] - c[0],
        pz = o[2] - c[2],
        A = d[0] * d[0] + d[2] * d[2],
        B = px * d[0] + pz * d[2];
      for (const R of this.zone === Z.KILN ? [PLAN.wall] : [PLAN.out, PLAN.in0]) {
        const q = B * B - A * (px * px + pz * pz - R * R);
        if (q > 0 && A > 1e-6) {
          const r = Math.sqrt(q);
          hit((-B - r) / A);
          hit((-B + r) / A);
        }
      }
      if (d[1] > 1e-4) hit((c[1] + 3.05 - o[1]) / d[1]);
    }
    return best;
  }

  shoot() {
    const g = this.tool,
      w = this.walker,
      s = this.story,
      cam = this.eyes.camera(w),
      e = cam.eye;
    let d = cam.dir.slice();
    // nobody gets hurt: with a person in the way it does nothing at all
    for (const p of this.people.list) {
      if (!(p.zone & this.zone)) continue;
      const v = [p.p[0] - e[0], p.p[1] + 1.0 - e[1], p.p[2] - e[2]],
        b = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      if (b > 0 && b < 40) {
        const h = Math.hypot(v[0] - d[0] * b, v[2] - d[2] * b),
          y = Math.abs(v[1] - d[1] * b);
        if (h < 0.42 + b * 0.012 && y < 1.15) {
          g.cool = 0.35;
          this.trigger = 0;
          this.emit('safe');
          if (!this.told || this.time - this.told > 4) {
            this.told = this.time;
            this.emit('news', { text: t('n.safe') });
          }
          return;
        }
      }
    }
    const r = this.rng,
      wide =
        lerp(TOOL.spread[0], TOOL.spread[1], g.aim) * (s.traits.has('steady') ? 0.6 : 1) +
        Math.min(0.012, w.speed * 0.003);
    // on glass a thumb gets a little help
    if (this.zone === Z.DOCK && this.assist) d = this.helped(e, d);
    const a = r.next() * 6.283,
      m = Math.sqrt(r.next()) * wide,
      rx = [Math.cos(w.yaw), 0, Math.sin(w.yaw)];
    d = [d[0] + rx[0] * Math.cos(a) * m, d[1] + Math.sin(a) * m, d[2] + rx[2] * Math.cos(a) * m];
    const l = Math.hypot(...d);
    d = d.map((v) => v / l);
    g.charges--;
    g.cool = TOOL.rate;
    g.kick = 1;
    g.flash = 1;
    this.trigger = 0;
    this.eyes.kick[0] += TOOL.kick[0] * (0.7 + r.next() * 0.6);
    this.eyes.kick[1] += (r.next() - 0.5) * 2 * TOOL.kick[1];
    let to;
    if (this.zone === Z.DOCK) {
      const F = this.frames.dock,
        o = F.from(...e),
        q = F.from(e[0] + d[0], e[1] + d[1], e[2] + d[2]),
        hit = this.range.fire(o, [q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
      to = F.to(...hit.at);
    } else {
      const len = this.ray(e, d, 60);
      to = [e[0] + d[0] * len, e[1] + d[1] * len, e[2] + d[2] * len];
      if (len < 60) this.range.spark(this.frames.dock.from(...to), [0, 0, 1]);
    }
    this.range.shots.push({ to, age: 0 });
    this.emit('shot', { zone: this.zone });
  }
  /** Bends a shot towards the nearest target within a few degrees. */
  helped(e, d) {
    const F = this.frames.dock;
    let best = Math.cos(3.2 * DEG),
      out = d;
    for (const q of this.range.targets) {
      if (q.dead) continue;
      const p = F.to(q.x, q.y, q.z),
        v = [p[0] - e[0], p[1] - e[1], p[2] - e[2]],
        l = Math.hypot(...v),
        c = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l;
      if (c > best) {
        best = c;
        out = v.map((x, i) => lerp(d[i], x / l, 0.8));
      }
    }
    return out;
  }
  stepRange(dt) {
    const R = this.range,
      was = R.state;
    R.step(dt);
    for (const e of R.events.splice(0)) {
      if (e.at) e.world = this.frames.dock.to(...e.at);
      this.emit(e.kind, e);
      if (e.kind === 'wave') this.emit('news', { text: t('n.wave', e.n) });
      if (e.kind === 'clear') this.emit('news', { text: t('n.clear', e.bonus) });
    }
    if (was !== 'done' && R.state === 'done') {
      this.story.run(this.story.judged(R.score));
      R.state = 'idle';
      R.targets.length = 0;
      R.dress();
      this.tool.spare = TOOL.spare;
    }
    // whoever leaves the bench gives up the string
    if ((was === 'run' || was === 'ready') && this.frames.dock.from(...this.walker.p)[2] < -5.4) {
      R.state = 'idle';
      R.reset();
      R.dress();
    }
  }

  /** Which parts of the world are about. */
  mask() {
    if (this.mode !== 'foot') return Z.CITY | Z.QUAY;
    if (this.zone === Z.QUAY) return Z.CITY | Z.QUAY;
    if (this.zone === Z.DOCK) return Z.DOCK;
    return this.zone | (this.door.k > 0.01 ? Z.KILN | Z.CABIN : 0);
  }

  advance(dt) {
    this.left += dt;
    let n = 0;
    while (this.left >= STEP && n++ < 60) {
      this.step(STEP);
      this.left -= STEP;
    }
    if (n >= 60) this.left = 0;
  }
}
const hwOf = () => DOCK.hw - 1.1;
