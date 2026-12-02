// Zona de construcción: 12 bloques, deshacer/rehacer — pendiente (ver docs/PLAN.md).
import { el, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
export function mount(root) {
  root.style.background = '#e8d3a8';
  root.append(backBtn(() => go('island')), el('div', { className: 'start', textContent: '🧱' }));
}
