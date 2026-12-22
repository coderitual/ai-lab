#!/usr/bin/env node
// Is it done? Puts numbers to every staged view beside the numbers of the frame of film it answers to.
//
// The film itself is not in the repository, only what was measured from it: tools/views.json holds, for each view, how
// the brightness is spread (percentiles) and the mean colour of each band of brightness. This measures the staged
// pictures in the same way and says how far off they are, in stops of light and in steps of colour (of 255).
//
//   node tools/compare.cjs                 docs/images against views.json; --write: also into docs/design.md
//   node tools/compare.cjs --dir DIR       other pictures
//   node tools/compare.cjs --measure a.jpg [--skip x0,y0,x1,y1;…]    the numbers of one picture, as JSON

const { readFileSync, writeFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { launch } = require('./browser.cjs');

const args = process.argv.slice(2),
  has = (n) => {
    const i = args.indexOf(n);
    if (i < 0) return false;
    args.splice(i, 1);
    return true;
  },
  opt = (n, d) => {
    const i = args.indexOf(n);
    return i < 0 ? d : args.splice(i, 2)[1];
  };
const write = has('--write'),
  dir = opt('--dir', join(__dirname, '../docs/images')),
  one = opt('--measure', null),
  skip = opt('--skip', '');
const BANDS = [6, 14, 24, 40, 64, 100, 150, 256];
/** A view holds while it is no further from the film than 0.6 of a stop of light and 12 steps of 255 in colour. */
const misses = (r) => r.stops > 0.6 || r.colour > 12;

/** In the page: the part of a picture that is not HUD or caption, as percentiles and colours by brightness. */
async function measure(page, file, holes = []) {
  const url = `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`;
  return page.evaluate(
    async ([src, holes, BANDS]) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      const W = 640,
        H = 360,
        c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data,
        x0 = Math.round(W * 0.02),
        x1 = Math.round(W * 0.76),
        y0 = Math.round(H * 0.05),
        y1 = Math.round(H * 0.6),
        L = [],
        B = BANDS.slice(1).map(() => [0, 0, 0, 0]);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          if (holes.some(([a, b, e, f]) => x >= a * W && x < e * W && y >= b * H && y < f * H)) continue;
          const i = (y * W + x) * 4,
            r = d[i],
            q = d[i + 1],
            b = d[i + 2],
            l = 0.2126 * r + 0.7152 * q + 0.0722 * b;
          L.push(l);
          for (let k = 0; k < B.length; k++)
            if (l >= BANDS[k] && l < BANDS[k + 1]) {
              B[k][0]++;
              B[k][1] += r;
              B[k][2] += q;
              B[k][3] += b;
            }
        }
      L.sort((a, b) => a - b);
      return {
        light: [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => Math.round(L[Math.floor(p * (L.length - 1))])),
        bands: B.map((b) =>
          b[0] < 40
            ? null
            : { share: +(b[0] / L.length).toFixed(3), rgb: [1, 2, 3].map((k) => Math.round(b[k] / b[0])) },
        ),
      };
    },
    [url, holes, BANDS],
  );
}

(async () => {
  const b = await launch(),
    page = await (await b.newContext()).newPage();
  if (one) {
    console.log(
      JSON.stringify(await measure(page, one, skip ? skip.split(';').map((r) => r.split(',').map(Number)) : [])),
    );
    await b.close();
    return;
  }
  const views = JSON.parse(readFileSync(join(__dirname, 'views.json'), 'utf8')),
    rows = [];
  for (const v of views) {
    const f = join(dir, `${v.shot}.jpg`);
    if (!existsSync(f)) {
      console.log(`${v.shot}: no picture`);
      continue;
    }
    const m = await measure(page, f);
    // stops: how much brighter or darker each fifth of the picture is, above a floor that stands for a screen's black
    const st = m.light.map((l, i) => Math.log2(((l + 12) / (v.light[i] + 12)) ** 2.2)),
      stops = st.reduce((a, s) => a + Math.abs(s), 0) / st.length;
    let col = 0,
      w = 0;
    v.bands.forEach((q, i) => {
      if (!q || !m.bands[i]) return;
      const e = Math.hypot(...q.rgb.map((c, k) => c - m.bands[i].rgb[k])) / Math.sqrt(3);
      col += e * q.share;
      w += q.share;
    });
    rows.push({ v, m, stops, colour: col / w });
  }
  for (const r of rows) {
    const { v, m, stops, colour } = r;
    console.log(
      `${v.shot.padEnd(9)} light ${stops.toFixed(2)} stops, colour ${colour.toFixed(1)} of 255 `,
      `film ${v.light.join(' ')}  build ${m.light.join(' ')}${misses(r) ? '  <- not there yet' : ''}`,
    );
  }
  if (write) {
    const doc = join(__dirname, '../docs/design.md'),
      head = ['view', 'the film: brightness at 10, 25, 50, 75, 90 %', 'the build', 'light off by', 'colour off by'],
      body = rows.map(({ v, m, stops, colour }) => {
        const c = `${colour.toFixed(0)} of 255`;
        return [v.name, v.light.join(', '), m.light.join(', '), `${stops.toFixed(2)} stops`, c];
      }),
      table = [head, head.map(() => '---'), ...body].map((r) => `| ${r.join(' | ')} |`).join('\n');
    const text = readFileSync(doc, 'utf8'),
      place = /(<!-- table compare -->\n)[\s\S]*?(<!-- end -->)/;
    if (!place.test(text)) throw new Error('docs/design.md has no place for the table');
    writeFileSync(
      doc,
      text.replace(place, (_, a, z) => `${a}\n${table}\n\n${z}`),
    );
  }
  await b.close();
  const off = rows.filter(misses);
  console.log(
    off.length ? `${off.length} of ${rows.length} views are not there yet` : `all ${rows.length} views hold`,
  );
  process.exit(off.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
