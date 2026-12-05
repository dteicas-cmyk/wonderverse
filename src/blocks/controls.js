// Controles: joystick virtual (mitad izquierda, aparece donde toca el pulgar), arrastrar a la derecha para mirar,
// botón redondo de saltar. Multitoque. En ordenador: WASD/flechas, espacio y arrastrar con el ratón.
const BASE = 160, KNOB = 76, JUMP = 120, MAXR = 56, DEAD = .12;
const css = (e, o) => Object.assign(e.style, o);

export class Controls {
  constructor(host, easy = false) {
    this.host = host; this.easy = easy; this.run = false; this.shift = false;
    this.move = { x: 0, y: 0 }; this.jump = false; this.turn = 0; this.lookX = 0; this.lookY = 0;
    this.keys = new Set();
    this.joy = { id: null, ox: 0, oy: 0 }; this.look = { id: null, x: 0, y: 0 };
    this.mouse = null; this.off = [];
    const ghost = { position: 'absolute', borderRadius: '50%', pointerEvents: 'none', transition: 'opacity .2s' };
    this.base = document.createElement('div'); this.knob = document.createElement('div');
    css(this.base, { ...ghost, width: BASE + 'px', height: BASE + 'px', background: 'rgba(255,255,255,.22)', border: '4px solid rgba(255,255,255,.7)', left: '40px', bottom: '40px', opacity: .55, zIndex: 5 });
    css(this.knob, { ...ghost, width: KNOB + 'px', height: KNOB + 'px', background: 'rgba(255,255,255,.75)', boxShadow: '0 4px 10px rgba(0,0,0,.25)', zIndex: 6, left: 40 + (BASE - KNOB) / 2 + 'px', bottom: 40 + (BASE - KNOB) / 2 + 'px', opacity: .55 });
    this.jb = document.createElement('button');
    this.jb.setAttribute('aria-label', 'Saltar'); this.jb.textContent = '⬆️';
    css(this.jb, { position: 'absolute', right: '44px', bottom: '48px', width: JUMP + 'px', height: JUMP + 'px', borderRadius: '50%', border: '5px solid rgba(255,255,255,.85)', background: 'rgba(255,214,90,.9)', fontSize: '56px', zIndex: 7, touchAction: 'none', boxShadow: '0 8px 0 rgba(190,140,30,.9), 0 12px 20px rgba(0,0,0,.25)', padding: 0, cursor: 'pointer', fontFamily: 'inherit' });
    host.append(this.base, this.knob, this.jb);
    this._bind();
  }
  on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); this.off.push(() => t.removeEventListener(ev, fn, opt)); }
  _setKnob(dx, dy, active) {
    const o = this.joy;
    css(this.base, { left: o.ox - BASE / 2 + 'px', top: o.oy - BASE / 2 + 'px', bottom: 'auto', opacity: active ? 1 : .55 });
    css(this.knob, { left: o.ox - KNOB / 2 + dx + 'px', top: o.oy - KNOB / 2 + dy + 'px', bottom: 'auto', opacity: active ? 1 : .55 });
  }
  _paintRun() { const r = this.run || this.shift; this.base.style.borderColor = r ? '#ffd23f' : 'rgba(255,255,255,.7)'; this.base.style.boxShadow = r ? '0 0 22px 6px rgba(255,210,63,.8)' : 'none'; }
  _resetJoy() {
    this.joy.id = null; this.move.x = this.move.y = 0; this.run = false; this._paintRun();
    css(this.base, { left: '40px', bottom: '40px', top: 'auto', opacity: .55 });
    css(this.knob, { left: 40 + (BASE - KNOB) / 2 + 'px', bottom: 40 + (BASE - KNOB) / 2 + 'px', top: 'auto', opacity: .55 });
  }
  _bind() {
    const h = this.host, rect = () => h.getBoundingClientRect();
    this.on(h, 'touchstart', e => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const r = rect();
      for (const t of e.changedTouches) {
        const x = t.clientX - r.left, y = t.clientY - r.top;
        if (x < r.width / 2 && this.joy.id === null) { this.joy.id = t.identifier; this.joy.ox = x; this.joy.oy = y; this._setKnob(0, 0, true); }
        else if (x >= r.width / 2 && this.look.id === null) { this.look.id = t.identifier; this.look.x = t.clientX; this.look.y = t.clientY; }
      }
    }, { passive: false });
    this.on(h, 'touchmove', e => {
      e.preventDefault();
      const r = rect();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          let dx = t.clientX - r.left - this.joy.ox, dy = t.clientY - r.top - this.joy.oy;
          const l = Math.hypot(dx, dy); if (l > MAXR) { dx *= MAXR / l; dy *= MAXR / l; }
          const m = Math.min(1, l / MAXR);
          this.move.x = m < DEAD ? 0 : dx / MAXR; this.move.y = m < DEAD ? 0 : -dy / MAXR;
          // Correr: empujar el joystick hasta el borde (sin botón extra). El modo fácil no corre.
          if (!this.easy) { if (l >= MAXR * .98) this.run = true; else if (l < MAXR * .8) this.run = false; }
          this._paintRun();
          this._setKnob(dx, dy, true);
        } else if (t.identifier === this.look.id) {
          this.lookX += t.clientX - this.look.x; this.lookY += t.clientY - this.look.y; this.look.x = t.clientX; this.look.y = t.clientY;
        }
      }
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) this._resetJoy();
        if (t.identifier === this.look.id) this.look.id = null;
      }
    };
    this.on(h, 'touchend', end); this.on(h, 'touchcancel', end);
    // Ratón (pruebas en ordenador): arrastrar para mirar.
    this.on(h, 'mousedown', e => { if (!e.target.closest('button')) this.mouse = [e.clientX, e.clientY]; });
    this.on(window, 'mousemove', e => { if (this.mouse) { this.lookX += e.clientX - this.mouse[0]; this.lookY += e.clientY - this.mouse[1]; this.mouse = [e.clientX, e.clientY]; } });
    this.on(window, 'mouseup', () => { this.mouse = null; });
    // Botón de saltar (puntero: vale para dedo y ratón).
    const jb = this.jb;
    this.on(jb, 'pointerdown', e => { e.preventDefault(); jb.setPointerCapture?.(e.pointerId); this.jbHeld = true; jb.style.transform = 'translateY(6px)'; });
    const up = () => { this.jbHeld = false; jb.style.transform = ''; };
    this.on(jb, 'pointerup', up); this.on(jb, 'pointercancel', up); this.on(jb, 'lostpointercapture', up);
    // Teclado
    const K = { w: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', a: 'l', d: 'r', arrowleft: 'tl', arrowright: 'tr', ' ': 'j' };
    this.on(window, 'keydown', e => { if (e.key === 'Shift' && !this.easy) { this.shift = true; this._paintRun(); } const k = K[e.key.toLowerCase()]; if (k) { this.keys.add(k); e.preventDefault(); } });
    this.on(window, 'keyup', e => { if (e.key === 'Shift') { this.shift = false; this._paintRun(); } const k = K[e.key.toLowerCase()]; if (k) this.keys.delete(k); });
    this.on(window, 'blur', () => { this.keys.clear(); this.shift = false; });
  }
  // Estado combinado para este fotograma.
  read(out) {
    const k = this.keys;
    out.x = this.move.x + (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0);
    out.y = this.move.y + (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0);
    const l = Math.hypot(out.x, out.y); if (l > 1) { out.x /= l; out.y /= l; }
    this.turn = (k.has('tl') ? 1 : 0) - (k.has('tr') ? 1 : 0);
    return this.jbHeld || k.has('j');
  }
  get running() { return !this.easy && (this.run || this.shift); }
  consumeLook(out) { out.x = this.lookX; out.y = this.lookY; this.lookX = this.lookY = 0; }
  dispose() { this.off.forEach(f => f()); this.off = []; this.base.remove(); this.knob.remove(); this.jb.remove(); }
}
