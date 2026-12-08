/** Keyboard + pointer-lock mouse + gamepad. Touch controls (ui/touch.js) feed touchAxis, mouseDX/DY and keys. */
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.locked = false;
    this.onLockChange = null;
    this.onPadStart = null;

    this.touchAxis = { x: 0, z: 0 };
    this.padAxis = { x: 0, z: 0 };
    this.padKeys = new Set();
    this._prev = [];
    this._padT = performance.now();

    addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) this.keys.clear();
      this.onLockChange?.(this.locked);
    });

    const tick = () => { this.pollPad(); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  down(code) { return this.keys.has(code); }
  wasPressed(code) { return this.pressed.has(code); }

  /** Returns {x, z} with length <= 1; z is forward (+). Touch stick, then gamepad, then keyboard. */
  moveAxis() {
    for (const a of [this.touchAxis, this.padAxis]) {
      const m = Math.hypot(a.x, a.z);
      if (m > 0.12) return m > 1 ? { x: a.x / m, z: a.z / m } : { x: a.x, z: a.z };
    }
    const x = (this.down('KeyD') || this.down('ArrowRight') ? 1 : 0) - (this.down('KeyA') || this.down('ArrowLeft') ? 1 : 0);
    const z = (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') || this.down('ArrowDown') ? 1 : 0);
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len };
  }

  /**
   * Gamepad: left stick move, right stick look, A jump, B / bumpers / triggers slide, Start pause.
   * On the level-up picker A / B / X choose card 1 / 2 / 3.
   */
  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    const now = performance.now();
    const dt = Math.min(0.05, (now - this._padT) / 1000);
    this._padT = now;
    if (!gp) {
      this.padAxis.x = 0; this.padAxis.z = 0;
      for (const c of this.padKeys) this.keys.delete(c);
      this.padKeys.clear();
      return;
    }
    const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    this.padAxis.x = dz(gp.axes[0] || 0);
    this.padAxis.z = -dz(gp.axes[1] || 0);
    this.mouseDX += dz(gp.axes[2] || 0) * dt * 900;
    this.mouseDY += dz(gp.axes[3] || 0) * dt * 700;

    const b = (i) => !!gp.buttons[i]?.pressed;
    this.padKey('Space', b(0));
    this.padKey('ShiftLeft', b(1) || b(4) || b(5) || b(6) || b(7));
    const edge = (i, code) => { if (b(i) && !this._prev[i]) this.pressed.add(code); };
    edge(0, 'Digit1'); edge(1, 'Digit2'); edge(2, 'Digit3');
    if (b(9) && !this._prev[9]) this.onPadStart?.();
    this._prev = gp.buttons.map((x) => x.pressed);
  }

  padKey(code, down) {
    const had = this.padKeys.has(code);
    if (down && !had) {
      this.padKeys.add(code);
      if (!this.keys.has(code)) this.pressed.add(code);
      this.keys.add(code);
    } else if (!down && had) {
      this.padKeys.delete(code);
      this.keys.delete(code);
    }
  }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
  }
}
