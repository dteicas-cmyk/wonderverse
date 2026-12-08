// Generador del mundo de casa: la isla hecha a mano de la V1 (igual, bloque a bloque) y, alrededor, un paisaje de colinas
// suaves que se genera por trozos según se necesita. Todo determinista: la misma semilla da siempre el mismo mundo.
import { B, CS, H, SEA } from './world.js';
import { hash, noise, fbm, sm, clamp } from './noise.js';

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
  const stretch = v => clamp((v - .5) * 1.8 + .5, 0, 1);
  const RIVERBED = SEA - 3;
  // ---- Clima: temperatura y humedad de muy baja frecuencia (biomas de ~100-200 bloques). Cerca de la isla se acercan a lo templado
  // (pradera/bosque), así el principio es amable. Funciones puras de (x, z); los resultados quedan en cT, cM (sin crear objetos).
  let cT = .5, cM = .5, cK = 0, cRf = 0, cMh = 0;
  function climate(x, z) {
    const dc = Math.hypot(x + .5 - ISLAND.cx, z + .5 - ISLAND.cz);
    cK = sm(clamp((dc - 80) / 90, 0, 1));
    cT = .5 + (stretch(fbm(x * .0062, z * .0062, s + 60, 2)) - .5) * cK;
    cM = .5 + (stretch(fbm(x * .0062 + 91.7, z * .0062 - 40.3, s + 61, 2)) - .5) * cK;
    return cT < .30 ? 'nieve' : cT > .60 && cM < .55 ? 'desierto' : cM > .68 && cT >= .30 && cT <= .60 ? 'setas' : cM > .53 ? 'bosque' : 'pradera';
  }
  // Altura del paisaje sin la isla (función pura de x,z: así cada trozo se genera solo, sin mirar a sus vecinos).
  // Cada bioma suma su relieve con pesos suaves (por eso nunca hay escalones entre biomas); después montañas y ríos.
  function land(x, z) {
    climate(x, z);
    const t = cT, m = cM, k = cK;
    const wS = 1 - sm(clamp((t - .24) / .12, 0, 1));
    const wD = sm(clamp((t - .54) / .12, 0, 1)) * (1 - sm(clamp((m - .49) / .12, 0, 1)));
    const wM = sm(clamp((m - .62) / .12, 0, 1)) * (1 - wS) * (1 - wD);
    let h = SEA + 2.5 + (noise(x * .021, z * .021, s + 1) - .5) * 11 + (noise(x * .07, z * .07, s + 2) - .5) * 3;
    const mm = noise(x * .009, z * .009, s + 3); h += Math.max(0, mm - .55) * 42; // colinas grandes aquí y allá
    if (wD > 0) h += wD * (-(h - SEA - 3) * .45 + (noise(x * .045, z * .022, s + 80) - .5) * 7); // desierto: llano con dunas largas
    if (wS > 0) h += wS * ((noise(x * .03, z * .03, s + 81) - .4) * 12);                           // nieve: colinas nevadas
    if (wM > 0) h += wM * ((noise(x * .05, z * .05, s + 82) - .5) * 6 + 1);                        // setas: lomas redondas
    // Montañas: máscara muy ancha + cordilleras (ruido en cresta). Solo lejos de casa.
    const mt = stretch(noise(x * .0055 + 17, z * .0055, s + 70));
    const mh = sm(clamp((mt - .59) / .2, 0, 1)) * k;
    if (mh > 0) {
      const r1 = 1 - Math.abs(2 * noise(x * .02, z * .02, s + 71) - 1), r2 = 1 - Math.abs(2 * noise(x * .045, z * .045, s + 72) - 1);
      h += mh * (8 + 30 * (.65 * r1 + .35 * r2));
    }
    if (h > 52) h = 52 + 6 * Math.tanh((h - 52) / 6); // nunca pasa de H - 4
    // Ríos: una cinta estrecha alrededor de una curva de nivel del ruido (serpentea sola); se apagan en lo alto.
    const d = Math.abs(fbm(x * .011 + 200, z * .011 + 55, s + 90, 2) - .5);
    let rf = 1 - sm(clamp((d - .004) / .03, 0, 1));
    if (rf > 0) {
      rf *= (1 - sm(clamp((h - (SEA + 6)) / 8, 0, 1))) * sm(clamp((Math.hypot(x + .5 - ISLAND.cx, z + .5 - ISLAND.cz) - 45) / 50, 0, 1));
      if (h > RIVERBED) h += (RIVERBED - h) * rf;
    }
    cRf = rf; cMh = mh;
    return h;
  }
  // ---- Aldea de los amigos (Noche 1.1-5): un claro llano de pradera/bosque a unos 30-45 bloques de la isla. Su sitio sale del mismo ruido
  // (función pura de la semilla, se calcula una vez); el terreno se aplana en column() y las casas, caminos y el pozo se ponen en fill().
  // Los cambios del jugador se ponen encima de todo esto, así que lo que haga el niño siempre gana.
  let VIL = null, vilBusy = false;
  function village() {
    if (VIL || vilBusy) return VIL;
    vilBusy = true;
    const cx0 = ISLAND.cx, cz0 = ISLAND.cz, HS = 12, BL = 8;
    let best = null;
    for (const r of [56, 60, 64, 68]) for (let k = 0; k < 24; k++) {
      const a = k / 24 * 6.2832 + .13, px = Math.round(cx0 + Math.cos(a) * r), pz = Math.round(cz0 + Math.sin(a) * r);
      let lo = 999, hi = -999, sum = 0, n = 0, bad = 0;
      for (let dz = -HS - 4; dz <= HS + 4; dz += 4) for (let dx = -HS - 4; dx <= HS + 4; dx += 4) {
        const c = column(px + dx, pz + dz); lo = Math.min(lo, c.top); hi = Math.max(hi, c.top); sum += c.top; n++;
        if (c.top < SEA + 3 || c.top > SEA + 9 || c.rf > .02 || c.surf !== B.GRASS || c.bar) bad++;
      }
      const score = (hi - lo) * 10 + bad * 40 + r * .05;
      if (!best || score < best.score) best = { score, px, pz, y: Math.round(sum / n) };
    }
    const y = clamp(best.y, SEA + 3, SEA + 9);
    const V = { vx: best.px, vz: best.pz, y, hs: HS, bl: BL, x: best.px + .5, z: best.pz + .5, cells: [], slots: [], homes: [], wp: [] };
    const put = (i, yy, j, id) => V.cells.push([V.vx + i, yy, V.vz + j, id]);
    const inRect = (i, j, a, b, c, d) => i >= a && i <= b && j >= c && j <= d;
    const free = {}; // celdas reservadas (no llevan flores)
    const mark = (a, b, c, d) => { for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) free[i + ',' + j] = 1; };
    // plaza de piedra y caminos de tierra en cruz
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) put(i, y, j, B.STONE); mark(-3, 3, -3, 3);
    for (let t = 4; t <= HS; t++) for (let w = -1; w <= 1; w++) { put(t, y, w, B.DIRT); put(-t, y, w, B.DIRT); put(w, y, t, B.DIRT); put(w, y, -t, B.DIRT); }
    mark(-HS, HS, -1, 1); mark(-1, 1, -HS, HS);
    // pozo: borde de piedra, agua dentro, cuatro postes y tejadillo
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (i || j) put(i, y + 1, j, B.STONE); }
    put(0, y, 0, B.WATER);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(i, y + 2, j, B.LOG); put(i, y + 3, j, B.LOG); }
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(i, y + 4, j, B.TEJADO);
    // farolillos en la plaza
    for (const [i, j] of [[-4, -2], [4, 2], [-4, 2], [4, -2]]) { put(i, y + 1, j, B.LOG); put(i, y + 2, j, B.LOG); put(i, y + 3, j, B.FAROL); }
    // casas de 5x5: pared de 2 de alto con puerta de 2, ventanas de cristal, esquinas de tronco y tejado
    const house = (a, b, doorSide, wall, roof, ci) => { // a..b = esquina; doorSide: 's' (puerta al sur +z) o 'n'
      const x0 = a, x1 = a + 4, z0 = b, z1 = b + 4, dx = a + 2, dz = doorSide === 's' ? z1 : z0;
      for (let yy = 1; yy <= 2; yy++) for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        if (i > x0 && i < x1 && j > z0 && j < z1) continue;
        if (i === dx && j === dz) continue; // hueco de la puerta
        const corner = (i === x0 || i === x1) && (j === z0 || j === z1);
        const win = yy === 2 && !corner && ((i === x0 || i === x1) && j === b + 2 || j === (doorSide === 's' ? z0 : z1) && i === dx);
        put(i, y + yy, j, corner ? B.LOG : win ? B.GLASS : wall);
      }
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) put(i, y + 3, j, roof);
      put(dx, y + 3, b + 2, B.LIGHT);
      mark(x0 - 1, x1 + 1, z0 - 1, z1 + 1);
      const fz = doorSide === 's' ? z1 + 1 : z0 - 1; V.homes[ci] = [dx, fz];
      // caminito de la puerta a la plaza
      const zr = doorSide === 's' ? fz + 1 : fz - 1;
      put(dx, y, fz, B.DIRT); put(dx, y, zr, B.DIRT); mark(dx, dx, Math.min(fz, zr), Math.max(fz, zr));
      for (let i = dx; Math.abs(i) > 3; i += dx > 0 ? -1 : 1) { put(i, y, zr, B.DIRT); free[i + ',' + zr] = 1; }
    };
    house(5, -9, 's', B.BRICK, B.TEJADO, 0); house(-9, -9, 's', B.PLANK, B.TEJADO, 1); house(-9, 5, 'n', B.BRICK, B.PLANK, 2);
    // solar del constructor (SE): cuatro huecos de 3x3 con esquinas marcadas; un huequito libre en la columna 8
    mark(4, 11, 4, 11);
    for (const [i, j] of [[4, 4], [4, 11], [11, 4], [11, 11]]) put(i, y + 1, j, B.LOG);
    for (const oz of [5, 9]) for (const ox of [5, 9]) V.slots.push({ ox: V.vx + ox, oz: V.vz + oz, stand: [V.vx + 8 + .5, V.vz + oz + 1 + .5] });
    V.homes[3] = [6, 3];
    // flores en la hierba libre
    for (let j = -HS + 1; j <= HS - 1; j++) for (let i = -HS + 1; i <= HS - 1; i++) {
      if (free[i + ',' + j]) continue; const h = hash(V.vx + i, V.vz + j, s + 55);
      if (h < .09) put(i, y + 1, j, h < .045 ? B.FLOWER : B.FLOWER2);
    }
    // sitios por donde pasean (celdas relativas al centro)
    V.wp = [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, -3], [0, 3], [-3, 0], [3, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [9, 0], [-9, 0], [0, 9], [0, -9], [7, -3], [-7, -3], [-7, 3], [6, 3], [-5, -3], [5, 3]].map(([i, j]) => [V.vx + i + .5, V.vz + j + .5]);
    V.homes = V.homes.map(([i, j]) => [V.vx + i + .5, V.vz + j + .5]);
    vilBusy = false; VIL = V; return V;
  }
  const inVil = (V, x, z, m = 0) => Math.max(Math.abs(x + .5 - V.x), Math.abs(z + .5 - V.z)) <= V.hs + m;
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
  // Altura (bloque de arriba), superficie, subsuelo y clima de una columna fuera de la isla.
  function column(x, z) {
    const dx = Math.max(0, Math.abs(x + .5 - 24) - 24), dz = Math.max(0, Math.abs(z + .5 - 24) - 24), ds = Math.hypot(dx, dz);
    const L = land(x, z), bio = cT < .30 ? 'nieve' : cT > .60 && cM < .55 ? 'desierto' : cM > .68 && cT >= .30 && cT <= .60 ? 'setas' : cM > .53 ? 'bosque' : 'pradera';
    const t = cT, rf = cRf, mh = cMh;
    let h = ISLE_FLOOR + (L - ISLE_FLOOR) * sm(clamp((ds - 3) / 16, 0, 1)); // junto a la isla, mar poco hondo
    const r = Math.max(Math.abs(x + .5 - ISLAND.cx), Math.abs(z + .5 - ISLAND.cz));
    if (r > BORDER - 28) h += (SEA - 9 - h) * sm(clamp((r - BORDER + 28) / 28, 0, 1)); // borde suave: mar abierto
    let top = clamp(Math.round(h), 2, H - 4), bar = false;
    const d = Math.hypot(x + .5 - ISLAND.cx, z + .5 - ISLAND.cz);
    if (top < SEA - 1 && onBar(x, z, d)) { top = SEA - 1; bar = true; }
    const V = village(); let vk = 0;
    if (V) { const q = Math.max(Math.abs(x + .5 - V.x), Math.abs(z + .5 - V.z)); if (q < V.hs + V.bl) { vk = q <= V.hs ? 1 : 1 - (q - V.hs) / V.bl; top = Math.round(top + (V.y - top) * vk); if (vk > .5) bar = false; } }
    const n5 = noise(x * .2, z * .2, s + 5) * 4, rock = SEA + 13 + n5, snowline = SEA + 27 + n5, beach = t > .45 ? 2 : 1;
    let surf = B.GRASS, sub = B.DIRT;
    if (top <= SEA || bar) { surf = sub = B.SAND; }
    else if (top > snowline) { surf = B.NIEVE; sub = B.STONE; }
    else if (bio === 'nieve') { if (top > rock + 8) { surf = sub = B.STONE; } else surf = B.NIEVE; }
    else if (top > rock) { surf = sub = B.STONE; }
    else if (top <= SEA + beach) { surf = sub = B.SAND; if (bio === 'desierto') sub = B.ARENISCA; }
    else if (bio === 'desierto') { surf = noise(x * .03, z * .03, s + 83) > .62 ? B.ARENAROJA : B.SAND; sub = B.ARENISCA; }
    else if (bio === 'setas') surf = noise(x * .05, z * .05, s + 84) > .5 ? B.MUSGO : B.MUSGO2;
    if (vk >= 1) { surf = B.GRASS; sub = B.DIRT; } // el claro de la aldea: hierba
    return { top, surf, sub, bio, t, rf, mh, bar };
  }
  // Etiqueta del bioma en (x, z): pura. Montañas y ríos mandan sobre el clima; la playa es la orilla arenosa de climas no fríos ni secos.
  function biome(x, z) {
    if (x >= 0 && x < IW && z >= 0 && z < ID) return 'pradera'; // isla de casa
    const c = column(x, z);
    if (c.mh > .35 && c.top > SEA + 12) return 'montana';
    if (c.rf > .5 || (c.top < SEA && c.rf > .15)) return 'rio';
    if (c.bio !== 'nieve' && c.bio !== 'desierto' && c.surf === B.SAND && c.top >= SEA && c.top <= SEA + 2) return 'playa';
    return c.bio;
  }
  // Árbol (o cactus, seta gigante, palmera...) candidato en la celda (gx, gz) de una rejilla de 7x7:
  // { x, z, h, th, kind } o null. Alcance máximo 3 bloques de lado (el trozo mira las celdas vecinas).
  const TG = 7;
  function treeAt(gx, gz) {
    const x = gx * TG + Math.floor(hash(gx, gz, s + 10) * (TG - 2)) + 1, z = gz * TG + Math.floor(hash(gx, gz, s + 11) * (TG - 2)) + 1;
    if (x > -4 && x < IW + 4 && z > -4 && z < ID + 4) return null; // la isla ya tiene sus árboles
    { const V = village(); if (V && inVil(V, x, z, 5)) return null; } // la aldea está despejada
    const dens = noise(x * .018, z * .018, s + 12); // bosquecillos: más árboles donde el ruido es alto
    const u = hash(gx, gz, s + 13), c = column(x, z);
    if (c.top < SEA) return null;
    let kind = null, p = 0;
    if (c.surf === B.SAND && c.top <= SEA + 2 && c.t > .45 && c.bio !== 'desierto' && c.bio !== 'nieve') { kind = 'palma'; p = .3; }
    else if (c.top < SEA + 1) return null;
    else if (c.surf === B.GRASS) {
      if (c.bio === 'bosque') { p = clamp((dens - .15) * 1.6 + .25, .3, .9); kind = hash(gx, gz, s + 15) < .4 ? 'abedul' : 'roble'; }
      else { p = clamp((dens - .42) * 1.8, .04, .75); kind = 'roble'; }
    }
    else if (c.surf === B.NIEVE && c.bio === 'nieve') { p = clamp((dens - .3) * 1.5 + .1, .08, .5); kind = 'pino'; }
    else if ((c.surf === B.SAND || c.surf === B.ARENAROJA) && c.bio === 'desierto') { p = .09; kind = 'cactus'; }
    else if (c.surf === B.MUSGO || c.surf === B.MUSGO2) { p = clamp((dens - .2) * 1.2 + .22, .2, .65); kind = 'seta'; }
    if (!kind || u > p) return null;
    const v = hash(gx, gz, s + 14);
    const th = kind === 'roble' ? 4 + (v > .5 ? 1 : 0) : kind === 'abedul' ? 5 + (v > .5 ? 1 : 0) : kind === 'pino' ? 5 + Math.floor(v * 3)
      : kind === 'cactus' ? 2 + Math.floor(v * 3) : kind === 'seta' ? 3 + Math.floor(v * 4) : 5 + Math.floor(v * 3);
    return { x, z, h: c.top, th, kind, cap: hash(gx, gz, s + 16) < .5 ? B.SETA : B.TAPA };
  }

  // ---- Minerales (Noche 1.1-6): grumos pequeños (7 o 19 bloques) que sustituyen piedra. Cada celda de 4x4x4 (alineada con el trozo: el grumo
  // nunca sale de su celda ni de su trozo) tira un hash; el tipo depende de la profundidad bajo la superficie de la columna.
  // Más una pasada en superficie: grumos a la vista en la piedra de las montañas, cristal rosa en piedra y nieve, y vetas en el lecho de los ríos.
  function clump(data, x0, z0, lx, y, lz, id, big, allow) {
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (dx * dx + dy * dy + dz * dz > (big ? 2 : 1)) continue;
      const yy = y + dy; if (yy < 2 || yy >= H) continue;
      const i = (lx + dx) | ((lz + dz) << 4) | (yy << 8), b = data[i];
      if (b === B.STONE || (allow && allow.includes(b))) data[i] = id;
    }
  }
  const SNOWY = [B.NIEVE, B.DIRT], SANDY = [B.SAND];
  function ores(data, x0, z0) {
    const gx = x0 >> 2, gz = z0 >> 2;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const cgx = gx + i, cgz = gz + j;
      for (let gy = 0; gy < 16; gy++) {
        const key = cgz * 16 + gy, u = hash(cgx, key, s + 300);
        if (u > .2) continue;
        const k = (hash(cgx, key, s + 301) * 8) | 0, lx = i * 4 + 1 + (k & 1), lz = j * 4 + 1 + ((k >> 1) & 1), y = gy * 4 + 1 + (k >> 2);
        const c = cols[lx | (lz << 4)]; if (!c) continue;
        const d = c.top - y; if (d < 3) continue;
        const big = hash(cgx, key, s + 302) < .5;
        let id = 0, a = u;
        if (d <= 18) { if (a < .12) id = B.CARBON; a -= .12; }
        if (!id && d >= 7 && d <= 28) { if (a >= 0 && a < .08) id = B.HIERRO; a -= .08; }
        if (!id && d >= 14) { const po = .03 + Math.min(.04, (d - 14) * .002); if (a >= 0 && a < po) id = B.ORO; a -= po; }
        if (!id && d >= 18 && a >= 0 && a < .012) id = B.GEMA;
        if (id) clump(data, x0, z0, lx, y, lz, id, big, null);
      }
      // superficie
      const u2 = hash(cgx, cgz, s + 310); if (u2 > .3) continue;
      const k2 = (hash(cgx, cgz, s + 311) * 4) | 0, lx = i * 4 + 1 + (k2 & 1), lz = j * 4 + 1 + (k2 >> 1), c = cols[lx | (lz << 4)];
      if (!c) continue;
      const V = village(); if (V && inVil(V, x0 + lx, z0 + lz, 6)) continue;
      const top = c.top;
      if (c.surf === B.STONE && top >= SEA) {
        if (u2 < .08) clump(data, x0, z0, lx, top - 1, lz, B.CARBON, true, null);
        else if (u2 < .14) clump(data, x0, z0, lx, top - 1, lz, B.HIERRO, true, null);
        else if (u2 < .17) clump(data, x0, z0, lx, top - 1, lz, B.ORO, false, null);
        else if (u2 < .24) clump(data, x0, z0, lx, top, lz, B.ROSA, false, SNOWY);
      } else if (c.surf === B.NIEVE && top > SEA + 4) { if (u2 < .08) clump(data, x0, z0, lx, top, lz, B.ROSA, false, SNOWY); }
      else if (c.rf > .3 && top < SEA && c.surf === B.SAND) {
        if (u2 < .12) clump(data, x0, z0, lx, top, lz, B.CARBON, false, SANDY);
        else if (u2 < .2) clump(data, x0, z0, lx, top, lz, B.HIERRO, false, SANDY);
        else if (u2 < .22) clump(data, x0, z0, lx, top, lz, B.ORO, false, SANDY);
      }
    }
  }

  const cols = new Array(CS * CS);
  // Rellena un trozo (data: Uint8Array de CH, índice lx + 16*lz + 256*y). Solo escribe lo que no es aire.
  function fill(data, cx, cz) {
    const x0 = cx * CS, z0 = cz * CS;
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, z = z0 + lz, col = lx | (lz << 4);
      cols[col] = null;
      if (x >= 0 && x < IW && z >= 0 && z < ID) { // isla de la V1, copiada tal cual (16 bloques más arriba) con piedra debajo
        for (let y = 0; y < DY; y++) data[col | (y << 8)] = B.STONE;
        for (let y = 0; y < IH; y++) { const id = isl.data[x + IW * (z + ID * y)]; if (id) data[col | ((y + DY) << 8)] = id; }
        const t = isl.top[x + IW * z]; // barras de arena: solo en el agua de fuera de la isla (no en el estanque)
        if (t < ISEA - 1 && onBar(x, z, Math.hypot(x + .5 - ISLAND.cx, z + .5 - ISLAND.cz)))
          for (let y = t + 1; y <= ISEA - 1; y++) data[col | ((y + DY) << 8)] = B.SAND;
        continue;
      }
      const c = column(x, z), { top, surf, sub } = c; cols[col] = c;
      for (let y = 0; y <= top; y++) data[col | (y << 8)] = y === top ? surf : y >= top - 3 ? sub : B.STONE;
      for (let y = top + 1; y < SEA; y++) data[col | (y << 8)] = B.WATER;
      if (c.bio === 'nieve' && top < SEA - 1) data[col | ((SEA - 1) << 8)] = B.HIELO; // los lagos de la nieve están helados
      // Arcilla: manchas en los fondos de ríos y bajíos de lagos y mar (lejos de la isla), en vez de arena.
      if (surf === B.SAND && top < SEA && top >= SEA - 5 && !c.bar && (Math.abs(x + .5 - ISLAND.cx) > 70 || Math.abs(z + .5 - ISLAND.cz) > 70) && noise(x * .11, z * .11, s + 320) > .6) {
        data[col | (top << 8)] = B.ARCILLA; data[col | ((top - 1) << 8)] = B.ARCILLA;
      }
    }
    ores(data, x0, z0);
    // Árboles cuyo tronco u hojas caen en este trozo (hojas solo donde hay aire).
    const gx0 = Math.floor((x0 - 3) / TG), gx1 = Math.floor((x0 + CS + 2) / TG), gz0 = Math.floor((z0 - 3) / TG), gz1 = Math.floor((z0 + CS + 2) / TG);
    const put = (x, y, z, id, onlyAir) => {
      const lx = x - x0, lz = z - z0; if (lx < 0 || lx >= CS || lz < 0 || lz >= CS || y < 0 || y >= H) return;
      const i = lx | (lz << 4) | (y << 8); if (!onlyAir || !data[i]) data[i] = id;
    };
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const t = treeAt(gx, gz); if (!t) continue;
      const { x, z, h, th } = t;
      if (t.kind === 'roble' || t.kind === 'abedul') {
        const trunk = t.kind === 'roble' ? B.LOG : B.ABEDUL;
        for (let k = 1; k <= th; k++) put(x, h + k, z, trunk, false);
        for (let dy = th - 1; dy <= th + 1; dy++) {
          const r = dy === th + 1 ? 1 : 2;
          for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
            if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
            if (!dx && !dz && dy <= th) continue;
            put(x + dx, h + dy, z + dz, B.LEAVES, true);
          }
        }
      } else if (t.kind === 'pino') { // tronco y capas de agujas que se ensanchan hacia abajo
        for (let k = 1; k <= th; k++) put(x, h + k, z, B.LOG, false);
        for (let dy = th + 1, i = 0; dy >= 2; dy--, i++) {
          const r = Math.min(2, (i + 1) >> 1);
          for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
            if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
            if (!dx && !dz && dy <= th) continue;
            put(x + dx, h + dy, z + dz, B.AGUJAS, true);
          }
        }
      } else if (t.kind === 'cactus') {
        for (let k = 1; k <= th; k++) put(x, h + k, z, B.CACTUS, false);
        if (th >= 3) { put(x + 1, h + 2, z, B.CACTUS, true); put(x + 1, h + 3, z, B.CACTUS, true); } // un brazo
      } else if (t.kind === 'seta') { // seta gigante: tallo claro y sombrero redondo de dos o tres capas
        for (let k = 1; k < th; k++) put(x, h + k, z, B.TALLO, false);
        for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
          const q = dx * dx + dz * dz;
          if (q <= 10) put(x + dx, h + th, z + dz, t.cap, true);
          if (q <= 5) put(x + dx, h + th + 1, z + dz, t.cap, true);
          if (q <= 1) put(x + dx, h + th + 2, z + dz, t.cap, true);
        }
      } else if (t.kind === 'palma') { // tronco fino y cuatro hojas largas que caen
        for (let k = 1; k <= th; k++) put(x, h + k, z, B.PALMA, false);
        put(x, h + th + 1, z, B.PALMAS, true);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { put(x + dx, h + th + 1, z + dz, B.PALMAS, true); put(x + 2 * dx, h + th, z + 2 * dz, B.PALMAS, true); }
      }
    }
    const VV = village();
    // Plantas sueltas (fuera de la isla): flores en la hierba (como siempre), arbustos, matorrales secos, conchas y setitas brillantes.
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, z = z0 + lz, c = cols[lx | (lz << 4)]; if (!c || c.top < SEA) continue;
      if (VV && inVil(VV, x, z, 1)) continue;
      const r = hash(x, z, s + 20), r2 = hash(x, z, s + 22);
      let id = 0;
      if (c.surf === B.GRASS) {
        if (r <= .03) id = r < .015 ? B.FLOWER : B.FLOWER2;
        else if (r2 < (c.bio === 'bosque' ? .035 : .004)) id = B.LEAVES; // arbustos
      } else if (c.surf === B.SAND || c.surf === B.ARENAROJA) {
        if (c.bio === 'desierto') { if (r2 < .012) id = B.MATORRAL; }
        else if (c.bio !== 'nieve' && c.top <= SEA + 2 && r2 < .008) id = B.CONCHA;
      } else if ((c.surf === B.MUSGO || c.surf === B.MUSGO2) && r2 < .05) id = B.SETITA;
      if (!id) continue;
      for (let y = Math.min(H - 2, c.top + 12); y > 0; y--) { const b = data[lx | (lz << 4) | (y << 8)]; if (!b) continue; if (y === c.top && b === c.surf) data[lx | (lz << 4) | ((y + 1) << 8)] = id; break; }
    }
    // Aldea: casas, caminos, pozo y flores (encima de lo demás; los cambios del jugador se ponen después, en world.ensure)
    if (VV && x0 + CS > VV.vx - 14 && x0 < VV.vx + 14 && z0 + CS > VV.vz - 14 && z0 < VV.vz + 14) for (const c of VV.cells) put(c[0], c[1], c[2], c[3], false);
  }
  return { sea: SEA, spawn: { x: isl.spawn.x, y: isl.spawn.y + DY, z: isl.spawn.z }, biome, fill, column, village, island: ISLAND };
}
