// Datos del mundo de bloques, por trozos de 16x16 columnas y 64 de alto (ver docs/MUNDO.md).
// Cada trozo se genera al momento desde la semilla del mundo y encima se ponen los cambios del jugador (edits).
// Solo están en memoria los trozos cerca del jugador; los cambios se guardan aparte (blocks/store.js).
import { blockDefs, HUECO } from './hogar.js';
export const CS = 16, H = 64, CH = CS * CS * H; // CH = celdas de un trozo; índice local: lx + 16*lz + 256*y
export const SEA = 22; // nivel del mar del mundo de casa: el agua llega hasta y = SEA-1
export const LIMIT = 30000; // nunca se generan trozos más allá (el mundo de casa acaba antes en mar abierto)
export const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 4, LEAVES: 5, SAND: 6, WATER: 7, PLANK: 8, BRICK: 9, GLASS: 10, FLOWER: 11, LIGHT: 12, FLOWER2: 13, CANDY: 14, MUSH: 15, PEARL: 16, CRYSTAL: 17, TEJADO: 18, BALDOSA: 19, FAROL: 20, QUESO: 21, HIELO: 22, SETA: 23,
  NIEVE: 24, ARENAROJA: 25, ARENISCA: 26, CACTUS: 27, ABEDUL: 28, AGUJAS: 29, MUSGO: 30, MUSGO2: 31, TALLO: 32, TAPA: 33, SETITA: 34, MATORRAL: 35, PALMA: 36, PALMAS: 37, CONCHA: 38,
  CARBON: 39, HIERRO: 40, ORO: 41, GEMA: 42, ROSA: 43, ARCILLA: 44, LANA_ROJA: 45, LANA_NARANJA: 46, LANA_AMARILLA: 47, LANA_VERDE: 48, LANA_AZUL: 49, LANA_MORADA: 50, LANA_ROSA: 51, LANA_BLANCA: 52, ASFALTO: 53, LINEA: 54, ACERA: 55,
  OBSIDIANA: 56, NEON: 57, MAGMA: 58, METAL: 59, PIEDRA_LADRILLO: 60 }; // 56+: bloques de premio de los coleccionables (V-7)
