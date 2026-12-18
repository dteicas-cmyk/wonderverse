// Mundo subterráneo (tanda 3): piso 2, "las cuevas de cristal", el hueco del ascensor y la rampa de bajada desde el piso 1.
// Todo es una función pura de la semilla: createFloor2(s, api) solo APUNTA cajas de aire/sólidas con api.air/api.solid (que minegen.js reparte por trozos),
// y da col(c, x, z) = forma de cada caverna en una columna (minegen.js la usa al calcular la máscara de aire de cada trozo).
// Suelo del piso 2: y = 20 (el primer aire es y = 21). Techo de las cuevas más altas: y = 32 → siempre ≥ 6 bloques de roca bajo el suelo del piso 1 (y = 40).
import { B } from './world.js';
import { hash, noise } from './noise.js';

export const FLOOR2 = 20, Y2 = 21;
// Hueco del ascensor: 3x3 en la esquina suroeste de la sala de la estación (x 72..74, z 83..85). Baja de y 40 (suelo del piso 1) a y 21 (aire del piso 2).
export const SHAFT = { x0: 72, x1: 74, z0: 83, z1: 85, cx: 73.5, cz: 84.5, top: 41, bottom: Y2, lidY: 40, // top/bottom = altura de pisar en cada piso
  exit1: { x: 76.3, z: 84.5 }, exit2: { x: 76.3, z: 84.5 } }; // por dónde sale el niño de la cabina en cada piso (hacia el este, mirando a la sala)
// Sala de llegada del piso 2 (junto al ascensor): interior x 64..80 × z 80..88 × y 21..26.
export const HALL2 = { x0: 64, x1: 80, z0: 80, z1: 88, spawn: { x: 77.5, y: Y2 + .01, z: 84.5, yaw: Math.PI / 2 } };
// Cavernas del piso 2 (centro, radios, altura del aire 8..12). La 4 es el lago.
const CAVS = [
  { cx: 40, cz: 40, rx: 14, rz: 12, h: 11 }, { cx: 112, cz: 36, rx: 13, rz: 15, h: 12 }, { cx: 30, cz: 100, rx: 13, rz: 13, h: 10 }, { cx: 90, cz: 56, rx: 11, rz: 10, h: 10 },
  { cx: 125, cz: 98, rx: 17, rz: 14, h: 12, lake: true }, { cx: 82, cz: 122, rx: 14, rz: 12, h: 11 }, { cx: 28, cz: 142, rx: 12, rz: 11, h: 9 }, { cx: 136, cz: 142, rx: 12, rz: 12, h: 10 },
];
const HC = { x: 72, z: 84 }; // centro de la sala (para los túneles)
const LINKS = [['h', 3], ['h', 5], ['h', 2], [3, 0], [3, 1], [1, 4], [5, 4], [5, 6], [5, 7], [4, 7], [2, 6], [0, 2]]; // túneles anchos entre cavernas
// La rampa que baja del piso 1 al 2: entra por el pasillo norte de la estación (x 82, z 67) y da dos vueltas cuadradas (la 2.ª justo debajo de la 1.ª, 10 bloques más abajo).
const RAMP_LOOP = { x0: 85, x1: 91, z0: 67, z1: 73, cx: 88, cz: 70 };

