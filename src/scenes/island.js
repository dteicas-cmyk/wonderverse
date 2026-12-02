// Mapa de la isla: tres zonas + candado de padres.
import { el, bigBtn } from '../core/ui.js';
import { go } from '../core/router.js';

const ZONES = [
  { scene: 'plaza',  icon: '🏠', label: 'La plaza',   x: 50, y: 50 },
  { scene: 'garden', icon: '🌳', label: 'El jardín',  x: 24, y: 38 },
  { scene: 'build',  icon: '🧱', label: 'A construir', x: 76, y: 62 },
];

export function mount(root) {
  const island = el('div', { className: 'island' });
  for (const z of ZONES) {
    const wrap = el('div', { className: 'zone' }, bigBtn(z.icon, () => go(z.scene), { label: z.label }));
    wrap.style.left = z.x + '%'; wrap.style.top = z.y + '%';
    island.append(wrap);
  }
  root.append(island, el('div', { className: 'corner tr' }, bigBtn('🔒', () => go('parents'), { cls: 'small-btn' })));
}