// 53+: calle de la ciudad (Noche C-1) // 39+: minerales, arcilla y lanas (Noche 1.1-6) // 24+: bloques de los biomas (Noche 1.1-4)
// kind: 'opaque' cubo lleno · 'trans' semitransparente · 'cross' planta en X. tiles = [arriba, lados, abajo] (índices del atlas, ver textures.js)
export const BLOCKS = [
  { name: 'aire', solid: false, kind: null },
  { name: 'hierba', solid: true, kind: 'opaque', tiles: [0, 1, 2] },
  { name: 'tierra', solid: true, kind: 'opaque', tiles: [2, 2, 2] },
  { name: 'piedra', solid: true, kind: 'opaque', tiles: [3, 3, 3] },
  { name: 'tronco', solid: true, kind: 'opaque', tiles: [4, 5, 4] },
  { name: 'hojas', solid: true, kind: 'opaque', tiles: [6, 6, 6] },
  { name: 'arena', solid: true, kind: 'opaque', tiles: [7, 7, 7] },
  { name: 'agua', solid: false, kind: 'trans', tiles: [8, 8, 8] },
  { name: 'tablon', solid: true, kind: 'opaque', tiles: [9, 9, 9] },
  { name: 'ladrillo', solid: true, kind: 'opaque', tiles: [10, 10, 10] },
  { name: 'cristal', solid: true, kind: 'trans', tiles: [11, 11, 11] },
  { name: 'flor', solid: false, kind: 'cross', tiles: [12, 12, 12] },
  { name: 'luz', solid: true, kind: 'opaque', emit: true, tiles: [13, 13, 13] },
  { name: 'flor2', solid: false, kind: 'cross', tiles: [14, 14, 14] },
  { name: 'caramelo', solid: true, kind: 'opaque', tiles: [15, 15, 15] }, // bloques especiales (se desbloquean en el jardín)
  { name: 'hongo', solid: true, kind: 'opaque', tiles: [16, 17, 17] },
  { name: 'nacar', solid: true, kind: 'opaque', tiles: [18, 18, 18] },
  { name: 'cristal magico', solid: true, kind: 'opaque', emit: true, tiles: [19, 19, 19] },
  { name: 'tejado rojo', solid: true, kind: 'opaque', tiles: [20, 20, 20] }, // premios de los encargos de la mascota
  { name: 'baldosa', solid: true, kind: 'opaque', tiles: [21, 21, 21] },
  { name: 'farol', solid: true, kind: 'opaque', emit: true, tiles: [22, 22, 22] },
  { name: 'queso', solid: true, kind: 'opaque', tiles: [23, 23, 23] }, // premios de estrellas de las carreras (core/rewards.js)
  { name: 'hielo', solid: true, kind: 'trans', tiles: [24, 24, 24] },
  { name: 'seta', solid: true, kind: 'opaque', tiles: [25, 25, 25] },
  // Bloques de los biomas (Noche 1.1-4): se consiguen picando en el mundo
  { name: 'nieve', solid: true, kind: 'opaque', tiles: [26, 27, 2] },
  { name: 'arena roja', solid: true, kind: 'opaque', tiles: [28, 28, 28] },
  { name: 'arenisca', solid: true, kind: 'opaque', tiles: [29, 29, 29] },
  { name: 'cactus', solid: true, kind: 'opaque', tiles: [31, 30, 31] },
  { name: 'abedul', solid: true, kind: 'opaque', tiles: [33, 32, 33] },
  { name: 'agujas', solid: true, kind: 'opaque', tiles: [34, 34, 34] },
  { name: 'musgo', solid: true, kind: 'opaque', tiles: [35, 36, 2] },
  { name: 'musgo morado', solid: true, kind: 'opaque', tiles: [44, 45, 2] },
  { name: 'tallo', solid: true, kind: 'opaque', tiles: [37, 37, 37] },
  { name: 'tapa turquesa', solid: true, kind: 'opaque', tiles: [38, 38, 38] },
  { name: 'setita', solid: false, kind: 'cross', tiles: [39, 39, 39] },
  { name: 'matorral', solid: false, kind: 'cross', tiles: [40, 40, 40] },
  { name: 'palmera', solid: true, kind: 'opaque', tiles: [4, 41, 4] },
  { name: 'palmas', solid: true, kind: 'opaque', tiles: [42, 42, 42] },
  { name: 'concha', solid: false, kind: 'cross', tiles: [43, 43, 43] },
  { name: 'carbon', solid: true, kind: 'opaque', tiles: [46, 46, 46] },
  { name: 'hierro', solid: true, kind: 'opaque', tiles: [47, 47, 47] },
  { name: 'oro', solid: true, kind: 'opaque', tiles: [48, 48, 48] },
  { name: 'gema azul', solid: true, kind: 'opaque', tiles: [49, 49, 49] },
  { name: 'cristal rosa', solid: true, kind: 'opaque', tiles: [50, 50, 50] },
  { name: 'arcilla', solid: true, kind: 'opaque', tiles: [51, 51, 51] },
  { name: 'lana roja', solid: true, kind: 'opaque', tiles: [52, 52, 52] },
  { name: 'lana naranja', solid: true, kind: 'opaque', tiles: [53, 53, 53] },
  { name: 'lana amarilla', solid: true, kind: 'opaque', tiles: [54, 54, 54] },
  { name: 'lana verde', solid: true, kind: 'opaque', tiles: [55, 55, 55] },
  { name: 'lana azul', solid: true, kind: 'opaque', tiles: [56, 56, 56] },
  { name: 'lana morada', solid: true, kind: 'opaque', tiles: [57, 57, 57] },
  { name: 'lana rosa', solid: true, kind: 'opaque', tiles: [58, 58, 58] },
  { name: 'lana blanca', solid: true, kind: 'opaque', tiles: [59, 59, 59] },
  { name: 'asfalto', solid: true, kind: 'opaque', tiles: [60, 60, 60] }, // calle de la ciudad (Noche C-1)
  { name: 'linea blanca', solid: true, kind: 'opaque', tiles: [61, 61, 61] },
  { name: 'acera', solid: true, kind: 'opaque', tiles: [62, 62, 62] },
  { name: 'obsidiana', solid: true, kind: 'opaque', tiles: [63, 63, 63] }, // premios de los coleccionables (V-7)
  { name: 'neon', solid: true, kind: 'opaque', emit: true, tiles: [64, 64, 64] },
  { name: 'magma', solid: true, kind: 'opaque', emit: true, tiles: [65, 65, 65] },
  { name: 'metal', solid: true, kind: 'opaque', tiles: [66, 66, 66] },
  { name: 'ladrillo de piedra', solid: true, kind: 'opaque', tiles: [67, 67, 67] },
];
BLOCKS.push(...blockDefs()); // 61+: puertas, cristales y muebles de la casa (V-12, ver hogar.js); kind 'model' = cajas dibujadas por el mallado
// Minerales de la mina (Mundo subterráneo, tanda 1): van DESPUÉS de las piezas de la casa para no mover ningún id ya guardado (157 y 158).
B.COBRE = BLOCKS.length; BLOCKS.push({ name: 'cobre', solid: true, kind: 'opaque', tiles: [94, 94, 94] });
B.ESMERALDA = BLOCKS.length; BLOCKS.push({ name: 'esmeralda', solid: true, kind: 'opaque', emit: true, tiles: [95, 95, 95] }); // brilla en la oscuridad
// Vías y vagoneta (Mundo subterráneo, tanda 2): también van al final (ids nuevos, nada se mueve). RAIL y RAIL_BOOST SÍ se guardan en el mundo (como cualquier bloque que pone Ian)
// pero no son sólidos y el mallado no los dibuja: los dibuja blocks/railnet.js (según los vecinos: rectas, curvas, cuestas). CART_ITEM solo existe como casilla de la barra (la vagoneta no es un bloque).
B.RAIL = BLOCKS.length; BLOCKS.push({ name: 'rail', solid: false, kind: 'rail', tiles: [0, 0, 0] });
B.RAIL_BOOST = BLOCKS.length; BLOCKS.push({ name: 'acelerador', solid: false, kind: 'rail', tiles: [0, 0, 0] });
B.CART_ITEM = BLOCKS.length; BLOCKS.push({ name: 'vagoneta', solid: false, kind: 'item', tiles: [0, 0, 0] });
// Piso 2 de la mina, "las cuevas de cristal" (tanda 3): ids 162-165, tiles 96-99 (el atlas pasa a 4x25).
B.AMATISTA = BLOCKS.length; BLOCKS.push({ name: 'amatista', solid: true, kind: 'opaque', emit: true, tiles: [96, 96, 96] });
B.RUBI = BLOCKS.length; BLOCKS.push({ name: 'rubi', solid: true, kind: 'opaque', emit: true, tiles: [97, 97, 97] });
B.CRISTAL_MORADO = BLOCKS.length; BLOCKS.push({ name: 'cristal morado', solid: true, kind: 'opaque', emit: true, tiles: [98, 98, 98] }); // bloque de lujo (la mesa lo fabrica con amatista)
B.GEODA = BLOCKS.length; BLOCKS.push({ name: 'geoda', solid: true, kind: 'opaque', tiles: [99, 99, 99] });
// Piso 3 de la mina, "el corazón de lava" (tanda 4): ids 166-172, tiles 100-106 (el atlas pasa a 4x27). La lava NO es sólida y NUNCA hace daño (mine.js empuja a Ian hacia atrás).
B.BASALTO = BLOCKS.length; BLOCKS.push({ name: 'basalto', solid: true, kind: 'opaque', tiles: [100, 100, 100] });
B.LAVA = BLOCKS.length; BLOCKS.push({ name: 'lava', solid: false, kind: 'trans', emit: true, tiles: [101, 101, 101] });
B.DIAMANTE = BLOCKS.length; BLOCKS.push({ name: 'diamante', solid: true, kind: 'opaque', emit: true, tiles: [102, 102, 102] });
B.PIEDRA_LUNA = BLOCKS.length; BLOCKS.push({ name: 'piedra de luna', solid: true, kind: 'opaque', emit: true, tiles: [103, 103, 103] });
B.SUELO_DIAMANTE = BLOCKS.length; BLOCKS.push({ name: 'suelo de diamante', solid: true, kind: 'opaque', tiles: [104, 104, 104] }); // bloques de lujo (la mesa los fabrica)
B.LAMPARA_LUNAR = BLOCKS.length; BLOCKS.push({ name: 'lampara lunar', solid: true, kind: 'opaque', emit: true, tiles: [105, 105, 105] });
B.RUBI_PULIDO = BLOCKS.length; BLOCKS.push({ name: 'rubi pulido', solid: true, kind: 'opaque', emit: true, tiles: [106, 106, 106] });
// Pared falsa de la mina (tanda 5): piedra agrietada que esconde una salita con un cofre. Id 173, tile 107 (el atlas sigue en 4x27: la última casilla). No va en la barra.
B.GRIETA = BLOCKS.length; BLOCKS.push({ name: 'piedra agrietada', solid: true, kind: 'opaque', tiles: [107, 107, 107] });
// Hueco para aberturas (hogar.js): ids 174-177, uno por giro.
B.HUECO = BLOCKS.length; BLOCKS.push(...blockDefs(true));
if (B.HUECO !== HUECO.base) throw new Error('ids del hueco movidos');
export const IS_RAIL = Uint8Array.from(BLOCKS, b => +(b.kind === 'rail')); // para el rayo, el mallado y poner bloques
export const SOLID = Uint8Array.from(BLOCKS, b => +b.solid);
export const OPAQUE = Uint8Array.from(BLOCKS, b => +(b.kind === 'opaque'));

