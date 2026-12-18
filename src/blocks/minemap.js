// El mapa de la mina (Mundo subterráneo, tanda 3): botón 🗺️ (mismo sitio y estilo que el de la ciudad) y un panel oscuro con el plano del piso visto desde arriba.
// Se dibuja una sola vez por piso a partir del propio generador (lo que hay a la altura del suelo: pasillos y cuevas claros sobre roca oscura, la sala en madera,
// el lago azul y los cristales morados) y encima van iconos: ⛏️ la estación, 🛗 el ascensor, 👷 el minero, 🛠️ la mesa, ⬇️/⬆️ la rampa, 💧 el lago, 🛒 las vagonetas de Ian y la flecha de Ian.
// Tabs 1 / 2 / 🔒3 para cambiar de piso (un piso cerrado hasta llegar a él). Tocar un sitio pone un 📍 (y mine.js dibuja una flecha de borde hacia él); tocar el mismo lo quita.
// Zoom ➕/➖ y arrastrar. Sin texto.
import { B, CH, CS, ckey } from './world.js';
import { Y2, SHAFT } from './minegen2.js';
import { Y3, FLOOR3 } from './minegen3.js';
import { STATION, TRACK } from './minegen.js';

export const MAP_N = 176; // 11 trozos de 16: de 0 a 175
const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif', mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };
const C = { rock: [11, 13, 20], open: [122, 140, 168], hall: [196, 154, 94], water: [58, 130, 216], gem: [182, 112, 255], lava: [255, 112, 24], dia: [64, 230, 255], open3: [122, 108, 120], vault: [210, 190, 230] };
const Y1 = 41;

