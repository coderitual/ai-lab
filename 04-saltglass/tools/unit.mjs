#!/usr/bin/env node
// What can be checked without a browser: shapes, how the picture's size follows the machine, the road, the bike, the
// traffic, walls, the range, the words, the whole evening from the gate of the wall to the last string of glass, and
// the rules the source keeps.
//
//   node tools/unit.mjs            everything (about half a minute)
//   node tools/unit.mjs road story only the sections named

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = join(dirname(fileURLToPath(import.meta.url)), '../src'),
  only = process.argv.slice(2);
let good = 0,
  bad = 0,
  part = '';
const ok = (what, cond, more = '') => {
  if (cond) good++;
  else {
    bad++;
    console.log(`  FAIL ${part}: ${what}${more !== '' ? ` (${more})` : ''}`);
  }
};
const near = (what, a, b, e) => ok(what, Math.abs(a - b) <= e, `${a} against ${b}`);
const sections = {};
const section = (name, fn) => (sections[name] = fn);

// ---------------------------------------------------------------- shapes

const { Mesh, unpackN } = await import('../src/engine/mesh.js');
const at = (m, i) => {
  const j = m.idx[i] * 8;
  return [m.f[j], m.f[j + 1], m.f[j + 2]];
};
function volume(m) {
  let v = 0;
  for (let i = 0; i < m.ni; i += 3) {
    const [a, b, c] = [at(m, i), at(m, i + 1), at(m, i + 2)];
    v +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
  }
  return v;
}
/** Share of corners whose normal points into the face they belong to. */
function inward(m) {
  let n = 0;
  for (let i = 0; i < m.ni; i += 3) {
    const [a, b, c] = [at(m, i), at(m, i + 1), at(m, i + 2)],
      u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...q) < 1e-10) continue;
    for (let k = 0; k < 3; k++) {
      const nn = unpackN(m.u32[m.idx[i + k] * 8 + 3]);
      if (nn[0] * q[0] + nn[1] * q[1] + nn[2] * q[2] < 0) n++;
    }
  }
  return n / m.ni;
}
section('shapes', async () => {
  const S = [
    ['box', (m) => m.box(0, 0, 0, 2, 3, 4), 24],
    ['bevelled box', (m) => m.bev(0, 0, 0, 2, 2, 2, 0.1), 7.85],
    ['cylinder', (m) => m.cyl([0, 0, 0], [0, 2, 0], 1, 1, 48), 6.27],
    ['ball', (m) => m.sphere([0, 0, 0], 1, 32, 20), 4.12],
    [
      'turned',
      (m) =>
        m.lathe(
          [
            [0.001, -1],
            [1, -1],
            [1, 1],
            [0.001, 1],
          ],
          { seg: 48 },
        ),
      6.27,
    ],
  ];
  for (const [n, fn, v] of S) {
    const m = new Mesh();
    fn(m);
    near(`${n}: volume`, volume(m), v, v * 0.03);
    ok(`${n}: normals point out`, inward(m) < 0.001, inward(m));
  }
  const { Sdf } = await import('../src/engine/sdf.js');
  const s = new Sdf()
    .use(1)
    .tint('#ff0000')
    .on(0, 1)
    .egg([0, 0, 0], [0.5, 0.5, 0.5])
    .use(2)
    .tint('#808080')
    .on(1, 2)
    .cap([0, 0, 0], [0, 1, 0], 0.2);
  const { mesh, skin } = s.build({ res: 0.03 });
  near('soft shape: volume', volume(mesh), 0.524 + 0.087, 0.03);
  ok('soft shape: normals point out', inward(mesh) < 0.02, inward(mesh));
  ok(
    'soft shape: weights add up',
    [...Array(mesh.n)].every((_, i) => skin[i * 8 + 4] + skin[i * 8 + 5] + skin[i * 8 + 6] + skin[i * 8 + 7] === 255),
  );
  ok('soft shape: a bone for every corner', skin.length === mesh.n * 8);
  let mixed = 0;
  for (let i = 0; i < mesh.ni; i += 3) {
    const l = [0, 1, 2].map((k) => mesh.u8[mesh.idx[i + k] * 32 + 28]);
    if (l[0] !== l[1] || l[1] !== l[2]) mixed++;
  }
  ok('soft shape: no face of two materials', mixed === 0, mixed);
});

// ---------------------------------------------------------------- keeping the picture moving

const { Governor } = await import('../src/engine/Governor.js');
/**
 * Plays a made-up machine for some seconds: cpu and gpu are the milliseconds a full picture takes of each, cap the
 * most pictures a second it shows; at(t) may change it on the way. Says where the picture ended and how often it moved.
 */