// Clave numérica de un trozo (cx, cz entre -4096 y 4095) y vuelta atrás.
export const ckey = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
export const kcx = k => Math.floor(k / 8192) - 4096, kcz = k => (k % 8192) - 4096;

// Mundo por trozos. gen = generador del mundo ({ sea, spawn, fill(data, cx, cz) }, ver gen.js / worlds.js);
// edits = Map(clave de trozo -> Map(índice local -> id)) con los cambios del jugador (los carga y guarda store.js).
export class World {
  constructor({ id, gen, edits }) {
    this.id = id; this.gen = gen; this.sea = gen.sea; this.spawn = { ...gen.spawn };
    this.edits = edits || new Map();
    this.chunks = new Map(); // clave -> { cx, cz, data: Uint8Array(CH), base: Uint8Array | null, top }
    this.dirty = new Set(); // trozos por volver a mallar (por cambios)
    this.onEdit = null;     // (cx, cz) => avisa al guardado
    this._k = -1; this._d = null; // último trozo leído (casi todas las lecturas caen en el mismo)
    this.generated = 0;     // contador para pruebas
  }
  inside(x, y, z) { return y >= 0 && y < H && x > -LIMIT && x < LIMIT && z > -LIMIT && z < LIMIT; }
  has(cx, cz) { return this.chunks.has(ckey(cx, cz)); }
  loaded(x, z) { return this.chunks.has(ckey(x >> 4, z >> 4)); }
  // Genera el trozo si falta (base del generador + cambios guardados). Devuelve el trozo.
  ensure(cx, cz) {
    const k = ckey(cx, cz); let c = this.chunks.get(k);
    if (c) return c;
    const data = new Uint8Array(CH);
    this.gen.fill(data, cx, cz); this.generated++;
    const em = this.edits.get(k);
    if (em) for (const [i, id] of em) data[i] = id;
    c = { cx, cz, data, base: null };
    this.chunks.set(k, c);
    return c;
  }
  // Asegura los trozos alrededor de un punto (para que el jugador siempre pise suelo generado).
  ensureAround(x, z, r = 1) {
    const cx = Math.floor(x) >> 4, cz = Math.floor(z) >> 4;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) this.ensure(cx + dx, cz + dz);
  }
  unload(k) { this.chunks.delete(k); if (this._k === k) { this._k = -1; this._d = null; } }
  get(x, y, z) {
    if (y < 0 || y >= H) return 0;
    const k = ckey(x >> 4, z >> 4);
    if (k !== this._k) { const c = this.chunks.get(k); if (!c) return 0; this._k = k; this._d = c.data; }
    return this._d[(x & 15) | ((z & 15) << 4) | (y << 8)];
  }
  // Para colisiones: un trozo sin cargar es pared invisible; por debajo/arriba es aire.
  solidAt(x, y, z) {
    if (y < 0 || y >= H) return false;
    const k = ckey(x >> 4, z >> 4);
    if (k !== this._k) { const c = this.chunks.get(k); if (!c) return true; this._k = k; this._d = c.data; }
    return SOLID[this._d[(x & 15) | ((z & 15) << 4) | (y << 8)]] === 1;
  }
  // Cambia un bloque (solo en trozos cargados). Guarda la diferencia con el mundo generado y avisa para guardar.
  set(x, y, z, id) {
    if (y < 0 || y >= H) return false;
    const cx = x >> 4, cz = z >> 4, k = ckey(cx, cz), c = this.chunks.get(k);
    if (!c) return false;
    const i = (x & 15) | ((z & 15) << 4) | (y << 8);
    if (c.data[i] === id) return false;
    c.data[i] = id;
    if (!c.base) { c.base = new Uint8Array(CH); this.gen.fill(c.base, cx, cz); } // base sin cambios, solo si se edita
    let em = this.edits.get(k);
    if (c.base[i] === id) { if (em) { em.delete(i); if (!em.size) this.edits.delete(k); } }
    else { if (!em) this.edits.set(k, em = new Map()); em.set(i, id); }
    this.markDirty(x, z);
    this.onEdit?.(cx, cz);
    return true;
  }
  markDirty(x, z) { // también los vecinos si el bloque está en el borde (caras y sombras de esquina)
    const cx = x >> 4, cz = z >> 4, lx = x & 15, lz = z & 15;
    const ex = lx === 0 ? -1 : lx === 15 ? 1 : 0, ez = lz === 0 ? -1 : lz === 15 ? 1 : 0;
    this.dirty.add(ckey(cx, cz));
    if (ex) this.dirty.add(ckey(cx + ex, cz));
    if (ez) this.dirty.add(ckey(cx, cz + ez));
    if (ex && ez) this.dirty.add(ckey(cx + ex, cz + ez));
  }
}
