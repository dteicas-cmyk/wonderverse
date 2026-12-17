// Progresión V-7: rangos 🛡️ (insignia dibujada junto a las monedas) e insignias 🏅 (medallas del álbum). Todo con dibujos y números, sin texto.
// Puntos = ⭐ (life.stars: misiones y estrellas escondidas) + secretos hallados (💎 ⚡ 🦖 💰). 7 rangos: bronce → plata → oro → diamante → neón, con 1-3 galones.
// Subir de rango: pantalla de celebración + monedas (10 × rango) + Menta. Insignia nueva: medalla que sale arriba + 20 monedas.
// Guardado: save.life.rank (número), save.life.badges (ids), save.life.rode (vehículos distintos), save.life.virusWins (lo suma events.js).
export const THRESH = [0, 3, 8, 15, 25, 40, 60];
const TIER = [ // [claro, medio, oscuro, brillo]
  ['#ffd2a6', '#c9772e', '#5a2d0a', '#ff9a4a'], ['#f6f8fc', '#a3adbf', '#4a5468', '#cfe0ff'], ['#fff3a6', '#e8ae1e', '#7a5a12', '#ffd23f'], ['#e2fdff', '#3cc9ff', '#0a4a8a', '#38e8ff'], ['#ffd0ff', '#b45cff', '#2a0a6a', '#ff4dff'],
];
const RANKS = [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [4, 3]]; // [categoría de color, galones]
export const BADGES = [
  { id: 'explorer', icon: '🧭', col: '#38e8ff', need: 10, val: c => c.secrets },
  { id: 'helper', icon: '🤝', col: '#3dff7a', need: 5, val: c => c.done },
  { id: 'builder', icon: '🏗️', col: '#ff9a2e', need: 2, val: c => c.built },
  { id: 'hero', icon: '🦸', col: '#ff4d6d', need: 1, val: c => c.virus },
  { id: 'driver', icon: '🏎️', col: '#b45cff', need: 4, val: c => c.rode },
  { id: 'treasure', icon: '💰', col: '#ffc933', need: 3, val: c => c.treasures },
  { id: 'casa', icon: '🏡', col: '#ffc933', need: 1, val: c => c.casa }, // V-12: casa terminada en la parcela (cama + puerta + ventana o lámpara)
  { id: 'places', icon: '🗺️', col: '#38e8ff', need: 3, val: c => c.places }, // V-8: explorador de lugares
];
let uid = 0;
// Escudo de rango (SVG): placa de color, centro oscuro y galones; el último rango lleva estrella y brillo neón.
export function badgeSVG(rank, px = 56, locked = false) {
  const r = Math.max(1, Math.min(7, rank | 0)) - 1, [t, n] = RANKS[r], c = TIER[t], id = 'rk' + (uid++), shield = 'M50 4 L92 17 V56 C92 86 72 106 50 116 C28 106 8 86 8 56 V17 Z', inner = 'M50 14 L83 25 V56 C83 80 67 96 50 105 C33 96 17 80 17 56 V25 Z';
  let chev = ''; for (let i = 0; i < n; i++) { const y = 74 - (n - 1) * 8 + i * 16 - 10; chev += `<path d="M30 ${y + 22} L50 ${y + 6} L70 ${y + 22} L70 ${y + 31} L50 ${y + 15} L30 ${y + 31} Z" fill="url(#${id}c)" stroke="${c[2]}" stroke-width="1.5" stroke-linejoin="round"/>`; }
  const star = r === 6 ? `<path d="M50 20 L54 31 L66 31 L56.500 38 L60 50 L50 43 L40 50 L43.500 38 L34 31 L46 31Z" fill="#fff" stroke="${c[3]}" stroke-width="1.5"/>` : r >= 4 ? `<circle cx="50" cy="31" r="5" fill="${c[3]}"/>` : '';
  return `<svg viewBox="0 0 100 120" width="${px}" height="${px * 1.2}" style="display:block;${locked ? 'filter:grayscale(1) brightness(.45)' : `filter:drop-shadow(0 0 ${px / 9}px ${c[3]})`}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><radialGradient id="${id}i" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#262b66"/><stop offset="1" stop-color="#080a1e"/></radialGradient></defs><path d="${shield}" fill="url(#${id})" stroke="${c[2]}" stroke-width="3" stroke-linejoin="round"/><path d="${inner}" fill="url(#${id}i)" stroke="${c[0]}" stroke-width="2"/>${star}${chev}</svg>`;
}
const rankOf = pts => { let r = 1; for (let i = 0; i < THRESH.length; i++) if (pts >= THRESH[i]) r = i + 1; return r; };

