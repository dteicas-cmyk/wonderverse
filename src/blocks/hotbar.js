// Barra de bloques (abajo, centro) y botones de deshacer/rehacer. Solo iconos; cubitos dibujados con las texturas reales del atlas.
import { B, BLOCKS } from './world.js';
import { TS, N } from './textures.js';
import { iconBoxes, isHueco } from './hogar.js';

const CSS = `
.wv-bar{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:6;display:grid;grid-template-columns:repeat(var(--c,6),80px);gap:8px;padding:14px 14px 10px;border-radius:30px;background:rgba(30,50,80,.38);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);touch-action:none}
@media (orientation:portrait){.wv-bar{grid-template-columns:repeat(var(--cp,4),80px);bottom:220px}.wv-bar:not(.many) .wv-pg{display:none!important}}
.wv-bar.many{display:flex;gap:8px;overflow:hidden;max-width:calc(100% - 640px);margin-left:70px;bottom:14px;padding:26px 0 10px;scroll-behavior:smooth}.wv-bar.many .wv-slot{flex:none}.wv-bar.many .wv-pg{display:flex}
@media (orientation:portrait){.wv-bar.many{max-width:calc(100% - 560px);margin-left:60px}} /* muchos bloques: una fila que se pasa con ◀ ▶, apartada del joystick (abajo a la izquierda) */
.wv-pg{display:none;flex:none;position:sticky;z-index:2;width:80px;height:80px;border-radius:22px;border:4px solid rgba(255,255,255,.85);background:linear-gradient(#fffdf6,#ffeabf);font-size:44px;color:#c0762b;align-items:center;justify-content:center;padding:0;cursor:pointer;touch-action:none}
.wv-pg.l{left:0;margin-left:10px}.wv-pg.r{right:0;margin-right:10px}
.wv-slot{width:80px;height:80px;padding:0;border-radius:22px;border:4px solid rgba(255,255,255,.35);background:rgba(40,62,98,.62);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .12s,border-color .12s,box-shadow .12s;touch-action:none;-webkit-tap-highlight-color:transparent}
.wv-slot canvas{width:64px;height:64px;pointer-events:none;image-rendering:pixelated}
.wv-slot.on{transform:translateY(-12px) scale(1.1);border-color:#ffe066;background:rgba(70,98,150,.85);box-shadow:0 0 0 4px rgba(255,255,255,.9),0 10px 16px rgba(0,0,0,.35)}
.wv-undo{position:absolute;top:16px;width:92px;height:92px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;background:linear-gradient(#fffdf6,#ffeabf);box-shadow:0 7px 0 #e3c996,0 12px 18px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;transition:transform .08s,opacity .2s}
.wv-undo svg{width:60px;height:60px;pointer-events:none}
.wv-slot.tool{background:rgba(214,98,48,.78)}
.wv-slot.tool svg{width:56px;height:56px;pointer-events:none}
.wv-slot.tool.on{background:rgba(238,112,56,.95)}
.wv-slot.tool.dia{box-shadow:0 0 0 3px #47e0ff,0 0 16px 4px rgba(71,224,255,.7)}
.wv-slot{position:relative}
.wv-cnt{position:absolute;right:-5px;bottom:-5px;min-width:32px;height:32px;padding:0 5px;box-sizing:border-box;border-radius:16px;background:#ffd978;color:#2a1d00;border:3px solid #fff;font:900 20px/26px -apple-system,system-ui,sans-serif;text-align:center;pointer-events:none;box-shadow:0 2px 5px rgba(0,0,0,.4)}
.wv-slot.dim canvas{filter:grayscale(1);opacity:.5}.wv-slot.dim .wv-cnt{background:#cfd3d9;color:#555}
.wv-slot.hint{border-color:#ffd23f;animation:wvhint .8s ease-in-out infinite}
@keyframes wvhint{50%{box-shadow:0 0 0 6px #ffe066,0 0 30px 12px #ffd23f;transform:translateY(-10px) scale(1.12)}}
.wv-nope{animation:wvnope .35s}
@keyframes wvnope{20%{transform:translateX(-9px)}45%{transform:translateX(8px)}70%{transform:translateX(-5px)}}
`;

