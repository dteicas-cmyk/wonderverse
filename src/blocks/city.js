// Generador del mundo 'city' (Noche C-1): una ciudad pequeña, llana, de unos 200x200 bloques (x, z de 0 a 200).
// Misma interfaz que createHomeGen (gen.js): { sea, spawn, fill(data, cx, cz) }. Función pura de (x, z): cada trozo se genera solo.
// Rejilla de calles: cada 48 bloques hay una calle de 9 (acera, 7 de asfalto, acera); entre calles quedan 4x4 manzanas de 39x39.
//   x = 9 + 48*i .. +38 (i = 0..3), z = 9 + 48*j .. +38 (j = 0..3). Fuera de la ciudad: bosque, y más lejos mar (todo el borde queda cerrado).
//   Manzanas (i,j): j=0 casas | tienda + casas | parque de bomberos + casas | casas      j=1 casas | parque | plaza con fuente | casas
//                   j=2 casas | gasolinera | PARCELA DE IAN + casas | casas              j=3 casas | lonja del puerto | cabañas de playa | casas
//   Playa y puerto al sur (x 57..144, z > 166, muelle en x 98..102), colina con caminos de tierra al este (centro 250,56).
import { B, CS, H } from './world.js';
import { hash, noise, sm, clamp } from './noise.js';

export const CITY = { size: 201, pitch: 48, street: 9, gy: 24 };
export const GARAGE = { x0: 121, z0: 108, x1: 128, z1: 114, x: 124.5, z: 111.5, yaw: Math.PI }; // garaje de la parcela (la moto aparece dentro, mirando a la parcela)
export const GARAGE2 = { x0: 113, z0: 108, x1: 121, z1: 114, kart: { x: 116.4, z: 111.4 }, bike: { x: 119.1, z: 111.6 } }; // segundo garaje (V-11 p.3), pegado al primero (comparten la pared x 121): kart y bici
export const PLOT = { x0: 107, z0: 107, x1: 130, z1: 130 }; // parcela de Ian (24x24, incluidos los extremos)
// Helipuertos (Noche C-4): centro (x, z) del círculo, y = bloque donde se pinta (el helicóptero se posa en y+1), r = radio. Parcela de Ian y tres tejados planos.
export const HELIPADS = { plot: { x: 117, z: 125, y: 24, r: 4 }, shop: { x: 70, z: 33, y: 28, r: 3 }, fire: { x: 124, z: 30, y: 31, r: 4 }, gas: { x: 74, z: 138, y: 28, r: 3 } };
// Alrededores (Noche A-2): el mundo crece hacia el oeste (bosque con caminos y cabaña) y el norte (lago grande con muelle, islita y un río
// que pasa cerca de la ciudad). La ciudad (0..200) no cambia nada. El mar de antes sigue al sur; al este sigue la colina.
export const LAKE = { x: 182, z: -64, rx: 40, rz: 30 };
export const BOAT = { x: 192.8, y: 24, z: -46, yaw: 0 };       // barca amarrada al muelle del lago
export const BRIDGE = { x: 100, z: -33, x0: 96, x1: 104 };     // sitio del futuro puente (misión A-4): el camino norte llega al río por aquí (orilla sur z -27, orilla norte z -39)
export const CABIN = { x0: -94, x1: -86, z0: 96, z1: 104 };    // cabaña del bosque (puerta al este)
export const LOGPILE = { x: -76, z: 16 };                      // claro de los troncos (misión A-4)
const GY = 24, PITCH = 48, LAST = 200;
const EXT_W = 70, EXT_N = 90, EXT_E = 140, EXT_S = 0;            // cuánto se estira la tierra antes de que empiece el mar de siempre (38 más allá)
const FOREST = { x0: -102, x1: -6, z0: -24, z1: 232 };
// Caminos de tierra del bosque (poligonales) que salen de tres calles de la ciudad, y claros redondos [x, z, radio].
const PATHS = [
  [[0, 100], [-12, 99], [-24, 103], [-36, 107], [-48, 104], [-60, 98], [-70, 96], [-78, 100], [-84, 100]],
  [[0, 52], [-14, 50], [-26, 44], [-38, 36], [-50, 30], [-62, 24], [-72, 19]],
  [[0, 148], [-14, 150], [-28, 158], [-40, 168], [-50, 182], [-62, 190], [-68, 194]],
];
const CLEARS = [[-86, 100, 12], [-76, 16, 9], [-70, 195, 9]];
// Río: del lago hacia el oeste, por el norte de la ciudad, hasta el mar
const RIVER = [[150, -64], [138, -60], [126, -52], [114, -41], [106, -35], [100, -33], [94, -33], [86, -35], [70, -38], [56, -37], [42, -31], [28, -29], [14, -33], [0, -41], [-14, -47], [-30, -46], [-46, -41], [-62, -39], [-78, -43], [-94, -50], [-110, -54], [-132, -56]];
const ROADS_N = [[100, -26], [196, -29]]; // carreteras que salen al norte: [x del centro, z donde acaban]
const AIR = 0;
// Montañas (Noche A-3, el mundo crece 140 hacia el este): [x, z, radio, altura sobre el suelo]. El mundo mide 64 de alto: la más alta llega a y=54.
const MT = [[318, 20, 50, 30], [322, 150, 54, 22], [342, 92, 30, 26]]; // 0 nevada, 1 del mirador, 2 del túnel
export const MIRADOR = { x: 322, z: 150, y: 41 };                        // plataforma de madera en la cima de la montaña 1
const SNOW_Y = 46;
const ROAD_E = { z: 148, x1: 262 };                                        // carretera de asfalto: la calle z 144..152 sigue al este hasta el cruce de las montañas
// Caminos de tierra de 5 de ancho: el zigzag al mirador (sube) y el del túnel y el del lago (llanos). Cada punto [x, z].
const ZIG = [[262, 148], [284, 150], [294, 172], [304, 132], [316, 162], [322, 150]];
const TRACKS = [[[220, 149], [220, 172]], [[262, 148], [262, 106], [286, 100], [308, 93]], [[200, -26], [240, -24], [268, -12], [282, 6]]];
export const TUNNEL = { z: 92 };                                           // el túnel va de oeste a este por z 89..95 (la entrada oeste está tapada con piedra); x0/x1 se calculan al generar
// V-8 Exploración: sitios por descubrir (ver blocks/explore.js). Todo se pinta con el generador (fuera de la ciudad, no toca estrellas ni secretos).
export const EXPLORE = {
  dino: { trail: [[236, 205], [250, 203], [262, 208], [270, 216], [264, 224], [276, 229], [289, 226]], x: 305, z: 226 }, // huellas de dinosaurio hasta el esqueleto (x, z = centro)
  fall: { x: 287, z: 8, top: 38 },                // cascada: x de la cortina de agua, z del centro, y de la cima; la cueva de detrás va de x 288 a 292
  cave: { x: 340, z: 85, y: 33, plugZ: 75 },       // cueva secreta en la cara norte de la montaña del túnel (y = primer bloque de aire del suelo)
  island: { x: -124, z: -58 },                     // isla misteriosa en el mar del oeste (a la barca se llega por el río)
};
// V-9 Feria: manzana (3,0) del noreste (x 153..191, z 9..47), antes de casas. Oscura (obsidiana, metal), dorada y con neón. Puertas al sur (x 168..176) y al oeste (z 24..32).
// Tres casetas mirando al sur: 🎯 tiro al blanco, 🎳 bolos, 🎣 pesca. x, z de cada una = sitio donde se para Ian (marca dorada en el suelo, delante del mostrador).
export const FAIR = {
  x0: 153, z0: 9, x1: 191, z1: 47, x: 172.5, z: 28.5, gate: { x: 172.5, z: 50 }, gateW: { x: 150.5, z: 28.5 },
  stalls: [{ id: 'tiro', icon: '🎯', x: 160.5, z: 35.5, a: 2 }, { id: 'bolos', icon: '🎳', x: 172.5, z: 35.5, a: 14 }, { id: 'pesca', icon: '🎣', x: 184.5, z: 35.5, a: 26 }],
  tiro: { cx: 160.5, z: 21.5, ax: 3.2, y0: 26.9, y1: 28.5 },                // dianas deslizan por dos railes pegados a la pared del fondo
  bolos: { cx: 172.5, zFoot: 31.1, zHead: 25, rowDz: .8, dx: .95, x0: 170, x1: 175 }, // pista de 5 de ancho y diez bolos en triángulo
  pesca: { cx: 184.5, cz: 26.5, r: 4.2, y: 25.8 },                           // estanque redondo con borde dorado
};
// V-10 Granja: prado del sureste, al sur de la carretera de las montañas (z 144..152). Valla x0..x1 / z0..z1, puerta al norte (x 218..222) con camino de tierra a la carretera.
// Corral de los animales (pen), campos de cultivo al oeste, huerto de manzanos al este y el granero al fondo (puerta al norte). El terreno se aplana a la altura de la ciudad.
export const FARM = {
  x0: 206, z0: 166, x1: 234, z1: 196, x: 220, z: 181, gate: { x: 220, z: 166 },
  pen: { x0: 217, z0: 170, x1: 226, z1: 182 }, field: { x0: 208, z0: 169, x1: 215, z1: 182 },
  trees: [[229, 171], [232, 176], [229, 181], [232, 186]], barn: { x0: 208, z0: 185, x1: 221, z1: 194 }, silo: { x: 228, z: 191 }, farmer: { x: 218.5, z: 184.5 },
};
// V-10 Hospital: manzana (0,1) (antes casas), x 9..47 z 57..95. Fachada al sur con puerta en x 26..30 y cruz roja ➕. (x, z) = sitio delante de la puerta.
export const HOSPITAL = { x: 28, z: 90, ox: 9, oz: 57 };
// V-10 Isla del cielo: disco de hierba flotando a y=52 al norte de la ciudad (la alcanza el portal secreto del parque). (x, z) = centro, y = cara de arriba.
export const SKY = { x: 60, z: -16, y: 52 };
// Mina (Mundo subterráneo, tanda 1): boca en la ladera al norte de la llanura del este. Carril de la vagoneta por x = cx, de z = rail0 a rail1; la vagoneta espera en cart.
export const MINE_DOOR = { cx: 302.5, y: 25, rail0: 60.5, rail1: 70.5, cart: { x: 302.5, z: 67.5 }, back: { x: 302.5, z: 75.5, yaw: 0 }, x0: 286, z0: 46, x1: 318, z1: 100 };
// Parque de vagonetas (Mundo subterráneo, tanda 2): llano junto a la entrada de la mina (al este del camino). Dentro (x0..x1, z0..z1) Ian puede poner vías; la valla baja de troncos va una celda por fuera.
export const PARQUE = { x0: 305, z0: 74, x1: 313, z1: 93, sign: { x: 309, z: 96 } };
// Carteles (Noche A-3): [x, z, eje de la normal, icono]. Poste de troncos con un panel de bloques de 9x9 con un dibujo.
export const SIGNS = [[206, 158, 'x', 'mount'], [256, 157, 'x', 'home'], [270, 157, 'x', 'mount'], [256, 112, 'x', 'mount'], [188, -8, 'z', 'lake'], [-6, 92, 'x', 'tree'], [-6, 44, 'x', 'tree'], [-6, 140, 'x', 'tree'], [208, -33, 'z', 'mount'], [276, -3, 'x', 'lake'], [144, 64, 'z', 'fair'], [232, 158, 'z', 'farm'], [310, 71, 'z', 'mine'], [PARQUE.sign.x, PARQUE.sign.z, 'z', 'cart']];
// Camino de tierra de la colina (puntos de una poligonal) y cumbre
const HILL = { x: 250, z: 56, r: 56, peak: 17 };
// Rampas [x, z, dir, escalones, ancho] (ver ramp() dentro del generador): dos en la colina (al este) y una en el prado, al este de la ciudad.
// V-11 parte 3: parque de bici/skate en la manzana (3,1) (x 153..191, z 57..95, antes casas). Cemento oscuro con neón; puertas al sur (x 166..178) y al oeste (z 70..82).
// Anillo de tierra de 5 de ancho (sentido de las agujas del reloj) con 4 rampas, pirámide en el centro y badenes en la entrada. Coordenadas locales (lx, lz) 0..38 dentro de la manzana.
// Rampa: [lx, lz, dir (0 este, 1 oeste, 2 sur, 3 norte), n escalones de 2 de largo (altura n), ancho]. 'lip' = borde (lx o lz) de donde salen volando.
export const BIKEPARK = { x0: 153, z0: 57, x1: 191, z1: 95, x: 172.5, z: 90.5, gate: { x: 172.5, z: 97 }, gateW: { x: 150.5, z: 76.5 }, check: { x: 172, y: 27, z: 76 }, // check: bloque de la cima de la pirámide (si falta, el parque no está)
  ring: { o0: 5, o1: 33, i0: 10, i1: 28 }, pyr: { x0: 13, x1: 25, z0: 13, z1: 25 },
  ramps: [{ lx: 14, lz: 7, dir: 0, n: 2, w: 3, lip: 18 }, { lx: 31, lz: 12, dir: 2, n: 3, w: 3, lip: 18 }, { lx: 27, lz: 31, dir: 1, n: 2, w: 3, lip: 24 }, { lx: 7, lz: 27, dir: 3, n: 3, w: 3, lip: 22 }] };
const RAMPS = [[238, 56, 1, 3, 5], [228, 76, 2, 3, 5], [218, 130, 0, 3, 5], [244, 172, 0, 3, 5], [272, 190, 0, 4, 5]]; // las dos últimas (A-3): prado del sureste, al lado de la carretera de las montañas
const PATH = [[201, 52], [212, 52], [222, 44], [232, 38], [246, 40], [256, 48], [262, 58], [256, 66], [248, 62], [250, 56]];

