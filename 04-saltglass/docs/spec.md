# Saltglass: spec

What the build does, in numbers. What it is meant to be is in
[design.md](design.md). A number here that no longer matches the source is a
bug. The tables between `<!-- table … -->` marks are written by
`node tools/tables.mjs` from the source itself, and `node tools/unit.mjs`
fails when one is out of date; the rest is kept by hand.

Lengths are metres, x points east, z south, y up; the sea lies at y = 0.
Everything that has a state moves in fixed steps of 1/120 s
(`STEP`, `src/game/config.js`).

## The road

One closed road, the Ringwall, 2748 m round, driven clockwise with the sea on
the left (`src/game/ring.js`). It is a curve through 29 points, laid out in
even steps of a metre and ironed smooth. The tightest bend has a radius of
47 m, the steepest stretch climbs 3.7 %, the deck lies between 2.7 and 18 m
above the sea. Everything along it is named by its distance `s` and by `lat`,
metres to the right of the middle of the three lanes.

<!-- table road -->

| mark | metres | height | what is there |
| --- | --- | --- | --- |
| `start` | 0 | 15 | the south end of the wall; a lap is counted from anywhere |
| `gateA` | 111 | 15 | the lock towers of Barrage 4 |
| `curve` | 549 | 15.5 | the wall bends towards the town; the first houses |
| `city` | 953 | 18 | Kiln Street, straight between towers |
| `close` | 1345 | 17.7 | the left lane is painted shut from here |
| `split` | 1463 | 16.6 | Tide Gate 4: the other carriageway goes on into its tunnel, ours turns right through the bay |
| `ramp` | 1641 | 11.4 | down through the kilns, over the harbour |
| `quay` | 1911 | 3.4 | under the viaduct, along the quay |
| `stairs` | 2060 | 2.8 | Eel Stairs, the gap in the kerb |
| `rise` | 2295 | 3.8 | up again; the third lane comes back |
| `back` | 2620 | 14.4 | the tightest bend, back onto the wall |

<!-- end -->

- Three lanes of 3.5 m, at −3.5, 0 and +3.5; paved from −6.3 to 7.2. After
  the split the left lane is gone (−2.9 to 7.4) until it comes back on the
  rise.
- The other carriageway lies 17.2 m to the left (`TWIN`) as far as the split
  and then goes straight on into a tunnel; its cars come out of it.
- From `close` to 48 m behind the split the left lane is hatched. Traffic
  leaves it before that; the rider may cross the paint, up to the barriers.
- Tide Gate 4: a bay 20.4 m wide with its leaf hung up 7.1 m over the road.
  When time is up it comes down to 1.7 m, with a time constant of 1.8 s, and
  one rides under it.

## The bike

The Petrel (`src/game/Bike.js`, `src/assets/bike.js`): wheelbase 1.56 m,
length 2.2 m. It lives in the road's own coordinates; the road's bends are
followed by themselves and the rider steers within them.

<!-- table bike -->

|  |  |
| --- | --- |
| 0 to 50, 100, 150 km/h | 1.3 s, 2.8 s, 5.2 s |
| top speed; with Slipstream | 194 km/h; 206 km/h |
| 100, 180 km/h to a stop | 26 m, 81 m |
| one lane over, at 70 and at 140 km/h | 1.2 s, 1.2 s |
| the gate: how far, how long | 915 m in 50 s |
| that is, at least, on average | 66 km/h; six o'clock comes after 110 s |

<!-- end -->

- Kerbs and cars never throw the rider. Along a car's side one is pushed off
  and wobbles; into its back one is braked to just under its speed and it
  gets a nudge; a kerb costs the speed one had towards it.
- Each knock costs the drybox 1 + 1.1 × its force (m/s) in percent, 16 at
  most, half with Soft landings; it never falls below 12 %.
- Under two thumbs the bike holds 112 km/h by itself (`BIKE.cruise`), which
  is enough for the gate, and rolls out when Eel Stairs come near. GO asks for
  all of it; the left thumb pulled down brakes.

