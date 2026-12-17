// Kart de la ciudad (V-11 parte 3, 🏎️): kart de carreras bajo y rápido de diseño propio (carrocería carbón con franjas doradas y neón cian bajo los bajos,
// ruedas traseras gordas, alerón y a Ian sentado dentro), de cajas con color por vértice. Mira hacia -Z (yaw 0 = norte).
// 7 llamadas de dibujo (casco, 4 ruedas, sombra... las ruedas comparten geometría). Más ágil y con más arrancada que el jeep; al torcer derrapa un poco (m.slip, solo visual).
// kartRig(colores) da el mismo kart para los rivales de la carrera (con piloto de bloques). La conducción está en vehicle.js.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { createVehicle } from './vehicle.js';

const HW = .62, HT = 1.05, R = .3; // medio ancho de choque, alto de choque (bajo: pasa por casi todo), radio de la rueda media
const CHAR = 0x262a36, CHAR2 = 0x363b4a, DARK = 0x14151c, GOLD = 0xe0a41a, GOLD2 = 0xffd23f, CYAN = 0x38e8ff, SILVER = 0xd9dee6, RED = 0xe0403a, GREY = 0x9aa3b0, LAMP = 0xfff7b0;
export const KART = { WF: -.82, WR: .72, XF: .66, XR: .7, RF: .26, RR: .36 }; // ruedas: z delante/detrás, x, radios

export function kartBody(acc = GOLD, acc2 = GOLD2, glow = CYAN, hasDriver = false, helmet = 0xe0403a, suit = 0x2f6fe0) {
  const b = new Builder();
  b.box(-.46, .46, .1, .2, -.98, 1.02, DARK);                         // fondo
  b.box(-.5, .5, .06, .1, -.9, .95, glow);                            // neón bajo los bajos
  b.box(-.3, .3, .2, .44, -1.18, -.62, CHAR);                         // morro
  b.box(-.07, .07, .44, .48, -1.15, -.55, acc);                       // franja del morro
  b.box(-.2, .2, .26, .4, -1.24, -1.16, acc2);                        // placa de número delantera
  b.box(-.7, .7, .12, .18, -1.34, -1.1, acc);                         // alerón delantero
  b.box(-.72, -.62, .12, .3, -1.34, -1.1, DARK); b.box(.62, .72, .12, .3, -1.34, -1.1, DARK); // placas laterales
  b.box(-.46, .46, .2, .36, -.55, -.1, CHAR2);                        // salpicadero bajo
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -.58 : .38, x1 = sx < 0 ? -.38 : .58;
    b.box(x0, x1, .2, .5, -.5, .52, CHAR);                            // pontones laterales
    b.box(x0 + .03 * (sx < 0 ? 1 : 0), x1 - .03 * (sx > 0 ? 1 : 0), .5, .54, -.5, .5, acc2); // franja dorada del pontón
    b.box(sx < 0 ? -.6 : .58, sx < 0 ? -.58 : .6, .28, .34, -.4, .44, glow); // neón lateral
    b.box(x0, x1, .26, .42, -.5, -.44, DARK);                         // entrada de aire
    b.box(sx < 0 ? -.34 : .22, sx < 0 ? -.22 : .34, .22, .3, -.9, -.7, GREY); // brazo de suspensión
    b.box(sx < 0 ? -.64 : .5, sx < 0 ? -.5 : .64, .5, 1.0, .98, 1.04, DARK); // soporte del alerón
  }
  // asiento de cubeta: base, respaldo y reposacabezas
  b.box(-.3, .3, .2, .42, .02, .62, CHAR2); b.box(-.32, .32, .42, .96, .56, .72, CHAR); b.box(-.2, .2, .96, 1.12, .6, .72, CHAR2);
  b.box(-.26, .26, .42, .5, .06, .56, 0x4a4e5c);                      // cojín
  // motor y escape
  b.box(-.28, .28, .26, .6, .76, 1.04, GREY); b.box(-.2, .2, .6, .68, .8, 1.0, DARK); b.box(.3, .38, .3, .38, .5, 1.2, SILVER); b.box(.3, .38, .3, .4, 1.18, 1.26, DARK);
  // alerón trasero
  b.box(-.7, .7, 1.02, 1.1, .96, 1.3, acc); b.box(-.7, -.64, .9, 1.16, .94, 1.32, DARK); b.box(.64, .7, .9, 1.16, .94, 1.32, DARK); b.box(-.5, .5, 1.1, 1.14, 1.2, 1.3, acc2);
  b.box(-.14, .14, .5, .6, 1.04, 1.1, RED);                           // luz trasera
  // volante y columna
  b.box(-.04, .04, .4, .66, -.34, -.26, DARK); b.box(-.2, .2, .62, .68, -.4, -.3, SILVER); b.box(-.03, .03, .68, .72, -.4, -.36, acc2);
  b.box(-.4, -.36, .28, .34, -1.2, -1.16, LAMP); b.box(.36, .4, .28, .34, -1.2, -1.16, LAMP); // faros
  if (hasDriver) { // piloto de bloques para los rivales (mira a -Z, sentado)
    b.box(-.2, .2, .46, .94, .1, .46, suit); b.box(-.3, -.2, .5, .78, -.2, .1, suit); b.box(.2, .3, .5, .78, -.2, .1, suit); // torso y brazos
    b.box(-.12, .12, .5, .6, -.5, -.1, suit); b.box(-.22, .22, .94, 1.3, .06, .46, helmet); b.box(-.18, .18, 1.04, 1.18, -.04, .08, DARK); b.box(-.08, .08, 1.3, 1.34, .1, .4, acc2);
  }
  return b.build(THREE);
}
// Rueda: prisma de 10 lados con tiras alternas y tapas de dos colores. Eje en X. Compartida con la bici.
export function wheelGeo(R2, w, hubA = GOLD, hubB = SILVER, tireA = 0x1b1d23, tireB = 0x2d3039, N = 10) {
  const b = new Builder(), pt = (x, a, r) => [x, Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, tire = i & 1 ? tireA : tireB, hub = i & 1 ? hubA : hubB;
    b.quad(pt(-w, a0, R2), pt(w, a0, R2), pt(w, a1, R2), pt(-w, a1, R2), tire);
    b.tri(pt(w, 0, 0), pt(w + .002, a0, R2 * .6), pt(w + .002, a1, R2 * .6), hub); b.tri(pt(-w, 0, 0), pt(-w - .002, a1, R2 * .6), pt(-w - .002, a0, R2 * .6), hub);
    b.quad(pt(w, a0, R2 * .6), pt(w, a0, R2), pt(w, a1, R2), pt(w, a1, R2 * .6), tire); b.quad(pt(-w, a1, R2 * .6), pt(-w, a1, R2), pt(-w, a0, R2), pt(-w, a0, R2 * .6), tire);
  }
  return b.build(THREE);
}

