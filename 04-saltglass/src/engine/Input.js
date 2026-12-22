// Keys, mouse, gamepad and touch, brought down to one set of wishes that is read once a frame. Touch controls are
// drawn by the game; their places are registered here by element.

export class Input {
  constructor(el, root) {
    this.el = el;
    this.keys = new Set();
    this.hit = new Set(); // pressed since last read
    this.mouse = [0, 0];
    this.wheel = 0;
    this.down = [false, false, false];
    this.locked = false;
    this.touch = matchMedia?.('(pointer: coarse)').matches || false;
    this.pad = { x: 0, y: 0 }; // the left thumb
    this.held = new Set(); // touch buttons
    this.last = this.touch ? 'touch' : 'keys';
    this.wantLock = false;
    const on = (t, e, f, o) => t.addEventListener(e, f, o);
    on(window, 'keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'Tab') e.preventDefault();
        return;
      }
      this.last = 'keys';
      this.keys.add(e.code);
      this.hit.add(e.code);
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft'].includes(e.code))
        e.preventDefault();
      this.onAny?.();
    });
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => {
      this.keys.clear();
      this.down = [false, false, false];
      this.held.clear();
      this.pad.x = this.pad.y = 0;
    });
    // the page lies over the picture, so a press on it that is not on a button is a press on the picture
    const free = (e) => !e.target.closest?.('button, a, input, .panel, .title');
    on(root, 'mousedown', (e) => {
      if (this.fromTouch(e) || !free(e)) return;
      this.last = 'keys';
      this.down[e.button] = true;
      this.hit.add(`Mouse${e.button}`);
      if (this.wantLock && !this.locked) this.lock();
      this.onAny?.();
    });
    on(window, 'mouseup', (e) => (this.down[e.button] = false));
    on(window, 'mousemove', (e) => {
      if (this.fromTouch(e)) return;
      if (this.locked || ((this.down[0] || this.down[2]) && !document.pointerLockElement)) {
        this.mouse[0] += e.movementX || 0;
        this.mouse[1] += e.movementY || 0;
      }
    });
    on(root, 'contextmenu', (e) => e.preventDefault());
    on(
      root,
      'wheel',
      (e) => {
        if (free(e)) {
          this.wheel += Math.sign(e.deltaY);
          e.preventDefault();
        }
      },
      { passive: false },
    );
    on(document, 'pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (!this.locked) this.onUnlock?.();
    });
    // touch: left half moves, right half looks; buttons are elements with data-b
    this.fingers = new Map();
    const T = root;
    on(
      T,
      'touchstart',
      (e) => {
        this.touch = true;
        this.last = 'touch';
        this.touchAt = performance.now();
        for (const t of Array.from(e.changedTouches)) {
          const b = t.target.closest?.('[data-b]');
          if (b) {
            this.fingers.set(t.identifier, { b: b.dataset.b, el: b, x: t.clientX, y: t.clientY });
            this.held.add(b.dataset.b);
            this.hit.add(`T:${b.dataset.b}`);
            b.classList.add('on');
            e.preventDefault();
            continue;
          }
          if (t.target.closest?.('button, a, input, select, .panel, .sheet')) continue;
          const left = t.clientX < innerWidth * 0.45;
          this.fingers.set(t.identifier, { left, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY });
          if (left) this.onPad?.(t.clientX, t.clientY, 0, 0);
          else this.hit.add('T:tap');
          e.preventDefault();
        }
        this.onAny?.();
      },
      { passive: false },
    );
    on(
      T,
      'touchmove',
      (e) => {
        for (const t of Array.from(e.changedTouches)) {
          const f = this.fingers.get(t.identifier);
          if (!f) continue;
          e.preventDefault();
          if (f.b) {
            // a finger may slide on a button to look at the same time
            if (f.b === 'fire' || f.b === 'aim') {
              this.mouse[0] += (t.clientX - f.x) * 1.6;
              this.mouse[1] += (t.clientY - f.y) * 1.6;
            }
            f.x = t.clientX;
            f.y = t.clientY;
            continue;
          }
          if (f.left) {
            const R = 54,
              dx = t.clientX - f.x0,
              dy = t.clientY - f.y0,
              l = Math.hypot(dx, dy),
              k = l > R ? R / l : 1;
            this.pad.x = (dx * k) / R;
            this.pad.y = (-dy * k) / R;
            this.onPad?.(f.x0, f.y0, dx * k, dy * k);
          } else {
            this.mouse[0] += (t.clientX - f.x) * 2.1;
            this.mouse[1] += (t.clientY - f.y) * 2.1;
          }
          f.x = t.clientX;
          f.y = t.clientY;
        }
      },
      { passive: false },
    );
    const end = (e) => {
      for (const t of Array.from(e.changedTouches)) {
        const f = this.fingers.get(t.identifier);
        if (!f) continue;
        this.fingers.delete(t.identifier);
        if (f.b) {
          this.held.delete(f.b);
          f.el.classList.remove('on');
        } else if (f.left) {
          this.pad.x = this.pad.y = 0;
          this.onPad?.(null);
        }
      }
    };
    on(T, 'touchend', end);
    on(T, 'touchcancel', end);
  }
  /** Browsers send a mouse after a touch; that one is not a mouse. */
  fromTouch() {
    return this.touchAt !== undefined && performance.now() - this.touchAt < 900;
  }
  lock() {
    try {
      const p = this.el.requestPointerLock?.();
      p?.catch?.(() => {});
    } catch {
      /* not allowed here: dragging looks round instead */
    }
  }
  release() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
  k(...c) {
    return c.some((x) => this.keys.has(x));
  }
  /** Has any of these been pressed since the last frame? */
  p(...c) {
    return c.some((x) => this.hit.has(x));
  }
  /** Reads everything once a frame; the pad's sticks are laid over keys and touch. */
  read() {
    const o = {
      x: 0,
      y: 0,
      lookX: this.mouse[0],
      lookY: this.mouse[1],
      wheel: this.wheel,
      gas: 0,
      brake: 0,
      fire: false,
      aim: false,
      run: false,
      low: false,
    };
    this.mouse[0] = this.mouse[1] = 0;
    this.wheel = 0;
    o.x = (this.k('KeyD', 'ArrowRight') ? 1 : 0) - (this.k('KeyA', 'ArrowLeft') ? 1 : 0);
    o.y = (this.k('KeyW', 'ArrowUp') ? 1 : 0) - (this.k('KeyS', 'ArrowDown') ? 1 : 0);
    o.gas = this.k('KeyW', 'ArrowUp') ? 1 : 0;
    o.brake = this.k('KeyS', 'ArrowDown', 'Space') ? 1 : 0;
    o.run = this.k('ShiftLeft', 'ShiftRight');
    o.low = this.k('ControlLeft', 'KeyC');
    o.fire = this.down[0];
    o.aim = this.down[2];
    if (Math.abs(this.pad.x) + Math.abs(this.pad.y) > 0.04) {
      const curve = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.06) ** 1.25 * 1.08;
      o.x = Math.max(-1, Math.min(1, curve(this.pad.x)));
      o.y = Math.max(-1, Math.min(1, curve(this.pad.y)));
      if (this.pad.y > 0.93) o.run = true;
    }
    if (this.held.has('gas')) o.gas = 1;
    if (this.held.has('brake')) o.brake = 1;
    if (this.held.has('fire')) o.fire = true;
    if (this.held.has('aim')) o.aim = true;
    const g = this.gamepad();
    if (g) {
      const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86),
        b = (i) => g.buttons[i]?.value || 0;
      const was = this.gp || [];
      this.gp = g.buttons.map((q) => q.pressed);
      this.gp.forEach((v, i) => {
        if (v && !was[i]) {
          this.hit.add(`G${i}`);
          this.last = 'pad';
          this.onAny?.();
        }
      });
      const lx = dz(g.axes[0]),
        ly = -dz(g.axes[1]);
      if (Math.abs(lx) + Math.abs(ly) > 0) {
        o.x = lx;
        o.y = ly;
        this.last = 'pad';
      }
      o.lookX += dz(g.axes[2]) * 15;
      o.lookY += dz(g.axes[3]) * 11;
      o.gas = Math.max(o.gas, b(7));
      o.brake = Math.max(o.brake, b(6));
      o.fire ||= b(7) > 0.4;
      o.aim ||= b(6) > 0.4;
      o.run ||= !!g.buttons[10]?.pressed;
      o.low ||= !!g.buttons[1]?.pressed;
    }
    return o;
  }
  /** The first pad with enough buttons. A page inside another page may be refused the question. */
  gamepad() {
    try {
      return Array.from(navigator.getGamepads?.() || []).find((p) => p && p.connected && p.buttons.length > 9);
    } catch {
      return null;
    }
  }
  /** Forgets what was pressed; call at the end of a frame. */
  clear() {
    this.hit.clear();
  }
}
