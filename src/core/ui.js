// Ayudas para construir pantallas con botones grandes de iconos.
import { sfx, say, onBubble } from './audio.js';

export function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  for (const k of kids) n.append(k);
  return n;
}

// Botón grande: icono + voz al tocar (opcional).
export function bigBtn(icon, onTap, { label, cls = '' } = {}) {
  const b = el('button', { className: `big-btn ${cls}`, textContent: icon, ariaLabel: label || '' });
  b.addEventListener('pointerup', () => { sfx('tap'); if (label) say(label); onTap?.(); });
  return b;
}

export function backBtn(onTap) {
  const b = bigBtn('🏝️', onTap, { label: 'Volver a la isla', cls: 'small-btn' });
  return el('div', { className: 'corner tl' }, b);
}

// Disquete pequeñito (dibujado, sin texto) que aparece un momento en la esquina al guardar: tranquilidad para los padres.
const DISK = '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M9 5h25l9 9v26a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="#3d7bd9" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><rect x="14" y="7" width="17" height="11" rx="1.5" fill="#dfe8f5"/><rect x="25" y="9" width="4" height="7" rx="1" fill="#3d7bd9"/><rect x="12" y="25" width="25" height="15" rx="2" fill="#fff"/><path d="M16 30h17M16 35h12" stroke="#b9c8de" stroke-width="2.5" stroke-linecap="round"/></svg>';
export function saveBadge(parent) {
  const n = el('div', { className: 'wv-saved', innerHTML: DISK });
  n.setAttribute('aria-hidden', 'true'); parent.append(n);
  let t = 0;
  return {
    el: n,
    flash() { n.classList.add('on'); clearTimeout(t); t = setTimeout(() => n.classList.remove('on'), 1100); },
    remove() { clearTimeout(t); n.remove(); },
  };
}

// ---------------------------------------------------------------------------------------------
// Guías visuales (V1.1): bocadillos con dibujos (sustituyen a la voz), flechas y manita que señalan.
// ---------------------------------------------------------------------------------------------
const calm = () => document.documentElement.classList.contains('calm');
const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16);
const live = new Map(); // key -> bocadillo en pantalla

function iconNode(it) {
  if (it instanceof HTMLCanvasElement) { const c = document.createElement('canvas'); c.width = it.width; c.height = it.height; c.getContext('2d').drawImage(it, 0, 0); return c; }
  if (it instanceof Node) return it.cloneNode(true);
  const n = document.createElement('span');
  if (typeof it === 'string' && it.startsWith('<')) n.innerHTML = it; else n.textContent = it;
  return n;
}
// Dónde está el ancla: elemento, función () => {x,y} | null, o {x,y}. Devuelve {x,y} (arriba-centro del ancla) o null.
function anchorPos(a) {
  if (!a) return null;
  if (typeof a === 'function') return a() || null;
  if (a instanceof Element) { const r = a.getBoundingClientRect(); return r.width || r.height ? { x: r.left + r.width / 2, y: r.top } : null; }
  return a;
}

// showBubble(icons, { anchor, duration, key, sound }): globo redondo con 1-3 dibujos grandes (emojis, SVG en texto o nodos);
// sale con un rebotito y un sonido suave, y se desvanece. Sin ancla: arriba en el centro. Con ancla de mascota: sobre su cabeza.
export function showBubble(icons, { anchor = null, duration = 2400, key = 'main', sound = 'pop' } = {}) {
  live.get(key)?.remove();
  const list = (Array.isArray(icons) ? icons : [icons]).slice(0, 3);
  const b = el('div', { className: 'wv-bubble' + (anchor ? ' anchored' : '') });
  b.setAttribute('aria-hidden', 'true');
  for (const it of list) b.append(el('span', { className: 'wv-bi' }, iconNode(it)));
  document.body.append(b);
  let dead = false, tid = 0, fid = 0;
  const place = () => {
    const p = anchorPos(anchor), w = b.offsetWidth, h = b.offsetHeight;
    let x = innerWidth / 2, y = Math.max(h + 24, innerHeight * .2); // sin ancla
    if (p) { x = p.x; y = p.y - 10; }
    x = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, x)); y = Math.max(h + 8, y);
    b.style.left = x + 'px'; b.style.top = y + 'px';
  };
  const tick = () => { if (dead) return; place(); fid = raf(tick); };
  const api = {
    remove() {
      if (dead) return; dead = true; clearTimeout(tid); cancelAnimationFrame?.(fid);
      if (live.get(key) === api) live.delete(key);
      b.classList.add('out'); setTimeout(() => b.remove(), 450);
    },
  };
  live.set(key, api); place(); fid = raf(tick); tid = setTimeout(api.remove, duration);
  if (sound) sfx(sound);
  return api;
}
onBubble((icons, o) => showBubble(icons, { anchor: o.anchor, key: o.bubbleKey || (o.anchor ? 'pet' : 'main'), duration: o.duration, sound: o.sound }));

