#!/usr/bin/env node
// The tables of docs/spec.md that can be read straight from the source, so that they cannot go out of date: each stands
// between `<!-- table NAME -->` and `<!-- end -->`. unit.mjs fails when one of them no longer says what the source does.
//
//   node tools/tables.mjs           writes them into docs/spec.md
//   node tools/tables.mjs --print   prints them

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TIERS } from '../src/engine/Renderer.js';
import { hourOf } from '../src/assets/sky.js';
import { airAt } from '../src/assets/air.js';
import { Ring } from '../src/game/ring.js';
import { Bike } from '../src/game/Bike.js';
import { STEP, GATE, CLOCK } from '../src/game/config.js';
import { makeWorld } from './stand-in.mjs';
import { Z } from '../src/assets/World.js';

const spec = join(dirname(fileURLToPath(import.meta.url)), '../docs/spec.md');
const table = (head, rows) =>
  [head, head.map(() => '---'), ...rows].map((r) => `| ${r.map((c) => String(c)).join(' | ')} |`).join('\n');
const n = (v, d = 2) => String(+v.toFixed(d));
const thousands = (v) => `${Math.round(v / 1000)} 000`.replace(/^(\d)(\d{3}) /, '$1 $2 ');
const time = (c) => `${Math.floor(c)}:${String(Math.round((c % 1) * 60)).padStart(2, '0')}`;

function tiers() {
  const names = ['low', 'medium', 'high'],
    row = (name, f) => [name, ...names.map((k) => f(TIERS[k]))],
    or = (v, f) => (v ? f(v) : 'none');
  return table(
    ['', ...names],
    [
      row('most pixels drawn, enlarged to the canvas', (t) => `${n(t.px / 1e6)} million`),
      row('canvas pixels to one of the page, at most', (t) => t.dpr),
      row('shadow atlas; samples per shadow', (t) => `${t.shadow}²; ${t.taps}`),
      row('ambient occlusion', (t) => or(t.ao, ([d, s]) => `${d} directions of ${s} steps`)),
      row('reflections on the screen', (t) => (t.ssr ? `${t.ssr} steps` : 'none, light probes only')),
      row('lamp halos: samples; room for them, in pictures', (t) => `${t.halo}; ${t.haze}`),
      row("the sun's shafts", (t) => or(t.shaft, (s) => `${s} steps`)),
      row('motion blur', (t) => or(t.blur, (s) => `${s} samples`)),
      row('levels of glow', (t) => t.bloom),
      row('how far small things are drawn', (t) => `${n(t.far * 100)} %`),
      row('edge of a light probe', (t) => t.probe),
    ],
  );
}

function hours() {
  const clocks = [17.35, 17.75, 18.15, 18.7],
    row = (name, street, f) => [name, ...clocks.map((c) => f(airAt(hourOf(c), c, [], street), hourOf(c)))];
  const fog = (e) => n(e.fog.density * 1000) + (e.fog.near ? `, from ${n(e.fog.near)} m on` : '');
  return table(
    ['', ...clocks.map(time)],
    [
      row('key light', 0, (e, h) => (h.moon ? 'the moon' : e.sun.on ? `the sun, ${n(h.el, 1)}° up` : 'none')),
      row('on the wall: fog, per km', 0, fog),
      row('exposure', 0, (e) => n(e.exposure, 3)),
      row('wetness', 0, (e) => n(e.wet)),
      row('in the streets: fog, per km', 1, fog),
      row('exposure', 1, (e) => n(e.exposure, 3)),
      row('wetness', 1, (e) => n(e.wet)),
      row('lamps against the day', 1, (e) => n(e.lamps)),
    ],
  );
}

function road() {
  const r = new Ring(),
    M = r.marks,
    what = {
      start: 'the south end of the wall; a lap is counted from anywhere',
      gateA: 'the lock towers of Barrage 4',
      curve: 'the wall bends towards the town; the first houses',
      city: 'Kiln Street, straight between towers',
      close: 'the left lane is painted shut from here',
      split: 'Tide Gate 4: the other carriageway goes on into its tunnel, ours turns right through the bay',
      ramp: 'down through the kilns, over the harbour',
      quay: 'under the viaduct, along the quay',
      stairs: 'Eel Stairs, the gap in the kerb',
      rise: 'up again; the third lane comes back',
      back: 'the tightest bend, back onto the wall',
    };
  const rows = Object.keys(what)
    .sort((a, b) => M[a] - M[b])
    .map((k) => [`\`${k}\``, Math.round(M[k]), n(r.at(M[k]).y, 1), what[k]]);
  return table(['mark', 'metres', 'height', 'what is there'], rows);
}

