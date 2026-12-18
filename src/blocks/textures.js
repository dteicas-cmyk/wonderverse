// Atlas de texturas dibujado por código: 4x24 tiles de 16x16 px, estilo propio (colores amables con algo de ruido).
import * as THREE from '../vendor/three/three.module.js';
import { PAINT_HOGAR } from './hogartex.js';
export const TS = 16, N = 4, NR = 27; // N columnas, NR filas (108 tiles; 96-99 = piso 2 de la mina, 100-106 = piso 3 y bloques de lujo, 107 = piedra agrietada)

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
  // 26 nieve (arriba): blanca con motitas azuladas
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xf4fbff, 6)); for (let i = 0; i < 18; i++) p(r() * TS | 0, r() * TS | 0, base(0xd8eaf8, 6)); for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, [255, 255, 255]); },
  // 27 nieve (lado): tierra con gorro de nieve irregular
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x9b6a3e, 14)); for (let x = 0; x < TS; x++) { const d = 4 + (r() * 3 | 0); for (let y = 0; y < d; y++) p(x, y, base(y < 3 ? 0xf4fbff : 0xdcecf8, 6)); } for (let i = 0; i < 8; i++) p(r() * TS | 0, 8 + (r() * 8 | 0), base(0x7c5230, 8)); },
  // 28 arena roja
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xd9743a, 10)); for (let i = 0; i < 16; i++) p(r() * TS | 0, r() * TS | 0, base(r() < .5 ? 0xb85a2a : 0xf09060, 5)); },
  // 29 arenisca: capas de arena prensada
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(y % 6 < 2 ? 0xd0aa62 : 0xe8c883, 6)); },
  // 30 cactus (lado): verde con rayas y pinchos claros
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(x % 4 === 0 ? 0x2c7a38 : 0x3f9a4a, 6)); for (let i = 0; i < 10; i++) p((r() * 4 | 0) * 4 + 2, r() * TS | 0, base(0xf0f0c0, 0)); },
  // 31 cactus (arriba): marco oscuro y centro claro
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); p(x, y, base(d > 6.5 ? 0x2c7a38 : d > 3.5 ? 0x3f9a4a : 0x6cc070, 6)); } for (let i = 0; i < 5; i++) p(3 + (r() * 10 | 0), 3 + (r() * 10 | 0), base(0xf0f0c0, 0)); },
  // 32 abedul (lado): corteza clara con marcas oscuras
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xe9e4d6, 6)); for (let i = 0; i < 8; i++) { const x = r() * 13 | 0, y = r() * TS | 0, w = 2 + (r() * 2 | 0); for (let k = 0; k < w; k++) p(x + k, y, base(0x3a3630, 8)); } },
  // 33 abedul (corte): anillos claros
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); p(x, y, base(d > 6.5 ? 0xe9e4d6 : (Math.floor(d) % 2 ? 0xe6cf9d : 0xd2b57a), 6)); } },
  // 34 agujas de pino
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x2c6a48, 10)); for (let i = 0; i < 24; i++) { const x = r() * 14 | 0, y = r() * TS | 0; p(x, y, base(r() < .5 ? 0x1e5236 : 0x4a8a5e, 6)); p(x + 1, y + 1, base(0x1e5236, 6)); } },
  // 35 musgo (arriba): verde azulado brillante
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x2fb8a8, 12)); for (let i = 0; i < 14; i++) p(r() * TS | 0, r() * TS | 0, base(0x7ce8d4, 8)); for (let i = 0; i < 8; i++) p(r() * TS | 0, r() * TS | 0, base(0x1f8f86, 8)); },
  // 36 musgo (lado)
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x8a5f78, 12)); for (let x = 0; x < TS; x++) { const d = 3 + (r() * 3 | 0); for (let y = 0; y < d; y++) p(x, y, base(y < 2 ? 0x2fb8a8 : 0x1f8f86, 10)); } for (let i = 0; i < 8; i++) p(r() * TS | 0, 7 + (r() * 9 | 0), base(0x6a4560, 8)); },
  // 37 tallo de seta gigante
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(x % 5 === 0 ? 0xd9c8a4 : 0xf3e6c8, 6)); for (let i = 0; i < 8; i++) p(r() * TS | 0, r() * TS | 0, base(0xc9b68e, 4)); },
  // 38 tapa turquesa con lunares
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x2cc6c0, 8)); for (const [cx, cy, rr] of [[4, 5, 2.4], [11, 4, 2], [8, 11, 2.6], [13, 12, 1.6], [2, 12, 1.5]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= rr * rr) p(cx + x, cy + y, base(0xfff6e8, 0)); },
  // 39 setita brillante (planta): sombrero celeste luminoso
  (p, base) => { for (let y = 9; y < 16; y++) { p(7, y, base(0xf3e6c8, 4)); p(8, y, base(0xf3e6c8, 4)); } for (const [y, a, b] of [[5, 6, 9], [6, 5, 10], [7, 4, 11], [8, 4, 11]]) for (let x = a; x <= b; x++) p(x, y, base(y < 7 ? 0x6af2ff : 0x38d0f0, 6)); for (const [x, y] of [[6, 6], [9, 7], [5, 8]]) p(x, y, [255, 255, 255]); },
  // 40 matorral seco (planta): ramitas pardas
  (p, base) => { const C = 0x9a7440; for (let y = 8; y < 16; y++) p(7, y, base(C, 8)); for (let k = 0; k < 6; k++) { p(7 - k, 11 - k, base(C, 8)); p(8 + k, 12 - k, base(0xc29a5a, 8)); } for (let k = 0; k < 4; k++) { p(6 - k, 8 - k, base(C, 8)); p(9 + k, 8 - k, base(0xc29a5a, 8)); } p(7, 6, base(C, 8)); p(7, 5, base(0xc29a5a, 8)); },
  // 41 palmera (tronco, lado): anillos horizontales
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(y % 3 === 0 ? 0x7d6038 : (x % 4 === 1 ? 0xa07c50 : 0xb8935f), 6)); },
  // 42 hojas de palmera: verde vivo con nervio
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x4fbf45, 12)); for (let k = 0; k < TS; k++) p(k, (k + 8) % TS, base(0x9ae070, 6)); for (let i = 0; i < 18; i++) p(r() * TS | 0, r() * TS | 0, base(0x2f9a3a, 6)); },
  // 43 concha (planta): abanico rosa en el suelo
  (p, base) => { for (const [y, a, b] of [[12, 7, 8], [13, 6, 9], [14, 5, 10]]) for (let x = a; x <= b; x++) p(x, y, base(0xffc8d8, 5)); for (const [x, y] of [[7, 13], [8, 13], [6, 14], [8, 14], [9, 14]]) p(x, y, base(0xf08aa8, 0)); p(7, 15, base(0xd96a8c, 0)); p(8, 15, base(0xd96a8c, 0)); },
  // 44 musgo morado (arriba)
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0xb06ae0, 12)); for (let i = 0; i < 14; i++) p(r() * TS | 0, r() * TS | 0, base(0xd8a8ff, 8)); for (let i = 0; i < 8; i++) p(r() * TS | 0, r() * TS | 0, base(0x7a42b0, 8)); },
  // 45 musgo morado (lado)
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x8a5f78, 12)); for (let x = 0; x < TS; x++) { const d = 3 + (r() * 3 | 0); for (let y = 0; y < d; y++) p(x, y, base(y < 2 ? 0xb06ae0 : 0x8a4ec0, 10)); } for (let i = 0; i < 8; i++) p(r() * TS | 0, 7 + (r() * 9 | 0), base(0x6a4560, 8)); },
];

