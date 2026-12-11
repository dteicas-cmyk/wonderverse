// Mapa de la ciudad y alrededores (Noche A-9c): botón 🗺️ grande y un panel a pantalla casi completa visto desde arriba.
// Se dibuja una sola vez con canvas 2D a partir del generador (alturas y tipos de bloque) y se guarda; encima van iconos grandes:
// Ian (con flecha hacia donde mira), su parcela y los vehículos donde estén ahora. Tocar un vehículo pone una flecha guía hacia él.
// Sin texto: solo dibujos.
import { H, B, CS, CH, ckey } from './world.js';
import { BLOCK_COLOR } from './edit.js';

const STEP = 2; // un píxel por cada 2x2 bloques (más rápido en iPad)
const hex3 = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const COL = new Array(256).fill(null);
for (const [id, c] of Object.entries(BLOCK_COLOR)) COL[id] = hex3(c);
const setC = (id, c) => { COL[id] = hex3(c); };
setC(B.ASFALTO, 0x6b7078); setC(B.LINEA, 0xe9e9e9); setC(B.ACERA, 0xb3b5b8); setC(B.WATER, 0x4aa3e6);
setC(B.GRASS, 0x7ccf55); setC(B.LEAVES, 0x2f7d32); setC(B.LOG, 0x4e3a22); setC(B.SAND, 0xf0dc9a);
setC(B.NIEVE, 0xffffff); setC(B.STONE, 0x8a8f96); setC(B.DIRT, 0x9a6b3c);

