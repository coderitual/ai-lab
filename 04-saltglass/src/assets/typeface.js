// The city's own letters: skeletons of lines and arcs, stroked to a weight and packed into a TrueType font in memory,
// so that the page's text, the signs and the posters all speak with one voice and no font file is needed.
//
// Three cuts of one skeleton: Text (interface), Display (heavy, with the gaps of a harbour stencil) and Fine; and
// Tidehand, the city's old script: made-up signs that spell nothing.

const D2R = Math.PI / 180;

// ---- skeletons. All in units of 1/1000 em. h: half the stroke; g: the stencil gap (0 in the text cut).
function skeletons(h, g) {
  const C = 700 - h,
    X = 500 - h,
    B = h,
    DS = -190 + h,
    M = 350,
    k = g;
  const arc = (cx, cy, rx, ry, a0, a1) => {
    const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 9)),
      p = [];
    for (let i = 0; i <= n; i++) {
      const a = (a0 + ((a1 - a0) * i) / n) * D2R;
      p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return p;
  };
  const ring = (cx, cy, rx, ry) => ({ ring: arc(cx, cy, rx, ry, 0, 360).slice(0, -1) });
  const dot = (x, y, r = h * 1.25) => ({ dot: [x, y, r] });
  const l = (...v) => {
    const p = [];
    for (let i = 0; i < v.length; i += 2) p.push([v[i], v[i + 1]]);
    return p;
  };
  const L = 70 + h; // left stem
  const O = (w) => ({ c: L + w / 2 - h, rx: w / 2 });
  const cap = (w) => {
    const R = L + w;
    return R;
  };
  const G = {};
  const set = (ch, a, ...s) => (G[ch] = { a, s });

  // capitals
  {
    const R = cap(440),
      m = (L + R) / 2;
    set('A', R + h + 70, l(L - 24, 0, m, C + h * 0.3, R + 24, 0), l(L + 74 + k, 178, R - 74 - k, 178));
  }
  {
    const r = (C - M) / 2,
      r2 = (M - B) / 2,
      R = L + 330;
    set(
      'B',
      R + 66 + h + 40,
      l(L, 0, L, 700),
      [...l(L + k, C), ...arc(R - 130, C - r, 120, r, 90, -90), [L + k, M]],
      [...l(L + k, M), ...arc(R - 100, M - r2, 140, r2, 90, -90), [L + k, B]],
    );
  }
  {
    const w = 470,
      o = O(w);
    set('C', L + w + 4 + h, arc(o.c + 10, M, o.rx, C - M, 48, 312));
  }
  {
    const R = L + 400;
    set('D', R + h + 66, l(L, 0, L, 700), [[L + k, C], ...arc(R - 230, M, 230, C - M, 90, -90), [L + k, B]]);
  }
  set('E', L + 350 + h + 30, l(L + 340, C, L, C, L, B, L + 340, B), l(L + k, M, L + 290, M));
  set('F', L + 330 + h + 20, l(L + 330, C, L, C, L, 0), l(L + k, M, L + 280, M));
  {
    const w = 480,
      o = O(w);
    set(
      'G',
      L + w + h + 62,
      [...arc(o.c + 10, M, o.rx, C - M, 48, 340)],
      l(o.c + 60 + k, M - 40, o.c + 10 + o.rx, M - 40, o.c + 10 + o.rx, B + 60),
    );
  }
  {
    const R = L + 410;
    set('H', R + h + 70, l(L, 0, L, 700), l(R, 0, R, 700), l(L + k, M, R - k, M));
  }
  set('I', 2 * L, l(L, 0, L, 700));
  {
    const R = L + 270;
    set('J', R + h + 66, [[R, 700], ...arc(R - 150, B + 150, 150, 150, 0, -150)]);
  }
  {
    const R = L + 390;
    set('K', R + h + 40, l(L, 0, L, 700), l(R, 700, L + 30 + k, M - 40), l(L + 150, M + 72, R + 16, 0));
  }
  set('L', L + 330 + h + 22, l(L, 700, L, B, L + 330, B));
  {
    const R = L + 520,
      m = (L + R) / 2;
    set('M', R + h + 70, l(L, 0, L, C, m, 210, R, C, R, 0));
  }
  {
    const R = L + 410;
    set('N', R + h + 70, l(L, 0, L, C, R, B, R, 700));
  }
  {
    const w = 540,
      o = O(w);
    set('O', L + w + h + 40, ring(o.c + 10, M, o.rx, C - M));
  }
  {
    const r = 180,
      R = L + 370;
    set('P', R + h + 46, l(L, 0, L, 700), [[L + k, C], ...arc(R - 180, C - r, 180, r, 90, -90), [L + k, C - 2 * r]]);
  }
  {
    const w = 540,
      o = O(w);
    set('Q', L + w + h + 40, ring(o.c + 10, M, o.rx, C - M), l(o.c + 70, 190, o.c + o.rx + 20, -20));
  }
  {
    const r = 175,
      R = L + 370;
    set(
      'R',
      R + h + 52,
      l(L, 0, L, 700),
      [[L + k, C], ...arc(R - 175, C - r, 175, r, 90, -90), [L + k, C - 2 * r]],
      l(L + 170, C - 2 * r, R + 6, 0),
    );
  }
  {
    const r = (C - B) / 4,
      c = L + 190;
    set('S', L + 390 + h + 40, [...arc(c, C - r, 188, r, 28, 270), ...arc(c, B + r, 198, r, 90, -152)]);
  }
  {
    const R = L + 420;
    set('T', R + 40, l(L - 40, C, R, C), l((L - 40 + R) / 2, C - k, (L - 40 + R) / 2, 0));
  }
  {
    const R = L + 400;
    set('U', R + h + 68, [[L, 700], ...arc((L + R) / 2, B + 200, 200, 200, 180, 360), [R, 700]]);
  }
  {
    const R = L + 420;
    set('V', R + h + 50, l(L - 26, 700, (L + R) / 2, B - h * 0.3, R + 26, 700));
  }
  {
    const R = L + 660,
      m = (L + R) / 2;
    set('W', R + h + 50, l(L - 26, 700, L + 160, B, m, C - 90, R - 160, B, R + 26, 700));
  }
  {
    const R = L + 400;
    set('X', R + h + 50, l(L - 14, 0, R + 14, 700), l(L - 14, 700, R + 14, 0));
  }
  {
    const R = L + 400,
      m = (L + R) / 2;
    set('Y', R + h + 46, l(L - 20, 700, m, M - 20, R + 20, 700), l(m, M - 20 - k, m, 0));
  }
  {
    const R = L + 380;
    set('Z', R + h + 56, l(L, C, R, C, L, B, R, B));
  }

  // small letters
  const r = (X - B) / 2,
    mx = (X + B) / 2,
    sl = 58 + h,
    bw = 350;
  {
    const R = sl + bw;
    set('a', R + h + 62, ring(sl + bw / 2, mx, bw / 2, r), l(R, 500, R, 0));
  }
  {
    const R = sl + bw;
    set('b', R + h + 46, l(sl, 740, sl, 0), ring(sl + bw / 2, mx, bw / 2, r));
  }
  set('c', sl + 320 + h + 20, arc(sl + 170, mx, 172, r, 46, 314));
  {
    const R = sl + bw;
    set('d', R + h + 62, ring(sl + bw / 2, mx, bw / 2, r), l(R, 740, R, 0));
  }
  set('e', sl + 345 + h + 40, [[sl + 6, mx - 4], [sl + 344, mx - 4], ...arc(sl + 174, mx, 172, r, 0, 318)]);
  set(
    'f',
    330,
    [
      [136 + h, 0],
      [136 + h, 590],
      ...arc(136 + h + 118, 590 + (740 - h - 590), 118, 740 - h - 590 + 0.01, 180, 90).map(([x, y]) => [
        x,
        y - (740 - h - 590),
      ]),
    ],
    l(50, X, 300, X),
  );
  {
    const R = sl + bw;
    set('g', R + h + 62, ring(sl + bw / 2, mx, bw / 2, r), [
      [R, 500],
      ...arc(R - bw / 2, DS + 130, bw / 2, 130, 0, -148),
    ]);
  }
  {
    const R = sl + 320;
    set('h', R + h + 56, l(sl, 740, sl, 0), [[sl, X - 170], ...arc((sl + R) / 2, X - 160, 160, 160, 180, 0), [R, 0]]);
  }
  set('i', 2 * sl, l(sl, 500, sl, 0), dot(sl, 650));
  set('j', 2 * sl + 10, [[sl + 10, 500], ...arc(sl - 90, DS + 100, 100, 100, 0, -90)], dot(sl + 10, 650));
  {
    const R = sl + 290;
    set('k', R + h + 36, l(sl, 740, sl, 0), l(R, 500, sl + 20, 205), l(sl + 118, 286, R + 14, 0));
  }
  set('l', 2 * sl + 16, [[sl, 740], ...arc(sl + 78, B + 78, 78, 78, 180, 270)]);
  {
    const w = 270,
      R = sl + 2 * w;
    set(
      'm',
      R + h + 56,
      l(sl, 500, sl, 0),
      [[sl, X - 140], ...arc(sl + w / 2, X - 135, w / 2, 135, 180, 0), [sl + w, 0]],
      [[sl + w, X - 140], ...arc(sl + 1.5 * w, X - 135, w / 2, 135, 180, 0), [R, 0]],
    );
  }
  {
    const R = sl + 320;
    set('n', R + h + 56, l(sl, 500, sl, 0), [[sl, X - 170], ...arc((sl + R) / 2, X - 160, 160, 160, 180, 0), [R, 0]]);
  }
  set('o', sl + 370 + h + 42, ring(sl + 184, mx, 184, r));
  {
    const R = sl + bw;
    set('p', R + h + 46, l(sl, 500, sl, -190), ring(sl + bw / 2, mx, bw / 2, r));
  }
  {
    const R = sl + bw;
    set('q', R + h + 62, ring(sl + bw / 2, mx, bw / 2, r), l(R, 500, R, -190));
  }
  set('r', sl + 220 + h, l(sl, 500, sl, 0), [[sl, X - 180], ...arc(sl + 170, X - 170, 170, 170, 180, 78)]);
  {
    const q = (X - B) / 4,
      c = sl + 140;
    set('s', sl + 296 + h + 34, [...arc(c + 4, X - q, 138, q, 30, 270), ...arc(c + 4, B + q, 146, q, 90, -152)]);
  }
  set('t', 340, [[136 + h, 660], ...arc(136 + h + 92, B + 92, 92, 92, 180, 285)], l(46, X, 300, X));
  {
    const R = sl + 320;
    set('u', R + h + 58, [[sl, 500], ...arc((sl + R) / 2, B + 160, 160, 160, 180, 360), [R, 500]], l(R, 300, R, 0));
  }
  {
    const R = sl + 320;
    set('v', R + h + 38, l(sl - 24, 500, (sl + R) / 2, B - h * 0.2, R + 24, 500));
  }
  {
    const R = sl + 510,
      m = (sl + R) / 2;
    set('w', R + h + 38, l(sl - 24, 500, sl + 124, B, m, X - 50, R - 124, B, R + 24, 500));
  }
  {
    const R = sl + 300;
    set('x', R + h + 40, l(sl - 12, 0, R + 12, 500), l(sl - 12, 500, R + 12, 0));
  }
  {
    const R = sl + 320;
    set('y', R + h + 38, l(sl - 24, 500, (sl + R) / 2 + 6, B - 10), l(R + 24, 500, sl + 60, -190));
  }
  {
    const R = sl + 290;
    set('z', R + h + 46, l(sl, X, R, X, sl, B, R, B));
  }

  // figures, one width
  const N = 560,
    nl = 70 + h,
    nr = N - 70 - h,
    nm = N / 2,
    nx = (nr - nl) / 2;
  set('0', N, ring(nm, M, nx, C - M), dot(nm, M, h * 0.95));
  set('1', N, l(nl + 40, 560, nm + 20, C, nm + 20, 0));
  set('2', N, [...arc(nm, C - 190, nx, 190, 160, -28), [nl, B], [nr + 4, B]]);
  {
    const q = (C - B) / 4;
    set('3', N, [...arc(nm - 14, C - q, nx - 14, q, 148, -90), ...arc(nm - 14, B + q, nx, q, 90, -148)]);
  }
  set('4', N, l(nr - 70, 0, nr - 70, 700, nl - 14, 190, nr + 34, 190));
  set('5', N, [[nr - 14, C], [nl + 20, C], [nl + 6, M + 40], ...arc(nm - 6, B + 200, nx + 2, 206, 120, -140)]);
  set('6', N, ring(nm, B + 196, nx, 196), [[nr - 80, C + h * 0.6], ...arc(nm + 90, B + 210, nx + 88, 430, 128, 180)]);
  set('7', N, l(nl, C, nr, C, nl + 90, 0));
  {
    const q = (C - B) / 4;
    set('8', N, ring(nm, C - q, nx - 24, q), ring(nm, B + q, nx, q));
  }
  set('9', N, ring(nm, C - 196, nx, 196), [[nl + 80, B - h * 0.6], ...arc(nm - 90, C - 210, nx + 88, 430, -52, 0)]);

  // marks
  const sp = (a) => ({ a, s: [] });
  G[' '] = sp(260);
  set('.', 250, dot(125, h * 1.3));
  set(',', 250, l(150, h * 2, 90, -110));
  set(':', 250, dot(125, h * 1.3), dot(125, 430));
  set(';', 250, l(150, h * 2, 90, -110), dot(125, 430));
  set('!', 260, l(130, 700, 130, 220), dot(130, h * 1.3));
  set('?', 460, [...arc(225, C - 150, 150, 150, 165, -60), [230, 260], [230, 200]], dot(230, h * 1.3));
  set("'", 200, l(100, 700, 100, 520));
  set('"', 330, l(100, 700, 100, 520), l(230, 700, 230, 520));
  set('-', 400, l(70, 270, 330, 270));
  set('–', 560, l(60, 270, 500, 270));
  set('+', 560, l(80, 300, 480, 300), l(280, 100, 280, 500));
  set('=', 560, l(80, 210, 480, 210), l(80, 390, 480, 390));
  set('/', 430, l(50, -60, 380, 760));
  set('\\', 430, l(380, -60, 50, 760));
  set('(', 300, arc(330, 330, 210, 430, 128, 232));
  set(')', 300, arc(-30, 330, 210, 430, 52, -52));
  set('[', 300, l(230, 740, 110, 740, 110, -90, 230, -90));
  set(']', 300, l(70, 740, 190, 740, 190, -90, 70, -90));
  set('&', 660, [
    [600, 0],
    [210, 470],
    ...arc(300, C - 120, 120, 120, 200, -30),
    [150, 260],
    ...arc(280, B + 155, 190, 155, 160, 330),
    [560, 330],
  ]);
  set('%', 760, l(140, 0, 620, 700), ring(190, 520, 105, 130), ring(570, 180, 105, 130));
  set('#', 620, l(210, 60, 260, 640), l(390, 60, 440, 640), l(80, 240, 530, 240), l(100, 460, 550, 460));
  set('*', 420, l(210, 700, 210, 420), l(90, 630, 330, 490), l(90, 490, 330, 630));
  set('·', 260, dot(130, 330));
  set('•', 360, dot(180, 320, 80));
  set('°', 340, ring(170, 580, 90, 90));
  set('→', 700, l(70, 330, 600, 330), l(420, 520, 612, 330, 420, 140));
  set('←', 700, l(630, 330, 100, 330), l(280, 520, 88, 330, 280, 140));
  set('↑', 560, l(280, 40, 280, 620), l(90, 430, 280, 632, 470, 430));
  set('↓', 560, l(280, 660, 280, 80), l(90, 270, 280, 68, 470, 270));
  set('×', 520, l(110, 150, 410, 450), l(110, 450, 410, 150));
  set('_', 500, l(20, -60, 480, -60));
  set('…', 700, dot(125, h * 1.3), dot(350, h * 1.3), dot(575, h * 1.3));
  set('€', 620, arc(360, M, 220, C - M, 48, 312), l(60, 410, 400, 410), l(60, 290, 400, 290));
  set('¤', 620, l(130, 0, 130, 700), l(130, 480, 490, 480, 130, 250, 490, 250), l(490, 0, 490, 700)); // the city's coin
  // Polish, and a few neighbours
  const acc = (ch, base, extra) => (G[ch] = { a: G[base].a, s: [...G[base].s, ...extra] });
  const ac = (x, y) => [l(x - 20, y, x + 70, y + 130)],
    og = (x) => [[[x, 10], ...arc(x + 40, -70, 60, 70, 150, 300)]];
  acc('ó', 'o', ac(sl + 170, 590));
  acc('ś', 's', ac(sl + 130, 590));
  acc('ć', 'c', ac(sl + 160, 590));
  acc('ń', 'n', ac(sl + 140, 590));
  acc('ź', 'z', ac(sl + 120, 590));
  acc('ż', 'z', [dot(sl + 145, 650)]);
  acc('ą', 'a', og(sl + bw - 10));
  acc('ę', 'e', og(sl + 200));
  acc('ł', 'l', [l(sl - 90, 280, sl + 100, 420)]);
  acc('Ó', 'O', ac(320, 790));
  acc('Ś', 'S', ac(260, 790));
  acc('Ć', 'C', ac(320, 790));
  acc('Ń', 'N', ac(280, 790));
  acc('Ź', 'Z', ac(260, 790));
  acc('Ż', 'Z', [dot(290, 830)]);
  acc('Ł', 'L', [l(20, 270, 300, 430)]);
  acc('Ą', 'A', og(L + 430));
  acc('Ę', 'E', og(L + 230));
  acc('é', 'e', ac(sl + 160, 590));
  acc('ö', 'o', [dot(sl + 100, 650), dot(sl + 270, 650)]);
  acc('ø', 'o', [l(sl - 10, -20, sl + 380, 520)]);
  acc('å', 'a', [ring(sl + bw / 2, 680, 60, 60)]);
  return G;
}

