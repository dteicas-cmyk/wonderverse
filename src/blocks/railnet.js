// Red de vías (Mundo subterráneo, tanda 2): las vías que pone Ian (bloques RAIL / RAIL_BOOST del mundo, que se guardan y se deshacen como cualquier bloque)
// más las fijas del generador (la vía de la estación de la mina). El mallado no las dibuja: aquí se dibujan con Three, según los vecinos de cada celda:
//   recta · curva (dos vecinos en esquina = cuarto de círculo) · cuesta (un vecino un nivel más arriba: la pieza de la celda de abajo sube un bloque) · cruce/T (brazos hasta el centro).
// Una celda es el bloque de AIRE donde va la vía (el raíl va en la parte baja). Direcciones: 0 este (+x), 1 sur (+z), 2 oeste, 3 norte.
// Para las vagonetas (railride.js) la red sabe dar el camino de cada celda (de un lado al otro), qué lado toca al seguir y dónde acaba la vía.
// Se redibuja solo la región (trozo de 16x16) que cambia. Una malla de vía y otra de brillo (aceleradores) por región.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { B, IS_RAIL, ckey, kcx, kcz } from './world.js';
import { obox, norm, cross, RAIL as STEEL, SLEEP } from './rails.js';

export const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];
export const opp = d => (d + 2) & 3;
const GAUGE = 1.1, BASE = .12, UP = [0, 1, 0];
const key = (x, y, z) => ((x + 32768) * 65536 + (z + 32768)) * 64 + y; // x, z dentro de ±32768 e y < 64
const kindOf = id => (id === B.RAIL ? 1 : id === B.RAIL_BOOST ? 2 : 0);

// ---- dibujo de una línea (lista de puntos [x, y, z]): dos raíles de acero (siguen la curva), traviesas cada ~0,5 y, si es acelerador, flechas brillantes ----
function addLine(b, g, pts, boost) {
  const n = pts.length; if (n < 2) return;
  const T = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)]; return norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]); });
  const S = T.map(t => norm(cross(t, UP)));
  for (const side of [-1, 1]) for (let i = 0; i < n - 1; i++) {
    const P = [pts[i][0] + S[i][0] * GAUGE / 2 * side, pts[i][1] + .11, pts[i][2] + S[i][2] * GAUGE / 2 * side], Q = [pts[i + 1][0] + S[i + 1][0] * GAUGE / 2 * side, pts[i + 1][1] + .11, pts[i + 1][2] + S[i + 1][2] * GAUGE / 2 * side];
    const f = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]), s = norm(cross(f, UP)), u = cross(s, f), len = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]);
    obox(b, [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2], f, s, u, len / 2 + .012, .05, .06, STEEL);
  }
  const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const L = cum[n - 1], at = d => { let i = 0; while (i < n - 2 && cum[i + 1] < d) i++; const u = (d - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]), a = pts[i], c = pts[i + 1]; return { p: [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u], f: norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]) }; };
  const ns = Math.max(1, Math.round(L / .5));
  for (let k = 0; k < ns; k++) { const { p, f } = at((k + .5) / ns * L), s = norm(cross(f, UP)), u = cross(s, f); obox(b, [p[0], p[1] + .02, p[2]], f, s, u, .13, GAUGE / 2 + .34, .05, SLEEP); }
  if (boost) for (const [d, col] of [[.3, 0xffc61a], [.68, 0xff8a00]]) { // dos "›" entre los raíles, apuntando hacia delante
    const { p, f } = at(d * L), s = norm(cross(f, UP)), u = cross(s, f), apex = [p[0] + f[0] * .15, p[1] + .08 + f[1] * .15, p[2] + f[2] * .15];
    for (const side of [-1, 1]) {
      const e = [p[0] - f[0] * .15 + s[0] * .3 * side, p[1] + .08 - f[1] * .15, p[2] - f[2] * .15 + s[2] * .3 * side], fa = norm([apex[0] - e[0], apex[1] - e[1], apex[2] - e[2]]), sa = norm(cross(fa, UP)), ua = cross(sa, fa), len = Math.hypot(apex[0] - e[0], apex[1] - e[1], apex[2] - e[2]);
      obox(g, [(apex[0] + e[0]) / 2, (apex[1] + e[1]) / 2, (apex[2] + e[2]) / 2], fa, sa, ua, len / 2 + .03, .05, .02, col);
    }
  }
}
// Geometrías { track, glow } (o null) de una lista de líneas [{ pts, boost }]. Para fantasmas y para pruebas.
export function lineGeometry(lines) {
  const b = new Builder(), g = new Builder(); for (const l of lines) addLine(b, g, l.pts, l.boost);
  return { track: b.n ? b.build(THREE) : null, glow: g.n ? g.build(THREE) : null };
}
export const straightLine = (x, y, z, dir) => ({ pts: [[x + .5 - .5 * DX[dir], y + BASE, z + .5 - .5 * DZ[dir]], [x + .5 + .5 * DX[dir], y + BASE, z + .5 + .5 * DZ[dir]]], boost: false });

