# Saltglass: how the tricky parts work

The frame itself is in [engine.md](engine.md). This is the rest: how things
are made and moved without a library, a model file or a recording.

## One road, asked by everybody

`Ring` (`src/game/ring.js`) turns 29 points into a closed road: Catmull-Rom,
even steps of a metre, then 220 passes of ironing so that curvature is quiet.
It answers `at(s)` (place, direction, bend, slope, banking), `point(s, lat)`,
`find(x, z)`, and what one may use of it: `width`, `edge` (where the bike is
stopped), `shut` (where the hatching begins), `first` (the leftmost open
lane). The mesh, the city along it, the bike, the traffic, the round map and
the paper chart all ask it, and none keeps a copy.

The bike and the cars live in road coordinates: a distance and an offset. That
makes the ride forgiving (the road's bends are followed by themselves, the
rider only moves within them) and collisions trivial: a car is a rectangle in
`s` and `lat`.

**Two carriageways.** Ours is the spline. The other runs beside it as far as
60 m before the split; from there `atOther(s)` leaves the curve on a straight
line, because it goes on into the tunnel while ours turns away. Whatever
belongs to the other side must go through `atOther`, `other` or
`Traffic.where`, or it will drive through the gatehouse.

**Nothing stands in the road.** The city is built by code that thinks in
frames, and one wrong sign puts a tower into the fast lane. The unit test
`clear` goes over every triangle of the city and names those that hang between
0.25 and 4.4 m above either carriageway.

## Solid things

`Mesh` (`src/engine/mesh.js`) writes one 32-byte vertex for everything:
position, packed normal, uv in metres, tint with the glow in its alpha,
material with roughness, flags and occlusion. Materials know their size in
metres, so nothing is ever scaled by hand. Shapes are boxes, bevels, lathes,
lofts, extrusions and pipes under a stack of transforms.

`World.site(x, y, z, yaw, options, fn)` gives a builder its own frame: x
right, y up, z towards the viewer. Behind it, `World` pours all triangles into
one mesh per program, zone, drawing distance and 72 m cell, so a street of
several thousand things is a few hundred draws that can be left out one by
one.

## Grown and sewn things

People, clothes, gloves, heads and car bodies are distances, not triangles
(`src/engine/sdf.js`): capsules, eggs and boxes that melt into each other
within a group and only touch between groups. `build()` samples them in
blocks of 8³ cells, skips blocks the surface cannot reach, puts one vertex
into each cell the surface crosses, pulls it onto the surface along the
gradient, and joins the vertices across each crossed edge. On the way every
vertex gets

- a normal from the field, so that a coarse mesh still shades smoothly;
- occlusion, from how far the field really is a little way out;
- up to four bones, by how near their parts are;
- one material. Where a triangle had corners of two, `seams()` gives it wholly
  to one; a hem must be a line and not a gradient.

Creases in cloth are ridged noise added to the distance. Luminous tape is not
painted on (cells of 2 cm make a ragged line) but sewn on afterwards as clean
strips (`band()` in `figure.js`).

Pure red, green and blue in a body stand for its owner's three colours and
are kept as a flag, not as a colour, so that they cannot bleed; one body in
eight coats is a crowd.

Cars start as three outlines (side, plan, slope) turned into one field
(`shell.js`); windows, seams and lamps are then laid on the skin by looking
for it along a direction.

### Moving them

19 joints. Legs and arms are solved from where the foot or the hand is
(`Skeleton.reach` in `figure.js`): walking is two feet on a path, riding is
hands on the grips and boots on the pegs whatever the bars do, sitting is a
height. The head is a mesh of its own on the same bones, finer than the body,
with a joint for the jaw that follows the voice.

## House fronts

A front is two triangles. The program `facade` divides it into cells and works
out the window, its frame, the soot under it and, if light is on, the room
behind it: the line of sight is followed into a box as deep as the style says
and ends on a wall with a picture, a ceiling with its lamp, a floor, a
person, a plant, a blind. At street level (style 6) the room is a shop with
shelves, goods, a counter and somebody behind it. From far off all of that
fades into its mean colour, or it would shimmer.

Eight styles, sixteen numbers each (`STYLES` in `surfaces.js`). What sticks
out (balconies, capsules, collars) is real geometry.

## The road's surface

One program again: asphalt whose lanes are polished where wheels run and
stained where they drip, filled-in squares, tar over cracks, deck joints every
48 m, paint that has worn, glass studs. The lines come from a table
(`roadPaint` in `road.js`), the hatching from the red of the tint.

Wetness is a number of the air. Below it the stone goes darker and smoother;
above it, where a slow noise lies low, there is water: flat, mirror smooth.
Most of what one sees of the street at dusk is that mirror, which is why the
road's light probes matter more than its texture.

## The sea

