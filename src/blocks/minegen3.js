// Mundo subterráneo (tanda 4): piso 3, "el corazón de lava", la sala de llegada del ascensor, la rampa que baja del piso 2 y la cámara del tesoro.
// Igual que minegen2.js: createFloor3(s, api, F2) solo APUNTA cajas con api.air / api.solid (minegen.js las reparte por trozos) y da
//   col(c, x, z) = forma de cada caverna en una columna y lavaAt(x, z) = ¿hay lava en esa columna? (minegen.js lo usa al hacer la máscara de aire de cada trozo).
// Suelo del piso 3: y = 4 (el primer aire es y = 5). El aire llega como mucho a y = 12 → bajo el fondo del lago del piso 2 (y 17) quedan SIEMPRE ≥ 4 bloques de roca (13..16).
// La lava es un canal: lecho de roca en y 2, lava en y 3 (superficie dibujada a 3,88) y aire en y 4, o sea, 1 bloque por debajo del suelo. Nunca toca la pared de la cueva
// (solo donde rho < .8): siempre hay un anillo de suelo para rodearla, así que ninguna cueva queda partida. Única excepción a propósito: el río del túnel de la cámara del tesoro,
// que hay que cruzar con 3 bloques puestos por Ian (cualquier bloque vale).
import { B } from './world.js';
import { hash, noise } from './noise.js';
import { FLOOR2, SHAFT } from './minegen2.js';

export const FLOOR3 = 4, Y3 = 5, TOP3 = 12;
// Sala de llegada del piso 3: justo debajo de la del piso 2 (mismo rectángulo), con el hueco del ascensor en su esquina suroeste (SHAFT).
export const HALL3 = { x0: 64, x1: 80, z0: 80, z1: 88, spawn: { x: 77.5, y: Y3 + .01, z: 84.5, yaw: Math.PI / 2 } };
const HC = { x: 72, z: 84 };
// Cavernas (centro, radios, altura del aire 7..8) y sus ríos (ángulos desde donde entran) y charcos. La 6 es la cámara del tesoro.
const CAVS = [
  { cx: 100, cz: 92, rx: 17, rz: 15, h: 8, rivers: [3.14, -0.7], pool: { dx: .05, dz: 0, r: 6 } }, // el corazón
  { cx: 52, cz: 122, rx: 13, rz: 12, h: 7, rivers: [0.6], pool: { dx: -.2, dz: .1, r: 3.5 } },
  { cx: 78, cz: 48, rx: 14, rz: 12, h: 8, rivers: [2.2, -2.2], pool: { dx: .1, dz: -.1, r: 3.5 } },
  { cx: 128, cz: 52, rx: 12, rz: 11, h: 7, rivers: [1.2], pool: { dx: .1, dz: .15, r: 4 } },
  { cx: 100, cz: 140, rx: 14, rz: 12, h: 8, rivers: [-1.8], pool: { dx: 0, dz: 0, r: 4.5 } },
  { cx: 36, cz: 70, rx: 12, rz: 12, h: 7, rivers: [.2], pool: { dx: -.1, dz: .1, r: 3 } },
  { cx: 150, cz: 100, rx: 10, rz: 9, h: 8, vault: true },
];
const LINKS = [['h', 0], ['h', 1], [0, 4], [0, 3], [5, 2], [2, 3], [1, 4], [1, 5]]; // túneles anchos y algo sinuosos
const VT = { z0: 94, z1: 98, x0: 111, x1: 143, band: { x0: 126, x1: 128 } }; // túnel recto a la cámara: 5 de ancho, con el río de lava de 3 de largo en medio
// La rampa que baja del piso 2: entra por el norte de la sala del piso 2 (x 68), da dos vueltas cuadradas y sale en la sala del piso 3.
const RAMP = { x: 68, z0: 70, z1: 76, x0: 62, x1: 68 };

