// Paisaje compartido: cielo, nubes, mar con olas y gaviotas (todo dibujado con CSS/SVG).
import { el } from './ui.js';

const GULL = '<svg viewBox="0 0 34 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M2 10q7-11 15-2q8-9 15 2"/></svg>';

export function backdrop() {
  const s = el('div', { className: 'scenery' }, el('div', { className: 'sun' }));
  const cloud = (x, y, w, d) => { const c = el('div', { className: 'cloud' }); c.style.cssText = `--x:${x}%;--y:${y}%;--w:${w}px;--d:${d}s`; return c; };
  s.append(cloud(8, 6, 200, 55), cloud(48, 14, 150, 70), cloud(72, 4, 230, 62));
  for (const [x, y, d] of [[28, 10, 16], [60, 20, 21]]) {
    const g = el('div', { className: 'gull', innerHTML: GULL });
    g.style.cssText = `--x:${x}%;--y:${y}%;--d:${d}s`; s.append(g);
  }
  s.append(el('div', { className: 'waves' }), el('div', { className: 'waves b' }));
  for (let i = 0; i < 9; i++) {
    const p = el('div', { className: 'spark' });
    p.style.cssText = `--x:${(i * 37 + 11) % 95}%;--y:${38 + (i * 23) % 58}%;--d:${3 + (i % 4)}s;--l:${-i * 0.7}s`;
    s.append(p);
  }
  return s;
}

// Un hexágono Kenney (240x281): n = número de dibujo, w = ancho en px.
export function tileImg(n, w, x, y) {
  const i = el('img', { src: `assets/tiles/tile${n}.png`, alt: '', draggable: false });
  i.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
  return i;
}
