# Saltglass: tools

Everything runs with Node 20 or later and nothing installed. The scripts
ending in `.cjs` drive a browser and need
[Playwright](https://playwright.dev/) available to Node; it is not a
dependency of the demo. If it is installed globally:
`export NODE_PATH=$(npm root -g)`. `$CHROME` names another browser,
`$URL` another address.

| | what it does | takes, on two cores |
| --- | --- | --- |
| `npm run dev` | serves the source, http://localhost:5200 | |
| `npm run build` | `dist/`: one page, one script | a second |
| `npm run build:single` | also `dist-single/saltglass.html`, everything in one file | |
| `npm run preview` | serves `dist/`, http://localhost:4200 | |
| `node tools/unit.mjs [section …]` | tests without a browser | half a minute |
| `node tools/playtest.cjs [part …]` | plays the build through its real inputs | five minutes |
| `node tools/soundtest.cjs` | renders its sound and measures it | two minutes |
| `node tools/screenshots.cjs [name …]` | every picture of the documents, from the dev server | twenty minutes |
| `node tools/compare.cjs` | the pictures against the film's numbers | seconds |
| `node tools/tables.mjs` | the tables of spec.md, from the source | seconds |

Do not rebuild `dist/` while a test runs against the preview.

The code is laid out by [Prettier](https://prettier.io/) with
`.prettierrc.json` (not a dependency either); shaders and styles inside the
strings are laid out by hand in the same manner.

## What the tests look at

**`unit.mjs`**, sections: `shapes` (volumes, normals, skin weights), `pace`
(the governor on eleven made-up machines, a phone that saves power among
them), `road`, `bike`, `traffic` (three laps, nobody drives through anybody),
`thumbs` (how fast it rolls by itself on glass), `range`, `words` (nothing
said in one language only), `walls` (one can get everywhere, and nowhere
else), `clear` (nothing hangs over the lanes), `story` (the whole evening from
the wall to the last string, with the gate made and missed), `source` (layers,
no dice, no clock, nothing fetched, the build parses and stays under 700 KB),
`docs` (tables and links).

**`playtest.cjs`**, parts: `title`, `ride`, `foot`, `home`, `dock`, `menus`,
`pad`, `touch`, `screen` (twelve phone screens in two languages, some with a
browser's bars or a notch: no instrument, caption or button lies on another or
under an edge, no sheet hangs over it), `storage` (with and without),
`refused` (a browser that has less, inside a page that allows less: no storage,
no pads, no locked pointer, its own letters refused, half floats only), `same`
(the same moment twice is the same picture). Any error of the page or of WebGL
fails it.

**`soundtest.cjs`**: every sound is there, none clips, the motor climbs with
the speed, off is off, and a page out of sight is silent.

## Staging

`?manual` starts the page with time standing still. `window.__saltglass` is
the handle: `game`, `show`, `ui`, `sound`, `input`, `R` (the renderer), `gov`,
the frames `quay`, `kiln`, `dock`, and

| | |
| --- | --- |
| `skip(s)` | lets s seconds pass without drawing |
| `settle(n, step)` | draws n frames until the picture is steady, says what it cost |
| `turn(dt)` | one turn of the page: hands, game, picture, sound |

`game.chapter('ride' \| 'market' \| 'home' \| 'dock')` goes to a part of the
evening. `show.photo = { eye, aim, fov }` puts a camera about the bike (back,
right, up in metres), or anywhere with `{ at, to }`. `show.tune = (env) => …`
changes the air of every picture, for trying a look out. The words the
pictures are staged with (`stand`, `ring`, `road`, `calm`) are at the top of
`screenshots.cjs`.

`model.html?m=bike|cars|tool|faces|people` on the dev server is a turntable
for one thing.

## Comparing with the film

`tools/views.json` holds what was measured from ten frames of the recording:
brightness at five points of its spread and the mean colour of seven bands,
over a window from 2 to 76 % across and 5 to 60 % down, which in the film is
free of instruments and captions. `compare.cjs` measures the pictures the same
way. `--measure picture.jpg` prints the numbers of any picture; `--skip
x0,y0,x1,y1;…` leaves out parts of it.

## What has been verified

- All of the above, in headless Chromium 1243 (Playwright) on SwiftShader,
  that is WebGL 2 in software, on Linux; every tier draws, without a WebGL
  error, at 1280 × 720 and on twelve phone screens with emulated touch.
- The one-file build in a sandboxed frame of another page, under a policy that
  allows nothing but the page's own script and style.
- Every program against the least WebGL 2 promises: at most 182 uniform
  vectors, 11 samplers and 10 varyings.
- The ten views, by eye beside the film and by `compare.cjs`.
- Same input, same picture, on this one machine.

## What has not been verified

- **A real graphics card, and so every frame rate.** Software WebGL draws a
  frame at `high` in one to three seconds. That `high` is right for a desktop
  card and `medium` for a recent phone is an estimate from the size of the
  work, not a measurement; the governor is there for when it is wrong, and has
  only met made-up machines and this one.
- **Real phones**: heat, memory, thumbs, notches, the address bar, Safari's
  rules for sound and full screen.
- **Safari and Firefox.** Nothing in it is known to be missing there. What
  Safari is known to lack or to refuse is taken away in the test `refused`,
  and it plays; that is not the same as having run there.
- **A real gamepad.** Tested with a made-up one of the standard layout.
- **Sound by ear.** Levels, spectra and clipping were measured; nobody has
  listened to the mix.
- Colours on a calibrated screen; the film was a phone's recording of a
  compressed video to begin with.