export function createFloor3(s, { air, solid, lamp }) {
  const hh = (a, b, k) => hash(a, b, s * 131 + 700 + k);
  const caverns = CAVS.map((c, id) => ({ ...c, id, f3: true }));
  const vault = caverns[6];

  // Forma de una caverna en la columna (x, z): { y0, y1, rho } o null. Suelo llano con algún montículo de 1; techo en cúpula (nunca por encima de y 12).
  function col(c, x, z) {
    const rho = Math.hypot((x + .5 - c.cx) / c.rx, (z + .5 - c.cz) / c.rz) + (noise(x / 4.5, z / 4.5, s + 51) - .5) * .5 + (noise(x / 2.1, z / 2.1, s + 52) - .5) * .14;
    if (rho >= 1) return null;
    const top0 = Y3 + 2 + Math.floor((c.h - 3) * Math.min(1, Math.pow(1 - rho, .55) * 1.2)), top = Math.min(TOP3, Y3 + c.h - 1, top0 + Math.round((noise(x / 3, z / 3, s + 53) - .5) * 1.6));
    let y0 = Y3; if (rho > .2 && noise(x / 5, z / 5, s + 54) > .78) y0 = Y3 + 1; // montículo
    return { y0, y1: Math.max(top, y0 + 3), rho };
  }

  // ---- túneles ----
  const pt = id => id === 'h' ? HC : caverns[id];
  LINKS.forEach(([a, b], k) => {
    const A = pt(a), Bp = pt(b), ax = A.cx ?? A.x, az = A.cz ?? A.z, bx = Bp.cx ?? Bp.x, bz = Bp.cz ?? Bp.z, L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L);
    const nx = -(bz - az) / L, nz = (bx - ax) / L, amp = 2 + hh(k, 1, 1) * 3.5, fr = 1 + Math.floor(hh(k, 2, 2) * 2), ph = hh(k, 3, 3) * 6.28;
    for (let i = 0; i <= n; i++) {
      const t = i / n, off = amp * Math.sin(Math.PI * t * fr + ph) * Math.sqrt(Math.sin(Math.PI * t)), x = Math.round(ax + (bx - ax) * t + nx * off), z = Math.round(az + (bz - az) * t + nz * off);
      const h = 4 + (noise(x / 6, z / 6, s + 55) > .6 ? 1 : 0); // 5 o 6 de aire (y 5..9 / 10)
      air(x - 2, Y3, z - 1, x + 2, Y3 + h, z + 1); air(x - 1, Y3, z - 2, x + 1, Y3 + h, z + 2);
    }
  });
  // el túnel recto a la cámara del tesoro (desde el borde este del corazón)
  air(VT.x0, Y3, VT.z0, VT.x1, Y3 + 4, VT.z1);

  // ---- la lava: blobs de ríos y charcos dentro de cada caverna (solo donde rho < .8) + la franja del túnel del tesoro ----
  const lavaSet = new Set(), lk = (x, z) => x * 1024 + z, lavaChunks = new Set(), glow = [];
  caverns.forEach(c => {
    if (c.vault) return;
    const blobs = [], P = { x: c.cx + c.pool.dx * c.rx, z: c.cz + c.pool.dz * c.rz };
    blobs.push([P.x, P.z, c.pool.r]);
    for (const a of c.rivers) {
      const sx = c.cx + Math.cos(a) * c.rx * .72, sz = c.cz + Math.sin(a) * c.rz * .72, L = Math.hypot(P.x - sx, P.z - sz), n = Math.ceil(L * 1.5), nx = -(P.z - sz) / L, nz = (P.x - sx) / L, amp = 2.4 + hh(c.id, 5, 4) * 1.5;
      for (let i = 0; i <= n; i++) { const t = i / n, off = amp * Math.sin(Math.PI * t * 2 + c.id) * (1 - t * .4); blobs.push([sx + (P.x - sx) * t + nx * off, sz + (P.z - sz) * t + nz * off, 1.5 + .45 * Math.sin(i * .9 + c.id)]); }
    }
    for (let z = Math.floor(c.cz - c.rz) - 1; z <= Math.ceil(c.cz + c.rz) + 1; z++) for (let x = Math.floor(c.cx - c.rx) - 1; x <= Math.ceil(c.cx + c.rx) + 1; x++) {
      const q = col(c, x, z); if (!q || q.rho >= .8 || q.y0 !== Y3) continue;
      if (blobs.some(b => Math.hypot(x + .5 - b[0], z + .5 - b[1]) < b[2])) lavaSet.add(lk(x, z));
    }
  });
  for (let z = VT.z0; z <= VT.z1; z++) for (let x = VT.band.x0; x <= VT.band.x1; x++) lavaSet.add(lk(x, z));
  for (const k of lavaSet) { const x = Math.floor(k / 1024), z = k % 1024; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) lavaChunks.add(((x + dx) >> 4) * 4096 + ((z + dz) >> 4)); if ((x * 7 + z * 13) % 23 === 0) glow.push([x + .5, Y3 - .3, z + .5]); }
  const lavaAt = (x, z) => lavaSet.has(lk(x, z));

  // ---- sala de llegada con el hueco del ascensor (continúa el de la sala del piso 2 hasta aquí) ----
  { const H = HALL3, S = SHAFT;
    air(H.x0, Y3, H.z0, H.x1, Y3 + 5, H.z1);
    solid(H.x0, FLOOR3, H.z0, H.x1, FLOOR3, H.z1, B.PLANK);
    for (const [x, z] of [[70, 81], [70, 87], [78, 81], [78, 87], [66, 87]]) { solid(x, Y3, z, x, Y3 + 4, z, B.LOG); lamp(x, Y3 + 3, z); }
    for (const x of [70, 78]) solid(x, Y3 + 5, H.z0, x, Y3 + 5, H.z1, B.PLANK);
    lamp(H.x0 - 1, Y3 + 3, 82); lamp(H.x0 - 1, Y3 + 3, 86); lamp(H.x1 + 1, Y3 + 3, 82); lamp(H.x1 + 1, Y3 + 3, 86);
    // el hueco: aire desde el suelo de la sala (y 5) hasta la sala de arriba, y se quita el suelo de tablones de la sala del piso 2 dentro del hueco
    air(S.x0, Y3, S.z0, S.x1, FLOOR2, S.z1); solid(S.x0, FLOOR2, S.z0, S.x1, FLOOR2, S.z1, B.AIR);
    for (const y of [14, 17]) { lamp(S.x0 - 1, y, S.cz | 0); lamp(S.cx | 0, y + 1, S.z1 + 1); }
  }

  // ---- la rampa 2 → 3 ----
  const ramp = { cells: [], entry: null, exit: null };
  { const R = RAMP, cells = [], add = (x, z) => cells.push([x, z]);
    for (let z = 79; z >= 77; z--) add(R.x, z);
    for (let lap = 0; lap < 2; lap++) {
      for (let x = R.x1; x >= R.x0; x--) add(x, R.z1); for (let z = R.z1 - 1; z >= R.z0; z--) add(R.x0, z);
      for (let x = R.x0 + 1; x <= R.x1; x++) add(x, R.z0); for (let z = R.z0 + 1; z < R.z1; z++) add(R.x1, z);
    }
    const N = cells.length, fb = k => FLOOR2 - Math.floor((k + 1) * (FLOOR2 - FLOOR3) / N); // suelo de cada celda: de 20 a 4, una bajada cada ~3 celdas
    cells.forEach(([x, z], k) => {
      const f = fb(k); air(x - 1, f + 1, z - 1, x + 1, f + 4, z + 1); ramp.cells.push([x, f, z]);
      if (k % 6 === 5 && k < N - 1) { // faroles en la pared de fuera del anillo
        const [nx, nz] = cells[k + 1], dx = nx - x, dz = nz - z, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, c1 = [x - dz * 2, z + dx * 2], c2 = [x + dz * 2, z - dx * 2];
        const out = Math.hypot(c1[0] - cx, c1[1] - cz) > Math.hypot(c2[0] - cx, c2[1] - cz) ? c1 : c2; lamp(out[0], f + 3, out[1]);
      }
    });
    for (let z = 76; z <= 79; z++) { air(R.x - 1, Y3, z - 1, R.x + 1, Y3 + 3, z + 1); ramp.cells.push([R.x, FLOOR3, z]); } // salida a la sala del piso 3
    ramp.entry = { x: R.x + .5, y: FLOOR2 + 1.01, z: 79.5 }; ramp.exit = { x: R.x + .5, y: Y3 + .01, z: 78.5 };
    lamp(R.x - 2, FLOOR2 + 3, 78); lamp(R.x + 2, FLOOR2 + 3, 78); lamp(R.x - 2, Y3 + 2, 77); lamp(R.x + 2, Y3 + 2, 77);
  }

  // ---- la cámara del tesoro: suelo de obsidiana pulida, pedestal con 2 piedras de luna, diamantes y gemas a la vista, faroles ----
  const V = { cx: vault.cx | 0, cz: vault.cz | 0, diamonds: [], moons: [], gems: [], spot: null, bridgeSpot: null };
  { const cx = V.cx, cz = V.cz, at = (x, z) => { const q = col(vault, x, z); return q && q.y0 === Y3; };
    for (let z = cz - 6; z <= cz + 6; z++) for (let x = cx - 6; x <= cx + 6; x++) if (Math.hypot(x - cx, z - cz) <= 5.6 && at(x, z)) solid(x, FLOOR3, z, x, FLOOR3, z, B.OBSIDIANA);
    solid(cx - 1, Y3, cz - 1, cx + 1, Y3, cz + 1, B.OBSIDIANA); // pedestal 3x3
    for (const [dx, id] of [[-1, B.PIEDRA_LUNA], [1, B.PIEDRA_LUNA]]) { solid(cx + dx, Y3 + 1, cz, cx + dx, Y3 + 1, cz, id); V.moons.push([cx + dx, Y3 + 1, cz]); }
    lamp(cx, Y3 + 1, cz); // farol entre las dos piedras
    for (let i = 0; i < 8; i++) { // anillo de 8 diamantes en el suelo
      const a = i / 8 * 6.283 + .39, x = Math.round(cx + Math.cos(a) * 4), z = Math.round(cz + Math.sin(a) * 4); if (!at(x, z)) continue;
      solid(x, Y3, z, x, Y3, z, B.DIAMANTE); V.diamonds.push([x, Y3, z]);
      if (i % 2 === 0) { solid(x, Y3 + 1, z, x, Y3 + 1, z, B.DIAMANTE); V.diamonds.push([x, Y3 + 1, z]); }
    }
    for (let i = 0; i < 8; i++) { // más lejos: pilares de obsidiana con farol y gemas entre ellos
      const a = i / 8 * 6.283, x = Math.round(cx + Math.cos(a) * 6.6), z = Math.round(cz + Math.sin(a) * 6.2); if (!at(x, z)) continue;
      if (i % 2 === 0) { solid(x, Y3, z, x, Y3 + 2, z, B.OBSIDIANA); lamp(x, Y3 + 3, z); }
      else { const id = i % 4 === 1 ? B.DIAMANTE : B.RUBI; solid(x, Y3, z, x, Y3, z, id); (id === B.DIAMANTE ? V.diamonds : V.gems).push([x, Y3, z]); }
    }
    for (const [x, z] of [[cx - 7, cz], [cx + 7, cz]]) if (at(x, z)) { solid(x, Y3, z, x, Y3 + 1, z, B.DIAMANTE); V.diamonds.push([x, Y3, z], [x, Y3 + 1, z]); }
    V.spot = { x: cx - 5.5, y: Y3 + .01, z: cz + .5 }; // donde se ve todo
  }
  const spot = { x: VT.band.x0 - 1.5, y: Y3 + .01, z: (VT.z0 + VT.z1) / 2 + .5 }; // la orilla antes del río del túnel
  // faroles a lo largo del túnel del tesoro (para que se vea desde lejos)
  for (const x of [119, 124, 131, 136, 141]) { solid(x, Y3, VT.z0 - 1, x, Y3 + 4, VT.z0 - 1, B.OBSIDIANA); lamp(x, Y3 + 3, VT.z0 - 1); }
  V.bridgeSpot = spot;

  // ---- unas cuantas gemas a la vista en cada caverna (suelo): diamante y rubí, para que se vean desde lejos ----
  const showy = [];
  caverns.forEach(c => {
    if (c.vault) return;
    for (let i = 0; i < 5; i++) {
      const a = hh(c.id, i, 21) * 6.283, f = .5 + hh(c.id, i, 22) * .3, x = Math.round(c.cx + Math.cos(a) * c.rx * f), z = Math.round(c.cz + Math.sin(a) * c.rz * f), q = col(c, x, z);
      if (!q || q.y0 !== Y3 || q.rho > .88 || lavaAt(x, z) || Math.hypot(x - HC.x, z - HC.z) < 14) continue;
      const id = i % 3 === 0 ? B.RUBI : i % 3 === 1 ? B.DIAMANTE : B.AMATISTA; solid(x, Y3, z, x, Y3, z, id); showy.push([x, Y3, z, id]);
    }
  });
  return { caverns, col, lavaAt, lavaChunks, glow, hall: HALL3, shaft: SHAFT, ramp, vault: V, vaultTunnel: VT, spot, showy, links: LINKS };
}
