// Mundo subterráneo (tanda 1): "la mina vieja", piso 1. Mismo contrato que los otros generadores: { sea, spawn, fill(data, cx, cz) }.
// Todo es PIEDRA salvo lo excavado; la generación es una función pura de (x, y, z): los pasillos, la sala de la estación y el túnel del viaje
// se calculan UNA vez al crear el generador y se reparten por trozos, así un trozo nunca necesita a sus vecinos (ver docs/MUNDO.md).
// Suelo del piso 1: y = 40 (el primer aire es y = 41). Los minerales salen en vetas pequeñas por toda la roca y más seguidos junto a los pasillos.
import { B, H, CS } from './world.js';
import { hash, noise, sm, clamp } from './noise.js';
import { createFloor2, FLOOR2, Y2 } from './minegen2.js';
import { createFloor3, FLOOR3, Y3 } from './minegen3.js';

export const FLOOR = 40, Y0 = FLOOR + 1; // primer bloque de aire del piso 1
export const GRID = [32, 48, 64, 80, 96, 112, 128, 144]; // líneas de pasillos (en x y en z), cada 16 bloques
const MID = 3; // índice de la línea 80 (la sala de la estación está en el cruce 80,80)
// Sala de la estación: interior x 72..87 (16) × z 76..85 (10) × y 41..46 (6 de alto)
export const STATION = { x0: 72, x1: 87, z0: 76, z1: 85, cx: 80, cz: 80,
  spawn: { x: 82.5, y: Y0 + .01, z: 78.4, yaw: Math.PI * 1.2 }, // al bajarse del vagón: junto a la vía, mirando hacia el minero
  miner: { x: 84.7, y: Y0, z: 82.9 }, mesa: { x: 85, z: 83 }, // el minero se vuelve hacia el niño (mine.js)
  ret: { x0: 74.5, x1: 78.5, z: 77.5, cart: 77.2 }, buffer: { x: 86, z: 80 } }; // vía corta del vagón de vuelta (z 77,5) y tope de la vía del viaje

// ---- El viaje en vagoneta: puntos de control → curva Catmull-Rom → muestras cada ~0,5 bloques ----
// Empieza arriba (y ≈ 56) sobre la zona de pasillos (siempre por encima de y 49), baja en espiral por la franja oeste y acaba en línea recta por el pasillo
// de la línea z=80 hasta el tope de la estación. py = altura de los raíles; el suelo del túnel queda en floor(py - .12).
const RAIL_Y = Y0 + .12;
const CTRL = [[46, 56.0, 18], [62, 55.2, 14], [76, 54.6, 24], [72, 52.6, 40], [52, 52.2, 46], [34, 50.2, 56], [18, 49.0, 62], [10, 46.0, 70], [14, 43.6, 78], [28, 41.6, 80.5], [40, RAIL_Y, 80.5], [58, RAIL_Y, 80.5], [84.5, RAIL_Y, 80.5]];
function buildRide() {
  const n = CTRL.length, dense = [];
  const cr = (a, b, c, d, t, i) => .5 * (2 * b[i] + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t * t * t);
  for (let k = 0; k < n - 1; k++) {
    const a = CTRL[Math.max(0, k - 1)], b = CTRL[k], c = CTRL[k + 1], d = CTRL[Math.min(n - 1, k + 2)];
    for (let j = 0; j < 48; j++) { const t = j / 48; dense.push([cr(a, b, c, d, t, 0), Math.max(RAIL_Y, cr(a, b, c, d, t, 1)), cr(a, b, c, d, t, 2)]); }
  }
  dense.push(CTRL[n - 1].slice());
  const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1], dense[i][2] - dense[i - 1][2]));
  const len = cum[cum.length - 1], N = Math.floor(len / .5) + 1, x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), s = new Float32Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) { // remuestreo por longitud de arco
    const d = Math.min(len, i * len / (N - 1)); while (j < cum.length - 2 && cum[j + 1] < d) j++;
    const u = (d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    x[i] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * u; y[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * u; z[i] = dense[j][2] + (dense[j + 1][2] - dense[j][2]) * u; s[i] = d;
  }
  // Velocidad según la pendiente (más rápido cuesta abajo, nunca se para); frena suave en los últimos metros hasta el tope.
  const t = new Float32Array(N), ds = len / (N - 1), vel = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 6), b = Math.min(N - 1, i + 6), dh = Math.hypot(x[b] - x[a], z[b] - z[a]) || 1, slope = (y[b] - y[a]) / dh;
    let v = clamp(6.0 + 26 * -slope, 5.0, 11); const rest = len - s[i]; if (rest < 14) v = Math.min(v, 1.5 + rest * .36);
    vel[i] = v;
  }
  for (let i = 1; i < N; i++) t[i] = t[i - 1] + ds / ((vel[i] + vel[i - 1]) / 2);
  const time = t[N - 1]; let short = N - 1; while (short > 0 && time - t[short] < 8) short--; // el viaje corto: los últimos ~8 s
  return { n: N, x, y, z, s, t, len, time, short, step: ds };
}

