#!/usr/bin/env node
// Makes every picture of the README and the documents, and public/og.jpg. Each is staged: a place, an hour, who is
// where; then the frame is drawn until it is steady. The same command always makes the same pictures.
//
//   npm run dev                              (in another terminal)
//   node tools/screenshots.cjs               all of them, into docs/images/ and public/
//   node tools/screenshots.cjs ride dock     only these
//   node tools/screenshots.cjs --list        their names
//   --out DIR  somewhere else                $URL: another address (default http://localhost:5200/)

const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { open } = require('./browser.cjs');

const args = process.argv.slice(2),
  opt = (n) => {
    const i = args.indexOf(n);
    return i < 0 ? null : args.splice(i, 2)[1];
  };
const out = opt('--out'),
  docs = out || join(__dirname, '../docs/images'),
  pub = out || join(__dirname, '../public');

/* global G, S, V, stand, ring, road, street, calm, touch */ // the page's: S its handle, G the game, V the show

/** What the stagings share. This and the functions of SHOTS run in the page. */
function words() {
  /** On foot at x, z of a place's own frame, turned by so much, looking up or down. */
  window.stand = (frame, x, z, turn, zone, up = 0) => {
    G.walker.put(frame.to(x, 0, z), Math.PI - (frame.yaw + turn), zone);
    G.walker.pitch = up;
    G.zone = zone;
  };
  /** The same in the Kiln House, which is round: metres from its axis, degrees round it. */
  window.ring = (r, deg, turn, zone, up = 0) => {
    const a = (deg * Math.PI) / 180;
    G.walker.put(S.kiln.to(r, a), Math.PI - (S.kiln.yaw + a + turn), zone);
    G.walker.pitch = up;
    G.zone = zone;
  };
  /** On the road at s, with other cars dealt out: [kind or kind:which of them, metres ahead, across, speed]. */
  window.road = (s, lat, v, clock, cars) => {
    G.chapter('ride');
    G.toRide(s, lat, v);
    G.freeze = true;
    G.clock = clock;
    Object.assign(G.story, { job: 1, gate: 26, call: null });
    G.story.threads.length = 0;
    const own = G.traffic.cars.filter((c) => c.dir > 0),
      dealt = new Set();
    own.forEach((c, i) => (c.s = G.ring.length - 400 - i * 12));
    for (const [which, ahead, across, speed] of cars) {
      const [kind, nth = 0] = which.split(':'),
        c = own.filter((q) => q.kind === kind && !dealt.has(q))[+nth];
      if (!c) continue;
      dealt.add(c);
      const lane = across < -2 ? 0 : across < 2 ? 1 : 2;
      Object.assign(c, { s: s + ahead, lat: across, lane, v: speed, want: speed, wait: 99 });
    }
    G.wish = lat;
    G.auto = true;
    S.skip(0.35);
    V.roadHour = undefined; // the lamps of this place and hour, not of where the ride began
    V.fresh = true;
  };
  /** Without the lines that come and go over the picture. */
  window.calm = () => {
    S.ui.hud.placeT = S.ui.hud.newsT = 0.01;
    S.skip(0.05);
  };
  window.touch = () => Object.assign(S.input, { touch: true, last: 'touch' });
  /** The street at speed: the staging the title of the README, the phones and the link picture share. */
  window.street = (more = []) =>
    road(1108, 1.75, 38, 17.46, [
      ['saloon', 17, -0.6, 22],
      ['cab', 9.5, 5.0, 24],
      ['van', 34, -3.4, 21],
      ['coupe', 52, 3.6, 23],
      ['saloon', 66, 0, 24],
      ['hauler', 92, 3.5, 20],
      ['van', 120, -3.5, 22],
      ...more,
    ]);
}