export function createCityGen(seed = 2) {
  const s = seed;
  const rnd = (x, z, k = 0) => hash(x, z, s * 131 + k);
  // ---- contexto del trozo actual (módulo cerrado: sin crear objetos al rellenar) ----
  let D = null, X0 = 0, Z0 = 0;
  const HC = new Int16Array(256), KC = new Uint8Array(256); // altura y tipo de superficie de cada columna
  const box = (xa, ya, za, xb, yb, zb, id) => {
    if (xb < X0 || xa > X0 + 15 || zb < Z0 || za > Z0 + 15) return;
    xa = Math.max(xa, X0); xb = Math.min(xb, X0 + 15); za = Math.max(za, Z0); zb = Math.min(zb, Z0 + 15); ya = Math.max(ya, 0); yb = Math.min(yb, H - 1);
    for (let y = ya; y <= yb; y++) for (let z = za; z <= zb; z++) { const i = ((z - Z0) << 4) | (y << 8); for (let x = xa; x <= xb; x++) D[i + x - X0] = id; }
  };
  const put = (x, y, z, id) => { if (x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16 && y >= 0 && y < H) D[(x - X0) | ((z - Z0) << 4) | (y << 8)] = id; };
  const at = (x, y, z) => (x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16 ? D[(x - X0) | ((z - Z0) << 4) | (y << 8)] : -1);
  const flower = (x, z, p, k) => { if (rnd(x, z, k) < p && at(x, GY, z) === B.GRASS && at(x, GY + 1, z) === AIR) put(x, GY + 1, z, rnd(x, z, k + 1) < .5 ? B.FLOWER : B.FLOWER2); };
  const flowers = (xa, za, xb, zb, p, k) => { for (let z = Math.max(za, Z0); z <= Math.min(zb, Z0 + 15); z++) for (let x = Math.max(xa, X0); x <= Math.min(xb, X0 + 15); x++) flower(x, z, p, k); };

  // Helipuerto: círculo de asfalto con aro amarillo, cuatro luces y una H blanca (pintado con bloques).
  function helipad({ x: cx, z: cz, y, r }) {
    if (cx + r + 1 < X0 || cx - r - 1 > X0 + 15 || cz + r + 1 < Z0 || cz - r - 1 > Z0 + 15) return;
    const hx = r > 3 ? 2 : 1;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dz); if (d > r + .4) continue;
      let id = B.ASFALTO;
      if (d > r - .9) id = (dx === 0 && Math.abs(dz) === r) || (dz === 0 && Math.abs(dx) === r) ? B.LIGHT : B.LANA_AMARILLA;
      else if ((Math.abs(dx) === hx && Math.abs(dz) <= hx) || (dz === 0 && Math.abs(dx) <= hx)) id = B.LANA_BLANCA;
      put(cx + dx, y, cz + dz, id);
    }
  }

  // ---- alrededores (Noche A-2): distancias a caminos, claros, carreteras, lago y río (solo fuera de la ciudad) ----
  const segD = (px, pz, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, u = clamp(((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez), 0, 1); return Math.hypot(px - ax - ex * u, pz - az - ez * u); };
  function pathD(x, z) { // distancia al camino de tierra más cercano
    if (x > 4 || x < -104 || z < 10 || z > 205) return 99;
    let m = 99;
    for (const P of PATHS) for (let i = 0; i < P.length - 1; i++) { const q = segD(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (q < m) m = q; }
    return m;
  }
  function clearD(x, z) { // distancia al borde del claro más cercano (negativa dentro)
    if (x > 0 || x < -100) return 99; let m = 99;
    for (const [cx, cz, r] of CLEARS) { const q = Math.hypot(x - cx, z - cz) - r; if (q < m) m = q; }
    return m;
  }
  function roadD(x, z) { // distancia a las carreteras del norte (9 de ancho)
    if (z > 0 || z < -40) return 99; let m = 99;
    for (const [xc, ze] of ROADS_N) { const q = Math.hypot(Math.max(Math.abs(x - xc) - 4.5, 0), z < ze ? ze - z : 0); if (q < m) m = q; }
    return m;
  }
  const lakeV = (x, z) => { const a = (x - LAKE.x) / LAKE.rx, b = (z - LAKE.z) / LAKE.rz; return a > 1.5 || a < -1.5 || b > 1.5 || b < -1.5 ? -9 : 1 - Math.hypot(a, b) + (noise(x / 10, z / 10, s + 21) - .5) * .3; }; // >0 dentro del lago
  const ISL = { x: 200, z: -73, r: 5.8 };
  let RV = 99, RW = 3;
  function riverD(x, z) { // distancia al eje del río y su medio ancho aquí
    if (z > -18 || z < -80 || x > 160 || x < -140) { RV = 99; return; }
    let m = 99; for (let i = 0; i < RIVER.length - 1; i++) { const q = segD(x, z, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]); if (q < m) m = q; }
    RV = m; RW = 4 + (noise(x / 8, z / 8, s + 31) - .5) * 1.2;
  }
  const flat = (h, w) => (w >= .999 ? GY : w <= 0 ? h : h + (GY - h) * w); // acerca la altura al suelo de la ciudad (w 0..1)
  const fw = (v, full, span) => sm(clamp(1 - (v - full) / span, 0, 1)); // peso 1 hasta `full` y baja a 0 en `span` más

  // ---- montañas y caminos del este (Noche A-3) ----
  let MA = 0, TH = GY;
  function mtn(x, z) { // altura que suman las montañas en (x, z) (guardada en MA; las cimas se funden con el máximo)
    MA = 0; if (x < 268 || x > 380 || z < -32 || z > 206) return;
    for (let i = 0; i < MT.length; i++) {
      const m = MT[i], dx = x - m[0], dz = z - m[1], r2 = dx * dx + dz * dz; if (r2 >= m[2] * m[2]) continue;
      const t = 1 - Math.sqrt(r2) / m[2], v = m[3] * (.5 * sm(t) + .5 * Math.pow(t, 1.4)) + (noise(x / 8, z / 8, s + 41) - .5) * 4.5 * sm(clamp(t * 3, 0, 1));
      if (v > MA) MA = v;
    }
  }
  const ZH = (() => { const a = [GY, GY]; let len = [0, 22]; for (let i = 2; i < ZIG.length; i++) len.push(len[i - 1] + Math.hypot(ZIG[i][0] - ZIG[i - 1][0], ZIG[i][1] - ZIG[i - 1][1])); for (let i = 2; i < ZIG.length; i++) a.push(GY + (MIRADOR.y - GY) * (len[i] - 22) / (len[len.length - 1] - 22)); return a; })();
  function trackD(x, z) { // distancia al camino de tierra más cercano del este; su altura objetivo queda en TH
    if (x < 196 || x > 330 || z < -34 || z > 192) return 99;
    let m = 99; TH = GY;
    for (let i = 0; i < ZIG.length - 1; i++) { const a = ZIG[i], b = ZIG[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], u = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), q = Math.hypot(x - a[0] - ex * u, z - a[1] - ez * u); if (q < m) { m = q; TH = ZH[i] + (ZH[i + 1] - ZH[i]) * u; } }
    for (const P of TRACKS) for (let i = 0; i < P.length - 1; i++) { const q = segD(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (q < m) { m = q; TH = GY; } }
    return m;
  }
  const roadED = (x, z) => (x < 196 || x > 270 || z < 138 || z > 158 ? 99 : Math.hypot(Math.max(Math.abs(z - ROAD_E.z) - 4.5, 0), Math.max(x - ROAD_E.x1, 0))); // carretera de asfalto hacia las montañas (9 de ancho)

  // ---- terreno: altura y tipo de superficie (0 hierba, 1 arena, 2 piedra, 3 tierra de camino, 4 nieve) ----
  let K = 0, DIST = 0;
  function col(x, z) {
    const d = Math.max(-x, x - LAST, -z, z - LAST, 0); DIST = d;
    const dd = Math.max(-x - EXT_W, x - LAST - EXT_E, -z - EXT_N, z - LAST - EXT_S, 0); // distancia al borde de la tierra (el mar empieza 38 más allá)
    let h = GY, k = 0, hillT = 0, shore = false, dirt = false;
    if (x > LAST) { const r = Math.hypot(x - HILL.x, z - HILL.z); if (r < HILL.r) hillT = 1 - r / HILL.r; }
    if (d > 0) {
      const f = d < 5 ? 0 : Math.min(1, (d - 5) / 8);
      h += (noise(x / 22, z / 22, s) * 4 - .3) * f;
      if (dd > 38) h -= Math.min(12, (dd - 38) * .5) * (1 - clamp(hillT * 2.5, 0, 1)); // más allá de la tierra, el terreno baja al mar
    }
    MA = 0;
    if (x > LAST) { // montañas, camino en zigzag, carretera y plataforma del mirador (Noche A-3)
      mtn(x, z); if (MA > 0) h += MA;
      const td = trackD(x, z), rd = roadED(x, z), dm = Math.hypot(x - MIRADOR.x, z - MIRADOR.z);
      if (td < 90) { const w = fw(td, 3.5, 4); h += (TH - h) * w; if (td <= 3.5) dirt = true; }
      if (rd < 90) h = flat(h, fw(rd, 1, 6));
      if (dm < 12) h += (MIRADOR.y - h) * fw(dm, 7, 4);
    }
    if (x > LAST && z > FARM.z0 - 14 && x < FARM.x1 + 14 && z < FARM.z1 + 14) { // V-10 granja: el prado se aplana a la altura de la ciudad
      const fd = Math.hypot(Math.max(FARM.x0 - x, 0, x - FARM.x1), Math.max(FARM.z0 - z, 0, z - FARM.z1)); if (fd < 14) h = flat(h, fw(fd, 4, 9));
    }
    let hillAdd = 0;
    if (hillT > 0) { hillAdd = HILL.peak * sm(hillT) + noise(x / 9, z / 9, s + 5) * 1.6 * hillT; h += hillAdd; }
    if (d > 0 && dd < 40 && (x < 4 || z < 4)) { // bosque del oeste, lago y río del norte
      const pd = pathD(x, z), cd = clearD(x, z), rd = roadD(x, z), L = lakeV(x, z); riverD(x, z);
      let w = Math.max(pd < 90 ? fw(pd, 3, 5) : 0, cd < 90 ? fw(cd, 0, 5) : 0, rd < 90 ? fw(rd, 1, 6) : 0, L > -.6 ? sm(clamp((L + .6) / .4, 0, 1)) : 0, RV < 90 ? fw(RV, RW + 3, 5) : 0);
      if (w > 0) h = flat(h, w);
      if (pd <= 2.5) dirt = true;
      if (L > -.16) { // lago: agua con fondo de 1 a 5 bloques y orilla de arena (altura 24 y 23)
        if (L > .03) { h = Math.min(h, 23 - (1 + Math.floor(4 * sm(clamp(L * 2.4, 0, 1))))); shore = true; }
        else { h = Math.min(h, L < -.05 ? GY : GY - 1); shore = true; }
      }
      if (RV < RW + 2.6) { // río: 1 a 3 bloques de agua, orilla de arena
        const bank = RV < RW ? 23 - (1 + Math.floor(2 * sm(clamp((1 - RV / RW) * 1.6, 0, 1)))) : RV < RW + 1.2 ? GY - 1 : GY;
        h = Math.min(h, bank); shore = true;
      }
      const di = Math.hypot(x - ISL.x, z - ISL.z); // islita del lago
      if (di < ISL.r) { const hi = di < 3.4 ? GY : di < 4.6 ? GY - 1 : 21; if (hi > h) h = hi; if (hi >= GY - 1) { shore = di >= 2.2; } }
    }
    if (z > 166 && x > 40 && x < 160) { // playa del sur: baja suave hasta el mar
      const fx = 1 - Math.max(60 - x, x - 141, 0) / 9;
      if (fx > 0) { const drop = fx * (z - 166) / 3.5; if (drop > 0) { h = Math.min(h, GY - drop); k = 1; } }
    }
    h = Math.max(12, Math.floor(h));
    if (h < GY || shore) k = 1;
    else if (dd > 34 && h <= GY + 1) k = 1;
    if (hillAdd > 14.5) k = 2;
    if (MA > 0 && h > GY + 7 + (noise(x / 5, z / 5, s + 43) - .5) * 5) k = 2;   // laderas altas: piedra
    if (MA > 0 && h >= SNOW_Y + (noise(x / 6, z / 6, s + 44) - .5) * 3) k = 4;   // cumbre: nieve
    if (dirt && h >= GY) k = 3;
    if (hillT > 0) { // caminos de tierra
      for (let i = 0; i < PATH.length - 1; i++) {
        const ax = PATH[i][0], az = PATH[i][1], bx = PATH[i + 1][0] - ax, bz = PATH[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
        if (Math.hypot(x - ax - bx * t, z - az - bz * t) < 1.5) { k = 3; break; }
      }
    }
    K = k; return h;
  }

  // ---- calle: qué bloque va en la superficie de una columna de la ciudad ----
  function street(x, z) {
    const lx = x % PITCH, lz = z % PITCH, vx = lx < 9, vz = lz < 9;
    if (!vx && !vz) return 0;
    if (vx && vz) return (lx >= 1 && lx <= 7) || (lz >= 1 && lz <= 7) ? B.ASFALTO : B.ACERA;
    const a = vx ? lx : lz, t = vx ? z : x, lt = vx ? lz : lx; // a = posición a lo ancho de la calle, t = a lo largo
    if (a === 0 || a === 8) return B.ACERA;
    if ((lt === 9 || lt === 10 || ((lt === 46 || lt === 47) && t - lt + PITCH <= 192)) && (a & 1)) return B.LINEA; // paso de cebra junto a cada cruce
    if (lt !== 9 && lt !== 10 && lt !== 46 && lt !== 47 && a === 4 && (t & 3) < 2) return B.LINEA; // línea discontinua del centro
    return B.ASFALTO;
  }

  // ---- árboles ----
  function tree(x, y, z, kind, r) { // y = suelo; kind 0 roble, 1 abedul, 2 pino
    if (x < X0 - 3 || x > X0 + 18 || z < Z0 - 3 || z > Z0 + 18) return;
    if (kind === 2) {
      const th = 5 + (r < .5 ? 1 : 0);
      box(x - 2, y + 2, z - 1, x + 2, y + 2, z + 1, B.AGUJAS); box(x - 1, y + 2, z - 2, x + 1, y + 2, z + 2, B.AGUJAS);
      box(x - 1, y + 4, z - 1, x + 1, y + 4, z + 1, B.AGUJAS); box(x - 1, y + 3, z - 1, x + 1, y + 3, z + 1, B.AGUJAS);
      box(x, y + th, z, x, y + th + 1, z, B.AGUJAS); box(x - 1, y + th - 1, z, x + 1, y + th - 1, z, B.AGUJAS); box(x, y + th - 1, z - 1, x, y + th - 1, z + 1, B.AGUJAS);
      box(x, y + 1, z, x, y + th - 1, z, B.LOG); return;
    }
    const th = 3 + (r < .4 ? 1 : 0), top = y + th;
    box(x - 2, top - 1, z - 1, x + 2, top, z + 1, B.LEAVES); box(x - 1, top - 1, z - 2, x + 1, top, z + 2, B.LEAVES);
    box(x - 1, top + 1, z - 1, x + 1, top + 1, z + 1, B.LEAVES); box(x, top + 2, z, x, top + 2, z, B.LEAVES);
    box(x, y + 1, z, x, top, z, kind ? B.ABEDUL : B.LOG);
  }

  // ---- bosque del oeste (Noche A-2): árboles de varias formas (todos caben en 3 bloques de radio) ----
  function ball(cx, cy, cz, r, sq, id) { // bola de bloques (sq > 1 la estira hacia arriba)
    if (cx + r < X0 || cx - r > X0 + 15 || cz + r < Z0 || cz - r > Z0 + 15) return;
    const ri = Math.ceil(r), r2 = r * r + .6;
    for (let dy = -ri; dy <= ri; dy++) for (let dz = -ri; dz <= ri; dz++) for (let dx = -ri; dx <= ri; dx++) if (dx * dx + dz * dz + dy * dy * sq <= r2) put(cx + dx, cy + dy, cz + dz, id);
  }
  function forestTree(x, y, z, r, q) { // y = suelo
    if (x < X0 - 3 || x > X0 + 18 || z < Z0 - 3 || z > Z0 + 18) return;
    if (r < .3) { const th = 6 + (q * 2 | 0); ball(x, y + th, z, 3, 1.5, B.LEAVES); box(x, y + 1, z, x, y + th - 1, z, B.LOG); put(x, y + th, z, B.LOG); } // roble alto
    else if (r < .55) { const th = 8 + (q * 4 | 0), t0 = y + 3; // pino alto en pisos
      for (let i = 0; t0 + i <= y + th; i++) { const rad = Math.max(1, 3 - Math.floor(i * 3 / (th - 2))) - (i & 1 && i > 1 ? 1 : 0); ball(x, t0 + i, z, Math.max(rad, 0) + .2, 100, B.AGUJAS); }
      put(x, y + th + 1, z, B.AGUJAS); box(x, y + 1, z, x, y + th, z, B.LOG); }
    else if (r < .8) { ball(x, y + 4, z, 2.4, 1, B.LEAVES); box(x, y + 1, z, x, y + 3, z, B.LOG); } // árbol redondo
    else { const th = 6 + (q * 2 | 0); ball(x, y + th, z, 2, 1.8, B.LEAVES); box(x, y + 1, z, x, y + th, z, B.ABEDUL); } // abedul esbelto
  }
  function reserved(x, z) { // sitios sin árboles
    if (x >= 86 && x <= 114 && z >= -50 && z <= -16) return true;            // puente del río
    if (x >= 186 && x <= 206 && z >= -58 && z <= -20) return true;            // muelle del lago
    if (pathD(x, z) < 6.5 || clearD(x, z) < 4 || roadD(x, z) < 6) return true;
    if (x > LAST && (trackD(x, z) < 7.5 || roadED(x, z) < 6 || Math.hypot(x - MIRADOR.x, z - MIRADOR.z) < 13)) return true;
    if (x > 300 && x < 350 && z > 84 && z < 100) return true; // el túnel y su entrada
    if (x >= FARM.x0 - 4 && x <= FARM.x1 + 4 && z >= FARM.z0 - 4 && z <= FARM.z1 + 4) return true; // granja (V-10)
    if (x >= SKY.x - 10 && x <= SKY.x + 10 && z >= SKY.z - 10 && z <= SKY.z + 10) return true;     // bajo la isla del cielo (V-10)
    if (x >= 272 && x <= 300 && z >= -4 && z <= 20) return true;   // cascada (V-8)
    if (x >= 330 && x <= 350 && z >= 68 && z <= 82) return true;  // entrada de la cueva (V-8)
    if (x >= MINE_DOOR.x0 && x <= MINE_DOOR.x1 && z >= MINE_DOOR.z0 && z <= MINE_DOOR.z1) return true; // entrada de la mina
    if (x >= PARQUE.x0 - 3 && x <= PARQUE.x1 + 3 && z >= PARQUE.z0 - 3 && z <= PARQUE.z1 + 6) return true; // parque de vagonetas
    if (x >= 286 && x <= 324 && z >= 214 && z <= 238) return true; // esqueleto de dinosaurio (V-8)
    if (x > 228 && x < 296 && z > 196 && z < 236) for (let i = 0; i < EXPLORE.dino.trail.length - 1; i++) { const a = EXPLORE.dino.trail[i], b = EXPLORE.dino.trail[i + 1]; if (segD(x, z, a[0], a[1], b[0], b[1]) < 3.5) return true; } // camino de huellas
    return false;
  }

  // ---- edificios ----
  const WALLS = [B.BRICK, B.LANA_BLANCA, B.LANA_AMARILLA, B.LANA_ROSA, B.ARENISCA, B.PLANK, B.LANA_NARANJA, B.LANA_AZUL];
  const ROOFS = [B.TEJADO, B.LANA_AZUL, B.LANA_VERDE, B.LANA_MORADA, B.LANA_ROJA, B.TEJADO];
  // Casa de bloques: suelo de tablones, paredes de 4 de alto con esquinas de tronco, puerta de 2x3, ventanas, techo a cuatro aguas y luz dentro.
  function house(x0, z0, w, d, face, wall, roof) {
    const x1 = x0 + w - 1, z1 = z0 + d - 1, zf = face ? z1 : z0, zb = face ? z0 : z1, dx = x0 + (w >> 1) - 1, xm = x0 + (w >> 1), zm = z0 + (d >> 1);
    if (x1 + 1 < X0 || x0 - 1 > X0 + 15 || z1 + 1 < Z0 || z0 - 1 > Z0 + 15) return;
    box(x0, GY, z0, x1, GY, z1, B.PLANK);
    box(x0, 25, z0, x1, 28, z0, wall); box(x0, 25, z1, x1, 28, z1, wall); box(x0, 25, z0, x0, 28, z1, wall); box(x1, 25, z0, x1, 28, z1, wall);
    for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) box(cx, 25, cz, cx, 28, cz, B.LOG);
    box(dx, 25, zf, dx + 1, 27, zf, AIR);
    for (const wx of [x0 + 1, x1 - 1]) if (wx < dx - 1 || wx > dx + 2) box(wx, 26, zf, wx, 27, zf, B.GLASS);
    box(xm, 26, zb, xm, 27, zb, B.GLASS); box(x0, 26, zm, x0, 27, zm, B.GLASS); box(x1, 26, zm, x1, 27, zm, B.GLASS);
    for (let k = 0; ; k++) { const xa = x0 - 1 + k, xb = x1 + 1 - k, za = z0 - 1 + k, zb2 = z1 + 1 - k; if (xa > xb || za > zb2) break; box(xa, 29 + k, za, xb, 29 + k, zb2, roof); }
    put(xm, 28, zm, B.LIGHT);
    box(x0 + 1, 25, zb === z0 ? z0 + 1 : z1 - 2, x0 + 1, 25, zb === z0 ? z0 + 2 : z1 - 1, B.LANA_ROJA); // cama
    put(x1 - 1, 25, zb === z0 ? z0 + 1 : z1 - 1, B.PLANK); // mesa
  }
  // Casa con jardín en una celda de 19x19 de la manzana: da la cara a la calle más cercana (b=0 norte, b=1 sur).
  function houseCell(cx0, cz0, b, k) {
    const r1 = rnd(cx0, cz0, k), r2 = rnd(cx0, cz0, k + 1), r3 = rnd(cx0, cz0, k + 2), r4 = rnd(cx0, cz0, k + 3);
    const w = 9 + (r1 * 3 | 0), d = 7 + (r2 * 2 | 0), x0 = cx0 + 2 + (r3 * 3 | 0), z0 = b ? cz0 + 16 - d : cz0 + 3;
    const wall = WALLS[r1 * 8 | 0], roof = ROOFS[(r4 * 6 | 0)], zf = b ? z0 + d - 1 : z0, dx = x0 + (w >> 1) - 1;
    house(x0, z0, w, d, b, wall === (roof) ? B.LANA_BLANCA : wall, roof);
    const za = b ? zf + 1 : cz0, zb = b ? cz0 + 18 : zf - 1;
    box(dx, GY, za, dx + 1, GY, zb, B.ACERA); // caminito hasta la acera
    flowers(cx0, za, cx0 + 18, zb, .13, 40);
    const tx = x0 + w + 2, tz = b ? z0 + d - 3 : z0 + 2;
    if (tx <= cx0 + 17) tree(tx, GY, tz, r4 < .3 ? 1 : 0, r3);
    else tree(x0 - 2, GY, tz, 0, r3);
  }
  const houseBlock = (ox, oz, rows = 3, k = 0) => { for (let b = 0; b < 2; b++) if (rows & (1 << b)) for (let a = 0; a < 2; a++) houseCell(ox + 20 * a, oz + 20 * b, b, k + a * 7 + b * 13); };

  function shop(ox, oz) { // tienda con toldo de lana a rayas rojas y blancas
    const x0 = ox + 5, x1 = x0 + 16, z0 = oz + 19, z1 = z0 + 10, dxs = x0 + 7;
    box(x0 - 3, GY, z1 + 1, x1 + 3, GY, oz + 38, B.ACERA); // explanada
    box(x0, GY, z0, x1, GY, z1, B.PLANK);
    box(x0, 25, z0, x1, 27, z0, B.BRICK); box(x0, 25, z1, x1, 27, z1, B.LANA_BLANCA); box(x0, 25, z0, x0, 27, z1, B.BRICK); box(x1, 25, z0, x1, 27, z1, B.BRICK);
    box(x0 + 2, 26, z1, x0 + 5, 27, z1, B.GLASS); box(x1 - 5, 26, z1, x1 - 2, 27, z1, B.GLASS); box(dxs, 25, z1, dxs + 2, 27, z1, AIR);
    box(x0 - 1, 28, z0 - 1, x1 + 1, 28, z1 + 1, B.TEJADO); // techo plano con borde
    box(x0, 29, z0, x1, 29, z0, B.LANA_BLANCA); box(x0, 29, z1, x1, 29, z1, B.LANA_BLANCA); box(x0, 29, z0, x0, 29, z1, B.LANA_BLANCA); box(x1, 29, z0, x1, 29, z1, B.LANA_BLANCA);
    for (let x = x0 - 1; x <= x1 + 1; x++) box(x, 27, z1 + 1, x, 27, z1 + 3, (x & 1) ? B.LANA_ROJA : B.LANA_BLANCA); // toldo
    for (const px of [x0 - 1, x1 + 1]) box(px, 25, z1 + 3, px, 26, z1 + 3, B.PLANK);
    box(x0 + 3, 25, z0 + 2, x1 - 3, 25, z0 + 2, B.PLANK); // mostrador
    for (let x = x0 + 2; x <= x1 - 2; x += 2) box(x, 25, z0 + 1, x, 26, z0 + 1, [B.LANA_ROJA, B.LANA_VERDE, B.LANA_AMARILLA, B.LANA_ROSA, B.LANA_AZUL][(x >> 1) % 5]); // estantes
    put(x0 + 8, 27, z0 + 1, B.LIGHT);
    box(dxs - 2, 30, z1, dxs + 4, 32, z1, B.LANA_AMARILLA); box(dxs, 31, z1, dxs + 2, 31, z1, B.LANA_ROJA); put(dxs + 1, 32, z1, B.LANA_VERDE); // cartel con una manzana
    helipad(HELIPADS.shop); // helipuerto en el tejado plano
    houseBlock(ox, oz, 1);
  }
  function fire(ox, oz) { // parque de bomberos: rojo, puerta grande, torre con luz y camión
    const x0 = ox + 6, x1 = x0 + 22, z0 = oz + 13, z1 = z0 + 14, dxc = (x0 + x1) >> 1;
    box(x0 + 3, GY, z1 + 1, x1 - 3, GY, oz + 38, B.ASFALTO); box(x0, GY, z0, x1, GY, z1, B.STONE);
    box(x0, 25, z0, x1, 30, z0, B.LANA_ROJA); box(x0, 25, z1, x1, 30, z1, B.LANA_ROJA); box(x0, 25, z0, x0, 30, z1, B.LANA_ROJA); box(x1, 25, z0, x1, 30, z1, B.LANA_ROJA);
    box(dxc - 5, 25, z1, dxc + 5, 30, z1, B.LANA_BLANCA); box(dxc - 4, 25, z1, dxc + 4, 28, z1, AIR); // marco blanco y hueco de la puerta
    box(x0 + 2, 27, z1, x0 + 4, 28, z1, B.GLASS); box(x1 - 4, 27, z1, x1 - 2, 28, z1, B.GLASS); box(x0, 27, z0 + 6, x0, 28, z0 + 8, B.GLASS); box(x1, 27, z0 + 6, x1, 28, z0 + 8, B.GLASS);
    box(x0, 31, z0, x1, 31, z1, B.LANA_BLANCA);
    box(x0, 32, z0, x0 + 4, 40, z0 + 4, B.LANA_ROJA); box(x0 + 1, 32, z0 + 1, x0 + 3, 40, z0 + 3, AIR); box(x0 + 2, 36, z0, x0 + 2, 37, z0, B.GLASS); box(x0 + 4, 36, z0 + 2, x0 + 4, 37, z0 + 2, B.GLASS);
    box(x0 - 1, 41, z0 - 1, x0 + 5, 41, z0 + 5, B.LANA_BLANCA); put(x0 + 2, 42, z0 + 2, B.LIGHT); put(x0 + 2, 43, z0 + 2, B.LIGHT);
    put(dxc, 29, z1 + 1, B.LIGHT);
    // camión: cuerpo rojo, cabina de cristal, escalera y ruedas
    box(dxc - 1, 25, z0 + 4, dxc + 1, 27, z0 + 10, B.LANA_ROJA); box(dxc - 1, 26, z0 + 10, dxc + 1, 27, z0 + 11, B.GLASS); box(dxc - 1, 25, z0 + 11, dxc + 1, 25, z0 + 11, B.LANA_ROJA);
    box(dxc, 28, z0 + 4, dxc, 28, z0 + 9, B.LANA_BLANCA); put(dxc, 28, z0 + 10, B.LIGHT);
    for (const wz of [z0 + 5, z0 + 9]) { box(dxc - 2, 25, wz, dxc - 2, 25, wz, B.CARBON); box(dxc + 2, 25, wz, dxc + 2, 25, wz, B.CARBON); }
    box(x1 + 2, 25, z1 + 4, x1 + 2, 26, z1 + 4, B.LANA_ROJA); // boca de incendios
    helipad(HELIPADS.fire); // helipuerto en el tejado plano
    houseBlock(ox, oz, 1, 3);
  }
  function park(ox, oz) {
    const cx = ox + 19, cz = oz + 19, pcx = ox + 30, pcz = oz + 9;
    const ground = (x, z) => { // 0 hierba, 1 camino, 2 estanque, 3 arena de la orilla
      const px = (x - pcx) / 6, pz = (z - pcz) / 4, pd = px * px + pz * pz;
      if (pd <= 1) return 2; if (pd <= 1.6) return 3;
      const r = Math.hypot(x - cx, z - cz);
      if (x === cx || x === cx + 1 || z === cz || z === cz + 1 || (r > 5 && r < 6.6)) return 1;
      return 0;
    };
    for (let z = Math.max(oz, Z0); z <= Math.min(oz + 38, Z0 + 15); z++) for (let x = Math.max(ox, X0); x <= Math.min(ox + 38, X0 + 15); x++) {
      const g = ground(x, z); if (g === 1) put(x, GY, z, B.DIRT); else if (g === 2) put(x, GY, z, B.WATER); else if (g === 3) put(x, GY, z, B.SAND);
    }
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { // árboles en una rejilla de 6 con algo de baile
      const x = ox + 3 + a * 6 + (rnd(ox + a, oz + b, 60) * 3 | 0) - 1, z = oz + 3 + b * 6 + (rnd(ox + a, oz + b, 61) * 3 | 0) - 1;
      if (rnd(ox + a, oz + b, 62) > .7) continue;
      let ok = true; for (let dz = -1; dz <= 1 && ok; dz++) for (let dx = -1; dx <= 1; dx++) if (ground(x + dx, z + dz) !== 0) { ok = false; break; }
      if (ok && !(Math.abs(x - cx) < 3 && Math.abs(z - cz) < 3)) tree(x, GY, z, rnd(x, z, 63) < .3 ? 1 : 0, rnd(x, z, 64));
    }
    for (const [bx, bz, along] of [[cx - 9, cz - 3, 1], [cx + 9, cz + 4, 1], [cx - 3, cz + 9, 0], [cx + 4, cz - 9, 0]]) { // bancos
      if (along) { box(bx, 25, bz, bx, 25, bz + 2, B.PLANK); put(bx, 25, bz - 1, B.LOG); put(bx, 25, bz + 3, B.LOG); } else { box(bx, 25, bz, bx + 2, 25, bz, B.PLANK); put(bx - 1, 25, bz, B.LOG); put(bx + 3, 25, bz, B.LOG); }
    }
    // columpio
    const wx = ox + 8, wz = oz + 31;
    box(wx, 25, wz, wx, 28, wz, B.LOG); box(wx + 4, 25, wz, wx + 4, 28, wz, B.LOG); box(wx, 28, wz, wx + 4, 28, wz, B.LOG); box(wx + 2, 26, wz, wx + 2, 26, wz, B.PLANK);
    flowers(ox, oz, ox + 38, oz + 38, .06, 70);
  }
  function plaza(ox, oz) {
    const cx = ox + 19, cz = oz + 19;
    box(ox + 3, GY, oz + 3, ox + 35, GY, oz + 35, B.ACERA);
    for (const [px, pz] of [[ox + 8, oz + 8], [ox + 30, oz + 8], [ox + 8, oz + 30], [ox + 30, oz + 30]]) { // parterres con árbol
      box(px - 1, GY, pz - 1, px + 1, GY, pz + 1, B.GRASS); tree(px, GY, pz, 0, rnd(px, pz, 80));
      box(px - 2, 25, pz - 2, px + 2, 25, pz - 2, B.BRICK); box(px - 2, 25, pz + 2, px + 2, 25, pz + 2, B.BRICK); box(px - 2, 25, pz - 1, px - 2, 25, pz + 1, B.BRICK); box(px + 2, 25, pz - 1, px + 2, 25, pz + 1, B.BRICK);
    }
    box(cx - 4, 25, cz - 4, cx + 4, 25, cz + 4, B.STONE); box(cx - 3, 25, cz - 3, cx + 3, 25, cz + 3, AIR); // borde de la fuente
    box(cx - 3, GY, cz - 3, cx + 3, GY, cz + 3, B.WATER);
    box(cx - 1, GY, cz - 1, cx + 1, 25, cz + 1, B.STONE); box(cx, 26, cz, cx, 28, cz, B.PEARL); put(cx, 29, cz, B.WATER);
    for (const [wx, wz] of [[cx - 1, cz], [cx + 1, cz], [cx, cz - 1], [cx, cz + 1]]) put(wx, 26, wz, B.WATER);
    for (const [bx, bz, along] of [[cx - 8, cz - 1, 1], [cx + 8, cz - 1, 1], [cx - 1, cz - 8, 0], [cx - 1, cz + 8, 0]]) { // bancos
      if (along) box(bx, 25, bz, bx, 25, bz + 2, B.PLANK); else box(bx, 25, bz, bx + 2, 25, bz, B.PLANK);
    }
    for (const [lx, lz] of [[ox + 3, oz + 3], [ox + 35, oz + 3], [ox + 3, oz + 35], [ox + 35, oz + 35]]) { box(lx, 25, lz, lx, 27, lz, B.LOG); put(lx, 28, lz, B.FAROL); }
  }
  function gas(ox, oz) { // gasolinera: marquesina roja y blanca, tres surtidores y tienda
    box(ox + 2, GY, oz, ox + 36, GY, oz + 27, B.ASFALTO);
    for (let z = oz + 4; z <= oz + 24; z += 4) box(ox + 31, GY, z, ox + 36, GY, z, B.LINEA); // plazas de aparcamiento
    const x0 = ox + 6, x1 = ox + 27, z0 = oz + 8, z1 = oz + 22;
    box(x0, 30, z0, x1, 30, z1, B.LANA_ROJA); box(x0, 30, z0, x1, 30, z0, B.LANA_BLANCA); box(x0, 30, z1, x1, 30, z1, B.LANA_BLANCA); box(x0, 30, z0, x0, 30, z1, B.LANA_BLANCA); box(x1, 30, z0, x1, 30, z1, B.LANA_BLANCA);
    for (const px of [x0 + 1, (x0 + x1) >> 1, x1 - 1]) for (const pz of [z0 + 1, z1 - 1]) box(px, 25, pz, px, 29, pz, B.LANA_BLANCA);
    box(x0 + 3, GY, oz + 15, x1 - 3, GY, oz + 16, B.ACERA);
    for (const px of [x0 + 5, (x0 + x1) >> 1, x1 - 5]) { box(px, 25, oz + 15, px, 26, oz + 15, B.LANA_ROJA); put(px, 26, oz + 16, B.LANA_ROJA); put(px, 27, oz + 15, B.LANA_BLANCA); put(px, 26, oz + 14, B.GLASS); put(px, 29, oz + 15, B.LIGHT); }
    const kx0 = ox + 8, kx1 = ox + 26, kz0 = oz + 29, kz1 = oz + 37, kd = (kx0 + kx1) >> 1;
    box(kx0, GY, kz0, kx1, GY, kz1, B.BALDOSA); box(kx0, 25, kz0, kx1, 27, kz0, B.BRICK); box(kx0, 25, kz1, kx1, 27, kz1, B.BRICK); box(kx0, 25, kz0, kx0, 27, kz1, B.BRICK); box(kx1, 25, kz0, kx1, 27, kz1, B.BRICK);
    box(kx0 + 1, 26, kz0, kd - 2, 27, kz0, B.GLASS); box(kd + 2, 26, kz0, kx1 - 1, 27, kz0, B.GLASS); box(kd, 25, kz0, kd + 1, 27, kz0, AIR);
    box(kx0 - 1, 28, kz0 - 1, kx1 + 1, 28, kz1 + 1, B.LANA_BLANCA); put(kd, 27, kz0 + 3, B.LIGHT); box(kx0 + 2, 25, kz1 - 2, kx0 + 6, 25, kz1 - 2, B.PLANK);
    box(ox + 36, 25, oz + 2, ox + 36, 31, oz + 2, B.LOG); box(ox + 35, 31, oz + 2, ox + 37, 33, oz + 2, B.LANA_AMARILLA); put(ox + 36, 32, oz + 2, B.LANA_ROJA); // cartel alto
    helipad(HELIPADS.gas); // helipuerto en el tejado de la tienda
    houseBlock(ox, oz, 0);
  }
  function plot() { // parcela de Ian: césped vacío con valla, puerta al oeste, buzón y el sitio del garaje
    const { x0, z0, x1, z1 } = PLOT, gz0 = 118, gz1 = 121;
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) put(x, 25, z, B.PLANK);
    for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) put(x, 25, z, B.PLANK);
    for (let x = x0; x <= x1; x += 4) for (const z of [z0, z1]) box(x, 25, z, x, 26, z, B.LOG);
    for (let z = z0; z <= z1; z += 4) for (const x of [x0, x1]) box(x, 25, z, x, 26, z, B.LOG);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) box(x, 25, z, x, 27, z, B.LOG);
    box(x0, 25, gz0 - 1, x0, 25, gz1 + 1, AIR); // la puerta: hueco de 4
    for (const z of [gz0 - 1, gz1 + 1]) { box(x0, 25, z, x0, 27, z, B.LOG); put(x0, 28, z, B.FAROL); }
    box(105, GY, 119, x0 + 5, GY, 120, B.ACERA); // camino de la acera a la puerta
    box(106, 25, 125, 106, 25, 125, B.LOG); box(106, 26, 125, 106, 26, 126, B.LANA_AZUL); put(106, 27, 126, B.LANA_ROJA); put(106, 27, 125, B.LANA_BLANCA); // buzón
    for (let x = 121; x <= 128; x++) for (let z = 108; z <= 114; z++) put(x, GY, z, ((x === 121 || x === 128 || z === 108 || z === 114) && ((x + z) & 1) === 0) ? B.LANA_AMARILLA : B.STONE); // sitio del garaje
    for (let x = GARAGE2.x0; x < GARAGE2.x1; x++) for (let z = 108; z <= 114; z++) put(x, GY, z, ((x === GARAGE2.x0 || z === 108 || z === 114) && ((x + z) & 1) === 0) ? B.LANA_AMARILLA : B.STONE); // sitio del segundo garaje
    garage(GARAGE); garage(GARAGE2);
    helipad(HELIPADS.plot); // helipuerto de Ian: el helicóptero aparece aquí
  }
  function garage(GARAGE) { // garaje (Noche C-2): x 121..128, z 108..114 (y el segundo, V-11 p.3: x 113..121); paredes y tejado de ladrillo, abierto por el sur hacia la parcela
    box(GARAGE.x0, 25, GARAGE.z0, GARAGE.x1, 27, GARAGE.z0, B.BRICK); // pared del fondo
    box(GARAGE.x0, 25, GARAGE.z0, GARAGE.x0, 27, GARAGE.z1, B.BRICK); box(GARAGE.x1, 25, GARAGE.z0, GARAGE.x1, 27, GARAGE.z1, B.BRICK); // paredes de los lados
    box(GARAGE.x0 + 1, 26, GARAGE.z0, GARAGE.x1 - 1, 26, GARAGE.z0, B.GLASS); // ventana larga al fondo
    box(GARAGE.x0, 25, GARAGE.z1, GARAGE.x0, 27, GARAGE.z1, B.LOG); box(GARAGE.x1, 25, GARAGE.z1, GARAGE.x1, 27, GARAGE.z1, B.LOG); // pilares de la entrada
    box(GARAGE.x0 + 1, 27, GARAGE.z1, GARAGE.x1 - 1, 27, GARAGE.z1, B.LANA_BLANCA); // dintel: la puerta queda de 6 de ancho y 2 de alto
    box(GARAGE.x0 - 1, 28, GARAGE.z0, GARAGE.x1 + 1, 28, GARAGE.z1 + 1, B.TEJADO); box(GARAGE.x0 + 1, 29, GARAGE.z0, GARAGE.x1 - 1, 29, GARAGE.z1, B.TEJADO); // tejado
    const cx = (GARAGE.x0 + GARAGE.x1) >> 1; put(cx, 28, 111, B.LIGHT); put(cx + 1, 28, 111, B.LIGHT); // luz del techo
  }
  function bikepark(ox, oz) { // V-11 parte 3: parque de bici (lx, lz = coordenadas dentro de la manzana, 0..38)
    const bb = (a, y0, c, b, y1, d, id) => box(ox + a, y0, oz + c, ox + b, y1, oz + d, id), pt = (lx, y, lz, id) => put(ox + lx, y, oz + lz, id), P = BIKEPARK, { o0, o1, i0, i1 } = P.ring;
    bb(0, GY, 0, 38, GY, 38, B.STONE);                                                     // cemento
    for (let lz = 1; lz < 38; lz++) for (let lx = 1; lx < 38; lx++) if (((lx >> 1) + (lz >> 1)) % 5 === 0) pt(lx, GY, lz, B.CARBON); // losas oscuras sueltas
    bb(o0, GY, o0, o1, GY, o1, B.DIRT); bb(i0, GY, i0, i1, GY, i1, B.STONE);              // anillo de tierra (el interior vuelve a ser cemento)
    bb(i0, GY, i0, i1, GY, i0, B.CARBON); bb(i0, GY, i1, i1, GY, i1, B.CARBON); bb(i0, GY, i0, i0, GY, i1, B.CARBON); bb(i1, GY, i0, i1, GY, i1, B.CARBON); // borde oscuro del anillo
    for (let lz = 31; lz <= 37; lz++) { pt(14, GY, lz, B.NEON); pt(24, GY, lz, B.NEON); } // avenida de entrada con tiras de neón
    for (let lx = 1; lx <= 5; lx++) { pt(lx, GY, 12, B.NEON); pt(lx, GY, 26, B.NEON); }   // y la del oeste
    // muro con tira de neón y pilares de metal con luz; puertas al sur y al oeste
    for (let k = 0; k <= 38; k++) for (const [lx, lz] of [[k, 0], [k, 38], [0, k], [38, k]]) {
      if ((lz === 38 && lx >= 13 && lx <= 25) || (lx === 0 && lz >= 13 && lz <= 25)) continue;
      bb(lx, 25, lz, lx, 26, lz, B.OBSIDIANA); pt(lx, 27, lz, B.NEON);
      if (k % 6 === 0) { bb(lx, 25, lz, lx, 28, lz, B.METAL); pt(lx, 29, lz, B.LIGHT); }
    }
    const arch = alongX => { // arcos de las puertas: pilares de metal, viga de neón arriba
      const Bx = (u0, y0, v0, u1, y1, v1, id) => (alongX ? bb(u0, y0, v0, u1, y1, v1, id) : bb(38 - v1, y0, u0, 38 - v0, y1, u1, id));
      for (const [u0, u1] of [[12, 13], [25, 26]]) { Bx(u0, 25, 37, u1, 31, 38, B.METAL); Bx(u0, 32, 37, u1, 32, 38, B.NEON); }
      Bx(12, 33, 37, 26, 33, 38, B.METAL); Bx(13, 34, 38, 25, 34, 38, B.NEON); Bx(13, 32, 38, 25, 32, 38, B.NEON);
    };
    arch(true); arch(false);
    // rampas de salida (escalones de 2 de largo, altura n): tablón con borde de neón en el filo
    const kicker = ({ lx, lz, dir, n, w }) => {
      const ax = dir < 2 ? (dir ? -1 : 1) : 0, az = dir < 2 ? 0 : (dir === 2 ? 1 : -1), hw = w >> 1;
      for (let a = 0; a < 2 * n; a++) for (let c = -hw; c <= hw; c++) {
        const x = lx + ax * a + (az ? c : 0), z = lz + az * a + (ax ? c : 0), top = GY + 1 + (a >> 1);
        bb(x, GY + 1, z, x, top - 1, z, B.CARBON); pt(x, top, z, a === 2 * n - 1 ? B.NEON : B.PLANK);
      }
    };
    for (const r of P.ramps) kicker(r);
    // pirámide del centro: tres capas de tablón (13x13, 9x9, 5x5) y la cima con una luz
    for (const [a, b, h] of [[P.pyr.x0, P.pyr.x1, 1], [P.pyr.x0 + 2, P.pyr.x1 - 2, 2], [P.pyr.x0 + 4, P.pyr.x1 - 4, 3]]) for (let y = 0; y < h; y++) bb(a, GY + 1 + y, a, b, GY + 1 + y, b, y === h - 1 ? B.PLANK : B.CARBON);
    bb(P.pyr.x0 + 4, GY + 3, P.pyr.x0 + 4, P.pyr.x1 - 4, GY + 3, P.pyr.x0 + 4, B.NEON); bb(P.pyr.x0 + 4, GY + 3, P.pyr.x1 - 4, P.pyr.x1 - 4, GY + 3, P.pyr.x1 - 4, B.NEON); bb(P.pyr.x0 + 4, GY + 3, P.pyr.x0 + 4, P.pyr.x0 + 4, GY + 3, P.pyr.x1 - 4, B.NEON); bb(P.pyr.x1 - 4, GY + 3, P.pyr.x0 + 4, P.pyr.x1 - 4, GY + 3, P.pyr.x1 - 4, B.NEON);
    bb(19, GY + 3, 19, 19, GY + 3, 19, B.PLANK); pt(19, GY + 3, 19, B.PLANK);
    // badenes de la avenida de entrada (1 bloque, 3 de ancho)
    for (const lz of [35, 36]) bb(18, 25, lz, 20, 25, lz, lz === 35 ? B.PLANK : B.NEON);
    // luces de los cuatro rincones del anillo
    for (const [lx, lz] of [[3, 3], [35, 3], [3, 35], [35, 35]]) { bb(lx, 25, lz, lx, 28, lz, B.METAL); pt(lx, 29, lz, B.LIGHT); }
  }
  function fair(ox, oz) { // V-9 Feria (lx, lz = coordenadas dentro de la manzana, 0..38)
    const bb = (a, y0, c, b, y1, d, id) => box(ox + a, y0, oz + c, ox + b, y1, oz + d, id);
    const pt = (lx, y, lz, id) => put(ox + lx, y, oz + lz, id);
    bb(0, GY, 0, 38, GY, 38, B.OBSIDIANA);                                               // suelo oscuro
    for (let lz = 0; lz <= 38; lz++) for (let lx = 0; lx <= 38; lx++) if (((lx >> 1) + (lz >> 1)) % 4 === 0 && lx > 0 && lz > 0 && lx < 38 && lz < 38) pt(lx, GY, lz, B.PIEDRA_LADRILLO); // baldosas sueltas
    bb(1, GY, 24, 37, GY, 30, B.PIEDRA_LADRILLO); bb(15, GY, 31, 23, GY, 37, B.PIEDRA_LADRILLO); // paseo delante de las casetas y avenida desde la puerta
    bb(1, GY, 24, 37, GY, 24, B.OBSIDIANA); bb(1, GY, 30, 37, GY, 30, B.OBSIDIANA);
    for (let lz = 31; lz <= 37; lz++) { pt(14, GY, lz, B.ORO); pt(24, GY, lz, B.ORO); }
    for (const lx of [7, 19, 31]) { bb(lx - 2, GY, 24, lx + 2, GY, 28, B.OBSIDIANA); bb(lx - 1, GY, 25, lx + 1, GY, 27, B.ORO); pt(lx, GY, 26, B.NEON); } // marcas doradas: aquí se para Ian
    // muro de la feria con tira de neón y pilares de oro; puertas al sur y al oeste
    for (let k = 0; k <= 38; k++) for (const [lx, lz] of [[k, 0], [k, 38], [0, k], [38, k]]) {
      if ((lz === 38 && lx >= 13 && lx <= 25) || (lx === 0 && lz >= 13 && lz <= 25)) continue;
      bb(lx, 25, lz, lx, 26, lz, B.OBSIDIANA); pt(lx, 27, lz, B.NEON);
      if (k % 6 === 0) { bb(lx, 25, lz, lx, 28, lz, B.ORO); pt(lx, 29, lz, B.LIGHT); }
    }
    const arch = (alongX) => { // alongX: puerta del sur (el hueco va a lo largo de x); si no, la del oeste
      const P = (u, y, v, id) => (alongX ? pt(u, y, v, id) : pt(38 - v, y, u, id)), Bx = (u0, y0, v0, u1, y1, v1, id) => (alongX ? bb(u0, y0, v0, u1, y1, v1, id) : bb(Math.min(38 - v0, 38 - v1), y0, u0, Math.max(38 - v0, 38 - v1), y1, u1, id));
      for (const [u0, u1] of [[13, 14], [24, 25]]) { Bx(u0, 25, 37, u1, 36, 38, B.OBSIDIANA); Bx(u0, 25, 37, u1, 25, 38, B.ORO); Bx(u0, 30, 37, u1, 30, 38, B.ORO); Bx(u0, 36, 37, u1, 36, 38, B.ORO); }
      Bx(13, 34, 37, 25, 35, 38, B.OBSIDIANA); Bx(13, 36, 37, 25, 36, 38, B.ORO); Bx(15, 33, 38, 23, 33, 38, B.NEON); Bx(15, 33, 37, 23, 33, 37, B.ORO);
      for (let u = 13; u <= 25; u += 2) P(u, 37, 38, B.LIGHT);
      for (const u of [14, 24]) for (let y = 26; y <= 32; y += 2) P(u, y, 38, B.NEON);
    };
    arch(true); arch(false);
    // casetas
    const booth = (a, kind) => {
      const b = a + 10;
      if (kind === 2) { // pesca: estanque redondo con borde de oro (primero, para que las paredes manden)
        const cx = FAIR.pesca.cx, cz = FAIR.pesca.cz;
        for (let lz = 12; lz <= 22; lz++) for (let lx = a; lx <= b; lx++) { const d = Math.hypot(ox + lx + .5 - cx, oz + lz + .5 - cz); if (d < 4.2) pt(lx, GY, lz, B.LANA_AZUL); else if (d < 5.4) pt(lx, 25, lz, B.ORO); }
      }
      bb(a, 25, 11, b, 29, 11, B.OBSIDIANA); bb(a, 25, 11, a, 29, 23, B.OBSIDIANA); bb(b, 25, 11, b, 29, 23, B.OBSIDIANA);   // fondo y lados
      bb(a + 1, 27, 11, b - 1, 27, 11, B.NEON);                                                                    // tira de neón en el fondo
      bb(a, 25, 23, a, 30, 23, B.ORO); bb(b, 25, 23, b, 30, 23, B.ORO);                                           // pilares dorados de la entrada
      bb(a + 1, 25, 23, b - 1, 25, 23, B.METAL); bb(a + 1, 26, 23, b - 1, 26, 23, B.GLASS);                        // mostrador
      bb(a + 1, 29, 23, b - 1, 29, 23, B.OBSIDIANA); bb(a + 1, 28, 23, b - 1, 28, 23, B.NEON);                     // dintel con neón
      if (kind === 2) bb(a - 1, 30, 20, b + 1, 30, 24, B.METAL); else bb(a - 1, 30, 11, b + 1, 30, 24, B.METAL);   // tejado
      bb(a - 1, 31, 24, b + 1, 31, 24, B.ORO); bb(a - 1, 30, 25, b + 1, 30, 25, B.NEON);                           // borde dorado y neón al frente
      bb(a + 1, 31, 24, b - 1, 35, 24, B.OBSIDIANA); bb(a + 1, 36, 24, b - 1, 36, 24, B.ORO); bb(a + 1, 31, 24, a + 1, 36, 24, B.ORO); bb(b - 1, 31, 24, b - 1, 36, 24, B.ORO); // cartel (el dibujo va aparte)
      if (kind === 1) { // pista de bolos: tablones, bordes de neón y cuatro luces
        bb(17, GY, 12, 21, GY, 22, B.PLANK); bb(16, GY, 12, 16, GY, 22, B.NEON); bb(22, GY, 12, 22, GY, 22, B.NEON); bb(a + 1, GY, 12, 15, GY, 22, B.OBSIDIANA); bb(23, GY, 12, b - 1, GY, 22, B.OBSIDIANA);
      }
      if (kind === 0) bb(a + 1, GY, 12, b - 1, GY, 22, B.OBSIDIANA);
    };
    booth(2, 0); booth(14, 1); booth(26, 2);
    // noria de neón al fondo (plano x-y en lz 5)
    { const cx = 19, cy = 34, R = 7;
      for (let y = cy - R - 1; y <= cy + R + 1; y++) for (let x = cx - R - 1; x <= cx + R + 1; x++) { const d = Math.hypot(x - cx, y + .5 - cy); if (Math.abs(d - R) < .6) pt(x, y, 5, B.NEON); }
      for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; for (let t = 1; t < R; t += .5) pt(Math.round(cx + Math.cos(an) * t), Math.round(cy - .5 + Math.sin(an) * t), 5, B.ORO); }
      bb(cx - 1, cy - 1, 4, cx + 1, cy + 1, 6, B.ORO); pt(cx, cy, 4, B.LIGHT);
      for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4 + Math.PI / 8, gx = Math.round(cx + Math.cos(an) * (R + 1)), gy = Math.round(cy - .5 + Math.sin(an) * (R + 1)); bb(gx - 1, gy - 1, 4, gx, gy, 5, B.ORO); pt(gx - 1, gy, 4, B.LIGHT); }
      for (const sx of [-1, 1]) for (let y = 25; y <= cy; y++) { const x = Math.round(cx + sx * 6 * (1 - (y - 25) / (cy - 25))); bb(x, y, 5, x, y, 5, B.METAL); pt(x + sx, y, 5, B.OBSIDIANA); }
      bb(cx - 8, 25, 4, cx - 5, 25, 6, B.ORO); bb(cx + 5, 25, 4, cx + 8, 25, 6, B.ORO);
    }
    for (const [lx, lz] of [[8, 33], [30, 33], [8, 36], [30, 36], [4, 28], [34, 28]]) { bb(lx, 25, lz, lx, 29, lz, B.OBSIDIANA); pt(lx, 30, lz, B.NEON); pt(lx, 25, lz, B.ORO); } // farolas de neón
  }
  function hospital(ox, oz) { // V-10 hospital: edificio blanco de dos plantas con torre central, cruz roja ➕ en la fachada sur (puerta en x 26..30), ambulancia y jardín
    const bb = (a, y0, c, b, y1, d, id) => box(ox + a, y0, oz + c, ox + b, y1, oz + d, id), pt = (lx, y, lz, id) => put(ox + lx, y, oz + lz, id);
    bb(2, GY, 28, 36, GY, 38, B.ACERA); bb(17, GY, 28, 21, GY, 38, B.BALDOSA); bb(24, GY, 29, 35, GY, 38, B.ASFALTO); for (let lz = 30; lz <= 38; lz += 4) bb(25, GY, lz, 34, GY, lz, B.LINEA); // explanada, camino y aparcamiento
    bb(5, GY, 12, 33, GY, 27, B.BALDOSA);                                              // suelo interior
    const wall = (a, c, b, d, y0, y1) => bb(a, y0, c, b, y1, d, B.LANA_BLANCA);
    wall(5, 12, 33, 12, 25, 32); wall(5, 27, 33, 27, 25, 32); wall(5, 12, 5, 27, 25, 32); wall(33, 12, 33, 27, 25, 32);      // paredes
    bb(5, 29, 12, 33, 29, 12, B.LANA_AZUL); bb(5, 29, 27, 33, 29, 27, B.LANA_AZUL); bb(5, 29, 12, 5, 29, 27, B.LANA_AZUL); bb(33, 29, 12, 33, 29, 27, B.LANA_AZUL); // cinta azul entre plantas
    for (let lx = 7; lx <= 31; lx += 3) { if (lx >= 15 && lx <= 23) continue; bb(lx, 26, 27, lx + 1, 27, 27, B.GLASS); bb(lx, 31, 27, lx + 1, 32, 27, B.GLASS); bb(lx, 26, 12, lx + 1, 27, 12, B.GLASS); bb(lx, 31, 12, lx + 1, 32, 12, B.GLASS); } // ventanas
    bb(5, 33, 12, 33, 33, 27, B.PIEDRA_LADRILLO); bb(6, 33, 13, 32, 33, 26, B.LANA_BLANCA);   // azotea con borde
    bb(13, 25, 14, 25, 38, 27, B.LANA_BLANCA); bb(14, 25, 15, 24, 38, 26, AIR); bb(13, 29, 27, 25, 29, 27, B.LANA_AZUL); // torre central hueca
    bb(14, 39, 14, 24, 39, 27, B.PIEDRA_LADRILLO); bb(15, 39, 15, 23, 39, 26, B.LANA_BLANCA);
    bb(14, 25, 27, 24, 28, 27, B.LANA_BLANCA); bb(17, 25, 27, 21, 28, 27, AIR); bb(16, 29, 27, 22, 29, 27, B.LANA_AZUL); // puerta ancha de 5
    bb(16, 25, 27, 16, 27, 27, B.GLASS); bb(22, 25, 27, 22, 27, 27, B.GLASS); bb(17, 28, 27, 21, 28, 27, B.GLASS);
    for (let y = 26; y <= 27; y++) { bb(15, y, 27, 15, y, 27, B.GLASS); bb(23, y, 27, 23, y, 27, B.GLASS); }
    // cruz roja ➕ grande en la torre (pegada a la fachada, con luces en las esquinas) y otra en la azotea
    const cross = (cx, cy, r, z) => { for (let d = -r; d <= r; d++) for (let e = -1; e <= 1; e++) { bb(cx + d, cy + e, z, cx + d, cy + e, z, B.LANA_ROJA); bb(cx + e, cy + d, z, cx + e, cy + d, z, B.LANA_ROJA); } };
    bb(15, 31, 28, 23, 37, 28, B.LANA_BLANCA); cross(19, 34, 3, 28); for (const [a, c] of [[15, 31], [23, 31], [15, 37], [23, 37]]) pt(a, c, 28, B.LIGHT);
    for (let d = -2; d <= 2; d++) for (let e = -1; e <= 1; e++) { bb(19 + d, 39, 20 + e, 19 + d, 39, 20 + e, B.LANA_ROJA); bb(19 + e, 39, 20 + d, 19 + e, 39, 20 + d, B.LANA_ROJA); }
    bb(19, 40, 20, 19, 41, 20, B.LIGHT);
    // dentro: camas con manta azul, luces y cinta de camino
    for (let lx = 7; lx <= 31; lx += 4) { if (lx >= 13 && lx <= 25) continue; bb(lx, 25, 14, lx + 1, 25, 16, B.LANA_BLANCA); bb(lx, 25, 15, lx + 1, 25, 16, B.LANA_AZUL); pt(lx, 32, 20, B.LIGHT); }
    bb(17, 25, 18, 21, 25, 18, B.LANA_ROJA); bb(14, 25, 16, 24, 25, 16, B.PLANK); pt(19, 32, 22, B.LIGHT);   // mostrador de recepción
    // ambulancia blanca con franja roja y luz
    bb(26, 25, 31, 28, 26, 36, B.LANA_BLANCA); bb(26, 26, 31, 28, 26, 31, B.GLASS); bb(26, 27, 33, 28, 27, 36, B.LANA_BLANCA); bb(26, 26, 33, 26, 26, 35, B.LANA_ROJA); bb(28, 26, 33, 28, 26, 35, B.LANA_ROJA); pt(27, 28, 34, B.LIGHT);
    for (const lz of [32, 35]) for (const lx of [25, 29]) pt(lx, 25, lz, B.CARBON);
    // setos con flores delante, farolas y árboles detrás
    bb(3, 25, 29, 13, 25, 29, B.LEAVES); bb(3, 26, 29, 13, 26, 29, B.LEAVES); for (let lx = 4; lx <= 12; lx += 2) pt(lx, 27, 29, B.FLOWER);
    for (const [lx, lz] of [[3, 28], [35, 28], [16, 37], [22, 37]]) { bb(lx, 25, lz, lx, 27, lz, B.LOG); pt(lx, 28, lz, B.FAROL); }
    for (const [lx, lz] of [[8, 6], [20, 5], [31, 7], [3, 18], [36, 20]]) tree(ox + lx, GY, oz + lz, rnd(ox + lx, oz + lz, 99) < .3 ? 1 : 0, rnd(ox + lx, oz + lz, 98));
  }
  function harbourWest(ox, oz) { // lonja del puerto: casa grande de ladrillo con cajas de pescado
    house(ox + 5, oz + 3, 17, 9, 1, B.BRICK, B.TEJADO);
    box(ox + 12, GY, oz + 13, ox + 13, GY, oz + 13, B.ACERA);
    for (const [cx, cz] of [[ox + 25, oz + 6], [ox + 27, oz + 6], [ox + 26, oz + 8], [ox + 26, oz + 10]]) { box(cx, 25, cz, cx, 25, cz, B.PLANK); }
    box(ox + 26, 26, oz + 6, ox + 26, 26, oz + 6, B.PLANK);
  }
  function harbourEast(ox, oz) { // cabañas de playa de rayas, palmeras y sombrilla
    box(ox + 2, GY, oz + 4, ox + 36, GY, oz + 13, B.SAND);
    for (const hx of [ox + 6, ox + 22]) {
      for (let x = hx; x < hx + 6; x++) for (let z = oz + 3; z < oz + 8; z++) { if (x > hx && x < hx + 5 && z > oz + 3 && z < oz + 7) continue; box(x, 25, z, x, 27, z, (x & 1) ? B.LANA_ROJA : B.LANA_BLANCA); }
      box(hx + 2, 25, oz + 7, hx + 3, 26, oz + 7, AIR); box(hx - 1, 28, oz + 2, hx + 6, 28, oz + 8, B.LANA_AZUL); put(hx + 2, 27, oz + 4, B.LIGHT);
    }
    for (const [px, pz] of [[ox + 3, oz + 10], [ox + 18, oz + 12], [ox + 34, oz + 10], [ox + 14, oz + 5]]) {
      box(px, 25, pz, px, 28, pz, B.PALMA); box(px - 2, 29, pz, px + 2, 29, pz, B.PALMAS); box(px, 29, pz - 2, px, 29, pz + 2, B.PALMAS); box(px - 1, 29, pz - 1, px + 1, 29, pz + 1, B.PALMAS);
    }
    box(ox + 29, 25, oz + 8, ox + 29, 28, oz + 8, B.LOG); box(ox + 27, 29, oz + 6, ox + 31, 29, oz + 10, B.LANA_ROSA); box(ox + 28, 30, oz + 7, ox + 30, 30, oz + 9, B.LANA_BLANCA);
  }
  function pier() { // muelle de tablones en x 98..102 desde la calle hasta el mar, con farolas, una barca y un faro
    box(98, GY, 168, 102, GY, 198, B.PLANK); box(90, GY, 194, 110, GY, 198, B.PLANK);
    for (let z = 172; z <= 196; z += 4) { for (const x of [98, 102]) box(x, 12, z, x, 23, z, B.LOG); }
    for (const x of [92, 96, 104, 108]) for (const z of [194, 198]) box(x, 12, z, x, 23, z, B.LOG);
    for (let z = 170; z <= 194; z += 4) for (const x of [98, 102]) { put(x, 25, z, B.LOG); if (((z - 170) >> 2) % 2 === 0) { put(x, 26, z, B.LOG); put(x, 27, z, B.FAROL); } }
    for (const [x, z] of [[90, 198], [110, 198], [110, 194]]) box(x, 25, z, x, 26, z, B.LOG);
    // barca amarrada: casco de tablones, borde rojo, mástil y vela
    for (let z = 176; z <= 184; z++) { const wd = (z === 176 || z === 184) ? 0 : 1; box(105 - wd, 23, z, 105 + wd, 23, z, B.PLANK); put(105 - wd, 24, z, B.LANA_ROJA); put(105 + wd, 24, z, B.LANA_ROJA); }
    put(105, 24, 176, B.LANA_ROJA); put(105, 24, 184, B.LANA_ROJA); box(105, 24, 181, 105, 24, 183, B.PLANK);
    box(105, 24, 180, 105, 30, 180, B.LOG); box(105, 26, 181, 105, 29, 183, B.LANA_BLANCA); put(105, 31, 180, B.LANA_ROJA);
    put(103, GY, 180, B.PLANK); put(103, GY, 179, B.PLANK);
    // faro de rayas rojas y blancas
    for (let y = 25; y <= 35; y++) box(91, y, 195, 93, y, 197, ((y - 25) / 3 | 0) % 2 ? B.LANA_ROJA : B.LANA_BLANCA);
    box(91, 36, 195, 93, 36, 197, B.LANA_BLANCA); box(91, 37, 195, 93, 37, 197, B.GLASS); put(92, 37, 196, B.LIGHT); box(91, 38, 195, 93, 38, 197, B.LANA_ROJA); put(92, 39, 196, B.LANA_ROJA);
  }
  function summit() { // cumbre de la colina: mirador de tablones con bandera
    const { x: hx, z: hz } = HILL, y = col(hx, hz);
    box(hx - 2, y, hz - 2, hx + 2, y, hz + 2, B.PLANK); box(hx, y + 1, hz, hx, y + 5, hz, B.LOG); box(hx + 1, y + 4, hz, hx + 2, y + 5, hz, B.LANA_ROJA);
    for (const [x, z] of [[hx - 2, hz - 2], [hx + 2, hz - 2], [hx - 2, hz + 2], [hx + 2, hz + 2]]) box(x, y + 1, z, x, y + 1, z, B.LOG);
  }

  // Rampa de tierra para saltar con el jeep (Noche C-3): escalones de 1 bloque (de 2 de largo) que suben en la dirección dir (0 +x, 1 -x, 2 +z, 3 -z),
  // con tablones arriba y un banderín rojo en las esquinas altas. (ox, oz) = centro del arranque; w = ancho. Rellena hacia abajo hasta el terreno
  // y despeja de árboles el pasillo de acceso y de aterrizaje (8 bloques antes y después).
  const RAMP_PRE = 8, RAMP_POST = 9;
  function ramp(ox, oz, dir, n, w) {
    const gy = col(ox, oz), hw = w >> 1, ax = dir < 2 ? (dir ? -1 : 1) : 0, az = dir < 2 ? 0 : (dir === 2 ? 1 : -1);
    for (let a = -RAMP_PRE; a < 2 * n + RAMP_POST; a++) for (let c = -hw - 2; c <= hw + 2; c++) {
      const x = ox + ax * a + (az ? c : 0), z = oz + az * a + (ax ? c : 0);
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const h = col(x, z), i = a >> 1, on = a >= 0 && a < 2 * n && c >= -hw && c <= hw;
      box(x, h + 1, z, x, h + 10, z, AIR); // sin árboles en el camino
      if (!on) continue;
      const top = gy + 1 + i;
      if (h >= top) continue;
      box(x, h + 1, z, x, top - 1, z, B.DIRT); put(x, top, z, B.PLANK);
      if (i === n - 1 && (a & 1) && (c === -hw || c === hw)) put(x, top + 1, z, B.LANA_ROJA);
    }
  }
  const addRamp = (ox, oz, dir, n, w) => {
    const L0 = -RAMP_PRE, L1 = 2 * n + RAMP_POST, hw = (w >> 1) + 2, ex = dir === 0 ? [ox + L0, ox + L1] : dir === 1 ? [ox - L1, ox - L0] : [ox - hw, ox + hw], ez = dir === 2 ? [oz + L0, oz + L1] : dir === 3 ? [oz - L1, oz - L0] : [oz - hw, oz + hw];
    add(ex[0], ez[0], ex[1], ez[1], () => ramp(ox, oz, dir, n, w), true); // out: también fuera de la ciudad
  };

  // Lista de piezas con su caja (x0, z0, x1, z1): solo se pintan las que tocan el trozo.
  const bx = i => 9 + PITCH * i, items = [];
  const add = (xa, za, xb, zb, fn, out) => items.push({ xa, za, xb, zb, fn, out });
  const blk = (i, j, fn) => add(bx(i) - 1, bx(j) - 1, bx(i) + 39, bx(j) + 39, () => fn(bx(i), bx(j)));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const t = j * 4 + i;
    if (t === 1) blk(i, j, shop); else if (t === 2) blk(i, j, fire); else if (t === 5) blk(i, j, park); else if (t === 6) blk(i, j, plaza);
    else if (t === 4) blk(i, j, hospital); else if (t === 9) blk(i, j, gas); else if (t === 10) { /* parcela de Ian: ver abajo */ } else if (t === 3) blk(i, j, fair); else if (t === 7) blk(i, j, bikepark); else if (t === 13) blk(i, j, harbourWest); else if (t === 14) blk(i, j, harbourEast);
    else blk(i, j, (ox, oz) => houseBlock(ox, oz, 3, t * 5));
  }
  // manzana (2,2): parcela de Ian + casas en el lado este y en el sur
  add(104, 104, 144, 144, () => {
    plot();
    for (const [x0, z0, f] of [[133, 108, 0], [133, 133, 1], [107, 134, 1], [119, 134, 1]]) {
      const r = rnd(x0, z0, 90), wall = WALLS[r * 8 | 0], roof = ROOFS[rnd(x0, z0, 91) * 6 | 0];
      house(x0, z0, 9, 8, f, wall === roof ? B.LANA_BLANCA : wall, roof); const dx = x0 + 3; box(dx, GY, f ? z0 + 8 : z0 - 3, dx + 1, GY, f ? 143 : z0 - 1, B.ACERA);
    }
  });
  for (const r of RAMPS) addRamp(...r); // rampas de salto del jeep: en la colina y en el prado
  function cabin() { // cabaña de madera del bosque: troncos, tejado de tejas, puerta al este, chimenea, cama y mesa; con un porche
    const { x0, x1, z0, z1 } = CABIN, dz = (z0 + z1) >> 1, zm = dz;
    box(x0, GY, z0, x1, GY, z1, B.PLANK);
    box(x0, 25, z0, x1, 28, z0, B.PLANK); box(x0, 25, z1, x1, 28, z1, B.PLANK); box(x0, 25, z0, x0, 28, z1, B.PLANK); box(x1, 25, z0, x1, 28, z1, B.PLANK);
    box(x0, 25, z0, x1, 25, z0, B.LOG); box(x0, 25, z1, x1, 25, z1, B.LOG); box(x0, 25, z0, x0, 25, z1, B.LOG); box(x1, 25, z0, x1, 25, z1, B.LOG);
    for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) box(cx, 25, cz, cx, 28, cz, B.LOG);
    box(x1, 25, dz - 1, x1, 27, dz, AIR);                                  // puerta de 2x3 al este
    for (const wz of [z0 + 2, z1 - 2]) box(x1, 26, wz, x1, 27, wz, B.GLASS);
    box(x0, 26, zm, x0, 27, zm, B.GLASS); box((x0 + x1) >> 1, 26, z0, ((x0 + x1) >> 1) + 1, 27, z0, B.GLASS); box((x0 + x1) >> 1, 26, z1, ((x0 + x1) >> 1) + 1, 27, z1, B.GLASS);
    for (let k = 0; ; k++) { const xa = x0 - 1 + k, xb = x1 + 1 - k; if (xa > xb) break; box(xa, 29 + k, z0 - 1, xb, 29 + k, z1 + 1, k & 1 ? B.TEJADO : B.TEJADO); }
    box(x0 + 2, 29, z1 - 2, x0 + 2, 35, z1 - 2, B.BRICK); put(x0 + 2, 36, z1 - 2, B.STONE); // chimenea
    box(x0 + 1, 25, z1 - 2, x0 + 1, 26, z1 - 1, B.STONE); put(x0 + 1, 25, z1 - 1, B.LANA_NARANJA); // hogar
    put(x0 + 4, 28, zm, B.LIGHT);
    box(x0 + 1, 25, z0 + 1, x0 + 1, 25, z0 + 2, B.LANA_ROJA); box(x0 + 2, 25, z0 + 1, x0 + 2, 25, z0 + 2, B.LANA_BLANCA); // cama
    box(x1 - 2, 25, z0 + 1, x1 - 1, 25, z0 + 1, B.PLANK); put(x1 - 2, 25, z0 + 2, B.LOG);                           // mesa y taburete
    box(x1 + 1, GY, dz - 3, x1 + 3, GY, dz + 2, B.PLANK);                    // porche
    for (const zz of [dz - 3, dz + 2]) { box(x1 + 3, 25, zz, x1 + 3, 26, zz, B.LOG); }
    put(x1 + 3, 27, dz - 3, B.FAROL); put(x1 + 3, 27, dz + 2, B.FAROL);
    // hoguera con troncos para sentarse, en el claro
    const fx = CABIN.x1 + 9, fz = dz + 7;
    box(fx - 1, GY, fz - 1, fx + 1, GY, fz + 1, B.STONE); put(fx, GY, fz, B.LANA_NARANJA); put(fx, 25, fz, B.FAROL);
    for (const [bx, bz] of [[fx - 3, fz], [fx + 3, fz], [fx, fz - 3], [fx, fz + 3]]) put(bx, 25, bz, B.LOG);
  }
  function logpile() { // claro de los troncos: pila de troncos tumbados y tocones (para la misión del puente)
    const { x, z } = LOGPILE;
    for (let i = 0; i < 4; i++) box(x - 2, 25, z - 2 + i * 2, x + 2, 25, z - 2 + i * 2, B.LOG);
    for (let i = 0; i < 3; i++) box(x - 2, 26, z - 1 + i * 2, x + 2, 26, z - 1 + i * 2, B.LOG);
    for (let i = 0; i < 2; i++) box(x - 2, 27, z + i * 2, x + 2, 27, z + i * 2, B.LOG);
    box(x - 3, 25, z - 3, x - 3, 28, z - 3, B.LOG); box(x + 3, 25, z - 3, x + 3, 28, z - 3, B.LOG); // postes
    for (const [bx, bz] of [[x + 6, z + 3], [x - 6, z + 5], [x + 5, z - 5]]) { put(bx, 25, bz, B.LOG); put(bx, 25, bz + 1, B.LOG); }
  }
  function lakePier() { // muelle de madera del lago (3 de ancho, de la orilla hacia el norte) con farolas, y la barca amarrada a su lado
    const px = 196, z0 = -52, z1 = -30;
    box(px - 1, GY, z0, px + 1, GY, z1, B.PLANK); box(px - 2, GY, z0 - 1, px + 2, GY, z0, B.PLANK);
    for (let z = z0; z <= z1; z += 4) for (const x of [px - 1, px + 1]) box(x, 12, z, x, 23, z, B.LOG);
    for (const x of [px - 2, px + 2]) box(x, 12, z0 - 1, x, 23, z0 - 1, B.LOG);
    for (let z = z0 + 2; z <= z1 - 2; z += 4) for (const x of [px - 1, px + 1]) { put(x, 25, z, B.LOG); if (((z - z0) >> 2) % 2 === 0) { put(x, 26, z, B.LOG); put(x, 27, z, B.FAROL); } }
    for (const x of [px - 2, px + 2]) box(x, 25, z0 - 1, x, 26, z0 - 1, B.LOG);
  }
  function lakeIsland() { // un árbol en la islita
    const y = GY, x = Math.round(ISL.x), z = Math.round(ISL.z);
    ball(x, y + 6, z, 3, 1.5, B.LEAVES); box(x, y + 1, z, x, y + 6, z, B.LOG);
    put(x + 2, y + 1, z + 1, B.FLOWER); put(x - 2, y + 1, z, B.FLOWER2);
  }
  function bridgeSite() { // el sitio del puente: a cada lado del río, dos postes con punta amarilla; sin puente
    for (const z of [BRIDGE.z - 7, BRIDGE.z + 7]) for (const x of [BRIDGE.x0 + 1, BRIDGE.x1 - 1]) { let y = col(x, z); box(x, y + 1, z, x, y + 3, z, B.LOG); put(x, y + 4, z, B.LANA_AMARILLA); }
    for (const x of [BRIDGE.x0 - 2, BRIDGE.x1 + 2]) for (const dz of [-6, 6]) { const z = BRIDGE.z + dz, y = col(x, z); if (K === 1) put(x, y + 1, z, B.PLANK); }
  }
  for (const [x0, z0, x1, z1, fn] of [[CABIN.x0 - 3, CABIN.z0 - 3, CABIN.x1 + 14, CABIN.z1 + 12, cabin], [LOGPILE.x - 8, LOGPILE.z - 7, LOGPILE.x + 8, LOGPILE.z + 7, logpile], [190, -56, 202, -28, lakePier], [196, -78, 204, -68, lakeIsland], [BRIDGE.x0 - 4, BRIDGE.z - 9, BRIDGE.x1 + 4, BRIDGE.z + 9, bridgeSite]]) add(x0, z0, x1, z1, fn, true);
  add(88, 166, 112, 199, pier); add(HILL.x - 3, HILL.z - 3, HILL.x + 3, HILL.z + 3, summit);

  // ---- mirador (A-3): plataforma de tablones en la cima de la montaña 1, con barandilla (la entrada da al sur, donde llega el camino), bandera y bancos ----
  function mirador() {
    const { x: mx, z: mz, y } = MIRADOR;
    box(mx - 4, y, mz - 4, mx + 4, y, mz + 4, B.PLANK);
    for (let a = -4; a <= 4; a++) for (const [px, pz] of [[mx + a, mz - 4], [mx + a, mz + 4], [mx - 4, mz + a], [mx + 4, mz + a]]) {
      if (pz === mz + 4 && Math.abs(px - mx) <= 1) continue; // entrada de 3 de ancho
      put(px, y + 1, pz, (a & 1) ? B.PLANK : B.LOG);
      if (Math.abs(a) === 4 || a === 0) put(px, y + 2, pz, B.LOG);
    }
    box(mx, y + 1, mz - 2, mx, y + 6, mz - 2, B.LOG); box(mx + 1, y + 5, mz - 2, mx + 3, y + 6, mz - 2, B.LANA_ROJA); // bandera
    box(mx - 3, y + 1, mz - 3, mx - 2, y + 1, mz - 3, B.PLANK); box(mx + 2, y + 1, mz - 3, mx + 3, y + 1, mz - 3, B.PLANK); // bancos
    put(mx - 4, y + 3, mz - 4, B.FAROL); put(mx + 4, y + 3, mz - 4, B.FAROL);
  }
  add(MIRADOR.x - 6, MIRADOR.z - 6, MIRADOR.x + 6, MIRADOR.z + 6, mirador, true);

  // ---- túnel (A-3): atraviesa la montaña 2 de oeste a este por z 89..95. Se calcula dónde la montaña es lo bastante alta (techo) y se excava; la entrada oeste queda tapada con piedra y rocas ----
  const TZ0 = TUNNEL.z - 3, TZ1 = TUNNEL.z + 3;
  const TUN = (() => { let a = -1, b = -1; for (let x = 316; x < 380; x++) { let mn = 99; for (let z = TZ0; z <= TZ1; z++) mn = Math.min(mn, col(x, z)); if (mn >= 31) { if (a < 0) a = x; b = x; } } return { x0: a, x1: b }; })();
  TUNNEL.x0 = TUN.x0; TUNNEL.x1 = TUN.x1; TUNNEL.plug = TUN.x0 + 2; TUNNEL.floor = GY;
  function tunnel() {
    const { x0, x1 } = TUN;
    for (let x = x0 - 13; x <= x1; x++) {
      if (x < X0 || x > X0 + 15) continue;
      for (let z = TZ0; z <= TZ1; z++) {
        if (z < Z0 || z > Z0 + 15) continue;
        if (x < x0) { box(x, GY + 1, z, x, 52, z, AIR); put(x, GY, z, B.DIRT); continue; } // zanja de entrada
        box(x, GY + 1, z, x, GY + 5, z, AIR); put(x, GY, z, B.ASFALTO);
        if (at(x, 30, z) === AIR) put(x, 30, z, B.STONE);
        if (at(x, 31, z) === AIR) put(x, 31, z, B.STONE);
      }
      if (x > x0 + 3 && x < x1 - 1 && (x - x0) % 8 === 5) for (let z = TZ0; z <= TZ1; z++) { // marcos de madera con luz
        if (z < Z0 || z > Z0 + 15) continue;
        put(x, GY + 5, z, z === TUNNEL.z ? B.LIGHT : B.PLANK);
        if (z === TZ0 || z === TZ1) box(x, GY + 1, z, x, GY + 4, z, B.LOG);
      }
    }
    for (let x = x0; x <= x0 + 2; x++) for (let z = TZ0; z <= TZ1; z++) box(x, GY, z, x, GY + 6, z, B.STONE); // el tapón
    for (let x = x0 - 5; x < x0; x++) for (let z = TZ0; z <= TZ1; z++) { const hh = (hash(x, z, s + 61) * 3.2 | 0) * (x >= x0 - 3 ? 1 : .6) | 0; if (hh > 0 && x >= X0 && x <= X0 + 15 && z >= Z0 && z <= Z0 + 15) box(x, GY + 1, z, x, GY + hh, z, B.STONE); } // rocas apiladas delante
  }
  add(TUN.x0 - 14, TZ0 - 1, TUN.x1 + 1, TZ1 + 1, tunnel, true);

  // ---- V-8 exploración: filón de cristal en el túnel, esqueleto de dinosaurio, cascada con cueva detrás, cueva secreta e isla misteriosa ----
  const BONE = B.LANA_BLANCA;
  function tunnelVein() { // filón de cristales que brillan en la pared norte, a mitad del túnel
    const mx = TUN.x0 + 18, wz = TZ0 - 1; // pared norte (z 88)
    for (let x = mx - 4; x <= mx + 4; x++) for (let y = GY + 1; y <= GY + 4; y++) {
      const e = Math.abs(x - mx) + Math.abs(y - GY - 2.5) * 1.3; if (e > 5) continue;
      const r = hash(x, y, s + 71), id = r < .38 ? B.NEON : r < .6 ? B.CRYSTAL : r < .78 ? B.GEMA : r < .9 ? B.ROSA : B.ORO;
      put(x, y, wz, id); if (e < 3.4) put(x, y, wz - 1, r < .5 ? B.NEON : B.ORO);
    }
    for (const dx of [-6, 6]) { put(mx + dx, GY + 2, wz, B.ORO); put(mx + dx, GY + 3, wz, B.LIGHT); }
  }
  add(TUN.x0 + 12, TZ0 - 3, TUN.x0 + 24, TZ0, tunnelVein, true);

  function fossil() { // esqueleto de dinosaurio sobre una losa de obsidiana con esquinas doradas
    const { x: fx, z: fz } = EXPLORE.dino, X1 = fx - 15, X2 = fx + 15, Z1 = fz - 7, Z2 = fz + 7;
    box(X1 - 1, GY + 1, Z1 - 1, X2 + 1, 50, Z2 + 1, AIR); // quita árboles
    box(X1, GY - 2, Z1, X2, GY - 1, Z2, B.STONE);
    box(X1, GY, Z1, X2, GY, Z2, B.OBSIDIANA);
    box(X1, GY, Z1, X2, GY, Z1, B.PIEDRA_LADRILLO); box(X1, GY, Z2, X2, GY, Z2, B.PIEDRA_LADRILLO); box(X1, GY, Z1, X1, GY, Z2, B.PIEDRA_LADRILLO); box(X2, GY, Z1, X2, GY, Z2, B.PIEDRA_LADRILLO);
    for (const [cx, cz] of [[X1, Z1], [X2, Z1], [X1, Z2], [X2, Z2]]) { box(cx, GY + 1, cz, cx, GY + 3, cz, B.PIEDRA_LADRILLO); put(cx, GY + 4, cz, B.ORO); put(cx, GY + 5, cz, B.LIGHT); }
    const b = (u, y, v, id = BONE) => put(fx + u, GY + y, fz + v, id);
    const spineY = u => u < -4 ? 2 + Math.floor((u + 12) / 3) : u <= 4 ? 5 : Math.min(8, 5 + Math.floor((u - 3) * .7));
    for (let u = -12; u <= 9; u++) { const y = spineY(u); b(u, y, 0); if (u > -9 && u < 8) b(u, y - 1, 0); if (u % 2 === 0 && u < -3) b(u, y + 1, 0); } // columna con espinas
    for (let u = -1; u <= 7; u += 2) for (const sg of [-1, 1]) { const y = spineY(u); b(u, y - 1, sg); b(u, y - 2, sg * 2); b(u, y - 3, sg * 2); b(u, y - 4, sg); if (u % 4 === 3) b(u, y - 4, 0, B.PEARL); } // costillas
    for (const sg of [-1, 1]) { // patas traseras (grandes) y brazos pequeños
      b(-5, 4, sg * 2); b(-4, 4, sg * 2); b(-5, 5, sg * 2); b(-4, 3, sg * 2); b(-4, 2, sg * 2); b(-3, 2, sg * 2); b(-3, 1, sg * 2); b(-2, 1, sg * 2); b(-1, 1, sg * 2); b(-3, 1, sg * 2 + sg);
      b(8, 4, sg * 2); b(8, 3, sg * 2); b(9, 3, sg * 2); b(9, 2, sg * 2);
    }
    for (let u = 10; u <= 15; u++) for (let v = -1; v <= 1; v++) { b(u, 9, v); if (u < 14 || v === 0) b(u, 8, v); } // cráneo
    for (let u = 11; u <= 15; u++) for (const v of [-1, 1]) { b(u, 7, v); if (u % 2) b(u, 6, v); } // mandíbula y dientes
    b(15, 9, 0, AIR); b(15, 8, 0, B.OBSIDIANA);
    b(12, 10, -1, B.NEON); b(12, 10, 1, B.NEON); b(13, 10, 0, B.ORO); // ojos de neón y cresta de oro
    b(9, 8, 0); b(8, 7, 0);
    for (const u of [-6, 0, 7]) { b(u, 1, -4, B.ORO); } // pequeñas reliquias
    // escalones de acceso desde el camino (oeste)
    box(X1 - 2, GY, fz - 1, X1 - 1, GY, fz + 1, B.PIEDRA_LADRILLO);
  }
  add(EXPLORE.dino.x - 17, EXPLORE.dino.z - 9, EXPLORE.dino.x + 17, EXPLORE.dino.z + 9, fossil, true);

  function waterfall() { // cascada en la cara de la montaña nevada, con una cueva escondida detrás del agua
    const FX = EXPLORE.fall.x + 1, CZ = EXPLORE.fall.z, TOP = EXPLORE.fall.top; // FX = cara de la roca (x 288)
    // 1) llano de delante: se corta el terreno a la altura de la ciudad
    for (let x = 274; x <= FX - 1; x++) for (let z = 0; z <= 16; z++) {
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const h = col(x, z); if (h > GY) { box(x, GY + 1, z, x, h + 14, z, AIR); put(x, GY, z, B.GRASS); } else box(x, GY + 1, z, x, GY + 14, z, AIR);
    }
    // 2) estanque
    for (let x = 279; x <= FX - 1; x++) for (let z = CZ - 4; z <= CZ + 4; z++) {
      const dx = (x - 283) / 4.7, dz = (z - CZ) / 4.7; if (dx * dx * dx * dx + dz * dz * dz * dz > 1) continue;
      put(x, GY, z, AIR); put(x, 23, z, B.WATER); put(x, 22, z, B.WATER); put(x, 21, z, B.SAND);
    }
    // 3) el macizo de roca: cara vertical en x = FX y meseta a la altura TOP
    for (let x = FX; x <= FX + 9; x++) for (let z = CZ - 8; z <= CZ + 8; z++) {
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const rz = Math.abs(z - CZ), reach = rz <= 5 ? 9 : rz <= 7 ? 5 : 1; if (x - FX > reach) continue;
      const top = rz <= 5 ? TOP : rz <= 7 ? TOP - 3 : TOP - 6, h = col(x, z);
      if (x <= FX + 1 && rz <= 6) box(x, GY, z, x, top, z, B.STONE); // cara de roca
      else if (h < top) { box(x, h, z, x, top - 1, z, B.STONE); put(x, top, z, B.GRASS); }
      if (x === FX && rz <= 5) put(x, top, z, B.MUSGO);
    }
    // 4) cueva escondida detrás del agua (suelo a la altura del agua) y su tesoro
    box(FX, 23, CZ - 2, FX + 4, 23, CZ + 2, B.PIEDRA_LADRILLO);
    box(FX, GY, CZ - 2, FX + 4, GY + 3, CZ + 2, AIR);
    box(FX, GY + 4, CZ - 3, FX + 5, GY + 4, CZ + 3, B.STONE); box(FX, GY, CZ - 3, FX + 5, GY + 3, CZ - 3, B.STONE); box(FX, GY, CZ + 3, FX + 5, GY + 3, CZ + 3, B.STONE); box(FX + 5, GY, CZ - 3, FX + 5, GY + 4, CZ + 3, B.STONE);
    for (const dz of [-1, 1]) put(FX + 1, GY + 4, CZ + dz, B.NEON); put(FX + 3, GY + 4, CZ, B.NEON); put(FX + 5, GY + 3, CZ, B.NEON);
    for (const dz of [-2, -1, 0, 1, 2]) { put(FX + 5, GY, CZ + dz, B.ORO); if (dz !== 0) put(FX + 5, GY + 1, CZ + dz, B.ORO); } // veta de oro al fondo
    for (const dz of [-2, 2]) { put(FX + 4, GY, CZ + dz, B.CRYSTAL); put(FX + 4, GY + 1, CZ + dz, B.GEMA); put(FX + 3, GY, CZ + dz, B.ROSA); }
    box(FX + 2, GY, CZ - 1, FX + 3, GY, CZ + 1, B.OBSIDIANA); put(FX + 3, GY + 1, CZ, B.ORO); // pedestal
    // 5) la cascada: cortina de agua delante de la cueva, canal arriba, jambas de piedra
    for (let z = CZ - 2; z <= CZ + 2; z++) box(FX - 1, GY, z, FX - 1, TOP - 1, z, B.WATER);
    for (let x = FX - 1; x <= FX + 7; x++) for (let z = CZ - 2; z <= CZ + 2; z++) put(x, TOP, z, B.WATER);
    for (let x = FX - 1; x <= FX + 7; x++) for (const z of [CZ - 3, CZ + 3]) { put(x, TOP, z, B.STONE); put(x, TOP + 1, z, B.STONE); }
    box(FX + 8, TOP, CZ - 3, FX + 8, TOP + 2, CZ + 3, B.STONE);
    for (const z of [CZ - 3, CZ + 3]) box(FX - 2, 21, z, FX - 1, TOP + 1, z, B.STONE);
    for (const x of [FX - 2, FX - 1]) for (const z of [CZ - 3, CZ + 3]) put(x, TOP + 2, z, B.MUSGO);
  }
  add(270, -4, 300, 20, waterfall, true);

  function secretCave() { // cueva secreta en la cara norte de la montaña del túnel: tapada con 2 bloques de piedra, matorrales, y dentro cristales y un cofre
    const { x: CX, y: F, plugZ: PZ } = EXPLORE.cave, CZ = EXPLORE.cave.z;
    // montículo de roca en la entrada (por si la ladera es baja) y paredes del pasillo
    for (let x = CX - 4; x <= CX + 4; x++) for (let z = PZ; z <= PZ + 6; z++) {
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const h = col(x, z), ax = Math.abs(x - CX), top = F + 4 - (ax > 2 ? ax - 2 : 0);
      if (h < top) box(x, h, z, x, top, z, B.STONE);
    }
    box(CX - 1, F, PZ + 2, CX + 1, F + 2, CZ - 4, AIR); // pasillo de 3x3
    // cámara: elipsoide
    const RX = 6, RZ = 5, RY = 6;
    for (let x = CX - 8; x <= CX + 8; x++) for (let z = CZ - 7; z <= CZ + 7; z++) for (let y = F - 1; y <= F + 8; y++) {
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const dy = Math.max(0, y - F) / RY, e = ((x - CX) / RX) ** 2 + ((z - CZ) / RZ) ** 2 + dy * dy;
      if (y >= F && e <= 1) put(x, y, z, AIR);
      else if (y === F - 1 && e <= .8) put(x, y, z, ((x + z) & 1) ? B.OBSIDIANA : B.PIEDRA_LADRILLO);
      else if (e <= 1.45 && at(x, y, z) !== AIR) { const r = hash(x, y * 7 + z, s + 77); if (r < .2) put(x, y, z, r < .08 ? B.NEON : r < .13 ? B.CRYSTAL : r < .16 ? B.GEMA : r < .18 ? B.ROSA : B.ORO); else put(x, y, z, B.STONE); }
    }
    for (const sg of [-1, 1]) { box(CX + sg * 5, F - 1, CZ - 2, CX + sg * 5, F - 1, CZ + 2, B.MAGMA); } // ríos de magma que alumbran los lados
    for (const [dx, dz, h] of [[-4, -2, 3], [4, -2, 2], [-3, 3, 2], [3, 3, 3], [-5, 1, 2]]) { box(CX + dx, F, CZ + dz, CX + dx, F + h - 2, CZ + dz, B.CRYSTAL); put(CX + dx, F + h - 1, CZ + dz, B.GEMA); }
    box(CX - 1, F, CZ + 2, CX + 1, F, CZ + 4, B.OBSIDIANA); put(CX, F + 1, CZ + 3, B.ORO); // pedestal del cofre
    for (const dx of [-1, 1]) { put(CX + dx, F + 1, CZ + 4, B.LIGHT); }
    // tapón de piedra (2 de fondo) y matorrales
    box(CX - 1, F, PZ, CX + 1, F + 1, PZ + 1, B.STONE);
    for (let i = 0; i < 9; i++) { const bx = CX - 4 + (hash(i, 1, s + 78) * 9 | 0), bz = PZ - 3 + (hash(i, 2, s + 78) * 3 | 0); if (bx < X0 || bx > X0 + 15 || bz < Z0 || bz > Z0 + 15) continue; put(bx, col(bx, bz) + 1, bz, B.MATORRAL); }
  }
  add(EXPLORE.cave.x - 9, EXPLORE.cave.plugZ - 4, EXPLORE.cave.x + 9, EXPLORE.cave.z + 8, secretCave, true);

  function mysteryIsland() { // isla de arena con un tótem de obsidiana y luz dorada, y un canal que abre el río al mar
    const IX = EXPLORE.island.x, IZ = EXPLORE.island.z;
    for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) {
      const x = IX + dx, z = IZ + dz; if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const d = Math.hypot(dx, dz), r = 6.4 + (noise(x / 3, z / 3, s + 81) - .5) * 2.4; if (d > r) continue;
      const beach = d > r - 1.8, plaza = d < 3.6;
      box(x, 6, z, x, 23, z, beach ? B.SAND : B.DIRT);
      put(x, GY, z, plaza ? (((x + z) & 1) ? B.PIEDRA_LADRILLO : B.OBSIDIANA) : beach ? B.SAND : B.GRASS);
      if (!plaza && !beach && hash(x, z, s + 82) < .12) put(x, GY + 1, z, B.FLOWER2);
    }
    // tótem: base de 3x3, columna, bandas de metal y luz de oro arriba
    if (IX + 8 >= X0 && IX - 8 <= X0 + 15 && IZ + 8 >= Z0 && IZ - 8 <= Z0 + 15) {
      box(IX - 1, GY + 1, IZ - 1, IX + 1, GY + 2, IZ + 1, B.OBSIDIANA); box(IX, GY + 3, IZ, IX, GY + 9, IZ, B.OBSIDIANA);
      for (const y of [GY + 4, GY + 7]) { put(IX - 1, y, IZ, B.METAL); put(IX + 1, y, IZ, B.METAL); put(IX, y, IZ - 1, B.METAL); put(IX, y, IZ + 1, B.METAL); }
      put(IX, GY + 10, IZ, B.ORO); put(IX, GY + 11, IZ, B.LIGHT); put(IX, GY + 12, IZ, B.ORO);
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) put(IX + dx, GY + 6, IZ + dz, B.NEON);
      // columnas rotas de la ruina
      for (const [dx, dz, h] of [[-4, -3, 4], [4, -3, 3], [-4, 3, 2], [4, 3, 5], [0, -5, 3], [0, 5, 2], [-5, 0, 3]]) { box(IX + dx, GY + 1, IZ + dz, IX + dx, GY + h, IZ + dz, B.OBSIDIANA); put(IX + dx, GY + h, IZ + dz, B.PIEDRA_LADRILLO); if (h >= 4) put(IX + dx, GY + h + 1, IZ + dz, B.ORO); }
      for (const [dx, dz] of [[-3, -3], [3, 3], [3, -3]]) put(IX + dx, GY + 1, IZ + dz, B.PIEDRA_LADRILLO);
      for (const [dx, dz] of [[3, 5], [-5, -3]]) { box(IX + dx, GY + 1, IZ + dz, IX + dx, GY + 4, IZ + dz, B.PALMA); ball(IX + dx, GY + 5, IZ + dz, 2, 1, B.PALMAS); }
    }
  }
  add(EXPLORE.island.x - 9, EXPLORE.island.z - 9, EXPLORE.island.x + 9, EXPLORE.island.z + 9, mysteryIsland, true);
  add(-114, -55, -106, -50, () => { // canal: la barra de arena entre el río y el mar queda abierta al agua (la barca llega al mar y a la isla)
    for (let x = -113; x <= -107; x++) for (let z = -54; z <= -51; z++) { if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue; box(x, GY, z, x, GY + 3, z, AIR); put(x, 23, z, B.WATER); put(x, 22, z, B.WATER); } }, true);

  // ---- V-10 granja: valla con puerta, campos con espantapájaros, corral con abrevadero, huerto de manzanos, granero rojo con heno y silo ----
  function farm() {
    const { x0, z0, x1, z1 } = FARM, g0 = 218, g1 = 222, F = (a, y, c, b, e, d, id) => box(a, y, c, b, e, d, id);
    F(x0 - 2, GY + 1, z0 - 2, x1 + 2, 56, z1 + 2, AIR); F(x0, GY, z0, x1, GY, z1, B.GRASS);
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) put(x, 25, z, B.PLANK);
    for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) put(x, 25, z, B.PLANK);
    for (let x = x0; x <= x1; x += 4) for (const z of [z0, z1]) F(x, 25, z, x, 26, z, B.LOG);
    for (let z = z0; z <= z1; z += 4) for (const x of [x0, x1]) F(x, 25, z, x, 26, z, B.LOG);
    F(g0, 25, z0, g1, 26, z0, AIR);                                                                   // puerta de 5 hacia el camino
    for (const x of [g0 - 1, g1 + 1]) { F(x, 25, z0, x, 27, z0, B.LOG); put(x, 28, z0, B.FAROL); }
    F(g0 + 1, GY, z0 + 1, g1 - 1, GY, z0 + 5, B.DIRT);                                                // camino hasta el corral
    // campos: surcos de tierra con cultivos en filas (matorral, flor, setita) y calabazas; espantapájaros
    const fl = FARM.field; F(fl.x0, GY, fl.z0, fl.x1, GY, fl.z1, B.DIRT);
    for (let x = fl.x0 + 1; x <= fl.x1; x += 2) for (let z = fl.z0 + 1; z <= fl.z1 - 1; z++) { const r = hash(x, z, s + 91); if (r < .1) put(x, 25, z, B.LANA_NARANJA); else if (r < .93) put(x, 25, z, ((x - fl.x0) >> 1) % 3 === 0 ? B.MATORRAL : ((x - fl.x0) >> 1) % 3 === 1 ? B.FLOWER2 : B.SETITA); }
    F(212, 25, 176, 212, 28, 176, B.LOG); F(211, 28, 176, 213, 28, 176, B.PLANK); put(212, 29, 176, B.LANA_NARANJA); put(212, 30, 176, B.CARBON); put(211, 29, 176, B.LANA_ROJA);
    // corral: abrevadero, fardos y comedero
    const pn = FARM.pen; F(221, 25, 177, 224, 25, 178, B.PLANK); F(222, GY, 177, 223, GY, 178, B.WATER); F(222, 25, 177, 223, 25, 178, AIR);
    F(pn.x0, 25, pn.z0, pn.x0 + 1, 25, pn.z0, B.LANA_AMARILLA); put(pn.x0, 26, pn.z0, B.LANA_AMARILLA);
    // huerto: manzanos con manzanas rojas (bolas de hojas con puntos de lana roja)
    for (const [tx, tz] of FARM.trees) {
      F(tx, 25, tz, tx, 28, tz, B.LOG); ball(tx, 29, tz, 2.5, 1, B.LEAVES);
      for (let k = 0; k < 8; k++) { const a = k * 0.785 + hash(tx, tz, s + 92) * 3, rr = k % 2 ? 2.6 : 2.2; put(tx + Math.round(Math.cos(a) * rr), 28 + (k % 3), tz + Math.round(Math.sin(a) * rr), B.LANA_ROJA); }
    }
    // granero: paredes rojas con marco blanco, tejado oscuro a dos aguas, puerta grande al norte, heno dentro y ventana del pajar
    const b = FARM.barn, bx0 = b.x0, bx1 = b.x1, bz0 = b.z0, bz1 = b.z1, dc = (bx0 + bx1) >> 1;
    F(bx0, GY, bz0, bx1, GY, bz1, B.PLANK);
    F(bx0, 25, bz0, bx1, 29, bz0, B.LANA_ROJA); F(bx0, 25, bz1, bx1, 29, bz1, B.LANA_ROJA); F(bx0, 25, bz0, bx0, 29, bz1, B.LANA_ROJA); F(bx1, 25, bz0, bx1, 29, bz1, B.LANA_ROJA);
    for (const [cx, cz] of [[bx0, bz0], [bx1, bz0], [bx0, bz1], [bx1, bz1]]) F(cx, 25, cz, cx, 29, cz, B.LANA_BLANCA);
    F(dc - 3, 25, bz0, dc + 3, 29, bz0, B.LANA_BLANCA); F(dc - 2, 25, bz0, dc + 2, 28, bz0, AIR);   // marco y puerta abierta
    for (let k = 0; k < 6; k++) { F(bx0 - 1, 30 + k, bz0 - 1 + k, bx1 + 1, 30 + k, bz0 - 1 + k, B.CARBON); F(bx0 - 1, 30 + k, bz1 + 1 - k, bx1 + 1, 30 + k, bz1 + 1 - k, B.CARBON); F(bx0, 30 + k, bz0 + k, bx0, 30 + k, bz1 - k, B.LANA_ROJA); F(bx1, 30 + k, bz0 + k, bx1, 30 + k, bz1 - k, B.LANA_ROJA); }
    F(bx0 - 1, 35, bz0 + 4, bx1 + 1, 35, bz0 + 5, B.LANA_BLANCA);
    put(dc, 32, bz0, B.LANA_AMARILLA); put(dc + 1, 32, bz0, B.LANA_AMARILLA); put(dc, 33, bz0, B.LANA_AMARILLA); put(dc + 1, 33, bz0, B.LANA_AMARILLA); // ventana del pajar
    for (let hx = bx0 + 2; hx <= bx0 + 8; hx += 2) { F(hx, 25, bz1 - 2, hx + 1, 26, bz1 - 1, B.LANA_AMARILLA); } F(bx1 - 3, 25, bz0 + 3, bx1 - 2, 26, bz0 + 4, B.LANA_AMARILLA); put(dc, 28, bz0 + 5, B.LIGHT);
    for (const [hx, hz] of [[bx1 + 2, bz0 + 1], [bx1 + 2, bz0 + 3], [bx1 + 3, bz0 + 2]]) { F(hx, 25, hz, hx, 25, hz, B.LANA_AMARILLA); } F(bx1 + 2, 26, bz0 + 2, bx1 + 2, 26, bz0 + 2, B.LANA_AMARILLA); // montón de fardos
    // silo: cilindro de metal con bandas rojas y cúpula
    const sx = FARM.silo.x, sz = FARM.silo.z;
    for (let y = 25; y <= 38; y++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dz); if (d > 2.7) continue; if (d > 1.7 || y === 25) put(sx + dx, y, sz + dz, y % 5 === 0 ? B.LANA_ROJA : B.METAL); }
    for (let k = 0; k < 3; k++) for (let dz = -2 + k; dz <= 2 - k; dz++) for (let dx = -2 + k; dx <= 2 - k; dx++) if (Math.hypot(dx, dz) <= 2.7 - k * .6) put(sx + dx, 39 + k, sz + dz, B.LANA_ROJA);
    put(sx, 42, sz, B.LIGHT);
    flowers(x0, z0, x1, z1, .05, 93);
  }
  add(FARM.x0 - 3, FARM.z0 - 3, FARM.x1 + 4, FARM.z1 + 4, farm, true);

  function skyIsland() { // V-10 isla del cielo: disco de hierba flotando con roca y cristales colgando, un pedestal de oro, un árbol y flores
    const { x: IX, z: IZ, y: IY } = SKY;
    for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
      const x = IX + dx, z = IZ + dz; if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const d = Math.hypot(dx, dz), r = 7.2 + (noise(x / 3, z / 3, s + 95) - .5) * 2; if (d > r) continue;
      const depth = Math.floor((r - d) * 1.1) + 1, hy = IY - Math.min(7, depth);
      box(x, hy, z, x, IY - 1, z, d > r - 1.5 ? B.STONE : B.DIRT); if (hy < IY - 2) put(x, hy, z, B.STONE);
      put(x, IY, z, B.GRASS);
      if (d > 3.5 && hash(x, z, s + 96) < .12) put(x, IY + 1, z, B.FLOWER2); else if (d > 3.5 && hash(x, z, s + 97) < .08) put(x, IY + 1, z, B.FLOWER);
      if (d > r - 1.2 && hash(x, z, s + 98) < .35) put(x, hy - 1, z, hash(x, z, s + 99) < .5 ? B.CRYSTAL : B.NEON); // cristales colgando
    }
    if (IX + 9 >= X0 && IX - 9 <= X0 + 15 && IZ + 9 >= Z0 && IZ - 9 <= Z0 + 15) {
      box(IX - 2, IY, IZ - 2, IX + 2, IY, IZ + 2, B.OBSIDIANA); box(IX - 1, IY, IZ - 1, IX + 1, IY, IZ + 1, B.ORO);
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { box(IX + dx, IY + 1, IZ + dz, IX + dx, IY + 2, IZ + dz, B.OBSIDIANA); put(IX + dx, IY + 3, IZ + dz, B.LIGHT); }
      box(IX - 6, IY + 1, IZ + 3, IX - 6, IY + 6, IZ + 3, B.LOG); ball(IX - 6, IY + 7, IZ + 3, 2.6, 1.3, B.LEAVES);
    }
  }
  add(SKY.x - 10, SKY.z - 10, SKY.x + 10, SKY.z + 10, skyIsland, true);

  // ---- Mina: roca con una boca de 3x4 que entra en la ladera, marco de troncos con faroles, tablones, cartel y camino de tierra ----
  function mineDoor() {
    const M = MINE_DOOR;
    for (let z = 50; z <= 65; z++) for (let x = 292; x <= 313; x++) { // macizo de piedra (cara casi vertical al sur)
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const h = col(x, z), edge = Math.min(x - 292, 313 - x, z - 50), top = Math.round(31 + hash(x, z, s + 90) * 2.4 - Math.max(0, 3 - edge) * 1.6);
      if (h < top) box(x, h, z, x, top, z, B.STONE);
    }
    box(299, 25, 66, 305, 31, 72, AIR); box(299, 24, 66, 305, 24, 72, B.PLANK);      // explanada de tablones delante de la boca
    box(301, 25, 59, 303, 28, 65, AIR); box(301, 24, 59, 303, 24, 65, B.PLANK);      // boca y suelo de tablones
    for (const px of [300, 304]) { box(px, 25, 66, px, 27, 66, B.LOG); put(px, 28, 66, B.FAROL); }
    box(300, 29, 65, 304, 29, 66, B.PLANK); box(300, 30, 65, 304, 30, 65, B.LOG);   // dintel
    box(301, 28, 62, 303, 28, 62, B.PLANK); put(302, 27, 62, B.FAROL);              // viga interior con farol
    const PATH = [[302, 73], [302, 76], [296, 84], [290, 94], [286, 100]]; // camino de tierra hacia la ciudad
    for (let z = Math.max(Z0, 73); z <= Math.min(Z0 + 15, 101); z++) for (let x = Math.max(X0, 284); x <= Math.min(X0 + 15, 306); x++) {
      let d = 99; for (let i = 0; i < PATH.length - 1; i++) d = Math.min(d, segD(x, z, PATH[i][0], PATH[i][1], PATH[i + 1][0], PATH[i + 1][1]));
      if (d <= 1.6) { const h = col(x, z); if (h === GY) put(x, h, z, B.DIRT); }
    }
  }
  add(MINE_DOOR.x0, MINE_DOOR.z0, MINE_DOOR.x1, MINE_DOOR.z1, mineDoor, true);

  // ---- Parque de vagonetas: suelo de grava (piedra con arena), valla baja de troncos con huecos (oeste, hacia el camino, y sur) ----
  function parque() {
    const P = PARQUE;
    for (let z = P.z0 - 1; z <= P.z1 + 1; z++) for (let x = P.x0 - 1; x <= P.x1 + 1; x++) {
      if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
      const h = col(x, z), inside = x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1;
      if (inside) { if (h === GY) put(x, h, z, hash(x, z, s + 130) < .22 ? B.ARENISCA : B.STONE); continue; }
      const gapW = x === P.x0 - 1 && z >= 79 && z <= 82, gapS = z === P.z1 + 1 && x >= 308 && x <= 310; // los dos accesos
      if (!gapW && !gapS && h === GY && hash(x, z, s + 131) < .94) put(x, GY + 1, z, B.LOG);
    }
  }
  add(PARQUE.x0 - 2, PARQUE.z0 - 2, PARQUE.x1 + 2, PARQUE.z1 + 2, parque, true);

  // ---- carteles (A-3): poste de troncos y un panel de 9x9 bloques con un dibujo (sin texto) ----
  const ICONS = {
    tree:  ['...G...', '..GGG..', '.GGGGG.', '..GGG..', '.GGGGG.', '...T...', '...T...'],
    lake:  ['.......', '..BBB..', '.BBWBB.', 'BBBBBBB', '.BBBWB.', '..BBB..', '.......'],
    mount: ['...W...', '..WWW..', '..SWS..', '.SSSSS.', '.SSSSS.', 'SSSSSSS', 'SSSSSSS'],
    fair:  ['..KKK..', '.K.O.K.', 'K..O..K', 'KOOOOOK', 'K..O..K', '.K.O.K.', '..KKK..'],
    farm:  ['...R...', '..RRR..', '.RRRRR.', 'RRRRRRR', 'RWRRRWR', 'RWRTRWR', 'RRRTRRR'],
    mine:  ['.MMMMM.', 'MM.R.MM', 'M..R..M', '...R...', '...R...', '...R...', '...R...'], // pico: cabeza gris en arco y mango marrón en diagonal
    cart:  ['.......', '..O.O..', '.OOSOO.', 'KKKKKKK', '.KSSSK.', '.W...W.', 'MMMMMMM'], // vagoneta: caja gris con minerales y dos ruedas
    home:  ['...R...', '..RRR..', '.RRRRR.', 'RRRRRRR', '.WBWBW.', '.WWTWW.', '.WWTWW.'],
  };
  const ICOLOR = { '.': B.LANA_AMARILLA, G: B.LANA_VERDE, T: B.LOG, B: B.LANA_AZUL, W: B.LANA_BLANCA, S: B.STONE, M: B.METAL, R: B.LANA_ROJA, K: B.OBSIDIANA, O: B.ORO };
  function sign(cx, cz, axis, icon) {
    const y = col(cx, cz), rows = ICONS[icon], along = axis === 'x';
    box(cx, y + 1, cz, cx, y + 3, cz, B.LOG);
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const edge = r < 0 || r > 6 || c < 0 || c > 6, id = edge ? B.LOG : ICOLOR[rows[r][c]], o = c - 3, yy = y + 11 - r - 1 + 1;
      if (along) put(cx, yy, cz + o, id); else put(cx + o, yy, cz, id);
    }
  }
  for (const [x, z, ax, ic] of SIGNS) add(x - 5, z - 5, x + 5, z + 5, () => sign(x, z, ax, ic), true);

  const spawn = { x: 112.5, y: GY + 1, z: 119.5, yaw: Math.PI / 2 }; // en la parcela, mirando a la calle (oeste)
  function fill(data, cx, cz) {
    D = data; X0 = cx << 4; Z0 = cz << 4;
    const inCity = X0 < LAST + 1 && Z0 < LAST + 1 && X0 + 15 >= 0 && Z0 + 15 >= 0;
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const x = X0 + lx, z = Z0 + lz, i = lx | (lz << 4), h = col(x, z), d = DIST;
      let k = K, id = k === 1 ? B.SAND : k === 2 ? B.STONE : k === 3 ? B.DIRT : k === 4 ? B.NIEVE : B.GRASS;
      if (h === GY && d === 0) { // dentro de la ciudad: calles y aceras (y arena de la playa)
        const st = street(x, z);
        if (st) id = st; else if (z >= 161 && x >= 60 && x <= 141) id = B.SAND;
      } else if (x > LAST && h === GY && k !== 1 && roadED(x, z) <= .01) { // carretera al este (a las montañas)
        const a = z - 144;
        id = a === 0 || a === 8 ? B.ACERA : a === 4 && (x & 3) < 2 ? B.LINEA : B.ASFALTO;
      } else if (z < 0 && h === GY && k !== 1 && roadD(x, z) <= .01) { // carreteras que salen al norte (al río y al lago)
        const a = x - (x < 150 ? 96 : 192);
        id = a === 0 || a === 8 ? B.ACERA : a === 4 && (z & 3) < 2 ? B.LINEA : B.ASFALTO;
      }
      HC[i] = h; KC[i] = k;
      const sub = k === 1 ? B.SAND : B.DIRT, top = Math.max(0, h - 3);
      for (let y = 0; y < top; y++) data[i | (y << 8)] = B.STONE;
      for (let y = top; y < h; y++) data[i | (y << 8)] = k === 2 || k === 4 ? B.STONE : sub;
      data[i | (h << 8)] = id;
      for (let y = h + 1; y < GY; y++) data[i | (y << 8)] = B.WATER;
    }
    if (inCity) {
      for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) { // farolas junto a las calles
        const x = X0 + lx, z = Z0 + lz; if (x < 0 || z < 0 || x > LAST || z > LAST || HC[lx | (lz << 4)] !== GY) continue;
        const mx = x % PITCH, mz = z % PITCH;
        if (((mx === 47 && x < 192) || (mx === 9 && x > 9)) && (mz === 21 || mz === 41) && z >= 9 && z < 192 || ((mz === 47 && z < 192) || (mz === 9 && z > 9)) && (mx === 21 || mx === 41) && x >= 9 && x < 192) { box(x, 25, z, x, 27, z, B.LOG); put(x, 28, z, B.FAROL); }
      }
      for (const it of items) if (!it.out && it.xb >= X0 && it.xa <= X0 + 15 && it.zb >= Z0 && it.za <= Z0 + 15) it.fn();
    }
    // bosque fuera de la ciudad: una pieza por celda de 6x6 con sitio algo cambiado
    {
      const ga = Math.floor((X0 - 3) / 6), gb = Math.floor((X0 + 18) / 6), za = Math.floor((Z0 - 3) / 6), zb = Math.floor((Z0 + 18) / 6);
      for (let gz = za; gz <= zb; gz++) for (let gx = ga; gx <= gb; gx++) {
        const r = hash(gx, gz, s + 7); if (r > .72) continue;
        const x = gx * 6 + (hash(gx, gz, s + 8) * 6 | 0), z = gz * 6 + (hash(gx, gz, s + 9) * 6 | 0);
        if (x >= -4 && x <= LAST + 4 && z >= -4 && z <= LAST + 4) continue; // dentro de la ciudad (y su orilla) no hay bosque
        const h = col(x, z); if (K !== 0 || h < GY || h > 52 || DIST < 6 || MA > 0) continue; // las laderas de las montañas llevan sus propios pinos (abajo)
        if (x > LAST && Math.hypot(x - HILL.x, z - HILL.z) < 5) continue;
        if (reserved(x, z)) continue; // caminos, claros, carreteras, puente y muelle: sin árboles
        const dd = DIST, dense = dd < 40 ? 1 : .5; if (hash(gx, gz, s + 10) > dense) continue;
        if (x >= FOREST.x0 && x <= FOREST.x1 && z >= FOREST.z0 && z <= FOREST.z1) { forestTree(x, h, z, hash(gx, gz, s + 11), hash(gx, gz, s + 12)); continue; }
        tree(x, h, z, h > 30 ? 2 : r < .1 ? 1 : 0, hash(gx, gz, s + 11));
      }
      if (X0 + 18 > 262 && X0 - 3 < 380) { // pinos en las laderas de las montañas: una pieza por celda de 4x4
        const ga = Math.floor((X0 - 3) / 4), gb = Math.floor((X0 + 18) / 4), za = Math.floor((Z0 - 3) / 4), zb = Math.floor((Z0 + 18) / 4);
        for (let gz = za; gz <= zb; gz++) for (let gx = ga; gx <= gb; gx++) {
          if (hash(gx, gz, s + 51) > .5) continue;
          const x = gx * 4 + (hash(gx, gz, s + 52) * 4 | 0), z = gz * 4 + (hash(gx, gz, s + 53) * 4 | 0);
          if (x < 262 || x > 380) continue;
          const h = col(x, z); if (MA < .8 || (K !== 0 && K !== 2) || h < GY + 1 || h > GY + 19) continue;
          if (reserved(x, z)) continue;
          forestTree(x, h, z, .3 + hash(gx, gz, s + 54) * .24, hash(gx, gz, s + 55));
        }
      }
      if (X0 < FOREST.x1 + 2 && X0 + 15 > FOREST.x0 - 2 && Z0 < FOREST.z1 + 2 && Z0 + 15 > FOREST.z0 - 2) { // sotobosque: matorrales, setitas y flores
        for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
          const x = X0 + lx, z = Z0 + lz, i = lx | (lz << 4);
          if (x < FOREST.x0 || x > FOREST.x1 || z < FOREST.z0 || z > FOREST.z1 || KC[i] !== 0 || HC[i] < GY) continue;
          const r = rnd(x, z, 120); if (r > .06 || D[i | ((HC[i] + 1) << 8)] !== AIR) continue;
          D[i | ((HC[i] + 1) << 8)] = r < .025 ? B.MATORRAL : r < .037 ? B.SETITA : r < .048 ? B.FLOWER : B.FLOWER2;
        }
      }
    }
    for (const it of items) if (it.out && it.xb >= X0 && it.xa <= X0 + 15 && it.zb >= Z0 && it.za <= Z0 + 15) it.fn(); // rampas de salto: al final, para que los árboles no las tapen
  }
  return { sea: GY, spawn, fill, plot: PLOT };
}
