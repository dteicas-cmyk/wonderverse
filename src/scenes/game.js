// Contenedor común de minijuegos: carga el módulo, adapta dificultad y vuelve a la plaza.
import { backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import * as adapt from '../core/adapt.js';
import * as save from '../core/save.js';
import { GAMES } from '../games/index.js';

export async function mount(root, { id }) {
  const g = GAMES.find(x => x.id === id);
  const mod = await g.load();
  const stage = document.createElement('div');
  stage.style.cssText = 'position:absolute;inset:0';
  root.append(stage, backBtn(() => go('plaza')));
  const stop = mod.mount(stage, {
    level: adapt.level(id),
    onRound: success => {
      if (success) save.update(s => { s.pet.xp[id] = (s.pet.xp[id] || 0) + 1; });
      return adapt.record(id, success);
    },
    onExit: () => go('plaza'),
  });
  return stop;
}