// Flecha grande que rebota señalando un elemento (o, con hand:true, una manita que toca). Devuelve { remove }.
// Se pone encima del elemento apuntando hacia abajo (o debajo, apuntando hacia arriba, si no cabe).
const ARROW = '<svg viewBox="0 0 80 100" width="84" height="104"><path d="M26 4h28v44h18L40 94 8 48h18z" fill="#ffd23f" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><path d="M26 4h28v44h18L40 94 8 48h18z" fill="#ffd23f" stroke="#c98a00" stroke-width="3" stroke-linejoin="round"/></svg>';
export function pointArrow(target, { hand = false, duration = 0, dx = 0, dy = 0 } = {}) {
  const n = el('div', { className: 'wv-arrow' + (hand ? ' hand' : '') });
  n.setAttribute('aria-hidden', 'true');
  const inner = el('div', { className: 'wv-arrow-in' });
  if (hand) inner.append(el('span', { textContent: '👆' }), el('i', { className: 'ring' })); else inner.innerHTML = ARROW;
  n.append(inner); document.body.append(n);
  let dead = false, tid = 0, fid = 0;
  const tick = () => {
    if (dead) return;
    const el_ = typeof target === 'function' ? target() : target;
    if (el_ && (el_.isConnected !== false)) {
      const r = el_.getBoundingClientRect ? el_.getBoundingClientRect() : { left: el_.x, top: el_.y, width: 0, height: 0 };
      const cx = r.left + r.width / 2 + dx, below = hand || r.top < 130;
      n.classList.toggle('flip', !hand && below);
      n.style.left = Math.max(40, Math.min(innerWidth - 40, cx)) + 'px';
      n.style.top = (hand ? r.top + r.height * .55 + dy : below ? r.bottom + 6 + dy : r.top - 6 + dy) + 'px';
      n.style.visibility = 'visible';
    } else n.style.visibility = 'hidden';
    fid = raf(tick);
  };
  n.style.visibility = 'hidden'; tick();
  const api = { remove() { if (dead) return; dead = true; clearTimeout(tid); cancelAnimationFrame?.(fid); n.classList.add('out'); setTimeout(() => n.remove(), 350); } };
  if (duration) tid = setTimeout(api.remove, duration);
  return api;
}

