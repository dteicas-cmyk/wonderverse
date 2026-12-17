// Tren turístico de la ciudad (V-11 parte 2, oficio 🚂): locomotora carbón con detalles dorados, cabina abierta y dos vagones abiertos con bancos y techo dorado,
// de cajas con color por vértice. Va sobre un circuito fijo (LOOP) alrededor del parque y la plaza; Ian solo acelera o frena y el tren sigue las vías solo.
// Los vagones son hijos de la locomotora y se colocan por la ruta (siguen el camino unos metros más atrás). Mira hacia -Z (yaw 0 = norte).
// Lo crea build.js escondido y lo enseña el oficio (oficios.js); createVehicle solo pone asiento, ruedas y sombra: aquí el movimiento es propio (sin choques).
import * as THREE from '../vendor/three/three.module.js';
import { part, merge, BOX, CYL, HALF, SPH, MAT } from './vox.js';
import { createVehicle } from './vehicle.js';
import { wheelGeo } from './bus.js';

// Circuito: rectángulo de calles (ejes de la calzada) con esquinas redondeadas; sentido horario visto desde arriba (norte = -Z).
export function makeLoop(x0, z0, x1, z1, r, step = .5) {
  const P = [], TAU = Math.PI;
  const line = (ax, az, bx, bz) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step)); for (let i = 0; i < n; i++) P.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n]); };
  const arc = (cx, cz, a0, a1) => { const n = Math.max(2, Math.round(r * Math.abs(a1 - a0) / step)); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  line(x0 + r, z0, x1 - r, z0); arc(x1 - r, z0 + r, -TAU / 2, 0); line(x1, z0 + r, x1, z1 - r); arc(x1 - r, z1 - r, 0, TAU / 2);
  line(x1 - r, z1, x0 + r, z1); arc(x0 + r, z1 - r, TAU / 2, TAU); line(x0, z1 - r, x0, z0 + r); arc(x0 + r, z0 + r, TAU, TAU * 1.5);
  const n = P.length, cum = new Float32Array(n + 1); for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; cum[i + 1] = cum[i] + Math.hypot(q[0] - P[i][0], q[1] - P[i][1]); }
  const len = cum[n], out = { x: 0, z: 0, yaw: 0 };
  const at = (s, o = out) => {
    s = ((s % len) + len) % len; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[(lo + 1) % n], f = (s - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo]); o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); return o;
  };
  const project = (x, z) => { let bi = 0, bd = 1e12; for (let i = 0; i < n; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return cum[bi]; };
  const wrap = d => { d = ((d % len) + len) % len; return d > len / 2 ? d - len : d; }; // diferencia con signo más corta
  return { P, len, at, project, wrap };
}
export const LOOP = makeLoop(52.5, 52.5, 148.5, 100.5, 7);

const CHAR = 0x262a36, DARK = 0x14151c, GOLD = 0xe0a41a, GOLD2 = 0xffd23f, BURG = 0x7a1f2e, LAMP = 0xfff7b0, CYAN = 0x38e8ff, STEEL = 0x3a3f50, WOOD = 0x6a4a2a;
const WR = .5; // radio de rueda de la locomotora

