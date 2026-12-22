# Saltglass: the frame

How a picture is made. The code is in `src/engine/`, which knows nothing of
cities or bikes: `Renderer.js` runs the passes, `passes.js` holds their
shaders, `glsl.js` what the shaders share, `lights.js` the lamps, `gl.js` a
thin layer over WebGL 2. There is no library.

## In one paragraph

Everything solid is drawn once into four thin textures (what it is made of),
then lamps, sun and light probes are added up over the whole picture at once.
That is why there can be up to 256 lamps in it, which is what a wet city at
night consists of. Reflections, occlusion and lit air are found at half size
from the same textures; then the frames are averaged over time, which hides
that most of it was only sampled; then it is exposed, graded and grained like
film.

## The passes

| | pass | writes | at `low` |
| --- | --- | --- | --- |
| 1 | shadow maps: three boxes round the view for the sun, a tile each for the lamps chosen to cast | one depth atlas | smaller |
| 2 | surfaces | colour and roughness (`rgba8`, colour stored as its square root); normal and class (`rgb10_a2`); glow, occlusion and metal (`rgba16f`); movement (`rg16f`); depth | |
| 3 | depth in metres, half size, nearest and farthest of four in a chequerboard | `r32f` | |
| 4 | ambient occlusion from the horizon, half size, and its blur | `rg16f` ×2 | left out |
| 5 | light: probes, sun, lamps | `rgba16f` | |
| 6 | reflections on the screen, half size, one ray a pixel, and their blur | `rgba16f` ×2, over a blurred copy of 5 | left out |
| 7 | light in the air, half size: the sun's shafts, then a box for each lamp that has a halo | `rgba16f` | no shafts |
| 8 | together: light, reflections or probes, fog, sky, sun's disc, halos | `rgba16f` | |
| 9 | what is see-through: steam, spray, splinters, sparks, eels (`src/assets/fx.js`) | the same, against the depth | |
| 10 | steadying over time | `rgba16f`, two in turn | |
| 11 | motion blur along each pixel's own way | `rgba16f` | left out |
| 12 | glow: down through 5 or 6 levels and up again | `rgba16f` | 5 |
| 13 | film: lens, exposure, halation, curve, grade, vignette, grain, onto the canvas | the canvas | |

