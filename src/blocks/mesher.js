// Mallado por trozos de 16x16 columnas: solo caras visibles, una geometría por trozo y material,
// luz horneada en los colores de vértice (arriba 1.0, lados .8/.7, abajo .5) + oclusión ambiental sencilla.
// ChunkView carga, malla y descarga trozos alrededor del jugador poco a poco (presupuesto de tiempo por fotograma).
import * as THREE from '../vendor/three/three.module.js';
import { BLOCKS, OPAQUE, IS_RAIL, B, H, CS, ckey, kcx, kcz } from './world.js';
import { isHueco } from './hogar.js';
import { tileUV } from './textures.js';

const AXL = [.8, 1, .7]; // brillo por eje de la cara (x, y, z); abajo se sustituye por .5
const FACES = [];
for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
  const u = (a + 1) % 3, v = (a + 2) % 3;
  const c = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]; // antihorario visto desde fuera
  FACES.push({ a, s, u, v, c, light: a === 1 && s < 0 ? .5 : AXL[a], slot: a === 1 ? (s > 0 ? 0 : 2) : 1 });
}

// Copia del trozo con un borde de 1 celda de sus vecinos (18x18 columnas, y de -1 a 64): así no hay que buscar trozos al mallar.
const PW = CS + 2, PL = PW * PW, PH = H + 2, pad = new Uint8Array(PL * PH);
const P = (x, y, z) => (x + 1) + PW * (z + 1) + PL * (y + 1); // x,z de -1 a 16; y de -1 a 64
const STEP = [1, PL, PW]; // paso del índice por eje (x, y, z)
function fillPad(world, cx, cz) {
  pad.fill(0); pad.fill(B.STONE, 0, PL); // debajo de y=0, roca: la cara de abajo del mundo nunca se ve y no se dibuja
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = world.chunks.get(ckey(cx + dx, cz + dz)); if (!c) continue;
    const d = c.data;
    const xa = dx < 0 ? 15 : 0, xb = dx > 0 ? 0 : 15, za = dz < 0 ? 15 : 0, zb = dz > 0 ? 0 : 15, ox = dx * CS, oz = dz * CS;
    for (let y = 0; y < H; y++) for (let z = za; z <= zb; z++) {
      const src = (z << 4) | (y << 8), dst = P(ox, y, oz + z);
      for (let x = xa; x <= xb; x++) pad[dst + x] = d[src | x];
    }
  }
}

// Búfer que crece sin crear arrays por cara.
class Buf {
  constructor() { this.pos = new Float32Array(4096 * 3); this.col = new Uint8Array(4096 * 3); this.uv = new Float32Array(4096 * 2); this.idx = new Uint32Array(4096 * 1.5); this.n = 0; this.ni = 0; }
  reset() { this.n = 0; this.ni = 0; }
  grow() {
    const g = a => { const b = new a.constructor(a.length * 2); b.set(a); return b; };
    this.pos = g(this.pos); this.col = g(this.col); this.uv = g(this.uv); this.idx = g(this.idx);
  }
  quad(p, c, uv, ao) { // p: 4 posiciones, c: brillo ×4 (ya con AO), uv: 4 pares
    if ((this.n + 4) * 3 > this.pos.length) this.grow();
    const n = this.n;
    for (let i = 0; i < 4; i++) {
      const v = n + i, q = p[i], k = Math.round(c[i] * 255);
      this.pos[v * 3] = q[0]; this.pos[v * 3 + 1] = q[1]; this.pos[v * 3 + 2] = q[2];
      this.col[v * 3] = this.col[v * 3 + 1] = this.col[v * 3 + 2] = k;
      this.uv[v * 2] = uv[i][0]; this.uv[v * 2 + 1] = uv[i][1];
    }
    const I = this.idx, j = this.ni;
    if (ao[0] + ao[2] > ao[1] + ao[3]) { I[j] = n; I[j + 1] = n + 1; I[j + 2] = n + 2; I[j + 3] = n; I[j + 4] = n + 2; I[j + 5] = n + 3; }
    else { I[j] = n + 1; I[j + 1] = n + 2; I[j + 2] = n + 3; I[j + 3] = n + 1; I[j + 4] = n + 3; I[j + 5] = n; }
    this.n += 4; this.ni += 6;
  }
  geometry() {
    if (!this.ni) return null;
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 3), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    const ix = n < 65536 ? new Uint16Array(this.ni) : new Uint32Array(this.ni);
    for (let i = 0; i < this.ni; i++) ix[i] = this.idx[i];
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.computeBoundingSphere();
    return g;
  }
}
const BO = new Buf(), BT = new Buf();
const QP = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], UV = [0, 0, 0, 0], AO = [0, 0, 0, 0], C = [0, 0, 0, 0];
const CROSS_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];