function locoGeo() {
  const Y = Math.PI / 2, ring = (z, r, col) => part(CYL, 0, 1.5, z, col, { sx: r, sy: .12, sz: r, rx: Y });
  return merge([
    part(BOX, 0, .62, 0, DARK, { sx: 1.7, sy: .3, sz: 4.3 }), part(BOX, -.9, .66, 0, GOLD, { sx: .06, sy: .14, sz: 4.1 }), part(BOX, .9, .66, 0, GOLD, { sx: .06, sy: .14, sz: 4.1 }),
    part(CYL, 0, 1.52, -.75, CHAR, { sx: .72, sy: 2.7, sz: .72, rx: Y }), ring(-1.85, .75, GOLD), ring(-1.0, .75, GOLD), ring(-.15, .75, GOLD),
    part(CYL, 0, 1.52, -2.1, DARK, { sx: .76, sy: .32, sz: .76, rx: Y }), part(SPH, 0, 1.52, -2.32, LAMP, { sx: .24, sy: .24, sz: .24 }), part(CYL, 0, 1.52, -2.28, CYAN, { sx: .42, sy: .05, sz: .42, rx: Y }),
    part(CYL, 0, 2.4, -1.5, DARK, { sx: .2, sy: .72, sz: .2 }), part(CYL, 0, 2.8, -1.5, GOLD, { sx: .32, sy: .1, sz: .32 }),
    part(HALF, 0, 2.05, -.4, GOLD, { sx: .38, sy: .34, sz: .38 }), part(HALF, 0, 2.05, .45, GOLD, { sx: .3, sy: .26, sz: .3 }),
    part(BOX, 0, .5, -2.42, GOLD, { sx: 1.5, sy: .12, sz: .6, rx: .5 }), part(BOX, 0, .78, -2.2, STEEL, { sx: 1.2, sy: .08, sz: .5 }), // trompa
    part(BOX, 0, .86, 1.15, DARK, { sx: 1.8, sy: .1, sz: 1.9 }), part(BOX, 0, 1.4, 2.05, CHAR, { sx: 1.7, sy: 1.0, sz: .1 }), part(BOX, 0, 1.0, 1.55, BURG, { sx: .9, sy: .16, sz: .6 }), part(BOX, 0, 1.3, 1.82, BURG, { sx: .9, sy: .5, sz: .1 }), // cabina: suelo, pared trasera y asiento
    ...[[-.86, .3], [.86, .3], [-.86, 2.0], [.86, 2.0]].map(([x, z]) => part(BOX, x, 1.7, z, GOLD, { sx: .1, sy: 1.7, sz: .1 })),
    part(BOX, 0, 2.62, 1.15, CHAR, { sx: 2.05, sy: .14, sz: 2.2 }), part(BOX, 0, 2.7, 1.15, GOLD, { sx: 2.1, sy: .05, sz: 2.25 }), part(BOX, -.55, 2.52, 1.15, CYAN, { sx: .05, sy: .04, sz: 2.0 }), part(BOX, .55, 2.52, 1.15, CYAN, { sx: .05, sy: .04, sz: 2.0 }),
    part(BOX, 0, .7, 2.35, DARK, { sx: .12, sy: .12, sz: .6 }), // enganche
    part(BOX, -.4, 1.08, -.1, GOLD, { sx: .08, sy: .22, sz: 1.2, rz: 0 }), part(BOX, .4, 1.08, -.1, GOLD, { sx: .08, sy: .22, sz: 1.2 }), // barra lateral de las bielas
  ]);
}
function wagonGeo() {
  const list = [
    part(BOX, 0, .62, 0, DARK, { sx: 1.9, sy: .16, sz: 3.8 }), part(BOX, -.97, .66, 0, GOLD, { sx: .06, sy: .12, sz: 3.8 }), part(BOX, .97, .66, 0, GOLD, { sx: .06, sy: .12, sz: 3.8 }),
    part(BOX, 0, .7, -2.15, DARK, { sx: .12, sy: .12, sz: .6 }), part(BOX, 0, .7, 2.15, DARK, { sx: .12, sy: .12, sz: .6 }),
    part(BOX, 0, 2.7, 0, CHAR, { sx: 2.15, sy: .12, sz: 4.0 }), part(BOX, 0, 2.78, 0, GOLD, { sx: 2.2, sy: .05, sz: 4.05 }), part(BOX, 0, 2.62, -2.0, CYAN, { sx: 2.0, sy: .04, sz: .05 }), part(BOX, 0, 2.62, 2.0, CYAN, { sx: 2.0, sy: .04, sz: .05 }),
  ];
  for (const x of [-.95, .95]) for (const z of [-1.8, 1.8]) list.push(part(BOX, x, 1.65, z, GOLD, { sx: .09, sy: 1.9, sz: .09 }));
  for (const z of [-1.1, 0, 1.1]) for (const x of [-.55, .55]) list.push(part(BOX, x, .94, z, BURG, { sx: .7, sy: .12, sz: .5 }), part(BOX, x, 1.3, z + .27, BURG, { sx: .7, sy: .52, sz: .09 }), part(BOX, x, .78, z, DARK, { sx: .6, sy: .2, sz: .4 }));
  return merge(list);
}
export const SEAT = { y: 1.0 }; // altura de la parte de arriba de los bancos (en el vagón)