/** Tidehand: 26 signs put together from a mast, hooks, waves and floats. */
function tidehand(h) {
  const arc = (cx, cy, rx, ry, a0, a1) => {
    const p = [];
    for (let i = 0; i <= 14; i++) {
      const a = (a0 + ((a1 - a0) * i) / 14) * D2R;
      p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return p;
  };
  const parts = {
    mast: () => [
      [300, 0],
      [300, 700],
    ],
    short: () => [
      [300, 200],
      [300, 700],
    ],
    left: () => [
      [120, 0],
      [120, 700],
    ],
    hook: () => arc(300, 200, 190, 200 - h, 0, -180),
    cup: () => arc(300, 500, 190, 200, 180, 360),
    arch: () => arc(300, 420, 200, 280 - h, 180, 0),
    wave: () => {
      const p = [];
      for (let i = 0; i <= 24; i++) p.push([90 + i * 17.5, 350 + Math.sin((i / 24) * Math.PI * 2) * 90]);
      return p;
    },
    low: () => {
      const p = [];
      for (let i = 0; i <= 24; i++) p.push([90 + i * 17.5, 90 + Math.sin((i / 24) * Math.PI * 2) * 60]);
      return p;
    },
    bar: () => [
      [100, 700 - h],
      [500, 700 - h],
    ],
    foot: () => [
      [100, h],
      [500, h],
    ],
    mid: () => [
      [130, 350],
      [470, 350],
    ],
    ring: () => ({ ring: arc(300, 480, 150, 150, 0, 360).slice(0, -1) }),
    loop: () => ({ ring: arc(300, 170, 150, 170 - h, 0, 360).slice(0, -1) }),
    f1: () => ({ dot: [470, 560, h * 1.5] }),
    f2: () => ({ dot: [130, 160, h * 1.5] }),
    f3: () => ({ dot: [300, 300, h * 1.5] }),
    sl: () => [
      [130, 60],
      [470, 640],
    ],
    bs: () => [
      [130, 640],
      [470, 60],
    ],
    right: () => arc(180, 350, 260, 350 - h, 80, -80),
  };
  const words = [
    'mast hook',
    'arch f3',
    'left wave',
    'bar short f2',
    'cup mast',
    'ring foot',
    'arch low',
    'mast wave f1',
    'bar loop',
    'left right',
    'cup hook',
    'ring mast',
    'sl f1 f2',
    'arch mid foot',
    'bar wave foot',
    'loop short',
    'left hook f1',
    'bs wave',
    'cup f3 foot',
    'right bar',
    'ring low',
    'mast mid',
    'arch loop',
    'left bar f1',
    'cup low',
    'sl bs',
  ];
  const G = { ' ': { a: 300, s: [] } };
  words.forEach((w, i) => {
    const s = w.split(' ').map((n) => parts[n]());
    G[String.fromCharCode(65 + i)] = { a: 600, s };
    G[String.fromCharCode(97 + i)] = { a: 600, s };
  });
  for (let i = 0; i < 10; i++) G[String(i)] = G[String.fromCharCode(65 + ((i * 7) % 26))];
  return G;
}

// ---- strokes to outlines

function area(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a / 2;
}
const clockwise = (p) => (area(p) > 0 ? p.slice().reverse() : p);

function offset(pts, h, closed) {
  const n = pts.length,
    side = (sg) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)],
          p = pts[i],
          b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
        const u = (s, t) => {
          const x = t[0] - s[0],
            y = t[1] - s[1],
            l = Math.hypot(x, y);
          return l < 1e-6 ? null : [x / l, y / l];
        };
        const d0 = u(a, p) || u(p, b),
          d1 = u(p, b) || d0;
        const n0 = [-d0[1] * sg, d0[0] * sg],
          n1 = [-d1[1] * sg, d1[0] * sg];
        const mx = n0[0] + n1[0],
          my = n0[1] + n1[1],
          l = Math.hypot(mx, my),
          c = l / 2;
        if (c < 0.42) {
          // a very sharp corner: cut it flat
          out.push(
            [p[0] + n0[0] * h + d0[0] * h * 0.6, p[1] + n0[1] * h + d0[1] * h * 0.6],
            [p[0] + n1[0] * h - d1[0] * h * 0.6, p[1] + n1[1] * h - d1[1] * h * 0.6],
          );
        } else out.push([p[0] + (mx / l) * (h / c), p[1] + (my / l) * (h / c)]);
      }
      return out;
    };
  return [side(1), side(-1)];
}

