// A courier who knows the way: rides for the title picture, the tests and the staged stills. Sees what a player sees:
// the cars about, the edges of the road, the next bend.

import { clamp } from '../engine/math.js';

const TOP = 46,
  WAYS = [-5.0, -3.5, -1.75, 0, 1.75, 3.5, 5.25],
  T = {};

/** @returns {{x: number, gas: number, brake: number}} */
export function autopilot(bike, traffic, pace = 1, wish = null) {
  const ring = bike.ring,
    lim = { ...ring.width(bike.s + bike.v * 0.8) },
    shut = ring.shut(bike.s + bike.v * 0.8),
    here = bike.lat,
    own = traffic.cars.filter((c) => c.dir > 0);
  if (shut !== null) lim.l = Math.max(lim.l, shut - 0.6); // the hatched lane is nobody's way
  /** The first car in the way along a line at `lat`, from `from` metres on. */
  const first = (lat, from) => {
    let room = 160,
      who = null;
    for (const c of own) {
      const d = traffic.gap(bike.s, c.s) - c.L / 2 - 1.1;
      if (d > from - c.L && d < room && Math.abs(c.lat - lat) < c.W / 2 + 0.72) {
        room = d;
        who = c;
      }
    }
    return [room, who];
  };
  const beside = (a, b) =>
    own.some(
      (c) =>
        Math.abs(traffic.gap(bike.s, c.s)) < c.L / 2 + 2.2 &&
        c.lat > Math.min(a, b) - c.W / 2 - 0.5 &&
        c.lat < Math.max(a, b) + c.W / 2 + 0.5 &&
        Math.abs(c.lat - here) > c.W / 2 + 0.35,
    );
  let to = wish ?? here,
    best = first(to, 0)[0] - Math.abs(to - here) * 2 + 14;
  if (beside(here, to)) best -= 200;
  if (best < 70)
    for (const l of WAYS) {
      if (l < lim.l + 1.1 || l > lim.r - 1.1) continue;
      const sc = first(l, 0)[0] - Math.abs(l - here) * 5 - (beside(here, l) ? 200 : 0);
      if (sc > best) {
        best = sc;
        to = l;
      }
    }
  to = clamp(to, lim.l + 1.1, lim.r - 1.1);
  // no faster than lets it slow to the speed of whoever it would reach, whether it stays or goes over
  const [d0, w0] = first(here, 0.4),
    [d1, w1] = first(to, 0.4);
  const fit = (d, w) => (w ? w.v + Math.sqrt(2 * 6.5 * Math.max(0, d - 4)) : 99),
    k = Math.abs(ring.at(bike.s + bike.v * 1.2, T).k);
  // the one in front does not matter if there is time to be past its corner before reaching it
  const over =
      w0 && Math.abs(to - here) > 0.3 ? (w0.W / 2 + 0.75 - (w0.lat - here) * -Math.sign(to - here)) / 3.6 + 0.45 : 9,
    there = w0 && bike.v > w0.v ? d0 / (bike.v - w0.v) : 99;
  const max = Math.min(
    TOP * pace,
    Math.sqrt(9 / Math.max(k, 1e-4)),
    Math.max(3, Math.min(there > over ? 99 : fit(d0, w0), fit(d1, w1))),
  );
  return {
    x: clamp(((to - here) * 0.24 - bike.yaw * 2.4) * 1.4, -1, 1),
    gas: clamp((max - bike.v) * 0.4),
    brake: clamp((bike.v - max - 0.6) * 0.22),
  };
}