// Bloques con forma (V-12, puertas, cristales y muebles de hogar.js): cada caja saca sus 6 caras (+x,-x,+y,-y,+z,-z) con la baldosa recortada
// según la posición dentro de la celda (como un trozo de bloque). Se giran 0..3 cuartos de vuelta alrededor del centro de la celda; el frente local es +z.
const ROT = [(x, z) => [x, z], (x, z) => [z, -x], (x, z) => [-x, -z], (x, z) => [-z, x]];
const FUV = [(x, y, z) => [1 - z, y], (x, y, z) => [z, y], (x, y, z) => [x, 1 - z], (x, y, z) => [x, z], (x, y, z) => [x, y], (x, y, z) => [1 - x, y]]; // u,v de baldosa por cara, sin espejos vistas desde fuera
const LQ = [0, 0, 0], NB = [0, 0, 0];
function emitModel(def, buf, pad, pi, wx, y, wz) {
  const rot = def.rot, R = ROT[rot];
  for (const bx of def.boxes) {
    if (bx.e) { // marco del hueco: sin barra hacia otro hueco con la misma orientación (se unen en una abertura grande)
      const [ex, ez] = R(bx.e[0], 0), nid = pad[pi + ex + bx.e[1] * PL + ez * PW];
      if (isHueco(nid) && !((BLOCKS[nid].rot ^ rot) & 1)) continue;
    }
    const b = bx.b, t = bx.t, one = typeof t === 'number';
    for (let i = 0; i < 6; i++) {
      if (bx.skip && i < 2) continue;
      const f = FACES[i], a = f.a, lim = f.s > 0 ? b[a + 3] : b[a];
      if (f.s > 0 ? lim >= 1 : lim <= 0) { // cara pegada al borde de la celda: si el vecino (ya girado) es opaco, no se ve
        NB[0] = NB[1] = NB[2] = 0; NB[a] = f.s;
        const [rx, rz] = R(NB[0], NB[2]);
        if (OPAQUE[pad[pi + rx + NB[1] * PL + rz * PW]]) continue;
      }
      const tile = one ? t : t[i];
      for (let k = 0; k < 4; k++) {
        const [pu, pv] = f.c[k];
        LQ[a] = lim; LQ[f.u] = pu ? b[f.u + 3] : b[f.u]; LQ[f.v] = pv ? b[f.v + 3] : b[f.v];
        const [rx, rz] = R(LQ[0] - .5, LQ[2] - .5), [tu, tv] = FUV[i](LQ[0], LQ[1], LQ[2]);
        QP[k][0] = wx + .5 + rx; QP[k][1] = y + LQ[1]; QP[k][2] = wz + .5 + rz;
        UV[k] = tileUV(tile, tu, tv);
        C[k] = bx.g ? 1 : (a === 1 ? (f.s < 0 ? .5 : 1) : AXL[(rot & 1) ? 2 - a : a]) * .96 * DIM;
      }
      buf.quad(QP, C, UV, AO0);
    }
  }
}
const AO0 = [0, 0, 0, 0];
const DARK_DIM = .72; let DIM = 1;

