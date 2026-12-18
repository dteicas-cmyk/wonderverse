// Mochila de la mina (Mundo subterráneo, tanda 1): botón 🎒 arriba a la derecha con los minerales que lleva (fichitas con número),
// vuelo del mineral picado hasta la mochila, fiesta la primera vez que se encuentra cada clase y la "colección" (8 casillas, 4 aún bloqueadas).
// Solo dibujos y números. Los datos viven en save.mine (bag, seen); aquí no se resta nada: solo el minero (mine.js) gasta lo que entrega.
import { B } from './world.js';
import { icon } from './hotbar.js';

// Las 8 casillas de la colección: las 6 primeras existen hoy (amatista y rubí desde la tanda 3); las otras 2 son del piso 3 (siempre silueta con 🔒).
export const KINDS = [
  { key: 'carbon', id: B.CARBON }, { key: 'hierro', id: B.HIERRO }, { key: 'cobre', id: B.COBRE }, { key: 'esmeralda', id: B.ESMERALDA },
  { key: 'amatista', id: B.AMATISTA }, { key: 'rubi', id: B.RUBI }, { key: 'diamante', emoji: '💎' }, { key: 'luna', emoji: '🌙' },
];
export const KEY_OF = Object.fromEntries(KINDS.filter(k => k.id != null).map(k => [k.id, k.key])); // id de bloque → clave de mineral
export const ID_OF = Object.fromEntries(KINDS.filter(k => k.id != null).map(k => [k.key, k.id]));
export const seenCount = save => KINDS.filter(k => save.get().mine?.seen?.[k.key]).length;

const FONT = '-apple-system,"Segoe UI",system-ui,Roboto,sans-serif';
const mk = (css, txt) => { const n = document.createElement('div'); n.style.cssText = css; if (txt != null) n.textContent = txt; return n; };

