// Rutas (Noche A-10): el niño elige un sitio en el mapa y en la calle ve flechas amarillas en el suelo que lo llevan hasta allí,
// más una flecha en el borde de la pantalla con el icono del destino cuando queda fuera de la vista. Sin texto.
// findRoute() busca el camino con A* sobre la rejilla que pinta el mapa (id del bloque de arriba + altura de cada celda).
import * as THREE from '../vendor/three/three.module.js';
import { B, H, BLOCKS } from './world.js';
import { edgeArrow } from '../core/ui.js';

// Coste de pisar cada tipo de suelo (0 = no se puede pisar). Calles 1, caminos de tierra 1.3, hierba/arena/flores/nieve 4, árboles muy caros.
const COST = new Float32Array(256).fill(5);
for (const id of [B.ASFALTO, B.LINEA, B.ACERA]) COST[id] = 1;
COST[B.DIRT] = 1.3; COST[B.PLANK] = 1.5;
for (const id of [B.GRASS, B.SAND, B.FLOWER, B.FLOWER2, B.NIEVE]) COST[id] = 4;
COST[B.LEAVES] = 15; COST[B.LOG] = 60; COST[B.WATER] = 0; COST[0] = 5;
const TREE = id => id === B.LEAVES || id === B.LOG; // la copa no es altura de suelo: no se mira la diferencia de altura

class Heap { // montón binario mínimo (prioridad, índice)
  constructor() { this.f = []; this.i = []; }
  get size() { return this.f.length; }
  push(f, i) { const F = this.f, I = this.i; let k = F.length; F.push(f); I.push(i); while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= f) break; F[k] = F[p]; I[k] = I[p]; k = p; } F[k] = f; I[k] = i; }
  pop() {
    const F = this.f, I = this.i, top = I[0], lf = F.pop(), li = I.pop(), n = F.length;
    if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= lf) break; F[k] = F[c]; I[k] = I[c]; k = c; } F[k] = lf; I[k] = li; }
    return top;
  }
}

