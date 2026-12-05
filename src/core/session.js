// Tiempo de juego: aviso de descanso a los 20 min, despedida a los 30 y límite diario.
import * as save from './save.js';
const REST_AT = 20, END_AT = 30;
let minutes = 0, tick = null, handlers = {}, restShown = false;

const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // día local (no UTC)
export const playedToday = () => save.get().playLog[today()] || 0;
// Padres: dar más tiempo hoy (resta minutos ya jugados, nunca por debajo de 0).
export function addToday(min) { save.update(s => { s.playLog[today()] = Math.max(0, (s.playLog[today()] || 0) - min); }); minutes = Math.max(0, minutes - min); }
export function overDailyLimit() { return playedToday() >= save.get().settings.dailyLimitMin; }

export function start(on) {
  handlers = on; minutes = 0; restShown = false;
  clearInterval(tick);
  tick = setInterval(() => {
    if (document.hidden) return;
    minutes++;
    save.update(s => { s.playLog[today()] = (s.playLog[today()] || 0) + 1; });
    const end = Math.min(END_AT, save.get().settings.dailyLimitMin);
    if (minutes >= end || overDailyLimit()) { clearInterval(tick); handlers.goodbye?.(); }
    else if (minutes >= REST_AT && !restShown) { restShown = true; handlers.rest?.(); }
  }, 60_000);
}
export function stop() { clearInterval(tick); }