// Icono de una pieza con forma (puerta, cristal, mueble): sus cajas en vista isométrica con las baldosas reales del atlas (mismo recorte que en el mundo).
// Pantalla del cubo de arriba: S(x,y,z) = (32 + 22(x-z), 8 + 12(x+z) + 24(1-y)); se ven la cara de arriba, la del frente (+z, izquierda, .8) y la de +x (derecha, .65).
const SC = (x, y, z) => [32 + 22 * (x - z), 8 + 12 * (x + z) + 24 * (1 - y)];
function modelIcon(atlas, id) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = 128;
  const c = cv.getContext('2d'), t = tmp.getContext('2d'); c.imageSmoothingEnabled = t.imageSmoothingEnabled = false;
  const boxes = iconBoxes(id).slice().sort((p, q) => (p.b[0] + p.b[1] + p.b[2]) - (q.b[0] + q.b[1] + q.b[2]));
  const face = (tile, sx, sy, sw, sh, [ox, oy], [ux, uy], [vx, vy], k) => {
    if (sw <= 0 || sh <= 0) return;
    const tx = (tile % N) * TS, ty = ((tile / N) | 0) * TS;
    t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, 128, 128); t.globalCompositeOperation = 'source-over';
    t.setTransform(2 * ux / sw, 2 * uy / sw, 2 * vx / sh, 2 * vy / sh, 2 * ox, 2 * oy); t.drawImage(atlas, tx + sx, ty + sy, sw, sh, 0, 0, sw, sh);
    if (k < 1) { t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-atop'; t.fillStyle = `rgba(0,0,0,${1 - k})`; t.fillRect(0, 0, 128, 128); }
    c.drawImage(tmp, 0, 0);
  };
  for (const { b: [x0, y0, z0, x1, y1, z1], t: tl, v } of boxes) {
    const T = i => (typeof tl === 'number' ? tl : tl[i]), vy0 = v ? v[0] : y0, vy1 = v ? v[1] : y1, sy = (1 - vy1) * TS, sh = (vy1 - vy0) * TS;
    face(T(2), x0 * TS, z0 * TS, (x1 - x0) * TS, (z1 - z0) * TS, SC(x0, y1, z0), [(x1 - x0) * 22, (x1 - x0) * 12], [-(z1 - z0) * 22, (z1 - z0) * 12], 1);
    face(T(4), x0 * TS, sy, (x1 - x0) * TS, sh, SC(x0, y1, z1), [(x1 - x0) * 22, (x1 - x0) * 12], [0, (y1 - y0) * 24], .8);
    face(T(0), (1 - z1) * TS, sy, (z1 - z0) * TS, sh, SC(x1, y1, z1), [(z1 - z0) * 22, -(z1 - z0) * 12], [0, (y1 - y0) * 24], .65);
  }
  return cv;
}

