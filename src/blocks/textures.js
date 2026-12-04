// Atlas de texturas dibujado por código: 4x8 tiles de 16x16 px, estilo propio (colores amables con algo de ruido).
import * as THREE from '../vendor/three/three.module.js';
export const TS = 16, N = 4, NR = 8; // N columnas, NR filas

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const hex = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const clamp = v => Math.max(0, Math.min(255, v));

// Cada pintor recibe (put(x,y,[r,g,b,a]), noisyBase, rand) y rellena su tile.
const PAINT = [
  // 0 hierba (arriba)
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x5cc044, 14)); for (let i = 0; i < 14; i++) p(r() * TS | 0, r() * TS | 0, base(0x86dd5a, 8)); for (let i = 0; i < 8; i++) p(r() * TS | 0, r() * TS | 0, base(0x3f9a35, 8)); },
  // 1 hierba (lado): tierra con borde verde irregular
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x9b6a3e, 14)); for (let x = 0; x < TS; x++) { const d = 3 + (r() * 3 | 0); for (let y = 0; y < d; y++) p(x, y, base(y < 2 ? 0x5cc044 : 0x4fae3b, 12)); } for (let i = 0; i < 10; i++) p(r() * TS | 0, 7 + (r() * 9 | 0), base(0x7c5230, 8)); },
  // 2 tierra
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x9b6a3e, 14)); for (let i = 0; i < 22; i++) p(r() * TS | 0, r() * TS | 0, base(r() < .5 ? 0x7c5230 : 0xb5834f, 6)); },
  // 3 piedra
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x9aa3ae, 12)); for (let i = 0; i < 5; i++) { let x = r() * TS | 0, y = r() * TS | 0; for (let k = 0; k < 5; k++) { p(x, y, base(0x768089, 6)); x = (x + (r() < .5 ? 1 : 0)) % TS; y = (y + (r() < .5 ? 1 : 0)) % TS; } } for (let i = 0; i < 10; i++) p(r() * TS | 0, r() * TS | 0, base(0xb8c0c9, 6)); },
  // 4 tronco (corte): anillos
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); p(x, y, base(d > 6.5 ? 0x7a4a26 : (Math.floor(d) % 2 ? 0xd9a566 : 0xc08a4c), 6)); } },
  // 5 tronco (lado): corteza con vetas verticales
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(x % 4 === 1 ? 0x5e3a1e : 0x7d4f2a, 8)); for (let i = 0; i < 12; i++) p(r() * TS | 0, r() * TS | 0, base(0x9a6a3c, 6)); },
  // 6 hojas
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x3fa83a, 14)); for (let i = 0; i < 26; i++) p(r() * TS | 0, r() * TS | 0, base(r() < .5 ? 0x2a8a2e : 0x63c653, 6)); },
  // 7 arena
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xf0dc95, 10)); for (let i = 0; i < 16; i++) p(r() * TS | 0, r() * TS | 0, base(r() < .5 ? 0xd9c27a : 0xfff0b8, 5)); },
  // 8 agua (semitransparente: alfa en el propio tile)
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, [...base(0x3a9fe6, 8), 200]); for (let i = 0; i < 4; i++) { const x = r() * 13 | 0, y = r() * TS | 0; for (let k = 0; k < 3; k++) p(x + k, y, [...base(0x6cc0f4, 4), 205]); } },
  // 9 tablón
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(y % 4 === 3 ? 0xa8743a : 0xdba961, 8)); for (let y = 0; y < TS; y += 8) { p(2, y + 1, base(0x7a4e22, 0)); p(13, y + 1, base(0x7a4e22, 0)); } },
  // 10 ladrillo
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const row = y >> 2, off = row % 2 ? 4 : 0; const mortar = y % 4 === 3 || (x + off) % 8 === 7; p(x, y, base(mortar ? 0xe3d6c2 : 0xc9573f, mortar ? 4 : 10)); } },
  // 11 cristal
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const edge = x === 0 || y === 0 || x === 15 || y === 15; p(x, y, edge ? [235, 250, 255, 255] : [200, 235, 250, 70]); } for (let k = 0; k < 5; k++) { p(3 + k, 9 - k, [255, 255, 255, 190]); p(4 + k, 9 - k, [255, 255, 255, 120]); } },
  // 12 flor roja (fondo transparente)
  (p, base) => { const G = 0x3f9a35; for (let y = 8; y < 16; y++) p(7, y, base(G, 6)), p(8, y, base(G, 6)); p(5, 12, base(G, 0)); p(6, 11, base(G, 0)); p(10, 11, base(G, 0)); p(9, 12, base(G, 0)); for (const [x, y] of [[7, 3], [8, 3], [6, 4], [9, 4], [6, 5], [9, 5], [7, 6], [8, 6], [7, 4], [8, 4]]) p(x, y, base(0xf0507a, 6)); p(7, 5, base(0xffe066, 0)); p(8, 5, base(0xffe066, 0)); },
  // 13 bloque de luz
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); p(x, y, base(d > 6.5 ? 0xd9962c : d > 4.5 ? 0xffc83d : d > 2.5 ? 0xffe27a : 0xfffbd0, 4)); } },
  // 14 flor amarilla
  (p, base) => { const G = 0x3f9a35; for (let y = 8; y < 16; y++) p(7, y, base(G, 6)), p(8, y, base(G, 6)); p(6, 12, base(G, 0)); p(9, 11, base(G, 0)); for (const [x, y] of [[7, 3], [8, 3], [6, 4], [9, 4], [6, 5], [9, 5], [7, 6], [8, 6], [7, 4], [8, 4]]) p(x, y, base(0xffd23f, 6)); p(7, 5, base(0xe0662a, 0)); p(8, 5, base(0xe0662a, 0)); },
  // 15 caramelo: rayas diagonales rosa y blanco
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(((x + y) >> 2) % 2 ? 0xff7fae : 0xfff4f8, 4)); for (let k = 0; k < TS; k++) { p(k, 0, base(0xe8508a, 0)); p(k, 15, base(0xe8508a, 0)); p(0, k, base(0xe8508a, 0)); p(15, k, base(0xe8508a, 0)); } },
  // 16 hongo (arriba): rojo con lunares blancos
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xd8312f, 8)); for (const [cx, cy, r] of [[4, 4, 2], [11, 5, 2.4], [6, 11, 2.4], [13, 12, 1.8], [1, 13, 1.5]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= r * r) p(cx + x, cy + y, base(0xfff6e8, 0)); },
  // 17 hongo (lados): tallo crema con la tapa roja arriba
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(y < 6 ? 0xd8312f : 0xf3e6c8, 8)); for (const [x, y] of [[3, 2], [10, 3], [7, 1], [14, 2]]) { p(x, y, base(0xfff6e8, 0)); p(x + 1, y, base(0xfff6e8, 0)); p(x, y + 1, base(0xfff6e8, 0)); } for (let i = 0; i < 10; i++) p(r() * TS | 0, 7 + (r() * 9 | 0), base(0xd9c8a4, 4)); },
  // 18 nácar: degradado perlado rosa-celeste-lila
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const t = (Math.sin((x + y) * .5) + Math.sin(x * .7 - y * .3) + 2) / 4; const c = t < .33 ? 0xfde4ee : t < .66 ? 0xe4f1ff : 0xf0e6ff; p(x, y, base(c, 5)); } for (let i = 0; i < 8; i++) p(r() * TS | 0, r() * TS | 0, [255, 255, 255]); },
  // 19 cristal mágico: facetas moradas con brillo
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); p(x, y, base(d > 11 ? 0x5a2aa8 : d > 7 ? 0x8a4fe0 : d > 3.5 ? 0xb888ff : 0xeedcff, 5)); } for (let k = 0; k < 4; k++) p(5 + k, 4 + k, [255, 255, 255]); p(11, 5, [255, 255, 255]); p(12, 4, [255, 255, 255]); p(4, 11, [255, 255, 255]); },
  // 20 tejado rojo: tejas en filas escalonadas
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const row = y >> 2, off = row % 2 ? 4 : 0, edge = y % 4 === 3 || (x + off) % 8 === 7; p(x, y, base(edge ? 0x9c3126 : (y % 4 === 0 ? 0xe86a52 : 0xd24b3a), 6)); } },
  // 21 baldosa: ajedrez crema y turquesa
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const edge = x % 8 === 0 || y % 8 === 0; p(x, y, base(edge ? 0xb9b09a : ((x >> 3) + (y >> 3)) % 2 ? 0x4fc3b5 : 0xfff1d0, 4)); } },
  // 22 farol: marco oscuro con luz amarilla dentro
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), bar = x === 7 || x === 8 || y === 7 || y === 8; p(x, y, base(d > 6.5 ? 0x4a3a2a : d > 5 ? 0x7a5a38 : bar ? 0xe0a020 : d > 2.5 ? 0xffd75a : 0xfffbd0, 5)); } },
  // 23 queso: amarillo con agujeros
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xffd24a, 8)); for (const [cx, cy, rr] of [[4, 4, 2.4], [11, 6, 1.8], [6, 11, 2.2], [13, 13, 1.6], [2, 13, 1.4]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= rr * rr) p(cx + x, cy + y, base(0xe0a21f, 4)); for (let k = 0; k < TS; k++) { p(k, 0, base(0xf2b92e, 0)); p(0, k, base(0xf2b92e, 0)); } },
  // 24 hielo: azul clarito semitransparente con vetas blancas
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, [...base(0xa9e3ff, 8), 185]); for (let k = 0; k < 7; k++) { p(2 + k, 12 - k, [255, 255, 255, 235]); p(3 + k, 12 - k, [235, 250, 255, 220]); } for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, [255, 255, 255, 230]); for (let k = 0; k < TS; k++) { p(k, 0, [225, 248, 255, 245]); p(k, 15, [225, 248, 255, 245]); p(0, k, [225, 248, 255, 245]); p(15, k, [225, 248, 255, 245]); } },
  // 25 seta: morado con lunares crema
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x9a5fd0, 8)); for (const [cx, cy, rr] of [[4, 4, 2.2], [11, 5, 2.6], [6, 11, 2.6], [13, 12, 1.8], [1, 13, 1.5]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= rr * rr) p(cx + x, cy + y, base(0xfff0d6, 4)); },
];

export function createAtlas() {
  const cv = document.createElement('canvas');
  cv.width = TS * N; cv.height = TS * NR;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(TS * N, TS * NR);
  PAINT.forEach((paint, t) => {
    const ox = (t % N) * TS, oy = (t / N | 0) * TS, r = rng(1234 + t * 77);
    const put = (x, y, c) => { x = (x + TS) % TS; y = (y + TS) % TS; const i = ((oy + y) * TS * N + ox + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = c[3] ?? 255; };
    const base = (c, n) => { const [R, G, B] = hex(c), k = (r() - .5) * 2 * n; return [clamp(R + k), clamp(G + k), clamp(B + k)]; };
    paint(put, base, r);
  });
  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(cv);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.premultiplyAlpha = false;
  return texture;
}

// Rectángulo de UV de un tile (con un pelín de margen para que no se cuele el vecino).
export function tileUV(t, tx, ty) { // tx,ty en 0..1 dentro del tile (ty hacia arriba)
  const e = 0.02;
  return [((t % N) + e + tx * (1 - 2 * e)) / N, 1 - ((t / N | 0) + 1) / NR + (e + ty * (1 - 2 * e)) / NR];
}
