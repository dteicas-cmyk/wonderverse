// Pantalla inicial: un toque grande desbloquea el sonido y entra en la isla.
import { bigBtn } from '../core/ui.js';
import { unlock, say } from '../core/audio.js';
import { go } from '../core/router.js';
import * as session from '../core/session.js';
import * as save from '../core/save.js';

export function mount(root) {
  const b = bigBtn('🥚', () => {
    unlock(); save.askPersistent();
    if (session.overDailyLimit()) return go('goodbye', { limit: true });
    say('¡Hola! Vamos a la isla');
    session.start({ rest: () => go('rest'), goodbye: () => go('goodbye') });
    go('island');
  }, { cls: 'start' });
  b.style.cssText = 'width:200px;height:200px;font-size:120px';
  root.append(b);
}
