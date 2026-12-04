// Premios de estrellas: hitos fijos (sin azar). Se dan una sola vez, al volver al garaje.
import * as save from './save.js';
import { B } from '../blocks/world.js';

export const MILESTONES = [
  { id: 'queso', at: 40, icon: '🧀', block: B.QUESO, voice: 'bloque de queso' },
  { id: 'hielo', at: 100, icon: '🧊', block: B.HIELO, voice: 'bloque de hielo' },
  { id: 'traje', at: 170, icon: '🧑‍🚀', suit: true, voice: 'traje espacial' },
  { id: 'seta', at: 240, icon: '🍄', block: B.SETA, voice: 'bloque de seta' },
];

export const totalStars = () => Object.values(save.get().race?.stars || {}).reduce((a, b) => a + (+b || 0), 0);
export const has = (id) => (save.get().rewards || []).includes(id);
export const hasSuit = () => has('traje');
export const suitOn = () => hasSuit() && save.get().pet?.suit !== false;
export const pending = () => { const t = totalStars(); return MILESTONES.filter(m => t >= m.at && !has(m.id)); };

// Da el premio (una vez) y lo deja guardado; los bloques entran en la barra de "A construir".
export function grant(m) {
  save.update(s => {
    if (!Array.isArray(s.rewards)) s.rewards = [];
    if (!s.rewards.includes(m.id)) s.rewards.push(m.id);
    if (m.block != null) { if (!Array.isArray(s.unlocked)) s.unlocked = []; if (!s.unlocked.includes(m.block)) s.unlocked.push(m.block); }
  });
}
export function setSuit(on) { save.update(s => { s.pet.suit = !!on; }); }