export function createRanks({ host, save, life, secrets, sfx, guide, busy }) {
  const readLife = () => { const l = save.get().life; return l && typeof l === 'object' ? l : {}; };
  const lifeW = fn => { try { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); fn(l); }); save.saveNow?.(); } catch {} };
  const el = (css, html) => { const n = document.createElement('div'); n.style.cssText = css; if (html != null) n.innerHTML = html; return n; };
  const anim = (n, kf, o) => { try { return n.animate(kf, { fill: 'forwards', ...o }); } catch { return null; } };
  const counts = () => { const l = readLife(), c = secrets?.counts || {}, sec = (c.ducks | 0) + (c.stickers | 0) + (c.eggs | 0) + (c.treasures | 0); const pl = Array.isArray(l.placeIds) ? l.placeIds.length : 0; return { secrets: sec, places: pl, treasures: c.treasures | 0, done: l.done | 0, built: Array.isArray(l.built) ? l.built.length : 0, virus: l.virusWins | 0, rode: Array.isArray(l.rode) ? l.rode.length : 0, casa: l.casaHecha ? 1 : 0 }; };
  const points = () => (readLife().stars | 0) + counts().secrets + counts().places;
  const rank = () => rankOf(points());
  const earned = () => { const b = readLife().badges; return Array.isArray(b) ? b.filter(x => typeof x === 'string') : []; };
  let dead = false, busyQ = false, onChange = null; const queue = [];

  // Insignia junto al contador de monedas (arriba en el centro).
  const hudBadge = el('flex:none;width:34px;height:40px;display:flex;align-items:center;justify-content:center');
  try { life?.coinBox?.prepend(hudBadge); } catch {}
  let shownRank = 0;
  const paintHud = () => { const r = rank(); if (r === shownRank) return; shownRank = r; hudBadge.innerHTML = badgeSVG(r, 33); };
  paintHud();

  // ---- celebraciones (una detrás de otra) ----
  function sparks(parent, n, col, R, dur = 1100) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * .3, d = R * (.6 + Math.random() * .6), s = el(`position:absolute;left:50%;top:50%;width:${6 + Math.random() * 8}px;height:${22 + Math.random() * 26}px;border-radius:6px;background:linear-gradient(${col},transparent);pointer-events:none;transform:translate(-50%,-50%) rotate(${a + Math.PI / 2}rad)`);
      parent.append(s); anim(s, [{ transform: `translate(-50%,-50%) rotate(${a + Math.PI / 2}rad) translateY(${-R * .3}px)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${a + Math.PI / 2}rad) translateY(${-d}px)`, opacity: 0 }], { duration: dur, delay: 120 + Math.random() * 240, easing: 'ease-out' })?.finished.then(() => s.remove(), () => s.remove());
    }
  }
  function rankUp(r) {
    const c = TIER[RANKS[r - 1][0]], bonus = 10 * r;
    const ov = el('position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:radial-gradient(ellipse at 50% 45%,rgba(40,30,110,.92),rgba(5,4,18,.96) 70%);touch-action:none;overflow:hidden');
    const ring = el(`position:absolute;left:50%;top:44%;width:260px;height:260px;margin:-130px 0 0 -130px;border-radius:50%;border:6px solid ${c[3]};box-shadow:0 0 40px ${c[3]},inset 0 0 40px ${c[3]};pointer-events:none`);
    const big = el('position:relative;z-index:2;filter:drop-shadow(0 0 30px rgba(255,255,255,.35))', badgeSVG(r, 250));
    const row = el('display:flex;gap:10px;align-items:center;z-index:2'); for (let i = 1; i <= 7; i++) row.append(el(`opacity:${i <= r ? 1 : .28};transform:scale(${i === r ? 1.25 : .9})`, badgeSVG(i, 34, i > r)));
    const pill = el('z-index:2;display:flex;gap:10px;align-items:center;padding:6px 26px;border-radius:40px;background:linear-gradient(#1b1e48,#0b0d26);border:4px solid #e0a41a;box-shadow:0 0 22px rgba(255,200,60,.55);font:900 54px/1.2 system-ui,sans-serif;color:#ffd978', '⬆️ 🪙 ' + bonus);
    ov.append(ring, big, row, pill); host.append(ov);
    anim(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    anim(big, [{ transform: 'scale(.1) rotate(-25deg)', opacity: 0 }, { transform: 'scale(1.35) rotate(6deg)', opacity: 1, offset: .55 }, { transform: 'scale(.94) rotate(-2deg)', offset: .78 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 900, easing: 'ease-out' });
    anim(ring, [{ transform: 'scale(.3)', opacity: .95 }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 1100, delay: 300, easing: 'ease-out' });
    anim(pill, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 600, delay: 700, easing: 'ease-out' });
    sfx?.('fanfare'); setTimeout(() => sfx?.('star'), 520); setTimeout(() => { sfx?.('coin'); life?.give(bonus, 0); }, 950);
    const bx = el('position:absolute;left:50%;top:44%;width:0;height:0;pointer-events:none'); ov.append(bx); sparks(bx, 34, c[3], 330); setTimeout(() => sparks(bx, 24, '#fff', 260), 450);
    return new Promise(res => { let done = false; const end = () => { if (done) return; done = true; const a = anim(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }); setTimeout(() => { ov.remove(); res(); }, 320); }; ov.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (Date.now() - t0 > 1500) end(); }); const t0 = Date.now(); setTimeout(end, 4200); });
  }
  function badgeEarned(b) {
    const card = el(`position:absolute;left:50%;top:14px;margin-left:-150px;width:300px;z-index:29;display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 10px 10px;border-radius:30px;background:linear-gradient(#1b1e48,#0b0d26);border:4px solid ${b.col};box-shadow:0 0 30px ${b.col},0 10px 24px rgba(0,0,0,.5);pointer-events:none;overflow:visible`);
    const med = el(`position:relative;width:132px;height:132px;border-radius:50%;background:radial-gradient(#2a2f78,#0a0c24);border:7px solid #e0a41a;box-shadow:0 0 28px ${b.col},inset 0 0 26px ${b.col};display:flex;align-items:center;justify-content:center;font-size:76px;line-height:1`, b.icon);
    const pill = el('font:900 40px/1.2 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 8px rgba(255,200,60,.6)', '🏅 🪙 20');
    card.append(med, pill); host.append(card);
    anim(card, [{ transform: 'translateY(-260px) scale(.6)', opacity: 0 }, { transform: 'translateY(8px) scale(1.06)', opacity: 1, offset: .6 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 650, easing: 'ease-out' });
    anim(med, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(360deg)' }], { duration: 900, delay: 300, easing: 'ease-in-out' });
    const bx = el('position:absolute;left:50%;top:80px;width:0;height:0;pointer-events:none;z-index:29'); host.append(bx); sparks(bx, 22, b.col, 190, 900);
    sfx?.('star'); setTimeout(() => { sfx?.('coin'); life?.give(20, 0); }, 500);
    return new Promise(res => setTimeout(() => { anim(card, [{ opacity: 1 }, { transform: 'translateY(-200px) scale(.7)', opacity: 0 }], { duration: 450, easing: 'ease-in' }); setTimeout(() => { card.remove(); bx.remove(); res(); }, 480); }, 2600));
  }
  async function run() {
    if (busyQ) return; busyQ = true;
    while (queue.length && !dead) {
      while (!dead && (busy?.() || document.hidden)) await new Promise(r => setTimeout(r, 500));
      if (dead) break;
      const it = queue.shift();
      try { if (it.rank) { await rankUp(it.rank); guide?.tell('conseguido', ['🛡️', '⬆️']); } else await badgeEarned(it.badge); } catch {}
      onChange?.(); await new Promise(r => setTimeout(r, 350));
    }
    busyQ = false;
  }
  function award(id) { // da una insignia (una sola vez): guarda enseguida y encola la celebración
    const b = BADGES.find(x => x.id === id); if (!b || earned().includes(id)) return false;
    lifeW(l => { const a = Array.isArray(l.badges) ? l.badges : (l.badges = []); a.push(id); });
    queue.push({ badge: b }); run(); onChange?.(); return true;
  }
  function check() {
    if (dead) return;
    const c = counts(); for (const b of BADGES) if (b.val(c) >= b.need) award(b.id);
    const r = rankOf(points()), saved = Math.max(1, readLife().rank | 0);
    if (r > saved) { lifeW(l => { l.rank = r; }); queue.push({ rank: r }); run(); }
    else if (!readLife().rank) lifeW(l => { l.rank = saved; });
    paintHud(); if (r !== shownRank) onChange?.();
  }
  const iv = setInterval(check, 800); setTimeout(check, 1200);
  function noteRide(id) { const l = readLife(), a = Array.isArray(l.rode) ? l.rode : []; if (!a.includes(id)) { lifeW(x => { if (!Array.isArray(x.rode)) x.rode = []; x.rode.push(id); }); check(); } }

  // ---- álbum: fila de rango + medallas ----
  function renderInto(body) {
    const c = counts(), got = earned(), r = rank(), pts = points(), next = THRESH[r] ?? null;
    const row = el('display:flex;align-items:center;gap:18px;margin:0 0 14px;padding:12px 16px;border-radius:26px;background:linear-gradient(135deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:4px solid #c9921a;outline:2px solid #b45cff;outline-offset:-10px;box-shadow:0 0 18px rgba(0,0,0,.5),inset 0 0 22px rgba(0,0,0,.4);flex-wrap:wrap');
    const head = el('display:flex;flex-direction:column;align-items:center;flex:none;width:130px;gap:4px'); head.append(el('', badgeSVG(r, 82)), el('font:800 26px/1.2 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 8px rgba(255,200,60,.6)', next == null ? '🛡️ ' + pts : pts + '/' + next));
    const col = el('display:flex;flex-direction:column;gap:10px;flex:1;min-width:300px'); const ranks = el('display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap'); for (let i = 1; i <= 7; i++) ranks.append(el('flex:none;' + (i === r ? 'transform:scale(1.2);margin:0 6px;' : ''), badgeSVG(i, 42, i > r)));
    const meds = el('display:flex;gap:12px;flex-wrap:wrap');
    for (const b of BADGES) {
      const on = got.includes(b.id), m = el(`position:relative;width:86px;height:86px;border-radius:50%;flex:none;background:radial-gradient(#2a2f78,#0a0c24);border:5px solid ${on ? '#e0a41a' : '#2b2f55'};box-shadow:${on ? `0 0 18px ${b.col},inset 0 0 16px ${b.col}` : 'none'};display:flex;align-items:center;justify-content:center;font-size:48px;line-height:1`);
      m.append(el(on ? '' : 'filter:grayscale(1) brightness(0) opacity(.5)', b.icon));
      if (!on) m.append(el('position:absolute;left:0;right:0;bottom:-8px;text-align:center;font:800 20px/1 system-ui,sans-serif;color:#9aa0d0;text-shadow:0 1px 3px #000', Math.min(b.val(c), b.need) + '/' + b.need), el('position:absolute;right:-6px;top:-6px;font-size:26px', '🔒'));
      meds.append(m);
    }
    col.append(ranks, meds); row.append(head, col); body.append(row);
  }
  return {
    check, award, noteRide, renderInto, badgeSVG, get points() { return points(); }, get rank() { return rank(); }, get earned() { return earned(); }, get counts() { return counts(); }, get queued() { return queue.length + (busyQ ? 1 : 0); },
    set onChange(f) { onChange = f; },
    dispose() { dead = true; clearInterval(iv); hudBadge.remove(); },
  };
}
