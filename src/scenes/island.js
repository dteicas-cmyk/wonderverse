// Mapa de la isla: hexágonos isométricos, tres zonas tocables + candado de padres.
import { el, bigBtn, pointArrow, pointIdle } from '../core/ui.js';
import { go } from '../core/router.js';
import { sfx, say } from '../core/audio.js';
import { backdrop, tileImg } from '../core/scenery.js';
import * as save from '../core/save.js';
import { friendSvg } from '../race/friend.js';
import { petSVG, eggSVG, formFor } from '../core/pet.js';

// Cohete dibujado con código (SVG): cuerpo crema, nariz roja, ventana azul, aletas y llama.
const ROCKET = `<svg viewBox="0 0 100 130" width="100" height="130" style="pointer-events:none;display:block;overflow:visible"><g class="flame"><path d="M36 100Q50 150 64 100Z" fill="#ff9a1f"/><path d="M42 100Q50 132 58 100Z" fill="#ffe27a"/></g><path d="M30 78 8 108 8 92 20 62Z" fill="#e84a6a"/><path d="M70 78 92 108 92 92 80 62Z" fill="#e84a6a"/><path d="M50 4C72 22 76 60 72 102L28 102C24 60 28 22 50 4Z" fill="#fffdf6" stroke="#e3c996" stroke-width="3"/><path d="M50 4C60 12 67 24 70 36L30 36C33 24 40 12 50 4Z" fill="#ff5f7e"/><circle cx="50" cy="62" r="13" fill="#5aa8f0" stroke="#fff" stroke-width="5"/><circle cx="46" cy="58" r="4" fill="#fff" opacity=".8"/><rect x="28" y="92" width="44" height="10" rx="4" fill="#9aa7cf"/></svg>`;

// Hexágono "pointy-top" de 240x281 px dibujado a TW px de ancho:
// paso horizontal = TW; paso vertical entre filas = 0.75 * alto del hex (277/240 * TW).
const TW = 144, TH = 281 / 240 * TW, STEP_Y = 0.75 * (277 / 240) * TW;
const COLS = 6, ROWS = 5; let hintIdx = 0;
const W = COLS * TW + TW / 2, H = (ROWS - 1) * STEP_Y + TH;

// Mapa por filas (las impares van desplazadas media casilla). 0 = mar. Letras = zonas.
const MAP = [
  [0,  7, 11,  7, 'R', 0],
  [7, 10, 'G', 13,  7,  0],
  [7, 14,  5, 'P', 12,  7],
  [0,  7, 125, 15, 'B', 7],
  [0,  0,  7, 49,  7,  0],
];
const ZONES = {
  P: { scene: 'plaza',  icon: '🏠', label: 'La plaza',    tile: 157, l: 0 },
  G: { scene: 'garden', icon: '🌳', label: 'El jardín',   tile: 126, l: -1 },
  B: { scene: 'build',  icon: '🧱', label: 'A construir', tile: 141, l: -2 },
  R: { scene: 'race',   icon: '🚀', label: 'El cohete',   tile: 49,  l: -3 },
};