// ---- Noche 1.1-6: minerales (46-49), cristal rosa (50), arcilla (51) y lanas (52-59) ----
// Mineral: piedra de base (como el tile 3) con vetas gordas y bien visibles: manchas de 2-3 px con un borde más oscuro.
function stoneBase(p, base, r) {
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x9aa3ae, 10));
  for (let i = 0; i < 4; i++) p(r() * TS | 0, r() * TS | 0, base(0x768089, 6));
}
function ore(spots, main, edge, hi) {
  return (p, base, r) => {
    stoneBase(p, base, r);
    for (const [cx, cy, w, h] of spots) {
      for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { // marco oscuro alrededor de la mancha
        if (x >= 0 && x < w && y >= 0 && y < h) continue;
        if ((x === -1 || x === w) && (y === -1 || y === h)) continue;
        p(cx + x, cy + y, base(edge, 4));
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p(cx + x, cy + y, base(main, 10));
      if (hi != null) p(cx, cy, [(hi >> 16) & 255, (hi >> 8) & 255, hi & 255]); // brillo
    }
  };
}
const SPOTS = [[2, 2, 3, 2], [9, 1, 2, 3], [5, 8, 3, 3], [11, 10, 3, 2], [1, 11, 2, 2]];
const SPOTS2 = [[3, 2, 3, 3], [10, 3, 3, 2], [2, 9, 3, 2], [8, 10, 3, 3]];
PAINT.push(
  // 46 carbón: grumos negros-azulados con brillito
  ore(SPOTS, 0x2b2d33, 0x1a1b20, 0x6d7280),
  // 47 hierro: motas beige/melocotón
  ore(SPOTS2, 0xe6b894, 0xa77a5a, 0xfff0e0),
  // 48 oro: amarillo vivo con punto blanco
  ore(SPOTS, 0xffd21f, 0xb8860b, 0xffffff),
  // 49 gema azul: diamantes cian con brillo
  (p, base, r) => {
    stoneBase(p, base, r);
    for (const [cx, cy, s] of [[4, 4, 3], [11, 5, 2], [7, 11, 3], [13, 12, 2]]) {
      for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++) {
        const d = Math.abs(x) + Math.abs(y); if (d > s) continue;
        p(cx + x, cy + y, base(d === s ? 0x1f6fd6 : d >= s - 1 ? 0x2fa8f5 : 0x6fe0ff, 6));
      }
      p(cx - 1, cy - 1, [255, 255, 255]);
    }
  },
  // 50 cristal rosa: facetas rosas con brillo (cuadrícula de rombos)
  (p, base) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const u = (x + y) % 8, v = (x - y + 16) % 8, d = Math.min(u, 8 - u, v, 8 - v);
      p(x, y, base(d === 0 ? 0xc2438a : d === 1 ? 0xf06cb6 : d === 2 ? 0xff9fd2 : 0xffc6e6, 4));
    }
    for (const [x, y] of [[3, 3], [4, 3], [3, 4], [11, 7], [12, 7], [7, 12], [8, 12]]) p(x, y, [255, 255, 255]);
  },
  // 51 arcilla: gris azulado liso con vetas suaves
  (p, base, r) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base((y + (x >> 3)) % 5 === 0 ? 0x8a9bb0 : 0xa3b3c6, 4));
    for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, base(0xb9c8d8, 3));
  },
);
// Lana: color suave con un tejido blando (cuadritos de 2 px que alternan de brillo) y rizos más claros.
const wool = (c, light, dark) => (p, base, r) => {
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base((((x >> 1) + (y >> 1)) & 1) ? c : light, 4));
  for (let i = 0; i < 7; i++) { const x = r() * 14 | 0, y = r() * 14 | 0; p(x, y, base(dark, 4)); p(x + 1, y + 1, base(dark, 4)); p(x + 1, y, base(light, 3)); }
};
PAINT.push(
  wool(0xe8453c, 0xf26f66, 0xb02e28), // 52 roja
  wool(0xff9a2e, 0xffb561, 0xcc7416), // 53 naranja
  wool(0xffd23f, 0xffe27a, 0xd1a419), // 54 amarilla
  wool(0x4cc65a, 0x78dc83, 0x2f9a3c), // 55 verde
  wool(0x3d8bff, 0x6ba8ff, 0x2565cc), // 56 azul
  wool(0x9a5cf0, 0xb88af6, 0x7439c2), // 57 morada
  wool(0xff7fb5, 0xff9fc9, 0xd45a90), // 58 rosa
  wool(0xf4f1ea, 0xffffff, 0xcfcac0), // 59 blanca
);