// Flecha en el borde de la pantalla para algo que está fuera de la vista (3D). Con update(ndcX, ndcY, detras) la mueve:
// coordenadas de pantalla normalizadas (-1..1, y hacia arriba) como las da Vector3.project(); si está a la vista se oculta.
const EDGE = '<svg viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="46" fill="rgba(255,255,255,.88)" stroke="#c98a00" stroke-width="4"/><path d="M22 38h30V22l30 28-30 28V62H22z" fill="#ffd23f" stroke="#c98a00" stroke-width="4" stroke-linejoin="round"/></svg>';
const EDGE_PLACED = new WeakMap(); // por escena: dónde está cada flecha de borde visible, para que dos flechas no se pisen
export function edgeArrow(host, { margin = 78, icon = '' } = {}) {
  const me = { x: 0, y: 0, on: false }; let placed = EDGE_PLACED.get(host); if (!placed) EDGE_PLACED.set(host, placed = new Set()); placed.add(me);
  const n = el('div', { className: 'wv-edge', innerHTML: EDGE }); n.setAttribute('aria-hidden', 'true');
  if (icon) n.append(el('span', { className: 'wv-edge-i', textContent: icon }));
  n.style.display = 'none'; host.append(n);
  // Zonas que la flecha esquiva: los botones visibles (columna izquierda, poner/quitar, barra...). Se miden como mucho cada medio segundo.
  let boxes = [], boxT = -1e9;
  const measure = () => {
    const now = performance.now(); if (now - boxT < 500) return boxes; boxT = now;
    const r = host.getBoundingClientRect(); boxes = [];
    for (const b of host.querySelectorAll('button,.wv-bar,.wv-undo')) {
      if (!b.offsetParent || n.contains(b)) continue; const q = b.getBoundingClientRect();
      if (q.width > 40 && q.height > 40) boxes.push([q.left - r.left, q.top - r.top, q.right - r.left, q.bottom - r.top]);
    }
    return boxes;
  };
  return {
    el: n,
    update(nx, ny, behind = false) {
      const W = host.clientWidth, H = host.clientHeight;
      let vx = behind ? -nx : nx, vy = behind ? -ny : ny; // detrás de la cámara: la proyección sale al revés
      if (!behind && Math.abs(nx) < .88 && Math.abs(ny) < .82) { n.style.display = 'none'; me.on = false; return false; }
      if (behind && Math.abs(vx) < .05) vx = .05;
      const dx = vx * W / 2, dy = -vy * H / 2, k = Math.min((W / 2 - margin) / (Math.abs(dx) || 1e-6), (H / 2 - margin) / (Math.abs(dy) || 1e-6), 1e6);
      let x = W / 2 + dx * k, y = H / 2 + dy * k; const a = Math.atan2(dy, dx), hs = 54;
      // Si queda debajo de un botón, se desliza por el borde hasta quedar libre (arriba/abajo si está en un lado; a los lados si está arriba/abajo).
      const bx = measure().concat([[0, H - 250, 250, H]]); // + el aro del joystick (abajo a la izquierda)
      for (const o of placed) if (o !== me && o.on) bx.push([o.x - 50, o.y - 50, o.x + 50, o.y + 50]); // + las otras flechas (que no se monten una encima de otra)
      const hit = (px, py) => bx.find(b => px + hs > b[0] && px - hs < b[2] && py + hs > b[1] && py - hs < b[3]);
      if (hit(x, y)) { // candidatos pegados a cada botón (arriba, abajo, izquierda, derecha); gana el libre más cercano
        let best = null, bd = 1e9;
        for (const b of bx) for (const [px, py] of [[b[0] - hs - 4, y], [b[2] + hs + 4, y], [x, b[1] - hs - 4], [x, b[3] + hs + 4]]) {
          if (px < margin || px > W - margin || py < margin || py > H - margin || hit(px, py)) continue;
          const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; }
        }
        if (!best) { // sin hueco pegado a un botón: barrido por el borde más cercano hasta un sitio libre
          const side = (x < margin + 1 || x > W - margin - 1), x0 = x, y0 = y;
          for (let d = 24; d < Math.max(W, H) && !best; d += 24) for (const sg of [-1, 1]) {
            const px = side ? x0 : x0 + sg * d, py = side ? y0 + sg * d : y0;
            if (px < margin || px > W - margin || py < margin || py > H - margin || hit(px, py)) continue; best = [px, py]; break;
          }
        }
        if (best) [x, y] = best;
      }
      me.x = x; me.y = y; me.on = true; n.style.display = 'block'; n.style.setProperty('--x', x + 'px'); n.style.setProperty('--y', y + 'px'); n.style.setProperty('--a', a + 'rad');
      return true;
    },
    hide() { n.style.display = 'none'; me.on = false; },
    remove() { n.remove(); me.on = false; placed.delete(me); },
  };
}

// Manita/flecha tras unos segundos sin tocar: pointIdle(() => elemento, { after: 6000, hand }) -> { cancel, reset }.
// Se apaga con el primer toque y no vuelve a salir hasta pasar otro rato sin tocar nada.
export function pointIdle(getTarget, { after = 6000, hand = true, dy = 0, once = false } = {}) {
  let t = 0, shown = null, off = false;
  const hide = () => { shown?.remove(); shown = null; };
  const arm = () => { clearTimeout(t); if (off) return; t = setTimeout(() => { const el_ = getTarget(); if (el_ && !off) shown = pointArrow(el_, { hand, dy }); }, after); };
  const touch = () => { const was = !!shown; hide(); if (!(once && was)) arm(); };
  document.addEventListener('pointerdown', touch, true); arm();
  return { reset: touch, cancel() { off = true; clearTimeout(t); hide(); document.removeEventListener('pointerdown', touch, true); } };
}