const SHARED = { vm: null, wm: null, fg: null, rg: null, n: 0 };
function shared() { // geometrías y materiales comunes de las ruedas (una vez); se cuentan los usos
  if (!SHARED.vm) { SHARED.vm = new THREE.MeshBasicMaterial({ vertexColors: true }); SHARED.wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); SHARED.fg = wheelGeo(KART.RF, .1); SHARED.rg = wheelGeo(KART.RR, .2); }
  SHARED.n++; return SHARED;
}
function release() { if (--SHARED.n <= 0) { SHARED.vm.dispose(); SHARED.wm.dispose(); SHARED.fg.dispose(); SHARED.rg.dispose(); SHARED.vm = null; SHARED.n = 0; } }

// Kart completo (lo usan Ian y los rivales): { root, lean, wheels[4], steerers[2], dispose() }. ruedas delanteras dentro de 'steerers' (giran al torcer).
export function kartRig(opts = {}) {
  const S = shared(), root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const g = kartBody(opts.acc, opts.acc2, opts.glow, !!opts.driver, opts.helmet, opts.suit), body = new THREE.Mesh(g, S.vm); body.frustumCulled = false; lean.add(body);
  const wheels = [], steerers = [];
  for (const [x, z, front] of [[-KART.XF, KART.WF, 1], [KART.XF, KART.WF, 1], [-KART.XR, KART.WR, 0], [KART.XR, KART.WR, 0]]) {
    const w = new THREE.Mesh(front ? S.fg : S.rg, S.wm); w.frustumCulled = false; wheels.push(w);
    const r = front ? KART.RF : KART.RR;
    if (front) { const s = new THREE.Group(); s.position.set(x, r, z); s.add(w); lean.add(s); steerers.push(s); } else { w.position.set(x, r, z); lean.add(w); }
  }
  return { root, lean, wheels, steerers, dispose() { g.dispose(); release(); } };
}

export function createKart(world, { easy = false } = {}) {
  const rig = kartRig(), { root, lean, wheels, steerers } = rig;
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false }), shG = new THREE.CircleGeometry(.5, 16), blob = new THREE.Mesh(shG, sm);
  blob.rotation.x = -Math.PI / 2; blob.scale.set(1.5, 2.9, 1); blob.position.y = .03; blob.renderOrder = 1; blob.frustumCulled = false; root.add(blob);
  return createVehicle(world, {
    easy, HW, HT, R: KART.RR, vRoad: 21, vOff: 9, vRoadEasy: 13, vOffEasy: 7, accRoad: 17, accOff: 8, steer: 3.4, vRef: 20, leanK: .01, leanMax: .06, leanCalm: .02, slide: .16,
    launchK: 0, launchMax: 0, susK: 0, seatBack: .18, seatUp: -.18, seatSide: 0,
    model: { root, lean, wheels, steerers, blob, dispose() { rig.dispose(); shG.dispose(); sm.dispose(); } },
  });
}