// ---- Noche C-1 (ciudad): asfalto (60), línea blanca (61), acera (62). Atlas de 4x20 (63-67: bloques de premio, abajo). ----
PAINT.push(
  // 60 asfalto: gris oscuro azulado con gravilla
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x4a4f5a, 7)); for (let i = 0; i < 22; i++) p(r() * TS | 0, r() * TS | 0, base(r() < .5 ? 0x5d636f : 0x3a3e48, 5)); },
  // 61 línea blanca: pintura blanca algo gastada con borde gris fino
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const e = x === 0 || y === 0 || x === 15 || y === 15; p(x, y, base(e ? 0xb9bcc2 : 0xf4f4ee, 4)); } for (let i = 0; i < 8; i++) p(1 + (r() * 14 | 0), 1 + (r() * 14 | 0), base(0xd8d8d0, 4)); },
  // 62 acera: losas gris claro con juntas
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const j = x % 8 === 0 || y % 8 === 0; p(x, y, base(j ? 0xa4a8ae : 0xd2d5da, 4)); } },
);

// ---- Premios de coleccionables (V-7): obsidiana (63), neón (64), magma (65), metal (66), ladrillo de piedra (67) ----
PAINT.push(
  // 63 obsidiana: casi negra con vetas y destellos morados
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x1b1428, 6)); for (let i = 0; i < 5; i++) { let x = r() * TS | 0, y = r() * TS | 0; for (let k = 0; k < 4; k++) { p(x, y, base(0x3a2660, 6)); x += r() < .5 ? 1 : 0; y += 1; } } for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, base(0x9a6cff, 10)); },
  // 64 neón: marco azul eléctrico que brilla sobre fondo oscuro (el bloque emite luz)
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); p(x, y, base(d > 6.5 ? 0x0c3550 : d > 5.5 ? 0x3ef2ff : d > 4.5 ? 0x1aa6d6 : d < 1.6 ? 0x3ef2ff : 0x0d2236, 3)); } },
  // 65 magma: roca oscura con grietas de lava naranja (emite luz)
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x3a2418, 8)); for (let i = 0; i < 4; i++) { let x = r() * TS | 0, y = r() * TS | 0; for (let k = 0; k < 7; k++) { p(x, y, base(k % 3 ? 0xff7a1a : 0xffc23d, 8)); x += (r() * 3 | 0) - 1; y += r() < .7 ? 1 : 0; } } for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, base(0x5a3a2a, 6)); },
  // 66 metal: placa de acero con remaches y borde
  (p, base) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const e = x === 0 || y === 0 || x === 15 || y === 15, sh = x === 1 || y === 1; p(x, y, base(e ? 0x5c6470 : sh ? 0xd8dee6 : (x + y) % 9 === 0 ? 0xb4bcc6 : 0x9aa3ae, 3)); } for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) { p(x, y, base(0xe8eef4, 0)); p(x + 1, y + 1, base(0x4a525c, 0)); } },
  // 67 ladrillo de piedra: bloques grises grandes con juntas oscuras
  (p, base, r) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const row = y >> 3, off = row % 2 ? 4 : 0, j = y % 8 === 7 || (x + off) % 8 === 7; p(x, y, base(j ? 0x5a5f66 : y % 8 === 0 ? 0xa9b0b8 : 0x8a9199, 6)); } for (let i = 0; i < 8; i++) p(r() * TS | 0, r() * TS | 0, base(0x6f757c, 6)); },
);