// Iconos de la vía, el acelerador y la vagoneta (no son cubos): dibujados con el lienzo, 128x128.
function itemIcon(id) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round';
  const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  if (id === B.CART_ITEM) { // vagoneta de metal con minerales, vista de lado un poco desde arriba
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(64, 108, 44, 8, 0, 0, 7); c.fill();
    for (const [x, col] of [[34, '#e6b894'], [52, '#23252b'], [70, '#e8863a'], [88, '#1fd25a']]) { c.fillStyle = col; c.beginPath(); c.arc(x, 44, 14, Math.PI, 0); c.fill(); } // minerales que asoman
    c.fillStyle = '#3b414b'; c.strokeStyle = '#1c2026'; c.lineWidth = 4; c.beginPath(); c.moveTo(14, 46); c.lineTo(114, 46); c.lineTo(104, 92); c.lineTo(24, 92); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#7d8794'; rr(10, 40, 108, 13, 6); c.fill(); c.stroke(); // borde
    c.strokeStyle = '#5b6470'; c.lineWidth = 3; c.beginPath(); c.moveTo(28, 62); c.lineTo(100, 62); c.stroke();
    for (const x of [38, 90]) { c.fillStyle = '#20232a'; c.strokeStyle = '#9aa3ae'; c.lineWidth = 4; c.beginPath(); c.arc(x, 98, 12, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#9aa3ae'; c.beginPath(); c.arc(x, 98, 4, 0, 7); c.fill(); }
    return cv;
  }
  c.translate(64, 64); c.rotate(-Math.PI / 6);
  for (const x of [-48, -24, 0, 24, 48]) { c.fillStyle = '#8a5a2b'; c.strokeStyle = '#4a2f14'; c.lineWidth = 3; rr(x - 7, -36, 14, 72, 4); c.fill(); c.stroke(); } // traviesas
  for (const y of [-20, 20]) { c.fillStyle = '#b9c2cc'; c.strokeStyle = '#59626d'; c.lineWidth = 3; rr(-64, y - 6, 128, 12, 5); c.fill(); c.stroke(); c.strokeStyle = '#eef2f6'; c.lineWidth = 2; c.beginPath(); c.moveTo(-58, y - 2); c.lineTo(58, y - 2); c.stroke(); } // raíles
  if (id === B.RAIL_BOOST) { // acelerador: dos flechas brillantes entre los raíles
    c.shadowColor = '#ffb300'; c.shadowBlur = 14; c.lineWidth = 9;
    for (const [x, col] of [[-12, '#ffc61a'], [20, '#ff8a00']]) { c.strokeStyle = col; c.beginPath(); c.moveTo(x - 10, -13); c.lineTo(x + 6, 0); c.lineTo(x - 10, 13); c.stroke(); }
  }
  return cv;
}

// Dibuja un cubito isométrico: arriba (brillo 1), izquierda (.8), derecha (.65). Flores: el dibujito suelto.
// Icono del hueco: marco de madera de frente con el agujero vacío (de lado parecería un cubo macizo).
function frameIcon(atlas) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const T = 9; c.fillStyle = '#4a2e16'; c.fillRect(12, 12, 104, 104); c.drawImage(atlas, (T % N) * TS, ((T / N) | 0) * TS, TS, TS, 17, 17, 94, 94);
  c.fillRect(33, 33, 62, 62); c.clearRect(38, 38, 52, 52); return cv;
}
export function icon(atlas, id) {
  if (isHueco(id)) return frameIcon(atlas);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.scale(2, 2);
  const b = BLOCKS[id], tile = t => [(t % N) * TS, ((t / N) | 0) * TS];
  if (b.kind === 'rail' || b.kind === 'item') return itemIcon(id);
  if (b.kind === 'model') return modelIcon(atlas, id);
  if (b.kind === 'cross') { const [sx, sy] = tile(b.tiles[0]); c.drawImage(atlas, sx, sy, TS, TS, 6, 6, 52, 52); return cv; }
  const face = (t, k, [ox, oy], [ax, ay], [bx, by], poly) => {
    const [sx, sy] = tile(t); c.save(); c.transform(ax / TS, ay / TS, bx / TS, by / TS, ox, oy);
    c.drawImage(atlas, sx, sy, TS, TS, 0, 0, TS, TS); c.restore();
    c.fillStyle = `rgba(0,0,0,${1 - k})`; c.beginPath(); poly.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill();
  };
  const [top, side] = b.tiles; // 64x64: vértices del hexágono
  face(top, 1, [32, 8], [22, 12], [-22, 12], [[32, 8], [54, 20], [32, 32], [10, 20]]);
  face(side, .8, [10, 20], [22, 12], [0, 24], [[10, 20], [32, 32], [32, 56], [10, 44]]);
  face(side, .65, [32, 32], [22, -12], [0, 24], [[32, 32], [54, 20], [54, 44], [32, 56]]);
  c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(32, 8); c.lineTo(54, 20); c.lineTo(54, 44); c.lineTo(32, 56); c.lineTo(10, 44); c.lineTo(10, 20); c.closePath(); c.stroke();
  return cv;
}

const isolate = n => { for (const ev of ['touchstart', 'mousedown']) n.addEventListener(ev, e => e.stopPropagation(), { passive: true }); }; // el mundo no recibe estos toques

// Pico (eliminar): primera casilla de la barra, a la izquierda de los bloques.
const PICK = '<svg viewBox="0 0 64 64"><path d="M14 54 40 28" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/><path d="M12 26C20 10 44 8 56 20 46 16 38 18 32 24 28 28 24 24 12 26Z" fill="#aab4c0" stroke="#5d6772" stroke-width="3" stroke-linejoin="round"/><path d="M20 21C28 15 40 14 48 19" stroke="#e8eef4" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
// Pico de diamante (tanda 4): mismo dibujo, cabeza cian con brillo; sale en la barra en cuanto se fabrica (mine.save.pick).
const PICK_D = '<svg viewBox="0 0 64 64"><path d="M14 54 40 28" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/><path d="M12 26C20 10 44 8 56 20 46 16 38 18 32 24 28 28 24 24 12 26Z" fill="#2fe0ff" stroke="#0b7c9c" stroke-width="3" stroke-linejoin="round"/><path d="M20 21C28 15 40 14 48 19" stroke="#e8ffff" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M50 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/></svg>';
export function pickIcon(kind, px = 56) { const d = document.createElement('div'); d.innerHTML = kind === 'diamond' ? PICK_D : PICK; const sv = d.firstChild; sv.style.cssText = `width:${px}px;height:${px}px;display:block;pointer-events:none;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))`; return sv; }

