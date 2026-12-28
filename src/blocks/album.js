// Ciudad viva V-6 (parte 2): el álbum 📖 (libro de colección oscuro, marcos dorados). Botón junto al del mapa; abre una pantalla con todo lo coleccionado, solo dibujos y números:
// ⭐ estrellas · 💎 gemas · ⚡ cartas secretas · 🦖 bebés de los huevos de dinosaurio · 💰 tesoros. Lo que falta sale como silueta oscura con 🔒/❔. Al completarlo todo: fanfarria y Menta lo celebra (una vez).
import { icon as blockIcon } from './hotbar.js';
import { STICKER_SITES, EGG_SITES, SECRET_TOTAL } from './secrets.js';
import { FISH, fishNode } from './oficiosgames2.js';
import { KINDS as MINERALS, seenCount } from './minebag.js';

const BTN = 'position:absolute;left:218px;top:16px;width:88px;height:88px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#3a2d7a,#141235);border-color:#e0a41a;box-shadow:0 7px 0 #7a5a12,0 0 16px rgba(255,200,60,.45),0 12px 18px rgba(0,0,0,.35)';
const PKEY = { stars: 'star', ducks: 'duck', stickers: 'sticker', eggs: 'egg', treasures: 'treasure', places: 'place', fish: 'fish' };
const SECTIONS = [['⭐', 'stars', '#ffd23f'], ['💎', 'ducks', '#38e8ff'], ['⚡', 'stickers', '#b45cff'], ['🦖', 'eggs', '#ff7a1a'], ['💰', 'treasures', '#ffc61a'], ['🗺️', 'places', '#38e8ff'], ['🎣', 'fish', '#38b8ff'], ['⛏️', 'mine', '#ff9a2e']];