export function createRailNet({ scene, world, fixed = [] }) {
  const cells = new Map(), regions = new Map(), dirty = new Set(), listeners = new Set(), res = { cell: null, inArm: 0 };
  let count = 0, version = 0, time = 0, dead = false;
  const matT = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), matG = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const reg = c => { const k = ckey(c.x >> 4, c.z >> 4); let r = regions.get(k); if (!r) regions.set(k, r = { k, cells: new Set(), group: null, track: null, glow: null }); return r; };
  const mark = c => { dirty.add(reg(c)); };
  const get = (x, y, z) => cells.get(key(x, y, z));

  // ---- celdas ----
  function put(x, y, z, kind, isFixed) {
    const k = key(x, y, z); let c = cells.get(k);
    if (c) { c.kind = kind; } else { c = { x, y, z, kind, fixed: !!isFixed, arms: null, n: 0, paths: null, dead: false }; cells.set(k, c); reg(c).cells.add(c); if (!isFixed) count++; }
    return c;
  }
  function drop(c) { cells.delete(key(c.x, c.y, c.z)); const r = reg(c); r.cells.delete(c); c.dead = true; if (!c.fixed) count--; dirty.add(r); }
  function reshape(x, y, z) { // los vecinos (misma columna ±1 nivel, cuatro lados) y la propia celda cambian de forma
    for (let d = -1; d < 4; d++) for (let dy = -1; dy <= 1; dy++) {
      const c = cells.get(key(d < 0 ? x : x + DX[d], y + dy, d < 0 ? z : z + DZ[d])); if (c) { c.arms = null; c.paths = null; mark(c); }
    }
  }
  function touch(x, y, z) { // el mundo cambió esta celda: ¿es vía ahora?
    const kind = kindOf(world.get(x, y, z)), c = get(x, y, z);
    if (c?.fixed) return;
    if (kind) put(x, y, z, kind, false); else if (c) drop(c); else return;
    reshape(x, y, z); version++;
    for (const f of listeners) f(x, y, z);
  }
  for (const [x, y, z, k] of fixed) { const c = put(x, y, z, k === 'boost' ? 2 : 1, true); c.fixed = true; }
  for (const [ck, em] of world.edits) { const cx = kcx(ck), cz = kcz(ck); for (const [i, id] of em) if (IS_RAIL[id]) put((cx << 4) | (i & 15), i >> 8, (cz << 4) | ((i >> 4) & 15), kindOf(id), false); }
  for (const c of cells.values()) mark(c);
  const origSet = world.set.bind(world);
  world.set = (x, y, z, id) => { const before = world.get(x, y, z), r = origSet(x, y, z, id); if (r && (IS_RAIL[before] || IS_RAIL[id])) touch(x, y, z); return r; }; // cualquier cambio (poner, picar, deshacer) pasa por aquí

  // ---- vecinos y forma ----
  function pick(c, d) { // vecino en la dirección d: misma altura, un nivel arriba (cuesta que sube) o un nivel abajo (la cuesta es suya)
    const nx = c.x + DX[d], nz = c.z + DZ[d]; let n = cells.get(key(nx, c.y, nz)); if (n) return [n, 0];
    n = cells.get(key(nx, c.y + 1, nz)); if (n) return [n, 1]; n = cells.get(key(nx, c.y - 1, nz)); if (n) return [n, 2]; return null;
  }
  function armsOf(c) { // por lado: -1 nada · 0 plano · 1 cuesta que sube · 2 el vecino está abajo (esta celda es el extremo alto)
    if (c.arms) return c.arms;
    const a = c.arms = [-1, -1, -1, -1]; c.n = 0;
    for (let d = 0; d < 4; d++) { const p = pick(c, d); if (p && pick(p[0], opp(d))?.[0] === c) { a[d] = p[1]; c.n++; } } // solo si el otro lado también me elige
    return a;
  }
  const edge = (c, d, a) => [c.x + .5 + .5 * DX[d], c.y + BASE + (a[d] === 1 ? 1 : 0), c.z + .5 + .5 * DZ[d]];
  // Camino de la celda de un lado (a) a otro (b): { pts, cum, len, hlen, rise }. Los lados pueden ser "virtuales" (el extremo de una vía sin salida).
  function path(c, a, b) {
    const arm = armsOf(c), k = a * 4 + b; c.paths ||= []; if (c.paths[k]) return c.paths[k];
    const A = edge(c, a, arm), Bp = edge(c, b, arm), ctr = [c.x + .5, c.y + BASE, c.z + .5]; let pts;
    if (a === opp(b)) pts = [A, Bp];
    else if (c.n === 2 && arm[a] >= 0 && arm[b] >= 0) { // curva: cuarto de círculo de radio .5 alrededor de la esquina de la celda
      const q = [c.x + .5 + .5 * DX[a] + .5 * DX[b], 0, c.z + .5 + .5 * DZ[a] + .5 * DZ[b]]; pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2, cs = Math.cos(t), sn = Math.sin(t); pts.push([q[0] + (A[0] - q[0]) * cs + (Bp[0] - q[0]) * sn, A[1] + (Bp[1] - A[1]) * i / 6, q[2] + (A[2] - q[2]) * cs + (Bp[2] - q[2]) * sn]); }
    } else pts = [A, ctr, Bp];
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    const p = { pts, cum, len: cum[cum.length - 1], rise: pts[pts.length - 1][1] - pts[0][1] }; p.hlen = Math.max(.01, Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][2] - pts[0][2]));
    return (c.paths[k] = p);
  }
  function lines(c) { // lo que se dibuja de esta celda
    const a = armsOf(c), boost = c.kind === 2, real = [0, 1, 2, 3].filter(d => a[d] >= 0);
    if (c.n === 0) return [{ pts: path(c, 2, 0).pts, boost }];
    if (c.n === 1) return [{ pts: path(c, real[0], opp(real[0])).pts, boost }];
    if (c.n === 2) return [{ pts: path(c, real[0], real[1]).pts, boost }];
    return real.map(d => ({ pts: [edge(c, d, a), [c.x + .5, c.y + BASE, c.z + .5]], boost })); // cruce o T
  }
  // Siguiente celda al salir por el lado `out` (res = { cell, inArm }), o null si ahí no hay vía (fin).
  function next(c, out, r = res) {
    const a = armsOf(c), t = a[out]; if (t < 0 || t === undefined) return null;
    const n = cells.get(key(c.x + DX[out], c.y + (t === 1 ? 1 : t === 2 ? -1 : 0), c.z + DZ[out])); if (!n) return null;
    r.cell = n; r.inArm = opp(out); return r;
  }
  // Lado de salida al entrar por `inArm`: recto si se puede, si no giro (derecha y luego izquierda). Sin salida → el lado virtual de enfrente (el fin de la vía).
  function exit(c, inArm) {
    const a = armsOf(c);
    if (c.n === 0) return opp(inArm);
    if (c.n === 1) { const real = a.findIndex(v => v >= 0); return inArm === real ? opp(real) : real; }
    const h = opp(inArm); for (const d of [h, (h + 1) & 3, (h + 3) & 3]) if (a[d] >= 0 && d !== inArm) return d;
    for (let d = 0; d < 4; d++) if (a[d] >= 0 && d !== inArm) return d;
    return opp(inArm);
  }
  function nearest(x, y, z, r = 2) { // la celda de vía más cercana (a menos de r bloques), o null
    let best = null, bd = r * r; const X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(y);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let dy = -1; dy <= 1; dy++) {
      const c = cells.get(key(X + dx, Y + dy, Z + dz)); if (!c) continue;
      const d = (c.x + .5 - x) ** 2 + (c.y + BASE - y) ** 2 * 2 + (c.z + .5 - z) ** 2; if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // ---- mallas por región ----
  function rebuild(r) {
    if (r.track) { r.group.remove(r.track); r.track.geometry.dispose(); r.track = null; }
    if (r.glow) { r.group.remove(r.glow); r.glow.geometry.dispose(); r.glow = null; }
    if (!r.cells.size) { if (r.group) { scene.remove(r.group); r.group = null; } regions.delete(r.k); return; }
    const b = new Builder(), g = new Builder(); for (const c of r.cells) for (const l of lines(c)) addLine(b, g, l.pts, l.boost);
    if (!r.group) { r.group = new THREE.Group(); scene.add(r.group); }
    if (b.n) { r.track = new THREE.Mesh(b.build(THREE), matT); r.group.add(r.track); }
    if (g.n) { r.glow = new THREE.Mesh(g.build(THREE), matG); r.group.add(r.glow); }
  }
  function update(dt) {
    if (dead) return; time += dt;
    let n = 0; for (const r of dirty) { dirty.delete(r); rebuild(r); if (++n >= 4) break; } // como mucho 4 regiones por fotograma
    matG.color.setScalar(.84 + .16 * Math.sin(time * 5.5)); // el brillo de los aceleradores late
  }
  update(0); for (let i = 0; i < 40 && dirty.size; i++) update(0);

  return {
    update, touch, get, nearest, path, next, exit, armsOf, lines, cells,
    has: (x, y, z) => cells.has(key(x, y, z)),
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    get count() { return count; }, get version() { return version; }, // count = solo las de Ian (las fijas no cuentan)
    stats() { let draws = 0, tris = 0; for (const r of regions.values()) for (const m of [r.track, r.glow]) if (m) { draws++; tris += m.geometry.index.count / 3; } return { cells: cells.size, player: count, fixed: cells.size - count, regions: regions.size, draws, tris, dirty: dirty.size }; },
    dispose() {
      dead = true; world.set = origSet; listeners.clear();
      for (const r of regions.values()) { for (const m of [r.track, r.glow]) m?.geometry.dispose(); if (r.group) scene.remove(r.group); }
      regions.clear(); cells.clear(); matT.dispose(); matG.dispose();
    },
  };
}
