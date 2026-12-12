// Mapa de la ciudad y alrededores (Noche A-9c): botón 🗺️ grande y un panel a pantalla casi completa visto desde arriba.
// Se dibuja una sola vez con canvas 2D a partir del generador (alturas y tipos de bloque) y se guarda; encima van iconos grandes:
// Ian (con flecha hacia donde mira), su parcela y los vehículos donde estén ahora. Zoom con dos dedos / botones ➕➖, arrastrar para mover. Tocar un sitio, un vehículo o el terreno marca un destino (la ruta se ve aquí y en la calle).
// Sin texto: solo dibujos.
import { H, B, CS, CH, ckey } from './world.js';
import { BLOCK_COLOR } from './edit.js';

const STEP = 1; // un píxel por bloque (nítido al hacer zoom); si tardara mucho, bajar a 2
const hex3 = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const COL = new Array(256).fill(null);
for (const [id, c] of Object.entries(BLOCK_COLOR)) COL[id] = hex3(c);
const setC = (id, c) => { COL[id] = hex3(c); };
setC(B.ASFALTO, 0x6b7078); setC(B.LINEA, 0xe9e9e9); setC(B.ACERA, 0xb3b5b8); setC(B.WATER, 0x4aa3e6);
setC(B.GRASS, 0x7ccf55); setC(B.LEAVES, 0x2f7d32); setC(B.LOG, 0x4e3a22); setC(B.SAND, 0xf0dc9a);
setC(B.NIEVE, 0xffffff); setC(B.STONE, 0x8a8f96); setC(B.DIRT, 0x9a6b3c);

