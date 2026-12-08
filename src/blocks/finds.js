// Hallazgos (Noche 1.1-6): la primera vez que se pica un mineral o arcilla, el bloque se desbloquea y entra en la barra con una pequeña fiesta
// (mismo estilo que el regalo de los amigos: sonido, icono grande que salta y brillitos). Solo en el mundo de casa; nunca quita nada.
import { B } from './world.js';
import { icon } from './hotbar.js';

const FINDS = new Set([B.CARBON, B.HIERRO, B.ORO, B.GEMA, B.ROSA, B.ARCILLA]);

export function createFinds({ host, atlas, save, sfx, hotbar }) {
  const timers = new Set(), nodes = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const sparks = () => {
    const w = host.clientWidth, h = host.clientHeight;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + Math.random() * .4, d = Math.min(w, h) * .4 * (.6 + Math.random() * .5), s = document.createElement('div');
      s.textContent = ['✨', '⭐', '💖', '✨'][i % 4]; s.style.cssText = `position:absolute;left:${w / 2}px;top:${h / 2}px;font-size:40px;line-height:1;pointer-events:none;z-index:9`; host.append(s); nodes.add(s);
      s.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'ease-out', fill: 'forwards' }).finished.then(() => { s.remove(); nodes.delete(s); }, () => { s.remove(); nodes.delete(s); });
    }
  };
  function celebrate(id) {
    hotbar.add(id); sfx('party');
    const big = icon(atlas.image, id); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) drop-shadow(0 0 22px rgba(255,255,255,.8))';
    const nd = document.createElement('div'); nd.style.cssText = `position:absolute;left:${host.clientWidth / 2}px;top:${host.clientHeight / 2}px;pointer-events:none;z-index:9`; nd.append(big); host.append(nd); nodes.add(nd);
    sparks();
    const done = () => { nd.remove(); nodes.delete(nd); };
    nd.animate([{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(6deg)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-10%) scale(.3)', opacity: 0 }], { duration: 2200, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done);
  }
  return {
    // Llamar con el id del bloque recién quitado.
    onRemove(id) {
      if (!FINDS.has(id) || save.get().unlocked.includes(id)) return false;
      save.update(s => { if (!s.unlocked.includes(id)) s.unlocked.push(id); });
      later(() => celebrate(id), 350);
      return true;
    },
    dispose() { for (const t of timers) clearTimeout(t); timers.clear(); for (const n of nodes) n.remove(); nodes.clear(); },
  };
}
