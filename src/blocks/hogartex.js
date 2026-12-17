// Texturas de la casa (V-12): baldosas 68..93 del atlas, pintadas por código (estilo píxel tipo Minecraft). Las usa textures.js; los ids de baldosa están en hogar.js.
// Cada pintor recibe (put, base, rand) como los de textures.js: put(x, y, [r,g,b,a]), base(0xRRGGBB, ruido) -> [r,g,b].
const TS = 16;
const rgb = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const hsl = (h, s, l) => { const k = n => (n + h * 12) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255); };
const all = (p, fn) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, fn(x, y)); };
const box = (p, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p(x + i, y + j, c); };

// Puerta de madera: tablas verticales, dos paneles hundidos y pomo dorado. hi = mitad de arriba con ventanita.
const doorWood = hi => (p, base, r) => {
  all(p, (x, y) => base(x % 5 === 0 ? 0x6b4423 : 0x8a5a2b, 7));
  for (let y = 0; y < TS; y++) { p(0, y, base(0x4a2e16, 3)); p(15, y, base(0x4a2e16, 3)); }
  for (let x = 0; x < TS; x++) { p(x, hi ? 15 : 0, base(0x4a2e16, 3)); }
  if (hi) { // ventanita de cristal oscuro con brillo
    box(p, 3, 3, 10, 6, base(0x3a2210, 2)); box(p, 4, 4, 8, 4, base(0x1d3b66, 4));
    for (let k = 0; k < 3; k++) { p(5 + k, 7 - k, rgb(0x8fd0ff)); p(9 + k, 7 - k, rgb(0x5aa0e0)); }
    box(p, 3, 10, 10, 4, base(0x9a6a37, 5)); box(p, 4, 11, 8, 2, base(0x73461f, 5));
  } else {
    box(p, 3, 2, 10, 5, base(0x9a6a37, 5)); box(p, 4, 3, 8, 3, base(0x73461f, 5)); box(p, 3, 9, 10, 5, base(0x9a6a37, 5)); box(p, 4, 10, 8, 3, base(0x73461f, 5));
    box(p, 11, 7, 2, 2, rgb(0xffd23f)); p(11, 7, rgb(0xfff3a0)); // pomo
  }
};
// Puerta de metal oscuro: costillas horizontales, remaches y barra de neón.
const doorMetal = hi => (p, base) => {
  all(p, (x, y) => base(y % 4 === 3 ? 0x2a2f38 : 0x4a525e, 4));
  for (let y = 0; y < TS; y++) { p(0, y, base(0x20242c, 2)); p(15, y, base(0x20242c, 2)); }
  for (let x = 0; x < TS; x++) p(x, hi ? 15 : 0, base(0x20242c, 2));
  for (const [x, y] of [[2, 1], [13, 1], [2, 13], [13, 13]]) p(x, y, rgb(0x9aa3ae));
  if (hi) { box(p, 3, 3, 10, 4, base(0x14181f, 2)); box(p, 4, 4, 8, 2, base(0x1aa6d6, 4)); for (let k = 0; k < 4; k++) p(5 + k * 2, 4, rgb(0x6af2ff)); }
  else { box(p, 11, 5, 2, 6, rgb(0x14181f)); box(p, 11, 6, 2, 4, rgb(0x3ef2ff)); }
};
// Cristal con marco (el borde de 2 px se junta con los vecinos y forma el marco); alfa en el propio tile.
const pane = (col, a) => (p, base) => {
  all(p, (x, y) => { const e = x < 2 || y < 2 || x > 13 || y > 13, m = x === 7 || x === 8 || y === 7 || y === 8; return e ? [...base(0x6b4423, 6), 255] : m ? [...base(0x8a5a2b, 4), 255] : [...rgb(col), a]; });
  for (let k = 0; k < 4; k++) { p(3 + k, 6 - k, [255, 255, 255, 190]); p(9 + k, 12 - k, [255, 255, 255, 170]); }
};

