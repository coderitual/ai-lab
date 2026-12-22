# Saltglass: design

What this demo is meant to be. The numbers here are targets; what the build
actually does, number by number, is in [spec.md](spec.md). When the two
disagree, decide which is wrong and fix that one.

## The demo in one paragraph

A courier has a sealed box, a fast bike and one evening. You ride the road on
top of a sea wall into a harbour city as the sun goes down, through traffic
and past a gate that is about to close; you get off at a market under the
road, hand the box over, go up to your own door on the fourteenth floor of an
old kiln, fetch a tool, and take it down to a flooded dry dock to shoot at
glass until the wall holds for another night. About ten minutes the first
time, all of it open afterwards. It plays in a browser with keyboard and
mouse, a gamepad, or thumbs on a phone.

## The film it answers to

The owner gave a recording of 46 seconds: somebody scrubbing through a
playthrough of a large, well-known first-person game set in a city of the
future. The recording is the spec. It says which views there are, where the
camera stands in each, how light falls and what colour it is, what the
instruments tell and how much is going on. The frames stay out of the
repository; what was measured from them is in `tools/views.json`.

| the film shows | here |
| --- | --- |
| **The street at speed.** From behind and above a motorcyclist in the middle of a wet avenue between towers, half an hour before sunset. Cars ahead and beside, broad yellow edge lines, lit screens on the houses, blue haze at the end | ![The ride](images/ride.jpg) |
| **The split.** The same camera, slower. The road divides in front of a dark building hung with screens; the closed lane is hatched in black and yellow; brown reflections run down the asphalt | ![The split](images/split.jpg) |
| **Past the van.** Closer in: the rider beside a dark van, the hatching on the left, the sun coming between the towers | ![Past the van](images/close.jpg) |
| **The painted wall.** On foot. A concrete wall with a tall mural, half of it in a dark corner | ![The painted wall](images/heron.jpg) |
| **The quay by daylight.** A pavement on a slope with an orange railing, concrete, grey light | ![The quay](images/quay.jpg) |
| **The market at night.** Nearly black. A lit shop at the far end under an orange sign, people as outlines, somebody asleep on the ground, a tool in the hand | ![The market at night](images/night.jpg) |
| **The corridor.** A gallery inside a tower: olive light on one wall, a cold ceiling, dark between the lamps | ![The gallery](images/gallery.jpg) |
| **Home, the lit niche.** A room with round corners; one warm opening in it lights everything else | ![The bunk](images/cabin.jpg) |
| **Home, the door side.** The same room the other way: a locker with things in it, a cold tube on the ceiling, a door | ![The locker](images/locker.jpg) |
| **The range.** A long tiled hall in teal light with water on its floor, seen from a dark stand over a tool held in both hands | ![The range](images/dock.jpg) |

It also passes over two menus: a sheet of what is carried, with the person
standing in the middle of it, and a tree of abilities. Here they are the Kit
and the Traits.

### What is taken from it, and what is not

Taken: the list of views and their order of importance, the distance and
height of each camera, the direction, amount and colour of the light, the
kinds of information on the instruments (place, clock, job, distance, speed,
charges, keys), the pace, and how good it has to look.

Not taken: anything that belongs to that game. Its name, city, districts,
firms, people, story, words, vehicles, weapons, signs, murals, interface
artwork, level plans, music and sounds are not here, and nothing here is
drawn to resemble them closely enough to be taken for them. Where the film
shows a thing of theirs, a thing of ours stands in its place and does the
same job in the picture. A view is done when the light and the composition
hold beside the film, not when the content does.

### When a view is done

1. It has been looked at beside the frame it answers to, at the same size.
2. `node tools/compare.cjs` says so. It cuts the same window out of both (from
   2 to 76 % across and 5 to 60 % down, which in the film is free of
   instruments and captions), sorts it by brightness, and compares two things:
   how bright the darkest tenth, the quarter, the half, three quarters and
   nine tenths of it are, and what colour each band of brightness has. A view
   holds while it is, on average, no more than **0.6 of a stop** of light and
   **12 steps of 255** in colour away.

The numbers of the pictures in this repository:

<!-- table compare -->

