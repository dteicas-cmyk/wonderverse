// Mallado por trozos de 16x16 columnas: solo caras visibles, una geometría por trozo y material,
// luz horneada en los colores de vértice (arriba 1.0, lados .8/.7, abajo .5) + oclusión ambiental sencilla.
import * as THREE from '../vendor/three/three.module.js';
import { BLOCKS, OPAQUE, B, W, D, H, CS, CX, CZ } from './world.js';
import { tileUV } from './textures.js';

const AXL = [.8, 1, .7]; // brillo por eje de la cara (x, y, z); abajo se sustituye por .5
const FACES = [];
for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
  const u = (a + 1) % 3, v = (a + 2) % 3;
  const c = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]; // antihorario visto desde fuera
  FACES.push({ a, s, u, v, c, light: a === 1 && s < 0 ? .5 : AXL[a], slot: a === 1 ? (s > 0 ? 0 : 2) : 1 });
}
const cell = [0, 0, 0], A = [0, 0, 0];
const mk = () => ({ pos: [], col: [], uv: [], idx: [] });

function toGeometry(m) {
  if (!m.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
  g.setIndex(new THREE.Uint32BufferAttribute(m.idx, 1));
  g.computeBoundingSphere();
  return g;
}

function quad(m, p, c, uv, ao) { // p: 4 posiciones, c: brillo base ×4 (ya con AO), uv: 4 pares
  const n = m.pos.length / 3;
  for (let i = 0; i < 4; i++) { m.pos.push(p[i][0], p[i][1], p[i][2]); const k = c[i]; m.col.push(k, k, k); m.uv.push(uv[i][0], uv[i][1]); }
  if (ao[0] + ao[2] > ao[1] + ao[3]) m.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); else m.idx.push(n + 1, n + 2, n + 3, n + 1, n + 3, n);
}

// Devuelve { o, t }: geometrías opaca (incluye plantas) y transparente del trozo (cx, cz).
export function buildChunk(world, cx, cz) {
  const O = mk(), T = mk(), x0 = cx * CS, z0 = cz * CS;
  const gt = (x, y, z) => world.get(x, y, z);
  const P = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], UV = [0, 0, 0, 0], AO = [0, 0, 0, 0], C = [0, 0, 0, 0];
  for (let y = 0; y < H; y++) for (let z = z0; z < z0 + CS; z++) for (let x = x0; x < x0 + CS; x++) {
    const id = world.data[x + W * (z + D * y)];
    if (!id) continue;
    const def = BLOCKS[id], bright = def.emit ? 1 : 0;
    if (def.kind === 'cross') { // dos planos cruzados, visibles por los dos lados
      const h = .85, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([tx, ty]) => tileUV(def.tiles[1], tx, ty * h));
      for (const [ax, az, bx, bz] of [[.12, .12, .88, .88], [.88, .12, .12, .88]]) for (const flip of [0, 1]) {
        const q = [[ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az]];
        if (flip) q.reverse();
        const u = flip ? [...uvs].reverse() : uvs;
        quad(O, q.map(v => [x + v[0], y + v[1], z + v[2]]), [.95, .95, .95, .95], u, [0, 0, 0, 0]);
      }
      continue;
    }
    const m = def.kind === 'trans' ? T : O;
    const top = id === B.WATER && gt(x, y + 1, z) !== B.WATER ? .88 : 1;
    const bp = [x, y, z];
    for (const f of FACES) {
      cell[0] = x; cell[1] = y; cell[2] = z; cell[f.a] += f.s;
      const nid = gt(cell[0], cell[1], cell[2]);
      if (def.kind === 'opaque' ? OPAQUE[nid] : (nid === id || OPAQUE[nid])) continue; // oculta: pegada a un opaco (o igual si es transparente)
      const nx = cell[0], ny = cell[1], nz = cell[2];
      for (let k = 0; k < 4; k++) {
        const [pu, pv] = f.c[k], q = P[k];
        q[f.a] = bp[f.a] + (f.s > 0 ? 1 : 0); q[f.u] = bp[f.u] + pu; q[f.v] = bp[f.v] + pv;
        if (q[1] - y === 1 && top !== 1) q[1] = y + top;
        // AO: vecinos de lado y de esquina en el plano de la cara
        let ao = 3;
        if (!bright) {
          const du = pu * 2 - 1, dv = pv * 2 - 1; // sin crear arrays: más rápido al volver a mallar en el iPad
          A[0] = nx; A[1] = ny; A[2] = nz; A[f.u] += du; const s1 = OPAQUE[gt(A[0], A[1], A[2])];
          A[f.v] += dv; const c = OPAQUE[gt(A[0], A[1], A[2])];
          A[f.u] -= du; const s2 = OPAQUE[gt(A[0], A[1], A[2])];
          ao = s1 && s2 ? 0 : 3 - (s1 + s2 + c);
        }
        AO[k] = ao;
        C[k] = bright ? 1 : f.light * (.62 + .38 * ao / 3);
        const [tx, ty] = f.a === 0 ? [pv, pu] : [pu, pv];
        UV[k] = tileUV(def.tiles[f.slot], tx, ty);
      }
      quad(m, P, C, UV, AO);
    }
  }
  return { o: toGeometry(O), t: toGeometry(T) };
}

// Gestiona las mallas del mundo: crea/actualiza solo los trozos sucios.
export class WorldMesh {
  constructor(world, scene, matO, matT) {
    this.world = world; this.scene = scene; this.matO = matO; this.matT = matT;
    this.chunks = new Map(); // clave -> { o, t } (Mesh o null)
    world.markAllDirty();
  }
  _put(entry, slot, geo, mat) {
    let m = entry[slot];
    if (!geo) { if (m) { this.scene.remove(m); m.geometry.dispose(); entry[slot] = null; } return; }
    if (!m) { m = entry[slot] = new THREE.Mesh(geo, mat); if (slot === 't') m.renderOrder = 1; this.scene.add(m); }
    else { m.geometry.dispose(); m.geometry = geo; }
  }
  update(maxPerFrame = 99) {
    let n = 0;
    for (const key of this.world.dirty) {
      if (n++ >= maxPerFrame) break;
      this.world.dirty.delete(key);
      const { o, t } = buildChunk(this.world, key % CX, (key / CX) | 0);
      const e = this.chunks.get(key) || { o: null, t: null };
      this.chunks.set(key, e);
      this._put(e, 'o', o, this.matO); this._put(e, 't', t, this.matT);
    }
  }
  dispose() {
    for (const e of this.chunks.values()) for (const m of [e.o, e.t]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    this.chunks.clear();
  }
}
