// Pantalla inicial: un toque grande desbloquea el sonido y entra en la isla.
import { el, bigBtn } from '../core/ui.js';
import { unlock, say } from '../core/audio.js';
import { go } from '../core/router.js';
import { backdrop, tileImg } from '../core/scenery.js';
import * as session from '../core/session.js';
import * as save from '../core/save.js';

export function mount(root) {
  const b = bigBtn('🥚', () => {
    unlock(); save.askPersistent();
    if (session.overDailyLimit()) return go('goodbye', { limit: true });
    say('¡Hola! ¡Vamos a la isla!', { icons: ['👋', '🏝️'], line: ['menta', 'hola-isla'] });
    session.start({ rest: () => go('rest'), goodbye: () => go('goodbye') });
    go('island');
  }, { cls: 'egg-btn' });

  // Huevo sobre un hexágono de arena, con dos de bosque detrás
  const hero = el('div', { className: 'egg-hero' });
  const pics = el('div', { className: 'hexpic' });
  pics.append(tileImg(12, 150, 6, 110), tileImg(11, 150, 270, 100), tileImg(49, 300, 60, 150));
  pics.style.cssText = 'transform-origin:0 0;transform:scale(.97)';
  hero.append(pics, el('div', { className: 'ring' }), b);
  root.append(backdrop(), hero);
}