| view | the film: brightness at 10, 25, 50, 75, 90 % | the build | light off by | colour off by |
| --- | --- | --- | --- | --- |
| The street at speed | 25, 32, 51, 83, 112 | 26, 35, 52, 86, 149 | 0.25 stops | 7 of 255 |
| The split | 21, 29, 42, 71, 114 | 21, 27, 46, 84, 132 | 0.25 stops | 5 of 255 |
| Past the van | 27, 39, 53, 96, 149 | 19, 26, 45, 86, 133 | 0.54 stops | 11 of 255 |
| The painted wall | 16, 21, 35, 52, 85 | 15, 20, 35, 64, 99 | 0.24 stops | 6 of 255 |
| The quay by daylight | 20, 25, 35, 52, 84 | 19, 24, 37, 76, 140 | 0.56 stops | 4 of 255 |
| The market at night | 15, 18, 23, 31, 51 | 13, 17, 21, 32, 72 | 0.30 stops | 5 of 255 |
| The gallery | 16, 20, 28, 38, 55 | 14, 17, 30, 47, 89 | 0.51 stops | 3 of 255 |
| Home, the lit niche | 22, 27, 34, 48, 92 | 21, 25, 39, 70, 104 | 0.39 stops | 3 of 255 |
| Home, the door side | 26, 30, 36, 50, 65 | 23, 27, 34, 64, 102 | 0.50 stops | 4 of 255 |
| The range | 20, 22, 29, 47, 81 | 17, 24, 35, 53, 84 | 0.27 stops | 2 of 255 |

<!-- end -->

The build is a little brighter in its lights than the film nearly everywhere.
That is meant: the film is a phone's recording of a compressed video, and its
lamps have lost their tops.

## The city

Saltglass lies behind a sea wall, and everything in it has been chosen by salt
water. That one idea decides what things look like, and keeps them from
looking like every other city of the future.

- **It is built of what the sea cannot eat.** Salt-glazed stoneware, brick,
  bronze, glass, tarred timber. Towers are stacks of glazed collars like
  insulators; the old quarter is bottle kilns made into flats; the lock towers
  are thrown on a wheel.
- **Lamps are floats.** Street lamps hang on bent rods like fishing poles,
  strings of glass floats light the market, the head lamp of the bike is one.
- **People dress for weather.** Oilskins, storm hats, hoods, hems of lamp
  tape, glass over the eyes. Nobody has chrome in them.
- **Signs are printed first and lit second.** Flat colour, a big plain
  drawing, few words, as on a tin: Eel Cola, Tidewell Mutual, Noctuary, Grey
  Heron ferries, Brine Radio. Neon is for doors.
- **Two scripts.** The letters are the city's own, drawn for this demo, with
  a harbour stencil for the large sizes. The old script on lintels and hems,
  Tidehand, spells nothing.

Avoided on purpose: magenta and cyan over everything, rain at all times,
holograms of people, kanji as wallpaper, glitches and scan lines over the
picture, dragons.

### Colour

| | |
| --- | --- |
| at the wall, 17:20 | salt haze, a low sun over the water, long shade |
| in the streets, 17:30 | teal shade, warm paint and lamps kept warm, ochre lines, the sky a pale slot |
| market, 18:30 on | near black; lamps apricot and ivory, one shop, sea green for the ways down |
| gallery | olive and ochre from the lamps, cold tubes between |
| home | the warmest place there is, with one cold tube by the door |
| dry dock | teal light from under the water line, a brown stand |

The colour of the shade is the film's (`grade.mid` in `src/assets/air.js`),
not the lamps': lamps have the colours of lamps, and the grade is judged in
the finished picture.

## The evening

| | place | what happens | what it is for |
| --- | --- | --- | --- |
| 1 | the wall, the streets | Odile rings, the box has to be at Eel Stairs, and Tide Gate 4 comes down at twenty to six | speed, traffic, the city |
| 2 | Eel Stairs | give the box to Hedda; there is a painted heron to find | faces, crowd, the first quiet |
| 3 | Kiln House, 14·06 | home: feed the eels, sit by the round window, take the Kittiwake | a private place |
| 4 | Dry Dock 9 | Marit Sund trues it; three strings of glass | aim, light, noise |
| 5 | all of it | ride, shoot, go home, sleep until dusk and start again | |

Nobody is hurt in Saltglass. The tool throws a line of glowing glass across
gaps; pointed at a person it does nothing and says so. There is nothing to
lose except time and the corners of the box, and missing the gate is a scene
of its own: the leaf comes down and one ducks under it.

People speak in short, dry sentences. They know Tern, the courier, better than
the player does. What they say is shown; what is heard is a voice without
words.

## How it should feel

- **The ride.** Heavy at a standstill, light at speed. The bike leans before
  it turns. Gaps between cars are the game: there is always one, and it is
  always a little late. Touching a car costs speed and a corner of the box,
  never the ride. 120 to 140 km/h is the speed at which the street is best.
- **On foot.** Walking pace is for looking. Everything one can do says so when
  it is near and in sight, with one key.
- **The range.** The first string teaches where the floats hang, the second
  moves them, the third moves them faster. A clean run is worth a grin from
  Marit, not a trophy.

## The instruments

A harbour pilot's, not a soldier's: a bearing tape with the clock and the
height of the tide, a docket for the job, a round scope whose rim is the
speedometer, three glass vials for what is left in the tool. Ivory is what is,
coral is what wants something, sea green is places. They step back when
somebody speaks. On a phone they move out from under the thumbs.

## What it is not

Not an open world, not a shooter, not a simulator. One road, four places, one
evening. Everything added should make one of those better before it adds a
fifth.
