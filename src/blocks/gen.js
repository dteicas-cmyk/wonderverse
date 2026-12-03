// Genera la isla: colinas suaves, anillo de arena, agua alrededor, árboles, flores, colina de piedra y estanque. Determinista.
import { B, W, D, H, SEA } from './world.js';

const hash = (x, z, s) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function noise(x, z, s) { // ruido de valor suave
  const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CEN = 23.5, R = 22;
const HILL = { x: 31, z: 16, r: 8 }, POND = { x: 15, z: 32, r: 4.2 };

export function genIsland(world) {
  const top = new Int8Array(W * D), inl = new Float32Array(W * D), pond = new Uint8Array(W * D), stoneTop = new Uint8Array(W * D), data = world.data;
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    let d = Math.hypot(x - CEN, z - CEN) / R;
    d *= 1 + .2 * (noise(x * .11, z * .11, 3) - .5);
    const e = clamp((1 - d) / .55, 0, 1);
    let f = SEA - 4 + sm(e) * 6 + ((noise(x * .09, z * .09, 5) - .5) * 3.2 + (noise(x * .22, z * .22, 9) - .5) * 1.1) * e;
    const hb = clamp(1 - Math.hypot(x - HILL.x, z - HILL.z) / HILL.r, 0, 1);
    f += 5 * sm(hb) * e;
    if (hb > .3) stoneTop[x + W * z] = 1;
    top[x + W * z] = clamp(Math.round(f), 1, H - 8); inl[x + W * z] = e;
  }
  // Suaviza: entre vecinos nunca más de 1 bloque de desnivel (el niño sube solo, sin paredes).
  for (let it = 0, ch = 1; ch && it < 80; it++) {
    ch = 0;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = x + W * z; let m = 99;
      if (x > 0) m = Math.min(m, top[i - 1]); if (x < W - 1) m = Math.min(m, top[i + 1]);
      if (z > 0) m = Math.min(m, top[i - W]); if (z < D - 1) m = Math.min(m, top[i + W]);
      if (top[i] > m + 1) { top[i] = m + 1; ch = 1; }
    }
  }
  // Estanque pequeño: orilla de arena y fondo bajo el agua.
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const pr = Math.hypot(x - POND.x, z - POND.z), i = x + W * z;
    if (pr < POND.r) { top[i] = Math.min(top[i], 6); pond[i] = 1; }
    if (pr < POND.r - 1.4) top[i] = 4;
  }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = x + W * z, h = top[i], st = stoneTop[i];
    const sand = pond[i] || h <= 4 || (h <= 6 && inl[i] <= .75); // arena solo cerca del agua
    for (let y = 0; y <= Math.max(h, SEA - 1); y++) {
      let id;
      if (y > h) id = B.WATER;
      else if (y < h - 3) id = B.STONE;
      else if (y === h) id = st && h > 8 ? B.STONE : sand ? B.SAND : B.GRASS;
      else id = st && h > 8 ? B.STONE : sand ? B.SAND : B.DIRT;
      data[x + W * (z + D * y)] = id;
    }
  }
  // Árboles: candidatos deterministas sobre hierba, separados entre sí y lejos de la salida.
  const trees = [];
  for (let i = 0; i < 400 && trees.length < 8; i++) {
    const x = 6 + Math.floor(hash(i, 1, 11) * (W - 12)), z = 6 + Math.floor(hash(i, 2, 11) * (D - 12)), h = top[x + W * z];
    if (h < 8 || data[x + W * (z + D * h)] !== B.GRASS || Math.hypot(x - 24, z - 38) < 7) continue;
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 || trees.some(t => Math.hypot(t[0] - x, t[1] - z) < 8)) continue;
    trees.push([x, z]);
    const th = 4 + (hash(i, 3, 11) > .5 ? 1 : 0);
    for (let k = 1; k <= th; k++) world.set(x, h + k, z, B.LOG);
    for (let dy = th - 1; dy <= th + 1; dy++) {
      const r = dy === th + 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (!dx && !dz && dy <= th) continue;
        if (world.get(x + dx, h + dy, z + dz) === B.AIR) world.set(x + dx, h + dy, z + dz, B.LEAVES);
      }
    }
  }
  // Flores sueltas sobre la hierba.
  for (let i = 0, n = 0; i < 600 && n < 45; i++) {
    const x = 3 + Math.floor(hash(i, 5, 21) * (W - 6)), z = 3 + Math.floor(hash(i, 6, 21) * (D - 6)), h = top[x + W * z];
    if (data[x + W * (z + D * h)] !== B.GRASS || data[x + W * (z + D * (h + 1))] !== B.AIR) continue;
    world.set(x, h + 1, z, hash(i, 7, 21) > .5 ? B.FLOWER : B.FLOWER2); n++;
  }
  // Salida: en la hierba cerca de la playa del sur, mirando al centro de la isla.
  const sx = 24; let sz = D - 2;
  while (sz > 20 && data[sx + W * (sz + D * top[sx + W * sz])] !== B.GRASS) sz--;
  world.spawn = { x: sx + .5, y: top[sx + W * sz] + 1, z: sz + .5 };
  world.dirty.clear();
}