export function mount(root) {
  const wrap = el('div', { className: 'isle-wrap' }), zoneBtns = {};
  const isle = el('div', { className: 'isle' });
  const shade = el('div', { className: 'shade' }), foam = el('div', { className: 'foam' }), land = el('div');
  isle.append(shade, foam, land);
  wrap.append(isle);

  MAP.forEach((row, r) => row.forEach((cell, c) => {
    if (!cell) return;
    const x = c * TW + (r % 2 ? TW / 2 : 0), y = r * STEP_Y;
    const z = ZONES[cell];
    shade.append(tileImg(z ? z.tile : cell, TW, x, y + 14));
    foam.append(tileImg(z ? z.tile : cell, TW * 1.16, x - TW * 0.08, y - TH * 0.08));
    if (!z) return land.append(tileImg(cell, TW, x, y));
    // Zona: botón con todo el hexágono como área de toque
    const b = el('button', { className: 'zone', ariaLabel: z.label });
    b.style.cssText = `left:${x - TW * 0.05}px;top:${y - TH * 0.1}px;width:${TW * 1.1}px;height:${TH * 1.1}px;--l:${z.l}s;z-index:${5 + r}`;
    const isRocket = z.scene === 'race';
    const badge = isRocket ? el('div', { className: 'rocket', innerHTML: ROCKET }) : el('div', { className: 'badge', textContent: z.icon });
    if (isRocket) { // amiguitos rescatados: caritas pequeñas junto al cohete
      const fr = save.get().race?.friends || {};
      ['cheese', 'ice', 'mush'].filter(k => fr[k]).forEach((k, i) => badge.append(el('div', { className: 'rfriend', innerHTML: friendSvg(34, k), style: `left:${i % 2 ? 112 : -22}px;top:${72 + Math.floor(i / 2) * 36 + (i % 2) * 6}px` })));
    }
    b.append(el('div', { className: 'art' }, tileImg(z.tile, TW, 0, 0), badge));
    b.firstChild.firstChild.style.cssText = '';
    let busy = false;
    b.addEventListener('pointerup', () => {
      if (busy) return; busy = true;
      sfx('pop'); say(z.label);
      if (isRocket) { // el cohete tiembla y despega (~1 s) antes de ir al garaje
        const rk = badge.firstChild, art = b.firstChild; art.style.animation = 'none'; art.style.zIndex = 30;
        rk.animate?.([{ transform: 'translate(0,0)' }, { transform: 'translate(-4px,2px) rotate(-3deg)' }, { transform: 'translate(4px,-2px) rotate(3deg)' }, { transform: 'translate(-4px,2px) rotate(-3deg)' }, { transform: 'translate(4px,-2px) rotate(3deg)' }, { transform: 'translate(0,0)' }], { duration: 380 });
        rk.querySelector('.flame')?.animate?.([{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.7)' }], { duration: 160, iterations: 6, direction: 'alternate' });
        setTimeout(() => { sfx('ok'); (badge.animate?.([{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: 'translateY(-900px) scale(.6)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.5,0,1,.6)', fill: 'forwards' })); }, 380);
        setTimeout(() => go(z.scene), 1050); return;
      }
      b.classList.add('pressed');
      setTimeout(() => go(z.scene), 380);
    });
    zoneBtns[cell] = b; land.append(b);
  }));

  // Escala para que la isla quepa en cualquier pantalla (horizontal o vertical)
  const fit = () => {
    const s = Math.min(innerWidth * 0.96 / W, innerHeight * 0.74 / H, 1.3);
    wrap.style.width = W * s + 'px'; wrap.style.height = H * s + 'px';
    isle.style.transform = `scale(${s})`;
  };
  fit(); addEventListener('resize', fit);
  wrap.style.marginTop = '6vh';

  // Mascota (esquina): al tocarla, un bocadillo y una flecha que rebota sobre La plaza, donde vive.
  const p = save.get().pet, hatched = !!p?.hatched;
  const petBtn = el('button', { className: 'big-btn small-btn pet-btn', ariaLabel: 'Mascota' });
  const face = hatched ? petSVG(formFor(p), 'happy') : eggSVG(0);
  face.style.cssText = 'width:70px;height:70px;pointer-events:none;display:block'; petBtn.append(face);
  let arrow = null, arrowT = 0;
  petBtn.addEventListener('pointerup', () => {
    sfx('pop'); say('¡Vamos a la plaza!', { icons: ['🏠', '👉'], anchor: petBtn, line: ['menta', 'vamos-plaza'] });
    arrow?.remove(); clearTimeout(arrowT);
    arrow = pointArrow(zoneBtns.P, { dy: 30 }); arrowT = setTimeout(() => arrow?.remove(), 6000);
    zoneBtns.P.classList.add('hint'); setTimeout(() => zoneBtns.P?.classList.remove('hint'), 6000);
  });
  // Ayuda sin voz: la primera vez (aún sin mascota) enseguida, y luego tras ~8 s sin tocar, una manita sobre una zona.
  const ORDER = ['P', 'R', 'B', 'G']; const idle = pointIdle(() => zoneBtns[hatched ? ORDER[hintIdx++ % 4] : 'P'], { after: hatched ? 8000 : 2500, hand: true });
  root.append(backdrop(), wrap, el('div', { className: 'corner tr' }, bigBtn('🔒', () => go('parents'), { cls: 'small-btn' })), el('div', { className: 'corner bl' }, petBtn));
  return () => { removeEventListener('resize', fit); idle.cancel(); arrow?.remove(); clearTimeout(arrowT); };
}