PAINT.push(...PAINT_HOGAR); // 68..93: puertas, cristales y muebles de la casa (V-12)

// ---- Mina (Mundo subterráneo, tanda 1): cobre (94) y esmeralda (95), sobre la misma piedra que los demás minerales ----
PAINT.push(
  // 94 cobre: motas naranja cobrizo con manchitas verdosas (óxido) y brillo
  (p, base, r) => {
    ore(SPOTS2, 0xe8863a, 0x9a4a1c, 0xffd9a8)(p, base, r);
    for (const [x, y] of [[4, 5], [11, 6], [5, 12], [12, 13], [9, 2]]) { p(x, y, base(0x4fc1a0, 8)); p(x + 1, y, base(0x3aa88a, 8)); }
  },
  // 95 esmeralda: cristales verdes con facetas y brillo (el bloque emite luz)
  (p, base, r) => {
    stoneBase(p, base, r);
    for (const [cx, cy, s] of [[4, 4, 3], [11, 6, 3], [6, 12, 2], [13, 12, 2]]) {
      for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++) {
        const d = Math.abs(x) + Math.abs(y); if (d > s) continue;
        p(cx + x, cy + y, base(d === s ? 0x0f8a3c : d >= s - 1 ? 0x1fd25a : 0x7dffa8, 6));
      }
      p(cx - 1, cy - 1, [255, 255, 255]);
    }
  },
);

