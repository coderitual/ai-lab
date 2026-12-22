# Saltglass

An evening in a harbour city behind a sea wall. A courier rides the wall into
town at sunset with a sealed box and a gate about to close ahead, crosses a
night market, fetches a tool from a cabin on the fourteenth floor of an old
kiln, and shoots at glass in a flooded dry dock. Keyboard and mouse, gamepad
or touch, on a desktop or a phone, in English and Polish.

![The street at half past five, from behind the rider](docs/images/ride.jpg)

| | |
| --- | --- |
| ![On top of the sea wall, 17:25](docs/images/wall.jpg) | ![Tide Gate 4 and the closed lane](docs/images/split.jpg) |
| ![The market under the road](docs/images/market.jpg) | ![The gallery on the fourteenth floor](docs/images/gallery.jpg) |
| ![Home, the bunk](docs/images/cabin.jpg) | ![The range in the dry dock](docs/images/dock.jpg) |

It has no dependencies at all: a WebGL 2 renderer of its own (deferred, with
clustered lamps, light probes, screen reflections, lit air and a film grade),
people grown from distance fields, a typeface drawn as strokes and packed into
a font in memory, and music that writes itself. There are no model, texture,
font or audio files, and nothing is fetched at run time. The build is one
script.

## Controls

| | keyboard and mouse | gamepad | touch |
| --- | --- | --- | --- |
| ride: throttle, brake | W, S or Space | right, left trigger | the bike rolls by itself; GO, BRAKE |
| ride: steer | A, D (or ←, →) | left stick | left thumb, anywhere on that side |
| ride: camera | C | Y | VIEW |
| on foot: walk, run, crouch | W A S D, Shift, Ctrl | left stick, press it, B | left thumb (push it all the way to run), LOW |
| look round | mouse | right stick | right thumb, anywhere on that side |
| do what is offered | F or E | X | tap it |
| tool: draw, fire, aim, reload | Q, left and right button, R | Y, right and left trigger, X | TOOL, FIRE, AIM, LOAD |
| answer the telephone | T | up | tap the picture |
| answer in a talk | 1, 2 | A, Y | tap it |
| kit, traits, chart, options | Tab, K, M, Esc | Start | KIT |

| | |
| --- | --- |
| ![On a phone held sideways](docs/images/phone.jpg) | ![The kit](docs/images/kit.jpg) |

## Run, build, test

Node 20 or later; there is nothing to install.

```bash
npm run dev                # http://localhost:5200, the source as it is
npm run build              # dist/, static, relative paths
npm run build:single       # also dist-single/saltglass.html, all in one file
npm run preview            # http://localhost:4200, the build

node tools/unit.mjs        # shapes, road, bike, traffic, walls, range, words, the whole evening (Node)
node tools/playtest.cjs    # the build in headless Chromium, by keys, mouse, gamepad and fingers
node tools/soundtest.cjs   # its sound, measured
node tools/screenshots.cjs # every picture of these documents, against the dev server
node tools/compare.cjs     # those pictures against the numbers of the film they answer to
```

The browser scripts need Playwright available to Node (it is not a project
dependency). Developed and tested only in headless Chromium on software
WebGL: see [docs/tools.md](docs/tools.md) for what has and has not been
verified.

`?at=ride|market|home|dock`, `?q=low|medium|high`, `?lang=en|pl`, `?seed=` and
more are listed in [docs/spec.md](docs/spec.md#url-parameters).

## Documentation

[docs/](docs/): the design and the film it is measured against, the spec in
numbers, the frame, the techniques, the tools and what is next.

It is an original game. A recording of a large, well-known first-person game
was given as the spec for which views there are, how they are lit and how good
they have to look; nothing of that game's (name, city, firms, people, story,
vehicles, weapons, signs, interface artwork, levels, music) is used.
