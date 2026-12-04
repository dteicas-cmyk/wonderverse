// Controles de la carrera: arrastrar en los 2/3 de abajo = guiar (relativo); toque corto = saltar; botón grande de saltar.
// Teclado: flechas/A-D guían, espacio/arriba/W saltan. Cada toque tiene su propio dedo (multitoque).
export class RaceInput {
  constructor(host) {
    this.host = host; this.tx = 0; this.key = 0; this.jumpQ = 0; this.held = false; this.heldT = 0; this.off = [];
    this.steer = { id: null, x0: 0, t0: 0 }; this.taps = new Map(); this.keys = new Set(); this.mouse = null;
    const jb = this.jb = document.createElement('button');
    jb.setAttribute('aria-label', 'Saltar'); jb.textContent = '⬆️';
    Object.assign(jb.style, { position: 'absolute', right: '44px', bottom: '48px', width: '124px', height: '124px', borderRadius: '50%', border: '5px solid rgba(255,255,255,.88)', background: 'rgba(255,214,90,.92)', fontSize: '60px', zIndex: 7, touchAction: 'none', boxShadow: '0 8px 0 rgba(190,140,30,.9), 0 12px 20px rgba(0,0,0,.3)', padding: 0, cursor: 'pointer', fontFamily: 'inherit' });
    host.append(jb); this._bind();
  }
  on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); this.off.push(() => t.removeEventListener(ev, fn, opt)); }
  press() { this.jumpQ = .13; }
  _bind() {
    const h = this.host, K = 0.0125; // metros por píxel de arrastre (se ajusta al ancho en cada toque)
    let k = K;
    this.on(h, 'touchstart', e => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const r = h.getBoundingClientRect(); k = 15 / Math.max(500, r.width);
      for (const t of e.changedTouches) {
        this.taps.set(t.identifier, { x: t.clientX, y: t.clientY, t: performance.now(), moved: 0 });
        if (this.steer.id === null && t.clientY - r.top > r.height / 3) { this.steer.id = t.identifier; this.steer.x0 = t.clientX; this.steer.t0 = this.tx; }
      }
    }, { passive: false });
    this.on(h, 'touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const tp = this.taps.get(t.identifier); if (tp) tp.moved = Math.max(tp.moved, Math.hypot(t.clientX - tp.x, t.clientY - tp.y));
        if (t.identifier === this.steer.id) this.tx = this.steer.t0 + (t.clientX - this.steer.x0) * k;
      }
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        const tp = this.taps.get(t.identifier); this.taps.delete(t.identifier);
        if (t.identifier === this.steer.id) this.steer.id = null;
        if (e.type === 'touchend' && tp && tp.moved < 16 && performance.now() - tp.t < 320) { this.press(); this.heldT = .12; }
      }
    };
    this.on(h, 'touchend', end); this.on(h, 'touchcancel', end);
    // Ratón (ordenador)
    this.on(h, 'mousedown', e => { if (!e.target.closest('button')) { const r = h.getBoundingClientRect(); k = 15 / Math.max(500, r.width); this.mouse = { x: e.clientX, t0: this.tx, t: performance.now(), moved: 0, low: e.clientY - r.top > r.height / 3 }; } });
    this.on(window, 'mousemove', e => { const m = this.mouse; if (m) { m.moved = Math.max(m.moved, Math.abs(e.clientX - m.x)); if (m.low) this.tx = m.t0 + (e.clientX - m.x) * k; } });
    this.on(window, 'mouseup', () => { const m = this.mouse; this.mouse = null; if (m && m.moved < 16 && performance.now() - m.t < 320) { this.press(); this.heldT = .12; } });
    // Botón de saltar: mantener = salto algo más alto
    const jb = this.jb;
    this.on(jb, 'pointerdown', e => { e.preventDefault(); jb.setPointerCapture?.(e.pointerId); this.btn = true; this.press(); jb.style.transform = 'translateY(6px)'; });
    const up = () => { this.btn = false; jb.style.transform = ''; };
    this.on(jb, 'pointerup', up); this.on(jb, 'pointercancel', up); this.on(jb, 'lostpointercapture', up);
    // Teclado
    this.on(window, 'keydown', e => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') this.keys.add('l'); else if (k === 'arrowright' || k === 'd') this.keys.add('r');
      else if (k === ' ' || k === 'arrowup' || k === 'w') { if (!this.keys.has('j')) this.press(); this.keys.add('j'); } else return;
      e.preventDefault();
    });
    this.on(window, 'keyup', e => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') this.keys.delete('l'); else if (k === 'arrowright' || k === 'd') this.keys.delete('r'); else if (k === ' ' || k === 'arrowup' || k === 'w') this.keys.delete('j');
    });
    this.on(window, 'blur', () => { this.keys.clear(); this.btn = false; });
  }
  // Se llama cada fotograma: devuelve si se mantiene el salto y aplica el teclado a la guía.
  tick(dt) {
    this.key = (this.keys.has('r') ? 1 : 0) - (this.keys.has('l') ? 1 : 0);
    if (this.key) this.tx += this.key * 8 * dt;
    if (this.jumpQ > 0) this.jumpQ -= dt;
    if (this.heldT > 0) this.heldT -= dt;
    this.held = !!this.btn || this.keys.has('j') || this.heldT > 0;
  }
  dispose() { this.off.forEach(f => f()); this.off = []; this.jb.remove(); }
}
