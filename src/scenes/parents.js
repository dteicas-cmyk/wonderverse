// Pantalla de padres, protegida por una multiplicación sencilla para adultos.
import { el, bigBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import * as save from '../core/save.js';
import * as session from '../core/session.js';

export function mount(root) {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4), ok = a * b;
  const opts = [ok, ok + a, ok - b, ok + 1].sort(() => Math.random() - 0.5);
  const gate = el('div', { className: 'gate' }, el('div', { className: 'q', textContent: `${a} × ${b}` }));
  for (const o of opts) gate.append(bigBtn(String(o), () => (o === ok ? panel(root) : go('island'))));
  root.append(gate);
}

function panel(root) {
  const s = save.get();
  root.replaceChildren();
  root.className = 'scene parents';
  const limit = el('select');
  for (const m of [15, 20, 30, 45, 60]) limit.append(el('option', { value: m, textContent: `${m} min`, selected: m === s.settings.dailyLimitMin }));
  limit.onchange = () => save.update(x => { x.settings.dailyLimitMin = +limit.value; });
  const easy = el('input', { type: 'checkbox', checked: !!s.settings.easy, style: 'width:28px;height:28px;vertical-align:middle;margin-right:10px' });
  easy.onchange = () => save.update(x => { x.settings.easy = easy.checked; });
  const file = el('input', { type: 'file', accept: 'application/json,.json', style: 'display:none' });
  file.onchange = async () => { try { await save.importBackup(file.files[0]); alert('Copia recuperada'); } catch { alert('Ese archivo no es una copia válida'); } };
  root.append(
    el('h1', { textContent: 'Zona de padres' }),
    el('p', { textContent: `Tiempo jugado hoy: ${session.playedToday()} min` }),
    el('p', {}, 'Límite diario: ', limit),
    el('p', {}, el('label', {}, easy, 'Modo fácil: carreras más lentas, puente de ayuda tras 1 caída, monstruos más pequeños y lentos, encargos pequeños y objetos del jardín siempre señalados')),
    el('p', { textContent: 'Safari puede borrar los datos si la app no se usa en semanas. Guarda una copia de vez en cuando.' }),
    el('div', {},
      el('button', { textContent: '💾 Guardar copia', onclick: () => save.exportBackup() }),
      el('button', { textContent: '📂 Recuperar copia', onclick: () => file.click() }),
      el('button', { textContent: '🗑️ Borrar partida', onclick: () => { if (confirm('¿Borrar toda la partida?')) { save.resetAll(); alert('Partida borrada'); } } }),
      file),
    el('div', { style: 'margin-top:30px' }, el('button', { textContent: '← Volver al juego', onclick: () => go('island') })),
  );
}
