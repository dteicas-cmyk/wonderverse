// Pantalla de padres, protegida por una multiplicación sencilla para adultos.
import { el, bigBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import * as save from '../core/save.js';
import * as session from '../core/session.js';
import { applyAccess } from '../core/access.js';

// Botones de 3 pasos (p. ej. sin sonido / bajo / normal) que marcan el valor actual.
function stepRow(label, key, steps, get, set) {
  const cur = () => get ? get(save.get().settings) : (save.get().settings[key] ?? 0);
  const isOn = (v) => Math.abs(cur() - v) < 0.01;
  const paint = () => steps.forEach(([, v], i) => { const on = isOn(v); btns[i].style.background = on ? '#2b2d42' : '#fff'; btns[i].style.color = on ? '#fff' : '#2b2d42'; });
  const btns = steps.map(([name, v]) => el('button', { textContent: name, onclick: () => { save.update(x => { if (set) set(x.settings, v); else x.settings[key] = v; }); paint(); } }));
  paint();
  return el('p', {}, label + ': ', ...btns);
}

// Casilla de ajuste de accesibilidad (se aplica al momento).
function toggle(text, key) {
  const box = el('input', { type: 'checkbox', checked: !!save.get().settings[key], style: 'width:28px;height:28px;vertical-align:middle;margin-right:10px' });
  box.onchange = () => { save.update(x => { x.settings[key] = box.checked; }); applyAccess(); };
  return el('p', {}, el('label', {}, box, text));
}

export function mount(root) {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4), ok = a * b;
  const opts = [ok, ok + a, ok - b, ok + 1].sort(() => Math.random() - 0.5);
  const gate = el('div', { className: 'gate' }, el('div', { className: 'q', textContent: `${a} × ${b}` }));
  for (const o of opts) gate.append(bigBtn(String(o), () => (o === ok ? panel(root) : go('island'))));
  root.append(gate);
}

function panel(root) {
  const s = save.get();
  save.prepareBackup(); // la copia incluye los mundos (IndexedDB): se prepara ya
  root.replaceChildren();
  root.className = 'scene parents';
  const limit = el('select');
  for (const m of [15, 20, 30, 45, 60, 90, 120, 9999]) limit.append(el('option', { value: m, textContent: m === 9999 ? 'Sin límite' : `${m} min`, selected: m === s.settings.dailyLimitMin }));
  limit.onchange = () => save.update(x => { x.settings.dailyLimitMin = +limit.value; });
  const easy = el('input', { type: 'checkbox', checked: !!s.settings.easy, style: 'width:28px;height:28px;vertical-align:middle;margin-right:10px' });
  easy.onchange = () => save.update(x => { x.settings.easy = easy.checked; });
  const file = el('input', { type: 'file', accept: 'application/json,.json', style: 'display:none' });
  file.onchange = async () => { try { await save.importBackup(file.files[0]); alert('Copia recuperada'); } catch { alert('Ese archivo no es una copia válida'); } };
  root.append(
    el('h1', { textContent: 'Zona de padres' }),
    el('p', { textContent: `Tiempo jugado hoy: ${session.playedToday()} min` }),
    el('p', {}, 'Límite diario: ', limit, ' ', el('button', { textContent: '➕ 30 min más hoy', onclick: (e) => { session.addToday(30); e.target.textContent = '✔️ 30 min más hoy'; } })),
    el('p', {}, el('label', {}, easy, 'Modo fácil: carreras más lentas, puente de ayuda tras 1 caída, monstruos más pequeños y lentos, encargos pequeños y objetos del jardín siempre señalados')),
    el('h2', { textContent: 'Sonido y voz' }),
    stepRow('Sonidos', 'volume', [['🔇 Sin sonido', 0], ['🔉 Bajo', 0.4], ['🔊 Normal', 0.8]]),
    stepRow('Voz (apagada por defecto; los dibujos y bocadillos la sustituyen)', 'voiceVol', [['🔇 Sin voz', 0], ['🔉 Bajo', 0.45], ['🔊 Normal', 1]], s => (s.voice ? s.voiceVol : 0), (s, v) => { s.voice = v > 0; if (v > 0) s.voiceVol = v; }),
    stepRow('Voces de personajes (grabadas)', 'charVoiceVol', [['🔇 Sin voces', 0], ['🔉 Bajo', 0.45], ['🔊 Normal', 1]]),
    el('h2', { textContent: 'Accesibilidad' }),
    toggle('Alto contraste: contornos más gruesos y oscuros, sombras más marcadas', 'contrast'),
    toggle('Ayuda para daltonismo: cada color del robotito lleva también una forma', 'colorblind'),
    toggle('Movimiento reducido: sin animaciones de fondo, rebotes ni giros', 'calm'),
    el('p', { textContent: 'Safari puede borrar los datos si la app no se usa en semanas. Guarda una copia de vez en cuando.' }),
    el('div', {},
      el('button', { textContent: '💾 Guardar copia', onclick: () => save.exportBackup() }),
      el('button', { textContent: '📂 Recuperar copia', onclick: () => file.click() }),
      el('button', { textContent: '🗑️ Borrar partida', onclick: async () => { if (confirm('¿Borrar toda la partida?')) { await save.resetAll(); alert('Partida borrada'); } } }),
      file),
    el('div', { style: 'margin-top:30px' }, el('button', { textContent: '← Volver al juego', onclick: () => go('start') })),
  );
}