export function createMap({ host, world, bounds, plot, getState, onPick, sfx }) {
  const x0 = bounds.x0 - 5, z0 = bounds.z0 - 5, x1 = bounds.x1 + 5, z1 = bounds.z1 + 5;
  const PW = Math.ceil((x1 - x0) / STEP), PH = Math.ceil((z1 - z0) / STEP), asp = PW / PH;
  const stats = { ms: 0, drawn: false };
  let cv = null, shell = null, wrap = null, icons = null, built = false, isOpen = false, bg = null, raf = 0;

  // ---- dibujo del terreno (una vez) ----
  function paint() {
    const t0 = performance.now();
    cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const g = cv.getContext('2d'), img = g.createImageData(PW, PH), px = img.data, hts = new Int16Array(PW * PH);
    const tmp = new Uint8Array(CH), gen = world.gen;
    for (let cz = Math.floor(z0 / CS); cz <= Math.floor((z1 - 1) / CS); cz++) for (let cx = Math.floor(x0 / CS); cx <= Math.floor((x1 - 1) / CS); cx++) {
      let data = world.chunks.get(ckey(cx, cz))?.data;
      if (!data) { tmp.fill(0); gen.fill(tmp, cx, cz); const em = world.edits.get(ckey(cx, cz)); if (em) for (const [i, id] of em) tmp[i] = id; data = tmp; }
      for (let lz = 0; lz < CS; lz += STEP) for (let lx = 0; lx < CS; lx += STEP) {
        const wx = cx * CS + lx, wz = cz * CS + lz, X = Math.floor((wx - x0) / STEP), Z = Math.floor((wz - z0) / STEP);
        if (X < 0 || Z < 0 || X >= PW || Z >= PH) continue;
        let y = H - 1, id = 0; const base = lx | (lz << 4);
        for (; y >= 0; y--) { id = data[base | (y << 8)]; if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2) break; }
        const c = COL[id] || [150, 150, 150], i = Z * PW + X; hts[i] = y;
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
    stats.ms = Math.round(performance.now() - t0); stats.drawn = true; built = true;
  }

  // ---- panel ----
  const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };
  function build() {
    shell = mk('div', 'position:absolute;inset:0;z-index:20;display:none;align-items:center;justify-content:center;background:rgba(20,40,70,.55);touch-action:none');
    bg = mk('div', 'position:relative;padding:16px;border-radius:44px;background:linear-gradient(#fff6d6,#ffe5a0);border:6px solid #fff;box-shadow:0 14px 0 #d9b560,0 24px 44px rgba(0,0,0,.4)');
    wrap = mk('div', 'position:relative;border-radius:30px;overflow:hidden;box-shadow:inset 0 0 0 4px rgba(0,0,0,.18);background:#4aa3e6');
    cv.style.cssText = 'display:block;width:100%;height:100%;image-rendering:auto';
    icons = mk('div', 'position:absolute;inset:0');
    wrap.append(cv, icons); bg.append(wrap);
    const close = mk('button', 'position:absolute;right:-14px;top:-14px;width:100px;height:100px;border-radius:50%;border:6px solid #fff;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 8px 0 #c9453a,0 12px 20px rgba(0,0,0,.3);font-size:54px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;z-index:3', '<span style="pointer-events:none">❌</span>');
    close.setAttribute('aria-label', 'Cerrar mapa'); close.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); api.close(); });
    bg.append(close); shell.append(bg);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    shell.addEventListener('contextmenu', e => e.preventDefault());
    host.append(shell);
  }
  function layout() {
    const W = host.clientWidth, Hh = host.clientHeight, padX = 56, padY = 56, mw = W - padX * 2 - 32, mh = Hh - padY * 2 - 32;
    let w = mw, h = w / asp; if (h > mh) { h = mh; w = h * asp; }
    wrap.style.width = Math.floor(w) + 'px'; wrap.style.height = Math.floor(h) + 'px';
  }
  const pos = (x, z) => [((x - x0) / (x1 - x0)) * 100, ((z - z0) / (z1 - z0)) * 100];
  const ICON = 'position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;border-radius:50%;padding:0;touch-action:manipulation';
  function drawIcons() {
    icons.textContent = '';
    const st = getState(), put = (n, x, z) => { const [l, t] = pos(x, z); n.style.left = l + '%'; n.style.top = t + '%'; icons.append(n); return n; };
    put(mk('div', ICON + ';width:92px;height:92px;background:rgba(255,255,255,.92);border:5px solid #ffcf4d;box-shadow:0 5px 0 rgba(0,0,0,.25);font-size:56px;line-height:1;pointer-events:none', '<span data-i="home">🏠</span>'), plot.x, plot.z).style.transform = 'translate(-50%,-165%)'; // sube un poco para no quedar bajo Ian cuando está en su parcela
    for (const v of st.vehicles) {
      const b = mk('button', ICON + ';width:92px;height:92px;border:5px solid #fff;cursor:pointer;font-size:58px;line-height:1;background:linear-gradient(#fff,#d9ecff);box-shadow:0 6px 0 #5a86c2,0 10px 16px rgba(0,0,0,.35)', `<span style="pointer-events:none">${v.icon}</span>`);
      b.dataset.vehicle = v.id; b.setAttribute('aria-label', v.id);
      b.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); sfx?.('ok'); api.close(); onPick(v.id); });
      put(b, v.x, v.z);
    }
    for (const m of st.marks || []) { // vecinos con ❗, metas de la misión y cosas de los eventos (solo se ven); m.s = tamaño (por defecto 84)
      const z = m.s || 84, b = m.badge ? `<span style="position:absolute;right:${-z * .21}px;top:${-z * .33}px;font-size:${Math.round(z * .55)}px;line-height:1">${m.badge}</span>` : '';
      const n = mk('div', ICON + `;width:${z}px;height:${z}px;background:#fff;border:${z < 60 ? 3 : 5}px solid ${m.ring || '#ff3b30'};box-shadow:0 ${z < 60 ? 3 : 5}px 0 rgba(0,0,0,.25);font-size:${Math.round(z * .62)}px;line-height:1;pointer-events:none`, `<span>${m.icon}</span>${b}`);
      put(n, m.x, m.z);
    }
    if (st.stars) { // contador de estrellas escondidas (las que faltan son secretas: no se dibujan)
      const c = mk('div', 'position:absolute;left:16px;top:16px;display:flex;align-items:center;gap:8px;padding:6px 22px 6px 14px;border-radius:50px;background:#fffdf6;border:5px solid #fff;box-shadow:0 0 0 3px #e3c996,0 6px 12px rgba(0,0,0,.3);font-size:46px;font-weight:800;line-height:1;color:#7a5a00;pointer-events:none;z-index:2', `<span>⭐</span><span data-i="stars">${st.stars.n}/${st.stars.total}</span>`);
      icons.append(c);
    }
    // Ian: muñeco con aro y flecha hacia donde mira (siempre encima de todo).
    const a = Math.atan2(-Math.cos(st.player.yaw), -Math.sin(st.player.yaw)); // dirección en el mapa (x derecha, z abajo)
    const me = mk('div', ICON + ';width:92px;height:92px;background:#fff;border:6px solid #3a8f3a;box-shadow:0 0 0 6px rgba(255,255,255,.7),0 6px 14px rgba(0,0,0,.4);font-size:58px;line-height:1;pointer-events:none;z-index:2', '<span data-i="me">🧒</span>');
    const arrow = mk('div', `position:absolute;left:50%;top:50%;width:0;height:0;transform:rotate(${a}rad);pointer-events:none`, '<svg viewBox="0 0 40 40" width="46" height="46" style="position:absolute;left:36px;top:-23px;overflow:visible"><path d="M4 8 36 20 4 32 12 20Z" fill="#3a8f3a" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>');
    me.append(arrow); put(me, st.player.x, st.player.z);
  }
  const api = {
    stats,
    get isOpen() { return isOpen; },
    get canvas() { return cv; },
    open() {
      if (isOpen) return; if (!built) paint(); if (!shell) build();
      layout(); drawIcons(); shell.style.display = 'flex'; isOpen = true; sfx?.('tap');
    },
    close() { if (!isOpen) return; isOpen = false; shell.style.display = 'none'; },
    toggle() { isOpen ? api.close() : api.open(); },
    dispose() { isOpen = false; cancelAnimationFrame(raf); shell?.remove(); },
  };
  return api;
}
