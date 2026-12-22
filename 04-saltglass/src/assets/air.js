// What the air and the film are like in each place and at each hour: fog, wetness, exposure, grade. The sky and the
// key light come from sky.js; everything else about the look that is not a lamp is here.

import { lerp } from '../engine/math.js';

const base = {
  sun: { dir: [0, 1, 0], color: [0, 0, 0], on: 0, soft: 1 },
  fog: { density: 0.0016, falloff: 0.012, base: 0, near: 0, halo: 1, room: [0.02, 0.02, 0.025], roomMix: 0 },
  wet: 0.6,
  exposure: 0.55,
  room: 0,
  key: 1,
  skyLight: 1,
  skySeen: 1,
  glow: 1,
  lamps: 1,
  aoRadius: 1.7,
  aoPower: 1.6,
  grade: {
    bloom: 0.055,
    halation: 0.05,
    vignette: 0.55,
    grain: 0.022,
    contrast: 0.22,
    sat: 1.06,
    auto: 0.3,
    key: 0.16,
    shad: [-0.004, 0.006, -0.012],
    mid: [1, 1, 1],
    high: [1.02, 1.0, 0.955],
    sharp: 0.55,
    fringe: 0.004,
    spread: 0.62,
  },
};

/** Outdoors by the clock: on the open wall, with the sun over the water. */
const HOURS = [
  {
    clock: 17.35,
    fog: { density: 0.00085, falloff: 0.01, halo: 1.0 },
    wet: 0.5,
    exposure: 0.052,
    skyLight: 1.7,
    glow: 0.9,
    grade: { key: 0.11, auto: 0.3 },
  },
  {
    clock: 17.75,
    fog: { density: 0.00095, falloff: 0.01, halo: 1.6 },
    wet: 0.6,
    exposure: 0.16,
    skyLight: 2.2,
    glow: 0.6,
    grade: { key: 0.14, auto: 0.32 },
  },
  {
    clock: 18.15,
    fog: { density: 0.0013, falloff: 0.012, halo: 1.6 },
    wet: 0.7,
    exposure: 0.62,
    skyLight: 2.6,
    glow: 0.62,
    grade: { key: 0.14, auto: 0.3 },
  },
  {
    clock: 18.7,
    fog: { density: 0.002, falloff: 0.016, halo: 1.5 },
    wet: 0.8,
    exposure: 0.95,
    skyLight: 2.6,
    glow: 0.85,
    grade: { key: 0.12, auto: 0.28 },
  },
];
/** The same hours down in the streets, in the shade of the towers, where the eye opens and lamps are only lamps. */
const STREET = [
  {
    clock: 17.35,
    fog: { density: 0.0036, falloff: 0.006, near: 100, halo: 0.5 },
    wet: 0.72,
    exposure: 0.48,
    key: 0.4,
    skyLight: 2.6,
    skySeen: 0.42,
    glow: 0.155,
    lamps: 0.22,
    grade: {
      key: 0.1,
      auto: 0.4,
      shad: [-0.004, 0.008, -0.01],
      mid: [0.71, 1.04, 1.21],
      high: [1.02, 1.0, 0.95],
      contrast: 0.22,
      sat: 1.1,
    },
  },
  {
    clock: 17.75,
    fog: { density: 0.0036, falloff: 0.008, near: 100, halo: 1.0 },
    wet: 0.76,
    exposure: 0.74,
    key: 0.4,
    skyLight: 3.4,
    skySeen: 0.42,
    glow: 0.22,
    lamps: 0.45,
    grade: {
      key: 0.11,
      auto: 0.42,
      shad: [-0.004, 0.008, -0.01],
      mid: [0.71, 1.04, 1.21],
      high: [1.02, 1.0, 0.95],
      contrast: 0.22,
      sat: 1.1,
    },
  },
  {
    clock: 18.15,
    fog: { density: 0.0018, falloff: 0.012, near: 40, halo: 1.5 },
    wet: 0.72,
    exposure: 0.66,
    skyLight: 3.0,
    skySeen: 0.45,
    glow: 0.52,
    lamps: 1.0,
    grade: { key: 0.13, auto: 0.28 },
  },
  HOURS[3],
];

