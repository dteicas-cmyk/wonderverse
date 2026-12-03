// Plaza: casa de la mascota y puerta a los minijuegos.
import { el, bigBtn, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { GAMES } from '../games/index.js';

// Pequeña escena con hexágonos: plaza con fuente en el centro, casas y árboles detrás.
const PIECES = [ // [tile, ancho %, izquierda %, arriba %], de atrás hacia delante
  [10, 20, 2, 2], [12, 20, 78, 4], [11, 20, 20, -4], [13, 20, 60, -2],
  [92, 40, 30, 2],
  [125, 24, 9, 30], [127, 24, 67, 30],
];

export function mount(root) {
  const stage = el('div', { className: 'plaza-stage' });
  for (const [n, w, l, t] of PIECES) {
    const i = el('img', { src: `assets/tiles/tile${n}.png`, alt: '', draggable: false });
    i.style.cssText = `width:${w}%;left:${l}%;top:${t}%`;
    stage.append(i);
  }
  stage.append(el('div', { className: 'pet', textContent: '🥚' }));
  const row = el('div', { className: 'cards' });
  for (const g of GAMES) row.append(bigBtn(g.icon, () => go('game', { id: g.id }), { label: g.name, cls: 'card-btn' }));
  root.append(el('div', { className: 'plaza-bg' }), backBtn(() => go('island')), stage, row);
}
