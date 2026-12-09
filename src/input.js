// Keyboard (WASD/arrows), touch virtual joystick, and gamepad.
export const Input = {
  keys: {}, pressed: new Set(),
  stick: { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 },
  pad: { x: 0, y: 0 },

  init(canvas, onAny) {
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return; // leave browser shortcuts (Alt+← back, etc.) alone
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys[e.code]) this.pressed.add(e.code);
      this.keys[e.code] = true; onAny();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.stick.active = false; });
    const st = this.stick;
    canvas.addEventListener('pointerdown', e => {
      onAny();
      if (e.pointerType === 'mouse') return;
      st.active = true; st.id = e.pointerId; st.ox = st.x = e.clientX; st.oy = st.y = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => { if (st.active && e.pointerId === st.id) { st.x = e.clientX; st.y = e.clientY; } });
    const end = e => { if (e.pointerId === st.id) st.active = false; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  },
  pollPad() {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null;
    this.pad.x = this.pad.y = 0;
    if (!gp) return;
    const dz = v => Math.abs(v) < .2 ? 0 : v;
    this.pad.x = dz(gp.axes[0] || 0); this.pad.y = dz(gp.axes[1] || 0);
    if (gp.buttons[14]?.pressed) this.pad.x = -1; if (gp.buttons[15]?.pressed) this.pad.x = 1;
    if (gp.buttons[12]?.pressed) this.pad.y = -1; if (gp.buttons[13]?.pressed) this.pad.y = 1;
    const was = this._padBtn || {};
    const now = { a: gp.buttons[0]?.pressed, start: gp.buttons[9]?.pressed };
    if (now.start && !was.start) this.pressed.add('Escape');
    if (now.a && !was.a) this.pressed.add('Enter');
    this._padBtn = now;
  },
  move() {
    const k = this.keys;
    let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (this.stick.active) {
      const dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy, d = Math.hypot(dx, dy);
      if (d > 8) { const m = Math.min(1, d / 50); x = dx / d * m; y = dy / d * m; }
    }
    if (this.pad.x || this.pad.y) { x = this.pad.x; y = this.pad.y; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  },
  took(...codes) { return codes.some(c => this.pressed.has(c)); },
  endFrame() { this.pressed.clear(); },
};
