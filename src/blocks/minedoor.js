// La entrada de la mina en la ciudad: una vagoneta parada en su vía delante de la boca. Al acercarse sale un ▶️ sobre ella:
// se toca, o se espera ~1,5 s, y la pantalla se oscurece y se entra en el mundo 'mine'. Solo dibujos; nada que quitar ni nada que fallar.
import * as THREE from '../vendor/three/three.module.js';
import { go } from '../core/router.js';
import { MINE_DOOR as D } from './city.js';
import { createTrack, createCart } from './rails.js';

const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';

export function createMineDoor({ scene, camera, player, host, save, sfx }) {
  const v3 = new THREE.Vector3(), objs = [], timers = new Set();
  let dead = false, leaving = false, on = false, dwell = 0, zm = 0;
  const track = createTrack([[D.cx, D.y + .12, D.rail0], [D.cx, D.y + .12, D.rail1]], { bed: false, every: .9 }); scene.add(track); objs.push(track);
  const cart = createCart({ ore: true }); cart.position.set(D.cart.x, D.y + .12, D.cart.z); cart.rotation.y = 0; scene.add(cart); objs.push(cart); // mira al norte (a la boca)
  const fade = document.createElement('div'); fade.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:13;transition:opacity .4s'; host.append(fade);
  const btn = document.createElement('button'); btn.setAttribute('aria-label', 'Entrar a la mina');
  btn.style.cssText = `position:absolute;left:0;top:0;z-index:7;display:none;align-items:center;padding:6px 20px;border-radius:60px;border:5px solid #e0a41a;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 0 18px rgba(255,200,60,.65),0 8px 14px rgba(0,0,0,.4);touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:${FONT}`;
  btn.innerHTML = '<span style="font-size:76px;line-height:1;pointer-events:none">▶️</span>'; host.append(btn);
  let pulse = null; try { pulse = btn.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' }); } catch {}
  function enter() {
    if (leaving || dead) return; leaving = true; sfx('dooropen'); fade.style.opacity = 1; btn.style.display = 'none';
    const t = setTimeout(() => { timers.delete(t); save.saveNow?.(); go('build', { world: 'mine' }); }, 480); timers.add(t);
  }
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); enter(); });
  for (const ev of ['touchstart', 'mousedown']) btn.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  return {
    update(dt, busy) { // busy: telón, juego o vehículo en marcha → sin burbuja
      const near = !busy && !leaving && Math.hypot(player.x - D.cart.x, player.z - D.cart.z) < 1.8 && Math.abs(player.y - D.y) < 2;
      if (near) {
        v3.set(D.cart.x, D.y + 2.1, D.cart.z).project(camera);
        if (v3.z < 1) {
          if (!zm) zm = parseFloat(getComputedStyle(btn).zoom) || 1; // los botones del HUD llevan zoom: se divide la posición
          btn.style.left = (v3.x * .5 + .5) * host.clientWidth / zm + 'px'; btn.style.top = (1 - (v3.y * .5 + .5)) * host.clientHeight / zm + 'px';
          if (!on) { on = true; btn.style.display = 'flex'; sfx('pop'); }
        } else { btn.style.display = 'none'; on = false; }
        dwell += dt; if (dwell > 1.5) enter();
      } else { dwell = 0; if (on) { on = false; btn.style.display = 'none'; } }
    },
    debug: { door: D, enter, get near() { return on; } },
    dispose() {
      dead = true; for (const t of timers) clearTimeout(t); timers.clear(); try { pulse?.cancel(); } catch {}
      btn.remove(); fade.remove(); for (const o of objs) { scene.remove(o); o.dispose?.(); }
    },
  };
}
