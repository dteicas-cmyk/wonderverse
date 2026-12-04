// Generador del mundo de casa: la isla hecha a mano de la V1 (igual, bloque a bloque) y, alrededor, un paisaje de colinas
// suaves que se genera por trozos según se necesita. Todo determinista: la misma semilla da siempre el mismo mundo.
import { B, CS, H, SEA } from './world.js';
import { hash, noise, sm, clamp } from './noise.js';

// ---- Isla de la V1: 48x48 columnas, en sus coordenadas antiguas (24 de alto, agua hasta y=5) ----
const IW = 48, ID = 48, IH = 24, ISEA = 6;
export const ISLAND = { x0: 0, z0: 0, w: IW, d: ID, dy: SEA - ISEA, cx: 23.5, cz: 23.5 }; // dy: la isla sube 16 bloques en el mundo grande
const CEN = 23.5, R = 22;
const HILL = { x: 31, z: 16, r: 8 }, POND = { x: 15, z: 32, r: 4.2 };

// Devuelve { data: Uint8Array(48*48*24) en índice x + 48*(z + 48*y), spawn } con la isla exactamente como en la V1.
export function genIsland() {
  const data = new Uint8Array(IW * ID * IH);
  const inside = (x, y, z) => x >= 0 && x < IW && z >= 0 && z < ID && y >= 0 && y < IH;
  const get = (x, y, z) => inside(x, y, z) ? data[x + IW * (z + ID * y)] : 0;
  const set = (x, y, z, id) => { if (inside(x, y, z)) data[x + IW * (z + ID * y)] = id; };
  const W = IW, D = ID, H = IH, SEA = ISEA;
  const top = new Int8Array(W * D), inl = new Float32Array(W * D), pond = new Uint8Array(W * D), stoneTop = new Uint8Array(W * D);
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
    for (let k = 1; k <= th; k++) set(x, h + k, z, B.LOG);
    for (let dy = th - 1; dy <= th + 1; dy++) {
      const r = dy === th + 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (!dx && !dz && dy <= th) continue;
        if (get(x + dx, h + dy, z + dz) === B.AIR) set(x + dx, h + dy, z + dz, B.LEAVES);
      }
    }
  }
  // Flores sueltas sobre la hierba.
  for (let i = 0, n = 0; i < 600 && n < 45; i++) {
    const x = 3 + Math.floor(hash(i, 5, 21) * (W - 6)), z = 3 + Math.floor(hash(i, 6, 21) * (D - 6)), h = top[x + W * z];
    if (data[x + W * (z + D * h)] !== B.GRASS || data[x + W * (z + D * (h + 1))] !== B.AIR) continue;
    set(x, h + 1, z, hash(i, 7, 21) > .5 ? B.FLOWER : B.FLOWER2); n++;
  }
  // Salida: en la hierba cerca de la playa del sur, mirando al centro de la isla.
  const sx = 24; let sz = D - 2;
  while (sz > 20 && data[sx + W * (sz + D * top[sx + W * sz])] !== B.GRASS) sz--;
  return { data, top, spawn: { x: sx + .5, y: top[sx + W * sz] + 1, z: sz + .5 } };
}

// ---- Mundo de casa: isla en el centro + paisaje alrededor ----
const BORDER = 248;        // a partir de aquí (desde el centro de la isla) el terreno baja hasta mar abierto: el mundo mide ~512x512
const ISLE_FLOOR = SEA - 4; // altura del fondo del mar en el borde del cuadrado de la isla
const BARS = [0.12, 1.62, 3.3, 4.75]; // ángulos de las barras de arena que unen la isla con tierra firme (E, S, O, N, algo torcidas)

