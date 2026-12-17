// Bici BMX de la ciudad (V-11 parte 3, 🚲): cuadro carbón con detalles de neón cian y dorado, ruedas finas con llanta de neón, manillar alto y pedales que giran.
// Mira hacia -Z (yaw 0 = norte). Más lenta que la moto, pero casi igual de rápida por tierra y camino (ideal para el parque). Con el botón de saltar: bote (casi 1,5 bloques);
// en el aire, otro toque = giro con chispas (si cae después del giro entero: v.trickEv = 1 y build.js da unas monedas). Las rampas del parque la lanzan como al jeep (launchK).
// Piezas con part()/merge() (tubos inclinados); 4 llamadas de dibujo (cuadro, 2 ruedas, pedales... + sombra). La conducción está en vehicle.js.
import * as THREE from '../vendor/three/three.module.js';
import { part, merge, BOX } from './vox.js';
import { createVehicle } from './vehicle.js';
import { wheelGeo } from './kart.js';

const HW = .34, HT = 1.25, R = .34, WB = .64; // medio ancho de choque, alto de choque, radio de rueda, medio largo entre ejes
const FRAME = 0x1d1f27, FRAME2 = 0x2c303c, CYAN = 0x38e8ff, GOLD = 0xe0a41a, GOLD2 = 0xffd23f, SILVER = 0xd9dee6, GREY = 0x9aa3b0, RED = 0xe0403a, GRIP = 0x0d0e13;
export const BIKE_HOP = 8.1, TRICK_T = .55;

const ZP = new THREE.Vector3(0, 0, 1);
function tube(x0, y0, z0, x1, y1, z1, th, color) { // caja alargada entre dos puntos (el color ya viene horneado; se gira después)
  const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), len = d.length(), g = part(BOX, 0, 0, 0, color, { sx: th, sy: th, sz: len });
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ZP, d.normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g;
}
function frameGeo() {
  const T = [], hd = [0, .86, -.46], bb = [0, .34, .12], st = [0, .84, .2], axF = [0, R, -WB], axR = [0, R, WB];
  T.push(tube(...hd, ...st, .06, FRAME));                          // tubo superior
  T.push(tube(hd[0], hd[1] - .04, hd[2], ...bb, .075, FRAME2));    // tubo diagonal (más gordo)
  T.push(tube(...bb, ...st, .06, FRAME));                          // tubo del sillín
  T.push(part(BOX, 0, .65, -.33, GOLD, { sx: .07, sy: .06, sz: .22 })); // pegatina dorada en el tubo superior
  for (const sx of [-1, 1]) {
    T.push(tube(sx * .06, .86, -.47, sx * .06, R, -WB, .045, CYAN));            // horquilla de neón
    T.push(tube(...bb, sx * .07, R, WB, .04, FRAME));                           // vainas inferiores
    T.push(tube(sx * .02, .8, .2, sx * .07, R, WB, .04, FRAME));                // vainas superiores
    T.push(part(BOX, sx * .31, 1.12, -.48, GRIP, { sx: .16, sy: .06, sz: .06 })); // puños
    T.push(part(BOX, sx * .38, 1.12, -.48, CYAN, { sx: .035, sy: .08, sz: .08 })); // tapones neón
    T.push(tube(sx * .22, .96, -.47, sx * .3, 1.12, -.48, .035, SILVER));        // montantes del manillar (en V)
    T.push(part(BOX, sx * .075, R, WB, GREY, { sx: .03, sy: .07, sz: .07 }));    // tuercas del eje trasero
    T.push(part(BOX, sx * .075, R, -WB, GREY, { sx: .03, sy: .07, sz: .07 }));
  }
  T.push(part(BOX, 0, 1.12, -.48, FRAME2, { sx: .54, sy: .045, sz: .045 }));    // barra del manillar
  T.push(part(BOX, 0, .98, -.47, SILVER, { sx: .04, sy: .1, sz: .045 }));       // potencia
  T.push(part(BOX, 0, .92, -.465, FRAME2, { sx: .07, sy: .14, sz: .08 }));      // dirección
  T.push(part(BOX, 0, .86, .21, FRAME2, { sx: .06, sy: .16, sz: .06 }));        // tija
  T.push(part(BOX, 0, .95, .24, GRIP, { sx: .2, sy: .09, sz: .38 }), part(BOX, 0, .995, .1, GRIP, { sx: .12, sy: .05, sz: .14 }), part(BOX, 0, .99, .32, CYAN, { sx: .06, sy: .03, sz: .2 })); // sillín con raya neón
  T.push(part(BOX, 0, .56, WB + .06, RED, { sx: .05, sy: .04, sz: .05 }));      // reflectante trasero
  T.push(part(BOX, 0, .34, .12, SILVER, { sx: .16, sy: .1, sz: .1 }));          // caja del pedalier
  T.push(part(BOX, .11, .34, .12, GOLD2, { sx: .02, sy: .08, sz: .22 }));       // plato dorado (cadena)
  return merge(T);
}
function crankGeo() { // bielas y pedales (centrados en el pedalier; giran con la rueda)
  return merge([part(BOX, .08, 0, 0, SILVER, { sx: .035, sy: .26, sz: .04 }), part(BOX, -.08, 0, 0, SILVER, { sx: .035, sy: .26, sz: .04 }),
    part(BOX, .12, .14, 0, CYAN, { sx: .1, sy: .03, sz: .09 }), part(BOX, -.12, -.14, 0, CYAN, { sx: .1, sy: .03, sz: .09 })]);
}