// Devuelve { o, t }: geometrías opaca (incluye plantas) y transparente del trozo (cx, cz). Necesita los vecinos cargados (para el borde).
export function buildChunk(world, cx, cz) {
  fillPad(world, cx, cz);
  DIM = world.def?.dark ? DARK_DIM : 1; // mundos oscuros (la mina): las caras normales se oscurecen; lo que brilla (farolillos, esmeralda) sigue al máximo
  BO.reset(); BT.reset();
  const x0 = cx * CS, z0 = cz * CS;
  let ymax = 0; // la capa más alta con algo: no hace falta recorrer el cielo vacío
  for (let y = H - 1; y >= 0 && !ymax; y--) for (let i = 0; i < CS * CS; i++) if (pad[P(i & 15, y, i >> 4)]) { ymax = y; break; }
  for (let y = 0; y <= ymax; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const pi = P(x, y, z), id = pad[pi];
    if (!id) continue;
    if (IS_RAIL[id] || id === B.CART_ITEM) continue; // las vías no son cubos: las dibuja railnet.js
    const def = BLOCKS[id], bright = def.emit ? 1 : 0, wx = x0 + x, wz = z0 + z;
    if (def.kind === 'model') { emitModel(def, def.trans ? BT : BO, pad, pi, wx, y, wz); continue; }
    if (def.kind === 'cross') { // dos planos cruzados, visibles por los dos lados
      const h = .85, uvs = CROSS_UV.map(([tx, ty]) => tileUV(def.tiles[1], tx, ty * h));
      for (const [ax, az, bx, bz] of [[.12, .12, .88, .88], [.88, .12, .12, .88]]) for (const flip of [0, 1]) {
        const q = [[ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az]];
        if (flip) q.reverse();
        const u = flip ? [...uvs].reverse() : uvs;
        BO.quad(q.map(v => [wx + v[0], y + v[1], wz + v[2]]), [.95 * DIM, .95 * DIM, .95 * DIM, .95 * DIM], u, [0, 0, 0, 0]);
      }
      continue;
    }
    const m = def.kind === 'trans' ? BT : BO, opaque = def.kind === 'opaque';
    if (opaque && OPAQUE[pad[pi + 1]] && OPAQUE[pad[pi - 1]] && OPAQUE[pad[pi + PL]] && OPAQUE[pad[pi - PL]] && OPAQUE[pad[pi + PW]] && OPAQUE[pad[pi - PW]]) continue; // enterrado
    const top = (id === B.WATER || id === B.LAVA) && pad[pi + PL] !== id ? .88 : 1;
    const wp = [wx, y, wz];
    for (const f of FACES) {
      const ni = pi + f.s * STEP[f.a], nid = pad[ni];
      if (opaque ? OPAQUE[nid] : (nid === id || OPAQUE[nid])) continue; // oculta: pegada a un opaco (o igual si es transparente)
      const su = STEP[f.u], sv = STEP[f.v];
      for (let k = 0; k < 4; k++) {
        const [pu, pv] = f.c[k], q = QP[k];
        q[f.a] = wp[f.a] + (f.s > 0 ? 1 : 0); q[f.u] = wp[f.u] + pu; q[f.v] = wp[f.v] + pv;
        if (q[1] - y === 1 && top !== 1) q[1] = y + top;
        // AO: vecinos de lado y de esquina en el plano de la cara
        let ao = 3;
        if (!bright) {
          const du = (pu * 2 - 1) * su, dv = (pv * 2 - 1) * sv;
          const s1 = OPAQUE[pad[ni + du]], c = OPAQUE[pad[ni + du + dv]], s2 = OPAQUE[pad[ni + dv]];
          ao = s1 && s2 ? 0 : 3 - (s1 + s2 + c);
        }
        AO[k] = ao;
        C[k] = bright ? 1 : f.light * (.62 + .38 * ao / 3) * DIM;
        UV[k] = f.a === 0 ? tileUV(def.tiles[f.slot], pv, pu) : tileUV(def.tiles[f.slot], pu, pv);
      }
      m.quad(QP, C, UV, AO);
    }
  }
  return { o: BO.geometry(), t: BT.geometry() };
}

// Distancias de trozos alrededor del jugador, de cerca a lejos.
function ring(r) {
  const out = [];
  for (let dz = -r - 1; dz <= r + 1; dz++) for (let dx = -r - 1; dx <= r + 1; dx++) { const d2 = dx * dx + dz * dz; if (d2 <= (r + .5) * (r + .5)) out.push([dx, dz, d2]); }
  return out.sort((a, b) => a[2] - b[2]);
}

