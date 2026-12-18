// Lo fabricado en la mesa (vías, aceleradores, vagonetas): cuántos hay (save.mine.items), sus casillas en la barra de bloques (con numerito) y las reglas de dónde se pueden poner las vías.
// Poner una gasta 1, picarla devuelve 1 (y deshacer/rehacer también lo cuadra): nunca se pierde nada. Sin texto: iconos y números.
import { B } from './world.js';
import { PLOT, PARQUE } from './city.js';

export const ITEM_ID = { rail: B.RAIL, boost: B.RAIL_BOOST, cart: B.CART_ITEM };
export const ITEM_OF = { [B.RAIL]: 'rail', [B.RAIL_BOOST]: 'boost', [B.CART_ITEM]: 'cart' };
export const CITY_LIMIT = 400; // vías de Ian en la ciudad (parcela + parque); en la mina no hay tope
const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

export function createRailItems({ save, hotbar, worldId, net, sfx, guide, world }) {
  const on = worldId === 'city' || worldId === 'mine'; // en los demás mundos no hay vías
  const M = () => save.get().mine;
  const count = k => (on ? M().items?.[k] | 0 : 0);
  const paint = () => { for (const k of Object.keys(ITEM_ID)) { const id = ITEM_ID[k], n = count(k); if (n > 0) hotbar.add?.(id, true); hotbar.badge?.(id, n); } };
  function add(k, n = 1) { save.update(s => { const it = s.mine.items; it[k] = Math.min(99999, (it[k] | 0) + n); }); paint(); }
  function use(k) { if (count(k) < 1) return false; save.update(s => { s.mine.items[k] = Math.max(0, (s.mine.items[k] | 0) - 1); }); paint(); return true; }
  // ¿Se puede poner una vía en esta celda? → { ok, why }: why = 'mundo' | 'zona' | 'tope' | 'ocupada' | 'lava' (sobre la lava no: sería el final de la vía)
  function railAllowed(x, y, z) {
    if (!on) return { ok: false, why: 'mundo' };
    if (net.has(x, y, z)) return { ok: false, why: 'ocupada' };
    if (world && (world.get(x, y, z) === B.LAVA || world.get(x, y - 1, z) === B.LAVA)) return { ok: false, why: 'lava' };
    if (worldId === 'city') {
      if (!inBox(PLOT, x, z) && !inBox(PARQUE, x, z)) return { ok: false, why: 'zona' };
      if (net.count >= CITY_LIMIT) return { ok: false, why: 'tope' };
    }
    return { ok: true };
  }
  let hintT = 0;
  function hint(id) { // casilla vacía: se sacude y sale ⛏️➡️🛠️➡️🛤️ (la mesa está en la mina)
    hotbar.shake?.(id); sfx('try'); const now = performance.now(); if (now - hintT > 4000) { hintT = now; guide?.tell('hint-mesa', ['⛏️', '🛠️', '🛤️']); }
  }
  paint();
  return { count, add, use, paint, railAllowed, hint, on, ITEM_ID, ITEM_OF, get all() { return { rail: count('rail'), cart: count('cart'), boost: count('boost') }; } };
}