function outlines(glyph, h) {
  const out = [];
  for (const s of glyph.s) {
    if (s.dot) {
      const [x, y, r] = s.dot,
        p = [];
      for (let i = 0; i < 16; i++)
        p.push([x + Math.cos((i / 16) * 2 * Math.PI) * r, y + Math.sin((i / 16) * 2 * Math.PI) * r]);
      out.push(clockwise(p));
    } else if (s.ring) {
      const [a, b] = offset(s.ring, h, true),
        big = Math.abs(area(a)) > Math.abs(area(b)) ? a : b,
        small = big === a ? b : a;
      out.push(clockwise(big), clockwise(small).reverse());
    } else {
      const pts = s.filter((p, i) => !i || Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) > 0.5);
      const [a, b] = offset(pts, h, false);
      out.push(clockwise([...a, ...b.reverse()]));
    }
  }
  return out;
}

// ---- TrueType

function table() {
  const b = [];
  return {
    b,
    u8: (v) => b.push(v & 255),
    u16(v) {
      b.push((v >> 8) & 255, v & 255);
    },
    i16(v) {
      this.u16(v < 0 ? v + 65536 : v);
    },
    u32(v) {
      this.u16(Math.floor(v / 65536));
      this.u16(v & 65535);
    },
    str(s) {
      for (const c of s) b.push(c.charCodeAt(0));
    },
    pad() {
      while (b.length % 4) b.push(0);
    },
  };
}

