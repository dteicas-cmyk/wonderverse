// A los 20 minutos la mascota propone descansar. El niño puede seguir un poco.
import { el, bigBtn } from '../core/ui.js';
import { say } from '../core/audio.js';
import { go } from '../core/router.js';
export function mount(root) {
  say('¡Estoy un poco cansado! ¿Descansamos?', { icons: ['😴', '💤', '❓'], duration: 6000, line: ['menta', 'cansado'] });
  root.append(el('div', { className: 'start', textContent: '😴' }),
    el('div', { style: 'display:flex;gap:40px;margin-top:30px' },
      bigBtn('🛏️', () => go('goodbye'), { label: 'Descansar' }),
      bigBtn('🏝️', () => go('island'), { label: 'Un poquito más' })));
}
