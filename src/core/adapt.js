// Dificultad que se adapta sola: 3 fallos seguidos -> baja nivel y ayuda; 3 aciertos -> sube.
import * as save from './save.js';
const UP = 3, DOWN = 3;

export function level(gameId) { return entry(gameId).level; }

function entry(id) {
  const g = save.get().games;
  return g[id] || (g[id] = { level: 1, okStreak: 0, failStreak: 0, plays: 0 });
}

// Devuelve { level, helped } tras registrar el resultado de una ronda.
export function record(gameId, success, maxLevel = 3) {
  let helped = false;
  save.update(() => {
    const e = entry(gameId);
    e.plays++;
    if (success) { e.okStreak++; e.failStreak = 0; if (e.okStreak >= UP && e.level < maxLevel) { e.level++; e.okStreak = 0; } }
    else { e.failStreak++; e.okStreak = 0; if (e.failStreak >= DOWN) { helped = true; e.failStreak = 0; if (e.level > 1) e.level--; } }
  });
  return { level: entry(gameId).level, helped };
}

// Parámetros de carrera según el nivel adaptativo y el modo fácil (de padres).
export function raceTune() {
  const easy = !!save.get().settings.easy, lvl = level('race');
  // V1.1 (Ian está acostumbrado a jugar): normal sale a 7 m/s y llega a 12,5-14; el modo fácil conserva lo de antes (máx. 8).
  return { easy, v0: easy ? 5 : 7, acc: easy ? .3 : .6, vmax: easy ? 8 : [12.5, 13.5, 14][Math.min(3, Math.max(1, lvl)) - 1], bridgeAfter: easy ? 1 : 3 };
}
