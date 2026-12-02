// Tiempo de juego: aviso de descanso a los 20 min, despedida a los 30 y límite diario.
import * as save from './save.js';
const REST_AT = 20, END_AT = 30;
let minutes = 0, tick = null, handlers = {}, restShown = false;

const today = () => new Date().toISOString().slice(0, 10);
export const playedToday = () => save.get().playLog[today()] || 0;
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