export function createHotbar(host, atlasTex, ids, onPick, onTool) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'wv-bar'; isolate(bar);
  const cols = () => { bar.style.cssText = ids.length > 16 ? '--c:9;--cp:5' : ids.length > 12 ? '--c:8;--cp:5' : ''; }; cols(); // más bloques: filas más anchas
  const atlas = atlasTex.image, slots = new Map();
  const mkPg = (cls, txt, dir) => { const b = document.createElement('button'); b.className = 'wv-pg ' + cls; b.textContent = txt; b.setAttribute('aria-label', dir < 0 ? 'Antes' : 'Después'); b.addEventListener('pointerdown', e => { e.preventDefault(); bar.scrollBy({ left: dir * 5 * 88 }); }); return b; };
  const pgL = mkPg('l', '◀', -1), pgR = mkPg('r', '▶', 1); // en horizontal, una sola fila con flechas
  const many = () => bar.classList.toggle('many', ids.length > 6);
  let toolSlot = null;
  const addSlot = (id, front) => { // front: justo después del pico (las vías y la vagoneta: así no se pierden al final de una barra larga)
    const s = document.createElement('button'); s.className = 'wv-slot'; s.setAttribute('aria-label', BLOCKS[id].name);
    s.append(icon(atlas, id)); s.addEventListener('pointerdown', e => { e.preventDefault(); onPick(id); });
    if (front && toolSlot) { let at = toolSlot; while (at.nextElementSibling?.dataset.front) at = at.nextElementSibling; s.dataset.front = '1'; at.after(s); } else pgR.parentNode === bar ? pgR.before(s) : bar.append(s);
    slots.set(id, s);
  };
  if (onTool) { toolSlot = document.createElement('button'); toolSlot.className = 'wv-slot tool'; toolSlot.setAttribute('aria-label', 'Pico'); toolSlot.innerHTML = PICK; toolSlot.addEventListener('pointerdown', e => { e.preventDefault(); onTool(); }); }
  bar.append(pgL, ...(toolSlot ? [toolSlot] : []), pgR); for (const id of ids) addSlot(id); many();
  host.append(bar);
  return {
    select(id) { // un solo hueco encendido; si queda fuera de la fila (muchos bloques), la fila se desliza hasta él
      toolSlot?.classList.remove('on'); for (const [k, s] of slots) s.classList.toggle('on', k === id);
      const s = slots.get(id); if (s && bar.scrollWidth > bar.clientWidth + 2 && (s.offsetLeft < bar.scrollLeft + 90 || s.offsetLeft + 80 > bar.scrollLeft + bar.clientWidth - 90)) bar.scrollLeft = s.offsetLeft - bar.clientWidth / 2 + 40;
    },
    setPick(kind) { if (toolSlot) { toolSlot.innerHTML = kind === 'diamond' ? PICK_D : PICK; toolSlot.classList.toggle('dia', kind === 'diamond'); } }, // el pico de la barra: de piedra o de diamante
    selectTool() { for (const s of slots.values()) s.classList.remove('on'); toolSlot?.classList.add('on'); },
    slot: id => slots.get(id), // el botón de un bloque (para que el premio vuele hasta él)
    glowTool(on) { toolSlot?.classList.toggle('hint', !!on); },
    add(id, front = false) { if (!slots.has(id)) { if (!ids.includes(id)) ids.push(id); addSlot(id, front); cols(); many(); } }, // bloque nuevo desbloqueado
    badge(id, n) { // numerito de unidades (vías y vagonetas); 0 = casilla apagada
      const s = slots.get(id); if (!s) return; let b = s.querySelector('.wv-cnt');
      if (!b) { b = document.createElement('span'); b.className = 'wv-cnt'; s.append(b); }
      b.textContent = String(n); s.classList.toggle('dim', n <= 0);
    },
    shake(id) { const s = slots.get(id); if (s) { s.classList.remove('wv-nope'); void s.offsetWidth; s.classList.add('wv-nope'); } },
    glow(id) { for (const [k, s] of slots) s.classList.toggle('hint', k === id); }, // brillo de ayuda
    dispose() { bar.remove(); st.remove(); },
  };
}

const ARROW = '<svg viewBox="0 0 64 64" fill="none" stroke="#c0762b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M24 22H38a14 14 0 0 1 0 28H22"/><path d="M24 8 10 22l14 14" fill="#c0762b"/></svg>';
export function createUndo(host, onUndo, onRedo) {
  const mk = (right, flip, fn) => {
    const b = document.createElement('button'); b.innerHTML = ARROW; b.className = 'wv-undo'; b.style.right = right + 'px'; b.setAttribute('aria-label', flip ? 'Rehacer' : 'Deshacer');
    if (flip) b.firstChild.style.transform = 'scaleX(-1)';
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = 'translateY(5px)'; fn(); });
    const up = () => { b.style.transform = ''; }; for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up);
    isolate(b); host.append(b); return b;
  };
  const u = mk(16, false, onUndo), r = mk(120, true, onRedo);
  const wob = b => { b.classList.remove('wv-nope'); void b.offsetWidth; b.classList.add('wv-nope'); };
  return {
    refresh(canU, canR) { u.style.opacity = canU ? 1 : .45; r.style.display = canR ? 'flex' : 'none'; },
    nope(redo) { wob(redo ? r : u); },
    dispose() { u.remove(); r.remove(); },
  };
}