function buildFont(family, glyphs, h, weight) {
  const chars = Object.keys(glyphs).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
  const list = [
    {
      a: 500,
      c: [
        clockwise([
          [60, 0],
          [60, 700],
          [440, 700],
          [440, 0],
        ]),
        clockwise([
          [120, 60],
          [120, 640],
          [380, 640],
          [380, 60],
        ]).reverse(),
      ],
    },
    ...chars.map((ch) => ({ a: Math.round(glyphs[ch].a), c: outlines(glyphs[ch], h) })),
  ];
  const glyf = table(),
    loca = table(),
    hmtx = table();
  let maxP = 0,
    maxC = 0,
    minX = 0,
    minY = 0,
    mxX = 0,
    mxY = 0,
    advMax = 0;
  for (const g of list) {
    loca.u32(glyf.b.length);
    advMax = Math.max(advMax, g.a);
    const cs = g.c
      .map((p) =>
        p
          .map(([x, y]) => [Math.round(x), Math.round(y)])
          .filter((p2, i, a) => {
            const q = a[(i + a.length - 1) % a.length];
            return p2[0] !== q[0] || p2[1] !== q[1];
          }),
      )
      .filter((p) => p.length > 2);
    if (!cs.length) {
      hmtx.u16(g.a);
      hmtx.i16(0);
      continue;
    }
    const all = cs.flat(),
      xs = all.map((p) => p[0]),
      ys = all.map((p) => p[1]);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    minX = Math.min(minX, x0);
    mxX = Math.max(mxX, x1);
    minY = Math.min(minY, y0);
    mxY = Math.max(mxY, y1);
    maxP = Math.max(maxP, all.length);
    maxC = Math.max(maxC, cs.length);
    hmtx.u16(g.a);
    hmtx.i16(x0);
    glyf.i16(cs.length);
    glyf.i16(x0);
    glyf.i16(y0);
    glyf.i16(x1);
    glyf.i16(y1);
    let e = -1;
    for (const c of cs) glyf.u16((e += c.length));
    glyf.u16(0);
    all.forEach((_, i) => glyf.u8(i ? 1 : 1 | 64)); // on the curve; the first says that outlines overlap
    let px = 0;
    for (const p of all) {
      glyf.i16(p[0] - px);
      px = p[0];
    }
    px = 0;
    for (const p of all) {
      glyf.i16(p[1] - px);
      px = p[1];
    }
    glyf.pad();
  }
  loca.u32(glyf.b.length);
  const n = list.length;
  const head = table();
  head.u32(0x00010000);
  head.u32(0x00010000);
  head.u32(0);
  head.u32(0x5f0f3cf5);
  head.u16(0x000b);
  head.u16(1000);
  head.u32(0);
  head.u32(0xe0000000 & 0x7fffffff);
  head.u32(0);
  head.u32(0x60000000);
  head.i16(minX);
  head.i16(minY);
  head.i16(mxX);
  head.i16(mxY);
  head.u16(weight >= 600 ? 1 : 0);
  head.u16(6);
  head.i16(2);
  head.i16(1);
  head.i16(0);
  const hhea = table();
  hhea.u32(0x00010000);
  hhea.i16(960);
  hhea.i16(-260);
  hhea.i16(0);
  hhea.u16(advMax);
  hhea.i16(0);
  hhea.i16(0);
  hhea.i16(mxX);
  hhea.i16(1);
  hhea.i16(0);
  hhea.i16(0);
  for (let i = 0; i < 4; i++) hhea.i16(0);
  hhea.i16(0);
  hhea.u16(n);
  const maxp = table();
  maxp.u32(0x00010000);
  maxp.u16(n);
  maxp.u16(maxP);
  maxp.u16(maxC);
  maxp.u16(0);
  maxp.u16(0);
  maxp.u16(2);
  for (let i = 0; i < 8; i++) maxp.u16(0);
  // cmap format 4: one segment per run of neighbours
  const segs = [];
  chars.forEach((ch, i) => {
    const c = ch.codePointAt(0),
      s = segs[segs.length - 1];
    if (s && s.end === c - 1) s.end = c;
    else segs.push({ start: c, end: c, g: i + 1 });
  });
  segs.push({ start: 0xffff, end: 0xffff, g: 0, last: true });
  const sc = segs.length,
    sub = table();
  sub.u16(4);
  sub.u16(16 + sc * 8);
  sub.u16(0);
  sub.u16(sc * 2);
  const sr = 2 * 2 ** Math.floor(Math.log2(sc));
  sub.u16(sr);
  sub.u16(Math.log2(sr / 2));
  sub.u16(sc * 2 - sr);
  segs.forEach((s) => sub.u16(s.end));
  sub.u16(0);
  segs.forEach((s) => sub.u16(s.start));
  segs.forEach((s) => sub.u16(s.last ? 1 : (s.g - s.start + 65536) & 65535));
  segs.forEach(() => sub.u16(0));
  const cmap = table();
  cmap.u16(0);
  cmap.u16(1);
  cmap.u16(3);
  cmap.u16(1);
  cmap.u32(12);
  for (const v of sub.b) cmap.b.push(v);
  const names = [
    [1, family],
    [2, 'Regular'],
    [3, `${family} 1`],
    [4, family],
    [5, 'Version 1.0'],
    [6, family.replace(/ /g, '')],
  ];
  const name = table(),
    str = table();
  name.u16(0);
  name.u16(names.length);
  name.u16(6 + names.length * 12);
  for (const [id, s] of names) {
    name.u16(3);
    name.u16(1);
    name.u16(0x409);
    name.u16(id);
    name.u16(s.length * 2);
    name.u16(str.b.length);
    for (const c of s) str.u16(c.charCodeAt(0));
  }
  for (const v of str.b) name.b.push(v);
  const post = table();
  post.u32(0x00030000);
  post.u32(0);
  post.i16(-100);
  post.i16(50);
  post.u32(0);
  for (let i = 0; i < 4; i++) post.u32(0);
  const os2 = table();
  os2.u16(4);
  os2.i16(560);
  os2.u16(weight);
  os2.u16(5);
  os2.u16(0);
  for (const v of [650, 600, 0, 75, 650, 600, 0, 350, 50, 300]) os2.i16(v);
  os2.i16(0);
  for (let i = 0; i < 10; i++) os2.u8(0);
  os2.u32(0x07);
  os2.u32(0);
  os2.u32(0);
  os2.u32(0);
  os2.str('SALT');
  os2.u16(0x40);
  os2.u16(chars[0].codePointAt(0));
  os2.u16(Math.min(0xffff, chars[chars.length - 1].codePointAt(0)));
  os2.i16(760);
  os2.i16(-200);
  os2.i16(60);
  os2.u16(960);
  os2.u16(260);
  os2.u32(1);
  os2.u32(0);
  os2.i16(500);
  os2.i16(700);
  os2.u16(0);
  os2.u16(32);
  os2.u16(1);
  const T = { 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post },
    keys = Object.keys(T).sort();
  const sum = (b) => {
    let s = 0;
    for (let i = 0; i < b.length; i += 4)
      s =
        (s + ((b[i] || 0) * 16777216 + ((b[i + 1] || 0) << 16) + ((b[i + 2] || 0) << 8) + (b[i + 3] || 0))) %
        4294967296;
    return s;
  };
  const dir = table();
  dir.u32(0x00010000);
  dir.u16(keys.length);
  const er = 16 * 2 ** Math.floor(Math.log2(keys.length));
  dir.u16(er);
  dir.u16(Math.log2(er / 16));
  dir.u16(keys.length * 16 - er);
  let at = 12 + keys.length * 16;
  const body = [];
  for (const k of keys) {
    const t = T[k],
      L = t.b.length;
    t.pad();
    dir.str(k);
    dir.u32(sum(t.b));
    dir.u32(at);
    dir.u32(L);
    t.at = at;
    at += t.b.length;
    body.push(t.b);
  }
  const file = new Uint8Array(at);
  file.set(dir.b, 0);
  for (const k of keys) file.set(T[k].b, T[k].at);
  const adj = (0xb1b0afba - sum(file) + 4294967296 * 2) % 4294967296,
    p = T.head.at + 8;
  file[p] = adj / 16777216;
  file[p + 1] = (adj >> 16) & 255;
  file[p + 2] = (adj >> 8) & 255;
  file[p + 3] = adj & 255;
  return file.buffer;
}

export const TEXT = 'Saltglass Text',
  DISPLAY = 'Saltglass Display',
  FINE = 'Saltglass Fine',
  TIDE = 'Saltglass Tidehand';

/** Builds the four fonts and gives them to the page. */
export async function loadTypeface() {
  const make = [
    [TEXT, skeletons(39, 0), 39, 400],
    [DISPLAY, skeletons(62, 100), 62, 700],
    [FINE, skeletons(19, 0), 19, 300],
    [TIDE, tidehand(44), 44, 400],
  ];
  await Promise.all(
    make.map(async ([name, g, h, w]) => {
      try {
        const f = new FontFace(name, buildFont(name, g, h, w));
        await f.load();
        document.fonts.add(f);
      } catch {
        /* a browser that will not have it shows its own letters */
      }
    }),
  );
}