/** Rooms and corners with an air of their own; laid over the outdoors by how far one is in. */
export const PLACES = {
  market: {
    fog: { density: 0.0065, falloff: 0.09, base: 2, halo: 1.4 },
    wet: 0.9,
    exposure: 0.42,
    glow: 0.56,
    grade: { key: 0.052, auto: 0.22, vignette: 0.8, shad: [0.01, 0.02, -0.03], mid: [0.8, 1.06, 1.22], sat: 0.98 },
  },
  corridor: {
    fog: { density: 0.02, falloff: 0.0, halo: 1.0, room: [0.01, 0.011, 0.013], roomMix: 1 },
    wet: 0.0,
    exposure: 0.42,
    room: 1,
    skyLight: 0.0,
    aoRadius: 1.1,
    grade: { key: 0.1, auto: 0.25, vignette: 0.7, shad: [0.014, 0.032, -0.016], mid: [0.8, 1.08, 1.04], sat: 1.1 },
  },
  cabin: {
    fog: { density: 0.01, falloff: 0.0, halo: 0.9, room: [0.012, 0.012, 0.016], roomMix: 1 },
    wet: 0.0,
    exposure: 0.8,
    room: 1,
    skyLight: 1.0,
    aoRadius: 0.9,
    grade: { key: 0.1, auto: 0.25, vignette: 0.6, shad: [0.044, 0.05, -0.006], mid: [0.94, 1.02, 1.04], sat: 0.95 },
  },
  kit: {
    fog: { density: 0.022, falloff: 0.0, halo: 1.0, room: [0.006, 0.012, 0.016], roomMix: 1 },
    wet: 0.0,
    exposure: 1.0,
    room: 1,
    skyLight: 0.0,
    aoRadius: 0.8,
    grade: { key: 0.12, auto: 0.15, vignette: 0.5 },
  },
  range: {
    fog: { density: 0.02, falloff: 0.0, halo: 1.0, room: [0.006, 0.013, 0.017], roomMix: 1 },
    wet: 0.9,
    exposure: 0.41,
    room: 1,
    skyLight: 0.0,
    aoRadius: 1.2,
    grade: { key: 0.1, auto: 0.25, vignette: 0.8, shad: [0.026, 0.036, -0.018], mid: [0.62, 1.04, 1.22], sat: 1.12 },
  },
};

function over(a, b, t) {
  const o = { ...a };
  for (const k in b) {
    if (k === 'clock') continue;
    const v = b[k];
    if (typeof v === 'number') o[k] = lerp(a[k] ?? v, v, t);
    else if (Array.isArray(v)) o[k] = v.map((x, i) => lerp((a[k] || v)[i], x, t));
    else o[k] = over(a[k] || {}, v, t);
  }
  return o;
}

const at = (T, clock) => {
  let i = 0;
  while (i < T.length - 2 && clock > T[i + 1].clock) i++;
  return over(
    over(base, T[i], 1),
    T[i + 1],
    Math.min(1, Math.max(0, (clock - T[i].clock) / (T[i + 1].clock - T[i].clock))),
  );
};
/**
 * @param {ReturnType<import('./sky.js').hourOf>} hour @param {number} clock
 * @param {{place: string, amount: number}[]} [places] @param {number} [street] 0 on the open wall … 1 down in the streets
 */
export function airAt(hour, clock, places = [], street = 1) {
  let e = at(HOURS, clock);
  if (street > 0) e = over(e, at(STREET, clock), street);
  for (const p of places) if (p.amount > 0) e = over(e, PLACES[p.place], p.amount);
  const lit = Math.max(...hour.key) > 0.01 ? 1 : 0;
  const peak = Math.max(...hour.key) || 1;
  e.sun = {
    dir: hour.dir,
    color: hour.key.map((v) => v * e.key),
    on: lit,
    soft: hour.moon ? 2.2 : 1.4,
    disc: [...hour.key.map((v) => (v / peak) * hour.disc), hour.moon],
  };
  return e;
}
