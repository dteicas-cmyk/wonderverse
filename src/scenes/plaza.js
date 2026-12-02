// Plaza: casa de la mascota y puerta a los minijuegos.
import { el, bigBtn, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { GAMES } from '../games/index.js';

export function mount(root) {
  root.style.background = 'linear-gradient(#bfe6f5,#f6e2a8)';
  const pet = el('div', { className: 'start', textContent: '🥚' });
  const row = el('div', { style: 'display:flex;gap:28px;margin-top:40px' });
  for (const g of GAMES) row.append(bigBtn(g.icon, () => go('game', { id: g.id }), { label: g.name }));
  root.append(backBtn(() => go('island')), pet, row);
}