function machine(m, secs, at) {
  let size = 1;
  const R = { lite: 0, resize: (w, h, k) => (size = k) },
    gov = new Governor(R),
    moves = [];
  let t = 0,
    shown = 0,
    worst = 0;
  gov.apply(1, 1);
  while (t < secs) {
    const { cpu, gpu, cap = 60, wait = 0 } = { ...m, ...at?.(t, shown) },
      noise = 1 + 0.06 * Math.sin(shown * 1.7) * Math.sin(shown * 0.31),
      work = Math.max(cpu, gpu * size * size * [1, 0.72, 0.5][R.lite] * noise) / 1000,
      dt = Math.max(work, 1 / cap) + wait;
    t += dt;
    shown++;
    if (gov.step(dt, false)) {
      gov.apply(1, 1);
      moves.push(+t.toFixed(1));
      worst = Math.max(worst, gov.i);
    }
  }
  return { i: gov.i, fps: gov.fps, moves, worst, last: moves[moves.length - 1] || 0 };
}
section('pace', () => {
  const say = (r) => `step ${r.i}, ${r.fps.toFixed(0)} a second, moved at ${r.moves.join(' ')}`;
  let r = machine({ cpu: 4, gpu: 9 }, 300);
  ok('a fast machine keeps the full picture', r.i === 0 && !r.moves.length, say(r));
  r = machine({ cpu: 5, gpu: 27 }, 300);
  ok('a slower one finds a size that moves', r.fps >= 45 && r.i > 0 && r.i < 5, say(r));
  ok('and stays with it', r.moves.length < 8 && r.last < 90, say(r));
  r = machine({ cpu: 5, gpu: 9, cap: 30 }, 300);
  ok('a phone that saves power keeps the full picture', r.i === 0 && r.last < 8, say(r));
  r = machine({ cpu: 5, gpu: 9 }, 120, (t) => (t < 60 ? { cap: 30 } : {}));
  ok('also when it stops saving', r.i === 0 && r.fps > 57, say(r));
  r = machine({ cpu: 5, gpu: 48, cap: 30 }, 300);
  ok('a slow one that saves power draws what fits into its pace', r.fps > 28 && r.i > 0 && r.i < 6, say(r));
  r = machine({ cpu: 28, gpu: 9 }, 300);
  ok('where the processor is what is slow, the picture stays', r.i === 0 && r.last < 8, say(r));
  r = machine({ cpu: 5, gpu: 700 }, 60);
  ok('a very slow machine gets the least soon', r.i === 7 && r.last < 25, say(r));
  r = machine({ cpu: 4, gpu: 9 }, 120, (t, n) => (n % 600 === 599 ? { wait: 1.6 } : {}));
  ok('a hitch now and then changes nothing', !r.moves.length, say(r));
  r = machine({ cpu: 5, gpu: 12 }, 300, (t) => (t > 100 && t < 130 ? { gpu: 40 } : {}));
  ok('some time after a heavy place the full picture comes back', r.fps > 57 && r.i === 0, say(r));
  r = machine({ cpu: 5, gpu: 39 }, 1200);
  ok('what is too much is tried again, but seldom', r.moves.length > 2 && r.moves.length < 16, say(r));
});

// ---------------------------------------------------------------- the road

const { Ring } = await import('../src/game/ring.js');
const { LANE, TWIN } = await import('../src/assets/lanes.js');
section('road', () => {
  const r = new Ring(),
    L = r.length;
  near('length', L, 2747.7, 1);
  const M = r.marks,
    order = ['start', 'gateA', 'curve', 'city', 'split', 'ramp', 'quay', 'stairs', 'rise', 'back'];
  ok(
    'places in order',
    order.every((k, i) => !i || M[k] > M[order[i - 1]]),
    JSON.stringify(M),
  );
  let jump = 0,
    k = 0,
    g = 0,
    err = 0;
  for (let s = 0; s < L; s += 1) {
    const a = r.point(s, 0),
      b = r.point(s + 1, 0),
      d = Math.hypot(b[0] - a[0], b[2] - a[2]);
    jump = Math.max(jump, Math.abs(d - 1));
    const e = r.at(s, {});
    k = Math.max(k, Math.abs(e.k));
    g = Math.max(g, Math.abs(e.g));
  }
  ok('closed and even', jump < 0.03, jump);
  ok('tightest bend over 45 m', 1 / k > 45, 1 / k);
  ok('steepest under 4 %', g < 0.04, g);
  for (let s = 5; s < L; s += 37)
    for (const lat of [-5, 0, 6]) {
      const p = r.point(s, lat),
        q = r.find(p[0], p[2]);
      err = Math.max(err, Math.abs(q.lat - lat), Math.abs(((q.s - s + L * 1.5) % L) - L / 2));
    }
  ok('a place on it is found again', err < 0.25, err);
  {
    const f = M.split - 60,
      a = r.point(f, -TWIN),
      b = r.other(f + 0.01, -TWIN),
      h = r.at(f, {}).h,
      k = r.atOther(f + 90, {});
    ok(
      'the other carriageway leaves ours without a kink',
      Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05 && Math.abs(h - k.h) < 1e-6,
    );
    let step = 0;
    for (let s = f - 5; s < M.split + 110; s++)
      step = Math.max(step, Math.abs(r.other(s, -TWIN)[1] - r.other(s + 1, -TWIN)[1]));
    ok('and without a step', step < 0.05, step);
  }
  for (let s = 0; s < L; s += 5) {
    const w = r.width(s);
    if (!(w.r - w.l > 9.9 && w.r - w.l < 13.6)) {
      ok('width', false, `${s}: ${w.l} ${w.r}`);
      break;
    }
  }
  ok('two lanes after the split, three before', r.width(M.split - 60).l < -6 && r.width(M.split + 80).l > -3);
  ok('lanes', LANE === 3.5 && TWIN === 17.2);
});