function bike() {
  const r = new Ring(),
    b = new Bike(r),
    go = (c) => b.step(STEP, { x: 0, gas: 0, brake: 0, ...c }, []);
  const to = (kmh, traits = []) => {
    b.traits = new Set(traits);
    b.reset(1000, 0, 0);
    let t = 0;
    while (b.v * 3.6 < kmh && t < 60) {
      go({ gas: 1 });
      t += STEP;
    }
    return `${n(t, 1)} s`;
  };
  const top = (traits = []) => {
    b.traits = new Set(traits);
    b.reset(1000, 0, 40);
    for (let t = 0; t < 40; t += STEP) go({ gas: 1 });
    return `${Math.round(b.v * 3.6)} km/h`;
  };
  const stop = (kmh) => {
    b.traits = null;
    b.reset(1000, 0, kmh / 3.6);
    let d = 0;
    while (b.v > 0.1) {
      go({ brake: 1 });
      d += b.v * STEP;
    }
    return `${Math.round(d)} m`;
  };
  const over = (kmh) => {
    b.traits = null;
    b.reset(700, 0, kmh / 3.6);
    let t = 0;
    while (Math.abs(b.lat) < 3.5 && t < 9) {
      go({ x: 1, gas: 0.3 });
      t += STEP;
    }
    return `${n(t, 1)} s`;
  };
  return table(
    ['', ''],
    [
      ['0 to 50, 100, 150 km/h', [50, 100, 150].map((v) => to(v)).join(', ')],
      ['top speed; with Slipstream', `${top()}; ${top(['top'])}`],
      ['100, 180 km/h to a stop', [100, 180].map(stop).join(', ')],
      ['one lane over, at 70 and at 140 km/h', [70, 140].map(over).join(', ')],
      ['the gate: how far, how long', `${Math.round(r.marks.split + 62 - 610)} m in ${GATE} s`],
      [
        'that is, at least, on average',
        `${Math.round(((r.marks.split + 62 - 610) / GATE) * 3.6)} km/h; six o'clock comes after ${CLOCK.six} s`,
      ],
    ],
  );
}

function world() {
  const { world: w } = makeWorld(9, true),
    names = {
      CITY: 'the road and the city',
      QUAY: 'the quay',
      KILN: 'the gallery',
      CABIN: '14·06',
      DOCK: 'the dock',
    };
  const rows = [],
    count = (sinks) => sinks.reduce((a, s) => a + s.mesh.ni / 3, 0);
  for (const z in names) {
    const here = [...w.sinks.values()].filter((s) => s.mesh.ni && s.zones & Z[z]);
    rows.push([
      names[z],
      thousands(count(here)),
      here.length,
      w.lights.filter((l) => l.zones & Z[z]).length,
      w.probes.filter((p) => p.zones & Z[z]).length,
    ]);
  }
  rows.push([
    'together',
    thousands(count([...w.sinks.values()])),
    [...w.sinks.values()].filter((s) => s.mesh.ni).length,
    w.lights.length,
    w.probes.length,
  ]);
  return table(['', 'triangles', 'pieces', 'lamps', 'light probes'], rows);
}

export const TABLES = { tiers, hours, road, bike, world };
const place = (name) => new RegExp(`(<!-- table ${name} -->\\n)(?:(?:\\|[^\\n]*)?\\n)*(<!-- end -->)`);
/** As it stands in the document: with an empty line on each side, which Markdown wants. */
const set = (name) => `\n${TABLES[name]()}\n\n`;

/** Names of the tables whose text in docs/spec.md differs from what the source says now. */
export function stale() {
  const text = readFileSync(spec, 'utf8');
  return Object.keys(TABLES).filter((name) => !text.includes(`<!-- table ${name} -->\n${set(name)}<!-- end -->`));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--print')) for (const name in TABLES) console.log(`${name}\n${TABLES[name]()}\n`);
  else {
    let text = readFileSync(spec, 'utf8');
    for (const name in TABLES) {
      if (!place(name).test(text)) throw new Error(`docs/spec.md has no place for the table ${name}`);
      text = text.replace(place(name), (_, a, b) => a + set(name) + b);
    }
    writeFileSync(spec, text);
    console.log(`docs/spec.md: ${Object.keys(TABLES).join(', ')}`);
  }
}