// Gestiona las mallas del mundo alrededor del jugador: genera y malla los trozos que faltan (primero los cercanos),
// rehace enseguida los trozos cambiados y libera los lejanos (geometría y datos).
export class ChunkView {
  constructor(world, scene, matO, matT, radius = 5) {
    this.world = world; this.scene = scene; this.matO = matO; this.matT = matT;
    this.meshes = new Map(); // clave -> { o, t } (Mesh o null)
    this.setRadius(radius);
    this.pcx = 1e9; this.pcz = 1e9; this.settled = false;
    this.stats = { meshed: 0, unloaded: 0, lastMs: 0, maxMs: 0 };
  }
  setRadius(r) { this.r = r; this.offs = ring(r); this.settled = false; this.pcx = this.pcz = 1e9; } // al cambiar, se revisa qué sobra
  _put(entry, slot, geo, mat) {
    let m = entry[slot];
    if (!geo) { if (m) { this.scene.remove(m); m.geometry.dispose(); entry[slot] = null; } return; }
    if (!m) { m = entry[slot] = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; if (slot === 't') m.renderOrder = 1; this.scene.add(m); }
    else { m.geometry.dispose(); m.geometry = geo; }
  }
  _mesh(cx, cz) {
    const w = this.world;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.ensure(cx + dx, cz + dz);
    const k = ckey(cx, cz), { o, t } = buildChunk(w, cx, cz);
    const e = this.meshes.get(k) || { o: null, t: null };
    this.meshes.set(k, e);
    this._put(e, 'o', o, this.matO); this._put(e, 't', t, this.matT);
    this.stats.meshed++;
  }
  _drop(k) {
    const e = this.meshes.get(k); if (!e) return;
    for (const m of [e.o, e.t]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    this.meshes.delete(k); this.stats.unloaded++;
  }
  // Trozos cercanos ya mallados (para saber si se puede quitar la cortina del principio).
  readyNear(r = 1) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (!this.meshes.has(ckey(this.pcx + dx, this.pcz + dz))) return false;
    return true;
  }
  // Llamar cada fotograma con la posición del jugador. budget = milisegundos para generar/mallar trozos nuevos.
  update(px, pz, budget = 4) {
    const t0 = performance.now(), w = this.world, R = this.r;
    const pcx = Math.floor(px) >> 4, pcz = Math.floor(pz) >> 4;
    if (pcx !== this.pcx || pcz !== this.pcz) { // al cambiar de trozo: libera lo lejano (con margen para no cargar y descargar en el borde)
      this.pcx = pcx; this.pcz = pcz; this.settled = false;
      const far = (k, lim) => { const dx = kcx(k) - pcx, dz = kcz(k) - pcz; return dx * dx + dz * dz > lim * lim; };
      for (const k of [...this.meshes.keys()]) if (far(k, R + 1.5)) this._drop(k);
      for (const k of [...w.chunks.keys()]) if (far(k, R + 2.5) && !w.dirty.has(k)) w.unload(k);
    }
    // 1) Cambios del jugador: enseguida (son pocos trozos).
    if (w.dirty.size) {
      for (const k of w.dirty) if (this.meshes.has(k)) this._mesh(kcx(k), kcz(k));
      w.dirty.clear();
    }
    // 2) Trozos nuevos, de cerca a lejos, hasta gastar el presupuesto.
    if (!this.settled) {
      let left = false;
      for (const [dx, dz] of this.offs) {
        const k = ckey(pcx + dx, pcz + dz);
        if (this.meshes.has(k)) continue;
        if (performance.now() - t0 > budget) { left = true; break; }
        this._mesh(pcx + dx, pcz + dz);
      }
      if (!left) this.settled = true;
    }
    const ms = performance.now() - t0; this.stats.lastMs = ms; if (ms > this.stats.maxMs) this.stats.maxMs = ms;
  }
  dispose() { for (const k of [...this.meshes.keys()]) this._drop(k); }
}