// ---------------------------------------------------------------- the bike and the cars

const { Bike } = await import('../src/game/Bike.js'),
  { Traffic } = await import('../src/game/Traffic.js'),
  { autopilot } = await import('../src/game/autopilot.js'),
  { Rng } = await import('../src/engine/rng.js');
section('bike', () => {
  const r = new Ring(),
    H = 1 / 120,
    go = (b, c, T) => {
      for (let t = 0; t < T; t += H) b.step(H, c, []);
    };
  const b = new Bike(r);
  b.reset(1000, 0, 0);
  let t = 0;
  while (b.v < 100 / 3.6 && t < 20) {
    b.step(H, { x: 0, gas: 1, brake: 0 }, []);
    t += H;
  }
  near('0 to 100 km/h, s', t, 2.78, 0.1);
  b.reset(0, 0, 40);
  go(b, { x: 0, gas: 1, brake: 0 }, 30);
  near('top speed, km/h', b.v * 3.6, 194, 3);
  b.traits = new Set(['top']);
  go(b, { x: 0, gas: 1, brake: 0 }, 30);
  near('top speed with Slipstream, km/h', b.v * 3.6, 206, 3);
  b.traits = null;
  b.reset(1000, 0, 100 / 3.6);
  let d = 0;
  while (b.v > 0.1) {
    b.step(H, { x: 0, gas: 0, brake: 1 }, []);
    d += b.v * H;
  }
  ok('stops from 100 in under 31 m', d < 31 && d > 22, d);
  let out = 0,
    nan = 0;
  for (const x of [-1, 1]) {
    b.reset(0, 0, 45);
    for (t = 0; t < 40; t += H) {
      b.step(H, { x, gas: 1, brake: 0 }, []);
      const w = r.width(b.s);
      if (b.lat < w.l || b.lat > w.r) out++;
      if (![b.s, b.lat, b.v, b.lean, ...b.p].every(Number.isFinite)) nan++;
    }
  }
  ok('the kerbs hold', out === 0, out);
  ok('numbers stay numbers', nan === 0);
  b.reset(1000, 0, 40);
  let hit = null;
  const o = { s: 1030, lat: 0, L: 4.7, W: 1.9, v: 10, dir: 1 };
  for (t = 0; t < 3 && !hit; t += H) {
    b.step(H, { x: 0, gas: 1, brake: 0 }, [o]);
    o.s += o.v * H;
    hit = b.hit;
  }
  ok('runs into the back of a car', hit && hit.kind === 'rear' && hit.force > 20 && b.v < 12, JSON.stringify(hit));
});
section('traffic', () => {
  const r = new Ring(),
    H = 1 / 120;
  let over = 0,
    touches = 0,
    slowest = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const b = new Bike(r),
      T = new Traffic(r, new Rng(seed), 1);
    b.reset(8, 1.75, 15);
    T.scatter(8);
    let t = 0,
      far = 0,
      last = 8;
    while (far < r.length && t < 300) {
      const c = autopilot(b, T, 0.9);
      b.step(H, c, T.near(b.s));
      T.step(H, b);
      t += H;
      far += T.gap(last, b.s);
      last = b.s;
      if (b.hit) touches++;
      if (t > 5 && Math.floor(t * 120) % 60 === 0) {
        const own = T.cars.filter((q) => q.dir > 0);
        for (const p of own)
          for (const q of own)
            if (
              p.i < q.i &&
              Math.abs(T.gap(p.s, q.s)) < (p.L + q.L) / 2 - 0.6 &&
              Math.abs(p.lat - q.lat) < (p.W + q.W) / 2 - 0.3
            )
              over++;
      }
    }
    slowest = Math.max(slowest, t);
  }
  ok('a lap in traffic takes under two and a half minutes', slowest < 150, slowest);
  ok('few touches', touches <= 24, touches);
  ok('cars do not drive through each other', over <= 6, over);
});