// ---- La vía de la estación (tanda 2): sale de la sala hacia el norte por el pasillo de la línea x=80 hasta un cofrecito con un regalo 🎁. Las celdas A y B las dibuja railnet.js
// (son fijas, no se pueden picar); las 4 del medio (GAP) las tiene que poner Ian con las vías de la mesa. Al llenarlas aparece una vagoneta de regalo en START.
const TX = 80, TRACK_Z = z => [TX, Y0, z];
export const TRACK = { x: TX, y: Y0, start: TRACK_Z(78), reward: TRACK_Z(66), chest: { x: TX + .5, y: Y0, z: 65.5 },
  gap: [74, 73, 72, 71].map(TRACK_Z), fixed: [...[78, 77, 76, 75, 70, 69, 68, 67, 66].map(z => [TX, Y0, z, 'rail'])] };

export const MINE = { ride: buildRide(), station: STATION, floor: FLOOR, grid: GRID, track: TRACK };

const ORE = { carbon: B.CARBON, hierro: B.HIERRO, cobre: B.COBRE, esmeralda: B.ESMERALDA };
export const ORES = [B.CARBON, B.HIERRO, B.COBRE, B.ESMERALDA];

export function createMineGen(seed = 3) {
  const s = seed, hh = (a, b, k) => hash(a, b, s * 131 + k);
  // ---- listas por trozo: cajas de aire (carve), cajas sólidas (build) y columnas del túnel ----
  const key = (cx, cz) => cx * 4096 + cz;
  const carve = new Map(), build = new Map(), tubeCols = new Map(), caverns = [], lamps = [];
  const push = (m, x0, z0, x1, z1, item, pad = 1) => { for (let cz = (z0 - pad) >> 4; cz <= (z1 + pad) >> 4; cz++) for (let cx = (x0 - pad) >> 4; cx <= (x1 + pad) >> 4; cx++) { const k = key(cx, cz); let a = m.get(k); if (!a) m.set(k, a = []); a.push(item); } };
  const air = (x0, y0, z0, x1, y1, z1) => push(carve, x0, z0, x1, z1, [x0, y0, z0, x1, y1, z1]);
  const solid = (x0, y0, z0, x1, y1, z1, id) => push(build, x0, z0, x1, z1, [x0, y0, z0, x1, y1, z1, id], 0);
  const lamp = (x, y, z) => { solid(x, y, z, x, y, z, B.FAROL); lamps.push([x, y, z]); };
  const G = GRID, NG = G.length;

  // ---- pasillos: rejilla de 8x8 cruces; las aristas tienen huecos "al azar" pero todo queda conectado con la sala (la cruz central siempre está) ----
  const hasH = [], hasV = []; // hasH[j][i]: pasillo en la línea z=G[j] entre G[i] y G[i+1]; hasV[i][j]: en la línea x=G[i] entre G[j] y G[j+1]
  for (let a = 0; a < NG; a++) { hasH.push([]); hasV.push([]); for (let b = 0; b < NG - 1; b++) { hasH[a].push(a === MID || hh(a, b, 1) > .3); hasV[a].push(a === MID || hh(a, b, 2) > .3); } }
  { // conectividad: desde la sala se alcanzan todos los cruces (si falta alguno, se abre la arista que lo une)
    const seen = Array.from({ length: NG }, () => new Array(NG).fill(false)); seen[MID][MID] = true;
    for (let guard = 0; guard < NG * NG; guard++) {
      let ch = false; const q = [[MID, MID]]; seen.forEach(r => r.fill(false)); seen[MID][MID] = true;
      while (q.length) { const [i, j] = q.pop(); // i = índice en x, j = índice en z
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= NG || nj >= NG || seen[nj][ni]) continue;
          const open = dj === 0 ? hasH[j][Math.min(i, ni)] : hasV[i][Math.min(j, nj)]; if (open) { seen[nj][ni] = true; q.push([ni, nj]); } } }
      outer: for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) if (!seen[j][i]) { // cruce sin conectar: se abre una arista con un vecino ya conectado
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= NG || nj >= NG || !seen[nj][ni]) continue;
          if (dj === 0) hasH[j][Math.min(i, ni)] = true; else hasV[i][Math.min(j, nj)] = true; ch = true; break outer; } }
      if (!ch) break;
    }
  }
  const nodeOpen = (i, j) => (i > 0 && hasH[j][i - 1]) || (i < NG - 1 && hasH[j][i]) || (j > 0 && hasV[i][j - 1]) || (j < NG - 1 && hasV[i][j]);
  // cuevas grandes (algunos cruces; no en la sala ni en la franja del viaje)
  for (let j = 0; j < NG; j++) for (let i = 1; i < NG; i++) {
    if ((i === MID && j === MID) || !nodeOpen(i, j) || hh(i, j, 5) > .3) continue;
    caverns.push({ cx: G[i] + .5 + (hh(i, j, 6) - .5) * 4, cz: G[j] + .5 + (hh(i, j, 7) - .5) * 4, rx: 4 + hh(i, j, 8) * 3, rz: 4 + hh(i, j, 9) * 3, id: i * 16 + j });
  }
  const inCavern = (x, z, m = 1.5) => caverns.some(c => Math.hypot((x - c.cx) / (c.rx + m), (z - c.cz) / (c.rz + m)) < 1);
  for (const c of caverns) { const r = Math.ceil(Math.max(c.rx, c.rz)) + 3; push(carve, Math.floor(c.cx) - r, Math.floor(c.cz) - r, Math.floor(c.cx) + r, Math.floor(c.cz) + r, c); }
  // cajas de los pasillos (3 de ancho × 4 de alto) y marcos de madera cada 6 bloques
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG - 1; i++) {
    if (hasH[j][i]) { const a = G[i], b = G[i + 1], z = G[j]; air(a - 1, Y0, z - 1, b + 1, Y0 + 3, z + 1); for (const o of [5, 11]) frame(a + o, z, 'x', i + j + o); }
    if (hasV[i][j]) { const a = G[j], b = G[j + 1], x = G[i]; air(x - 1, Y0, a - 1, x + 1, Y0 + 3, b + 1); for (const o of [5, 11]) frame(x, a + o, 'z', i + j + o + 7); }
  }
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) if (nodeOpen(i, j)) air(G[i] - 1, Y0, G[j] - 1, G[i] + 1, Y0 + 3, G[j] + 1);
  // callejones sin salida: un tramo de 9 que termina en una salita (solo hacia donde no hay pasillo)
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
    if (!nodeOpen(i, j) || hh(i, j, 11) > .5) continue;
    const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let q = 0; q < 4; q++) { const [di, dj] = dir[(q + Math.floor(hh(i, j, 12) * 4)) % 4], ni = i + di, nj = j + dj;
      const out = ni < 0 || nj < 0 || ni >= NG || nj >= NG, edge = out ? false : (dj === 0 ? hasH[j][Math.min(i, ni)] : hasV[i][Math.min(j, nj)]);
      if (edge) continue; const x = G[i], z = G[j], ex = x + di * 10, ez = z + dj * 10; // solo se usa una dirección por cruce
      air(Math.min(x, ex) - (dj ? 1 : 0), Y0, Math.min(z, ez) - (di ? 1 : 0), Math.max(x, ex) + (dj ? 1 : 0), Y0 + 3, Math.max(z, ez) + (di ? 1 : 0)); air(ex - 2, Y0, ez - 2, ex + 2, Y0 + 3, ez + 2); break; }
  }
  function frame(x, z, ax, k) { // marco de madera: 2 postes de tronco en las paredes + viga de tablones en el techo (+ farol en algunos)
    if (inCavern(x, z)) return;
    const a = ax === 'x' ? [x, z - 2, x, z + 2] : [x - 2, z, x + 2, z];
    const p1 = ax === 'x' ? [x, z - 2] : [x - 2, z], p2 = ax === 'x' ? [x, z + 2] : [x + 2, z];
    solid(p1[0], Y0, p1[1], p1[0], Y0 + 3, p1[1], B.LOG); solid(p2[0], Y0, p2[1], p2[0], Y0 + 3, p2[1], B.LOG);
    solid(a[0], Y0 + 4, a[1], a[2], Y0 + 4, a[3], B.PLANK);
    if (hash(x, z, s + 77 + k) < .45) lamp(p1[0], Y0 + 2, p1[1]); else if (hash(x, z, s + 78 + k) < .2) lamp(p2[0], Y0 + 2, p2[1]);
  }

  // ---- la sala de la estación: suelo de tablones, pilares de tronco, vigas, faroles ----
  { const S = STATION;
    air(S.x0, Y0, S.z0, S.x1, Y0 + 5, S.z1);
    solid(S.x0, FLOOR, S.z0, S.x1, FLOOR, S.z1, B.PLANK);
    for (const x of [74, 78, 82, 86]) for (const z of [S.z0, S.z1]) { if (x === 74 && z === S.z1) continue; /* aquí está el hueco del ascensor (tanda 3) */ solid(x, Y0, z, x, Y0 + 4, z, B.LOG); lamp(x, Y0 + 3, z); solid(x, Y0 + 5, S.z0, x, Y0 + 5, S.z1, B.PLANK); }
    solid(S.x0, Y0 + 5, S.z0, S.x1, Y0 + 5, S.z0, B.PLANK); solid(S.x0, Y0 + 5, S.z1, S.x1, Y0 + 5, S.z1, B.PLANK);
    lamp(S.x0 - 1, Y0 + 3, S.z0 + 2); lamp(S.x0 - 1, Y0 + 3, S.z1 - 2); lamp(S.x1 + 1, Y0 + 3, S.z0 + 2); lamp(S.x1 + 1, Y0 + 3, S.z1 - 2); // en las paredes de los lados
    // tope del final de la vía: dos bloques rojos con un tronco detrás
    solid(S.buffer.x, Y0, S.buffer.z, S.buffer.x, Y0 + 1, S.buffer.z, B.LANA_ROJA); solid(S.buffer.x + 1, Y0, S.buffer.z - 1, S.buffer.x + 1, Y0 + 2, S.buffer.z + 1, B.LOG);
    // vía corta del vagón de vuelta: tope de tronco en el extremo oeste
    solid(73, Y0, 77, 73, Y0 + 1, 77, B.LOG);
    // mesa del minero (decorado: el taller llega en la tanda 2): tablones con patas de tronco y un farol encima
    const m = S.mesa; solid(m.x, Y0, m.z, m.x + 1, Y0, m.z + 1, B.PLANK); lamp(m.x + 1, Y0 + 1, m.z + 1); solid(m.x - 1, Y0, m.z + 1, m.x - 1, Y0, m.z + 1, B.LOG); // mesa 2x2 con un farol y un taburete
  }

  // ---- el túnel del viaje: columnas de aire alrededor de la curva, marcos y faroles cada ~10 bloques ----
  { const R = MINE.ride, cols = new Map();
    for (let i = 0; i < R.n; i++) {
      const x = R.x[i], y = R.y[i], z = R.z[i], T = Math.floor(y - .12 + 1e-4);
      for (let iz = Math.floor(z - 2); iz <= Math.floor(z + 2); iz++) for (let ix = Math.floor(x - 2); ix <= Math.floor(x + 2); ix++) {
        if (Math.hypot(ix + .5 - x, iz + .5 - z) > 1.7) continue;
        const k = ix * 1024 + iz, c = cols.get(k); if (!c) cols.set(k, [ix, iz, T, T]); else { if (T < c[2]) c[2] = T; if (T > c[3]) c[3] = T; }
      }
    }
    for (const c of cols.values()) { const k = key(c[0] >> 4, c[1] >> 4); let a = tubeCols.get(k); if (!a) tubeCols.set(k, a = []); a.push(c); }
    const hx = R.x[0], hz = R.z[0]; // sala de salida: un hueco redondo al principio del túnel
    air(Math.floor(hx) - 3, Math.floor(R.y[0] - .12), Math.floor(hz) - 3, Math.floor(hx) + 3, Math.floor(R.y[0] - .12) + 4, Math.floor(hz) + 3);
    for (let i = 14; i < R.n - 30; i += 20) { // un marco cada 10 bloques
      const dx = R.x[i + 1] - R.x[i - 1], dz = R.z[i + 1] - R.z[i - 1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, T = Math.floor(R.y[i] - .12 + 1e-4);
      if (R.x[i] > 28 && R.z[i] > 78 && R.z[i] < 83) continue; // el último tramo ya es el pasillo con sus marcos
      const a = [Math.floor(R.x[i] + nx * 2.3), Math.floor(R.z[i] + nz * 2.3)], b = [Math.floor(R.x[i] - nx * 2.3), Math.floor(R.z[i] - nz * 2.3)];
      solid(a[0], T, a[1], a[0], T + 3, a[1], B.LOG); solid(b[0], T, b[1], b[0], T + 3, b[1], B.LOG);
      for (let u = -2.3; u <= 2.31; u += .5) { const bx = Math.floor(R.x[i] + nx * u), bz = Math.floor(R.z[i] + nz * u); solid(bx, T + 5, bz, bx, T + 5, bz, B.PLANK); }
      lamp(a[0], T + 2, a[1]); if (((i / 20) | 0) % 2) lamp(b[0], T + 2, b[1]);
    }
  }

  // ---- piso 2 (tanda 3): cuevas de cristal, ascensor, rampa, lago y geodas (minegen2.js) ----
  const F2 = createFloor2(s, { air, solid, lamp });
  for (const c of F2.caverns) { const r = Math.ceil(Math.max(c.rx, c.rz) * 1.5) + 3; push(carve, Math.floor(c.cx) - r, Math.floor(c.cz) - r, Math.floor(c.cx) + r, Math.floor(c.cz) + r, c); }

  // ---- piso 3 (tanda 4): corazón de lava, sala de llegada, rampa y cámara del tesoro (minegen3.js) ----
  const F3 = createFloor3(s, { air, solid, lamp });
  for (const c of F3.caverns) { const r = Math.ceil(Math.max(c.rx, c.rz)) + 3; push(carve, Math.floor(c.cx) - r, Math.floor(c.cz) - r, Math.floor(c.cx) + r, Math.floor(c.cz) + r, c); }

  // ---- minerales: vetas de 2-5 bloques en celdas de 8x8x8 (por toda la roca) ----
  const VEIN = [[B.CARBON, .62, 31], [B.HIERRO, .56, 32], [B.COBRE, .38, 33], [B.ESMERALDA, .07, 34]]; // [id, probabilidad por celda, semilla]
  const VEIN2 = [[B.CARBON, .2, 31], [B.HIERRO, .22, 32], [B.COBRE, .18, 33], [B.ESMERALDA, .05, 34], [B.AMATISTA, .5, 35], [B.RUBI, .07, 36]]; // piso 2 (celdas de y < 32): amatista bastante, rubí raro, lo de arriba poco
  const VEIN3 = [[B.DIAMANTE, .06, 37], [B.RUBI, .1, 36], [B.AMATISTA, .16, 35], [B.MAGMA, .16, 38], [B.HIERRO, .05, 32], [B.CARBON, .06, 31]]; // piso 3 (celdas de y < 16)
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function veins(data, cx, cz) {
    for (let cy = 0; cy < 8; cy++) for (let qz = 0; qz < 2; qz++) for (let qx = 0; qx < 2; qx++) {
      const gx = (cx << 1) + qx, gz = (cz << 1) + qz;
      for (const [id, p, k] of cy < 2 ? VEIN3 : cy < 4 ? VEIN2 : VEIN) {
        const h0 = hash(gx + cy * 131, gz - cy * 77, s * 7 + k); if (h0 > p) continue;
        let x = 2 + ((h0 * 977) % 1) * 4 | 0, y = 2 + (hash(gx, gz + cy, s + k + 5) * 4 | 0), z = 2 + (hash(gx + cy, gz, s + k + 9) * 4 | 0);
        const n = 2 + (hash(gx * 3, gz * 5 + cy, s + k + 13) * 4 | 0);
        for (let m = 0; m < n; m++) {
          const wx = (qx << 3) + x, wy = (cy << 3) + y, wz = (qz << 3) + z, i = wx | (wz << 4) | (wy << 8);
          if (wy >= 2 && wy < 62 && data[i] === B.STONE) data[i] = id;
          const d = DIRS[hash(gx + m, gz - m, s + k + 17 + cy) * 6 | 0]; x = clamp(x + d[0], 0, 7); y = clamp(y + d[1], 0, 7); z = clamp(z + d[2], 0, 7);
        }
      }
    }
  }

  // ---- máscara de aire del trozo (con 1 de margen para saber qué piedra toca el aire) ----
  const wbed = new Uint8Array(256), lbed = new Uint8Array(256), PW = 18, mask = new Uint8Array(PW * H * PW), pm = (x, y, z) => (x + 1) + (z + 1) * PW + y * PW * PW; // x, z locales -1..16
  function carveMask(cx, cz) {
    mask.fill(0); const X0 = cx << 4, Z0 = cz << 4; let ymin = H, ymax = -1;
    const boxIn = (x0, y0, z0, x1, y1, z1) => {
      const xa = Math.max(x0, X0 - 1), xb = Math.min(x1, X0 + 16), za = Math.max(z0, Z0 - 1), zb = Math.min(z1, Z0 + 16);
      if (xa > xb || za > zb) return; if (y0 < ymin) ymin = y0; if (y1 > ymax) ymax = y1;
      for (let y = y0; y <= y1; y++) for (let z = za; z <= zb; z++) { const o = pm(xa - X0, y, z - Z0); mask.fill(1, o, o + xb - xa + 1); }
    };
    const kx = [-1, 0, 1], list = [];
    for (const dz of kx) for (const dx of kx) { const a = carve.get(key(cx + dx, cz + dz)); if (a) list.push(a); }
    for (const a of list) for (const it of a) if (it.length === 6) boxIn(it[0], it[1], it[2], it[3], it[4], it[5]);
    wbed.fill(0); lbed.fill(0);
    for (const a of list) for (const c of a) { // cuevas: cúpula con ruido; el aire llega de y 41 hasta la altura del techo en cada columna
      if (c.length === 6) continue;
      if (c.f3) { // piso 3: cúpula propia de cada columna (suelo en y 5, techo hasta y 12)
        const R = Math.ceil(Math.max(c.rx, c.rz)) + 1;
        for (let z = Math.max(Z0 - 1, Math.floor(c.cz) - R); z <= Math.min(Z0 + 16, Math.floor(c.cz) + R); z++) for (let x = Math.max(X0 - 1, Math.floor(c.cx) - R); x <= Math.min(X0 + 16, Math.floor(c.cx) + R); x++) {
          const q = F3.col(c, x, z); if (q) boxIn(x, q.y0, z, x, q.y1, z);
        }
        continue;
      }
      if (c.f2) { // cuevas de cristal (piso 2): forma propia de cada columna (techo alto, montículos y, en el lago, fondo más bajo con agua)
        const R = Math.ceil(Math.max(c.rx, c.rz) * 1.5);
        for (let z = Math.max(Z0 - 1, Math.floor(c.cz) - R); z <= Math.min(Z0 + 16, Math.floor(c.cz) + R); z++) for (let x = Math.max(X0 - 1, Math.floor(c.cx) - R); x <= Math.min(X0 + 16, Math.floor(c.cx) + R); x++) {
          const q = F2.col(c, x, z); if (!q) continue; boxIn(x, q.y0, z, x, q.y1, z);
          if (q.water && x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16) wbed[(x - X0) | ((z - Z0) << 4)] = q.y0;
        }
        continue;
      }
      for (let z = Math.max(Z0 - 1, Math.floor(c.cz - c.rz) - 2); z <= Math.min(Z0 + 16, Math.floor(c.cz + c.rz) + 2); z++) for (let x = Math.max(X0 - 1, Math.floor(c.cx - c.rx) - 2); x <= Math.min(X0 + 16, Math.floor(c.cx + c.rx) + 2); x++) {
        const rho = Math.hypot((x + .5 - c.cx) / c.rx, (z + .5 - c.cz) / c.rz) + (noise(x / 3.2, z / 3.2, s + 9) - .5) * .6; if (rho >= 1) continue;
        const top = Y0 + 2 + Math.floor(4.4 * (1 - rho)); boxIn(x, Y0, z, x, top, z);
      }
    }
    if (F3.lavaChunks.has(key(cx, cz))) { // los canales de lava: el suelo (y 4) queda abierto y la lava va en y 3 (después, en fill)
      for (let z = Z0 - 1; z <= Z0 + 16; z++) for (let x = X0 - 1; x <= X0 + 16; x++) if (F3.lavaAt(x, z)) { boxIn(x, FLOOR3, z, x, FLOOR3, z); if (x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16) lbed[(x - X0) | ((z - Z0) << 4)] = 1; }
    }
    const tc = []; for (const dz of kx) for (const dx of kx) { const a = tubeCols.get(key(cx + dx, cz + dz)); if (a) tc.push(a); }
    for (const a of tc) for (const c of a) if (c[0] >= X0 - 1 && c[0] <= X0 + 16 && c[1] >= Z0 - 1 && c[1] <= Z0 + 16) boxIn(c[0], c[2], c[1], c[0], c[3] + 4, c[1]);
    return [ymin, ymax];
  }

  function fill(data, cx, cz) {
    data.fill(B.STONE);
    veins(data, cx, cz);
    const [y0, y1] = carveMask(cx, cz);
    if (y1 >= 0) {
      for (let y = y0; y <= y1; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) if (mask[pm(x, y, z)]) data[x | (z << 4) | (y << 8)] = B.AIR;
      for (let i = 0; i < 256; i++) if (lbed[i]) data[i | (3 << 8)] = B.LAVA; // lava en y 3 (el aire de encima, y 4, ya está abierto)
      for (let i = 0; i < 256; i++) if (wbed[i]) for (let y = wbed[i]; y < FLOOR2 + 1; y++) data[i | (y << 8)] = B.WATER; // el lago: agua desde el fondo hasta el nivel del suelo (y 20)
      // más minerales en la "piel" de las paredes y el techo (piedra pegada al aire por los lados o por debajo)
      const X0 = cx << 4, Z0 = cz << 4;
      for (let y = Math.max(2, y0 - 1); y <= Math.min(61, y1 + 1); y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const i = x | (z << 4) | (y << 8); if (data[i] !== B.STONE || mask[pm(x, y, z)]) continue;
        if (!(mask[pm(x + 1, y, z)] || mask[pm(x - 1, y, z)] || mask[pm(x, y, z + 1)] || mask[pm(x, y, z - 1)] || mask[pm(x, y - 1, z)])) continue;
        const r = hash(X0 + x + y * 29, Z0 + z - y * 17, s + 41);
        if (y < 14) { // piso 3: sobre todo diamante, rubí, amatista y roca de magma; la piedra de luna es muy rara (las 2 seguras están en la cámara del tesoro)
          const k = hash(X0 + x, Z0 + z, s + 42 + y), m = hash(X0 + x - y, Z0 + z + y, s + 61);
          if (m < .0005) data[i] = B.PIEDRA_LUNA; else if (r < .055) data[i] = k < .17 ? B.DIAMANTE : k < .27 ? B.RUBI : k < .41 ? B.AMATISTA : k < .47 ? B.ESMERALDA : k < .67 ? B.MAGMA : B.OBSIDIANA;
          continue;
        }
        if (y < 36 && r > .94) { data[i] = B.CRISTAL_MORADO; continue; } // piso 2: de vez en cuando un cristal brillante metido en la pared
        if (r > .085) continue;
        const k = hash(X0 + x, Z0 + z, s + 42 + y);
        data[i] = y < 36 ? (k < .5 ? B.AMATISTA : k < .57 ? B.RUBI : k < .7 ? B.CARBON : k < .82 ? B.HIERRO : k < .94 ? B.COBRE : B.ESMERALDA) // piso 2: sobre todo amatista, rubí raro
          : k < .36 ? B.CARBON : k < .7 ? B.HIERRO : k < .93 ? B.COBRE : B.ESMERALDA;
      }
    }
    if (F3.lavaChunks.has(key(cx, cz))) { // el borde de los canales de lava: roca enfriada (obsidiana) en el suelo y dentro de la pared
      const X0 = cx << 4, Z0 = cz << 4;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        if (F3.lavaAt(X0 + x, Z0 + z) || !(F3.lavaAt(X0 + x + 1, Z0 + z) || F3.lavaAt(X0 + x - 1, Z0 + z) || F3.lavaAt(X0 + x, Z0 + z + 1) || F3.lavaAt(X0 + x, Z0 + z - 1))) continue;
        for (let y = 3; y <= FLOOR3; y++) if (data[x | (z << 4) | (y << 8)] === B.STONE) data[x | (z << 4) | (y << 8)] = B.OBSIDIANA;
      }
    }
    for (let y = 2; y < 14; y++) for (let i = 0; i < 256; i++) if (data[i | (y << 8)] === B.STONE) data[i | (y << 8)] = B.BASALTO; // la roca del piso 3 es basalto oscuro
    const b = build.get(key(cx, cz));
    if (b) for (const [xa, ya, za, xb, yb, zb, id] of b) {
      const x0 = Math.max(xa, cx << 4), x1 = Math.min(xb, (cx << 4) + 15), z0 = Math.max(za, cz << 4), z1 = Math.min(zb, (cz << 4) + 15);
      for (let y = Math.max(2, ya); y <= Math.min(61, yb); y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) data[(x & 15) | ((z & 15) << 4) | (y << 8)] = id;
    }
    for (let i = 0; i < 512; i++) data[i] = B.STONE; // las dos capas de abajo y de arriba siempre son piedra
    for (let i = CS * CS * (H - 2); i < CS * CS * H; i++) data[i] = B.STONE;
  }
  return { sea: 0, spawn: { ...STATION.spawn }, fill, lamps, caverns, station: STATION, f2: F2, f3: F3 };
}
