// Starts everything: the context, the generated materials and letters, the city, the cast, the game; then runs it.
//
// ?q=low|medium|high  picture      ?seed=9      another city          ?manual  nothing moves by itself (tests, stills)
// ?scale=0.7          its size     ?mobile=1|0  as on a phone or not   ?at=ride|market|home|dock  straight to a part

import { createContext } from './engine/gl.js';
import { Renderer } from './engine/Renderer.js';
import { Governor } from './engine/Governor.js';
import { Input } from './engine/Input.js';
import { Rng } from './engine/rng.js';
import { Materials } from './assets/materials.js';
import { loadTypeface } from './assets/typeface.js';
import { ArtBook, drawArt, PLAYLISTS } from './assets/art.js';
import { Sky } from './assets/sky.js';
import { makeSurfaces, screenTable } from './assets/surfaces.js';
import { World, Z } from './assets/World.js';
import { buildCity } from './assets/city.js';
import { buildQuay } from './assets/quay.js';
import { buildKilnHouse } from './assets/kilnhouse.js';
import { buildDock } from './assets/dock.js';
import { buildKitRoom } from './assets/kitroom.js';
import { roadPaint } from './assets/road.js';
import { Ring } from './game/ring.js';
import { Cast } from './game/Cast.js';
import { Game } from './game/Game.js';
import { Show } from './game/Show.js';
import { Ui } from './game/Ui.js';
import { Sound } from './game/Sound.js';
import { t, setLanguage } from './game/text.js';
import { loadSave, keepSave } from './game/save.js';
import { STEP } from './game/config.js';

const q = new URLSearchParams(location.search),
  num = (k, d) => (q.has(k) ? parseFloat(q.get(k)) : d);
const manual = q.has('manual'),
  root = document.getElementById('ui'),
  cv = document.getElementById('c'),
  veil = document.getElementById('loading');
const T0 = performance.now(),
  log = q.has('log') ? (s) => console.log(s, Math.round(performance.now() - T0)) : () => {};
/** Lets the page draw the loading line. */
const breathe = (k) => {
  veil?.style.setProperty('--k', k);
  return manual
    ? Promise.resolve()
    : new Promise((r) => {
        requestAnimationFrame(() => setTimeout(r, 0));
      });
};

function pickTier(caps, save) {
  const want = q.get('q') || save.pic;
  if (['low', 'medium', 'high'].includes(want)) return want;
  if (caps.software) return 'low';
  if (caps.mobile)
    return caps.apple
      ? 'medium'
      : /adreno \(tm\) 7[3-9]|adreno \(tm\) 8|mali-g7[1-9]\d|immortalis|xclipse/.test(caps.gpu)
        ? 'medium'
        : 'low';
  return /intel/.test(caps.gpu) && !/arc|xe/.test(caps.gpu) ? 'medium' : 'high';
}