// ---- Mina, piso 2 (tanda 3): amatista (96), rubí (97), cristal morado (98), geoda (99) ----
const gems = (spots, dark, mid, lite) => (p, base, r) => { // cristales con facetas sobre piedra OSCURA (el bloque emite luz: así brilla la gema y no la roca)
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x4a505c, 8));
  for (let i = 0; i < 5; i++) p(r() * TS | 0, r() * TS | 0, base(0x383d48, 5));
  for (const [cx, cy, s] of spots) {
    for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++) {
      const d = Math.abs(x) + Math.abs(y); if (d > s) continue;
      p(cx + x, cy + y, base(d === s ? dark : d >= s - 1 ? mid : lite, 6));
    }
    p(cx - 1, cy - 1, [255, 255, 255]);
  }
};
PAINT.push(
  // 96 amatista: cristales morados con brillo (el bloque emite luz)
  gems([[4, 4, 3], [11, 5, 2], [6, 11, 3], [13, 12, 2]], 0x5a1f9c, 0xa855f0, 0xe6c4ff),
  // 97 rubí: gemas rojas más pequeñas y vivas (el bloque emite luz)
  gems([[3, 4, 2], [10, 3, 3], [5, 11, 2], [12, 11, 3]], 0x8a0f24, 0xe0243e, 0xffa3b0),
  // 98 cristal morado: rombos facetados violetas con chispas (el bloque emite luz)
  (p, base) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const u = (x + y) % 8, v = (x - y + 16) % 8, d = Math.min(u, 8 - u, v, 8 - v);
      p(x, y, base(d === 0 ? 0x5b25b0 : d === 1 ? 0x8a52e8 : d === 2 ? 0xb88aff : 0xe3ccff, 4));
    }
    for (const [x, y] of [[3, 3], [4, 3], [3, 4], [11, 7], [12, 7], [7, 12], [8, 12]]) p(x, y, [255, 255, 255]);
  },
  // 99 geoda: roca oscura y redondeada, con bultos más claros y grietas
  (p, base, r) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x3b3542, 6));
    for (const [cx, cy, rr] of [[4, 4, 3.6], [11, 5, 3.2], [6, 11, 3.8], [13, 12, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y); if (d > rr) continue;
      p(cx + x, cy + y, base(d > rr - 1 ? 0x282430 : d < rr * .45 ? 0x6b6277 : 0x544c60, 5));
    }
    for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, base(0x8a5cc8, 8)); // motas moradas: promete cristal dentro
  },
);

