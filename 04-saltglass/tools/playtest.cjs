#!/usr/bin/env node
// Plays the build in a real browser through its real inputs: keys, mouse, a gamepad, fingers. Any error of the page
// or of WebGL fails it. Time is stepped (?manual), so nothing depends on how fast this machine draws.
//
//   npm run build && npm run preview       (in another terminal; do not rebuild while this runs)
//   node tools/playtest.cjs                all of it
//   node tools/playtest.cjs touch menus    only these

const { open } = require('./browser.cjs');
/* global G, S */ // functions given to run() run in the page: S is its handle, G the game

const only = process.argv.slice(2);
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
const parts = {};

/** The page with a few more words: turns(n) draws n frames of 1/60 s, skip(s) lets time pass without drawing. */
async function game(o = {}) {
  const p = await open({ w: 480, h: 270, ...o });
  p.turns = (n = 1) => p.run(`for (let i = 0; i < ${n}; i++) S.turn(1 / 60); return S.ctx.gl.getError()`);
  p.skip = (s) => p.run(`S.turn(1 / 60); S.skip(${s}); S.turn(1 / 60); return S.ctx.gl.getError()`);
  p.key = async (k, n = 2) => {
    await p.page.keyboard.press(k);
    await p.turns(n);
  };
  p.text = (sel) => p.page.evaluate((q) => document.querySelector(q)?.textContent ?? null, sel);
  p.seen = (sel) =>
    p.page.evaluate((q) => {
      const e = document.querySelector(q);
      if (!e) return false;
      const r = e.getBoundingClientRect(),
        s = getComputedStyle(e);
      return r.width > 0 && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0;
    }, sel);
  /** The middle of an element, as [x, y]. */
  p.mid = (sel) =>
    p.page.evaluate((q) => {
      const r = document.querySelector(q).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, sel);
  const ask = async (what, how) => (p.cdp ||= await p.context.newCDPSession(p.page)).send(what, how);
  /** Fingers on the glass, as [x, y, number]: p.fingers('touchStart', …), 'touchMove', 'touchEnd'. */
  p.fingers = (type, pts = []) =>
    ask('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  /** What a notch and the bars of an app take from the edges, in pixels. */
  p.notch = (top, right, bottom, left) =>
    ask('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } });
  p.end = async () => {
    ok('no WebGL error', (await p.run('return S.ctx.gl.getError()')) === 0);
    for (const e of p.errors) ok('no errors', false, e);
    await p.close();
  };
  return p;
}

parts.title = async () => {
  const p = await game();
  await p.turns(2);
  ok('the title is there', (await p.seen('.title')) && /Saltglass/.test(await p.text('.title h1')));
  ok('and no instruments', !(await p.run("return +getComputedStyle(document.querySelector('.hud')).opacity > 0")));
  await p.key('Enter');
  await p.skip(1.2);
  ok('Enter starts the ride', (await p.run('return G.mode')) === 'ride');
  ok('the title is gone', !(await p.seen('.title')));
  await p.run('G.toTitle()');
  await p.turns(2);
  await p.page.click('.title [data-v=market]');
  await p.turns(2);
  await p.skip(1.2);
  ok('a part of the evening can be picked', (await p.run('return G.mode + G.zone')) === 'foot2');
  await p.end();
};
parts.ride = async () => {
  const p = await game({ query: 'manual&q=low&at=ride' });
  await p.turns(2);
  await p.run('G.traffic.cars.forEach((c) => { c.s += 900; })');
  const v0 = await p.run('return G.bike.v');
  await p.page.keyboard.down('KeyW');
  for (let i = 0; i < 6; i++) await p.skip(0.5);
  const v1 = await p.run('return G.bike.v');
  ok('W speeds it up', v1 > v0 + 8, `${v0} to ${v1}`);
  ok('the speed is shown', Math.abs(+(await p.text('.speed b')) - v1 * 3.6) < 8, await p.text('.speed b'));
  const l0 = await p.run('return G.bike.lat');
  await p.page.keyboard.down('KeyA');
  await p.skip(0.5);
  await p.page.keyboard.up('KeyA');
  const l1 = await p.run('return G.bike.lat');
  ok('A steers left', l1 < l0 - 0.5, `${l0} to ${l1}`);
  await p.page.keyboard.down('ArrowRight');
  await p.skip(0.8);
  ok('the right arrow steers right', (await p.run('return G.bike.yaw')) > 0.03, await p.run('return G.bike.yaw'));
  await p.page.keyboard.up('ArrowRight');
  await p.page.keyboard.up('KeyW');
  await p.page.keyboard.down('Space');
  await p.skip(1);
  await p.page.keyboard.up('Space');
  ok('Space brakes', (await p.run('return G.bike.v')) < v1 - 8);
  await p.key('KeyC');
  ok('C changes the camera', (await p.run('return G.chase.far')) === 1);
  await p.key('KeyC');
  await p.key('KeyC');
  ok('and back', (await p.run('return G.chase.far')) === 0);
  await p.run('G.story.told.clear()');
  await p.run('if (!G.story.call) { G.story.run(G.story.phone()); }');
  await p.skip(4);
  ok('the telephone rings', await p.seen('.call.in'));
  await p.key('KeyT');
  await p.skip(0.8);
  ok('T answers', (await p.run('return G.story.call.state')) === 'on');
  ok('her words are shown', /Odile/.test(await p.text('.subs')), await p.text('.subs'));
  ok('the docket says where to', /Eel Stairs/.test(await p.text('.docket')));
  ok('a clock', /^17:\d\d$/.test(await p.text('.clock b')), await p.text('.clock b'));
  await p.run('G.bike.reset(G.ring.marks.stairs - 4, 5.5, 3); G.traffic.scatter(400)');
  await p.turns(2);
  ok('one can get off at the stairs', /Get off/.test(await p.text('.prompt')));
  await p.key('KeyF');
  await p.skip(1.4);
  ok('F does', (await p.run('return G.mode')) === 'foot');
  await p.end();
};
parts.foot = async () => {
  const p = await game({ query: 'manual&q=low&at=market' });
  await p.turns(2);
  const a = await p.run('return G.walker.p.slice()');
  await p.page.keyboard.down('KeyW');
  await p.skip(1);
  const b = await p.run('return G.walker.p.slice()');
  ok('W walks', Math.hypot(b[0] - a[0], b[2] - a[2]) > 1.8, Math.hypot(b[0] - a[0], b[2] - a[2]));
  await p.page.keyboard.down('ShiftLeft');
  await p.skip(1);
  const c = await p.run('return G.walker.p.slice()');
  ok('Shift runs', Math.hypot(b[0] - c[0], b[2] - c[2]) > 3.8);
  await p.page.keyboard.up('ShiftLeft');
  await p.page.keyboard.up('KeyW');
  const y = await p.run('return G.walker.yaw');
  await p.page.mouse.move(240, 130);
  await p.page.mouse.down();
  await p.page.mouse.move(300, 140, { steps: 5 });
  await p.page.mouse.up();
  await p.turns(2);
  ok('the mouse looks round', (await p.run('return G.walker.yaw')) > y + 0.05);
  await p.page.keyboard.down('ControlLeft');
  await p.skip(0.6);
  ok('Ctrl crouches', (await p.run('return G.eyes.h')) < 1.2);
  await p.page.keyboard.up('ControlLeft');
  await p.run('G.walker.put(S.quay.to(-7.7, 0, 30.6), Math.PI - S.quay.yaw, 2)');
  await p.skip(0.1);
  ok('Hedda can be talked to', /Talk/.test(await p.text('.prompt')));
  await p.key('KeyF');
  await p.skip(1);
  ok('she speaks', /Hedda/i.test(await p.text('.subs')));
  await p.key('Space');
  await p.skip(0.4);
  await p.key('Space');
  await p.skip(0.4);
  ok('two answers', (await p.page.locator('.talk.in button').count()) === 2);
  await p.key('Digit2');
  await p.skip(0.3);
  ok('2 gives the second', /spray/.test(await p.text('.subs')), await p.text('.subs'));
  await p.end();
};
parts.home = async () => {
  const p = await game({ query: 'manual&q=low&at=home' });
  await p.turns(2);
  await p.run('G.walker.put(S.kiln.to(9.9, 0.1047), Math.PI - (S.kiln.yaw + 0.1047), 4)');
  await p.skip(0.1);
  await p.key('KeyF');
  await p.skip(1.2);
  ok('the door opens', await p.run('return G.door.open && G.door.k > 0.9'));
  await p.page.keyboard.down('KeyW');
  await p.skip(1.4);
  await p.page.keyboard.up('KeyW');
  ok('and one walks in', (await p.run('return G.zone')) === 8);
  await p.run(() => {
    G.walker.put(S.kiln.to(12.9, 0.32), 0, 8);
    const [x, , z] = G.spots().find((s) => s.id === 'locker').at;
    G.walker.yaw = Math.atan2(x - G.walker.p[0], G.walker.p[2] - z);
  });
  await p.skip(0.1);
  await p.key('KeyE');
  await p.skip(1);
  ok('E takes the Kittiwake', await p.run('return G.tool.have && G.tool.out'));
  ok('its vials are shown', await p.seen('.tool .vials'));
  await p.key('KeyQ');
  await p.skip(0.6);
  ok('Q puts it away', !(await p.run('return G.tool.out')));
  await p.key('KeyQ');
  await p.run('G.walker.yaw += 2.2; G.wall = 0');
  await p.skip(1);
  const n = await p.run('return G.tool.charges');
  await p.page.mouse.move(240, 130);
  await p.page.mouse.down();
  await p.turns(2);
  await p.page.mouse.up();
  await p.turns(2);
  ok('a click fires', (await p.run('return G.tool.charges')) < n || (await p.run('return G.wall')) > 0.5);
  await p.run('G.tool.charges = 3');
  await p.key('KeyR');
  await p.skip(2);
  ok('R reloads', (await p.run('return G.tool.charges')) === 12);
  await p.end();
};
parts.dock = async () => {
  const p = await game({ query: 'manual&q=low&at=dock' });
  await p.run('G.story.done.add("marit"); G.walker.put(S.dock.to(-0.05, 0, -1.25), Math.PI - S.dock.yaw, 16)');
  await p.skip(0.1);
  await p.key('KeyF');
  await p.skip(5);
  ok('F starts the strings', (await p.run('return G.range.state')) === 'run');
  await p.run(() => {
    const q = G.range.targets[0],
      t = S.dock.to(q.x + Math.sin(q.a * 1.3) * q.sway, q.y, q.z),
      [dx, dy, dz] = t.map((v, i) => v - G.walker.p[i]);
    G.walker.yaw = Math.atan2(dx, -dz);
    G.walker.pitch = Math.atan2(dy - 1.68, Math.hypot(dx, dz));
  });
  await p.page.mouse.move(240, 130);
  await p.page.mouse.down({ button: 'right' });
  await p.turns(2);
  await p.skip(0.4);
  ok('the right button aims', (await p.run('return G.tool.aim')) > 0.9);
  await p.page.mouse.down();
  await p.turns(3);
  await p.page.mouse.up();
  await p.page.mouse.up({ button: 'right' });
  await p.turns(3);
  ok('a float falls', (await p.run('return G.range.hits')) === 1);
  ok('and is counted', +(await p.text('.score b')) > 50, await p.text('.score b'));
  ok('splinters fly', (await p.run('return G.range.bits.length')) > 10);
  await p.run('G.story.glass = 900; G.story.job = 5; G.story.over = true; G.emit("end")');
  await p.turns(2);
  ok('the end card', (await p.seen('.endcard')) && /900/.test(await p.text('.endcard')));
  await p.page.click('.endcard [data-a=on]');
  await p.turns(2);
  ok('and on', !(await p.seen('.endcard')));
  await p.end();
};
parts.menus = async () => {
  const p = await game({ query: 'manual&q=low&at=dock' });
  await p.turns(2);
  await p.key('Tab');
  ok('Tab opens the kit', await p.seen('.kit'));
  const t = await p.run('return G.time');
  await p.turns(3);
  ok('time stands still', (await p.run('return G.time')) === t);
  await p.page.click('.drawer[data-v=bike]');
  await p.turns(2);
  ok('things can be looked at', /Petrel/.test(await p.text('.card h2')));
  await p.key('KeyE');
  ok('E goes on to the traits', await p.seen('.traits'));
  await p.run('G.story.points = 1; S.ui.sheet()');
  await p.page.click('.flt[data-v=steady]');
  await p.page.click('[data-a=learn]');
  await p.turns(2);
  ok('a point buys one', await p.run('return G.story.traits.has("steady") && G.story.points === 0'));
  await p.key('KeyE');
  ok('the chart', await p.seen('.chart canvas'));
  await p.key('KeyE');
  ok('the options', await p.seen('.opts'));
  await p.page.click('[data-v="lang=pl"]');
  await p.turns(2);
  ok(
    'Polish',
    /Opcje/.test(await p.text('.tabs')) && (await p.run('return document.documentElement.lang')) === 'pl',
    await p.text('.tabs'),
  );
  await p.page.click('[data-v="lang=en"]');
  await p.turns(2);
  await p.page.click('[data-v="sound=0"]');
  ok('sound off is kept', (await p.run('return S.ui.save.sound')) === 0);
  await p.key('Escape');
  ok('Esc closes', !(await p.seen('.sheet')) && (await p.run('return G.menu')) === null);
  await p.key('KeyM');
  ok('M opens the chart', await p.seen('.chart'));
  await p.page.click('.tabs .x');
  await p.turns(2);
  ok('Back closes', (await p.run('return G.menu')) === null);
  await p.end();
};
parts.pad = async () => {
  const p = await game({ query: 'manual&q=low&at=ride' });
  await p.page.evaluate(() => {
    window.pad = {
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    navigator.getGamepads = () => [window.pad];
    window.push = (i, v = 1) => {
      window.pad.buttons[i] = { pressed: v > 0.3, value: v };
    };
  });
  await p.run('G.traffic.cars.forEach((c) => { c.s += 900; }); push(7); pad.axes[0] = 0.8');
  await p.turns(4);
  const v = await p.run('return G.bike.v'),
    l = await p.run('return G.bike.lat');
  await p.skip(1);
  ok('the trigger drives', (await p.run('return G.bike.v')) > v + 2);
  ok('the stick steers', (await p.run('return G.bike.lat')) > l + 0.4);
  await p.run('push(7, 0); pad.axes[0] = 0; push(3)');
  await p.turns(1);
  await p.run('push(3, 0)');
  await p.turns(2);
  ok('Y changes the camera', (await p.run('return G.chase.far')) === 1);
  ok('the hints name its buttons', /RT/.test(await p.text('.keys')), await p.text('.keys'));
  await p.run('push(9)');
  await p.turns(1);
  await p.run('push(9, 0)');
  await p.turns(2);
  ok('Start opens the kit', await p.seen('.kit'));
  await p.run('push(1)');
  await p.turns(1);
  await p.run('push(1, 0)');
  await p.turns(2);
  ok('B closes it', (await p.run('return G.menu')) === null);
  const tap = async (i) => {
    await p.run(`push(${i})`);
    await p.turns(1);
    await p.run(`push(${i}, 0)`);
    await p.turns(2);
  };
  await p.run("G.chapter('market')");
  await p.run('push(1)');
  await p.turns(2);
  await p.skip(0.5);
  ok('B crouches and opens nothing', (await p.run('return G.menu === null && G.eyes.h < 1.3')) === true);
  await p.run('push(1, 0)');
  await p.run('G.toTitle()');
  await p.turns(2);
  for (const i of [13, 15, 15]) await tap(i);
  ok(
    'the D-pad goes along the title',
    /home/.test(await p.run("return document.querySelector('.title .sel').dataset.v")),
  );
  await tap(0);
  await p.skip(1.2);
  ok('and A goes there', (await p.run('return G.mode + G.zone')) === 'foot4');
  await p.run("S.ui.open('options')");
  await p.turns(1);
  for (const i of [13, 13, 13]) await tap(i);
  const row = await p.run("return document.querySelector('.sheet .sel')?.dataset.v || ''");
  await tap(15);
  await tap(0);
  const set = await p.run("return document.querySelector('.sheet .sel')?.dataset.v || ''");
  ok(
    'settings can be changed with it',
    set && set !== row && (await p.run(`return String(S.ui.save['${set.split('=')[0]}'])`)) === set.split('=')[1],
    `${row} ${set}`,
  );
  await p.end();
};
parts.touch = async () => {
  const p = await game({ phone: true, w: 844, h: 390, query: 'manual&q=low&scale=0.5' });
  await p.turns(2);
  const { fingers: send, mid } = p;
  await p.page.tap('.title [data-v=ride]');
  await p.turns(2);
  await p.skip(1.2);
  ok('a tap starts it', (await p.run('return G.mode')) === 'ride');
  ok('controls appear', (await p.seen('.touch [data-b=gas]')) && !(await p.seen('.touch [data-b=fire]')));
  await p.run('G.traffic.cars.forEach((c) => { c.s += 900; })');
  await p.skip(1);
  ok('it rolls by itself', (await p.run('return G.bike.v')) > 14);
  await p.skip(9);
  const own = await p.run('return G.bike.v * 3.6');
  ok('at a pace for thumbs', own < 118, own);
  const gas = await mid('[data-b=gas]');
  await send('touchStart', [[...gas, 1]]);
  await p.turns(3);
  ok('GO is held', await p.run('return S.input.held.has("gas")'));
  await send('touchStart', [
    [...gas, 1],
    [120, 280, 2],
  ]);
  await send('touchMove', [
    [...gas, 1],
    [165, 280, 2],
  ]);
  await p.turns(2);
  const l = await p.run('return G.bike.lat');
  await p.skip(0.7);
  ok(
    'two fingers: steering while driving',
    (await p.run('return G.bike.lat')) > l + 0.3 && (await p.run('return S.input.held.has("gas")')),
  );
  await send('touchEnd');
  await p.turns(2);
  ok('letting go lets go', await p.run('return S.input.held.size === 0 && S.input.pad.x === 0'));
  await p.run("G.story.call = { who: 'Odile', state: 'ringing', t: 0 }");
  await p.turns(3);
  const c = await mid('.call canvas');
  await p.page.touchscreen.tap(...c);
  await p.turns(3);
  ok('a tap on her picture answers Odile', (await p.run('return G.story.call.state')) === 'on');
  await p.run('G.bike.reset(G.ring.marks.stairs - 4, 5.5, 3); G.traffic.scatter(400)');
  await p.turns(3);
  const b = await mid('.prompt button');
  await send('touchStart', [[...b, 1]]);
  await send('touchEnd');
  await p.turns(2);
  await p.skip(1.4);
  ok('the prompt can be tapped', (await p.run('return G.mode')) === 'foot');
  const y = await p.run('return G.walker.yaw');
  await send('touchStart', [[600, 200, 1]]);
  await send('touchMove', [[660, 200, 1]]);
  await p.turns(2);
  await send('touchEnd');
  ok('a finger on the right looks round', (await p.run('return G.walker.yaw')) > y + 0.1);
  const q = await p.run('return G.walker.p.slice()');
  await send('touchStart', [[120, 280, 1]]);
  await send('touchMove', [[120, 225, 1]]);
  await p.turns(2);
  await p.skip(1);
  await send('touchEnd');
  const r = await p.run('return G.walker.p.slice()');
  ok('the left thumb walks', Math.hypot(q[0] - r[0], q[2] - r[2]) > 1.5);
  await p.run(() => {
    G.chapter('dock');
    G.story.done.add('marit');
    G.walker.put(S.dock.to(-0.05, 0, -1.25), Math.PI - S.dock.yaw, 16);
    G.tool.out = true;
  });
  await p.skip(1);
  ok('FIRE is there with the tool', await p.seen('.touch [data-b=fire]'));
  const f = await mid('[data-b=fire]'),
    n = await p.run('return G.tool.charges');
  await send('touchStart', [[...f, 1]]);
  await p.turns(3);
  await send('touchEnd');
  await p.turns(1);
  ok('and fires', (await p.run('return G.tool.charges')) < n);
  const m = await mid('[data-b=menu]');
  await send('touchStart', [[...m, 1]]);
  await send('touchEnd');
  await p.turns(2);
  ok('KIT opens the kit', await p.seen('.kit'));
  const big = await p.page.evaluate(() =>
    [...document.querySelectorAll('.touch [data-b]')].filter((e) => e.offsetWidth).every((e) => e.offsetWidth >= 44),
  );
  ok('every button is big enough for a thumb', big);
  await p.end();
};
parts.screen = async () => {
  const p = await game({ query: 'manual&q=low&at=market' });
  await p.turns(1);
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [320, 568],
    [1100, 500],
  ]) {
    await p.page.setViewportSize({ width: w, height: h });
    await p.page.waitForTimeout(200);
    await p.turns(1);
    const s = await p.run('return [S.R.cw, S.R.ch, document.documentElement.scrollWidth, innerWidth]');
    ok(`${w} by ${h} is filled`, Math.abs(s[0] / s[1] - w / h) < 0.02 && s[2] <= s[3], s.join(' '));
  }
  // a phone, upright and on its side, in both languages: nothing lies on anything else, nothing hangs over the edge
  // or under a notch
  const crowd = (call, [top, right, bottom, left]) => {
    const names = ['.docket', '.scope canvas', '.speed', '.box', '.clock b', '.clock i', '.touch .stick'];
    if (call) names.push('.subs', '.call canvas', '.call b');
    for (const b of ['menu', 'camera', 'gas', 'brake']) names.push(`.touch [data-b=${b}]`);
    const seen = names.map((n) => [n, document.querySelector(n).getBoundingClientRect()]).filter(([, r]) => r.width);
    const wrong = [];
    for (const [n, r] of seen) {
      if (r.left < left || r.top < top || r.right > innerWidth - right || r.bottom > innerHeight - bottom)
        wrong.push(`${n} is cut`);
      for (const [m, q] of seen) {
        const w = Math.min(r.right, q.right) - Math.max(r.left, q.left),
          h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (n < m && w > 3 && h > 3) wrong.push(`${n} lies on ${m}`);
      }
    }
    return [seen.length, wrong.join(', ')];
  };
  const wide = ([, right, bottom, left]) => {
    const what = '.sheet button, .sheet .card, .sheet label, .sheet canvas, .sheet .traits text, .sheet h4';
    const over = [...document.querySelectorAll(what)].filter((e) => {
      const r = e.getBoundingClientRect();
      if (!r.width) return false;
      // upright the sheets can be pushed up; on its side everything must be there at once
      const low = innerWidth > innerHeight && r.bottom > innerHeight - bottom + 1;
      return low || r.left < left - 1 || r.right > innerWidth - right + 1;
    });
    return over.map((e) => e.className || e.textContent || e.tagName).join(', ');
  };
  await p.run("S.input.touch = true; S.input.last = 'touch'; S.ui.kind = () => 'touch'; G.chapter('ride')");
  await p.skip(1);
  await p.run(() => {
    // Odile on the line, with the longest thing she says
    G.story.threads.length = 0;
    G.story.call = { who: 'Odile', state: 'on', t: 0 };
    const text =
      'Hedda czeka na Węgorzych Schodach. Wrota 4 opadają za dwadzieścia szósta i na Brodźców nie czekają.';
    G.story.line = { who: 'Odile', key: '', text, from: G.time, until: G.time + 1e6 };
  });
  for (const lang of ['pl', 'en'])
    for (const [w, h, ...edge] of [
      // the whole glass
      [390, 844],
      [320, 568],
      [844, 390],
      [667, 375],
      // with the bars of a browser round the page
      [390, 600],
      [375, 548],
      [750, 330],
      [667, 331],
      // under a notch and the bar of an app: top, right, bottom, left
      [390, 844, 98, 0, 34, 0],
      [375, 667, 64, 0, 0, 0],
      [844, 390, 44, 47, 21, 47],
      [667, 375, 44, 0, 0, 0],
    ]) {
      const at = `${w} by ${h}${edge.length ? ' under a bar' : ''} ${lang}`,
        cut = edge.length ? edge : [0, 0, 0, 0],
        call = w > 350; // on the smallest one her captions may lie on the dial
      await p.page.setViewportSize({ width: w, height: h });
      await p.notch(...cut);
      await p.page.waitForTimeout(120);
      await p.run(`S.ui.set('lang', '${lang}')`);
      await p.turns(2);
      const [n, bad] = await p.run(crowd, call, cut);
      ok(`${at}: the instruments have room`, n === (call ? 14 : 11) && !bad, `${n} ${bad}`);
      for (const m of ['kit', 'traits', 'chart', 'options']) {
        await p.run(`S.ui.open('${m}')`);
        const over = await p.run(wide, cut);
        ok(`${at}: ${m} fits`, !over, over);
      }
      await p.run('S.ui.close()');
      await p.turns(1);
    }
  await p.end();
};
parts.storage = async () => {
  const pw = await open({ query: 'q=low&scale=0.3', w: 320, h: 180 });
  ok('starts by itself and draws', await pw.run('return S.R.stats.draws > 50'));
  await pw.page.evaluate(() => {
    __saltglass.ui.save.glass = 777;
    __saltglass.ui.store();
  });
  await pw.page.reload({ waitUntil: 'commit' });
  await pw.page.waitForFunction('window.__ready || window.__fail', null, { timeout: 900000 });
  ok('records are kept', (await pw.run('return S.ui.save.glass')) === 777);
  await pw.context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('no');
      },
    });
  });
  await pw.page.reload({ waitUntil: 'commit' });
  await pw.page.waitForFunction('window.__ready || window.__fail', null, { timeout: 900000 });
  ok(
    'and it plays without storage',
    (await pw.page.evaluate('window.__fail || ""')) === '' && (await pw.run('return S.ui.save.glass')) === 0,
  );
  for (const e of pw.errors) ok('no errors', false, e);
  await pw.close();
};
/** As inside somebody else's page, in a browser that has less: what may be missing is, what may refuse does. */
parts.refused = async () => {
  const p = await game({
    phone: true,
    w: 844,
    h: 390,
    query: 'manual&q=low&scale=0.4',
    before: () => {
      const no = () => {
        throw new DOMException('no', 'SecurityError');
      };
      Object.defineProperty(window, 'localStorage', { get: no });
      navigator.getGamepads = no;
      FontFace.prototype.load = () => Promise.reject(new DOMException('no', 'SyntaxError'));
      delete TouchList.prototype[Symbol.iterator];
      delete Element.prototype.requestPointerLock;
      for (const k of ['letterSpacing', 'roundRect', 'filter']) delete CanvasRenderingContext2D.prototype[k];
      const extra = /^(EXT_color_buffer_float|OES_texture_float_linear|EXT_texture_filter_a|KHR_par|WEBGL_debug)/,
        ask = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (n) {
        return extra.test(n) ? null : ask.call(this, n);
      };
    },
  });
  await p.turns(2);
  await p.page.tap('.title [data-v=ride]');
  await p.turns(2);
  await p.skip(2);
  ok('it starts and rolls', (await p.run('return G.bike.v')) > 10);
  await p.run('G.traffic.cars.forEach((c) => { c.s += 900; })');
  const l = await p.run('return G.bike.lat');
  await p.fingers('touchStart', [[120, 280, 1]]);
  await p.fingers('touchMove', [[165, 280, 1]]);
  await p.turns(2);
  await p.skip(0.7);
  await p.fingers('touchEnd');
  ok('a finger steers it', (await p.run('return G.bike.lat')) > l + 0.3);
  ok(
    'the picture is not black',
    await p.run(() => {
      S.settle(3);
      const c = document.createElement('canvas'),
        g = c.getContext('2d');
      c.width = c.height = 8;
      g.drawImage(S.ctx.gl.canvas, 0, 0, 8, 8);
      return g.getImageData(0, 0, 8, 8).data.reduce((a, b) => a + b, 0) > 64 * 255 + 1500;
    }),
  );
  await p.end();
};
parts.same = async () => {
  const shot = async () => {
    const p = await open({ w: 320, h: 180, query: 'manual&q=low&at=ride' });
    const r = await p.run(
      'G.auto = true; S.skip(9); S.settle(6); return [S.ctx.gl.canvas.toDataURL(), G.bike.s, G.time].join("|")',
    );
    for (const e of p.errors) ok('no errors', false, e);
    await p.close();
    return r;
  };
  const a = await shot(),
    b = await shot();
  ok('the same moment is the same picture', a === b, `${a.split('|')[1]} ${b.split('|')[1]}`);
};

(async () => {
  for (const n in parts) {
    if (only.length && !only.includes(n)) continue;
    part = n;
    const g = good,
      t = Date.now();
    try {
      await parts[n]();
    } catch (e) {
      ok('ran to its end', false, e.message.slice(0, 500));
    }
    console.log(`${n}: ${good - g} checks, ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
  console.log(bad ? `${bad} failed, ${good} passed` : `all ${good} passed`);
  process.exit(bad ? 1 : 0);
})();