// ---------------------------------------------------------------- two thumbs on glass

section('thumbs', async () => {
  const { makeGame } = await import('./stand-in.mjs'),
    H = 1 / 120,
    none = { x: 0, y: 0, lookX: 0, lookY: 0, gas: 0, brake: 0 };
  /** Rides for some seconds with the same wishes; steered: past the others, as the courier would. */
  const ride = (g, secs, wish = {}, steered = false) => {
    for (let t = 0; t < secs && !g.story.gateOk; t += H) {
      g.control({ ...none, ...wish, ...(steered ? { x: autopilot(g.bike, g.traffic, 0.8).x } : {}) }, new Set());
      g.step(H);
    }
    return g.bike.v * 3.6;
  };
  const g = makeGame();
  g.chapter('ride');
  g.glass = true;
  ride(g, 60, {}, true);
  ok(
    'the gate can be made without GO',
    g.story.gateOk === true,
    `${g.story.gate.toFixed(1)} s of ${g.story.gateLimit}`,
  );
  g.chapter('ride');
  g.traffic.cars.length = 0;
  g.story.job = 5; // for pleasure: no gate, no stairs to stop at
  const own = ride(g, 14);
  ok('left alone it holds a pace one can steer at', own > 104 && own < 116, own);
  const go = ride(g, 4, { gas: 1 });
  ok('GO asks for more', go > own + 25, go);
  ok('and letting go comes back', ride(g, 9) < 120, g.bike.v * 3.6);
  ok('a thumb pulled down brakes', ride(g, 3, { y: -1 }) < 20, g.bike.v * 3.6);
});

// ---------------------------------------------------------------- the range

const { Range } = await import('../src/game/Range.js');
section('range', () => {
  const R = new Range(new Rng(3)),
    H = 1 / 120,
    aim = (t) => {
      const o = [0, 1.66, -1.2],
        c = [t.x + Math.sin(t.a * 1.3) * t.sway, t.y + (1 - t.drop) * 2.6, t.z],
        d = c.map((v, i) => v - o[i]),
        l = Math.hypot(...d);
      return R.fire(
        o,
        d.map((v) => v / l),
      );
    };
  R.dress();
  ok('floats hang about before', R.targets.length === 6);
  R.begin();
  for (let t = 0; t < 3.4; t += H) R.step(H);
  ok('starts after the count', R.state === 'run' && R.wave === 1);
  let shots = 0;
  for (let t = 0; t < 60 && R.state === 'run'; t += H) {
    R.step(H);
    if (Math.floor(t * 120) % 48 === 0) {
      const q = R.targets.find((x) => !x.dead);
      if (q) {
        aim(q);
        shots++;
      }
    }
  }
  ok('three strings end it', R.state === 'done' && R.wave === 3, `${R.state} ${R.wave}`);
  ok('every aimed shot hits', R.hits === 15 && shots === 15, `${R.hits}/${shots}`);
  ok('a clean course is worth over 2000', R.score > 2000, R.score);
  const Q = new Range(new Rng(3));
  Q.begin();
  for (let t = 0; t < 80; t += H) Q.step(H);
  ok('left alone it ends by itself with nothing', Q.state === 'done' && Q.score === 0, `${Q.state} ${Q.score}`);
  Q.reset();
  Q.hang(0, 10, 'float', 0);
  Q.fire([0, 1.6, 0], [0.9, 0, 0.436]);
  ok('a miss is a miss', Q.hits === 0 && Q.streak === 0);
});

// ---------------------------------------------------------------- words

const text = await import('../src/game/text.js');
section('words', () => {
  ok('nothing said in Polish only', text.missing().length === 0, text.missing());
  const same = ['name', 'p.cabin', 'v.door', 'Odile', 'Hedda', 'Marit Sund', 'Tern', 'i.tool', 'i.bike'];
  ok(
    'all of it said in Polish',
    text.untranslated().every((k) => same.includes(k)),
    text.untranslated().filter((k) => !same.includes(k)),
  );
  const all = files(src)
      .map((f) => readFileSync(f, 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''))
      .join('\n'),
    used = new Set([...all.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]));
  for (const k of used) if (text.t(k) === k && k !== 'Tern') ok(`"${k}" has words`, false);
  text.setLanguage('pl');
  ok('Polish letters', /[ąćęłńóśźż]/.test(text.t('blurb')) && text.t('n.box', 80).includes('80'));
  text.setLanguage('en');
  ok('no long dashes', !/\u2014/.test(readFileSync(join(src, 'game/text.js'), 'utf8')));
});

