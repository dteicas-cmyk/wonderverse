// Despedida: guarda, celebra y cierra la sesión.
import { el } from '../core/ui.js';
import { say, sfx } from '../core/audio.js';
import * as save from '../core/save.js';
import * as session from '../core/session.js';
export function mount(root, { limit } = {}) {
  session.stop(); save.saveNow(); sfx('party');
  say(limit ? 'Hoy ya hemos jugado mucho. ¡Hasta mañana!' : '¡Qué bien lo hemos pasado! ¡Hasta luego!', { icons: limit ? ['😴', '🌙', '👋'] : ['😊', '👋'], duration: 6000 });
  root.style.background = 'linear-gradient(#ffd6a5,#fdffb6)';
  root.append(el('div', { className: 'start', textContent: '🎉' }), el('div', { style: 'font-size:90px', textContent: '👋' }));
}