export function createMineMap({ host, world, save, sfx, getState, floorOpen, onPick, onClear, onOpen, onClose, zoom = .72 }) {
  const timers = new Set(), nodes = [], anims = new Set();
  let dead = false, shell = null, isOpen = false, wrap = null, inner = null, icons = null, view = 1, S = 600, Z = 1, TX = 0, TY = 0, items = [], meEl = null, pinEl = null;
  const cvs = {}; // piso → lienzo ya dibujado
  const anim = (n, kf, o) => { try { const a = n.animate(kf, { fill: 'forwards', ...o }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; } catch { return null; } };

  // ---- botón 🗺️ ----
  const btn = mk('button', 'position:absolute;left:116px;top:16px;width:88px;height:88px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#e6f6d8,#a9dc8a);box-shadow:0 7px 0 #6aa84f,0 12px 18px rgba(0,0,0,.25)', '<span style="font-size:54px;line-height:1;pointer-events:none">🗺️</span>');
  btn.setAttribute('aria-label', 'Mapa'); host.append(btn); nodes.push(btn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); btn.style.transform = 'translateY(6px)'; toggle(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => { btn.style.transform = ''; });
  for (const ev of ['touchstart', 'mousedown']) btn.addEventListener(ev, e => e.stopPropagation(), { passive: true });

  // ---- el plano de un piso (una vez) ----
  function paintFloors() {
    const tmp = new Uint8Array(CH), t0 = performance.now(), px = {}, id = {};
    for (const f of [1, 2, 3]) { const c = document.createElement('canvas'); c.width = c.height = MAP_N; cvs[f] = c; id[f] = c.getContext('2d').createImageData(MAP_N, MAP_N); px[f] = id[f].data; }
    const put = (f, x, z, c) => { const i = (z * MAP_N + x) * 4; px[f][i] = c[0]; px[f][i + 1] = c[1]; px[f][i + 2] = c[2]; px[f][i + 3] = 255; };
    const at = (d, lx, lz, y) => d[lx | (lz << 4) | (y << 8)];
    for (let cz = 0; cz < MAP_N / CS; cz++) for (let cx = 0; cx < MAP_N / CS; cx++) {
      let d = world.chunks.get(ckey(cx, cz))?.data;
      if (!d) { tmp.fill(0); world.gen.fill(tmp, cx, cz); const em = world.edits.get(ckey(cx, cz)); if (em) for (const [i, b] of em) tmp[i] = b; d = tmp; }
      for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
        const x = cx * CS + lx, z = cz * CS + lz;
        // piso 1: aire sobre el suelo (y 41, 42); la sala tiene suelo de tablones (y 40)
        const o1 = at(d, lx, lz, Y1 + 1) === 0 && at(d, lx, lz, Y1) !== B.GEODA; put(1, x, z, !o1 ? C.rock : at(d, lx, lz, Y1 - 1) === B.PLANK ? C.hall : C.open);
        // piso 2: lago, aire, cristales
        let c2 = C.rock; const o2 = at(d, lx, lz, Y2 + 1) === 0 || at(d, lx, lz, Y2 + 1) === B.WATER;
        if (at(d, lx, lz, Y2 - 1) === B.WATER) c2 = C.water; else if (o2) { c2 = at(d, lx, lz, Y2 - 1) === B.PLANK ? C.hall : C.open; for (let y = Y2; y < Y2 + 4; y++) { const b = at(d, lx, lz, y); if (b === B.CRISTAL_MORADO || b === B.AMATISTA) { c2 = C.gem; break; } } }
        put(2, x, z, c2);
        // piso 3: lava en y 3 (canal), suelo abierto en y 5, sala de tablones, gemas a la vista (diamante y piedra de luna brillan en el mapa)
        let c3 = C.rock; const o3 = at(d, lx, lz, Y3) === 0 || at(d, lx, lz, Y3 + 1) === 0 && at(d, lx, lz, Y3) !== B.GEODA;
        if (at(d, lx, lz, Y3 - 2) === B.LAVA) c3 = C.lava; else if (o3) { c3 = at(d, lx, lz, FLOOR3) === B.PLANK ? C.hall : at(d, lx, lz, FLOOR3) === B.OBSIDIANA && x > 140 ? C.vault : C.open3; for (let y = Y3; y < Y3 + 3; y++) { const b = at(d, lx, lz, y); if (b === B.DIAMANTE || b === B.PIEDRA_LUNA) { c3 = C.dia; break; } } }
        put(3, x, z, c3);
      }
    }
    for (const f of [1, 2, 3]) cvs[f].getContext('2d').putImageData(id[f], 0, 0);
    return performance.now() - t0;
  }

  // ---- panel ----
  const ROUND = 'border-radius:50%;padding:0;cursor:pointer;touch-action:none;display:flex;align-items:center;justify-content:center;line-height:1;font-family:' + FONT;
  function build() {
    shell = mk('div', 'position:absolute;inset:0;z-index:20;display:none;background:radial-gradient(ellipse at 50% 20%,#262b3a,#090a0f 72%);touch-action:none');
    wrap = mk('div', 'position:absolute;overflow:hidden;border-radius:26px;border:6px solid #e0a41a;box-shadow:0 0 28px rgba(255,200,60,.35),inset 0 0 22px rgba(0,0,0,.6);background:#0b0d14;touch-action:none');
    inner = mk('div', 'position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform'); icons = mk('div', 'position:absolute;inset:0;overflow:hidden;pointer-events:none');
    wrap.append(inner, icons); shell.append(wrap);
    const x = mk('button', `position:absolute;right:22px;top:18px;width:96px;height:96px;${ROUND};border:6px solid #e0a41a;font-size:52px;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3)`, '❌'); x.setAttribute('aria-label', 'Cerrar mapa');
    x.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); close(); }); shell.append(x);
    shell.tabs = mk('div', 'position:absolute;display:flex;gap:14px;align-items:center'); shell.append(shell.tabs);
    for (const f of [1, 2, 3]) {
      const t = mk('button', `position:relative;width:92px;height:92px;${ROUND};border:6px solid #e0a41a;font:900 58px/1 -apple-system,system-ui,sans-serif;color:#ffe9a8;background:radial-gradient(#4b4668,#1a1830);box-shadow:0 6px 0 #6b4a0e`, String(f));
      t.dataset.f = f; t.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!floorOpen(f)) { sfx('try'); t.classList.remove('wv-nope'); void t.offsetWidth; t.classList.add('wv-nope'); return; } sfx('tap'); setFloor(f); }); shell.tabs.append(t);
    }
    const zc = mk('div', 'position:absolute;display:flex;gap:14px'); shell.zc = zc;
    for (const [ch, k] of [['➖', 1 / 2.2], ['➕', 2.2]]) { const z = mk('button', `width:84px;height:84px;${ROUND};border:5px solid #fff;font-size:46px;background:linear-gradient(#cfe9ff,#7db8f0);box-shadow:0 6px 0 #4a82c0`, ch); z.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sfx('tap'); zoomTo(Z * k); }); zc.append(z); }
    shell.append(zc);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    wrap.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
    host.append(shell); nodes.push(shell);
  }
  function layout() {
    const W = host.clientWidth, H = host.clientHeight, land = W >= H;
    S = Math.floor(land ? Math.min(W - 330, H - 60) : Math.min(W - 40, H - 330));
    const l = land ? Math.round((W - S) / 2 + 40) : Math.round((W - S) / 2), t = land ? Math.round((H - S) / 2) : 120 + 20;
    wrap.style.cssText += `;left:${l}px;top:${t}px;width:${S}px;height:${S}px`;
    shell.tabs.style.cssText += land ? `;left:${l - 130}px;top:${Math.round(H / 2 - 170)}px;flex-direction:column` : `;left:${Math.round(W / 2 - 160)}px;top:20px;flex-direction:row`;
    shell.zc.style.cssText += land ? `;left:${l + S + 24}px;top:${Math.round(H / 2 - 50)}px;flex-direction:column` : `;left:${Math.round(W / 2 - 92)}px;top:${t + S + 22}px;flex-direction:row`;
    inner.style.width = inner.style.height = S + 'px';
  }
  const px = x => x / MAP_N * S * Z + TX, pz = z => z / MAP_N * S * Z + TY, wx = p => (p - TX) / (S * Z) * MAP_N, wz = p => (p - TY) / (S * Z) * MAP_N;
  function clampView() { Z = Math.max(1, Math.min(5, Z)); TX = Math.min(0, Math.max(S - S * Z, TX)); TY = Math.min(0, Math.max(S - S * Z, TY)); }
  function applyView() {
    clampView(); inner.style.transform = `translate(${TX}px,${TY}px) scale(${Z})`;
    for (const it of items) it.n.style.transform = `translate(${px(it.x).toFixed(1)}px,${pz(it.z).toFixed(1)}px) translate(-50%,${it.oy}%)`;
  }
  function zoomTo(nz) { const cx = wx(S / 2), cz = wz(S / 2); Z = nz; TX = S / 2 - cx / MAP_N * S * Z; TY = S / 2 - cz / MAP_N * S * Z; applyView(); }
  function centerOn(x, z) { TX = S / 2 - x / MAP_N * S * Z; TY = S / 2 - z / MAP_N * S * Z; applyView(); }

  function setFloor(f) { view = f; inner.textContent = ''; const c = cvs[f]; c.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated'; inner.append(c); drawIcons(); paintTabs(); const st = getState(); const p = st.floor === f ? st.player : f === 1 ? { x: 80, z: 80 } : { x: 80, z: 84 }; Z = Math.max(Z, 1); centerOn(p.x, p.z); }
  function paintTabs() {
    for (const t of shell.tabs.children) { const f = +t.dataset.f, ok = floorOpen(f), here = f === view; t.style.borderColor = here ? '#47e0ff' : ok ? '#e0a41a' : '#4a4f5a'; t.style.color = ok ? '#ffe9a8' : '#7b8190'; t.style.filter = ok ? '' : 'grayscale(1) brightness(.8)'; t.style.boxShadow = here ? '0 6px 0 #0b6a80,0 0 22px rgba(71,224,255,.8)' : ok ? '0 6px 0 #6b4a0e' : '0 6px 0 #2a2d34'; t.innerHTML = ok ? String(f) : `${f}<span style="position:absolute;right:-8px;bottom:-8px;font-size:38px;line-height:1;font-family:${FONT}">🔒</span>`; }
  }
  function drawIcons() {
    icons.textContent = ''; items = []; meEl = pinEl = null; const st = getState();
    const put = (n, x, z, oy = -50) => { items.push({ n, x, z, oy }); icons.append(n); return n; };
    const ic = (ch, sz = 40, ring = '#fff') => mk('div', `position:absolute;left:0;top:0;width:${sz + 10}px;height:${sz + 10}px;border-radius:50%;background:rgba(255,255,255,.93);border:3px solid ${ring};display:flex;align-items:center;justify-content:center;font-size:${sz - 4}px;line-height:1;font-family:${FONT};box-shadow:0 3px 0 rgba(0,0,0,.35)`, ch);
    const ex = { x: SHAFT.cx, z: SHAFT.cz };
    if (view === 1) {
      put(ic('⛏️', 46, '#ffcf4d'), STATION.cx - 1, STATION.cz - 2.5); put(ic('👷', 36), STATION.miner.x - .5, STATION.miner.z + 1.5); put(ic('🛠️', 36), STATION.mesa.x + 2.5, STATION.mesa.z + 1.4);
      put(ic('⬇️', 40, '#47e0ff'), 82.5, 67.5, -90); put(ic('🛗', 38, '#47e0ff'), ex.x - 1, ex.z + 2.2);
    } else if (view === 2) { put(ic('🛗', 42, '#47e0ff'), ex.x, ex.z); put(ic('⬆️', 38, '#47e0ff'), 85.5, 61.5, -90); put(ic('⬇️', 38, '#ff9a2e'), 68.5, 78.5, -90); if (st.lake) put(ic('💧', 54, '#3a82d8'), st.lake.cx, st.lake.cz); }
    else { put(ic('🛗', 42, '#47e0ff'), ex.x, ex.z); put(ic('⬆️', 38, '#ff9a2e'), 68.5, 77.5, -90); if (st.vault) put(ic('💎', 50, '#40e6ff'), st.vault.cx + .5, st.vault.cz + .5); if (st.heart) put(ic('🔥', 54, '#ff7018'), st.heart.cx, st.heart.cz); }
    for (const c of save.get().mine?.carts || []) if (c.w === 'mine' && (c.y >= 30 ? 1 : 2) === view) put(ic('🛒', 32, '#c9a24a'), c.x + .5, c.z + .5);
    if (st.marker && st.marker.floor === view) { pinEl = mk('div', `position:absolute;left:0;top:0;font-size:64px;line-height:1;font-family:${FONT};filter:drop-shadow(0 4px 4px rgba(0,0,0,.6));z-index:3`, '📍'); anim(pinEl, [{ filter: 'drop-shadow(0 4px 4px rgba(0,0,0,.6)) brightness(1)' }, { filter: 'drop-shadow(0 4px 4px rgba(0,0,0,.6)) brightness(1.6)' }], { duration: 700, iterations: Infinity, direction: 'alternate' }); put(pinEl, st.marker.x, st.marker.z, -100); }
    if (st.floor === view) { // Ian: aro verde con flecha hacia donde mira (x a la derecha, z hacia abajo)
      const a = Math.atan2(-Math.cos(st.player.yaw), -Math.sin(st.player.yaw));
      meEl = mk('div', `position:absolute;left:0;top:0;width:44px;height:44px;border-radius:50%;background:#fff;border:5px solid #3a8f3a;box-shadow:0 0 0 4px rgba(255,255,255,.6),0 4px 10px rgba(0,0,0,.5);z-index:4;display:flex;align-items:center;justify-content:center;font-size:26px;line-height:1;font-family:${FONT}`, `🧒<div style="position:absolute;left:50%;top:50%;width:0;height:0;transform:rotate(${a}rad)"><svg viewBox="0 0 40 40" width="40" height="40" style="position:absolute;left:12px;top:-20px;overflow:visible"><path d="M4 8 36 20 4 32 12 20Z" fill="#3a8f3a" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg></div>`);
      meEl.dataset.a = a.toFixed(3); put(meEl, st.player.x, st.player.z);
    }
  }
  // ---- gestos: arrastrar (con zoom) y tocar para marcar ----
  let down = null;
  const rel = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function onDown(e) { if (!isOpen) return; e.preventDefault(); const [x, y] = rel(e); down = { id: e.pointerId, x, y, tx: TX, ty: TY, moved: 0 }; }
  function onMove(e) { if (!down || e.pointerId !== down.id) return; const [x, y] = rel(e); down.moved = Math.max(down.moved, Math.hypot(x - down.x, y - down.y)); if (down.moved > 12 && Z > 1) { TX = down.tx + x - down.x; TY = down.ty + y - down.y; applyView(); } }
  function onUp(e) {
    if (!down || e.pointerId !== down.id) return; const d = down; down = null; if (e.type !== 'pointerup' || d.moved >= 12 || !isOpen) return;
    const x = Math.round(wx(d.x)), z = Math.round(wz(d.y)); if (x < 0 || z < 0 || x >= MAP_N || z >= MAP_N) return;
    const cur = getState().marker;
    if (cur && cur.floor === view && Math.hypot(cur.x - x, cur.z - z) < 7) { sfx('tap'); onClear(); drawIcons(); applyView(); return; } // tocar otra vez el 📍 lo quita
    sfx('ok'); onPick({ floor: view, x: x + .5, z: z + .5 }); drawIcons(); applyView();
    later(() => { if (isOpen) close(); }, 650);
  }
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };

  function open() {
    if (isOpen || dead) return; if (!cvs[1]) paintFloors(); if (!shell) build();
    isOpen = true; document.documentElement.classList.add('wv-ov'); shell.style.display = 'block'; layout(); Z = 1.6; const st = getState(); setFloor(st.floor); sfx('pop'); onOpen?.();
  }
  function close() { if (!isOpen) return; isOpen = false; down = null; document.documentElement.classList.remove('wv-ov'); shell.style.display = 'none'; sfx('tap'); onClose?.(); }
  function toggle() { isOpen ? close() : open(); }
  return {
    btn, open, close, toggle, setFloor, refresh() { if (isOpen) { drawIcons(); applyView(); } }, get isOpen() { return isOpen; }, get view() { return view; }, get canvases() { return cvs; },
    get meAngle() { return meEl ? +meEl.dataset.a : null; },
    show(on) { btn.style.display = on ? 'flex' : 'none'; },
    dispose() {
      dead = true; for (const t of timers) clearTimeout(t); timers.clear(); for (const a of anims) { try { a.cancel(); } catch {} } anims.clear();
      removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp);
      if (isOpen) document.documentElement.classList.remove('wv-ov'); for (const n of nodes) n.remove();
    },
  };
}
