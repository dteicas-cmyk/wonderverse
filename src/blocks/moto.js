// Moto de la ciudad (Noche C-2): diseño propio, de cajas con color por vértice. 4 llamadas de dibujo (cuerpo, 2 ruedas, sombra).
// Mira hacia -Z (yaw 0 = norte), igual que el personaje. La conducción y la física sencilla (nunca hace daño, rebota suave) están en vehicle.js.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { createVehicle } from './vehicle.js';

const HW = .42, HT = 1.25, R = .36, WB = .66; // medio ancho, alto de la caja de choque, radio de rueda, medio largo entre ruedas
const ORANGE = 0xff7a1a, ORANGE2 = 0xffa24d, DARK = 0x2c2f38, GREY = 0x9aa3b0, SILVER = 0xd9dee6, CREAM = 0xfff1c9, RED = 0xe0403a, BLUE = 0x3d8bff;

function bodyGeo() {
  const b = new Builder();
  b.box(-.15, .15, .3, .62, -.32, .34, DARK);          // motor
  b.box(-.155, .155, .34, .44, -.2, .2, GREY);         // tapa del motor
  b.box(-.19, .19, .62, .92, -.46, .1, ORANGE);        // depósito
  b.box(-.195, .195, .78, .84, -.46, .1, CREAM);       // franja
  b.box(-.17, .17, .62, .78, .08, .78, DARK);          // asiento
  b.box(-.15, .15, .78, .84, .12, .72, 0x4a4e5c);      // tapizado
  b.box(-.16, .16, .62, .82, .66, .98, ORANGE);        // colín trasero
  b.box(-.1, .1, .66, .76, .96, 1.04, RED);            // luz trasera
  b.box(-.2, .2, .4, .46, .72, 1.08, DARK);            // guardabarros trasero
  b.box(.19, .27, .3, .4, .1, .86, SILVER);            // escape
  b.box(.2, .26, .4, .46, .08, .16, GREY);
  // horquilla delantera en escalones (de la rueda al manillar) y guardabarros
  b.box(-.14, .14, .42, .52, -.76, -.66, GREY); b.box(-.14, .14, .5, .66, -.74, -.62, SILVER); b.box(-.14, .14, .64, .8, -.68, -.57, SILVER); b.box(-.14, .14, .78, .94, -.62, -.52, SILVER);
  b.box(-.19, .19, .62, .7, -.98, -.46, ORANGE2);      // guardabarros delantero
  b.box(-.42, .42, .96, 1.03, -.66, -.55, DARK);       // manillar
  b.box(-.5, -.4, .94, 1.05, -.68, -.53, BLUE); b.box(.4, .5, .94, 1.05, -.68, -.53, BLUE); // puños
  b.box(-.14, .14, .8, .98, -.84, -.68, ORANGE);       // carenado
  b.box(-.1, .1, .84, .94, -.9, -.84, 0xfff7b0);       // faro
  b.box(-.46, -.36, 1.0, 1.1, -.7, -.62, SILVER); b.box(.36, .46, 1.0, 1.1, -.7, -.62, SILVER); // espejos
  return b.build(THREE);
}
// Rueda: prisma de 10 lados con tiras alternas (así se nota que gira) y tapas con radios de dos colores. Eje en X.
function wheelGeo() {
  const b = new Builder(), N = 10, w = .09, pt = (x, a, r) => [x, Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, tire = i & 1 ? 0x24262c : 0x3b3e48, hub = i & 1 ? SILVER : RED;
    b.quad(pt(-w, a0, R), pt(w, a0, R), pt(w, a1, R), pt(-w, a1, R), tire);
    b.tri(pt(w, 0, 0), pt(w + .002, a0, R * .62), pt(w + .002, a1, R * .62), hub); b.tri(pt(-w, 0, 0), pt(-w - .002, a1, R * .62), pt(-w - .002, a0, R * .62), hub);
    b.quad(pt(w, a0, R * .62), pt(w, a0, R), pt(w, a1, R), pt(w, a1, R * .62), tire); b.quad(pt(-w, a1, R * .62), pt(-w, a1, R), pt(-w, a0, R), pt(-w, a0, R * .62), tire);
  }
  return b.build(THREE);
}

export function createMoto(world, { easy = false } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
  const bg = bodyGeo(), wg = wheelGeo(), shG = new THREE.CircleGeometry(.5, 14);
  const body = new THREE.Mesh(bg, vm), wF = new THREE.Mesh(wg, wm), wR = new THREE.Mesh(wg, wm), blob = new THREE.Mesh(shG, sm);
  wF.position.set(0, R, -WB); wR.position.set(0, R, WB); blob.rotation.x = -Math.PI / 2; blob.scale.set(.7, 1.9, 1); blob.position.y = .03; blob.renderOrder = 1;
  for (const m of [body, wF, wR, blob]) m.frustumCulled = false;
  lean.add(body, wF, wR); root.add(blob);
  return createVehicle(world, {
    easy, HW, HT, R, vRoad: 15, vOff: 7, vRoadEasy: 9, vOffEasy: 5, accRoad: 11, accOff: 6, steer: 2.5, vRef: 15, leanK: .04, leanMax: .45, leanCalm: .12,
    launchK: 0, launchMax: 0, susK: 0, seatBack: .22, seatUp: .27, seatSide: 0,
    model: { root, lean, wheels: [wF, wR], blob, dispose() { bg.dispose(); wg.dispose(); shG.dispose(); vm.dispose(); wm.dispose(); sm.dispose(); } },
  });
}
