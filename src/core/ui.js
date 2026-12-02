// Ayudas para construir pantallas con botones grandes de iconos.
import { sfx, say } from './audio.js';

export function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  for (const k of kids) n.append(k);
  return n;
}

// Botón grande: icono + voz al tocar (opcional).
export function bigBtn(icon, onTap, { label, cls = '' } = {}) {
  const b = el('button', { className: `big-btn ${cls}`, textContent: icon, ariaLabel: label || '' });
  b.addEventListener('pointerup', () => { sfx('tap'); if (label) say(label); onTap?.(); });
  return b;
}

export function backBtn(onTap) {
  const b = bigBtn('🏝️', onTap, { label: 'Volver a la isla', cls: 'small-btn' });
  return el('div', { className: 'corner tl' }, b);
}