Tiers and their numbers: [spec.md](spec.md#quality-tiers).

### What a surface leaves behind

`putSurf(albedo, roughness, normal, class, emission, occlusion, metal)` in
`solid.js` is the only way in. The class is 0 for ordinary things, 1 for
lacquer (a clear second gloss) and 2 for cloth (light wraps round it, no
sharp gloss). Occlusion and metal share a channel: 64 steps in the whole part,
metal in the fraction.

The programs that call it are in `src/assets/surfaces.js`: `std`, `skin`,
`facade`, `road`, `screen`, `water`.

### Lamps

Points, spots, tubes and panels (`lights.js`). Each frame the nearest and
brightest 256 are sorted into 16 × 9 tiles by 24 slices of depth up to 220 m,
and each pixel only looks at the list of its own cell. Tubes and panels are
lit from the point of theirs nearest to the mirrored ray. A lamp has a
`range` beyond which it is nothing at all; it fades out towards it.

`env.lamps` is the strength of all lamps against the day (0.22 in the street
at half past five); a lamp marked `steady` keeps its own.

Lamps that ask for a shadow get one by nearness: 4 beside the sun, 8 without
it.

### Lit air

Every lamp with a `halo` draws the rectangle its reach covers on the screen
and adds up what the mist gives back along the ray, with the samples at equal
angles seen from the lamp. That is cheap for one and dear for two hundred, so
there is a budget: rectangles are sorted by what they show for their size and
drawn until they have covered the picture `haze` times over; the last ones
fade.

### Light probes

59 places keep a small octahedral picture of what is round them, blurred for
five roughnesses, and the light it sheds. They are taken by the same passes
as the picture (`bakeProbe`), six views each, along the road when the page
starts and in the rooms on arrival. Up to eight are blended at a time by the
boxes they speak for; in rooms the reflection is bent to the box. As the sky
darkens outdoors, `probeGain` follows it instead of taking them anew.

They are what the wet road mirrors when a ray finds nothing on the screen, so
each road probe is taken in the air of its own place (see `bakeOne` in
`src/game/Show.js`).

### Fog

Exponential, thinner with height, coloured by the sky in that direction and
by the sun near it; from `fog.near` metres on, so that the wall beside one
stays clear while the end of the street is blue. In rooms the fog has a colour
of its own and ends after 16 m, at the window.

### Steadying

Each frame is shifted by a part of a pixel (16 steps) and blended into the
last one by 8.5 %, up to 24 % where things move fast. The old colour is
clipped to what the new neighbourhood allows. Everything noisy above relies on
it: noise is `ign(pixel, frame)`, never anything else.

### Film

`FS_FINAL`, in this order: fringe and sharpening, glow, the red ring of
halation, exposure (the hour's, corrected by at most a factor of 0.4 to 2.6
towards `grade.key`), vignette, a filmic curve on slightly mixed channels so
that bright lamps go pale instead of garish, contrast, saturation, the colour
of the shade (`grade.mid`: only where it is dark, and hardly on what is warm),
the lights, the blacks, grain.

Looks are tuned in the finished picture:
`__saltglass.show.tune = (env) => { env.grade.sat = 1.2 }` on the console
changes them live; what is good goes into `src/assets/air.js`.

## Keeping it moving

`Governor.js` measures whole seconds and changes the size of the picture
first and what is in it second; the steps are in the spec. A size that proved
too much is tried again only after a long quiet time, and where drawing less
does not help it stops drawing less. `Renderer.lite` says what is left out:
passes are skipped and their textures cleared once, nothing is compiled anew.

## Memory

At one million pixels (`medium`): about 75 MB for the frame, 17 for the
shadows, 70 for geometry, 17 (phones) or 67 for the materials, 6 for each
page of printed matter, 8 for the sky and the probes.

## Things about the frame that are easy to break

- **The uniform block.** `FRAME` in `glsl.js` and `writeFrame` in
  `Renderer.js` list the same 33 vectors in the same order. Change both.
- **Movement needs last frame's matrices.** A mover whose `prev` is not
  carried over smears; after a cut `cast.cut()` must run, or everything flies
  in from where it was.
- **`fresh()` or `bind()`.** A pass that covers its whole target binds it with
  `fresh()`, which says that nothing of the old picture is needed: phones draw
  in tiles and would fetch it from memory first. A pass that blends, or covers
  a part, must use `bind()`.
- **A new pass at half size** reads depth with `texelFetch(tLinZ)`, not
  `gDepth`, and is brought up again by the depth-aware `up()` of the
  composition. Plain bilinear leaks light round edges.
- **Reading a texture that is being written.** The scene and the history
  change places; the probe's light is read from a level no target is bound
  to. A driver may not complain, it only draws rubbish.
- **Roughness past 0.62** gets no ray on the screen. The sea uses it: far
  off, its waves are roughness.
- **`discard`** in the solid pass costs phones their early depth test. Only
  art with holes, nets and gratings do it.
- **Lamp shadows are a budget of nearness**, so a lamp that must cast at a
  given spot needs a high `shadow` weight or fewer rivals.
- **Nothing is compiled during play.** All programs exist from the start;
  a surface added later must be in `makeSurfaces`.
- **The picture is only the same twice** if nothing in a shader reads the
  clock other than `uCam.w` (the game's time) and `uMisc.w` (the frame).

## Adding to it

- **A thing:** build it in `src/assets/` with a `Mesh`, `use()` a material,
  `tint()` it, put it into a `site` of the `World`. It is cast, lit,
  reflected and fogged without further ado.
- **A lamp:** `s.light({ type, pos, color, range, halo })` in the same site.
  Think of `range` as its cost.
- **A place:** a zone in `Z` (`World.js`), a frame function, light probes, an
  air in `PLACES`, a line in `Show.arrive`, walls for the `Walker`.
- **A look for a surface:** a fragment program ending in `putSurf`, a name in
  `makeSurfaces`.