## The other cars

24 on our side and 20 on the other at full quality (85 % at medium, 62 % at
low), kept between 70 m behind and about 340 m ahead: whoever falls out of
that comes back at its other end, where there is room. Saloons, vans, coupes,
cabs with a lamp, hauliers 9.2 m long. They want 61 to 86 km/h (hauliers 18 %
less), 68 to 97 on the other side; they keep 3.5 m and 0.9 s, brake at up to
9 m/s², change lanes at 1.25 m/s when held up, and hang back for a gap
before the lane that closes.

## Cameras

| | behind the rider | above | lens, top to bottom | |
| --- | --- | --- | --- | --- |
| near | 4.5 → 6.0 m | 1.95 → 2.05 m | 54° → 70° | the first |
| far | 8.5 → 10.5 m | 3.4 → 3.6 m | 50° → 62° | |
| saddle | | 1.5 m, leaning with the bike | 62° → 74° | |
| on foot | | 1.68 m, crouched 1.05 m | 66°, up to 6° more when running, 46° aiming | |
| talking | 1.12 m from the face | | 40° | |

From standing to 166 km/h (`CHASE` in `config.js`). The chase camera swings
round behind the bike at 5.5 per second and goes back there 1.4 s after one
has let go of the look.

## On foot

Walk 2.6 m/s, run 5.2, crouch 1.3 (15 % more with Long stride). A body 0.6 m
wide against turned boxes, and against rings and angles inside the Kiln
House, which is round. What can be done is offered within 1.3 to 2.8 m, when
it is in front of one; one thing at a time, the nearest.

33 people at full quality, 27 at low: ten behind stalls, seven on their
rounds, talkers, sitters, one asleep, four on the gallery, Hedda and Marit
Sund. They stop for whoever stands in their way.

## The tool and the range

The Kittiwake: 12 charges and 60 spare, a shot every 0.17 s, 1.55 s to
reload, spread 0.7° from the hip and 0.09° aimed, reach 90 m. With a person
in the way it does nothing. With a thumb or a stick a shot bends up to 3.2°
towards the nearest float.

The course (`src/game/Range.js`), in the 44 m dock, after a count of 3.2 s:

| string | targets | they move | time |
| --- | --- | --- | --- |
| 1 | 4 floats, 8 to 18 m | no | 15 s |
| 2 | 5 floats and plates, 9 to 26 m | slowly | 17 s |
| 3 | 6 floats and plates, 10 to 32 m | faster | 19 s |

A float gives 50, a plate 40, plus 2 for each metre, 25 for its middle, and
10 more for each hit in a row, up to 50; what time is left over gives 12 a
second. Walking away from the bench ends it.

## The evening

Written as generators that wait for seconds or for something to be true
(`src/game/Story.js`).

| job | begins | ends | gives |
| --- | --- | --- | --- |
| 1 Wet Signature | at 610 m, 72 km/h, 17:24 | getting off within 26 m of Eel Stairs, below 47 km/h | |
| 2 Wet Signature | at the stairs, 18:27 | the box is with Hedda | 80 marks, 1 for each percent of the box, 60 for the gate; a trait point |
| 3 Fourteen Oh Six | | the Kittiwake is taken from its locker | |
| 4 Glass Season | | three strings shot | |
| 5 High Water | the card at the end | | everything stays open; one can sleep until dusk |

Trait points: Hedda's, one for the painted heron (looked at for 0.9 s from
less than 8.5 m), one for the eels, one each for 600 and 1500 at the range.

| | Keel | Hand | Tide |
| --- | --- | --- | --- |
| 1 | Slipstream: top speed +6 % | Still hands: spread −40 % | Long stride: 15 % faster on foot |
| 2 | Sure tyres: grip +10 % | Quick vials: reload −32 % | Friend at the gate: 20 s more |
| 3 | Soft landings: the box takes half | Deep glass: 15 charges | Good ears: side work on the scope |

