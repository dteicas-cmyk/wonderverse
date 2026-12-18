// Excavadora de la ciudad (V-5, evento del camión de piedras): diseño propio (amarilla, cabina con cristal, orugas, brazo con pala).
// Mira hacia -Z (yaw 0 = norte). Lenta y robusta: va por el suelo, no vuela ni salta. La conducción está en vehicle.js.
// El brazo (pluma, brazo y pala) es una cadena de grupos; v.scoop() lanza un balanceo de ~0,7 s; v.bucket(out) da dónde está la pala.
// 5 llamadas de dibujo (casco, orugas, pluma, brazo+pala, sombra).
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { createVehicle } from './vehicle.js';

const HW0 = 1.35, HT0 = 2.8; // medio ancho de choque y alto de choque (cabina)
const YEL = 0xffc61a, YEL2 = 0xffdf5c, YEL3 = 0xd89a00, DARK = 0x2c2f38, GREY = 0x6d7482, SILVER = 0xd9dee6, GLASS = 0xbfe6ff, RED = 0xe0403a, ORANGE = 0xff8a1f, LAMP = 0xfff7b0;
const LB = 2.5, LS = 2.1, BUCKET_D = 3.9; // largo de pluma y de brazo; distancia de la pala al centro con el brazo a medio

// Casco: orugas aparte; plataforma giratoria, contrapeso, cabina y soportes del brazo.
function hullGeo() {
  const b = new Builder();
  b.box(-.85, .85, .7, 1.05, -1.5, 1.6, GREY);          // chasis entre orugas
  b.box(-1.2, 1.2, 1.05, 1.5, -1.2, 1.9, YEL);          // plataforma
  b.box(-1.2, 1.2, 1.5, 1.6, -1.2, 1.9, YEL3);          // tapa oscura
  b.box(-1.15, 1.15, 1.1, 1.95, .9, 2.1, YEL2);         // motor y contrapeso
  b.box(-1.15, 1.15, 1.3, 1.5, 2.05, 2.2, DARK);        // franja trasera
  for (const sx of [-1, 1]) b.box(sx < 0 ? -1.0 : .55, sx < 0 ? -.55 : 1.0, 1.95, 2.0, 1.2, 1.9, DARK); // rejilla del motor
  // cabina (a la izquierda), con cristales
  b.box(-1.15, -.05, 1.6, 3.0, -.7, .5, DARK);          // armazón
  b.box(-1.1, -.1, 2.9, 3.05, -.75, .55, YEL);          // techo
  b.box(-1.12, -.08, 1.75, 2.85, -.72, -.66, GLASS);    // cristal delantero
  b.box(-1.19, -1.15, 1.75, 2.85, -.6, .42, GLASS);     // cristal izquierdo
  b.box(-.08, -.04, 1.75, 2.85, -.6, .42, GLASS);       // cristal derecho
  b.box(-.82, -.38, 1.6, 2.0, -.2, .3, ORANGE);         // asiento
  b.box(-.7, -.5, 2.3, 2.45, .6, .8, RED);              // luz de aviso
  b.box(-1.05, -.2, 3.05, 3.15, -.4, .2, RED);          // baliza en el techo
  // soportes del pivote del brazo
  b.box(.1, 1.0, 1.5, 1.95, -1.15, -.55, YEL3);
  b.box(.25, .35, 1.5, 1.2, -1.2, -.5, DARK);
  b.box(.35, .85, .95, 1.1, -1.22, -1.1, DARK);         // luces delanteras
  for (const x of [.5, .8]) b.box(x - .08, x + .08, 1.1, 1.3, -1.25, -1.2, LAMP);
  return b.build(THREE);
}
// Oruga: tira oscura con rodillos grises y tacos amarillos.
function trackGeo(sx) {
  const b = new Builder(), x0 = sx < 0 ? -1.55 : .95, x1 = x0 + .6;
  b.box(x0, x1, .05, .85, -1.7, 1.7, DARK);
  b.box(x0 + .02, x1 - .02, .2, .7, -1.82, -1.6, DARK); b.box(x0 + .02, x1 - .02, .2, .7, 1.6, 1.82, DARK);
  b.box(x0 + .08, x1 - .08, .35, .55, -1.5, 1.5, GREY);
  for (let i = 0; i < 7; i++) b.box(x0 - .02, x1 + .02, .02 + (i & 1) * .02, .1, -1.6 + i * .5, -1.4 + i * .5, i & 1 ? DARK : GREY); // tacos de la tira
  b.box(sx < 0 ? x0 - .04 : x1, sx < 0 ? x0 : x1 + .04, .55, .72, -1.5, 1.5, YEL); // faldón amarillo
  return b.build(THREE);
}
function boomGeo() { // pluma: de (0,0,0) hacia -Z, con codo arriba
  const b = new Builder();
  b.box(-.2, .2, -.22, .3, -LB, 0, YEL); b.box(-.22, .22, .3, .4, -LB * .9, -.2, YEL3);
  b.box(-.3, .3, -.3, .35, -.25, .25, DARK);
  b.box(-.06, .06, -.55, -.2, -LB * .6, -LB * .6 + .12, SILVER); // cilindro hidráulico
  return b.build(THREE);
}
function stickGeo() { // brazo: de (0,0,0) hacia -Z
  const b = new Builder();
  b.box(-.17, .17, -.16, .22, -LS, 0, YEL2); b.box(-.26, .26, -.24, .26, -.2, .2, DARK);
  b.box(-.05, .05, .24, .42, -LS * .75, -.3, SILVER);
  return b.build(THREE);
}
function bucketGeo() { // pala: cuchara con dientes, boca hacia delante y abajo
  const b = new Builder();
  b.box(-.62, .62, -.55, -.4, -.9, .05, DARK);          // fondo
  b.box(-.62, -.5, -.55, .1, -.9, .05, YEL3); b.box(.5, .62, -.55, .1, -.9, .05, YEL3); // laterales
  b.box(-.6, .6, -.1, .1, -.1, .05, YEL3);              // respaldo
  b.box(-.6, .6, -.55, -.35, -1.0, -.88, YEL);          // labio
  for (let i = 0; i < 5; i++) { const x = -.5 + i * .25; b.box(x - .06, x + .06, -.62, -.4, -1.2, -1.0, SILVER); } // dientes
  b.box(-.2, .2, -.2, .15, -.2, .15, DARK);             // unión
  return b.build(THREE);
}

