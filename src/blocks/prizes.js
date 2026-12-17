// Premios de los coleccionables (V-7): cada estrella (cada 2.ª), gema, carta, huevo y tesoro regala un BLOQUE NUEVO para construir.
// Cada clase tiene su lista; el premio es el siguiente bloque de la lista que aún no está desbloqueado. Si la lista se acaba, sale cualquier bloque
// aún bloqueado del "fondo común" (todos los de VOICE que no están en la barra base). Si ya está todo desbloqueado, solo quedan las monedas de siempre.
// Guardado: save.unlocked (como el resto de regalos) y save.life.prizes = { "duck:3": id, ... } para que el álbum enseñe el bloquecito de cada cosa.
// Funciona también sin "finds" (ciudad): trae su propia fiesta (icono grande que salta, brillitos y vuela hasta su hueco de la barra). Fiestas en cola.
import { B } from './world.js';
import { icon } from './hotbar.js';

export const PRIZE_LISTS = {
  stars: [B.TEJADO, B.BALDOSA, B.FAROL, B.ABEDUL, B.PALMA, B.PALMAS, B.AGUJAS, B.MUSGO, B.NIEVE, B.ARENISCA],
  ducks: [B.LANA_ROJA, B.LANA_NARANJA, B.LANA_AMARILLA, B.LANA_VERDE, B.LANA_AZUL, B.LANA_MORADA, B.LANA_ROSA, B.LANA_BLANCA, B.HIELO, B.CONCHA],
  stickers: [B.OBSIDIANA, B.METAL, B.PIEDRA_LADRILLO, B.ARENAROJA, B.CACTUS, B.ARCILLA, B.MUSGO2, B.TALLO, B.TAPA],
  eggs: [B.MAGMA, B.NEON, B.CRYSTAL, B.PEARL, B.ROSA, B.GEMA],
  treasures: [B.ORO, B.GEMA, B.ROSA, B.HIERRO, B.CARBON],
  places: [B.OBSIDIANA, B.METAL, B.MAGMA, B.NEON, B.PIEDRA_LADRILLO], // lugares descubiertos (V-8): materiales oscuros
  fish: [B.CONCHA, B.PEARL, B.HIELO, B.CRYSTAL, B.NEON, B.GEMA, B.ORO, B.MAGMA], // peces nuevos (V-11): materiales marinos y de tesoro
};
const SPARK = ['✨', '⭐', '💥', '✨'], SHOW_MS = 2400;

export function createPrizes({ host, atlas, save, sfx, hotbar, guide, select, voice, base }) { // voice = tabla de bloques con nombre; base = barra inicial; select(id) elige el bloque en la barra
  const timers = new Set(), nodes = new Set(), queue = []; let busy = false, dead = false;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const have = () => save.get().unlocked || [];
  const CUTE = new Set([B.CANDY, B.QUESO, B.SETA, B.MUSH]); // bloques demasiado infantiles: nunca como premio (Diego, 2026-12-14)
  const locked = id => !CUTE.has(id) && !base.includes(id) && !have().includes(id) && !!voice[id];
  function pick(kind) { // siguiente de su lista; si no queda, cualquiera bloqueado del fondo común; si no, null
    const a = (PRIZE_LISTS[kind] || []).find(locked); if (a != null) return a;
    const pool = Object.keys(voice).map(Number).filter(locked).sort((x, y) => x - y); return pool.length ? pool[0] : null;
  }
  const reg = (key, id) => save.update(s => { // guardar qué bloque dio cada cosa (para el álbum)
    if (!s.unlocked.includes(id)) s.unlocked.push(id);
    const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); if (!l.prizes || typeof l.prizes !== 'object') l.prizes = {}; if (key) l.prizes[key] = id;
  });

  const w = () => host.clientWidth, h = () => host.clientHeight;
  function sparks() {
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + Math.random() * .4, d = Math.min(w(), h()) * .4 * (.6 + Math.random() * .5), s = document.createElement('div');
      s.textContent = SPARK[i % 4]; s.style.cssText = `position:absolute;left:${w() / 2}px;top:${h() / 2}px;font-size:40px;line-height:1;pointer-events:none;z-index:10`; host.append(s); nodes.add(s);
      const done = () => { s.remove(); nodes.delete(s); };
      try { s.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done); } catch { done(); }
    }
  }
  function celebrate(id) { // el icono salta en el centro y vuela a su hueco de la barra
    hotbar.add(id); try { select?.(id); } catch {} sfx('party'); sparks();
    const big = icon(atlas.image, id); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) drop-shadow(0 0 22px rgba(255,255,255,.8))';
    const nd = document.createElement('div'); nd.style.cssText = `position:absolute;left:${w() / 2}px;top:${h() / 2}px;pointer-events:none;z-index:10`; nd.append(big); host.append(nd); nodes.add(nd);
    const slot = hotbar.slot?.(id), hr = host.getBoundingClientRect(), r = slot?.getBoundingClientRect();
    const dx = r && r.width ? r.left - hr.left + r.width / 2 - w() / 2 : 0, dy = r && r.width ? r.top - hr.top + r.height / 2 - h() / 2 : h() * .4;
    const done = () => { nd.remove(); nodes.delete(nd); };
    try {
      nd.animate([{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(6deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .5 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.3)`, opacity: .9, offset: .92 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.2)`, opacity: 0 }], { duration: SHOW_MS, easing: 'ease-in-out', fill: 'forwards' }).finished.then(done, done);
      later(() => { try { slot?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 450 }); sfx('coin'); } catch {} }, SHOW_MS * .92);
    } catch { done(); }
  }
  function run() { // una fiesta cada vez
    if (busy || dead) return; const id = queue.shift(); if (id == null) return; busy = true; celebrate(id);
    later(() => { busy = false; run(); }, SHOW_MS + 150);
  }

  return {
    // kind: 'stars' | 'ducks' | 'stickers' | 'eggs' | 'treasures'; key: "duck:3" (para el álbum). Devuelve el id del bloque dado o null.
    give(kind, key) {
      try {
        if (dead) return null; const id = pick(kind); if (id == null) return null;
        reg(key, id); save.saveNow?.(); queue.push(id); run();
        if (guide) later(() => { if (!guide.first('premio', 'primer-premio', ['🎁', '🧱', '➡️', '👇']) && Math.random() < .4) guide.tell('premio-bloque', ['🧱', '✨']); }, 60); // después de la frase de la propia cosa
        return id;
      } catch { return null; }
    },
    prizeOf: key => { const p = save.get().life?.prizes; const id = p && typeof p === 'object' ? p[key] : null; return Number.isInteger(id) ? id : null; },
    pick, get pending() { return queue.length + (busy ? 1 : 0); },
    dispose() { dead = true; for (const t of timers) clearTimeout(t); timers.clear(); for (const n of nodes) n.remove(); nodes.clear(); },
  };
}