// ---------------------------------------------------------------- walls

section('walls', async () => {
  const { makeWorld } = await import('./stand-in.mjs'),
    { Walker } = await import('../src/game/Walker.js'),
    { quayFrame, SPOT } = await import('../src/assets/quay.js'),
    { kilnFrame, PLAN } = await import('../src/assets/kilnhouse.js'),
    { dockFrame, DOCK } = await import('../src/assets/dock.js'),
    { Z } = await import('../src/assets/World.js');
  const { ring, world } = makeWorld(),
    F = { quay: quayFrame(ring), kiln: kilnFrame(ring), dock: dockFrame(ring) },
    w = new Walker(world, F),
    H = 1 / 120;
  /** Can one get from a to b on foot? Tries every way on a grid of half metres. */
  const reach = (zone, from, to, r) => {
    const key = (p) => `${Math.round(p[0] * 2)},${Math.round(p[2] * 2)}`,
      seen = new Set([key(from)]),
      q = [from];
    while (q.length && seen.size < 60000) {
      const p = q.shift();
      if (Math.hypot(p[0] - to[0], p[2] - to[2]) < r) return true;
      for (const [dx, dz] of [
        [0.5, 0],
        [-0.5, 0],
        [0, 0.5],
        [0, -0.5],
      ]) {
        const n = [p[0] + dx, p[1], p[2] + dz];
        w.zone = zone;
        w.collide(n);
        if (Math.hypot(n[0] - p[0] - dx, n[2] - p[2] - dz) > 0.2) continue;
        const k = key(n);
        if (!seen.has(k)) {
          seen.add(k);
          q.push(n);
        }
      }
    }
    return false;
  };
  const Q = F.quay,
    stairs = Q.to(0, 0, 2);
  for (const [n, s] of [
    ['Hedda', SPOT.hedda],
    ['the Kiln House', SPOT.kilnDoor],
    ['the dry dock', SPOT.dockDoor],
    ['the painted heron', [-38, 7]],
    ['the far bank', [20, 28]],
  ])
    ok(`from the stairs to ${n}`, reach(Z.QUAY, stairs, Q.to(s[0], 0, s[1]), 1.6));
  const K = F.kiln,
    a = K.to(9.75, (-103 * Math.PI) / 180),
    home = K.to(13.5, PLAN.cabin);
  w.cabinOpen = false;
  ok('14\u00b706 is shut', !reach(Z.KILN, a, home, 1));
  w.cabinOpen = true;
  w.zone = Z.KILN;
  ok('and opens', reach2());
  w.cabinOpen = false;
  function reach2() {
    w.put(K.to(10.2, PLAN.door), 0, Z.KILN);
    for (let i = 0; i < 600; i++) {
      const n = [w.p[0] + (home[0] - w.p[0]) * 0.02, w.p[1], w.p[2] + (home[2] - w.p[2]) * 0.02];
      w.collide(n);
      w.p = n;
    }
    return w.zone === Z.CABIN;
  }
  const D = F.dock;
  ok('from the hatch to the bench', reach(Z.DOCK, D.to(0.3, 0, -5.9), D.to(-0.05, 0, -1.2), 0.8));
  ok('nobody walks out over the water', !reach(Z.DOCK, D.to(0.3, 0, -5.9), D.to(0, 0, 6), 1));
  // a drunkard's walk: ten minutes in each place, and always inside it
  const r = new Rng(5);
  let lost = 0,
    wet = 0;
  for (const [zone, p] of [
    [Z.QUAY, stairs],
    [Z.KILN, a],
    [Z.CABIN, home],
    [Z.DOCK, D.to(0.3, 0, -5.9)],
  ]) {
    w.put(p, 0, zone);
    for (let t = 0; t < 72000; t++) {
      if (t % 90 === 0) {
        w.yaw += r.range(-2, 2);
        w.c = { x: r.range(-1, 1), y: r.range(-0.4, 1), run: r.chance(0.5), low: false };
      }
      w.step(H, w.c);
      if (zone === Z.QUAY) {
        const q = Q.from(...w.p);
        if (q[0] < -41 || q[0] > 44 || q[2] < 0 || q[2] > 36) lost++;
        if (q[2] > 21.7 && q[2] < 25.9 && ![-14, 12].some((x) => Math.abs(q[0] - x) < 2)) wet++;
      } else if (zone === Z.DOCK) {
        const q = D.from(...w.p);
        if (Math.abs(q[0]) > DOCK.hw || q[2] > 0.3 || q[2] < DOCK.back) lost++;
      } else {
        const [R, A] = K.from(...w.p);
        if (R < PLAN.rail || R > PLAN.out || A < PLAN.back - 0.01 || A > PLAN.end + 0.01) lost++;
      }
    }
  }
  ok('ten minutes of stumbling stays inside', lost === 0, lost);
  ok('and out of the canal', wet === 0, wet);
});