// scale < 1 = la mini excavadora de la mina (tanda 5): mismo dibujo más pequeño (cabe por los pasillos de 3 de ancho); la pala llega más cerca (v.reach).
export function createDigger(world, { easy = false, scale = 1 } = {}) {
  const HW = HW0 * scale, HT = HT0 * scale, K = scale;
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
  const gs = [hullGeo(), trackGeo(-1), trackGeo(1), boomGeo(), stickGeo(), bucketGeo()], shG = new THREE.CircleGeometry(.5, 16);
  const mk = g => { const m = new THREE.Mesh(g, vm); m.frustumCulled = false; return m; };
  const hull = mk(gs[0]), blob = new THREE.Mesh(shG, sm), trackL = mk(gs[1]), trackR = mk(gs[2]);
  lean.add(hull, trackL, trackR); lean.scale.setScalar(K);
  const boomG = new THREE.Group(), stickG = new THREE.Group(), bucketG = new THREE.Group();
  boomG.position.set(.55, 1.55, -1.1); boomG.add(mk(gs[3])); lean.add(boomG);
  stickG.position.set(0, .15, -LB); stickG.add(mk(gs[4])); boomG.add(stickG);
  bucketG.position.set(0, 0, -LS); bucketG.add(mk(gs[5])); stickG.add(bucketG);
  blob.rotation.x = -Math.PI / 2; blob.scale.set(3.6 * K, 4.4 * K, 1); blob.position.y = .03; blob.renderOrder = 1; blob.frustumCulled = false; root.add(blob);
  // Poses del brazo: pluma / brazo / pala (rotación en X; positivo sube la punta). Reposo: pluma alta y pala recogida; cavando: baja y se extiende.
  const REST = [.45, -.95, -.5], DIG = [-.15, -.35, -1.15];
  const v = createVehicle(world, {
    easy, HW, HT, R: .8 * K, vRoad: 4.4, vOff: 4, vRoadEasy: 3.4, vOffEasy: 3.1, accRoad: 3, accOff: 3, steer: 1.25, vRef: 4.4, leanK: 0, leanMax: 0, leanCalm: 0,
    launchK: 0, launchMax: 0, susK: 0, seatBack: -.6 * K, seatUp: 1.85 * K, seatSide: .33 * K,
    model: { root, lean, wheels: [], steerers: [], blob, dispose() { for (const g of gs) g.dispose(); shG.dispose(); vm.dispose(); sm.dispose(); } },
  });
  v.scoopT = 0; v.armT = 99; v.armPose = 0;
  v.scoop = () => { v.armT = 0; }; // un balanceo del brazo
  v.scooping = () => v.armT < .7;
  // dónde está la pala (en el mundo), delante del centro
  v.reach = K; v.bucket = (out, d = BUCKET_D * K) => { out.x = v.x - Math.sin(v.yaw) * d; out.z = v.z - Math.cos(v.yaw) * d; return out; };
  const upd = v.update, pose = v._pose;
  v._pose = () => {
    pose();
    let k = 0; if (v.armT < .7) { const s = v.armT / .7; k = Math.sin(Math.PI * Math.min(1, s)); k = k * k * (3 - 2 * k) * (.7 + .3 * Math.sin(s * Math.PI)); }
    v.armPose = k;
    boomG.rotation.x = REST[0] + (DIG[0] - REST[0]) * k; stickG.rotation.x = REST[1] + (DIG[1] - REST[1]) * k; bucketG.rotation.x = REST[2] + (DIG[2] - REST[2]) * k;
  };
  v.update = (dt, mv, turn) => { v.armT += dt; upd(dt, mv, turn); };
  v._pose();
  return v;
}
