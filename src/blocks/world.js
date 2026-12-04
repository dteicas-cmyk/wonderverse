// Datos del mundo de bloques: un Uint8Array con get/set y marcas de "trozo sucio" para volver a mallar solo lo que cambia.
export const W = 48, D = 48, H = 24, CS = 16, CX = W / CS, CZ = D / CS, SEA = 6; // el agua llega hasta y = SEA-1
export const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 4, LEAVES: 5, SAND: 6, WATER: 7, PLANK: 8, BRICK: 9, GLASS: 10, FLOWER: 11, LIGHT: 12, FLOWER2: 13, CANDY: 14, MUSH: 15, PEARL: 16, CRYSTAL: 17, TEJADO: 18, BALDOSA: 19, FAROL: 20, QUESO: 21, HIELO: 22, SETA: 23 };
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
];
export const SOLID = Uint8Array.from(BLOCKS, b => +b.solid);
export const OPAQUE = Uint8Array.from(BLOCKS, b => +(b.kind === 'opaque'));

export class World {
  constructor() {
    this.data = new Uint8Array(W * D * H);
    this.dirty = new Set(); // claves de trozos (cx + cz*CX) por volver a mallar
    this.spawn = { x: W / 2, y: SEA + 1, z: D / 2 };
  }
  idx(x, y, z) { return x + W * (z + D * y); }
  inside(x, y, z) { return x >= 0 && x < W && z >= 0 && z < D && y >= 0 && y < H; }
  get(x, y, z) { return this.inside(x, y, z) ? this.data[x + W * (z + D * y)] : 0; }
  // Para colisiones: fuera por los lados es pared invisible; por debajo/arriba es aire.
  solidAt(x, y, z) { if (x < 0 || x >= W || z < 0 || z >= D) return true; return y < 0 || y >= H ? false : SOLID[this.data[x + W * (z + D * y)]] === 1; }
  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return false;
    const i = x + W * (z + D * y);
    if (this.data[i] === id) return false;
    this.data[i] = id;
    this.markDirty(x, z);
    return true;
  }
  markDirty(x, z) { // también los vecinos si el bloque está en el borde del trozo
    const cx = x >> 4, cz = z >> 4, lx = x & 15, lz = z & 15;
    this.dirty.add(cx + cz * CX);
    if (lx === 0 && cx > 0) this.dirty.add(cx - 1 + cz * CX);
    if (lx === 15 && cx < CX - 1) this.dirty.add(cx + 1 + cz * CX);
    if (lz === 0 && cz > 0) this.dirty.add(cx + (cz - 1) * CX);
    if (lz === 15 && cz < CZ - 1) this.dirty.add(cx + (cz + 1) * CX);
  }
  markAllDirty() { for (let i = 0; i < CX * CZ; i++) this.dirty.add(i); }
}