export function createFloor2(s, { air, solid, lamp }) {
  const hh = (a, b, k) => hash(a, b, s * 131 + 400 + k);
  const caverns = CAVS.map((c, id) => ({ ...c, id, f2: true }));

  // Forma de una caverna en la columna (x, z): { y0 (primer aire), y1 (último aire), rho, water } o null. Suelo llano con algún montículo de 1; el lago baja 2-4.
  function col(c, x, z) {
    const rho = Math.hypot((x + .5 - c.cx) / c.rx, (z + .5 - c.cz) / c.rz) + (noise(x / 4.5, z / 4.5, s + 21) - .5) * .5 + (noise(x / 2.1, z / 2.1, s + 22) - .5) * .14;
    if (rho >= 1) return null;
    const top0 = Y2 + 2 + Math.floor((c.h - 3) * Math.min(1, Math.pow(1 - rho, .55) * 1.2)), top = Math.min(Y2 + c.h - 1, top0 + Math.round((noise(x / 3, z / 3, s + 23) - .5) * 1.6));
    let y0 = Y2;
    if (c.lake && rho < .62) y0 = Y2 - (2 + Math.min(2, Math.floor(3 * (1 - rho / .62)))); // fondo del lago: 2, 3 o 4 de agua
    else if (rho > .2 && noise(x / 5, z / 5, s + 24) > .74) y0 = Y2 + 1; // montículo
    return { y0, y1: Math.max(top, y0 + 3), rho, water: y0 < Y2 };
  }
  const anyCol = (x, z) => { for (const c of caverns) if (col(c, x, z)) return c; return null; };

  // ---- túneles anchos (5) y algo sinuosos entre cavernas ----
  const pt = id => id === 'h' ? HC : caverns[id];
  LINKS.forEach(([a, b], k) => {
    const A = pt(a), Bp = pt(b), ax = A.cx ?? A.x, az = A.cz ?? A.z, bx = Bp.cx ?? Bp.x, bz = Bp.cz ?? Bp.z, L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L);
    const nx = -(bz - az) / L, nz = (bx - ax) / L, amp = 2.5 + hh(k, 1, 1) * 4, fr = 1 + Math.floor(hh(k, 2, 2) * 2), ph = hh(k, 3, 3) * 6.28;
    for (let i = 0; i <= n; i++) {
      const t = i / n, off = amp * Math.sin(Math.PI * t * fr + ph) * Math.sqrt(Math.sin(Math.PI * t)), x = Math.round(ax + (bx - ax) * t + nx * off), z = Math.round(az + (bz - az) * t + nz * off);
      const h = 4 + (noise(x / 6, z / 6, s + 25) > .6 ? 1 : 0); // 5 o 6 de aire
      air(x - 2, Y2, z - 1, x + 2, Y2 + h, z + 1); air(x - 1, Y2, z - 2, x + 1, Y2 + h, z + 2);
    }
  });

  // ---- sala de llegada con el hueco del ascensor ----
  { const H = HALL2;
    air(H.x0, Y2, H.z0, H.x1, Y2 + 5, H.z1);
    solid(H.x0, FLOOR2, H.z0, H.x1, FLOOR2, H.z1, B.PLANK);
    for (const x of [66, 70, 78]) for (const z of [81, 87]) { solid(x, Y2, z, x, Y2 + 4, z, B.LOG); lamp(x, Y2 + 3, z); solid(x, Y2 + 5, H.z0, x, Y2 + 5, H.z1, B.PLANK); } // pilares con farol y vigas
    lamp(H.x0 - 1, Y2 + 3, 82); lamp(H.x0 - 1, Y2 + 3, 86); lamp(H.x1 + 1, Y2 + 3, 82); lamp(H.x1 + 1, Y2 + 3, 86);
    // el hueco del ascensor sube desde la sala hasta la sala del piso 1 (aire de y 21 a 40: abre también el suelo de tablones de arriba)
    const S = SHAFT; air(S.x0, Y2, S.z0, S.x1, SHAFT.lidY, S.z1); solid(S.x0, SHAFT.lidY, S.z0, S.x1, SHAFT.lidY, S.z1, B.AIR); // (el aire va DESPUÉS de los tablones de la sala de arriba)
    for (const y of [26, 31, 36]) { lamp(S.x0 - 1, y, S.cz | 0); lamp(S.cx | 0, y + 1, S.z1 + 1); } // faroles en las paredes del hueco
  }

  // ---- la rampa ----
  const ramp = { cells: [], exit: null };
  { const cells = [], add = (x, z) => cells.push([x, z]);
    for (let x = 82; x <= 84; x++) add(x, 67);
    const L = RAMP_LOOP;
    for (let lap = 0; lap < 2; lap++) {
      for (let x = L.x0; x <= L.x1; x++) add(x, L.z0); for (let z = L.z0 + 1; z <= L.z1; z++) add(L.x1, z);
      for (let x = L.x1 - 1; x >= L.x0; x--) add(x, L.z1); for (let z = L.z1 - 1; z > L.z0; z--) add(L.x0, z);
    }
    const N = cells.length, fb = k => 40 - Math.floor((k + 1) * 20 / N); // altura del suelo (bloque) de cada celda: de 40 a 20, una bajada cada ~2,5 celdas
    cells.forEach(([x, z], k) => {
      const f = fb(k); air(x - 1, f + 1, z - 1, x + 1, f + 4, z + 1); ramp.cells.push([x, f, z]);
      if (k % 7 === 3 && k < N - 1) { // faroles en la pared de fuera
        const [nx, nz] = cells[k + 1], dx = nx - x, dz = nz - z, c1 = [x - dz * 2, z + dx * 2], c2 = [x + dz * 2, z - dx * 2];
        const out = Math.hypot(c1[0] - L.cx, c1[1] - L.cz) > Math.hypot(c2[0] - L.cx, c2[1] - L.cz) ? c1 : c2; lamp(out[0], f + 3, out[1]);
      }
    });
    for (let z = 66; z >= 61; z--) { air(84, FLOOR2 + 1, z - 1, 86, FLOOR2 + 4, z + 1); ramp.cells.push([85, FLOOR2, z]); } // salida al piso 2 (hacia la caverna 3)
    ramp.exit = { x: 85.5, y: Y2 + .01, z: 62.5 }; ramp.entry = { x: 82.5, y: 41, z: 67.5 };
    lamp(82, 43, 65); lamp(82, 43, 69); // dos faroles a la entrada
  }

  // ---- racimos de cristal (suelo y techo) en cada caverna; en el lago, en el fondo ----
  const spire = (x, y, z, hgt, id) => solid(x, y, z, x, y + hgt - 1, z, id);
  const lake = { cx: 0, cz: 0, shore: null, ruby: [] }, clusters = [];
  caverns.forEach(c => {
    const nc = c.lake ? 8 : 10 + Math.floor(hh(c.id, 4, 4) * 6);
    for (let i = 0; i < nc; i++) { // racimos en el suelo
      const a = hh(c.id, i, 5) * 6.283, f = .22 + hh(c.id, i, 6) * .5, x = Math.round(c.cx + Math.cos(a) * c.rx * f), z = Math.round(c.cz + Math.sin(a) * c.rz * f), q = col(c, x, z);
      if (!q || q.water || q.y0 !== Y2 || Math.hypot(x - 85, z - 64) < 6 || Math.hypot(x - HC.x, z - HC.z) < 18) continue;
      spire(x, Y2, z, 3 + Math.floor(hh(i, c.id, 7) * 4), B.CRISTAL_MORADO); clusters.push({ x, z, cav: c.id });
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = hh(x + dx * 7, z + dz * 5, 8); if (k < .6) { const q2 = col(c, x + dx, z + dz); if (q2 && !q2.water && q2.y0 === Y2) spire(x + dx, Y2, z + dz, 1 + Math.floor(k * 4), k < .3 ? B.AMATISTA : B.CRISTAL_MORADO); } }
    }
    for (let i = 0; i < 4; i++) { // cristales colgando del techo
      const a = hh(c.id, i, 9) * 6.283, f = .25 + hh(c.id, i, 10) * .4, x = Math.round(c.cx + Math.cos(a) * c.rx * f), z = Math.round(c.cz + Math.sin(a) * c.rz * f), q = col(c, x, z);
      if (!q || q.rho > .8 || Math.hypot(x - HC.x, z - HC.z) < 18) continue; const len = 2 + Math.floor(hh(i, c.id, 11) * 3); spire(x, q.y1 - len + 1, z, len, B.CRISTAL_MORADO);
    }
    if (c.lake) { // el lago: cristales brillando en el fondo y tres rubíes a la vista
      lake.cx = c.cx; lake.cz = c.cz;
      for (let i = 0; i < 9; i++) {
        const a = hh(c.id, i, 12) * 6.283, f = .08 + hh(c.id, i, 13) * .48, x = Math.round(c.cx + Math.cos(a) * c.rx * f), z = Math.round(c.cz + Math.sin(a) * c.rz * f), q = col(c, x, z);
        if (!q || !q.water) continue; spire(x, q.y0, z, 1 + Math.floor(hh(i, c.id, 14) * (Y2 - q.y0 + 1)), i % 3 === 0 ? B.AMATISTA : B.CRISTAL_MORADO);
      }
      for (let i = 0; i < 40 && lake.ruby.length < 3; i++) {
        const a = hh(c.id, i, 15) * 6.283, f = .1 + hh(c.id, i, 16) * .42, x = Math.round(c.cx + Math.cos(a) * c.rx * f), z = Math.round(c.cz + Math.sin(a) * c.rz * f), q = col(c, x, z);
        if (!q || !q.water || lake.ruby.some(r => Math.hypot(r[0] - x, r[1] - z) < 4)) continue; solid(x, q.y0 - 1, z, x, q.y0 - 1, z, B.RUBI); lake.ruby.push([x, q.y0 - 1, z]);
      }
      // orilla seca desde donde se ve el lago (en la dirección de la sala de llegada)
      const dx = HC.x - c.cx, dz = HC.z - c.cz, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      for (let r = 4; r < 22; r += .5) { const x = Math.floor(c.cx + ux * r), z = Math.floor(c.cz + uz * r), q = col(c, x, z); if (q && !q.water && q.y0 === Y2 && q.rho > .66) { lake.shore = { x: x + .5, y: Y2 + .01, z: z + .5, yaw: Math.atan2(ux, uz) }; break; } }
    }
  });

  // ---- geodas: esferas de radio ~2 en las paredes (cáscara de GEODA, cristal morado por dentro, hueco en medio) ----
  const geodes = [], per = [2, 1, 2, 1, 2, 2, 1, 1];
  caverns.forEach(c => {
    for (let i = 0; i < per[c.id]; i++) {
      const a = (hh(c.id, i, 17) + i * .5) * 6.283, dx = Math.cos(a), dz = Math.sin(a); let f = .5;
      for (; f < 1.5; f += .02) if (!col(c, Math.floor(c.cx + dx * c.rx * f), Math.floor(c.cz + dz * c.rz * f))) break; // hasta la pared
      const gx = Math.round(c.cx + dx * c.rx * f + dx * .9), gz = Math.round(c.cz + dz * c.rz * f + dz * .9), gy = Y2 + 2 + (hh(c.id, i, 18) < .5 ? 0 : 1);
      if (Math.hypot(gx - HC.x, gz - HC.z) < 16 || geodes.some(g => Math.hypot(g.x - gx, g.z - gz) < 6)) continue;
      geodes.push({ id: geodes.length, x: gx, y: gy, z: gz, cav: c.id });
    }
  });
  for (const g of geodes) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
    const d = Math.hypot(dx, dy, dz); if (d > 2.3) continue; solid(g.x + dx, g.y + dy, g.z + dz, g.x + dx, g.y + dy, g.z + dz, d <= 1.05 ? B.AIR : d <= 1.8 ? B.CRISTAL_MORADO : B.GEODA);
  }
  return { caverns, col, anyCol, geodes, lake, ramp, clusters, hall: HALL2, shaft: SHAFT };
}