export function createHomeGen(seed = 1) {
  const isl = genIsland(), DY = ISLAND.dy, s = seed * 101;
  // Gancho de biomas (Noche 1.1-2): devolverá 'pradera', 'bosque', 'desierto', 'nieve', 'setas', 'playa'... según el ruido.
  const biome = (x, z) => 'pradera';
  // Altura del paisaje sin la isla (función pura de x,z: así cada trozo se genera solo, sin mirar a sus vecinos).
  function land(x, z) {
    const bio = biome(x, z); // eslint-disable-line no-unused-vars (cada bioma cambiará la forma del terreno)
    let h = SEA + 2.5 + (noise(x * .021, z * .021, s + 1) - .5) * 11 + (noise(x * .07, z * .07, s + 2) - .5) * 3;
    const m = noise(x * .009, z * .009, s + 3); h += Math.max(0, m - .55) * 42; // colinas grandes aquí y allá
    return h;
  }
  // ¿Columna sobre una barra de arena? (caminos que salen de la isla hacia el paisaje)
  function onBar(x, z, d) {
    if (d < 17 || d > 52) return false;
    const a = Math.atan2(z + .5 - ISLAND.cz, x + .5 - ISLAND.cx);
    for (let k = 0; k < BARS.length; k++) {
      const c = BARS[k] + (noise(d * .07, k * 7, s + 40) - .5) * .9;
      let da = a - c; da -= Math.round(da / 6.2832) * 6.2832;
      if (Math.abs(da) < 1.2 && Math.abs(Math.sin(da) * d) < 1.6) return true;
    }
    return false;
  }
  // Altura (bloque de arriba) y tipo de la superficie de una columna fuera de la isla.
  function column(x, z) {
    const dx = Math.max(0, Math.abs(x + .5 - 24) - 24), dz = Math.max(0, Math.abs(z + .5 - 24) - 24), ds = Math.hypot(dx, dz);
    let h = ISLE_FLOOR + (land(x, z) - ISLE_FLOOR) * sm(clamp((ds - 3) / 16, 0, 1)); // junto a la isla, mar poco hondo
    const r = Math.max(Math.abs(x + .5 - ISLAND.cx), Math.abs(z + .5 - ISLAND.cz));
    if (r > BORDER - 28) h += (SEA - 9 - h) * sm(clamp((r - BORDER + 28) / 28, 0, 1)); // borde suave: mar abierto
    let top = clamp(Math.round(h), 2, H - 4), bar = false;
    const d = Math.hypot(x + .5 - ISLAND.cx, z + .5 - ISLAND.cz);
    if (top < SEA - 1 && onBar(x, z, d)) { top = SEA - 1; bar = true; }
    const surf = top <= SEA || bar ? B.SAND : top > SEA + 13 + noise(x * .2, z * .2, s + 5) * 4 ? B.STONE : B.GRASS;
    return { top, surf };
  }
  // Árbol candidato en la celda (gx, gz) de una rejilla de 7x7: { x, z, h, th } o null.
  const TG = 7;
  function treeAt(gx, gz) {
    const x = gx * TG + Math.floor(hash(gx, gz, s + 10) * (TG - 2)) + 1, z = gz * TG + Math.floor(hash(gx, gz, s + 11) * (TG - 2)) + 1;
    if (x > -4 && x < IW + 4 && z > -4 && z < ID + 4) return null; // la isla ya tiene sus árboles
    const dens = noise(x * .018, z * .018, s + 12); // bosquecillos: más árboles donde el ruido es alto
    if (hash(gx, gz, s + 13) > clamp((dens - .42) * 1.8, .04, .75)) return null;
    const c = column(x, z);
    if (c.surf !== B.GRASS || c.top < SEA + 1) return null;
    return { x, z, h: c.top, th: 4 + (hash(gx, gz, s + 14) > .5 ? 1 : 0) };
  }

  // Rellena un trozo (data: Uint8Array de CH, índice lx + 16*lz + 256*y). Solo escribe lo que no es aire.
  function fill(data, cx, cz) {
    const x0 = cx * CS, z0 = cz * CS;
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, z = z0 + lz, col = lx | (lz << 4);
      if (x >= 0 && x < IW && z >= 0 && z < ID) { // isla de la V1, copiada tal cual (16 bloques más arriba) con piedra debajo
        for (let y = 0; y < DY; y++) data[col | (y << 8)] = B.STONE;
        for (let y = 0; y < IH; y++) { const id = isl.data[x + IW * (z + ID * y)]; if (id) data[col | ((y + DY) << 8)] = id; }
        const t = isl.top[x + IW * z]; // barras de arena: solo en el agua de fuera de la isla (no en el estanque)
        if (t < ISEA - 1 && onBar(x, z, Math.hypot(x + .5 - ISLAND.cx, z + .5 - ISLAND.cz)))
          for (let y = t + 1; y <= ISEA - 1; y++) data[col | ((y + DY) << 8)] = B.SAND;
        continue;
      }
      const { top, surf } = column(x, z), sub = surf === B.SAND ? B.SAND : surf === B.STONE ? B.STONE : B.DIRT;
      for (let y = 0; y <= top; y++) data[col | (y << 8)] = y === top ? surf : y >= top - 3 ? sub : B.STONE;
      for (let y = top + 1; y < SEA; y++) data[col | (y << 8)] = B.WATER;
    }
    // Árboles cuyo tronco u hojas caen en este trozo (hojas solo donde hay aire).
    const gx0 = Math.floor((x0 - 3) / TG), gx1 = Math.floor((x0 + CS + 2) / TG), gz0 = Math.floor((z0 - 3) / TG), gz1 = Math.floor((z0 + CS + 2) / TG);
    const put = (x, y, z, id, onlyAir) => {
      const lx = x - x0, lz = z - z0; if (lx < 0 || lx >= CS || lz < 0 || lz >= CS || y < 0 || y >= H) return;
      const i = lx | (lz << 4) | (y << 8); if (!onlyAir || !data[i]) data[i] = id;
    };
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const t = treeAt(gx, gz); if (!t) continue;
      for (let k = 1; k <= t.th; k++) put(t.x, t.h + k, t.z, B.LOG, false);
      for (let dy = t.th - 1; dy <= t.th + 1; dy++) {
        const r = dy === t.th + 1 ? 1 : 2;
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          if (!dx && !dz && dy <= t.th) continue;
          put(t.x + dx, t.h + dy, t.z + dz, B.LEAVES, true);
        }
      }
    }
    // Flores sueltas sobre la hierba (fuera de la isla).
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, z = z0 + lz; if (x >= 0 && x < IW && z >= 0 && z < ID) continue;
      const r = hash(x, z, s + 20); if (r > .03) continue;
      for (let y = H - 2; y > 0; y--) { const id = data[lx | (lz << 4) | (y << 8)]; if (!id) continue; if (id === B.GRASS) data[lx | (lz << 4) | ((y + 1) << 8)] = r < .015 ? B.FLOWER : B.FLOWER2; break; }
    }
  }
  return { sea: SEA, spawn: { x: isl.spawn.x, y: isl.spawn.y + DY, z: isl.spawn.z }, biome, fill, column, island: ISLAND };
}