export const PAINT_HOGAR = [
  doorWood(0), doorWood(1), doorMetal(0), doorMetal(1), // 68-71
  pane(0xcdeeff, 70), pane(0x3d8bff, 125), pane(0xe8453c, 125), pane(0xffc933, 125), // 72-75: ventana, azul, rojo, dorado
  // 76 manta roja de la cama: rayas y puntadas
  (p, base) => all(p, (x, y) => base(y % 5 === 0 ? 0x9c2a2a : (x + y) % 6 === 0 ? 0xdd5b5b : 0xc43b3b, 6)),
  // 77 sábana blanca
  (p, base) => { all(p, (x, y) => base(0xf3f0e8, 5)); for (let x = 0; x < TS; x++) p(x, 8, base(0xdcd8cc, 2)); },
  // 78 tela del sofá: ciruela con cuadrícula de puntadas
  (p, base) => all(p, (x, y) => base(x % 8 === 0 || y % 8 === 0 ? 0x5e1f3a : 0x8a3358, 6)),
  // 79 frente de librería: tres baldas con libros de colores
  (p, base, r) => {
    all(p, () => base(0x5a3a20, 3));
    for (let s = 0; s < 3; s++) { let x = 1; while (x < 15) { const w = 2 + (r() * 2 | 0), h = 3 + (r() * 2 | 0), c = hsl(r(), .55, .5); box(p, x, s * 5 + 5 - h, Math.min(w, 15 - x), h, base(c, 8)); p(x, s * 5 + 5 - h, rgb(hsl(0, 0, .85))); x += w; if (r() < .12) x++; } }
  },
  // 80 pantalla de tele: degradado neón con líneas de barrido (brilla)
  (p, base) => all(p, (x, y) => (y % 4 === 3 ? base(0x1a1050, 3) : base(hsl(.5 + (x + y) / 40, .9, .55), 5))),
  // 81 plástico negro
  (p, base) => all(p, (x, y) => base(x === 0 || y === 0 ? 0x2c3038 : 0x1c1f26, 4)),
  // 82 frente de la cocina: dos puertas de armario con tirador
  (p, base) => { all(p, () => base(0x5a3a20, 3)); box(p, 1, 2, 6, 12, base(0x8a6238, 5)); box(p, 9, 2, 6, 12, base(0x8a6238, 5)); box(p, 2, 3, 4, 10, base(0x73502c, 4)); box(p, 10, 3, 4, 10, base(0x73502c, 4)); box(p, 6, 6, 1, 4, rgb(0xd8dee6)); box(p, 9, 6, 1, 4, rgb(0xd8dee6)); },
  // 83 encimera de piedra con dos fuegos
  (p, base) => { all(p, () => base(0xd8dde3, 6)); for (const [cx, cy] of [[4, 9], [11, 9]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d <= 3.2) p(cx + x, cy + y, base(d > 2.2 ? 0x2a2e36 : 0x4a4f5a, 3)); } },
  // 84 frente de nevera: acero claro, junta del congelador y dos tiradores
  (p, base) => { all(p, (x, y) => base(x === 0 || x === 15 ? 0xb8c0c8 : 0xe6ebf0, 3)); for (let x = 0; x < TS; x++) p(x, 5, base(0x7a828c, 2)); box(p, 12, 1, 1, 3, rgb(0x4a525e)); box(p, 12, 7, 1, 6, rgb(0x4a525e)); },
  // 85 acero (lados de la nevera)
  (p, base) => all(p, (x) => base(x % 4 === 0 ? 0xb8c0c8 : 0xcfd6dd, 3)),
  // 86 maceta de barro
  (p, base) => all(p, (x, y) => base(y < 3 ? 0xd9814e : x % 5 === 0 ? 0xa4522c : 0xc4673a, 6)),
  // 87 hojas de planta de casa
  (p, base, r) => { all(p, () => base(0x2f9a3a, 12)); for (let i = 0; i < 20; i++) p(r() * TS | 0, r() * TS | 0, base(r() < .5 ? 0x1e7a2a : 0x6fd060, 6)); },
  // 88 alfombra: roja con borde dorado y rombo central
  (p, base) => all(p, (x, y) => { const e = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), d = Math.abs(x - 7.5) + Math.abs(y - 7.5); return base(e > 7 ? 0xe0b040 : e > 5.5 ? 0x6e1818 : d < 3 ? 0xe0b040 : d < 5 ? 0xd04040 : 0xa82a2a, 5); }),
  // 89 pantalla de lámpara: luz cálida (brilla)
  (p, base) => all(p, (x, y) => base(x % 5 === 0 || y === 0 || y === 15 ? 0xffd27a : 0xfff4c0, 4)),
  // 90 monitor gaming: barras neón magenta y cian sobre fondo oscuro (brilla)
  (p, base) => { all(p, () => base(0x14082a, 2)); for (let y = 2; y < 7; y++) for (let x = 2; x < 14; x++) if ((x + y) % 3) p(x, y, base(hsl(.85 + x / 60, .9, .55), 4)); box(p, 2, 9, 12, 2, base(0x3ef2ff, 3)); box(p, 2, 12, 7, 2, base(0xff3df0, 3)); p(11, 12, rgb(0xffffff)); },
  // 91 mesa gaming: fibra de carbono con borde de neón
  (p, base) => all(p, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? base(0xff3df0, 3) : base((x + y) % 4 < 2 ? 0x22262e : 0x2c313a, 3))),
  // 92 ventilador RGB: anillo de colores (brilla)
  (p, base) => { all(p, () => base(0x101216, 2)); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d > 3 && d < 7) p(x, y, base(hsl((Math.atan2(y - 7.5, x - 7.5) / 6.283 + .5), 1, .55), 3)); } },
  // 93 madera oscura
  (p, base) => all(p, (x, y) => base(y % 5 === 2 ? 0x44290f : x % 7 === 3 ? 0x6a4526 : 0x573418, 4)),
];