export function createAlbum({ host, save, secrets, stars, explore, sfx, guide, life, atlas, prizeOf, ranks }) {
  const btn = document.createElement('button');
  btn.setAttribute('aria-label', 'Álbum'); btn.innerHTML = '<span style="font-size:54px;line-height:1;pointer-events:none">📖</span>'; btn.style.cssText = BTN; host.append(btn);
  const press = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.style.transform = 'translateY(6px)'; fn(); }); const up = () => { b.style.transform = ''; }; for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up); };
  let shell = null, isOpen = false, dead = false;
  const fishHas = i => (Math.floor(Number(save.get().life?.fish?.[FISH[i].id])) || 0) > 0, fishN = () => FISH.filter((_, i) => fishHas(i)).length; // peces del pescador (V-11)
  const counts = () => ({ stars: stars?.count || 0, ...secrets.counts, places: explore?.count || 0, fish: fishN(), mine: seenCount(save) });
  const totals = () => ({ stars: stars?.total || 20, ...SECRET_TOTAL, places: explore?.total || 5, fish: FISH.length, mine: MINERALS.length });
  // (la fila ⛏️ crece con los pisos de la mina: no cuenta para el álbum lleno)
  const complete = () => { const c = counts(), t = totals(); return SECTIONS.every(([, k]) => k === 'mine' || c[k] >= t[k]); };
  const el = (css, txt) => { const n = document.createElement('div'); n.style.cssText = css; if (txt != null) n.textContent = txt; return n; };

  const base2 = st => st.replace(/background:[^;]+;/, 'background:#0a0c1c;').replace(/border:4px solid #[0-9a-f]+/i, 'border:4px solid #2b2f55').replace(/box-shadow:[^;]+;/, '');
  function slot(kind, i, on) { // una casilla: en color si está cogida; si no, silueta gris
    const SZ = 84, base = `width:${SZ}px;height:${SZ}px;display:flex;align-items:center;justify-content:center;font-size:56px;line-height:1;flex:none;box-sizing:border-box;`;
    let icon = '', st = '';
    const GC = ['#38e8ff', '#b45cff', '#3dff7a', '#ff3b4f', '#ffc933'], card = 'background:linear-gradient(135deg,#0b1230,#1d2160);';
    if (kind === 'stars') { icon = '⭐'; st = card + 'border-radius:50%;border:4px solid #e0a41a;box-shadow:0 0 14px #ffd23f;'; }
    else if (kind === 'ducks') { icon = '💎'; const c = GC[i % 5]; st = `${card}border-radius:50%;border:4px solid ${c};box-shadow:0 0 16px ${c};`; }
    else if (kind === 'stickers') { icon = STICKER_SITES[i][3]; st = card + 'border-radius:12px;border:4px solid #e0a41a;box-shadow:0 0 14px rgba(255,200,60,.7),inset 0 0 14px rgba(180,92,255,.5);'; }
    else if (kind === 'eggs') { icon = EGG_SITES[i][3]; st = 'background:linear-gradient(135deg,#2c3a2c,#4a2a10);border-radius:50% 50% 46% 46%;border:4px solid #ff7a1a;box-shadow:0 0 16px rgba(255,122,26,.8);'; }
    else if (kind === 'fish') { const F = FISH[i], g = on ? fishNode(F, 64) : fishNode(F, 64); st = card + `border-radius:50% 50% 50% 50%/60% 60% 40% 40%;border:4px solid ${F.col};box-shadow:0 0 16px ${F.col},inset 0 0 14px rgba(56,232,255,.35);`; if (!on) st = base2(st); const n = el(base + st), w = el(on ? '' : 'filter:brightness(0) opacity(.45)'); w.append(g); const pid = on && atlas ? prizeOf?.('fish:' + i) : null; n.style.position = 'relative'; n.append(w); if (pid != null) { try { const b = blockIcon(atlas.image, pid); b.style.cssText = 'position:absolute;right:-12px;bottom:-14px;width:44px;height:44px;image-rendering:pixelated;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4));pointer-events:none'; n.append(b); } catch {} } if (!on) n.append(el('position:absolute;font-size:30px;opacity:.85', '❔')); return n; }
    else if (kind === 'mine') { const m = MINERALS[i]; icon = m.emoji || ''; st = card + 'border-radius:16px;border:4px solid #ff9a2e;box-shadow:0 0 14px rgba(255,154,46,.7),inset 0 0 12px rgba(255,200,60,.3);'; }
    else if (kind === 'places') { icon = explore?.sites?.[i]?.icon || '🗺️'; st = card + 'border-radius:18px;border:4px solid #38e8ff;box-shadow:0 0 16px rgba(56,232,255,.75),inset 0 0 14px rgba(224,164,26,.45);'; }
    else { icon = '💰'; st = card + 'border-radius:14px;border:4px solid #ffc61a;box-shadow:0 0 14px rgba(255,198,26,.7);'; }
    if (!on) st = base2(st);
    const n = el(base + st), g = el(on ? '' : 'filter:brightness(0) opacity(.45)', icon);
    if (kind === 'mine' && MINERALS[i].id != null && atlas) { try { const b = blockIcon(atlas.image, MINERALS[i].id); b.style.cssText = 'width:60px;height:60px;image-rendering:pixelated;pointer-events:none;' + (on ? '' : 'filter:brightness(0) opacity(.45);'); g.append(b); } catch {} }
    const pid = on && atlas ? prizeOf?.(PKEY[kind] + ':' + i) : null; // bloquecito que regaló (solo si está cogida)
    if (pid != null) { try { const b = blockIcon(atlas.image, pid); b.style.cssText = 'position:absolute;right:-12px;bottom:-14px;width:44px;height:44px;image-rendering:pixelated;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4));pointer-events:none;transform:rotate(0)'; n.style.position = 'relative'; n.append(g, b); return n; } catch {} }
    if (!on) { const q = el('position:absolute;font-size:30px;opacity:.85', kind === 'stickers' || kind === 'eggs' || kind === 'places' || (kind === 'mine' && i > 5) ? '🔒' : '❔'); n.style.position = 'relative'; n.append(g, q); } else n.append(g);
    return n;
  }
  function paint() {
    if (!shell) return; const body = shell.querySelector('.alb-body'); body.textContent = '';
    const cards = el('display:grid;gap:14px');
    const c = counts(), t = totals();
    try { ranks?.renderInto(body); } catch {} // rango 🛡️ y medallas 🏅 (V-7)
    for (const [icon, kind, color] of SECTIONS) {
      const row = el('display:flex;align-items:center;gap:14px;padding:10px 14px;min-width:0;border-radius:26px;background:linear-gradient(135deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:4px solid #c9921a;outline:2px solid ' + color + ';outline-offset:-10px;box-shadow:0 0 18px rgba(0,0,0,.5),inset 0 0 22px rgba(0,0,0,.4)');
      const head = el('display:flex;flex-direction:column;align-items:center;flex:none;width:110px'); head.append(el('font-size:62px;line-height:1;filter:drop-shadow(0 0 10px ' + color + ')', icon), el('font:800 28px/1.2 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 8px rgba(255,200,60,.6)', c[kind] + '/' + t[kind]));
      const grid = el('display:flex;flex-wrap:wrap;gap:10px;flex:1;min-width:0');
      const has = kind === 'mine' ? i => !!save.get().mine?.seen?.[MINERALS[i].key] : kind === 'stars' ? i => stars?.has(i) : kind === 'places' ? i => explore?.has(i) : kind === 'fish' ? fishHas : i => secrets.has(kind, i);
      for (let i = 0; i < t[kind]; i++) grid.append(slot(kind, i, !!has(i)));
      row.append(head, grid); cards.append(row);
    }
    body.append(cards); fit();
  }
  // Todo el álbum cabe en la pantalla sin deslizar: prueba 1 y 2 columnas y encoge el contenido lo justo (se queda con lo que deje los dibujos más grandes).
  function fit() {
    const body = shell?.querySelector('.alb-body'), cards = body?.lastElementChild; if (!cards) return;
    const fits = z => { body.style.zoom = z; return shell.scrollHeight <= shell.clientHeight && shell.scrollWidth <= shell.clientWidth; };
    let best = [1, 0];
    for (const cols of [1, 2]) {
      cards.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
      let z = 1; while (z > .4 && !fits(z)) z = Math.round((z - .02) * 100) / 100;
      if (z > best[1]) best = [cols, z];
    }
    cards.style.gridTemplateColumns = `repeat(${best[0]},minmax(0,1fr))`; body.style.zoom = best[1];
  }
  const ro = new ResizeObserver(() => { if (isOpen) fit(); }); ro.observe(host); // al girar el iPad

  function open() {
    document.documentElement.classList.add('wv-ov'); // esconde los bocadillos del mundo mientras está abierto
    if (isOpen || dead) return; isOpen = true; sfx?.('pop');
    shell = el('position:absolute;inset:0;z-index:12;background:radial-gradient(ellipse at 30% 0%,#2a2170,#0d0b2a 60%,#05040f);overflow:auto;-webkit-overflow-scrolling:touch;padding:calc(12px + env(safe-area-inset-top)) 22px calc(12px + env(safe-area-inset-bottom));box-sizing:border-box;touch-action:pan-y');
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    const bar = el('display:flex;align-items:center;justify-content:space-between;margin:0 0 10px;padding-right:100px;height:92px;font-size:64px;line-height:1'); bar.textContent = '📖';
    const close = document.createElement('button'); close.setAttribute('aria-label', 'Cerrar álbum'); close.textContent = '✖️';
    close.style.cssText = 'position:absolute;right:22px;top:calc(8px + env(safe-area-inset-top));z-index:13;width:84px;height:84px;border-radius:50%;border:6px solid #e0a41a;padding:0;cursor:pointer;font-size:52px;line-height:1;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3);touch-action:none;display:flex;align-items:center;justify-content:center';
    const frame = el('position:absolute;inset:0;z-index:12;pointer-events:none'); close.style.pointerEvents = 'auto'; frame.append(close);
    const body = el('', null); body.className = 'alb-body'; shell.append(bar, body);
    host.append(shell, frame); shell._frame = frame; paint(); anim(shell);
    close.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); close_(); });
    guide?.first('album', 'primer-album', ['📖', '❔']);
  }
  const anim = n => { try { n.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); } catch {} };
  function close_() { if (!isOpen) return; isOpen = false; document.documentElement.classList.remove('wv-ov'); sfx?.('tap'); shell?._frame?.remove(); shell?.remove(); shell = null; }
  press(btn, () => (isOpen ? close_() : open()));
  function check() { // llamado tras coger algo: refresca si está abierto y celebra el álbum lleno una sola vez
    try {
      if (isOpen) paint();
      if (complete() && !save.get().life?.seen?.albumFull) { guide?.mark('albumFull'); life?.celebrate(0, 1); sfx?.('fanfare'); guide?.tell('album-lleno', ['📖', '🏆', '🎉']); }
    } catch {}
  }
  return {
    btn, open, close: close_, check, get isOpen() { return isOpen; }, paint, complete, counts,
    dispose() { dead = true; ro.disconnect(); close_(); btn.remove(); },
  };
}