// ---- Mina, piso 3 (tanda 4): basalto (100), lava (101), diamante (102), piedra de luna (103), suelo de diamante (104), lámpara lunar (105), rubí pulido (106) ----
PAINT.push(
  // 100 basalto: roca oscura azulada con vetitas claras y alguna chispa cálida
  (p, base, r) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x2c303c, 8));
    for (let i = 0; i < 5; i++) { let x = r() * TS | 0, y = r() * TS | 0; for (let k = 0; k < 4; k++) { p(x, y, base(0x40465a, 5)); if (r() < .5) x++; else y++; } }
    for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, base(0x1c1f28, 5));
    for (let i = 0; i < 2; i++) p(r() * TS | 0, r() * TS | 0, base(0x9a4a22, 10));
  },
  // 101 lava: naranja vivo con remolinos amarillos y costras oscuras (semitransparente solo un poco)
  (p, base, r) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const w = Math.sin(x * .7 + Math.sin(y * .5) * 2) + Math.sin(y * .8 - x * .3), c = w > 1.1 ? 0xffd23a : w > .3 ? 0xff8a1c : w > -.6 ? 0xff5a10 : 0xd23a08;
      p(x, y, [...base(c, 10), 238]);
    }
    for (let i = 0; i < 5; i++) p(r() * TS | 0, r() * TS | 0, [...base(0xfff0a0, 6), 240]);
  },
  // 102 diamante: gemas cian con brillo sobre roca oscura (el bloque emite luz)
  gems([[4, 4, 3], [11, 5, 2], [6, 11, 3], [13, 12, 2]], 0x0b7c9c, 0x2fe0ff, 0xdcffff),
  // 103 piedra de luna: bultos redondos blanco azulados, muy claros (el bloque emite luz)
  (p, base, r) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x3a4254, 6));
    for (const [cx, cy, rr] of [[5, 5, 4.4], [11, 10, 4.8], [11, 3, 2.4], [3, 12, 2.6]]) for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const d = Math.hypot(x, y); if (d > rr) continue;
      p(cx + x, cy + y, base(d > rr - 1 ? 0x8fb4e8 : d < rr * .4 ? 0xffffff : 0xd8ecff, 4));
    }
    for (const [x, y] of [[4, 4], [10, 9], [3, 11]]) p(x, y, [255, 255, 255]);
  },
  // 104 suelo de diamante: baldosas cian pulidas con bisel y destello
  (p, base) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const lx = x % 8, ly = y % 8, edge = lx === 0 || ly === 0, lit = lx === 1 || ly === 1, dark = lx === 7 || ly === 7;
      p(x, y, base(edge ? 0x0c5f78 : lit ? 0xb8fbff : dark ? 0x2aa8c8 : 0x58dcf0, 4));
    }
    for (const [x, y] of [[3, 3], [4, 3], [3, 4], [11, 11], [12, 11], [11, 12]]) p(x, y, [255, 255, 255]);
  },
  // 105 lámpara lunar: núcleo casi blanco con marco azul grisáceo (el bloque emite luz)
  (p, base) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), cross = (x === 7 || x === 8 || y === 7 || y === 8) && d > 2;
      p(x, y, base(d > 6.5 ? 0x6f86b0 : cross ? 0xa9bfe6 : d > 5 ? 0xdbe8ff : 0xffffff, 3));
    }
  },
  // 106 rubí pulido: ladrillos de gema roja con bisel claro (el bloque emite luz suave)
  (p, base) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const row = y >> 2, ox = row % 2 ? 4 : 0, lx = (x + ox) % 8, ly = y % 4, edge = lx === 0 || ly === 3, lit = ly === 0 && lx > 0;
      p(x, y, base(edge ? 0x6a0a1c : lit ? 0xff9aa8 : lx === 1 ? 0xf0455c : 0xd4203c, 5));
    }
    for (const [x, y] of [[3, 1], [11, 5], [6, 9], [14, 13]]) p(x, y, [255, 230, 235]);
  },
);

// ---- Mina, tanda 5: 107 piedra agrietada (la pared falsa): piedra clara con grietas oscuras que brillan un poquito en el fondo ----
PAINT.push(
  (p, base, r) => {
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, base(0x8d8a94, 7));
    for (let i = 0; i < 6; i++) p(r() * TS | 0, r() * TS | 0, base(0xa9a6b2, 5));
    for (const [x0, y0] of [[2, 0], [11, 3], [5, 9]]) { let x = x0, y = y0; for (let k = 0; k < 9; k++) { p(x, y, base(0x2a2833, 4)); if (k > 5 && k < 8) p(x + 1, y, base(0xffd978, 5)); if (r() < .6) y++; else x += r() < .5 ? 1 : -1; if (r() < .25) { p(x + 1, y, base(0x3a3744, 4)); } } }
    for (const [x, y] of [[7, 6], [13, 12]]) p(x, y, base(0xfff2c0, 4)); // un destello
  },
);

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