async function start() {
  const save = loadSave(manual);
  if (q.get('lang')) save.lang = q.get('lang');
  setLanguage(save.lang);
  const made = createContext(cv, { keep: manual, mobile: q.has('mobile') ? q.get('mobile') !== '0' : null });
  if (!made) throw new Error(t('fail.gl'));
  const ctx = made,
    { caps } = made,
    tier = pickTier(caps, save);
  await loadTypeface();
  if (veil) veil.querySelector('p').textContent = t('loading');
  await breathe(0.05);
  const rng = new Rng(num('seed', 9)),
    book = new ArtBook(ctx, rng.fork('art'));
  drawArt(book);
  book.upload();
  log('art');
  await breathe(0.15);
  const materials = new Materials(ctx, tier === 'low' || caps.mobile ? 256 : 512);
  while (materials.step());
  log('materials');
  await breathe(0.25);
  const ring = new Ring(),
    world = new World(ctx);
  buildCity(world, ring, rng.fork('city'), book);
  await breathe(0.45);
  buildQuay(world, ring, rng.fork('quay'), book);
  await breathe(0.52);
  buildKilnHouse(world, ring, rng.fork('kiln'), book);
  buildDock(world, ring, rng.fork('dock'), book);
  buildKitRoom(world, rng.fork('kit'));
  await breathe(0.58);
  world.finish();
  log(`city: ${world.chunks.length} chunks, ${Math.round(world.tris)} triangles, ${world.lights.length} lamps`);
  await breathe(0.64);
  world.probes.forEach((p, i) => (p.layer = i));
  const sky = new Sky(ctx, tier === 'low' ? 512 : 1024);
  const R = new Renderer(ctx, {
    tier,
    surfaces: makeSurfaces({ materials, book, screens: screenTable(book, PLAYLISTS), road: roadPaint() }),
    probes: world.probes.length || 1,
  });
  R.sky = sky.tex;
  const cast = new Cast(ctx, book, tier);
  log('cast');
  await breathe(0.76);
  const game = new Game({ world, ring, cast, rng: rng.fork('game'), save, tier });
  log('people');
  await breathe(0.82);
  const show = new Show({ ctx, R, world, ring, sky, cast, game });
  const sound = new Sound(save),
    input = new Input(cv, document.body),
    gov = new Governor(R, num('scale', 0));
  const ui = new Ui({
    root,
    game,
    show,
    input,
    save,
    store: () => keepSave(save, manual),
    caps,
    onStart: () => {
      if (!manual) sound.start();
    },
  });
  ui.onSet = (k) => {
    if (k === 'sound' || k === 'music') sound.volume();
  };
  game.assist = input.touch;
  input.onAny = () => sound.wake();
  document.addEventListener('visibilitychange', () => (document.hidden ? sound.hush() : sound.wake()));
  input.onUnlock = () => {
    if (
      game.mode !== 'title' &&
      !game.menu &&
      !game.story.choice &&
      !game.story.over &&
      !manual &&
      document.hasFocus()
    )
      ui.open('options');
  };

  const size = () => {
    const d = Math.min(devicePixelRatio || 1, R.tier.dpr);
    cv.width = Math.max(64, Math.round(cv.clientWidth * d));
    cv.height = Math.max(64, Math.round(cv.clientHeight * d));
    gov.apply(cv.width, cv.height);
  };
  size();
  addEventListener('resize', () => {
    size();
    if (manual) show.draw();
  });
  let lost = false;
  cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    fail(new Error(t('fail.lost')));
  });

  // the programs, compiled side by side where the browser can
  if (caps.parallel && !manual) {
    const all = R.programs(),
      end = performance.now() + 20000;
    while (performance.now() < end && all.some((p) => !p.ready(caps)))
      await breathe(0.82 + 0.1 * (all.filter((p) => p.ready(caps)).length / all.length));
  }
  log('programs');

  /** One turn of the page: read the hands, move the game, draw it, tell it. */
  const turn = (dt) => {
    const c = input.read(),
      p = ui.actions();
    input.clear();
    input.wantLock = game.mode !== 'title' && !game.menu && !game.story.choice && !game.story.over;
    game.assist = input.last !== 'keys';
    game.glass = input.last === 'touch';
    if (game.menu && !ui.e.end.classList.contains('in')) show.spin += c.lookX * 0.0004;
    if (game.story.over) {
      c.gas = c.x = c.y = 0;
      c.fire = false;
    }
    game.control(c, p);
    game.advance(dt);
    const ev = game.events.splice(0);
    show.hear(ev);
    show.draw(dt);
    ui.hear(ev);
    ui.frame(dt);
    sound.hear(ev, game);
    sound.frame(game);
  };
  window.__saltglass = {
    game,
    show,
    ui,
    sound,
    input,
    gov,
    R,
    ctx,
    tier,
    turn,
    Z,
    ...game.frames,
    /** lets time pass without drawing */
    skip(s) {
      for (let i = 0; i < Math.round(s / STEP); i++) game.step(STEP);
      ui.hear(game.events.filter((e) => e.kind !== 'cut'));
      game.events = game.events.filter((e) => e.kind === 'cut');
      ui.hud.step(s);
    },
    /** draws until the picture is steady; time moves by `run` each frame */
    settle(n = 14, run = 1 / 60) {
      const ev = game.events.splice(0);
      show.hear(ev);
      ui.hear(ev.filter((e) => e.kind === 'cut' || e.kind === 'place'));
      show.cutNext = true;
      show.settling = true;
      for (let i = 0; i < n; i++) {
        if (i && run) game.advance(run);
        show.draw(run);
      }
      show.settling = false;
      ui.scopeT = 0;
      ui.frame(1 / 60);
      ctx.gl.finish();
      return `draws ${R.stats.draws} tris ${Math.round(R.stats.tris)} lamps ${R.stats.lamps} halos ${R.stats.halos} err ${ctx.gl.getError()}`;
    },
  };
  if (q.has('at')) {
    ui.e.title.classList.add('gone');
    game.chapter(q.get('at'));
  }
  if (manual) {
    root.classList.add('still');
    veil?.remove();
    window.__ready = true;
    return;
  }

  // the light of the road, a few places at a time so that the line moves
  show.scene.mask = Z.CITY | Z.QUAY;
  show.begin([game.bike.p[0], 20, game.bike.p[2]]);
  show.roadHour = game.clock;
  const road = world.probes
    .filter((p) => p.zones & Z.CITY)
    .map((p) => [Math.hypot(p.pos[0] - game.bike.p[0], p.pos[2] - game.bike.p[2]), p])
    .sort((a, b) => a[0] - b[0])
    .slice(0, tier === 'low' ? 14 : 64);
  for (let i = 0; i < road.length; i++) {
    show.gather(road[i][1].pos);
    show.bakeOne(road[i][1]);
    if (i % 3 === 2) await breathe(0.92 + (0.08 * i) / road.length);
  }
  log('light');
  show.draw(0);
  ui.hear(game.events.splice(0));
  await breathe(1);
  veil?.classList.add('gone');
  setTimeout(() => veil?.remove(), 900);
  let last = performance.now();
  const frame = (now) => {
    if (lost) return;
    requestAnimationFrame(frame);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    if (gov.step(dt, game.menu || game.fade > 0)) size();
    turn(Math.min(0.1, dt));
  };
  requestAnimationFrame(frame);
  window.__ready = true;
}
function fail(e) {
  console.error(e);
  window.__fail = e.message;
  const v =
    document.getElementById('loading') ||
    document.body.appendChild(Object.assign(document.createElement('div'), { id: 'loading' }));
  v.classList.remove('gone');
  v.innerHTML = `<b>Saltglass</b><p></p>`;
  v.querySelector('p').textContent = e.message;
}
start().catch(fail);
