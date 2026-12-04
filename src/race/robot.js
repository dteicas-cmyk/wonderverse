// Robotito: cuerpo redondeado, visor ancho con dos ojos brillantes, antena con bolita y hélice, brazos y piernas cortos.
// Diseño propio. Mira hacia -Z. Color principal elegible; secundario blanco/gris.
import { mergeGeos } from './geo.js';

export const COLORS = [
  { id: 'rojo', hex: 0xf24848 }, { id: 'azul', hex: 0x3d8bff }, { id: 'verde', hex: 0x3ec95f },
  { id: 'amarillo', hex: 0xffd23f }, { id: 'naranja', hex: 0xff8a3d }, { id: 'morado', hex: 0xa75bff },
];
const css = h => '#' + h.toString(16).padStart(6, '0');
export const colorCss = css;

export function createRobot(THREE, hex = 0x3d8bff) {
  const root = new THREE.Group(), pivot = new THREE.Group(); root.add(pivot);
  const geos = [], mats = [];
  const lam = o => { const m = new THREE.MeshLambertMaterial(o); mats.push(m); return m; };
  const mMain = lam({ color: hex }), mAcc = lam({ color: hex }), mWhite = lam({ color: 0xf4f6fb }), mVC = lam({ vertexColors: true });
  const mVisor = lam({ color: 0x1b2145, emissive: 0x0a1030 });
  const mEye = new THREE.MeshBasicMaterial({ vertexColors: true }); mats.push(mEye);
  const G = (g) => (geos.push(g), g);
  const mesh = (g, m, parent = pivot) => { const o = new THREE.Mesh(G(g), m); parent.add(o); return o; };

  // Cuerpo: cápsula gruesa (redonda y algo cuadradita)
  const body = mesh(new THREE.CapsuleGeometry(.5, .2, 6, 18), mMain); body.position.y = .98; body.scale.set(1.08, 1, .92);
  // Visor ancho oscuro con dos ojos brillantes
  const visor = mesh(new THREE.CapsuleGeometry(.2, .5, 4, 14), mVisor); visor.rotation.z = Math.PI / 2; visor.position.set(0, 1.08, -.37); visor.scale.set(1, 1, .55);
  const eyes = mesh(mergeGeos(THREE, [-1, 1].map(s => ({ g: new THREE.SphereGeometry(.085, 12, 8), pos: [s * .19, 1.09, -.485], scl: [1, 1.5, .45], c: 0x7ff6ff }))), mEye); // MeshBasic: brillan solos
  const shine = mesh(mergeGeos(THREE, [-1, 1].map(s => ({ g: new THREE.SphereGeometry(.03, 8, 6), pos: [s * .19 + .02, 1.14, -.5], c: 0xffffff }))), mEye);
  // Barriguita blanca con botón
  mesh(mergeGeos(THREE, [{ g: new THREE.SphereGeometry(.2, 14, 10), pos: [0, .68, -.4], scl: [1.1, .8, .3], c: 0xf4f6fb }, { g: new THREE.SphereGeometry(.06, 10, 8), pos: [0, .68, -.46], scl: [1, 1, .5], c: 0xffd23f }]), mVC);
  // Mochila en la espalda (se ve al correr, de espaldas): caja blanca con luz
  mesh(mergeGeos(THREE, [{ g: new THREE.BoxGeometry(.5, .52, .2), pos: [0, .98, .52], c: 0xf4f6fb }, { g: new THREE.BoxGeometry(.3, .08, .05), pos: [0, 1.12, .64], c: 0x45e6ff }, { g: new THREE.BoxGeometry(.3, .08, .05), pos: [0, .92, .64], c: 0xff5fa0 }, { g: new THREE.CylinderGeometry(.09, .12, .1, 10), pos: [-.13, .66, .52], c: 0x8d96aa }, { g: new THREE.CylinderGeometry(.09, .12, .1, 10), pos: [.13, .66, .52], c: 0x8d96aa }]), mVC);
  // Orejitas laterales
  const pods = mesh(mergeGeos(THREE, [-1, 1].map(s => ({ g: new THREE.CylinderGeometry(.17, .17, .14, 14), pos: [s * .57, .98, 0], rot: [0, 0, Math.PI / 2], c: 0xffffff }))), mAcc);
  // Brazos (pivote en el hombro) y piernas (pivote en la cadera)
  const limb = (parts, x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); pivot.add(g); mesh(mergeGeos(THREE, parts), mVC, g); return g; };
  const arm = s => limb([{ g: new THREE.CapsuleGeometry(.085, .22, 4, 8), pos: [0, -.17, 0], c: 0xf4f6fb }, { g: new THREE.SphereGeometry(.12, 10, 8), pos: [0, -.37, 0], c: 0xc9cfe0 }], s * .6, .82);
  const leg = s => limb([{ g: new THREE.CapsuleGeometry(.1, .1, 4, 8), pos: [0, -.12, 0], c: 0x8d96aa }, { g: new THREE.SphereGeometry(.16, 12, 8), pos: [0, -.33, -.07], scl: [1, .62, 1.45], c: 0xf4f6fb }], s * .24, .45);
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  // Antena con bolita y hélice diminuta
  mesh(mergeGeos(THREE, [{ g: new THREE.CylinderGeometry(.028, .035, .3, 8), pos: [0, 1.68, 0], c: 0x8d96aa }, { g: new THREE.SphereGeometry(.095, 12, 8), pos: [0, 1.87, 0], c: 0xffd23f }]), mVC);
  const prop = new THREE.Group(); prop.position.y = 1.99; pivot.add(prop);
  mesh(mergeGeos(THREE, [{ g: new THREE.BoxGeometry(.34, .016, .06), c: 0xffffff }, { g: new THREE.BoxGeometry(.06, .016, .34), c: 0xffffff }]), mVC, prop);
  root.scale.setScalar(.9);

  const API = { root, pivot, phase: 0, t: 0, blink: 2, landT: 0, spin: 0, spinning: false, mode: 'idle', speed: 0, vy: 0, color: hex };
  API.setColor = c => { API.color = c; mMain.color.setHex(c); mAcc.color.setHex(c).multiplyScalar(.7); };
  API.setColor(hex);
  API.land = () => { API.landT = 1; };
  API.jumpSquash = () => { API.landT = -1; };       // estirarse al saltar
  // Un fotograma de animación. mode: idle | run | air | spin | float
  API.update = (dt, mode, speed = 0, vy = 0) => {
    API.t += dt; const t = API.t; API.mode = mode;
    prop.rotation.y += dt * (mode === 'run' ? 22 : 14);
    if (API.landT > 0) API.landT = Math.max(0, API.landT - dt * 5); else if (API.landT < 0) API.landT = Math.min(0, API.landT + dt * 5);
    const sq = API.landT; // >0 aplastado al caer, <0 estirado al saltar
    let ax = 0, az = 0, lx = 0, bounce = 0, lean = 0, sy = 1;
    if (mode === 'run') {
      API.phase += dt * (7 + speed * .75); const s = Math.sin(API.phase);
      lx = s * .95; ax = -s * .85; bounce = Math.abs(Math.cos(API.phase)) * .11; lean = -.1 - speed * .012; az = .12;
    } else if (mode === 'air') {
      lx = .55; legR.rotation.x = -.5; ax = -2.3; az = .5; lean = -.08; sy = 1 + Math.max(-.08, Math.min(.14, vy * .012));
    } else if (mode === 'spin') {
      ax = -2.7; az = .35; bounce = Math.abs(Math.sin(t * 7)) * .35; lx = Math.sin(t * 14) * .5;
    } else if (mode === 'float') {
      ax = -1.2 + Math.sin(t * 2) * .2; az = .6; lx = Math.sin(t * 3) * .3; bounce = Math.sin(t * 2.4) * .05;
    } else { // idle: respira, mueve los brazos y parpadea
      ax = Math.sin(t * 1.6) * .1; az = .1 + Math.sin(t * 1.6) * .04; sy = 1 + Math.sin(t * 2.2) * .015;
    }
    armL.rotation.x = ax; armR.rotation.x = mode === 'run' ? -ax : ax; armL.rotation.z = az; armR.rotation.z = -az;
    legL.rotation.x = lx; legR.rotation.x = mode === 'air' ? -.5 : -lx;
    pivot.position.y = bounce; pivot.rotation.x = lean;
    pivot.scale.set(1 + sq * .1 - (sy - 1) * .5, sy - sq * .2, 1 + sq * .1 - (sy - 1) * .5);
    // Giro de contento: el cuerpo entero da vueltas
    if (mode === 'spin') { API.spin += dt * 9; root.rotation.y = API.spin; } else if (API.spin) { API.spin = 0; root.rotation.y = 0; }
    // Parpadeo
    API.blink -= dt; const b = API.blink < .1 && API.blink > 0 ? .12 : 1; eyes.scale.y = shine.scale.y = b; if (API.blink <= -.01) API.blink = 2 + Math.random() * 3;
  };
  API.dispose = () => { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); };
  return API;
}
