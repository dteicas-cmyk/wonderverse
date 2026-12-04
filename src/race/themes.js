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
  ice: {
    bg: 0x082248, fog: [0x1a4a82, 55, 170],
    sky: { lo: 0x3f86c4, hi: 0x050f2c, planet: 'ice', blobs: [[-.55, .2, -.8, 0x7fe3ff, .5, .5], [.6, .3, -.75, 0xffffff, .3, .4], [.1, .55, -.8, 0x6f8cff, .45, .5], [.7, .1, .6, 0xa8f0ff, .35, .35]] },
    ground: { kind: 'ice', base: '#d3efff', light: '#ffffff', crack: '#8cc4ec', cell: 4 },
    rim: [0x55c8ff, 0xffffff], decor: 'ice', spring: [0x4aa3e8, 0xf4fbff, 0x9fd8ff, 0x55c8ff],
  },
  mush: {
    bg: 0x180a3a, fog: [0x3a1a6a, 55, 170],
    sky: { lo: 0x6a3a98, hi: 0x0c0524, planet: 'mush', blobs: [[-.55, .15, -.8, 0xff7ad0, .5, .5], [.6, .3, -.75, 0x6cf09a, .4, .45], [.1, .55, -.8, 0xb06cff, .5, .5], [.7, .1, .6, 0xffd36c, .3, .3]] },
    ground: { kind: 'mush', base: '#5fd06e', light: '#a8f2a0', hole: '#9158d8', holeIn: '#7442ba', cell: 4 },
    rim: [0xb06cff, 0xffa0dc], decor: 'mush', spring: [0xd8d0b8, 0xb06cff, 0xffffff, 0xff7ad0],
  },
};

// Textura de queso: amarillo con agujeros redondos. Se repite cada `cell` metros. Dibujada por código (nada externo).
export function groundTexture(THREE, g) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = g.base; x.fillRect(0, 0, 256, 256);
  let s = 5; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  if (g.kind === 'ice') { // hielo: azul claro con manchas blancas, grietas finas (dentro del cuadro) y destellos
    for (let i = 0; i < 40; i++) { x.fillStyle = rnd() < .5 ? g.light : '#b4defa'; x.globalAlpha = .35; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 12 + rnd() * 30, 0, 6.3); x.fill(); }
    x.globalAlpha = .7; x.strokeStyle = g.crack; x.lineWidth = 3; x.lineCap = 'round';
    for (let k = 0; k < 6; k++) { let px = 30 + rnd() * 196, py = 30 + rnd() * 196; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 4; j++) { px = Math.max(12, Math.min(244, px + (rnd() - .5) * 70)); py = Math.max(12, Math.min(244, py + (rnd() - .5) * 70)); x.lineTo(px, py); } x.stroke(); }
    x.globalAlpha = .95; x.fillStyle = '#fff';
    for (let k = 0; k < 14; k++) { const px = 10 + rnd() * 236, py = 10 + rnd() * 236, r = 2 + rnd() * 3; x.beginPath(); x.moveTo(px, py - r * 2); x.lineTo(px + r * .6, py - r * .6); x.lineTo(px + r * 2, py); x.lineTo(px + r * .6, py + r * .6); x.lineTo(px, py + r * 2); x.lineTo(px - r * .6, py + r * .6); x.lineTo(px - r * 2, py); x.lineTo(px - r * .6, py - r * .6); x.fill(); }
    x.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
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
// friend = tipo de amiguito (dibujo). need = planeta que hay que terminar para abrir este (sin presión: gris y "¡Pronto!").
export const PLANETS = [
  { id: 'cheese', course: 'cheese', icon: '🧀', bg: 'linear-gradient(#ffe27a,#ffb82e)', voice: '¡La luna de queso!', friend: 'cheese' },
  { id: 'ice', course: 'ice', icon: '🧊', bg: 'linear-gradient(#bfeaff,#6fb8f0)', voice: '¡El planeta de hielo!', friend: 'ice', need: 'cheese' },
  { id: 'mush', course: 'mush', icon: '🍄', bg: 'linear-gradient(#e0b3ff,#a86ae8)', voice: '¡El planeta de setas!', friend: 'mush', need: 'ice' },
];
export { friendSvg };
