// What the browser scripts share: a Chromium with software WebGL, a page of the game with its errors collected, and
// a way to run code beside the game. Needs Playwright available to Node (it is not a dependency of the demo).
//
// $CHROME: the browser to start (default: Playwright's own, else /usr/bin/google-chrome). $URL: where the game is.

const { existsSync } = require('node:fs');

const PHONE = {
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
};

/** The browser alone. */
async function launch() {
  let pw;
  try {
    pw = require('playwright');
  } catch {
    console.error('Playwright is not available to Node: install it anywhere on NODE_PATH.');
    process.exit(2);
  }
  const chrome = process.env.CHROME || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
  return pw.chromium.launch({
    executablePath: chrome,
    args: [
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--use-angle=swiftshader',
      '--no-sandbox',
      '--disable-gpu-watchdog',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}

async function open(o = {}) {
  const browser = await launch();
  const context = await browser.newContext({
    viewport: { width: o.w || 640, height: o.h || 360 },
    ...(o.phone ? PHONE : {}),
    locale: o.locale || 'en-GB',
  });
  if (o.before) await context.addInitScript(o.before); // runs in the page before the game does
  const page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(60000);
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' || /WebGL|GL_INVALID|FAIL/.test(t))
      if (!/ReadPixels|GPU stall|favicon/.test(t)) errors.push(t.slice(0, 400));
    if (o.log) console.log('   >', t.slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push(`${e.message}\n${e.stack}`));
  const url = (o.url || process.env.URL || 'http://localhost:4200/') + '?' + (o.query ?? 'manual&q=low');
  await page.goto(url, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction('window.__ready || window.__fail', null, { timeout: 900000 });
  const fail = await page.evaluate('window.__fail');
  if (fail) errors.push(`the page did not start: ${fail}`);
  /** Runs code in the page with S (the handle), G (the game) and V (the show) at hand: statements, or a function. */
  const run = (js, ...args) => {
    const body = typeof js === 'function' ? `return (${js})(${args.map((a) => JSON.stringify(a)).join(', ')})` : js;
    return page.evaluate(`(() => { const S = window.__saltglass, G = S.game, V = S.show; ${body} })()`);
  };
  return { browser, context, page, errors, run, close: () => browser.close() };
}
module.exports = { open, launch };
