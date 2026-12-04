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

// Disquete pequeñito (dibujado, sin texto) que aparece un momento en la esquina al guardar: tranquilidad para los padres.
const DISK = '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M9 5h25l9 9v26a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="#3d7bd9" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><rect x="14" y="7" width="17" height="11" rx="1.5" fill="#dfe8f5"/><rect x="25" y="9" width="4" height="7" rx="1" fill="#3d7bd9"/><rect x="12" y="25" width="25" height="15" rx="2" fill="#fff"/><path d="M16 30h17M16 35h12" stroke="#b9c8de" stroke-width="2.5" stroke-linecap="round"/></svg>';
export function saveBadge(parent) {
  const n = el('div', { className: 'wv-saved', innerHTML: DISK });
  n.setAttribute('aria-hidden', 'true'); parent.append(n);
  let t = 0;
  return {
    el: n,
    flash() { n.classList.add('on'); clearTimeout(t); t = setTimeout(() => n.classList.remove('on'), 1100); },
    remove() { clearTimeout(t); n.remove(); },
  };
}