export function createBag({ host, atlas, save, sfx, zoom = .72 }) {
  const timers = new Set(), nodes = new Set(), anims = new Set(); let dead = false, shell = null, isOpen = false;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const anim = (n, kf, o) => { try { const a = n.animate(kf, { fill: 'forwards', ...o }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; } catch { return null; } };
  const M = () => save.get().mine, have = k => M().bag[k] | 0;
  const shown = {}; for (const k of KINDS) shown[k.key] = have(k.key); // lo que se ve en las fichitas (sube cuando llega el mineral volando)

  // ---- botón 🎒 y fichitas ----
  const wrap = mk(`position:absolute;right:16px;top:200px;z-index:7;zoom:${zoom};display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none`);
  const btn = document.createElement('button'); btn.setAttribute('aria-label', 'Mochila'); btn.innerHTML = '<span style="font-size:54px;line-height:1;pointer-events:none">🎒</span>';
  btn.style.cssText = 'pointer-events:auto;width:88px;height:88px;border-radius:50%;border:5px solid #ffe29a;padding:0;cursor:pointer;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#b7814a,#6a4220);box-shadow:0 7px 0 #3d2410,0 12px 18px rgba(0,0,0,.35)';
  const chips = mk('display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:260px;pointer-events:none');
  wrap.append(btn, chips); host.append(wrap);
  const chipEls = new Map();
  function paintChips() {
    chips.textContent = ''; chipEls.clear(); let n = 0;
    for (const k of KINDS) {
      if (k.id == null || !(shown[k.key] > 0) || n >= 4) continue; n++;
      const c = mk(`display:flex;align-items:center;gap:2px;padding:2px 12px 2px 4px;border-radius:34px;background:#14161c;border:3px solid #ffd978;box-shadow:0 4px 8px rgba(0,0,0,.4);font:800 30px/1 ${FONT};color:#fff`);
      const ic = icon(atlas.image, k.id); ic.style.cssText = 'width:44px;height:44px;image-rendering:pixelated;flex:none'; c.append(ic, mk('', String(shown[k.key]))); chips.append(c); chipEls.set(k.key, c);
    }
  }
  const bump = key => { paintChips(); const c = chipEls.get(key); if (c) anim(c, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }); };
  paintChips();

  // ---- el mineral picado vuela hasta la mochila ----
  const hostRect = () => host.getBoundingClientRect();
  function fly(key, sx, sy, then) { // sx, sy: pantalla (px dentro del host); si no hay (fuera de vista) aparece en el centro
    const k = KINDS.find(q => q.key === key); if (!k || k.id == null) { then?.(); return; }
    const ic = icon(atlas.image, k.id), hr = hostRect(), br = btn.getBoundingClientRect(), ex = br.left - hr.left + br.width / 2, ey = br.top - hr.top + br.height / 2;
    sx = Number.isFinite(sx) ? sx : host.clientWidth / 2; sy = Number.isFinite(sy) ? sy : host.clientHeight / 2;
    ic.style.cssText = `position:absolute;left:0;top:0;width:76px;height:76px;image-rendering:pixelated;pointer-events:none;z-index:11;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))`; host.append(ic); nodes.add(ic);
    const done = () => { ic.remove(); nodes.delete(ic); then?.(); };
    const a = anim(ic, [{ transform: `translate(${sx - 38}px,${sy - 38}px) scale(.4)`, opacity: 1 }, { transform: `translate(${sx - 38}px,${sy - 78}px) scale(1.2)`, opacity: 1, offset: .22 },
      { transform: `translate(${ex - 38}px,${ey - 38}px) scale(.45)`, opacity: .95 }], { duration: 760, easing: 'cubic-bezier(.4,0,.6,1)' });
    if (a) a.finished.then(done, done); else done();
  }
  function gain(key, sx, sy) { sfx('pop'); fly(key, sx, sy, () => { if (dead) return; shown[key] = have(key); sfx('ok'); bump(key); if (isOpen) paintPanel(); }); }
  function sync() { for (const k of KINDS) shown[k.key] = have(k.key); paintChips(); if (isOpen) paintPanel(); }

  // ---- primera vez que se encuentra una clase: tarjeta grande con brillitos ----
  function sparks(cx, cy, size = 40, n = 14) {
    const w = host.clientWidth, h = host.clientHeight;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * .4, d = Math.min(w, h) * .4 * (.6 + Math.random() * .5), s = mk(`position:absolute;left:${cx ?? w / 2}px;top:${cy ?? h / 2}px;font-size:${size}px;line-height:1;pointer-events:none;z-index:12`, ['✨', '⭐', '💖', '✨'][i % 4]); host.append(s); nodes.add(s);
      const f = () => { s.remove(); nodes.delete(s); };
      const an = anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'ease-out' });
      if (an) an.finished.then(f, f); else f();
    }
  }
  // card(nodeOrEmoji): un dibujo grande que sale en el centro, brinca y se va hacia arriba. ms = lo que dura.
  function card(content, { ms = 2400, size = 200 } = {}) {
    const nd = mk(`position:absolute;left:${host.clientWidth / 2}px;top:${host.clientHeight / 2}px;pointer-events:none;z-index:12;display:flex;align-items:center;gap:8px;font-size:${size}px;line-height:1;filter:drop-shadow(0 10px 18px rgba(0,0,0,.45)) drop-shadow(0 0 22px rgba(255,255,255,.8))`);
    for (const c of [].concat(content)) { if (typeof c === 'string') nd.append(mk('', c)); else nd.append(c); }
    host.append(nd); nodes.add(nd); const f = () => { nd.remove(); nodes.delete(nd); };
    const a = anim(nd, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(6deg)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-10%) scale(.3)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
    if (a) a.finished.then(f, f); else f();
    return nd;
  }
  function first(key) { // fiesta del primer hallazgo de esta clase
    const k = KINDS.find(q => q.key === key); if (!k || k.id == null) return;
    sfx('party'); const big = icon(atlas.image, k.id); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated';
    card(big); sparks();
  }

  // ---- panel "colección": 8 casillas ----
  function paintPanel() {
    if (!shell) return; const grid = shell.querySelector('.mb-grid'); grid.textContent = '';
    for (const k of KINDS) {
      const on = k.id != null && !!M().seen[k.key], fut = k.id == null;
      const c = mk(`position:relative;width:170px;height:170px;border-radius:30px;display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:${on ? 'linear-gradient(135deg,#2a2f3c,#10131b)' : '#0d0f15'};border:5px solid ${on ? '#ffd978' : '#262a36'};box-shadow:${on ? '0 0 22px rgba(255,200,60,.55),inset 0 0 18px rgba(0,0,0,.45)' : 'inset 0 0 16px rgba(0,0,0,.6)'}`);
      let g;
      if (fut) { g = mk('font-size:92px;line-height:1;filter:brightness(0) opacity(.5)', k.emoji); }
      else { g = icon(atlas.image, k.id); g.style.cssText = `width:104px;height:104px;image-rendering:pixelated;${on ? 'filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))' : 'filter:brightness(0) opacity(.45)'}`; }
      c.append(g);
      if (on) c.append(mk(`position:absolute;right:-10px;bottom:-12px;min-width:56px;height:56px;padding:0 10px;box-sizing:border-box;border-radius:30px;background:#ffd978;color:#2a1d00;border:4px solid #fff;font:900 34px/48px ${FONT};text-align:center;box-shadow:0 4px 8px rgba(0,0,0,.45)`, String(have(k.key))));
      else c.append(mk('position:absolute;font-size:44px;line-height:1;opacity:.9', fut ? '🔒' : '❔'));
      grid.append(c);
    }
  }
  function open() {
    if (isOpen || dead) return; isOpen = true; sfx('pop'); document.documentElement.classList.add('wv-ov');
    shell = mk('position:absolute;inset:0;z-index:12;background:radial-gradient(ellipse at 50% 15%,#262b3a,#090a0f 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;touch-action:none');
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'pointerdown') { e.preventDefault(); close(); } }, { passive: false });
    shell.append(mk('font-size:76px;line-height:1', '🎒'));
    const grid = mk('display:grid;grid-template-columns:repeat(4,170px);gap:30px 26px;padding:10px'); grid.className = 'mb-grid';
    const portrait = host.clientWidth < host.clientHeight; if (portrait) grid.style.gridTemplateColumns = 'repeat(2,170px)';
    shell.append(grid);
    const x = document.createElement('button'); x.setAttribute('aria-label', 'Cerrar'); x.textContent = '❌';
    x.style.cssText = 'position:absolute;right:22px;top:18px;width:96px;height:96px;border-radius:50%;border:6px solid #e0a41a;padding:0;cursor:pointer;font-size:52px;line-height:1;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3);touch-action:none;display:flex;align-items:center;justify-content:center';
    shell.append(x); host.append(shell); paintPanel(); anim(shell, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
  }
  function close() { if (!isOpen) return; isOpen = false; document.documentElement.classList.remove('wv-ov'); sfx('tap'); shell?.remove(); shell = null; }
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); btn.style.transform = 'translateY(6px)'; isOpen ? close() : open(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => { btn.style.transform = ''; });
  for (const ev of ['touchstart', 'mousedown']) btn.addEventListener(ev, e => e.stopPropagation(), { passive: true });

  return {
    btn, wrap, gain, sync, first, card, sparks, open, close, get isOpen() { return isOpen; }, shown,
    show(on) { wrap.style.display = on ? 'flex' : 'none'; },
    dispose() { dead = true; for (const t of timers) clearTimeout(t); timers.clear(); for (const a of anims) { try { a.cancel(); } catch {} } anims.clear(); for (const n of nodes) n.remove(); nodes.clear(); if (isOpen) { document.documentElement.classList.remove('wv-ov'); shell?.remove(); } wrap.remove(); },
  };
}