Ridged noise in five sizes from five directions, the crests longer across the
wind than along it, each faded out before it is finer than a pixel. The
ground it is taken from is pushed about by a slow noise first; otherwise the
grid of the noise shows up as rows of dots half a kilometre off. What the
missing waves would do to the reflection is added as roughness, up to 170 m
off.

## Screens and print

Everything flat is drawn on canvases when the page starts (`art.js`), packed
into pages of 1024² and used through one texture array: advertisements, shop
signs, road signs, notices, labels, plates. A screen shows a playlist: every
nine seconds the next picture wipes over the last; close by one sees its
lamps. Which picture it shows when depends on its seed and the clock of the
game alone. Spaced letters are set one by one, because not every browser's
canvas can space them, and a sign must be the same sign everywhere.

## The letters

`typeface.js` holds the city's letters as strokes: a capital A is three
lines. `skeletons(h, gap)` gives them for a stroke width and a stencil gap,
`outlines` thickens them, `buildFont` writes a TrueType file into memory (all
its tables, by hand), and `FontFace` gives it to the page. So interface,
canvases and signs share one alphabet, Polish letters included, and no file is
loaded. Tidehand puts its signs together from a mast, hooks, waves and floats
by a list of words; it can be typed, but it spells nothing.

## The materials

24 square textures, drawn by the GPU in a few frames at the start
(`materials.js`): each is a few lines of GLSL giving colour, roughness,
height, metal and occlusion; the normals follow from the height. Within 9 m a
second, finer reading of the same texture is laid over the first.

## Walls for walking

Places are bounded by turned boxes (`World.walls`), pushed out of twice a step.
The Kiln House is round, so there the walker is held in polar coordinates:
between two radii and two angles, with a gap where the door stands open. The
canal has no walls; its edge is a rule, off the bridges.

`node tools/unit.mjs walls` walks a grid from each place to each other to
prove that one can get there, and then stumbles about for ten minutes to prove
that one cannot get out.

## Traffic

Each car follows the one ahead by the intelligent driver model (a wish for a
speed, a wish for a gap), wants another lane when held up, and takes it when
there is room. Before the lane that closes it slows a little for a gap. The
rider counts as a car. Those left behind are dealt in again out of sight, only
where there is room, which is why there are never two in one place.

`autopilot.js` is the courier who knows the way: it rides the title, the
tests and the staged pictures, and only sees what a player sees.

## The evening as scripts

`Story.js` tells it in generators: `yield 0.4` waits, `yield () => condition`
waits for something to be true, `yield* this.say('Hedda', 'h.1')` says a line
and waits until it is over or skipped, `yield* this.ask('h.1a', 'h.1b')`
waits for an answer. They run in the fixed step like everything else, so a
talk is as repeatable as a jump.

## The same evening twice

- Everything with a state moves in `Game.step`, 120 times a second, whatever
  the picture does. `Show`, `Cast` and `Ui` only read.
- No `Math.random` in `src/`. `rng.fork('name')` gives each user its own
  stream, so that adding a lamp does not reshuffle the traffic.
- No clock in `src/` outside the loop and raw input. Shaders get the game's
  time.
- Movement that is only seen (steam, eels, sparks) is a function of time, not
  of the frame before.

So `?manual` with the same steps gives the same picture, bit for bit, on the
same machine. The tests, the staged pictures and any comparison between two
versions rest on it.

## Sound

Loops for what goes on (motor, wind, crowd) with gains that glide to where the
state of the game wants them; one-shots made of a few oscillators and a puff
of filtered noise for what happens; a sequencer that writes the next 0.18 s of
music from chords, patterns and chance. `soundtest.cjs` renders the same code
in an offline context and measures it, which is how the levels were set.

## Pointing a film at it

"Make it look like this" is only checkable with numbers. A frame of the film
and a staged picture are cut to the same window, sorted by brightness, and
compared by percentile and by the mean colour of each band
(`tools/compare.cjs`). That says which way to turn a knob: too bright in the
darkest tenth is fog or occlusion, only in the brightest is glow, a wrong
colour in the middle bands is the grade. It says nothing about composition;
for that they are looked at side by side.

What the film taught here, mostly by proving first attempts wrong:

- A city street at sunset is dark. The sky is a slot; the shade is blue-green
  and two stops below what one would paint.
- Fog hides sins and also the picture. It has to begin somewhere, not at the
  lens.
- Lamps by day are nearly nothing. All of them are turned down together
  (`env.lamps`) rather than each by hand.
- The colour is in the shade. Tinting the lamps to get a film's look ruins
  paint and faces; tinting the dark does not.

## A build without a bundler

`tools/build.mjs` follows the imports from `src/main.js`, puts each module
into a function in the order they need each other, strips comments and
indentation, and writes one script named by its hash. It understands only the
forms this source uses and stops with a message at anything else. The unit
tests check that what comes out parses, holds no imports and stays small.
