// Jeep de la ciudad (Noche C-3): diseño propio (verde oliva, barra antivuelco, ruedas gordas y rueda de repuesto), de cajas con color por vértice.
// Mira hacia -Z (yaw 0 = norte). Más alto y más grande que la moto (cabe justo por la puerta del garaje: menos de 2 bloques de alto).
// 8 llamadas de dibujo (carrocería, 4 ruedas, repuesto, sombra). Las ruedas de delante giran al torcer. La conducción está en vehicle.js.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { createVehicle } from './vehicle.js';

const HW = .85, HT = 1.6, R = .5, WX = .84, WZF = -1.0, WZR = .95; // medio ancho de choque, alto de choque, radio de rueda, posición de las ruedas
const OLIVE = 0x6f8f3c, OLIVE2 = 0x88aa4a, OLIVE3 = 0x4c6428, DARK = 0x2c2f38, GREY = 0x9aa3b0, SILVER = 0xd9dee6, CREAM = 0xfff1c9, RED = 0xe0403a, TAN = 0xc9a063, TAN2 = 0xa8803f, LAMP = 0xfff7b0, ORANGE = 0xff9a2e;

function bodyGeo() {
  const b = new Builder();
  b.box(-.55, .55, .3, .42, -1.4, 1.35, DARK);          // bajos
  b.box(-.68, .68, .4, .58, -1.55, 1.45, OLIVE3);       // chasis
  b.box(-.66, .66, .58, .98, -1.62, -.5, OLIVE);        // capó
  b.box(-.12, .12, .98, 1.0, -1.56, -.56, CREAM);       // franja del capó
  b.box(-.5, .5, .62, .9, -1.67, -1.62, DARK);          // parrilla
  b.box(-.3, .3, .74, .8, -1.68, -1.66, GREY); b.box(-.3, .3, .84, .88, -1.68, -1.66, GREY);
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -.66 : .4, x1 = sx < 0 ? -.4 : .66;
    b.box(x0, x1, .72, .92, -1.7, -1.62, LAMP);         // faros
    b.box(sx < 0 ? -.66 : .5, sx < 0 ? -.5 : .66, .62, .8, 1.45, 1.49, RED); // luces traseras
    const a = sx < 0 ? -.98 : .62, c = sx < 0 ? -.62 : .98;
    b.box(a, c, 1.02, 1.1, -1.55, -.45, OLIVE2);        // guardabarros delanteros
    b.box(a, c, 1.02, 1.1, .4, 1.5, OLIVE2);            // guardabarros traseros
    const s0 = sx < 0 ? -.76 : .62, s1 = sx < 0 ? -.62 : .76;
    b.box(s0, s1, .5, 1.04, -.5, 1.45, OLIVE);          // costado
    b.box(sx < 0 ? -.77 : .75, sx < 0 ? -.75 : .77, .74, .82, -.5, 1.4, CREAM); // raya del costado
    b.box(sx < 0 ? -.84 : .76, sx < 0 ? -.76 : .84, .36, .46, -.4, .6, DARK); // estribo
    b.box(sx < 0 ? -.58 : .08, sx < 0 ? -.08 : .58, .56, .68, .12, .74, TAN); // asiento
    b.box(sx < 0 ? -.56 : .1, sx < 0 ? -.1 : .56, .68, 1.22, .74, .88, TAN2); // respaldo
    b.box(sx < 0 ? -.72 : .62, sx < 0 ? -.62 : .72, 1.0, 1.9, .84, .94, DARK); // barra antivuelco: montantes
    b.box(sx < 0 ? -.76 : .62, sx < 0 ? -.62 : .76, 1.04, 1.5, -.58, -.5, DARK); // marco del parabrisas
    b.box(sx < 0 ? -.86 : .78, sx < 0 ? -.78 : .86, 1.18, 1.3, -.58, -.46, SILVER); // espejos
  }
  b.box(-.62, .62, .5, .6, -.5, 1.45, OLIVE3);          // suelo
  b.box(-.76, .76, .96, 1.04, 1.36, 1.46, OLIVE);       // panel trasero
  b.box(-.62, .62, .56, .94, -.56, -.36, DARK);         // salpicadero
  b.box(-.5, -.16, .9, .96, -.3, -.16, DARK); b.box(-.36, -.3, .7, .92, -.4, -.3, DARK); // volante
  b.box(-.7, .7, 1.82, 1.9, .84, .94, DARK);           // barra antivuelco: travesaño
  b.box(-.76, .76, 1.44, 1.5, -.58, -.5, DARK);        // parabrisas: travesaño
  b.box(-.2, .2, 1.9, 1.96 - .02, .84, .94, ORANGE);   // detalle naranja
  b.box(-.74, .74, .38, .5, -1.74, -1.52, GREY);       // paragolpes delantero
  b.box(-.74, .74, .38, .5, 1.44, 1.64, GREY);         // paragolpes trasero
  b.box(-.08, .08, .6, .92, 1.62, 1.7, DARK);          // soporte del repuesto
  return b.build(THREE);
}
// Rueda gorda: prisma de 12 lados con tiras alternas y tapas con llanta de dos colores. Eje en X.
function wheelGeo() {
  const b = new Builder(), N = 12, w = .15, pt = (x, a, r) => [x, Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, tire = i & 1 ? 0x1f2127 : 0x363943, hub = i & 1 ? OLIVE2 : SILVER;
    b.quad(pt(-w, a0, R), pt(w, a0, R), pt(w, a1, R), pt(-w, a1, R), tire);
    b.tri(pt(w, 0, 0), pt(w + .002, a0, R * .55), pt(w + .002, a1, R * .55), hub); b.tri(pt(-w, 0, 0), pt(-w - .002, a1, R * .55), pt(-w - .002, a0, R * .55), hub);
    b.quad(pt(w, a0, R * .55), pt(w, a0, R), pt(w, a1, R), pt(w, a1, R * .55), tire); b.quad(pt(-w, a1, R * .55), pt(-w, a1, R), pt(-w, a0, R), pt(-w, a0, R * .55), tire);
  }
  return b.build(THREE);
}