/** Each picture: go stages it; w, h, phone and query change the screen, to the folder. */
const SHOTS = {
  title: {
    go() {
      G.toTitle();
      S.skip(1.2);
    },
  },
  wall: {
    go() {
      road(300, 1.75, 36, 17.42, [['saloon', 26, 3.5, 24]]);
      V.photo = { eye: [9, 4.0, 3.2], aim: [-40, -26, 1.2], fov: 50 };
      calm();
      S.ui.hud.layer.style.display = 'none';
    },
  },
  ride: {
    go() {
      street([
        ['coupe', 140, 0, 23],
        ['saloon', -3, -4.4, 40],
      ]);
      calm();
    },
  },
  split: {
    go() {
      road(1436, -1.5, 30, 17.5, [
        ['saloon', 26, 0.2, 22],
        ['van', 40, 3.5, 20],
        ['coupe', 64, 0.4, 22],
        ['cab', -6, 4.2, 22],
      ]);
      calm();
    },
  },
  close: {
    go() {
      road(1452, 0, 24, 17.52, [
        ['van:2', 7.4, 3.3, 24],
        ['saloon', 44, 3.4, 22],
        ['coupe', 70, 0.4, 22],
      ]);
      calm();
    },
  },
  ramp: {
    go() {
      road(1700, 1.75, 40, 17.62, [
        ['saloon', 26, 3.5, 24],
        ['van', 60, 0, 22],
      ]);
      calm();
    },
  },
  market: {
    go() {
      G.chapter('market');
      S.skip(4.6);
      calm();
    },
  },
  night: {
    go() {
      G.chapter('dock');
      G.toFoot('stairs');
      G.clock = 18.9;
      G.story.job = 5;
      stand(S.quay, -17.0, 14.1, 0.45, 2, -0.08);
      G.tool.out = true;
      // someone on the way past, seen from the side
      const w = G.people.list.filter((p) => p.do === 'walk' && p.zone === 2)[1],
        from = S.quay.to(-14.75, 0, 15.9);
      w.p = from.slice();
      w.path = [from, S.quay.to(-17.6, 0, 9)];
      w.face = S.quay.yaw + Math.atan2(-2.9, -6.9);
      w.leg = 0;
      S.skip(0.5);
      calm();
    },
  },
  heron: {
    go() {
      G.chapter('market');
      stand(S.quay, -32.6, 8.7, -Math.PI / 2, 2, 0.1);
      G.story.done.add('heron');
      S.skip(1);
      calm();
    },
  },
  hedda: {
    go() {
      G.chapter('market');
      stand(S.quay, -7.7, 30.6, 0, 2);
      S.skip(0.2);
      G.use('hedda');
      S.skip(1.7);
      S.ui.hud.placeT = 0.01;
    },
  },
  gallery: {
    go() {
      G.chapter('home');
      ring(9.35, -15, Math.PI / 2 + 0.16, 4, -0.05);
      S.skip(1.2);
      calm();
    },
  },
  cabin: {
    go() {
      G.chapter('home');
      G.toFoot('cabin');
      ring(14.1, 26, -Math.PI / 2 - 0.02, 8, -0.05);
      G.story.done.add('eels');
      S.skip(5);
      calm();
    },
  },
  locker: {
    go() {
      G.chapter('home');
      G.toFoot('cabin');
      ring(14.6, 13, Math.PI - 0.4, 8, -0.05);
      S.skip(5);
      calm();
    },
  },
  window: {
    go() {
      G.chapter('home');
      G.toFoot('cabin');
      ring(13.2, 14, 0.22, 8, -0.02);
      S.skip(5);
      calm();
    },
  },
  dock: {
    go() {
      G.chapter('dock');
      G.story.done.add('marit');
      stand(S.dock, -0.05, -1.45, 0.02, 16, -0.02);
      G.tool.out = true;
      G.range.begin();
      S.skip(5.4);
      G.range.score = 340;
      G.walker.yaw += 0.03;
      S.skip(0.2);
      calm();
    },
  },
  marit: {
    go() {
      G.chapter('dock');
      stand(S.dock, 1.5, -3.4, 0.75, 16);
      S.skip(0.2);
      G.use('marit');
      S.skip(1.6);
      S.ui.hud.placeT = 0.01;
    },
  },
  quay: {
    go() {
      G.chapter('market');
      G.clock = 17.92;
      stand(S.quay, 20.5, 19.6, -Math.PI / 2 + 0.44, 2, -0.17);
      S.skip(1);
      calm();
    },
  },
  kit: {
    go() {
      G.chapter('dock');
      G.story.marks = 340;
      S.skip(0.2);
      S.ui.item = 'coat';
      S.ui.open('kit');
      V.kitTurn = 0.45;
    },
  },
  traits: {
    go() {
      G.chapter('dock');
      S.skip(0.2);
      G.story.points = 2;
      G.story.traits.add('top').add('steady');
      S.ui.trait = 'load';
      S.ui.open('traits');
    },
  },
  chart: {
    go() {
      G.chapter('dock');
      S.skip(0.2);
      S.ui.open('chart');
    },
  },
  phone: {
    w: 844,
    h: 390,
    phone: true,
    query: 'manual&q=medium',
    go() {
      street();
      touch();
      calm();
    },
  },
  upright: {
    w: 390,
    h: 844,
    phone: true,
    query: 'manual&q=medium',
    go() {
      street();
      touch();
      calm();
    },
  },
  og: {
    w: 1200,
    h: 630,
    to: pub,
    go() {
      street();
      calm();
      S.ui.hud.layer.style.display = 'none';
    },
  },
};

/** The source of a staging as a function expression. */
const staged = (n) => `function ${SHOTS[n].go.toString()}`;

/** Before each picture: menus shut, nobody else at the bars, the traffic moving, no blend with the last place. */
function clear() {
  S.ui.close();
  Object.assign(G, { auto: false, wish: null, freeze: false });
  V.photo = null;
  V.cutNext = true;
  S.ui.hud.layer.style.display = '';
}

(async () => {
  if (args.includes('--list')) return console.log(Object.keys(SHOTS).join(' '));
  const names = args.length ? args : Object.keys(SHOTS);
  const screens = new Map(); // one page for each kind of screen
  for (const n of names) {
    if (!SHOTS[n]) throw new Error(`no picture called ${n}`);
    const { w = 1280, h = 720, phone = false, query = 'manual&q=high' } = SHOTS[n],
      key = JSON.stringify({ w, h, phone, query });
    screens.set(key, [...(screens.get(key) || []), n]);
  }
  let wrong = 0;
  for (const [key, list] of screens) {
    const p = await open({ ...JSON.parse(key), url: process.env.URL || 'http://localhost:5200/' });
    await p.run(`(${words})()`);
    for (const n of list) {
      const t = Date.now(),
        dir = SHOTS[n].to || docs;
      const said = await p.run(`(${clear})(); (${staged(n)})(); return S.settle(16, 1 / 90)`);
      mkdirSync(dir, { recursive: true });
      await p.page.screenshot({ path: join(dir, `${n}.jpg`), type: 'jpeg', quality: 86 });
      console.log(`${n}: ${said}, ${((Date.now() - t) / 1000).toFixed(0)} s`);
    }
    for (const e of p.errors) {
      wrong++;
      console.log('  ERROR', e);
    }
    await p.close();
  }
  process.exit(wrong ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
