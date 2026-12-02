// Minijuego 'memory' — pendiente (ver docs/PLAN.md).
import { el } from '../core/ui.js';
export function mount(root, { onExit }) {
  root.append(el('div', { className: 'start', textContent: '🚧' }));
}
