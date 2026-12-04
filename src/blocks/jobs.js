// Encargos de la mascota: plantillas de voxels (casita, torre, puente en 3 tamaños) y búsqueda de un sitio libre.
import { B, BLOCKS, W, D, H, SEA } from './world.js';

export const KINDS = ['casita', 'torre', 'puente'];
export const EMOJI = { casita: '🏠', torre: '🗼', puente: '🌉' };
export const NAME = { casita: 'una casita', torre: 'una torre', puente: 'un puente' };
export const REWARD = { casita: B.TEJADO, torre: B.FAROL, puente: B.BALDOSA }; // bloque nuevo la primera vez que se termina cada tipo
const POND = { x: 15, z: 32 }; // estanque de gen.js

// Plantilla en coordenadas locales: { w, d, cells: [[x,y,z,id]], pet: [x,z] (casa de la mascota), near: [x,z] (donde espera mientras se construye) }. El frente de la casita es +z.
export function template(kind, size) {
  const cells = [];
  if (kind === 'casita') {
    const [w, d] = [[3, 3], [5, 3], [5, 5]][size - 1], h = 2, dx = w >> 1;
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      if (!(x === 0 || x === w - 1 || z === 0 || z === d - 1) || (z === d - 1 && x === dx)) continue; // solo el contorno; hueco de puerta delante
      const corner = (x === 0 || x === w - 1) && (z === 0 || z === d - 1);
      const win = size > 1 && y === 1 && ((x === 0 || x === w - 1) && z === d >> 1 || size === 3 && z === 0 && x === dx);
      cells.push([x, y, z, corner ? B.LOG : win ? B.GLASS : B.BRICK]);
    }
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) cells.push([x, h, z, B.PLANK]); // tejado de tablones
    return { w, d, cells, pet: [dx, d - 1], near: [w, d - 1] };
  }
  if (kind === 'torre') {
    const h = [3, 5, 7][size - 1];
    for (let y = 0; y <= h; y++) for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) cells.push([x, y, z, y === 0 ? B.STONE : y === h ? B.LIGHT : B.BRICK]);
    return { w: 2, d: 2, cells, pet: [2, 1], near: [2, 1] };
  }
  const L = [4, 6, 8][size - 1], wd = size === 1 ? 1 : 2; // puente: cubierta de tablones y postes de tronco en las puntas
  for (let z = 0; z < wd; z++) for (let x = 0; x < L; x++) {
    cells.push([x, 0, z, B.PLANK]);
    if ((x === 0 || x === L - 1) && (z === 0 || z === wd - 1)) cells.push([x, 1, z, B.LOG]);
  }
  return { w: L, d: wd, cells, pet: [-1, 0], near: [-1, 0] };
}

// Gira la plantilla r cuartos de vuelta (x,z) -> (d-1-z, x).
function rotate(t, r) {
  let { w, d, cells, pet, near } = t;
  for (let i = 0; i < r; i++) {
    cells = cells.map(([x, y, z, id]) => [d - 1 - z, y, x, id]); pet = [d - 1 - pet[1], pet[0]]; near = [d - 1 - near[1], near[0]];
    [w, d] = [d, w];
  }
  return { w, d, cells, pet, near };
}

// Altura del suelo de una columna (bloque sólido más alto, sin plantas); -1 si es agua, hojas o tronco.
export function surface(world, x, z) {
  for (let y = H - 1; y >= 0; y--) {
    const id = world.get(x, y, z);
    if (id === B.AIR || BLOCKS[id].kind === 'cross') continue;
    return id === B.WATER || id === B.LEAVES || id === B.LOG ? -1 : y;
  }
  return -1;
}
const free = (world, x, y, z) => world.inside(x, y, z) && y < H - 1 && !BLOCKS[world.get(x, y, z)].solid && world.get(x, y, z) !== B.WATER;
const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // hacia dónde mira el frente tras girar 0..3

const finish = (kind, size, t, ox, oy, oz) => ({
  kind, size, origin: [ox, oy, oz], cells: t.cells.map(([x, y, z, id]) => [ox + x, oy + y, oz + z, id]),
  pet: [ox + t.pet[0] + .5, oz + t.pet[1] + .5], near: [ox + t.near[0] + .5, oz + t.near[1] + .5],
});

// Busca sitio delante del jugador p {x,z,yaw}. Devuelve el encargo { kind, size, origin, cells, pet:[x,z], near:[x,z] } o null.
export function planSite(world, kind, size, p) {
  if (kind === 'puente') {
    const t = template(kind, size), oy = SEA + 1, L = t.w, ox0 = POND.x - (L === 8 ? 4 : 3), oz0 = POND.z - (t.d - 1);
    if (Math.hypot(POND.x - p.x, POND.z - p.z) > 22) return null; // sin estanque cerca: se cambia por casita o torre
    for (const [a, b] of [[0, 0], [0, 1], [-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1]]) {
      const ox = ox0 + a, oz = oz0 + b;
      if (!t.cells.every(([x, y, z]) => free(world, ox + x, oy + y, oz + z))) continue;
      const solidBelow = (x) => { for (let z = 0; z < t.d; z++) if (BLOCKS[world.get(ox + x, oy - 1, oz + z)].solid) return true; return false; };
      if (solidBelow(0) || solidBelow(L - 1)) return finish(kind, size, t, ox, oy, oz); // al menos una punta apoya en tierra
    }
    return null;
  }
  const t0 = template(kind, size), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  const half = Math.max(t0.w, t0.d) / 2;
  for (const tol of [0, 1]) for (let dist = 5 + half; dist <= 11 + half; dist++) for (const lat of [0, -1, 1, -2, 2, -3, 3]) {
    const cx = p.x + fx * dist + rx * lat, cz = p.z + fz * dist + rz * lat, vx = p.x - cx, vz = p.z - cz;
    let r = 0, best = -9; FRONT.forEach(([a, b], i) => { const s = a * vx + b * vz; if (s > best) { best = s; r = i; } }); // la puerta mira al jugador
    const t = rotate(t0, r), ox = Math.round(cx - t.w / 2), oz = Math.round(cz - t.d / 2);
    let lo = 99, hi = -99;
    for (let z = 0; z < t.d; z++) for (let x = 0; x < t.w; x++) { const s = surface(world, ox + x, oz + z); if (s < 0) { lo = -99; break; } lo = Math.min(lo, s); hi = Math.max(hi, s); }
    if (lo < 0 || hi - lo > tol) continue;
    const oy = hi + 1;
    if (t.cells.every(([x, y, z]) => free(world, ox + x, oy + y, oz + z))) return finish(kind, size, t, ox, oy, oz);
  }
  return null;
}