function simplify(pts, eps) { // Ramer-Douglas-Peucker
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let dm = 0, im = -1; const [ax, az] = pts[a], dx = pts[b][0] - ax, dz = pts[b][1] - az, L = Math.hypot(dx, dz) || 1e-6;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L; if (d > dm) { dm = d; im = i; } }
    if (dm > eps && im > 0) { keep[im] = 1; st.push([a, im], [im, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// A* de (sx,sz) a (gx,gz) en coordenadas de mundo. grid = { x0, z0, w, h, step, id, ht }. Devuelve [[x,z],...] o null si no hay camino.
export function findRoute(grid, sx, sz, gx, gz, { maxNodes = 700000, weight = 1.25 } = {}) {
  const { x0, z0, w, h, step, id, ht } = grid, N = w * h;
  const cl = (v, m) => Math.max(0, Math.min(m - 1, v));
  const s = cl(Math.floor((sz - z0) / step), h) * w + cl(Math.floor((sx - x0) / step), w), g = cl(Math.floor((gz - z0) / step), h) * w + cl(Math.floor((gx - x0) / step), w);
  const gW = g % w, gH = (g / w) | 0;
  const dist = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const heap = new Heap(), hf = (i) => { const dx = Math.abs((i % w) - gW), dz = Math.abs(((i / w) | 0) - gH); return weight * (dx + dz - .586 * Math.min(dx, dz)); };
  dist[s] = 0; heap.push(hf(s), s); let nodes = 0, found = false, best = s, bh = hf(s);
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
  const ok = (a, b) => { // se puede pasar de la celda a a la vecina b (b es el destino: siempre)
    if (b === g) return true; const c = COST[id[b]]; if (c === 0) return false;
    return TREE(id[b]) || TREE(id[a]) || Math.abs(ht[b] - ht[a]) <= 1;
  };
  while (heap.size) {
    const c = heap.pop(); if (done[c]) continue; done[c] = 1;
    if (c === g) { found = true; break; } if (++nodes > maxNodes) break;
    const cx = c % w, cz = (c / w) | 0; { const q = hf(c); if (q < bh) { bh = q; best = c; } }
    for (let d = 0; d < 8; d++) {
      const nx = cx + DX[d], nz = cz + DZ[d]; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const n = nz * w + nx; if (done[n] || !ok(c, n)) continue;
      if (d >= 4 && (!ok(c, cz * w + nx) || !ok(c, nz * w + cx))) continue; // sin cortar esquinas
      const nd = dist[c] + (COST[id[n]] || 4) * (d >= 4 ? 1.414 : 1);
      if (nd < dist[n]) { dist[n] = nd; from[n] = c; heap.push(nd + hf(n), n); }
    }
  }
  // Sin camino (isla, otra orilla, muelle sobre el agua): se va hasta la celda alcanzable más cercana y desde allí en línea recta.
  if (!found && (best === s || bh > 40)) return null;
  let pts = found ? [] : [[gx, gz]]; for (let c = found ? g : best; c !== -1; c = from[c]) pts.push([x0 + ((c % w) + .5) * step, z0 + (((c / w) | 0) + .5) * step]);
  pts.reverse(); pts[0] = [sx, sz]; if (found) pts[pts.length - 1] = [gx, gz];
  return simplify(pts, .9);
}

const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const SPACE = 2.5, AHEAD = 80;
const YEL = new THREE.Color(0xffc800), WHT = new THREE.Color(0xffffff);

// Muestra la ruta en la calle. getGrid() -> rejilla del mapa; getRide() -> id del vehículo en que va (o null);
// dest = { id, icon, x, z, pos?: () => {x,z,y}, r?: radio de llegada, reached?: () => bool }.
export function createRouteView({ scene, world, camera, host, player, getGrid, getRide, onArrive }) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape([[.9, 0], [-.5, .9], [-.5, .4], [.3, 0], [-.5, -.4], [-.5, -.9]].map(p => new THREE.Vector2(p[0], p[1]))));
  geo.rotateX(-Math.PI / 2);
  const mat = o => new THREE.MeshBasicMaterial({ color: o, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, toneMapped: false });
  const MAXI = Math.ceil(AHEAD / SPACE) + 4;
  const fill = new THREE.InstancedMesh(geo, mat(0xffffff), MAXI), rim = new THREE.InstancedMesh(geo, mat(0xff7a00), MAXI);
  fill.renderOrder = 3; rim.renderOrder = 2; fill.frustumCulled = rim.frustumCulled = false; fill.count = rim.count = 0;
  fill.setColorAt(0, YEL); fill.instanceColor.needsUpdate = true;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 18, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  fill.visible = rim.visible = beam.visible = false; scene.add(rim, fill, beam);
  let dest = null, pts = null, S = [], arrow = null, lastCalc = -1e9, calcDest = null, calcRide = null, t = 0, i0 = 0, destY = 0, info = { ms: 0, nodes: 0, fallback: false };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), v3 = new THREE.Vector3(), col = new THREE.Color();
  const dpos = () => { const p = dest?.pos ? dest.pos() : dest; return p; };

  function surfaceY(x, z, ref) { // y de la cara de arriba del suelo (ignora plantas); null si el trozo no está cargado
    const bx = Math.floor(x), bz = Math.floor(z); if (!world.loaded(bx, bz)) return null;
    for (let y = Math.min(H - 1, Math.ceil(ref) + 6); y >= 0; y--) { const id = world.get(bx, y, bz); if (id === B.AIR || BLOCKS[id].kind === 'cross') continue; return y + 1; }
    return 0;
  }
  function densify() { // muestras cada SPACE bloques a lo largo de la ruta
    S = []; if (!pts) return;
    let rem = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], L = dist2(a, b), ux = (b[0] - a[0]) / (L || 1), uz = (b[1] - a[1]) / (L || 1);
      let d = rem; for (; d < L; d += SPACE) S.push({ x: a[0] + ux * d, z: a[1] + uz * d, ux, uz, y: null });
      rem = d - L;
    }
    const l = pts[pts.length - 1], p = S[S.length - 1]; S.push({ x: l[0], z: l[1], ux: p ? p.ux : 1, uz: p ? p.uz : 0, y: null });
    i0 = 0;
  }
  function compute() {
    if (!dest) return; const d = dpos(), t0 = performance.now(), ride = getRide?.() || null;
    lastCalc = performance.now(); calcDest = { x: d.x, z: d.z }; calcRide = ride;
    let r = null; info.fallback = true;
    if (!ride) { const g = getGrid?.(); if (g) { r = findRoute(g, player.x, player.z, d.x, d.z); if (r) info.fallback = false; } }
    pts = r || [[player.x, player.z], [d.x, d.z]];
    info.ms = +(performance.now() - t0).toFixed(1); densify();
  }
  const api = {
    info,
    get dest() { return dest; }, get points() { return pts; },
    get samples() { return S; },
    // lo que se dibuja en el mapa: del jugador al destino, solo lo que queda por recorrer
    line() { return pts ? [[player.x, player.z], ...S.slice(i0 + 1).map(s => [s.x, s.z])] : null; },
    set(d) { api.clear(true); dest = d; arrow = edgeArrow(host, { icon: d.icon }); compute(); },
    clear(quiet) { dest = null; pts = null; S = []; arrow?.remove(); arrow = null; fill.visible = rim.visible = beam.visible = false; fill.count = rim.count = 0; },
    update(dt, time, curtain) {
      t = time; if (!dest) return;
      const d = dpos(), pd = Math.hypot(d.x - player.x, d.z - player.z);
      if ((dest.reached?.()) || pd < (dest.r ?? 6)) { const dd = dest; api.clear(); onArrive?.(dd, d); return; }
      // ¿hay que recalcular? se aleja de la ruta, el vehículo se movió, o se subió/bajó de un vehículo (como mucho una vez por segundo)
      if (performance.now() - lastCalc > 1000) {
        const ride = getRide?.() || null; let near = 1e9, ni = 0;
        for (let k = 0; k < S.length; k++) { const dd = Math.hypot(S[k].x - player.x, S[k].z - player.z); if (dd < near) { near = dd; ni = k; } }
        if (near > 10 || ride !== calcRide || Math.hypot(d.x - calcDest.x, d.z - calcDest.z) > 6) compute(); else i0 = ni;
      } else { let near = 1e9; for (let k = Math.max(0, i0 - 6); k < Math.min(S.length, i0 + 30); k++) { const dd = Math.hypot(S[k].x - player.x, S[k].z - player.z); if (dd < near) { near = dd; i0 = k; } } }
      // altura del suelo de las muestras que se van a dibujar (en orden, usando la anterior como referencia)
      const last = Math.min(S.length - 1, i0 + Math.ceil(AHEAD / SPACE) + 1);
      for (let k = i0; k <= last; k++) { const s = S[k]; if (s.y === null) { const ref = k > i0 && S[k - 1].y !== null ? S[k - 1].y : player.y, y = surfaceY(s.x, s.z, ref); if (y === null) break; s.y = y; } }
      const dy = dest.pos ? d.y ?? player.y : (S.length && S[S.length - 1].y !== null ? S[S.length - 1].y : player.y); destY = dy;
      // marcadores
      let n = 0;
      if (!curtain) for (let k = i0; k <= last && n < MAXI; k++) {
        const s = S[k]; if (s.y === null) break; if (Math.hypot(s.x - player.x, s.z - player.z) < 2.2) continue;
        const ph = Math.max(0, Math.sin(time * 6 - (k - i0) * .5)), far = 1 - Math.max(0, (k - i0) * SPACE - AHEAD * .6) / (AHEAD * .4), sca = (1 + .3 * ph) * Math.max(.3, far);
        e.set(0, Math.atan2(-s.uz, s.ux), 0); q.setFromEuler(e);
        ps.set(s.x, s.y + .1, s.z); sc.set(sca, 1, sca); m4.compose(ps, q, sc); fill.setMatrixAt(n, m4);
        ps.y = s.y + .08; sc.set(sca * 1.3, 1, sca * 1.3); m4.compose(ps, q, sc); rim.setMatrixAt(n, m4);
        col.copy(YEL).lerp(WHT, ph * .45); fill.setColorAt(n, col); n++;
      }
      fill.count = rim.count = n; fill.visible = rim.visible = n > 0; fill.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true; if (fill.instanceColor) fill.instanceColor.needsUpdate = true;
      fill.material.opacity = rim.material.opacity = 1;
      beam.visible = !curtain && pd > 10; if (beam.visible) { beam.position.set(d.x, dy + 9, d.z); beam.material.opacity = .22 + .12 * Math.sin(time * 3); }
      // flecha del borde con el icono del destino
      if (curtain) arrow?.hide?.(); else if (arrow) { v3.set(d.x, dy + 2, d.z).project(camera); arrow.update(v3.x, v3.y, v3.z > 1); }
    },
    dispose() { api.clear(); scene.remove(rim, fill, beam); geo.dispose(); fill.material.dispose(); rim.material.dispose(); beam.geometry.dispose(); beam.material.dispose(); fill.dispose(); rim.dispose(); },
  };
  return api;
}
