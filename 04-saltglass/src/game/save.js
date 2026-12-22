// The little that is kept between visits: records and settings. Kept nowhere else than in the browser, and never
// relied upon: where storage is refused the game plays the same.

const KEY = 'saltglass.1';
const FRESH = { glass: 0, lap: 0, done: 0, lang: '', pic: '', sound: 0.7, music: 0.7, look: 1, invert: 0 };

export function loadSave(clean) {
  const s = { ...FRESH };
  if (!clean) {
    try {
      Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch {
      /* no storage here */
    }
  }
  if (!s.lang) s.lang = !clean && /^pl/i.test(navigator.language || '') ? 'pl' : 'en';
  return s;
}
export function keepSave(s, clean) {
  if (clean) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* no storage here */
  }
}
