// Temas de planeta: colores, cielo, suelo y decoración. Cada pista (COURSES) apunta a un tema por su id.
// Para un planeta nuevo: añadir aquí un tema (y su textura de suelo) y una pista en track.js con theme: '<id>'.
import { friendSvg } from './friend.js';

export const THEMES = {
  test: { bg: 0x070a26, fog: [0x1a1445, 48, 150], sky: {}, ground: null, rim: [0x45e6ff, 0xff6fb5], decor: 'rocks' },
  cheese: {
    bg: 0x0a1040, fog: [0x16205a, 55, 170],
    sky: { lo: 0x2a3a80, hi: 0x050818, planet: 'earth', blobs: [[-.55, .15, -.8, 0x4f7bff, .5, .5], [.6, .3, -.75, 0x2fd6e0, .4, .45], [.1, .55, -.8, 0x8a5cff, .4, .5], [.7, .1, .6, 0xff8a5c, .3, .3]] },
    ground: { kind: 'cheese', base: '#ffd447', light: '#ffe98a', hole: '#d9961c', holeIn: '#b9780f', cell: 4 },
    rim: [0xe8891f, 0xfff0a8], decor: 'cheese',
  },
};

// Textura de queso: amarillo con agujeros redondos. Se repite cada `cell` metros. Dibujada por código (nada externo).
export function groundTexture(THREE, g) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = g.base; x.fillRect(0, 0, 256, 256);
  let s = 5; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 70; i++) { x.fillStyle = rnd() < .5 ? g.light : g.base; x.globalAlpha = .35; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 10 + rnd() * 22, 0, 6.3); x.fill(); }
  x.globalAlpha = 1;
  const holes = [[50, 60, 24], [170, 40, 16], [200, 150, 28], [80, 180, 18], [130, 110, 11], [20, 215, 12], [235, 232, 14]];
  for (const [hx, hy, r] of holes) {
    for (const [ox, oy] of [[0, 0], [-256, 0], [256, 0], [0, -256], [0, 256]]) { // se repite sin cortes en los bordes
      const X = hx + ox, Y = hy + oy; if (X < -r || X > 256 + r || Y < -r || Y > 256 + r) continue;
      x.fillStyle = g.hole; x.beginPath(); x.arc(X, Y, r, 0, 6.3); x.fill();
      x.fillStyle = g.holeIn; x.beginPath(); x.arc(X + r * .12, Y + r * .16, r * .78, 0, 6.3); x.fill();
      x.fillStyle = g.light; x.globalAlpha = .55; x.beginPath(); x.arc(X - r * .35, Y - r * .45, r * .18, 0, 6.3); x.fill(); x.globalAlpha = 1;
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// Planetas de la selección del garaje (solo iconos y voz).
export const PLANETS = [
  { id: 'cheese', course: 'cheese', icon: '🧀', bg: 'linear-gradient(#ffe27a,#ffb82e)', voice: '¡La luna de queso!', friend: true },
  { id: 'ice', icon: '🧊', bg: 'linear-gradient(#bfeaff,#6fb8f0)', voice: '¡Pronto!', locked: true },
  { id: 'mush', icon: '🍄', bg: 'linear-gradient(#ffb3b3,#e86a6a)', voice: '¡Pronto!', locked: true },
];
export { friendSvg };
