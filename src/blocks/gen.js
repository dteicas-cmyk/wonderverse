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
    const n5 = noise(x * .2, z * .2, s + 5) * 4, rock = SEA + 13 + n5, snowline = SEA + 27 + n5, beach = t > .45 ? 2 : 1;
    let surf = B.GRASS, sub = B.DIRT;
    if (top <= SEA || bar) { surf = sub = B.SAND; }
    else if (top > snowline) { surf = B.NIEVE; sub = B.STONE; }
    else if (bio === 'nieve') { if (top > rock + 8) { surf = sub = B.STONE; } else surf = B.NIEVE; }
    else if (top > rock) { surf = sub = B.STONE; }
    else if (top <= SEA + beach) { surf = sub = B.SAND; if (bio === 'desierto') sub = B.ARENISCA; }
    else if (bio === 'desierto') { surf = noise(x * .03, z * .03, s + 83) > .62 ? B.ARENAROJA : B.SAND; sub = B.ARENISCA; }
    else if (bio === 'setas') surf = noise(x * .05, z * .05, s + 84) > .5 ? B.MUSGO : B.MUSGO2;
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
    }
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
    // Plantas sueltas (fuera de la isla): flores en la hierba (como siempre), arbustos, matorrales secos, conchas y setitas brillantes.
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, z = z0 + lz, c = cols[lx | (lz << 4)]; if (!c || c.top < SEA) continue;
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
  }
  return { sea: SEA, spawn: { x: isl.spawn.x, y: isl.spawn.y + DY, z: isl.spawn.z }, biome, fill, column, island: ISLAND };
}