export function createTrain(world, { easy = false } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false }), wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const lg = locoGeo(), wg = wagonGeo(), wl = wheelGeo(WR, .14), ws = wheelGeo(.4, .12), shG = new THREE.CircleGeometry(.5, 16);
  const body = new THREE.Mesh(lg, MAT), blob = new THREE.Mesh(shG, sm), wheels = [];
  const wheel = (g, parent, x, y, z) => { const w = new THREE.Mesh(g, wm); w.position.set(x, y, z); w.frustumCulled = false; parent.add(w); wheels.push(w); return w; };
  for (const z of [-1.4, -.25, 1.45]) for (const x of [-.95, .95]) wheel(wl, root, x, WR, z);
  body.frustumCulled = blob.frustumCulled = false; lean.add(body); root.add(blob); blob.rotation.x = -Math.PI / 2; blob.scale.set(2.4, 5, 1); blob.position.y = .03; blob.renderOrder = 1;
  const wagons = [], seats = [];
  for (let k = 0; k < 2; k++) {
    const g = new THREE.Group(), m = new THREE.Mesh(wg, MAT); m.frustumCulled = false; g.add(m);
    for (const z of [-1.2, 1.2]) for (const x of [-.95, .95]) wheel(ws, g, x, .4, z);
    const b2 = new THREE.Mesh(shG, sm); b2.rotation.x = -Math.PI / 2; b2.scale.set(2.3, 4.2, 1); b2.position.y = .03; b2.renderOrder = 1; b2.frustumCulled = false; g.add(b2);
    root.add(g); wagons.push(g);
    for (const z of [-1.1, 0, 1.1]) for (const x of [-.55, .55]) seats.push({ g, x, y: SEAT.y, z, k });
  }
  const v = createVehicle(world, {
    easy, HW: .9, HT: 2.6, R: WR, vRoad: 6, vOff: 6, vRoadEasy: 6, vOffEasy: 6, accRoad: 2.4, accOff: 2.4, steer: 1, vRef: 6, leanK: 0, leanMax: 0, leanCalm: 0, launchK: 0, launchMax: 0, susK: 0,
    seatBack: 1.35, seatUp: .46, seatSide: 0,
    model: { root, lean, wheels, steerers: [], blob, dispose() { lg.dispose(); wg.dispose(); wl.dispose(); ws.dispose(); shG.dispose(); sm.dispose(); wm.dispose(); } },
  });
  const GAP = [4.55, 8.85], pose = v._pose, tmp = { x: 0, z: 0, yaw: 0 };
  v.loop = LOOP; v.wagons = wagons; v.seats = seats; v.s = 0; v.vmax = easy ? 5 : 6.2;
  v._pose = () => { // coloca los vagones en la ruta, detrás de la locomotora
    pose(); const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    for (let k = 0; k < 2; k++) { LOOP.at(v.s - GAP[k], tmp); const dx = tmp.x - v.x, dz = tmp.z - v.z; wagons[k].position.set(dx * c - dz * s, 0, dx * s + dz * c); wagons[k].rotation.y = tmp.yaw - v.yaw; }
  };
  v.setS = s => { v.s = ((s % LOOP.len) + LOOP.len) % LOOP.len; const p = LOOP.at(v.s); v.x = p.x; v.z = p.z; v.yaw = p.yaw; v.y = 25; v.stepOff = 0; v._pose(); };
  v.update = (dt, mv) => { // solo acelera y frena; la ruta la lleva sola. Sin tecla suelta, rueda y se va parando despacio
    const go = v.active === false ? 0 : mv.y;
    if (go > .2) v.speed = Math.min(v.vmax, v.speed + 2.4 * dt); else if (go < -.2) v.speed = Math.max(0, v.speed - 7 * dt); else v.speed = Math.max(0, v.speed - 1.1 * dt);
    if (v.speed > v.vmax) v.speed = Math.max(v.vmax, v.speed - 6 * dt);
    v.spin -= v.speed * dt / WR; v.setS(v.s + v.speed * dt);
  };
  v.setS(0);
  return v;
}
