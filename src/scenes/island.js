// Mapa de la isla: hexágonos isométricos, tres zonas tocables + candado de padres.
import { el, bigBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { sfx, say } from '../core/audio.js';
import { backdrop, tileImg } from '../core/scenery.js';

// Hexágono "pointy-top" de 240x281 px dibujado a TW px de ancho:
// paso horizontal = TW; paso vertical entre filas = 0.75 * alto del hex (277/240 * TW).
const TW = 144, TH = 281 / 240 * TW, STEP_Y = 0.75 * (277 / 240) * TW;
const COLS = 6, ROWS = 5;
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
  const wrap = el('div', { className: 'isle-wrap' });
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
    b.append(el('div', { className: 'art' }, tileImg(z.tile, TW, 0, 0), el('div', { className: 'badge', textContent: z.icon })));
    b.firstChild.firstChild.style.cssText = '';
    let busy = false;
    b.addEventListener('pointerup', () => {
      if (busy) return; busy = true;
      sfx('pop'); say(z.label); b.classList.add('pressed');
      setTimeout(() => go(z.scene), 380);
    });
    land.append(b);
  }));

  // Escala para que la isla quepa en cualquier pantalla (horizontal o vertical)
  const fit = () => {
    const s = Math.min(innerWidth * 0.96 / W, innerHeight * 0.74 / H, 1.3);
    wrap.style.width = W * s + 'px'; wrap.style.height = H * s + 'px';
    isle.style.transform = `scale(${s})`;
  };
  fit(); addEventListener('resize', fit);
  wrap.style.marginTop = '6vh';

  root.append(backdrop(), wrap, el('div', { className: 'corner tr' }, bigBtn('🔒', () => go('parents'), { cls: 'small-btn' })));
  return () => removeEventListener('resize', fit);
}