export function createBike(world, { easy = false } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
  const fg = frameGeo(), cg = crankGeo(), wg = wheelGeo(R, .035, CYAN, 0x394052, 0x15161c, 0x23252d, 12), shG = new THREE.CircleGeometry(.5, 14);
  const body = new THREE.Mesh(fg, vm), wF = new THREE.Mesh(wg, wm), wR = new THREE.Mesh(wg, wm), crank = new THREE.Mesh(cg, vm), blob = new THREE.Mesh(shG, sm);
  wF.position.set(0, R, -WB); wR.position.set(0, R, WB); crank.position.set(0, .34, .12); blob.rotation.x = -Math.PI / 2; blob.scale.set(.6, 1.7, 1); blob.position.y = .03; blob.renderOrder = 1;
  for (const o of [body, wF, wR, crank, blob]) o.frustumCulled = false;
  lean.add(body, wF, wR, crank); root.add(blob);
  const m = createVehicle(world, {
    easy, HW, HT, R, vRoad: 9, vOff: 7.6, vRoadEasy: 7, vOffEasy: 6, accRoad: 8, accOff: 7, steer: 3.1, vRef: 9, leanK: .06, leanMax: .55, leanCalm: .15,
    launchK: .8, launchMax: 8.5, susK: .12, seatBack: .2, seatUp: .3, seatSide: 0,
    model: { root, lean, wheels: [wF, wR, crank], blob, dispose() { fg.dispose(); cg.dispose(); wg.dispose(); shG.dispose(); vm.dispose(); wm.dispose(); sm.dispose(); } },
  });
  // Bote y truco: m.act() (botón de saltar). Suelo = bote; aire = giro. Al caer tras el giro entero, m.trickEv = 1 (build.js lo lee y lo pone a 0).
  m.trickT = 0; m.tricking = false; m.trickEv = 0; m.tricks = 0; m.hops = 0; m.spinA = 0;
  m.act = () => {
    if (m.onGround) { if (m.hop(BIKE_HOP)) { m.hops++; return 1; } return 0; }
    if (!m.tricking && m.air > .08) { m.tricking = true; m.trickT = TRICK_T; m.spinA = 0; return 2; }
    return 0;
  };
  const base = m.update;
  m.update = (dt, mv, turn = 0) => {
    const was = m.onGround;
    if (m.tricking && m.trickT > 0) { m.trickT = Math.max(0, m.trickT - dt); m.spinA = (1 - m.trickT / TRICK_T) * Math.PI * 2; m.spinV = m.spinA; }
    base(dt, mv, turn);
    if (!was && m.onGround) { // aterriza
      if (m.tricking && m.trickT <= .06) { m.trickEv = 1; m.tricks++; }
      m.tricking = false; m.trickT = 0; m.spinA = m.spinV = 0; m._pose();
    }
  };
  const place = m.place; m.place = (...a) => { m.tricking = false; m.trickT = 0; m.spinA = 0; place(...a); };
  return m;
}
