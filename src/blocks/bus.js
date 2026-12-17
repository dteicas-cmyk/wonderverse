// Autobús de la ciudad (V-11 parte 2, oficio 🚌): urbano largo de diseño propio (carrocería carbón con franja dorada, cristales oscuros, neón cian bajo los bajos,
// letrero ámbar de destino), de cajas con color por vértice. Mira hacia -Z (yaw 0 = norte). Puerta de subida a la DERECHA delante. 5 llamadas de dibujo (casco, 4 ruedas... + sombra).
// Lo crea build.js escondido (como la excavadora) y solo lo enseña el oficio del autobús (oficios.js). La conducción está en vehicle.js.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { createVehicle } from './vehicle.js';

export const BUS = { HW: 1.15, HL: 3.4, door: { x: 1.3, z: -1.9 } }; // medio ancho de choque, medio largo; puerta (a la derecha, delante) en coordenadas locales
const HT = 3.0, R = .56, WX = 1.05, WZF = -2.15, WZR = 1.95;
const CHAR = 0x262a36, CHAR2 = 0x333848, DARK = 0x14151c, GOLD = 0xe0a41a, GOLD2 = 0xffd23f, GLASS = 0x1b2d48, GLASS2 = 0x2f5a8c, ROOF = 0xc9ced9, ROOF2 = 0x9aa1b0, LAMP = 0xfff7b0, RED = 0xe0403a, AMBER = 0xffb020, CYAN = 0x38e8ff, SILVER = 0xd9dee6;

function bodyGeo() {
  const b = new Builder(), L = 3.4, W = 1.1;
  b.box(-W + .1, W - .1, .38, .6, -L + .1, L - .1, DARK);                    // bajos
  b.box(-W, W, .6, 1.5, -L, L, CHAR);                                        // faldón
  b.box(-W - .03, W + .03, 1.5, 1.66, -L + .05, L - .05, GOLD);              // franja dorada
  b.box(-W, W, 1.66, 2.55, -L, L, CHAR2);                                    // cintura de ventanas (marco)
  b.box(-W - .02, W + .02, 2.52, 2.62, -L + .05, L - .05, GOLD2);            // filo dorado del techo
  b.box(-W - .06, W + .06, .5, .58, -L + .3, L - .3, CYAN);                  // neón bajo la carrocería (cian)
  b.box(-W + .05, W - .05, 2.55, 2.78, -L + .06, L - .06, ROOF);             // techo
  b.box(-.6, .6, 2.78, 3.05, .4, 2.6, ROOF2); b.box(-.4, .4, 3.05, 3.12, .6, 2.4, DARK); // caja del aire y rejilla
  // ventanas laterales: cristales con montantes entre ellos (se saltan las puertas)
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -W - .04 : W - .02, x1 = sx < 0 ? -W + .02 : W + .04;
    for (let i = 0; i < 6; i++) { const z0 = -2.15 + i * .96; if (sx > 0 && i < 1) continue; b.box(x0, x1, 1.78, 2.46, z0, z0 + .84, i & 1 ? GLASS2 : GLASS); }
    if (sx > 0) { // puerta doble delante, más clara, con dos cristales altos y asa dorada
      b.box(W - .03, W + .05, .64, 2.48, -2.7, -1.2, 0x4a5168);
      for (const z0 of [-2.62, -1.88]) b.box(W + .04, W + .07, .95, 2.4, z0, z0 + .66, GLASS2);
      b.box(W + .05, W + .1, 1.2, 1.9, -1.97, -1.93, GOLD2);
    }
    b.box(x0 - .02 * sx, x1 + .02 * sx, .62, 1.46, 1.55, 3.1, CHAR2);        // panel trasero (ligero relieve)
  }
  // frente: parabrisas grande, letrero ámbar, faros, rejilla y parachoques
  b.box(-W + .08, W - .08, 1.72, 2.5, -L - .04, -L + .06, GLASS); b.box(-.05, .05, 1.72, 2.5, -L - .05, -L + .06, DARK);
  b.box(-W + .08, W - .08, 2.52, 2.66, -L - .05, -L + .06, DARK);
  for (let i = 0; i < 9; i++) b.box(-.78 + i * .19, -.68 + i * .19, 2.55, 2.64, -L - .07, -L - .05, i % 3 === 1 ? AMBER : 0x805010); // letrero de destino con puntos ámbar
  b.box(-.9, -.55, .8, 1.02, -L - .05, -L + .05, LAMP); b.box(.55, .9, .8, 1.02, -L - .05, -L + .05, LAMP);
  b.box(-.5, .5, .72, 1.25, -L - .05, -L + .05, DARK); b.box(-.4, .4, .9, .94, -L - .07, -L - .04, SILVER); b.box(-.4, .4, 1.04, 1.08, -L - .07, -L - .04, SILVER);
  b.box(-W - .03, W + .03, .4, .62, -L - .14, -L + .05, DARK);               // parachoques
  b.box(-.28, .28, 1.4, 1.56, -L - .06, -L + .04, GOLD2);                    // emblema
  // trasero: luna, luces y matrícula
  b.box(-W + .15, W - .15, 1.85, 2.4, L - .06, L + .04, GLASS2);
  b.box(-W + .05, -.75, .8, 1.15, L - .05, L + .05, RED); b.box(.75, W - .05, .8, 1.15, L - .05, L + .05, RED);
  b.box(-.35, .35, .72, 1.0, L - .05, L + .05, SILVER); b.box(-W - .03, W + .03, .4, .62, L - .05, L + .14, DARK);
  return b.build(THREE);
}
// Rueda: prisma de 12 lados, tiras oscuras y llanta dorada/plata. Eje en X.
export function wheelGeo(R = .56, w = .17) {
  const b = new Builder(), N = 12, pt = (x, a, r) => [x, Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, tire = i & 1 ? 0x1b1d23 : 0x2d3039, hub = i & 1 ? GOLD : SILVER;
    b.quad(pt(-w, a0, R), pt(w, a0, R), pt(w, a1, R), pt(-w, a1, R), tire);
    b.tri(pt(w, 0, 0), pt(w + .002, a0, R * .55), pt(w + .002, a1, R * .55), hub); b.tri(pt(-w, 0, 0), pt(-w - .002, a1, R * .55), pt(-w - .002, a0, R * .55), hub);
    b.quad(pt(w, a0, R * .55), pt(w, a0, R), pt(w, a1, R), pt(w, a1, R * .55), tire); b.quad(pt(-w, a1, R * .55), pt(-w, a1, R), pt(-w, a0, R), pt(-w, a0, R * .55), tire);
  }
  return b.build(THREE);
}

