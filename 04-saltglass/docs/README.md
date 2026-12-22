# Saltglass: documentation

What the demo is meant to be, what it actually does, and how the unusual parts
work. Written for whoever changes it next.

![The wall at twenty-five past five](images/wall.jpg)

| Document | What it answers |
| --- | --- |
| [design.md](design.md) | What is this meant to be? The film it answers to, view by view, and how near it comes; the city and its rules; the evening; how it should feel. These are the targets. |
| [spec.md](spec.md) | What does the build do, in numbers? The road, the bike, the cars, cameras, walking, the range, the story, instruments, controls, options, URL parameters, light by the hour, tiers, sound. |
| [engine.md](engine.md) | How is a picture made? Every pass and what it writes, lamps, lit air, light probes, fog, film, memory, what is easy to break, how to add to it. |
| [techniques.md](techniques.md) | How do the tricky parts work: the one road, solid and grown things, house fronts with rooms, the wet street, the sea, letters without a font file, traffic, the story as scripts, the same evening twice, sound, measuring against a film, the build without a bundler. |
| [tools.md](tools.md) | The scripts: tests, pictures, comparison, turntable, the page's handle; and what has and has not been verified. |
| [ideas.md](ideas.md) | What still falls short, and what to do next. |

| | |
| --- | --- |
| ![The market at night](images/night.jpg) | ![The range](images/dock.jpg) |

## Keeping this current

These documents describe the code as it is. They are only worth having while
that stays true, so the rule for every change is:

1. **Change the docs in the same commit as the code.** `node tools/tables.mjs`
   rewrites the tables of spec.md that come straight from the source, and
   `node tools/unit.mjs` fails when one is out of date or a link leads
   nowhere; everything else in it is on your honour. New trick: add it to
   techniques.md. Idea done: move it out of ideas.md.
2. **Regenerate the pictures after any visual change** and look at each:

   ```bash
   npm run dev                       # in another terminal
   node tools/screenshots.cjs        # docs/images/*.jpg and public/og.jpg
   node tools/compare.cjs --write    # are the ten views still where the film is? also fills design.md
   ```

   If a staged camera no longer frames its subject well, fix it in `SHOTS` in
   the script.
3. **Keep "What has not been verified" in tools.md honest.**