The clock runs from 17:24 to 18:00 in the first 110 s of the ride, an hour in
four minutes when riding for pleasure, and an hour in a quarter of an hour on
foot. The tide stands at 3.1 ± 1.7 m, highest at 20:18.

## Instruments

- **Bearing tape**, top middle: headings, a coral mark for where one is
  wanted, a sea-green one for side work (with Good ears); the clock; the tide.
- **Docket**, top left: the job and what it needs, side work with a ring,
  distances and the time left at the gate.
- **Scope**, bottom left: the road or the floor plan, turned with the view;
  cars and people as dots; the goal, held at the rim when it lies outside; on
  the bike the speed runs round it in 44 steps, amber from 60 % and coral from
  82 % of the top speed. Beside it the speed and the drybox.
- **Vials**, bottom right, with the tool out; **keys** above them, named for
  the device last used.
- **Mark** in the picture with the distance, when the goal is in view and out
  of reach.
- **Score** and time bar at the range; a **card** with her picture when Odile
  rings.

All but the captions leave when somebody speaks. Sheets: Kit (what is carried,
on a turntable, with its numbers), Traits, Chart (the whole road), Options.

## Controls

The table is in the [README](../README.md#controls). Besides: 1 and 2 also on
the number pad, I for the kit, C on foot also crouches, a drag of the mouse
looks round where the browser refuses to lock it, Space or a tap moves a talk
on. In menus the arrows or the D-pad choose and Enter or A presses; Q and E or
the shoulder buttons change the sheet, Esc or B closes it.

On touch the left 45 % of the glass is the stick, wherever the thumb lands
(54 px of travel, running from 93 % of it), the rest looks round; a finger on
FIRE or AIM may slide to look at the same time. Every button is at least
48 px across.

Screens tested for room, in both languages: 390 × 844, 320 × 568, 844 × 390
and 667 × 375; with the bars of a browser round the page 390 × 600, 375 × 548,
750 × 330 and 667 × 331; and under a notch and the bar of an app (up to 98 px
above, 47 at the sides, 34 below) 390 × 844, 375 × 667, 844 × 390 and
667 × 375. Where there is little height the dial shrinks, to no less than two
thirds. In the Kit, what is looked at is fitted into the room the list leaves.

## Options and storage

Language (English, Polish; Polish where the browser says so), picture (auto,
light, good, full; after a reload), sound, music, look speed, look up and
down. Kept with the best score, the best lap and whether the evening was once
finished, in `localStorage` under `saltglass.1`; without storage it plays the
same.

## URL parameters

| | |
| --- | --- |
| `?at=ride` `market` `home` `dock` | straight to a part of the evening |
| `?q=low` `medium` `high` | picture quality |
| `?lang=en` `pl` | language, for this visit |
| `?scale=0.7` | size of the picture against what the tier would draw; also stops the governor |
| `?seed=9` | another city, other people |
| `?mobile=1` `0` | as on a phone, or not |
| `?manual` | nothing moves by itself: for tests and stills, see [tools.md](tools.md) |
| `?log` | the steps of the start, in milliseconds, on the console |

## Light and air

By the clock (`src/assets/sky.js`, `src/assets/air.js`); between the hours
everything is blended.

<!-- table hours -->

|  | 17:21 | 17:45 | 18:09 | 18:42 |
| --- | --- | --- | --- | --- |
| key light | the sun, 10.5° up | the sun, 4.2° up | none | the moon |
| on the wall: fog, per km | 0.85 | 0.95 | 1.3 | 2 |
| exposure | 0.052 | 0.16 | 0.62 | 0.95 |
| wetness | 0.5 | 0.6 | 0.7 | 0.8 |
| in the streets: fog, per km | 3.6, from 100 m on | 3.6, from 100 m on | 1.8, from 40 m on | 2, from 40 m on |
| exposure | 0.48 | 0.74 | 0.66 | 0.95 |
| wetness | 0.72 | 0.76 | 0.72 | 0.8 |
| lamps against the day | 0.22 | 0.45 | 1 | 1 |

<!-- end -->

The streets begin between 530 and 730 m and end between 2380 and 2620 m.
Market, gallery, cabin, dock and the kit's room have airs of their own
(`PLACES` in `air.js`); the market's comes over the quay between 17:54 and
18:24.

## Quality tiers

<!-- table tiers -->

|  | low | medium | high |
| --- | --- | --- | --- |
| most pixels drawn, enlarged to the canvas | 0.62 million | 1 million | 2.1 million |
| canvas pixels to one of the page, at most | 1.25 | 2 | 2 |
| shadow atlas; samples per shadow | 1024²; 4 | 2048²; 5 | 4096²; 8 |
| ambient occlusion | none | 2 directions of 3 steps | 2 directions of 5 steps |
| reflections on the screen | none, light probes only | 18 steps | 32 steps |
| lamp halos: samples; room for them, in pictures | 4; 10 | 5; 26 | 8; 80 |
| the sun's shafts | none | 6 steps | 12 steps |
| motion blur | none | 7 samples | 12 samples |
| levels of glow | 5 | 6 | 6 |
| how far small things are drawn | 60 % | 85 % | 100 % |
| edge of a light probe | 32 | 64 | 64 |

<!-- end -->

Which one: `?q=`, else the option, else: software WebGL `low`; Apple phones
and tablets `medium`; Android `medium` on Adreno 730, Mali-G710 and
later, Immortalis and Xclipse, else `low`; Intel graphics
before Xe `medium`; everything else `high`.

The governor (`src/engine/Governor.js`) looks at whole seconds. Below 45
frames a second for two of them it goes a step down, below 26 two steps at
once: smaller (100, 88, 77, 67, 58, 50 % each way), then also without screen
reflections and motion blur, then without occlusion and with fewer halos, and
with small things nearer by. After eight seconds above 57 it goes a step up,
but not to a size that proved too much, unless a minute has passed without
trouble (two the next time, then four). When a step down brings less than a
tenth, it looks for a second whether the smallest picture is any faster; if
not, something else sets the pace, as on a phone that saves power and shows
30, and the picture goes back to the size it had.

## What there is of it

<!-- table world -->

|  | triangles | pieces | lamps | light probes |
| --- | --- | --- | --- | --- |
| the road and the city | 1 315 000 | 1190 | 1085 | 44 |
| the quay | 212 000 | 19 | 141 | 5 |
| the gallery | 83 000 | 6 | 71 | 4 |
| 14·06 | 13 000 | 6 | 15 | 2 |
| the dock | 15 000 | 4 | 29 | 4 |
| together | 1 630 000 | 1222 | 1340 | 59 |

<!-- end -->

"Pieces" are what can be drawn or left out by itself. To these come what
moves: the bike and its rider, 5 kinds of car in two grades, 7 bodies and 7
heads, the tool with two gloved hands, the door, the gate's leaf. At most 256
lamps light a picture, the nearest and brightest; at most 8 of them cast
shadows by night and 4 beside the sun.

24 materials (512², on phones and at `low` 256²), 4 cuts of the city's
letters, 13 advertisements. Script: one file of about 660 KB, 215 KB
gzipped; no other requests but the page itself.

## Sound

All of it is synthesised while it plays (`src/game/Sound.js`). It begins with
the first press, is silent while the page is out of sight, and wakes again
with the page or the next press.

- The motor: four oscillators over five gears, through a pipe and a
  saturator; intake, wind, tyres, kerb; the two nearest cars, panned.
- Beds: the city, water, the crowd and the frying at Hedda's, the leak and the
  drops of the dock, the hum of the gallery; a horn over the harbour now and
  then. Two rooms to echo in, a street and a vault.
- Voices without words: vowels at five pitches, as long as the line is; thin,
  as down a wire, for Odile.
- Music from eight chords over D, by sixteenths: 116 beats a minute on the
  bike, opening with the speed; 84 in the market, 72 at home, 80 in the dock,
  128 while the range runs. It steps back when somebody speaks and goes dull
  behind a menu.
