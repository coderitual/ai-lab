#!/usr/bin/env node
// Listens to the game with numbers: renders its sound offline, with the game's own code, and measures level, peak and
// brightness. Every sound must be there, none may clip, the motor must climb with the speed, and off must be off.
//
//   npm run build && npm run preview     (in another terminal)
//   node tools/soundtest.cjs             $URL: another address

const { open } = require('./browser.cjs');
/* global G, S */ // functions given to run() run in the page: S is its handle, G the game

(async () => {
  const p = await open({ w: 320, h: 180 });
  let good = 0,
    bad = 0;
  const ok = (what, cond, more = '') => {
    if (cond) good++;
    else {
      bad++;
      console.log(`  FAIL ${what} (${more})`);
    }
  };
  await p.run(() => {
    /** Renders secs of sound; at(t) is called every 1/20 s and may change the game or send events. */
    window.listen = async (secs, [sound, music], at) => {
      const rate = 44100,
        c = new OfflineAudioContext(2, rate * secs, rate),
        s = new S.sound.constructor({ sound, music });
      s.build(c);
      s.on = true;
      for (let t = 0; t < secs - 0.02; t += 0.05)
        c.suspend(t).then(() => {
          s.hear(at?.(t, s) || [], G);
          s.frame(G);
          c.resume();
        });
      const b = await c.startRendering(),
        x = b.getChannelData(0),
        y = b.getChannelData(1),
        from = Math.floor(rate * 0.4); // after the swells have opened
      let power = 0,
        change = 0,
        peak = 0,
        nan = 0;
      for (let i = from; i < x.length; i++) {
        const v = (x[i] + y[i]) / 2;
        if (!Number.isFinite(v)) nan++;
        power += v * v;
        change += (v - (x[i - 1] + y[i - 1]) / 2) ** 2;
        peak = Math.max(peak, Math.abs(x[i]), Math.abs(y[i]));
      }
      const db = 10 * Math.log10(power / (x.length - from) + 1e-12),
        bright = (Math.sqrt(change / (power + 1e-12)) * rate) / (2 * Math.PI);
      return { db, peak, bright, nan };
    };
  });
  const listen = (secs, vol, setup, at = 'null') =>
    p.page.evaluate(
      `(async () => { const S = window.__saltglass, G = S.game; ${setup}; return listen(${secs}, ${JSON.stringify(vol)}, ${at}); })()`,
    );
  const say = (n, r) =>
    console.log(
      `  ${n.padEnd(22)} ${r.db.toFixed(1).padStart(6)} dB  peak ${r.peak.toFixed(2)}  ${Math.round(r.bright)} Hz`,
    );

  console.log('the ride');
  const ride = [];
  for (const v of [2, 15, 30, 50]) {
    const r = await listen(
      2,
      [1, 0],
      `G.chapter('ride'); G.story.threads.length = 0; G.bike.v = ${v}; G.bike.gas = 1`,
    );
    say(`${Math.round(v * 3.6)} km/h`, r);
    ride.push(r);
    ok(`${v} m/s is heard`, r.db > -45 && r.nan === 0, r.db);
    ok(`${v} m/s does not clip`, r.peak < 1, r.peak);
  }
  ok('louder with speed', ride[3].db > ride[0].db + 2, `${ride[0].db} to ${ride[3].db}`);
  console.log('the places, without music');
  const beds = {};
  for (const [n, js] of [
    ['market', "G.chapter('market')"],
    ['gallery', "G.chapter('home')"],
    ['dry dock', "G.chapter('dock')"],
  ]) {
    const r = await listen(4, [1, 0], js);
    say(n, r);
    beds[n] = r;
    ok(`${n} has a sound of its own`, r.db > -60 && r.peak < 1, r.db);
  }
  ok(
    'the market is louder than the gallery',
    beds.market.db > beds.gallery.db + 4,
    `${beds.market.db} ${beds.gallery.db}`,
  );
  console.log('the music');
  for (const [n, js] of [
    ['title', 'G.toTitle()'],
    ['ride', "G.chapter('ride')"],
    ['market', "G.chapter('market')"],
    ['gallery', "G.chapter('home')"],
    ['cabin', "G.chapter('home'); G.zone = 8"],
    ['dry dock', "G.chapter('dock')"],
    ['the strings', "G.chapter('dock'); G.range.begin()"],
  ]) {
    const r = await listen(9, [0, 1], js);
    say(n, r);
    ok(`music: ${n}`, r.db > -48 && r.peak < 1 && r.nan === 0, `${r.db} ${r.peak}`);
  }
  console.log('what happens');
  const quiet = "G.chapter('home'); G.zone = 8";
  const still = await listen(2, [1, 0], quiet);
  for (const k of [
    'shot',
    'smash',
    'ring',
    'wall',
    'splash',
    'reload',
    'loaded',
    'empty',
    'safe',
    'draw',
    'stow',
    'step',
    'door',
    'lift',
    'hatch',
    'knock',
    'take',
    'fill',
    'feed',
    'sit',
    'tick',
    'menu',
    'news',
    'point',
    'paid',
    'count',
    'wave',
    'clear',
    'gate',
    'hit',
    'pickup',
    'hangup',
  ]) {
    const r = await listen(
      1.4,
      [1, 0],
      quiet,
      `(t) => Math.abs(t - 0.5) < 0.01 ? [{ kind: '${k}', zone: 8, force: 6, open: true, world: G.walker.p }] : []`,
    );
    ok(`${k} is heard`, r.peak > still.peak + 0.004, `${r.peak} over ${still.peak}`);
    ok(`${k} does not clip`, r.peak <= 1.0, r.peak);
  }
  for (const w of ['Odile', 'Hedda', 'Marit Sund', 'Tern', 'Door']) {
    const r = await listen(
      2.4,
      [1, 0],
      quiet,
      `(t) => Math.abs(t - 0.45) < 0.01 ? [{ kind: 'say', who: '${w}', long: 1.6 }] : []`,
    );
    say(w, r);
    ok(`${w} speaks`, r.db > still.db + 3, `${r.db} over ${still.db}`);
  }
  const off = await listen(
    3,
    [0, 0],
    "G.chapter('ride'); G.bike.v = 40",
    "(t) => Math.abs(t - 1) < 0.01 ? [{ kind: 'shot' }, { kind: 'hit', force: 9 }] : []",
  );
  say('all off', off);
  ok('off is off', off.db < -75, off.db);
  const states = await p.page.evaluate(async () => {
    const s = window.__saltglass.sound,
      nap = (ms) => new Promise((r) => setTimeout(r, ms)),
      out = [];
    const hide = (v) => {
      Object.defineProperty(document, 'hidden', { get: () => v, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    s.start();
    for (const v of [false, true, false]) {
      hide(v);
      await nap(500);
      out.push(s.c.state);
    }
    return out.join();
  });
  ok('out of sight it is silent, and then goes on', states === 'running,suspended,running', states);
  for (const e of p.errors) {
    bad++;
    console.log('  ERROR', e);
  }
  await p.close();
  console.log(bad ? `${bad} failed, ${good} passed` : `all ${good} passed`);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