// ---------------------------------------------------------------- nothing stands in the road

section('clear', async () => {
  const { makeWorld } = await import('./stand-in.mjs'),
    { ring, world } = makeWorld(9, true),
    C = 2,
    B = 24,
    cells = new Map(),
    big = new Set(),
    key = (x, z, c) => Math.floor(x / c) * 100003 + Math.floor(z / c);
  const put = (p, own, s) => {
    const k = key(p[0], p[2], C);
    if (!cells.has(k)) cells.set(k, [own, s]);
    big.add(key(p[0], p[2], B));
  };
  for (let s = 0; s < ring.length; s++) {
    const e = ring.edge(s);
    for (let l = e.l + 0.6; l < e.r - 0.6; l++) put(ring.point(s, l), true, s);
    if (s < ring.marks.split + 116) for (let l = -5.8; l < 5.7; l++) put(ring.other(s, l - TWIN), false, s);
  }
  const hits = new Map(),
    F = {};
  for (const q of world.sinks.values()) {
    if (q.surf === 'road' || q.surf === 'water' || q.zones > 2) continue;
    for (let i = 0; i < q.mesh.ni; i += 3) {
      const [a, b, c] = [at(q.mesh, i), at(q.mesh, i + 1), at(q.mesh, i + 2)],
        lo = [0, 1, 2].map((k) => Math.min(a[k], b[k], c[k])),
        hi = [0, 1, 2].map((k) => Math.max(a[k], b[k], c[k]));
      if (hi[1] < 2.4 || lo[1] > 23) continue;
      let some = false;
      for (let x = lo[0]; !some; x += B) {
        for (let z = lo[2]; !some; z += B) {
          some = big.has(key(Math.min(x, hi[0]), Math.min(z, hi[2]), B));
          if (z >= hi[2]) break;
        }
        if (x >= hi[0]) break;
      }
      if (!some) continue;
      const n = Math.min(300, Math.max(1, Math.ceil(Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 0.6)));
      for (let u = 0; u <= n; u++)
        for (let v = 0; v <= n - u; v++) {
          const f = u / n,
            g = v / n,
            h = 1 - f - g,
            x = a[0] * f + b[0] * g + c[0] * h,
            z = a[2] * f + b[2] * g + c[2] * h,
            on = cells.get(key(x, z, C));
          if (!on) continue;
          const [own, s0] = on,
            y = a[1] * f + b[1] * g + c[1] * h;
          let s, lat, deck;
          if (own) {
            ({ s, lat } = ring.find(x, z, s0));
            const e = ring.edge(s);
            if (lat < e.l + 0.55 || lat > e.r - 0.6) continue;
            deck = ring.point(s, lat)[1];
          } else {
            ring.atOther(s0, F);
            const dx = x - F.x,
              dz = z - F.z;
            s = s0 + dx * F.fx + dz * F.fz;
            lat = dx * F.rx + dz * F.rz;
            if (lat < -TWIN - 5.8 || lat > -TWIN + 5.7) continue;
            deck = ring.other(s, lat)[1];
          }
          if (y - deck > 0.25 && y - deck < 4.4) {
            const k = `${own ? 'ours' : 'the other'} near ${Math.round(s / 10) * 10} m`;
            hits.set(k, (hits.get(k) || 0) + 1);
          }
        }
    }
  }
  ok(
    'both carriageways are clear of walls and posts',
    hits.size === 0,
    [...hits].map(([k, n]) => `${k}: ${n}`).join(', '),
  );
});

// ---------------------------------------------------------------- the whole evening

