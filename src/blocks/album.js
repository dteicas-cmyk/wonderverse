// Ciudad viva V-6 (parte 2): el álbum 📒. Botón junto al del mapa; abre una pantalla con todo lo coleccionado, solo dibujos y números:
// ⭐ estrellas · 🦆 patitos · 🏷️ pegatinas · 🥚 animalitos de los huevos · 💰 tesoros. Lo que falta sale como silueta gris. Al completarlo todo: fanfarria y Menta lo celebra (una vez).
import { STICKER_SITES, EGG_SITES, SECRET_TOTAL } from './secrets.js';

const BTN = 'position:absolute;left:218px;top:16px;width:88px;height:88px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#ffe3f0,#ffa8cf);box-shadow:0 7px 0 #d9729f,0 12px 18px rgba(0,0,0,.25)';
const SECTIONS = [['⭐', 'stars', '#ffd23f'], ['🦆', 'ducks', '#8fd0ff'], ['🏷️', 'stickers', '#ffb347'], ['🥚', 'eggs', '#ff9ec8'], ['💰', 'treasures', '#ffc61a']];

export function createAlbum({ host, save, secrets, stars, sfx, guide, life }) {
  const btn = document.createElement('button');
  btn.setAttribute('aria-label', 'Álbum'); btn.innerHTML = '<span style="font-size:54px;line-height:1;pointer-events:none">📒</span>'; btn.style.cssText = BTN; host.append(btn);
  const press = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.style.transform = 'translateY(6px)'; fn(); }); const up = () => { b.style.transform = ''; }; for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up); };
  let shell = null, isOpen = false, dead = false;
  const counts = () => ({ stars: stars?.count || 0, ...secrets.counts });
  const totals = () => ({ stars: stars?.total || 20, ...SECRET_TOTAL });
  const complete = () => { const c = counts(), t = totals(); return SECTIONS.every(([, k]) => c[k] >= t[k]); };
  const el = (css, txt) => { const n = document.createElement('div'); n.style.cssText = css; if (txt != null) n.textContent = txt; return n; };

  function slot(kind, i, on) { // una casilla: en color si está cogida; si no, silueta gris
    const SZ = 84, base = `width:${SZ}px;height:${SZ}px;display:flex;align-items:center;justify-content:center;font-size:56px;line-height:1;flex:none;box-sizing:border-box;`;
    let icon = '', st = '';
    if (kind === 'stars') { icon = '⭐'; st = 'border-radius:50%;background:#fff3b0;border:4px solid #ffd23f;'; }
    else if (kind === 'ducks') { icon = '🦆'; st = 'border-radius:50%;background:#d9f1ff;border:4px solid #8fd0ff;'; }
    else if (kind === 'stickers') { icon = STICKER_SITES[i][3]; st = `border-radius:18px;background:#fff;border:4px solid #ffb347;box-shadow:0 4px 8px rgba(0,0,0,.2);transform:rotate(${(i % 3 - 1) * 6}deg);`; }
    else if (kind === 'eggs') { icon = EGG_SITES[i][3]; st = `border-radius:18px;background:#fff0f7;border:4px solid #ff9ec8;box-shadow:0 4px 8px rgba(0,0,0,.2);transform:rotate(${(i % 3 - 1) * -6}deg);`; }
    else { icon = '💰'; st = 'border-radius:18px;background:#fff1c2;border:4px solid #ffc61a;'; }
    if (!on) st = st.replace(/background:#[0-9a-f]+/i, 'background:#e4e4e4').replace(/border:4px solid #[0-9a-f]+/i, 'border:4px solid #cfcfcf').replace(/box-shadow:[^;]+;/, '');
    const n = el(base + st), g = el(on ? '' : 'filter:brightness(0) opacity(.2)', icon);
    if (!on) { const q = el('position:absolute;font-size:34px;opacity:.7', '❔'); n.style.position = 'relative'; n.append(g, q); } else n.append(g);
    return n;
  }
  function paint() {
    if (!shell) return; const body = shell.querySelector('.alb-body'); body.textContent = '';
    const c = counts(), t = totals();
    for (const [icon, kind, color] of SECTIONS) {
      const row = el('display:flex;align-items:center;gap:14px;margin:0 0 14px;padding:10px 14px;border-radius:30px;background:#fff;border:4px solid ' + color + ';box-shadow:0 6px 12px rgba(0,0,0,.12)');
      const head = el('display:flex;flex-direction:column;align-items:center;flex:none;width:110px'); head.append(el('font-size:62px;line-height:1', icon), el('font:800 28px/1.2 system-ui,sans-serif;color:#7a5a12', c[kind] + '/' + t[kind]));
      const grid = el('display:flex;flex-wrap:wrap;gap:10px;flex:1;min-width:0');
      const has = kind === 'stars' ? i => stars?.has(i) : i => secrets.has(kind, i);
      for (let i = 0; i < t[kind]; i++) grid.append(slot(kind, i, !!has(i)));
      row.append(head, grid); body.append(row);
    }
  }
  function open() {
    if (isOpen || dead) return; isOpen = true; sfx?.('pop');
    shell = el('position:absolute;inset:0;z-index:12;background:rgba(255,240,214,.97);overflow:auto;-webkit-overflow-scrolling:touch;padding:18px 22px 28px;box-sizing:border-box;touch-action:pan-y');
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    const bar = el('display:flex;align-items:center;justify-content:space-between;margin:0 0 12px;padding-right:100px;font-size:64px;line-height:1'); bar.textContent = '📒';
    const close = document.createElement('button'); close.setAttribute('aria-label', 'Cerrar álbum'); close.textContent = '✖️';
    close.style.cssText = 'position:absolute;right:22px;top:18px;z-index:13;width:96px;height:96px;border-radius:50%;border:6px solid #fff;padding:0;cursor:pointer;font-size:52px;line-height:1;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3);touch-action:none;display:flex;align-items:center;justify-content:center';
    const frame = el('position:absolute;inset:0;z-index:12;pointer-events:none'); close.style.pointerEvents = 'auto'; frame.append(close);
    const body = el('', null); body.className = 'alb-body'; shell.append(bar, body);
    host.append(shell, frame); shell._frame = frame; paint(); anim(shell);
    close.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); close_(); });
    guide?.first('album', 'primer-album', ['📒', '❔']);
  }
  const anim = n => { try { n.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); } catch {} };
  function close_() { if (!isOpen) return; isOpen = false; sfx?.('tap'); shell?._frame?.remove(); shell?.remove(); shell = null; }
  press(btn, () => (isOpen ? close_() : open()));
  function check() { // llamado tras coger algo: refresca si está abierto y celebra el álbum lleno una sola vez
    try {
      if (isOpen) paint();
      if (complete() && !save.get().life?.seen?.albumFull) { guide?.mark('albumFull'); life?.celebrate(0, 1); sfx?.('fanfare'); guide?.tell('album-lleno', ['📒', '🏆', '🎉']); }
    } catch {}
  }
  return {
    btn, open, close: close_, check, get isOpen() { return isOpen; }, paint, complete, counts,
    dispose() { dead = true; close_(); btn.remove(); },
  };
}
