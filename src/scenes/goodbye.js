// Despedida: guarda, celebra y cierra la sesión.
import { el, bigBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { say, sfx } from '../core/audio.js';
import * as save from '../core/save.js';
import * as session from '../core/session.js';
export function mount(root, { limit } = {}) {
  session.stop(); save.saveNow(); sfx('party');
  say(limit ? 'Hoy ya hemos jugado mucho. ¡Hasta mañana!' : '¡Qué bien lo hemos pasado! ¡Hasta luego!', { icons: limit ? ['😴', '🌙', '👋'] : ['😊', '👋'], duration: 6000, line: ['menta', limit ? 'adios-hoy' : 'adios'] });
  root.style.background = 'linear-gradient(#ffd6a5,#fdffb6)';
  root.append(el('div', { className: 'start', textContent: limit ? '😴' : '🎉' }), el('div', { style: 'font-size:90px', textContent: limit ? '🌙 👋' : '👋' }));
  // Siempre hay salida: el candado lleva a padres (dar más tiempo) y, si no es el límite del día, ▶ vuelve a empezar.
  root.append(el('div', { className: 'corner tr' }, bigBtn('🔒', () => go('parents'), { cls: 'small-btn' })));
  if (!limit) root.append(el('div', { style: 'margin-top:30px' }, bigBtn('▶️', () => go('start'))));
}