export function createBus(world, { easy = false } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
  const bg = bodyGeo(), wg = wheelGeo(R), shG = new THREE.CircleGeometry(.5, 16);
  const body = new THREE.Mesh(bg, vm), blob = new THREE.Mesh(shG, sm), wheels = [], steerers = [];
  for (const [x, z, front] of [[-WX, WZF, 1], [WX, WZF, 1], [-WX, WZR, 0], [WX, WZR, 0]]) {
    const w = new THREE.Mesh(wg, wm); w.frustumCulled = false; wheels.push(w);
    if (front) { const g = new THREE.Group(); g.position.set(x, R, z); g.add(w); root.add(g); steerers.push(g); } else { w.position.set(x, R, z); root.add(w); }
  }
  blob.rotation.x = -Math.PI / 2; blob.scale.set(2.5, 7.6, 1); blob.position.y = .03; blob.renderOrder = 1; body.frustumCulled = blob.frustumCulled = false;
  lean.add(body); root.add(blob);
  return createVehicle(world, {
    easy, HW: BUS.HW, HT, R, vRoad: 9.5, vOff: 7, vRoadEasy: 7, vOffEasy: 5.5, accRoad: 4.2, accOff: 3.5, steer: 1.45, vRef: 9.5, leanK: .012, leanMax: .04, leanCalm: .02,
    launchK: 0, launchMax: 0, susK: 0, seatBack: -2.45, seatUp: .5, seatSide: -.45,
    model: { root, lean, wheels, steerers, blob, dispose() { bg.dispose(); wg.dispose(); shG.dispose(); vm.dispose(); wm.dispose(); sm.dispose(); } },
  });
}
