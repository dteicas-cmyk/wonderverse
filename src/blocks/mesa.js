// La mesa de fabricar de la estación de la mina (Mundo subterráneo, tanda 2). Cerca de la mesa sale una burbuja 🛠️ (se toca ella o la mesa) y se abre un panel oscuro
// como el de la mochila: filas de recetas con iconos [mineral ×n] ➡️ [producto ×n] (brillan si Ian tiene lo necesario, grises si no, con los puntitos que faltan)
// y debajo "el minero compra lo que sobra": cada mineral hallado con su precio 🪙; tocar vende UNA unidad (nunca la que aún pide la tarea del minero).
// Solo dibujos y números. Fabricar baja la mochila exactamente lo que cuesta; las monedas nunca bajan.
import { B } from './world.js';
import { icon, pickIcon } from './hotbar.js';
import { ID_OF } from './minebag.js';

// Recetas en una tabla (las tandas 3 y 4 cambian y añaden): give = { mineral: cuántos }, out = { item (vía, vagoneta, acelerador), n }.
export const RECIPES = [
  { give: { hierro: 2 }, out: { item: 'rail', n: 8 } },
  { give: { hierro: 5 }, out: { item: 'cart', n: 1 } },
  { give: { rubi: 1 }, out: { item: 'boost', n: 1 } }, // tanda 3: el acelerador pasa de 3 cobre a 1 rubí
  { give: { amatista: 2 }, out: { block: B.CRISTAL_MORADO, n: 4 } }, // bloque de lujo: se desbloquea para la barra (una sola vez; después la receta se apaga con ✅)
  // tanda 4 (piso 3): el pico de diamante (premio grande, una sola vez: los minerales picados dan el doble) y 3 bloques de lujo más
  { give: { diamante: 3 }, out: { pick: 'diamond', n: 1 } },
  { give: { diamante: 2 }, out: { block: B.SUELO_DIAMANTE, n: 4 } },
  { give: { luna: 1 }, out: { block: B.LAMPARA_LUNAR, n: 4 } },
  { give: { rubi: 2 }, out: { block: B.RUBI_PULIDO, n: 4 } },
];
export const PRICES = { carbon: 1, hierro: 2, cobre: 2, esmeralda: 8, amatista: 4, rubi: 12, diamante: 20, luna: 40 }; // monedas por unidad que compra el minero
const ITEM_BLOCK = { rail: B.RAIL, cart: B.CART_ITEM, boost: B.RAIL_BOOST };
const FONT = '-apple-system,"Segoe UI",system-ui,Roboto,sans-serif', EMO = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const mk = (css, txt) => { const n = document.createElement('div'); n.style.cssText = css; if (txt != null) n.textContent = txt; return n; };

