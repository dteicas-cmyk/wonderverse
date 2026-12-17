// Tienda 🛒 (V-7): pantalla oscura con pestañas de iconos (🪖 sombreros · 🦸 capas · 👕 trajes · 🐾 compañeros). Solo dibujos y números.
// Tocar un objeto: si es tuyo se pone / se quita (✅); si alcanzan las 🪙 se compra y se pone; si no alcanzan se menea suave y sale cuántas faltan (sin castigo).
// Guardado: save.life.owned = [ids]; lo puesto en save.avatar { hatX, cape, suit, pet }. Las monedas se gastan con life.spend().
import { CATS, FIELD, ITEMS, ITEM, SUITS } from './shopdata.js';

const BTN = 'position:absolute;left:218px;top:112px;width:88px;height:88px;border-radius:50%;border:5px solid #e0a41a;padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#3a2d7a,#141235);box-shadow:0 7px 0 #7a5a12,0 0 16px rgba(255,200,60,.45),0 12px 18px rgba(0,0,0,.35)';
const hex = c => '#' + c.toString(16).padStart(6, '0');
const CAPEC = { 'c-red': ['#d8302a', '#8a1c18'], 'c-black': ['#1a1a24', '#b52420'], 'c-blue': ['#1f6bff', '#0c2a80'], 'c-gold': ['#ffc933', '#b8860b'] };

