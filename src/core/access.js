// Ajustes de accesibilidad: alto contraste, ayuda para daltonismo y movimiento reducido.
// Son clases en <html> (hc, cb, calm) que style.css y las escenas leen.
import * as save from './save.js';

export function applyAccess() {
  let s = {};
  try { s = save.get().settings || {}; } catch {}
  const root = document.documentElement.classList;
  root.toggle('hc', !!s.contrast);
  root.toggle('cb', !!s.colorblind);
  root.toggle('calm', !!s.calm);
}