section('story', async () => {
  const { makeGame } = await import('./stand-in.mjs'),
    { Z } = await import('../src/assets/World.js'),
    H = 1 / 120;
  /** Plays it from the first metre to the end card, only by what a player can do. */
  const play = () => {
    const g = makeGame(),
      s = g.story,
      seen = [],
      none = { x: 0, y: 0, lookX: 0, lookY: 0, gas: 0, brake: 0 },
      press = (a, c = none) => g.control(c, new Set(a ? [a] : [])),
      pass = (T, fn) => {
        for (let t = 0; t < T; t += H) {
          g.step(H);
          if (fn && fn()) return true;
        }
        return false;
      };
    const read = () => {
      for (const e of g.events.splice(0))
        if (['paid', 'take', 'point', 'end', 'done', 'gate', 'learn'].includes(e.kind)) seen.push(e.kind);
    };
    const talk = (T = 90) =>
      pass(T, () => {
        if (s.choice) press('pick0');
        return !g.talk && !g.cutting;
      });
    const aimAt = (p) => {
      const w = g.walker,
        dx = p[0] - w.p[0],
        dy = p[1] - (w.p[1] + 1.68),
        dz = p[2] - w.p[2];
      w.yaw = Math.atan2(dx, -dz);
      w.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    };
    const standAt = (id) => {
      const q = g.spots().find((x) => x.id === id);
      if (!q) return false;
      const w = g.walker;
      w.p = [q.at[0], w.p[1], q.at[2]];
      w.collide(w.p);
      aimAt(q.at);
      g.step(H);
      return g.within()[0]?.id === id;
    };
    ok('starts at the title', g.mode === 'title');
    pass(3);
    g.chapter('ride');
    ok('the ride begins', g.mode === 'ride' && s.job === 1 && g.bike.v > 5);
    g.auto = true;
    g.pace = 0.9;
    ok(
      'Odile rings',
      pass(6, () => s.call?.state === 'ringing'),
    );
    press('call');
    ok('and is answered', s.call.state === 'on');
    ok(
      'reaches the stairs',
      pass(200, () => g.toStairs() < 40),
    );
    g.auto = false;
    g.input = { ...none, brake: 1 };
    pass(6, () => g.within()[0]?.id === 'off');
    read();
    ok('can get off', g.within()[0]?.id === 'off');
    press('use');
    g.input = none;
    pass(2);
    ok('stands in the market', g.mode === 'foot' && g.zone === Z.QUAY && s.job === 2, `${g.mode} ${g.zone} ${s.job}`);
    ok('the gate was made', s.gateOk === true, s.gate);
    ok('stands before Hedda', standAt('hedda'));
    press('use');
    ok('talks', !!g.talk);
    ok('hears her out', talk());
    read();
    ok(
      'is paid and sent home',
      s.job === 3 && !s.carrying && s.marks > 200 && s.points === 1,
      `${s.job} ${s.marks} ${s.points}`,
    );
    aimAt(g.frames.quay.to(-41, 4, 7));
    g.walker.p = g.frames.quay.to(-36, 0, 7);
    aimAt(g.frames.quay.to(-41, 4, 7));
    pass(5);
    ok('sees the heron', s.done.has('heron') && s.points === 2, s.points);
    ok('at the Kiln House', standAt('tower'));
    press('use');
    pass(2);
    ok('goes in', g.zone === Z.KILN, g.zone);
    ok('at the door', standAt('door'));
    press('use');
    pass(1.5);
    ok('opens it', g.door.k > 0.9);
    const K = g.frames.kiln;
    g.walker.put(K.to(12.3, 0.105), 0, Z.CABIN);
    g.zone = Z.CABIN;
    pass(0.1);
    ok('feeds the eels', standAt('eels'));
    press('use');
    pass(3);
    ok('takes the tool', standAt('locker'));
    press('use');
    ok('has it', g.tool.have && s.job === 4);
    ok('sits by the window', standAt('window'));
    press('use');
    ok('sits', g.sitting);
    pass(1);
    press('use');
    ok('gets up', !g.sitting);
    read();
    g.walker.put(K.to(10, (-108 * Math.PI) / 180), 0, Z.KILN);
    g.zone = Z.KILN;
    ok('at the lift', standAt('lift'));
    press('use');
    pass(2);
    ok('back in the market', g.zone === Z.QUAY);
    ok('at the dock', standAt('dock'));
    press('use');
    pass(2);
    ok('goes down', g.zone === Z.DOCK);
    ok('stands before Marit', standAt('marit'));
    press('use');
    ok('hears her out', talk());
    ok('may start', s.done.has('marit'));
    ok('at the bench', standAt('start'));
    press('use');
    const F = g.frames.dock;
    g.walker.p = F.to(-0.05, 0, -1.2);
    let n = 0;
    ok(
      'shoots three strings',
      pass(80, () => {
        if (++n % 40 === 0 && g.range.state === 'run') {
          const q = g.range.targets.find((x) => !x.dead && x.drop > 0.95);
          if (q) {
            aimAt(F.to(q.x + Math.sin(q.a * 1.3) * q.sway, q.y, q.z));
            press('fire');
          }
        }
        return s.job === 5;
      }),
    );
    pass(20);
    read();
    ok('the evening ends', s.over && s.glass > 600, s.glass);
    ok(
      'things that happened',
      ['paid', 'take', 'done', 'end'].every((k) => seen.includes(k)),
      seen.join(' '),
    );
    ok('learns a trait', s.points > 0 && g.learn('top') && s.traits.has('top') && !g.learn('soft'), s.points);
    s.over = false;
    g.walker.put(F.to(0.4, 0, -6.2), 0, Z.DOCK);
    ok('at the hatch', standAt('up'));
    press('use');
    pass(2);
    ok('at the bike', standAt('ride'));
    press('use');
    pass(2);
    ok('rides again', g.mode === 'ride' && g.bike.v < 3);
    return [g.time, s.marks, s.glass, s.box, g.clock, g.bike.s, g.traffic.cars.reduce((a, c) => a + c.s, 0)]
      .map((v) => v.toFixed(6))
      .join(' ');
  };
  const a = play(),
    b = play();
  ok('the same evening twice', a === b, `${a} | ${b}`);
  // nobody can be shot at
  const g = makeGame();
  g.chapter('dock');
  g.tool.have = g.tool.out = true;
  const w = g.walker,
    p = g.people.marit.p;
  w.p = [p[0] + 1.6, w.p[1], p[2]];
  w.yaw = Math.atan2(p[0] - w.p[0], -(p[2] - w.p[2]));
  w.pitch = -0.2;
  for (let i = 0; i < 200; i++) g.step(H);
  const had = g.tool.charges;
  g.wall = 0;
  g.tool.up = 1;
  g.trigger = 0.1;
  g.shoot();
  ok('the tool will not fire at people', g.tool.charges === had && g.events.some((e) => e.kind === 'safe'));
});