export function createMesa({ host, atlas, save, sfx, bag, items, reserve, screenOf, spot, onCraft, owned, unlock, tool, zoom = .72 }) {
  const timers = new Set(), anims = new Set(), nodes = new Set(); let dead = false, shell = null, isOpen = false;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };
  const anim = (n, kf, o) => { try { const a = n.animate(kf, { fill: 'forwards', ...o }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; } catch { return null; } };
  const M = () => save.get().mine, have = k => M().bag[k] | 0, coins = () => Number(save.get().life?.coins) || 0;
  const afford = r => Object.entries(r.give).every(([k, n]) => have(k) >= n) && !(r.out.block != null && owned?.(r.out.block)) && !(r.out.pick && M().pick === r.out.pick); // un bloque (o el pico) ya conseguido no se vuelve a fabricar (nada se gasta en balde)
  const sellable = k => Math.max(0, have(k) - (reserve?.(k) | 0));

  // ---- burbuja 🛠️ sobre la mesa y flecha ⬇️ de la primera vez ----
  const bub = document.createElement('button'); bub.setAttribute('aria-label', 'Mesa de fabricar');
  bub.style.cssText = `position:absolute;left:0;top:0;z-index:7;display:none;align-items:center;padding:6px 18px;border-radius:60px;border:5px solid #e0a41a;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 0 18px rgba(255,200,60,.65),0 8px 14px rgba(0,0,0,.4);touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:${EMO};zoom:${zoom}`;
  bub.innerHTML = '<span style="font-size:72px;line-height:1;pointer-events:none">🛠️</span>'; host.append(bub); nodes.add(bub);
  const arrow = mk(`position:absolute;left:0;top:0;z-index:6;display:none;font-size:84px;line-height:1;pointer-events:none;font-family:${EMO};filter:drop-shadow(0 4px 4px rgba(0,0,0,.45));zoom:${zoom}`, '⬇️'); host.append(arrow); nodes.add(arrow);
  anim(bub, [{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' });
  anim(arrow, [{ transform: 'translate(-50%,-100%)' }, { transform: 'translate(-50%,-72%)' }], { duration: 650, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  bub.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); open(); });
  for (const ev of ['touchstart', 'mousedown']) bub.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  let bubOn = false, zm = 0;
  function update(busy, near, pointing) { // near: Ian junto a la mesa; pointing: la flecha ⬇️ (primera vez)
    const p = !busy && !isOpen && near ? screenOf(spot.x, spot.y + .8, spot.z) : null, pa = !busy && !isOpen && pointing ? screenOf(spot.x, spot.y + .8, spot.z) : null; // justo sobre la mesa (el bocadillo del minero queda más arriba)
    if (!zm) zm = parseFloat(getComputedStyle(bub).zoom) || 1;
    if (p) { bub.style.left = p.x / zm + 'px'; bub.style.top = p.y / zm + 'px'; if (!bubOn) { bubOn = true; bub.style.display = 'flex'; sfx('pop'); } } else if (bubOn) { bubOn = false; bub.style.display = 'none'; }
    if (pa) { arrow.style.display = 'block'; arrow.style.left = pa.x / zm + 'px'; arrow.style.top = (pa.y - (p ? 100 : 0)) / zm + 'px'; } else arrow.style.display = 'none';
  }
  function tapTable(cx, cy) { // un toque en el mundo sobre la mesa (cerca de ella)
    if (isOpen) return false; const q = screenOf(spot.x, spot.y + .6, spot.z), r = host.getBoundingClientRect(); if (!q) return false;
    if (Math.hypot(r.left + q.x - cx, r.top + q.y - cy) < 110) { open(); return true; } return false;
  }

  // ---- el panel ----
  const dot = on => mk(`width:20px;height:20px;border-radius:50%;box-sizing:border-box;border:3px solid ${on ? '#b8860b' : '#c9a24a'};background:${on ? '#ffc61a' : '#f1e7cf'}`);
  const ic = (blk, px) => { const c = icon(atlas.image, blk); c.style.cssText = `width:${px}px;height:${px}px;image-rendering:pixelated;flex:none`; return c; };
  const row = {}; // casillas del panel para animar
  function paint() {
    if (!shell) return; const body = shell.querySelector('.mz-body'); body.textContent = ''; row.coin = null;
    // monedas (arriba a la izquierda)
    const cn = mk(`display:flex;align-items:center;gap:8px;padding:6px 20px 6px 12px;border-radius:40px;background:#14161c;border:4px solid #ffd978;font:900 44px/1 ${FONT};color:#fff;box-shadow:0 4px 10px rgba(0,0,0,.45)`); cn.append(mk(`font-size:46px;line-height:1;font-family:${EMO}`, '🪙'), mk('', String(coins()))); row.coin = cn;
    const top = mk('display:flex;align-items:center;justify-content:center;gap:34px'); top.append(mk(`font-size:70px;line-height:1;font-family:${EMO}`, '🛠️'), cn); row.top = top; body.append(top);
    const grid = mk(`display:grid;grid-template-columns:repeat(2,auto);gap:10px 14px;justify-content:center`); body.append(grid);
    RECIPES.forEach((r, i) => {
      const ok = afford(r), el = document.createElement('button'); el.setAttribute('aria-label', 'Fabricar');
      el.style.cssText = `display:flex;align-items:center;gap:12px;padding:6px 20px;border-radius:40px;cursor:pointer;touch-action:none;box-sizing:border-box;border:5px solid ${ok ? '#ffd978' : '#2c303c'};background:${ok ? 'linear-gradient(135deg,#2e3445,#161a24)' : '#0f1118'};box-shadow:${ok ? '0 0 24px rgba(255,200,60,.5),inset 0 0 18px rgba(0,0,0,.4)' : 'inset 0 0 14px rgba(0,0,0,.6)'};transition:transform .08s`;
      const dim = ok ? '' : ';filter:grayscale(1) brightness(.75);opacity:.7';
      for (const [k, n] of Object.entries(r.give)) {
        const g = mk('display:flex;flex-direction:column;align-items:center;gap:5px'), ii = ic(ID_OF[k], 60); if (!ok) ii.style.filter = 'grayscale(1) brightness(.8) opacity(.75)'; g.append(ii);
        const ds = mk('display:flex;gap:4px'); for (let q = 0; q < n; q++) ds.append(dot(q < Math.min(n, have(k)))); g.append(ds); el.append(g);
      }
      el.append(mk(`font-size:46px;line-height:1;font-family:${EMO}${dim}`, '➡️'));
      const pg = mk('position:relative;display:flex;align-items:center'); const pi = r.out.pick ? pickIcon(r.out.pick, 78) : ic(r.out.block ?? ITEM_BLOCK[r.out.item], 78); if (!ok) pi.style.filter = 'grayscale(1) brightness(.8) opacity(.75)'; pg.append(pi);
      if ((r.out.block != null && owned?.(r.out.block)) || (r.out.pick && M().pick === r.out.pick)) pg.append(mk(`position:absolute;right:-14px;bottom:-12px;font-size:50px;line-height:1;font-family:${EMO}`, '✅'));
      else if (r.out.n > 1) pg.append(mk(`margin-left:4px;font:900 44px/1 ${FONT};color:${ok ? '#ffd23f' : '#8a8f9b'};-webkit-text-stroke:2px #3a2a00;paint-order:stroke fill`, '×' + r.out.n));
      el.append(pg); row[i] = { el, prod: pi };
      el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.style.transform = 'translateY(5px)'; craft(i); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { el.style.transform = ''; });
      grid.append(el);
    });
    // "el minero compra lo que sobra"
    const sell = mk('display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:12px;padding:10px 18px;border-radius:40px;background:#10131b;border:3px solid #2c303c;max-width:min(1100px,94vw)'); sell.append(mk(`font-size:56px;line-height:1;font-family:${EMO}`, '⛏️'), mk(`font-size:46px;line-height:1;font-family:${EMO}`, '➡️'));
    let any = false;
    for (const k of Object.keys(PRICES)) {
      if (!M().seen[k]) continue; any = true; const can = sellable(k) > 0, c = document.createElement('button'); c.setAttribute('aria-label', 'Vender');
      c.style.cssText = `position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;width:100px;padding:8px 0 6px;border-radius:26px;cursor:pointer;touch-action:none;box-sizing:border-box;border:4px solid ${can ? '#ffd978' : '#2c303c'};background:${can ? 'linear-gradient(#2e3445,#161a24)' : '#0f1118'};transition:transform .08s`;
      const i2 = ic(ID_OF[k], 62); if (!can) i2.style.filter = 'grayscale(1) brightness(.8) opacity(.6)';
      const pr = mk(`display:flex;align-items:center;gap:2px;padding:1px 10px;border-radius:20px;background:${can ? '#ffd23f' : '#4a4f5a'};color:${can ? '#3a2a00' : '#9aa0ab'};font:900 30px/1.2 ${FONT}`); pr.append(mk(`font-size:26px;line-height:1;font-family:${EMO}${can ? '' : ';filter:grayscale(1)'}`, '🪙'), mk('', String(PRICES[k])));
      c.append(i2, pr); c.append(mk(`position:absolute;right:-8px;top:-10px;min-width:40px;height:40px;padding:0 6px;box-sizing:border-box;border-radius:22px;background:${can ? '#fff' : '#9aa0ab'};color:#2a1d00;border:3px solid #ffd978;font:900 26px/34px ${FONT};text-align:center`, String(have(k))));
      row['s' + k] = c; c.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); c.style.transform = 'translateY(5px)'; sellOne(k); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) c.addEventListener(ev, () => { c.style.transform = ''; });
      sell.append(c);
    }
    if (any) body.append(sell);
  }
  function flyIcons(blk, from, to, n, then) { // n iconitos vuelan de un sitio a otro (coordenadas del panel)
    const hr = shell.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const c = icon(atlas.image, blk); c.style.cssText = 'position:absolute;left:0;top:0;width:60px;height:60px;image-rendering:pixelated;pointer-events:none;z-index:3;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))'; shell.append(c); nodes.add(c);
      const f = () => { c.remove(); nodes.delete(c); if (i === n - 1) then?.(); };
      const a = anim(c, [{ transform: `translate(${from.x - hr.left - 30}px,${from.y - hr.top - 30}px) scale(.5)`, opacity: 1 }, { transform: `translate(${(from.x + to.x) / 2 - hr.left - 30}px,${Math.min(from.y, to.y) - hr.top - 80}px) scale(1.1)`, opacity: 1, offset: .5 }, { transform: `translate(${to.x - hr.left - 30}px,${to.y - hr.top - 30}px) scale(.5)`, opacity: .9 }], { duration: 560, delay: i * 70, easing: 'ease-in-out' });
      if (a) a.finished.then(f, f); else f();
    }
  }
  const mid = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  function craft(i) { // gasta exactamente lo que cuesta y entrega el producto
    const r = RECIPES[i]; if (!r || !isOpen) return false; const R = row[i];
    if (!afford(r)) { R?.el.classList.remove('wv-nope'); void R?.el.offsetWidth; R?.el.classList.add('wv-nope'); sfx('try'); return false; }
    const from = mid(shell.querySelector('.mz-bag')), pp = R ? mid(R.prod) : from;
    save.update(s => { for (const [k, n] of Object.entries(r.give)) s.mine.bag[k] = Math.max(0, (s.mine.bag[k] | 0) - n); });
    if (r.out.block != null) unlock?.(r.out.block); else if (r.out.pick) tool?.(r.out.pick); else items.add(r.out.item, r.out.n);
    bag.sync(); sfx('pop');
    for (const [k, n] of Object.entries(r.give)) flyIcons(ID_OF[k], from, pp, n);
    later(() => { sfx('party'); sfx('ok'); onCraft?.(r); if (!isOpen) return; paint(); const R2 = row[i]; if (R2) { anim(R2.prod, [{ transform: 'scale(1)' }, { transform: 'scale(1.7) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' }); const q = mid(R2.prod); bag.sparks(q.x - shell.getBoundingClientRect().left, q.y - shell.getBoundingClientRect().top, 36, 10); } }, 700);
    save.saveNow?.(); return true;
  }
  function sellOne(k) { // vende UNA unidad (nunca las que pide el minero ahora); las monedas solo suben
    if (!isOpen || !(k in PRICES)) return false; const c = row['s' + k];
    if (sellable(k) < 1) { c?.classList.remove('wv-nope'); void c?.offsetWidth; c?.classList.add('wv-nope'); sfx('try'); return false; }
    const price = PRICES[k], from = c ? mid(c) : null;
    save.update(s => { s.mine.bag[k] = Math.max(0, (s.mine.bag[k] | 0) - 1); const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.coins = (Number(l.coins) || 0) + price; });
    save.saveNow?.(); bag.sync(); sfx('coin'); sfx('pop'); paint();
    if (row.coin && from) { const to = mid(row.coin); const ci = mk(`position:absolute;left:0;top:0;font-size:52px;line-height:1;z-index:3;pointer-events:none;font-family:${EMO}`, '🪙'); shell.append(ci); nodes.add(ci); const hr = shell.getBoundingClientRect();
      const f = () => { ci.remove(); nodes.delete(ci); if (row.coin) anim(row.coin, [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 300 }); };
      const a = anim(ci, [{ transform: `translate(${from.x - hr.left - 26}px,${from.y - hr.top - 26}px) scale(.6)` }, { transform: `translate(${to.x - hr.left - 26}px,${to.y - hr.top - 26}px) scale(1)`, opacity: .8 }], { duration: 520, easing: 'ease-in' }); if (a) a.finished.then(f, f); else f(); }
    return true;
  }
  function open() {
    if (isOpen || dead) return; isOpen = true; sfx('pop'); document.documentElement.classList.add('wv-ov'); bag.close();
    if (!M().tbl) upd(m => { m.tbl = true; });
    shell = mk('position:absolute;inset:0;z-index:12;background:radial-gradient(ellipse at 50% 15%,#262b3a,#090a0f 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;touch-action:none');
    const body = mk('display:flex;flex-direction:column;align-items:center;gap:14px'); body.className = 'mz-body'; shell.append(body);
    const hidden = mk(`position:absolute;left:24px;top:24px;font-size:54px;line-height:1;opacity:.8;font-family:${EMO}`, '🎒'); hidden.className = 'mz-bag'; shell.append(hidden); // de aquí salen los minerales al fabricar
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) shell.addEventListener(ev, e => e.stopPropagation(), { passive: false });
    const x = document.createElement('button'); x.setAttribute('aria-label', 'Cerrar'); x.textContent = '❌';
    x.style.cssText = 'position:absolute;right:22px;top:18px;width:96px;height:96px;border-radius:50%;border:6px solid #e0a41a;padding:0;cursor:pointer;font-size:52px;line-height:1;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3);touch-action:none;display:flex;align-items:center;justify-content:center';
    x.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); close(); });
    shell.append(x); host.append(shell); paint(); anim(shell, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
  }
  const upd = fn => save.update(s => fn(s.mine));
  function close() { if (!isOpen) return; isOpen = false; document.documentElement.classList.remove('wv-ov'); sfx('tap'); shell?.remove(); shell = null; }
  return {
    update, tapTable, open, close, craft, sellOne, sellable, afford, get isOpen() { return isOpen; }, bubble: bub,
    dispose() { dead = true; for (const t of timers) clearTimeout(t); timers.clear(); for (const a of anims) { try { a.cancel(); } catch {} } anims.clear(); for (const n of nodes) n.remove(); nodes.clear(); if (isOpen) { document.documentElement.classList.remove('wv-ov'); shell?.remove(); } },
  };
}