// Muñequito de frente con lo que lleve puesto (dibujo SVG). o = { hat, cape, suit, shirt }
export function figureSVG(o = {}, w = 120) {
  const su = SUITS[o.suit], shirt = hex(su ? su.shirt : (o.shirt ?? 0x3d8bff)), pants = hex(su ? su.pants : 0x35508f), arm = hex(su ? (su.arm ?? su.shirt) : (o.shirt ?? 0x3d8bff)), glove = su?.glove != null ? hex(su.glove) : '#f2c6a0', shoe = hex(su?.shoe ?? 0x3b2e2a), st = su ? hex(su.stripe) : '#fff';
  const hat = o.hat || '', cape = CAPEC[o.cape];
  const topHair = !hat || hat === 'h-shades' || hat === 'h-ninja';
  let s = `<svg viewBox="0 0 100 112" width="${w}" height="${w * 1.12}" style="display:block;overflow:visible" aria-hidden="true">`;
  if (cape) {
    s += `<path d="M31 50 L69 50 L84 104 Q50 112 16 104 Z" fill="${cape[1]}" stroke="rgba(0,0,0,.5)" stroke-width="2" stroke-linejoin="round"/><path d="M36 52 L64 52 L77 104 Q50 108 23 104 Z" fill="${cape[0]}"/>`;
    if (o.cape === 'c-blue') s += '<path d="M54 62 L44 80 L51 80 L45 98 L60 76 L53 76 L58 62Z" fill="#ffe34a"/>';
    if (o.cape === 'c-red') s += '<circle cx="50" cy="80" r="9" fill="#ffd23f"/><path d="M50 73 L52.500 78 L58 79 L54 83 L55 88 L50 85.500 L45 88 L46 83 L42 79 L47.500 78Z" fill="#d8302a"/>';
  }
  s += `<rect x="35" y="82" width="13" height="22" rx="3" fill="${pants}"/><rect x="52" y="82" width="13" height="22" rx="3" fill="${pants}"/><rect x="33" y="100" width="16" height="8" rx="3" fill="${shoe}"/><rect x="51" y="100" width="16" height="8" rx="3" fill="${shoe}"/>`;
  s += `<rect x="23" y="52" width="11" height="26" rx="4" fill="${arm}"/><rect x="66" y="52" width="11" height="26" rx="4" fill="${arm}"/><rect x="23" y="72" width="11" height="9" rx="3" fill="${glove}"/><rect x="66" y="72" width="11" height="9" rx="3" fill="${glove}"/>`;
  s += `<rect x="33" y="50" width="34" height="34" rx="5" fill="${shirt}"/>`;
  if (o.suit === 's-fire') s += `<rect x="33" y="60" width="34" height="5" fill="${st}"/><rect x="33" y="72" width="34" height="5" fill="${st}"/><rect x="23" y="62" width="11" height="4" fill="${st}"/><rect x="66" y="62" width="11" height="4" fill="${st}"/><rect x="35" y="94" width="13" height="4" fill="${st}"/><rect x="52" y="94" width="13" height="4" fill="${st}"/>`;
  if (o.suit === 's-astro') s += '<rect x="40" y="58" width="20" height="16" rx="3" fill="#9aa4b6"/><circle cx="46" cy="64" r="3" fill="#e8453c"/><circle cx="54" cy="64" r="3" fill="#3d8bff"/><rect x="43" y="69" width="14" height="3" fill="#3dd16a"/><rect x="23" y="66" width="11" height="4" fill="#3d8bff"/><rect x="66" y="66" width="11" height="4" fill="#3d8bff"/><rect x="33" y="80" width="34" height="4" fill="#9aa4b6"/>';
  if (o.suit === 's-ninja') s += '<rect x="33" y="68" width="34" height="7" fill="#d8302a"/><rect x="46" y="67" width="8" height="9" rx="2" fill="#c8ccd8"/>';
  if (o.suit === 's-builder') s += `<rect x="33" y="50" width="11" height="34" fill="#ff8c1a"/><rect x="56" y="50" width="11" height="34" fill="#ff8c1a"/><rect x="33" y="64" width="34" height="5" fill="${st}"/>`;
  if (o.suit === 's-racer') s += '<rect x="42" y="50" width="6" height="34" fill="#fff"/><rect x="52" y="50" width="6" height="34" fill="#fff"/><rect x="35" y="86" width="2" height="14" fill="#fff"/><rect x="63" y="86" width="2" height="14" fill="#fff"/>';
  s += `<rect x="32" y="14" width="36" height="35" rx="6" fill="#f2c6a0"/>`;
  if (topHair) s += '<path d="M32 22 Q32 12 50 12 Q68 12 68 22 L68 26 L52 26 L50 22 L32 28Z" fill="#5a3a24"/>';
  if (hat !== 'h-shades') s += '<circle cx="42" cy="33" r="3" fill="#2a1f1a"/><circle cx="58" cy="33" r="3" fill="#2a1f1a"/>';
  s += '<path d="M44 41 Q50 46 56 41" stroke="#2a1f1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  const H = {
    'h-hard': '<path d="M29 24 Q29 5 50 5 Q71 5 71 24Z" fill="#ffc21a"/><rect x="26" y="22" width="48" height="6" rx="3" fill="#e5a400"/><rect x="45" y="4" width="10" height="20" fill="#e5a400"/><path d="M36 14 Q40 9 46 8" stroke="#fff3b0" stroke-width="3" fill="none" stroke-linecap="round"/>',
    'h-fire': '<path d="M29 25 Q29 3 50 3 Q71 3 71 25Z" fill="#d8302a"/><rect x="22" y="23" width="56" height="6" rx="3" fill="#b52420"/><path d="M42 8 L58 8 L56 22 L50 26 L44 22Z" fill="#ffd23f" stroke="#b8860b" stroke-width="1.5"/><rect x="47" y="0" width="6" height="8" fill="#b52420"/>',
    'h-shades': '<rect x="35" y="29" width="13" height="10" rx="3" fill="#101018"/><rect x="52" y="29" width="13" height="10" rx="3" fill="#101018"/><rect x="47" y="32" width="6" height="3" fill="#101018"/><rect x="30" y="31" width="6" height="3" fill="#101018"/><rect x="64" y="31" width="6" height="3" fill="#101018"/><path d="M38 31 L43 31 M55 31 L60 31" stroke="#9be8ff" stroke-width="2" stroke-linecap="round"/>',
    'h-space': '<circle cx="50" cy="32" r="29" fill="rgba(150,225,255,.28)" stroke="#e8eef6" stroke-width="5"/><path d="M30 18 Q36 8 48 6" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round" opacity=".8"/><rect x="26" y="52" width="48" height="8" rx="3" fill="#cfd6e0"/><rect x="72" y="26" width="7" height="12" fill="#3d8bff"/><rect x="21" y="6" width="3" height="14" fill="#e8eef6"/><circle cx="22.500" cy="5" r="3" fill="#e8453c"/>',
    'h-ninja': '<rect x="30" y="20" width="40" height="11" fill="#1b1f3a"/><rect x="42" y="21" width="16" height="9" rx="2" fill="#c8ccd8"/><path d="M70 22 L86 18 L82 26 L90 34 L72 30Z" fill="#1b1f3a"/>',
    'h-crown': '<path d="M31 22 L31 4 L41 14 L50 0 L59 14 L69 4 L69 22Z" fill="#ffcf2e" stroke="#b8860b" stroke-width="2" stroke-linejoin="round"/><circle cx="41" cy="18" r="2.500" fill="#e8453c"/><circle cx="50" cy="18" r="2.500" fill="#38e8ff"/><circle cx="59" cy="18" r="2.500" fill="#3dd16a"/><circle cx="50" cy="-1" r="2.800" fill="#ff4d6d"/>',
  };
  return s + (H[hat] || '') + '</svg>';
}