// ---------------------------------------------------------------- the rules of the source

function files(d) {
  return readdirSync(d).flatMap((n) => {
    const f = join(d, n);
    return statSync(f).isDirectory() ? files(f) : f.endsWith('.js') ? [f] : [];
  });
}
section('source', async () => {
  const layer = (f) => relative(src, f).split('/')[0];
  for (const f of files(src)) {
    const s = readFileSync(f, 'utf8'),
      n = relative(src, f),
      code = s.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
    if (layer(f) === 'engine') ok(`${n} knows nothing of the game`, !/from '\.\.\/(assets|game)/.test(s));
    if (layer(f) === 'assets') ok(`${n} does not reach into the game`, !/from '\.\.\/game/.test(s));
    ok(`${n}: no dice of its own`, !/Math\.random/.test(code));
    if (/\b(Date\.now|performance\.now|new Date)\b/.test(code))
      ok(
        `${n}: no clock of its own`,
        ['main.js', 'model.js', 'engine/Input.js'].includes(n) || n.endsWith('.view.js'),
      );
    ok(`${n}: nothing fetched`, !/\bfetch\(|XMLHttpRequest|https?:\/\/(?!www\.w3\.org)/.test(code));
    ok(`${n}: no long dashes`, !/\u2014/.test(s));
  }
  const { bundle } = await import('./build.mjs'),
    js = bundle();
  ok('the build has no imports left', !/^\s*(import|export)\b/m.test(js.replace(/`[\s\S]*?`/g, '')));
  let parses = true;
  try {
    new Function(js);
  } catch (e) {
    parses = e.message;
  }
  ok('the build parses', parses === true, parses);
  ok('the build stays under 700 KB', js.length < 700 * 1024, js.length);
});

// ---------------------------------------------------------------- the documents

section('docs', async () => {
  const { stale, TABLES } = await import('./tables.mjs'),
    old = stale();
  for (const name in TABLES)
    ok(`the table "${name}" of spec.md is what the source says (node tools/tables.mjs)`, !old.includes(name));
  const docs = join(src, '../docs'),
    pages = readdirSync(docs).filter((f) => f.endsWith('.md')),
    all = [...pages.map((f) => join(docs, f)), join(src, '../README.md')];
  for (const f of all) {
    const text = readFileSync(f, 'utf8'),
      name = relative(join(src, '..'), f);
    for (const [, to] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g))
      if (!/^https?:/.test(to)) ok(`${name}: ${to} is there`, existsSync(join(dirname(f), to)));
    ok(`${name}: no long dashes`, !/\u2014/.test(text));
  }
});

for (const n in sections) {
  if (only.length && !only.includes(n)) continue;
  part = n;
  const g = good,
    t = Date.now();
  await sections[n]();
  console.log(`${n}: ${good - g} checks, ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
console.log(bad ? `${bad} failed, ${good} passed` : `all ${good} passed`);
process.exit(bad ? 1 : 0);
