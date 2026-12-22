// Keeps the picture moving: when frames come too slowly it is drawn smaller, when there is time to spare larger again.
// It looks at whole seconds, moves in small steps and remembers a size that proved too much, to try it again ever more
// seldom. When drawing less does not help, something else sets the pace (a phone that saves power shows 30 pictures a
// second), and the picture may as well be a good one.

/** Size of the picture, and how much is left out of it (Renderer.lite). */
const STEPS = [
  [1, 0],
  [0.88, 0],
  [0.77, 0],
  [0.77, 1],
  [0.67, 1],
  [0.67, 2],
  [0.58, 2],
  [0.5, 2],
];
const LAST = STEPS.length - 1;
/** Pictures a second: under which it draws less, under which two steps at once, over which it may draw more again. */
const SLOW = 45,
  CRAWL = 26,
  EASY = 57;

export class Governor {
  constructor(R, fixed = 0) {
    this.R = R;
    this.fixed = fixed;
    this.i = 0; // the step it is on
    this.tooBig = -1; // the last step that was too much
    this.patience = 60; // seconds without trouble after which it may be tried again; doubles each time
    this.trial = null; // a step down that has yet to show its worth
    this.pace = 0; // pictures a second while something other than the drawing limits them
    this.n = this.t = 0;
    this.slow = this.good = this.calm = this.long = 0;
    this.rest = 1.5; // the first moments say nothing
    this.fps = 60;
  }
  get scale() {
    return this.fixed || STEPS[this.i][0];
  }
  apply(w, h) {
    this.R.lite = this.fixed ? 0 : STEPS[this.i][1];
    this.R.resize(w, h, this.scale);
  }
  /** @param {number} dt seconds since the last picture, however long @returns {boolean} should it be sized anew? */
  step(dt, idle) {
    const long = dt >= 0.1;
    if (!long || idle) this.long = 0;
    if (this.fixed || idle || dt <= 0 || (long && ++this.long < 6)) {
      // one long wait is a hitch (a page coming back, a place being lit); several in a row are a slow machine
      this.rest = Math.max(this.rest, 0.4);
      return false;
    }
    if (long) {
      this.long = 0;
      return this.judge(1 / dt);
    }
    if (this.rest > 0) {
      this.rest -= dt;
      return false;
    }
    this.n++;
    this.t += dt;
    return this.t >= 1 && this.judge(this.n / this.t);
  }
  judge(fps) {
    this.fps = fps;
    this.n = this.t = 0;
    const T = this.trial;
    if (T) {
      const helps = fps > T.fps * 1.1 || fps >= SLOW;
      if (!helps && this.i < LAST) {
        T.least = true;
        return this.to(LAST); // less did not help: does the least?
      }
      this.trial = null;
      if (!helps) {
        this.pace = fps;
        this.tooBig = T.tooBig;
        return this.to(T.from);
      }
      if (T.least) return this.to(Math.min(T.from + 2, LAST)); // it was the drawing after all
    }
    if (Math.abs(fps - this.pace) > 0.15 * this.pace) this.pace = 0;
    this.slow = fps < SLOW && !this.pace ? this.slow + 1 : 0;
    this.good = fps > EASY ? this.good + 1 : 0;
    this.calm = fps > SLOW ? this.calm + 1 : 0;
    if (this.i < LAST && (this.slow >= 2 || (this.slow && fps < CRAWL))) {
      this.trial = { from: this.i, fps, tooBig: this.tooBig, least: false };
      this.tooBig = Math.max(this.tooBig, this.i);
      return this.to(Math.min(LAST, this.i + (fps < CRAWL ? 2 : 1)));
    }
    if (this.i && this.good >= 8 && this.calm > this.patience) {
      this.tooBig = -1;
      this.patience *= 2;
    }
    return this.good >= 8 && this.i > this.tooBig + 1 && this.to(this.i - 1);
  }
  to(i) {
    const other = i !== this.i;
    this.i = i;
    this.slow = this.good = 0;
    this.rest = 0.6;
    return other;
  }
}
