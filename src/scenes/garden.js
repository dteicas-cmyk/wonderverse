// Jardín: explorar y recoger materiales — pendiente (ver docs/PLAN.md).
import { el, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
export function mount(root) {
  root.style.background = '#a8e08a';
  root.append(backBtn(() => go('island')), el('div', { className: 'start', textContent: '🌳' }));
}
