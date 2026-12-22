// Lets the game run in Node: a WebGL context that takes every call and does nothing, and an art book of empty
// pictures. What is left is the state of the game, which is all that unit.mjs looks at.

import { World } from '../src/assets/World.js';
import { buildCity } from '../src/assets/city.js';
import { buildQuay } from '../src/assets/quay.js';
import { buildKilnHouse } from '../src/assets/kilnhouse.js';
import { buildDock } from '../src/assets/dock.js';
import { Rng } from '../src/engine/rng.js';
import { Ring } from '../src/game/ring.js';
import { Cast } from '../src/game/Cast.js';
import { Game } from '../src/game/Game.js';

export const ctx = {
  gl: new Proxy({}, { get: (_, k) => (/^[A-Z0-9_]+$/.test(String(k)) ? 1 : () => ({})) }),
  caps: {},
};
export const book = {
  a: new Proxy(
    {},
    { get: (_, k) => (typeof k === 'string' ? { page: 0, u0: 0, v0: 1, u1: 1, v1: 0, aspect: 2 } : undefined) },
  ),
};

export function makeWorld(seed = 9, city = false) {
  const ring = new Ring(),
    world = new World(ctx),
    rng = new Rng(seed);
  if (city) buildCity(world, ring, rng.fork('city'), book);
  buildQuay(world, ring, rng.fork('quay'), book);
  buildKilnHouse(world, ring, rng.fork('kiln'), book);
  buildDock(world, ring, rng.fork('dock'), book);
  return { ring, world, rng };
}
let cast = null;
/** A game without a picture. The figures are built once and shared, since they take the time. */
export function makeGame(seed = 9, tier = 'low') {
  const { ring, world, rng } = makeWorld(seed);
  cast ||= new Cast(ctx, book, tier);
  cast.movers.length = cast.lights.length = 0;
  const save = { glass: 0, lap: 0, done: 0, look: 1, invert: 0, sound: 0, music: 0 };
  return new Game({ world, ring, cast, rng: rng.fork('game'), save, tier });
}
