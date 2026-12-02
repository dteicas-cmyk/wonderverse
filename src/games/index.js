// Registro de minijuegos. Cada uno vive en su propio archivo y exporta:
//   export const meta = { id, icon, name, skill }
//   export function mount(root, { level, onRound, onExit }) -> función de limpieza
// onRound(success) informa de cada ronda para adaptar la dificultad y dar experiencia a la mascota.
export const GAMES = [
  { id: 'memory', icon: '🃏', name: 'Encuentra la pareja', load: () => import('./memory.js') },
  { id: 'path',   icon: '✏️', name: 'Pinta el camino',     load: () => import('./path.js') },
  { id: 'count',  icon: '🍎', name: 'Ordena y cuenta',     load: () => import('./count.js') },
];