export function createShop({ host, save, life, avatar, avUI, companion, sfx, guide, atlas, makeIcon, onBuy }) { // makeIcon(atlas, id) dibuja el icono de una pieza de la casa; onBuy(item) la pasa a la barra
  const readLife = () => { const l = save.get().life; return l && typeof l === 'object' ? l : {}; };
  const owned = () => { const o = readLife().owned; return Array.isArray(o) ? o.filter(x => ITEM[x]) : []; };
  const worn = () => { const a = save.get().avatar || {}; return { hat: a.hatX || '', cape: a.cape || '', suit: a.suit || '', pet: a.pet || '', shirt: Number.isInteger(a.shirt) ? a.shirt : 5 }; };
  const el = (css, html, tag = 'div') => { const n = document.createElement(tag); n.style.cssText = css; if (html != null) n.innerHTML = html; return n; };
  const anim = (n, kf, o) => { try { return n.animate(kf, o); } catch { return null; } };
  const press = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.style.transform = 'translateY(6px)'; fn(); }); const up = () => { b.style.transform = ''; }; for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up); };
  const btn = el(BTN, '<span style="font-size:54px;line-height:1;pointer-events:none">🛒</span>', 'button'); btn.setAttribute('aria-label', 'Tienda'); host.append(btn);
  let shell = null, isOpen = false, dead = false, tab = 'hat', coinN = null, mirror = null, grid = null, tabBtns = {}, cards = {}, frame = null;
  const SHIRTS = [0xe8453c, 0xff9a2e, 0xffd23f, 0x4cc65a, 0x2fbfb0, 0x3d8bff, 0x9a5cf0, 0xff7fb5];

  const applyLook = () => { try { avatar.setLook(save.get().avatar); companion?.set(save.get().avatar.pet || ''); avUI?.refresh?.(); } catch {} };
  function equip(id) { // poner / quitar (si ya lo lleva)
    const it = ITEM[id]; if (!it || !owned().includes(id)) return false;
    const f = FIELD[it.cat], on = worn()[it.cat] === id;
    save.update(s => { s.avatar[f] = on ? '' : id; }); save.saveNow?.(); applyLook(); return !on;
  }
  function buy(id) { // false si no existe, ya es tuyo o no alcanza; true si lo compra y lo pone
    const it = ITEM[id]; if (!it || owned().includes(id)) return false;
    if (!life?.spend(it.price)) return false;
    save.update(s => { const l = s.life; if (!Array.isArray(l.owned)) l.owned = []; l.owned.push(id); if (FIELD[it.cat]) s.avatar[FIELD[it.cat]] = id; }); save.saveNow?.(); applyLook(); onBuy?.(it); return true;
  }
  function flyCoins(from) { // monedas que salen del objeto hacia el contador
    if (!shell || !coinN) return; const a = from.getBoundingClientRect(), b = coinN.getBoundingClientRect(), h = host.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const c = el(`position:absolute;left:${a.left - h.left + a.width / 2}px;top:${a.top - h.top + a.height / 2}px;font-size:46px;line-height:1;pointer-events:none;z-index:15`, '🪙'); host.append(c);
      anim(c, [{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.random() * 90 - 45}px),calc(-50% - ${40 + Math.random() * 60}px)) scale(1.2)`, opacity: 1, offset: .3 }, { transform: `translate(${b.left - h.left + b.width / 2 - (a.left - h.left + a.width / 2) - 22}px,${b.top - h.top + b.height / 2 - (a.top - h.top + a.height / 2) - 22}px) scale(.6)`, opacity: .9 }], { duration: 800, delay: i * 70, easing: 'ease-in-out' })?.finished.then(() => c.remove(), () => c.remove());
    }
  }
  function sparkle(card, col) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, s = el(`position:absolute;left:50%;top:40%;width:8px;height:26px;border-radius:5px;background:linear-gradient(${col},transparent);pointer-events:none;transform:translate(-50%,-50%) rotate(${a + Math.PI / 2}rad)`); card.append(s);
      anim(s, [{ transform: `translate(-50%,-50%) rotate(${a + Math.PI / 2}rad) translateY(-20px)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${a + Math.PI / 2}rad) translateY(-95px)`, opacity: 0 }], { duration: 700, easing: 'ease-out' })?.finished.then(() => s.remove(), () => s.remove());
    }
  }

  const petCard = it => `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:84px;line-height:1;background:radial-gradient(circle at 50% 70%,rgba(120,80,255,.45),transparent 65%);filter:drop-shadow(0 6px 8px rgba(0,0,0,.5))">${it.icon}</div>`;
  const preview = it => it.cat === 'home' ? '' : it.cat === 'pet' ? petCard(it) : figureSVG({ shirt: SHIRTS[worn().shirt] ?? 0x3d8bff, [it.cat]: it.id }, it.cat === 'hat' ? 168 : 112).replace('viewBox="0 0 100 112"', it.cat === 'hat' ? 'viewBox="14 -4 72 62"' : 'viewBox="0 0 100 112"');
  function paintMirror() {
    if (!mirror) return; const w = worn(); mirror.innerHTML = ''; const fig = el('position:relative;display:flex;align-items:flex-end;justify-content:center;gap:6px');
    fig.append(el('', figureSVG({ shirt: SHIRTS[w.shirt] ?? 0x3d8bff, hat: w.hat, cape: w.cape, suit: w.suit }, 150)));
    if (w.pet) fig.append(el('font-size:62px;line-height:1;margin-bottom:6px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))', ITEM[w.pet]?.icon || ''));
    mirror.append(fig);
  }
  function paintCards() {
    if (!grid) return; grid.textContent = ''; cards = {}; const have = owned(), w = worn();
    for (const it of ITEMS.filter(i => i.cat === tab)) {
      const own = have.includes(it.id), on = w[it.cat] === it.id, rare = it.price >= 90, edge = on ? '#3dff7a' : own ? '#e0a41a' : rare ? '#38e8ff' : '#2b2f55';
      const c = el(`position:relative;width:176px;height:222px;flex:none;box-sizing:border-box;border-radius:24px;border:4px solid ${edge};background:linear-gradient(160deg,#1a1d4a,#0a0c24);box-shadow:0 0 ${on ? 22 : rare || own ? 14 : 0}px ${edge},inset 0 0 18px rgba(0,0,0,.45);cursor:pointer;touch-action:manipulation;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:8px 6px 8px;overflow:visible;user-select:none;-webkit-user-select:none`);
      c.setAttribute('role', 'button');
      const pv = el('flex:1;width:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:16px;pointer-events:none', preview(it));
      const price = el(`display:flex;gap:6px;align-items:center;padding:2px 16px;border-radius:30px;background:${own ? 'transparent' : 'linear-gradient(#262a66,#0e1030)'};border:${own ? '0' : '3px solid #e0a41a'};font:900 34px/1.25 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 8px rgba(255,200,60,.5);pointer-events:none;min-height:44px;box-sizing:border-box;white-space:nowrap`, own ? (it.cat === 'home' ? '✅' : on ? '' : '👆') : '🪙 ' + it.price);
      if (it.cat === 'home' && makeIcon) { const ic = makeIcon(atlas.image, it.base); ic.style.cssText = 'width:132px;height:132px;image-rendering:pixelated;filter:drop-shadow(0 6px 8px rgba(0,0,0,.55))'; pv.append(ic); }
      c.append(pv, price); c._price = price;
      if (on) c.append(el('position:absolute;right:-12px;top:-14px;font-size:50px;line-height:1;filter:drop-shadow(0 0 8px #3dff7a);pointer-events:none', '✅'));
      press(c, () => tapItem(it, c)); grid.append(c); cards[it.id] = c;
    }
  }
  function tapItem(it, c) {
    if (owned().includes(it.id) && it.cat === 'home') { sfx?.('tap'); anim(c, [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 260 }); return; } // ya la tienes: está en la barra de bloques
    if (owned().includes(it.id)) { const on = equip(it.id); sfx?.(on ? 'ok' : 'tap'); paintCards(); paintMirror(); const n = cards[it.id]; if (on && n) { anim(n, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 300 }); sparkle(n, '#3dff7a'); } return; }
    const have = life?.coins | 0;
    if (have < it.price) { // faltan monedas: se menea suave y sale cuántas faltan (nada se pierde)
      sfx?.('try'); anim(c, [{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(0)' }], { duration: 520, easing: 'ease-in-out' });
      const p = c._price, old = p.innerHTML, os = p.style.cssText; p.innerHTML = '➕🪙 ' + (it.price - have); p.style.fontSize = '30px'; p.style.padding = '2px 10px'; p.style.background = 'linear-gradient(#6a1d4a,#2a0a24)'; p.style.borderColor = '#ff6fa8';
      clearTimeout(p._t); p._t = setTimeout(() => { if (p.isConnected) { p.innerHTML = old; p.style.cssText = os; } }, 1700); return;
    }
    if (buy(it.id)) { sfx?.('coin'); setTimeout(() => sfx?.('ok'), 220); flyCoins(c); sparkle(c, '#ffd23f'); paintCoins(); paintMirror(); setTimeout(paintCards, 650); anim(c, [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 450 }); }
  }
  const paintCoins = () => { if (coinN) coinN.textContent = '🪙 ' + (life?.coins | 0); };
  function paintTabs() { for (const [k, b] of Object.entries(tabBtns)) { const on = k === tab; b.style.borderColor = on ? '#38e8ff' : '#6a5a2a'; b.style.boxShadow = on ? '0 0 22px #38e8ff,inset 0 0 14px rgba(56,232,255,.5)' : '0 5px 0 #000'; b.style.background = on ? 'linear-gradient(#2a3a8a,#10143a)' : 'linear-gradient(#1b1e48,#0b0d26)'; b.style.opacity = on ? 1 : .8; } }
  function open() {
    document.documentElement.classList.add('wv-ov'); // esconde los bocadillos del mundo mientras está abierto
    if (isOpen || dead) return; isOpen = true; sfx?.('pop'); avUI?.close?.();
    shell = el('position:absolute;inset:0;z-index:12;background:radial-gradient(ellipse at 70% 0%,#2a2170,#0d0b2a 60%,#05040f);display:flex;flex-direction:column;box-sizing:border-box;touch-action:pan-y');
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    const bar = el('display:flex;align-items:center;gap:14px;padding:16px 140px 8px 20px;flex:none;flex-wrap:wrap');
    coinN = el('padding:4px 22px;border-radius:34px;background:linear-gradient(#1b1e48,#0b0d26);border:4px solid #e0a41a;box-shadow:0 0 16px rgba(255,200,60,.45);font:900 40px/1.25 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 8px rgba(255,200,60,.6);margin-right:10px'); paintCoins();
    bar.append(coinN); tabBtns = {};
    for (const [k, ic] of CATS) { const b = el('width:92px;height:92px;border-radius:50%;border:5px solid #6a5a2a;padding:0;cursor:pointer;font-size:52px;line-height:1;display:flex;align-items:center;justify-content:center;touch-action:manipulation;color:#fff;transition:box-shadow .15s', ic, 'button'); b.setAttribute('aria-label', k); press(b, () => { if (tab === k) return; tab = k; sfx?.('tap'); paintTabs(); paintCards(); }); tabBtns[k] = b; bar.append(b); }
    const close = el('position:absolute;right:22px;top:18px;z-index:13;width:96px;height:96px;border-radius:50%;border:6px solid #e0a41a;padding:0;cursor:pointer;font-size:52px;line-height:1;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3);touch-action:none;display:flex;align-items:center;justify-content:center', '✖️', 'button'); close.setAttribute('aria-label', 'Cerrar tienda');
    frame = el('position:absolute;inset:0;z-index:13;pointer-events:none'); close.style.pointerEvents = 'auto'; frame.append(close); press(close, close_);
    const main = el('flex:1;min-height:0;display:flex;gap:16px;padding:6px 20px 20px;box-sizing:border-box;align-items:flex-start');
    mirror = el('flex:none;width:200px;padding:16px 8px 12px;border-radius:30px;border:4px solid #e0a41a;background:radial-gradient(ellipse at 50% 90%,rgba(120,80,255,.55),#0a0c24 70%);box-shadow:0 0 18px rgba(255,200,60,.35),inset 0 0 22px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;align-self:flex-start;position:sticky;top:0');
    grid = el('flex:1;min-width:0;height:100%;overflow:auto;-webkit-overflow-scrolling:touch;display:flex;flex-wrap:wrap;gap:20px 16px;align-content:flex-start;justify-content:center;padding:14px 16px 24px;touch-action:pan-y');
    main.append(mirror, grid); shell.append(bar, main); host.append(shell, frame); paintTabs(); paintCards(); paintMirror();
    anim(shell, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    guide?.first('tienda', 'mira', ['🛒', '🪙', '🪖']);
  }
  function close_() { if (!isOpen) return; isOpen = false; document.documentElement.classList.remove('wv-ov'); sfx?.('tap'); frame?.remove(); shell?.remove(); shell = frame = null; coinN = mirror = grid = null; cards = {}; }
  press(btn, () => (isOpen ? close_() : open()));
  return {
    btn, open, close: close_, buy, equip, owned, worn, applyLook, get isOpen() { return isOpen; }, get tab() { return tab; }, set tab(k) { if (CATS.some(c => c[0] === k)) { tab = k; if (isOpen) { paintTabs(); paintCards(); } } },
    get cards() { return cards; }, tap: id => { const it = ITEM[id]; if (it && cards[id]) tapItem(it, cards[id]); },
    dispose() { dead = true; close_(); btn.remove(); },
  };
}