export function createMap({ host, world, bounds, plot, getState, getRoute, onPick, onClear, sfx }) {
  const x0 = bounds.x0 - 5, z0 = bounds.z0 - 5, x1 = bounds.x1 + 5, z1 = bounds.z1 + 5;
  const PW = Math.ceil((x1 - x0) / STEP), PH = Math.ceil((z1 - z0) / STEP), asp = PW / PH;
  const stats = { ms: 0, drawn: false, step: STEP };
  const ZMIN = 1, ZMAX = 5, ZSTART = 2.2;
  let cv = null, shell = null, wrap = null, inner = null, svg = null, icons = null, built = false, isOpen = false, bg = null, raf = 0, closeT = 0;
  let gridData = null, Wc = 1, Hc = 1, S = ZSTART, TX = 0, TY = 0, items = [], ring = null, me = null;

  // ---- dibujo del terreno (una vez) ----
  function paint() {
    const t0 = performance.now();
    cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const g = cv.getContext('2d'), img = g.createImageData(PW, PH), px = img.data, hts = new Int16Array(PW * PH), ids = new Uint8Array(PW * PH);
    const tmp = new Uint8Array(CH), gen = world.gen;
    for (let cz = Math.floor(z0 / CS); cz <= Math.floor((z1 - 1) / CS); cz++) for (let cx = Math.floor(x0 / CS); cx <= Math.floor((x1 - 1) / CS); cx++) {
      let data = world.chunks.get(ckey(cx, cz))?.data;
      if (!data) { tmp.fill(0); gen.fill(tmp, cx, cz); const em = world.edits.get(ckey(cx, cz)); if (em) for (const [i, id] of em) tmp[i] = id; data = tmp; }
      for (let lz = 0; lz < CS; lz += STEP) for (let lx = 0; lx < CS; lx += STEP) {
        const wx = cx * CS + lx, wz = cz * CS + lz, X = Math.floor((wx - x0) / STEP), Z = Math.floor((wz - z0) / STEP);
        if (X < 0 || Z < 0 || X >= PW || Z >= PH) continue;
        let y = H - 1, id = 0; const base = lx | (lz << 4);
        for (; y >= 0; y--) { id = data[base | (y << 8)]; if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2) break; }
        const c = COL[id] || [150, 150, 150], i = Z * PW + X; hts[i] = y; ids[i] = id;
        px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255;
      }
    }
    // Relieve: más claro lo alto, sombra suave hacia el sur y el este de lo que sube (edificios, colinas, árboles).
    for (let Z = 0; Z < PH; Z++) for (let X = 0; X < PW; X++) {
      const i = Z * PW + X, h = hts[i], hn = Z > 0 ? hts[i - PW] : h, hw = X > 0 ? hts[i - 1] : h;
      const k = Math.max(.62, Math.min(1.25, 1 + (h - 24) * .012 + ((h - hn) + (h - hw)) * .035));
      for (let q = 0; q < 3; q++) px[i * 4 + q] = Math.min(255, px[i * 4 + q] * k);
    }
    g.putImageData(img, 0, 0);
    gridData = { x0, z0, w: PW, h: PH, step: STEP, id: ids, ht: hts };
    stats.ms = Math.round(performance.now() - t0); stats.drawn = true; built = true;
  }

  // ---- panel ----
  const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };
  const ZBTN = 'position:absolute;left:-14px;width:92px;height:92px;border-radius:50%;border:6px solid #fff;background:linear-gradient(#cfe9ff,#7db8f0);box-shadow:0 8px 0 #4a82c0,0 12px 20px rgba(0,0,0,.3);font-size:52px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;z-index:3';
  function build() {
    shell = mk('div', 'position:absolute;inset:0;z-index:20;display:none;align-items:center;justify-content:center;background:rgba(20,40,70,.55);touch-action:none');
    bg = mk('div', 'position:relative;padding:16px;border-radius:44px;background:linear-gradient(#fff6d6,#ffe5a0);border:6px solid #fff;box-shadow:0 14px 0 #d9b560,0 24px 44px rgba(0,0,0,.4)');
    wrap = mk('div', 'position:relative;border-radius:30px;overflow:hidden;box-shadow:inset 0 0 0 4px rgba(0,0,0,.18);background:#4aa3e6;touch-action:none');
    inner = mk('div', 'position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform');
    cv.style.cssText = 'display:block;width:100%;height:100%;image-rendering:auto';
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `${x0} ${z0} ${x1 - x0} ${z1 - z0}`); svg.setAttribute('preserveAspectRatio', 'none');
    svg.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible';
    inner.append(cv, svg);
    icons = mk('div', 'position:absolute;inset:0;overflow:hidden');
    wrap.append(inner, icons); bg.append(wrap);
    const close = mk('button', 'position:absolute;right:-14px;top:-14px;width:100px;height:100px;border-radius:50%;border:6px solid #fff;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 8px 0 #c9453a,0 12px 20px rgba(0,0,0,.3);font-size:54px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;z-index:3', '<span style="pointer-events:none">❌</span>');
    close.setAttribute('aria-label', 'Cerrar mapa'); close.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); api.close(); });
    const zin = mk('button', ZBTN + ';top:calc(50% - 100px)', '<span style="pointer-events:none">➕</span>'), zout = mk('button', ZBTN + ';top:calc(50% + 8px)', '<span style="pointer-events:none">➖</span>');
    zin.setAttribute('aria-label', 'Acercar'); zout.setAttribute('aria-label', 'Alejar'); zin.dataset.zoom = 'in'; zout.dataset.zoom = 'out';
    for (const [b, f] of [[zin, 1.6], [zout, 1 / 1.6]]) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sfx?.('tap'); zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, S * f); });
    bg.append(close, zin, zout); shell.append(bg);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    shell.addEventListener('contextmenu', e => e.preventDefault());
    wrap.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
    host.append(shell);
  }
  function layout() {
    const W = host.clientWidth, Hh = host.clientHeight, padX = 56, padY = 56, mw = W - padX * 2 - 32, mh = Hh - padY * 2 - 32;
    let w = mw, h = w / asp; if (h > mh) { h = mh; w = h * asp; }
    Wc = Math.floor(w); Hc = Math.floor(h);
    wrap.style.width = Wc + 'px'; wrap.style.height = Hc + 'px'; inner.style.width = Wc + 'px'; inner.style.height = Hc + 'px';
  }

  // ---- vista: transform = traslación (TX,TY) + escala S sobre el lienzo de Wc x Hc ----
  const sx = x => ((x - x0) / (x1 - x0) * Wc) * S + TX, sz = z => ((z - z0) / (z1 - z0) * Hc) * S + TY;
  const wx = px => x0 + ((px - TX) / S / Wc) * (x1 - x0), wz = py => z0 + ((py - TY) / S / Hc) * (z1 - z0);
  function clampView() { S = Math.max(ZMIN, Math.min(ZMAX, S)); TX = Math.min(0, Math.max(Wc - Wc * S, TX)); TY = Math.min(0, Math.max(Hc - Hc * S, TY)); }
  function applyView() {
    clampView();
    inner.style.transform = `translate(${TX}px,${TY}px) scale(${S})`;
    cv.style.imageRendering = S > 1.5 ? 'pixelated' : 'auto';
    for (const it of items) it.n.style.transform = `translate(${sx(it.x).toFixed(1)}px,${sz(it.z).toFixed(1)}px) translate(-50%,${it.oy}%)`;
  }
  function zoomAt(px, py, ns) { // acerca/aleja manteniendo quieto el punto (px,py) de la pantalla
    const ns2 = Math.max(ZMIN, Math.min(ZMAX, ns)), k = ns2 / S; TX = px - (px - TX) * k; TY = py - (py - TY) * k; S = ns2; applyView();
  }
  function centerOn(x, z, s) { S = s; TX = Wc / 2 - ((x - x0) / (x1 - x0) * Wc) * S; TY = Hc / 2 - ((z - z0) / (z1 - z0) * Hc) * S; applyView(); }

  // ---- gestos: un dedo arrastra (o toca), dos dedos acercan/alejan ----
  const ptrs = new Map(); let g0 = null, maxPtrs = 0, moved = 0, downEl = null, downAt = null;
  const rel = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function startGesture() {
    const pts = [...ptrs.values()];
    if (pts.length >= 2) { const [a, b] = pts, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; g0 = { two: true, d: Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), s: S, ux: (mx - TX) / S, uy: (my - TY) / S }; }
    else if (pts.length === 1) g0 = { two: false, px: pts[0][0], py: pts[0][1], tx: TX, ty: TY }; else g0 = null;
  }
  function onDown(e) {
    if (!isOpen) return;
    e.preventDefault(); ptrs.set(e.pointerId, rel(e));
    if (ptrs.size === 1) { maxPtrs = 1; moved = 0; downEl = e.target; downAt = rel(e); } else maxPtrs = Math.max(maxPtrs, ptrs.size);
    startGesture();
  }
  function onMove(e) {
    if (!ptrs.has(e.pointerId) || !isOpen) return;
    ptrs.set(e.pointerId, rel(e)); const pts = [...ptrs.values()];
    if (downAt && pts[0]) moved = Math.max(moved, Math.hypot(pts[0][0] - downAt[0], pts[0][1] - downAt[1]));
    if (!g0) return;
    if (g0.two && pts.length >= 2) {
      const [a, b] = pts, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ns = Math.max(ZMIN, Math.min(ZMAX, g0.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / g0.d));
      S = ns; TX = mx - g0.ux * S; TY = my - g0.uy * S; applyView();
    } else if (!g0.two && pts.length === 1 && moved > 12) { TX = g0.tx + pts[0][0] - g0.px; TY = g0.ty + pts[0][1] - g0.py; applyView(); }
  }
  function onUp(e) {
    if (!ptrs.has(e.pointerId)) return;
    const was = ptrs.size, last = rel(e); ptrs.delete(e.pointerId);
    if (e.type === 'pointerup' && was === 1 && maxPtrs === 1 && moved < 12 && isOpen) tap(downEl, last);
    if (ptrs.size === 0) { maxPtrs = 0; g0 = null; downEl = null; downAt = null; } else startGesture();
  }
  function tap(target, [px, py]) {
    const hit = target?.closest?.('[data-pick]');
    let d = null;
    if (hit) d = picks.get(hit.dataset.pick);
    else if (px >= 0 && py >= 0 && px <= Wc && py <= Hc) d = { id: 'pin', icon: '📍', x: Math.round(wx(px)), z: Math.round(wz(py)) };
    if (!d) return;
    const cur = getRoute?.()?.dest;
    if (cur && cur.id === d.id && (d.vehicle || Math.hypot(sx(cur.x) - sx(d.x), sz(cur.z) - sz(d.z)) < 50)) { sfx?.('tap'); onClear?.(); refresh(); return; } // tocar otra vez el destino lo quita
    sfx?.('ok'); onPick(d); refresh();
    clearTimeout(closeT); closeT = setTimeout(() => { if (isOpen) api.close(); }, 650);
  }

  // ---- iconos (se recolocan en píxeles; no se escalan con el zoom) ----
  const picks = new Map();
  const ICON = 'position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;border-radius:50%;padding:0;touch-action:none';
  function drawRoute() {
    svg.textContent = ''; ring = null;
    const r = getRoute?.(); if (!r || !r.dest) return;
    const pts = r.points || [];
    if (pts.length > 1) {
      const d = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      for (const [col, w, dash] of [['#ffffff', 16, ''], ['#ff7a00', 11, '0.1 16']]) {
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        l.setAttribute('points', d); l.setAttribute('fill', 'none'); l.setAttribute('stroke', col); l.setAttribute('stroke-width', w); l.setAttribute('stroke-linecap', 'round'); l.setAttribute('stroke-linejoin', 'round'); l.setAttribute('vector-effect', 'non-scaling-stroke');
        if (dash) l.setAttribute('stroke-dasharray', dash); svg.append(l);
      }
    }
  }
  function drawIcons() {
    icons.textContent = ''; items = []; picks.clear(); me = null;
    const st = getState(), put = (n, x, z, oy = -50) => { items.push({ n, x, z, oy }); icons.append(n); return n; };
    const dest = getRoute?.()?.dest;
    if (dest) { // anillo que late en el destino elegido
      ring = mk('div', ICON + ';width:130px;height:130px;border:8px solid #ff7a00;background:rgba(255,200,60,.25);pointer-events:none;animation:wvMapPulse 1s ease-in-out infinite;z-index:1');
      put(ring, dest.x, dest.z);
    }
    for (const p of st.places || []) {
      const home = p.id === 'home', b = mk('button', ICON + `;width:${home ? 92 : 84}px;height:${home ? 92 : 84}px;border:5px solid ${home ? '#ffcf4d' : '#fff'};cursor:pointer;font-size:${home ? 56 : 50}px;line-height:1;background:rgba(255,255,255,.93);box-shadow:0 5px 0 rgba(0,0,0,.25)`, `<span style="pointer-events:none" data-i="${p.id}">${p.icon}</span>`);
      b.dataset.pick = 'p:' + p.id; b.setAttribute('aria-label', p.id); picks.set(b.dataset.pick, { id: p.id, icon: p.icon, x: p.tx ?? p.x, z: p.tz ?? p.z });
      put(b, p.x, p.z, home ? -165 : -50); // la casa sube un poco para no quedar bajo Ian cuando está en su parcela
    }
    for (const v of st.vehicles) {
      const b = mk('button', ICON + ';width:92px;height:92px;border:5px solid #fff;cursor:pointer;font-size:58px;line-height:1;background:linear-gradient(#fff,#d9ecff);box-shadow:0 6px 0 #5a86c2,0 10px 16px rgba(0,0,0,.35)', `<span style="pointer-events:none">${v.icon}</span>`);
      b.dataset.vehicle = v.id; b.dataset.pick = 'v:' + v.id; b.setAttribute('aria-label', v.id); picks.set(b.dataset.pick, { id: v.id, icon: v.icon, x: v.x, z: v.z, vehicle: true });
      put(b, v.x, v.z);
    }
    let mi = 0;
    for (const m of st.marks || []) { // vecinos con ❗, metas de la misión y cosas de los eventos; m.s = tamaño (por defecto 84)
      const z = m.s || 84, bd = m.badge ? `<span style="position:absolute;right:${-z * .21}px;top:${-z * .33}px;font-size:${Math.round(z * .55)}px;line-height:1;pointer-events:none">${m.badge}</span>` : '';
      const n = mk('button', ICON + `;width:${z}px;height:${z}px;background:#fff;border:${z < 60 ? 3 : 5}px solid ${m.ring || '#ff3b30'};box-shadow:0 ${z < 60 ? 3 : 5}px 0 rgba(0,0,0,.25);font-size:${Math.round(z * .62)}px;line-height:1;cursor:pointer`, `<span style="pointer-events:none">${m.icon}</span>${bd}`);
      n.dataset.pick = 'm:' + mi; picks.set(n.dataset.pick, { id: 'mark', icon: m.icon, x: m.x, z: m.z }); mi++;
      put(n, m.x, m.z);
    }
    if (st.stars) { // contador de estrellas escondidas (las que faltan son secretas: no se dibujan)
      const c = mk('div', 'position:absolute;left:16px;top:16px;display:flex;align-items:center;gap:8px;padding:6px 22px 6px 14px;border-radius:50px;background:#fffdf6;border:5px solid #fff;box-shadow:0 0 0 3px #e3c996,0 6px 12px rgba(0,0,0,.3);font-size:46px;font-weight:800;line-height:1;color:#7a5a00;pointer-events:none;z-index:2', `<span>⭐</span><span data-i="stars">${st.stars.n}/${st.stars.total}</span>`);
      icons.append(c);
    }
    if (dest) { // el destino marcado (pin o sitio) con su icono encima del anillo
      const n = mk('div', ICON + ';width:70px;height:70px;font-size:48px;line-height:1;background:#fff;border:5px solid #ff7a00;box-shadow:0 5px 0 rgba(0,0,0,.25);pointer-events:none;z-index:2', `<span data-i="dest">${dest.icon}</span>`);
      put(n, dest.x, dest.z, -150);
    }
    // Ian: muñeco con aro y flecha hacia donde mira (siempre encima de todo).
    const a = Math.atan2(-Math.cos(st.player.yaw), -Math.sin(st.player.yaw)); // dirección en el mapa (x derecha, z abajo)
    me = mk('div', ICON + ';width:92px;height:92px;background:#fff;border:6px solid #3a8f3a;box-shadow:0 0 0 6px rgba(255,255,255,.7),0 6px 14px rgba(0,0,0,.4);font-size:58px;line-height:1;pointer-events:none;z-index:3', '<span data-i="me">🧒</span>');
    const arrow = mk('div', `position:absolute;left:50%;top:50%;width:0;height:0;transform:rotate(${a}rad);pointer-events:none`, '<svg viewBox="0 0 40 40" width="46" height="46" style="position:absolute;left:36px;top:-23px;overflow:visible"><path d="M4 8 36 20 4 32 12 20Z" fill="#3a8f3a" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>');
    me.append(arrow); put(me, st.player.x, st.player.z);
  }
  function refresh() { if (!shell) return; drawRoute(); drawIcons(); applyView(); }
  if (!document.getElementById('wv-map-css')) { const st = document.createElement('style'); st.id = 'wv-map-css'; st.textContent = '@keyframes wvMapPulse{0%,100%{opacity:.95;filter:none}50%{opacity:.5;filter:brightness(1.3)}}'; document.head.append(st); }
  const api = {
    stats,
    get isOpen() { return isOpen; },
    get canvas() { return cv; },
    grid() { if (!built) paint(); return gridData; },
    refresh,
    get zoom() { return S; }, setZoom(s) { zoomAt(Wc / 2, Hc / 2, s); }, pan(dx, dy) { TX += dx; TY += dy; applyView(); },
    get view() { return { s: S, tx: TX, ty: TY, w: Wc, h: Hc }; },
    open() {
      if (isOpen) return; if (!built) paint(); if (!shell) build();
      clearTimeout(closeT); ptrs.clear(); g0 = null; shell.style.display = 'flex'; isOpen = true; layout();
      const st = getState(); drawRoute(); drawIcons(); centerOn(st.player.x, st.player.z, ZSTART); sfx?.('tap');
    },
    close() { if (!isOpen) return; clearTimeout(closeT); isOpen = false; ptrs.clear(); g0 = null; shell.style.display = 'none'; },
    toggle() { isOpen ? api.close() : api.open(); },
    dispose() { isOpen = false; clearTimeout(closeT); cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); shell?.remove(); },
  };
  return api;
}