export function createJeep(world, { easy = false } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
  const bg = bodyGeo(), wg = wheelGeo(), shG = new THREE.CircleGeometry(.5, 16);
  const body = new THREE.Mesh(bg, vm), blob = new THREE.Mesh(shG, sm), wheels = [], steerers = [];
  for (const [x, z, front] of [[-WX, WZF, 1], [WX, WZF, 1], [-WX, WZR, 0], [WX, WZR, 0]]) {
    const w = new THREE.Mesh(wg, wm); w.frustumCulled = false; wheels.push(w);
    if (front) { const g = new THREE.Group(); g.position.set(x, R, z); g.add(w); root.add(g); steerers.push(g); } else { w.position.set(x, R, z); root.add(w); }
  }
  const spare = new THREE.Mesh(wg, wm); spare.scale.setScalar(.88); spare.rotation.y = Math.PI / 2; spare.position.set(0, .86, 1.8); spare.frustumCulled = false; lean.add(spare);
  blob.rotation.x = -Math.PI / 2; blob.scale.set(1.5, 3.7, 1); blob.position.y = .03; blob.renderOrder = 1; body.frustumCulled = blob.frustumCulled = false;
  lean.add(body); root.add(blob);
  return createVehicle(world, {
    easy, HW, HT, R, vRoad: 12, vOff: 11, vRoadEasy: 8, vOffEasy: 7, accRoad: 8, accOff: 8, steer: 2.0, vRef: 12, leanK: .02, leanMax: .1, leanCalm: .04,
    launchK: .7, launchMax: 8, susK: .3, seatBack: .38, seatUp: .12, seatSide: .33,
    model: { root, lean, wheels, steerers, blob, dispose() { bg.dispose(); wg.dispose(); shG.dispose(); vm.dispose(); wm.dispose(); sm.dispose(); } },
  });
}
