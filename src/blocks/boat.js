// Barca de la ciudad (Noche A-2): velero pequeño de diseño propio (casco azul con franja crema, banco, mástil y vela roja y blanca), de cajas con color
// por vértice. 4 llamadas de dibujo (casco, vela, estela, sombra). Mira hacia -Z (yaw 0 = norte). Misma interfaz que moto/jeep/helicóptero
// (x, y, z, yaw, speed, stepOff, sus, ev, place, hit, update, seat, canExit, dispose) para que build.js la trate igual.
// Solo navega sobre agua (bloque agua a la altura del lago): al llegar a la orilla o al muelle rebota suave, sin daño. Solo se baja junto a tierra o muelle.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { B } from './world.js';

const HW = .7, HT = 1.2;                // media caja de choque (cuadrada) y alto
const WATER_Y = 23, TOP_Y = 24;         // el agua llena el bloque y=23; el nivel de agua (y=24 - .12) es donde flota
const NAVY = 0x2f6fd0, NAVY2 = 0x2458a8, CREAM = 0xfff1c9, RED = 0xe23b3b, WHITE = 0xfafafa, WOOD = 0xc9944f, WOOD2 = 0xa8763a, DARK = 0x2c2f38, YEL = 0xffd23f;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hullGeo() {
  const b = new Builder();
  b.box(-.45, .45, -.05, .1, -1.0, 1.25, NAVY2);                 // quilla
  b.box(-.7, .7, .1, .42, -1.25, 1.4, NAVY);                      // casco
  b.box(-.5, .5, .1, .42, -1.62, -1.25, NAVY);                    // proa
  b.box(-.28, .28, .2, .46, -1.88, -1.62, NAVY);                  // punta de la proa
  b.box(-.74, .74, .38, .5, -1.3, 1.44, CREAM);                   // borde
  b.box(-.54, .54, .38, .5, -1.62, -1.3, CREAM); b.box(-.3, .3, .42, .52, -1.9, -1.6, CREAM);
  b.box(-.7, -.5, .5, .62, -1.3, 1.44, RED); b.box(.5, .7, .5, .62, -1.3, 1.44, RED); // franja roja de los costados
  b.box(-.62, .62, .42, .5, 1.4, 1.46, NAVY2);                    // popa
  b.box(-.62, .62, .16, .24, -1.2, 1.3, WOOD);                    // suelo de tablas
  b.box(-.62, .62, .24, .34, .35, .6, WOOD2);                     // banco
  b.box(-.62, .62, .24, .34, -.6, -.4, WOOD2);                    // banco de proa
  b.box(-.07, .07, .24, 3.4, -.5, -.36, WOOD2);                   // mástil
  b.box(-.1, .1, 3.3, 3.5, -.52, -.34, YEL);                      // remate del mástil
  b.box(-.05, .05, .3, .42, .9, 1.7, WOOD2);                      // timón (caña)
  b.box(-.05, .05, .0, .3, 1.38, 1.5, DARK);                      // pala del timón
  return b.build(THREE);
}
// Vela: dos triángulos (rojo y blanco) a cada lado del mástil, doble cara
function sailGeo() {
  const b = new Builder();
  b.tri([0, .75, -.28], [0, 3.2, -.28], [0, .75, -1.7], RED); b.tri([0, .75, -.28], [0, .75, -1.7], [0, 3.2, -.28], RED);
  b.tri([0, .75, -.22], [0, 3.0, -.22], [0, .75, 1.0], WHITE); b.tri([0, .75, -.22], [0, .75, 1.0], [0, 3.0, -.22], WHITE);
  b.box(-.03, .03, .66, .76, -.28, 1.0, WOOD2);                   // botavara
  return b.build(THREE);
}

export function createBoat(world, { easy = false, bounds = { x0: -130, z0: -150, x1: 340, z1: 280 } } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), sm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false });
  const hg = hullGeo(), sg = sailGeo(), wg = new THREE.RingGeometry(.55, .95, 24);
  const hull = new THREE.Mesh(hg, vm), sail = new THREE.Mesh(sg, sm), foam = new THREE.Mesh(wg, wm);
  foam.rotation.x = -Math.PI / 2; foam.scale.set(1, 1.7, 1); foam.position.y = .1; foam.renderOrder = 1;
  for (const o of [hull, sail, foam]) o.frustumCulled = false;
  lean.add(hull, sail); root.add(foam);
  lean.position.y = -.18; // el casco va un poco hundido en el agua

  const vMax = easy ? 4 : 6.5;
  const m = {
    root, easy, x: 0, y: TOP_Y, z: 0, yaw: 0, speed: 0, stepOff: 0, sus: 0, ev: 0, onGround: true, cool: 0, yawRate: 0, lean: 0, t: 0, ang: 0,
    // Solo se baja si hay tierra o muelle a menos de ~3 bloques en la dirección de salida (build.js usa canExit === false).
    get canExit() { return m._landNear(); },
    place(x, y, z, yaw) { m.x = x; m.y = TOP_Y; m.z = z; m.yaw = yaw; m.speed = 0; m.yawRate = 0; m.lean = 0; m._pose(); },
    _water(x, z) { return world.get(Math.floor(x), WATER_Y, Math.floor(z)) === B.WATER; },
    // true si la caja choca: bloque sólido a la altura del casco (muelle, orilla) o falta agua bajo alguna esquina.
    hit(x, y, z) {
      for (const [dx, dz] of [[0, 0], [-HW, -HW], [HW, -HW], [-HW, HW], [HW, HW], [0, -HW * 1.15], [0, HW * 1.15]]) {
        const fx = Math.floor(x + dx), fz = Math.floor(z + dz);
        if (world.get(fx, WATER_Y, fz) !== B.WATER || world.solidAt(fx, TOP_Y, fz) || world.solidAt(fx, TOP_Y + 1, fz)) return true;
      }
      return false;
    },
    _landNear() { // hay un sitio donde pararse (suelo con 2 de aire encima) a menos de 3,4 bloques
      for (let r = 1.2; r <= 3.4; r += .55) for (let a = 0; a < 8; a++) {
        const px = m.x + Math.cos(a * Math.PI / 4) * r, pz = m.z + Math.sin(a * Math.PI / 4) * r, fx = Math.floor(px), fz = Math.floor(pz);
        world.ensure(fx >> 4, fz >> 4);
        if (world.solidAt(fx, TOP_Y, fz) && !world.solidAt(fx, TOP_Y + 1, fz) && !world.solidAt(fx, TOP_Y + 2, fz)) return true;
      }
      return false;
    },
    _axis(dx, dz) { const nx = m.x + dx, nz = m.z + dz; if (m.hit(nx, m.y, nz)) return 1; m.x = nx; m.z = nz; return 0; },
    update(dt, mv, turn = 0) {
      const calm = document.documentElement.classList.contains('calm'); m.t += dt; m.cool = Math.max(0, m.cool - dt); m.ev = 0;
      const act = m.active;
      if (act) {
        if (mv.y > .2) m.speed = m.speed < vMax * mv.y ? Math.min(vMax * mv.y, m.speed + (easy ? 3.5 : 5) * dt) : Math.max(vMax * mv.y, m.speed - 3 * dt);
        else if (mv.y < -.2) m.speed = m.speed > .3 ? Math.max(0, m.speed - 7 * dt) : Math.max(-2, m.speed - 3 * dt);
        else m.speed -= Math.sign(m.speed) * Math.min(Math.abs(m.speed), 2.2 * dt); // el agua frena poco a poco
      } else m.speed -= Math.sign(m.speed) * Math.min(Math.abs(m.speed), 4 * dt);
      const v = Math.abs(m.speed), steer = act ? clamp(-mv.x + turn, -1, 1) : 0;
      const rate = steer * (easy ? 1.2 : 1.6) * (.45 + .55 * Math.min(1, v / 2.5)); // gira suave, también casi parada
      m.yaw += rate * dt; m.yawRate += (rate - m.yawRate) * Math.min(1, dt * 6);
      const n = Math.max(1, Math.ceil(v * dt / .15)), h = dt / n;
      for (let i = 0; i < n && m.speed; i++) {
        const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw), d = m.speed * h;
        const r = Math.max(d ? m._axis(-sy * d, 0) : 0, d ? m._axis(0, -cy * d) : 0);
        if (r === 1) { if (m.speed > 1.2) { m.speed = -Math.min(calm ? .9 : 1.8, m.speed * (calm ? .12 : .25)); if (m.cool === 0) { m.ev = 1; m.cool = .5; } } else m.speed = 0; } // rebote suave
      }
      const bx = clamp(m.x, bounds.x0, bounds.x1), bz = clamp(m.z, bounds.z0, bounds.z1);
      if (bx !== m.x || bz !== m.z) { m.x = bx; m.z = bz; m.speed = Math.min(m.speed, 0); }
      m.lean += (clamp(m.yawRate * m.speed * .05, -.2, .2) - m.lean) * Math.min(1, dt * 6);
      m._pose();
    },
    _pose() {
      root.position.set(m.x, m.y, m.z); root.rotation.y = m.yaw;
      lean.rotation.z = m.lean; lean.rotation.x = Math.sin(m.t * 1.6) * .015 - clamp(m.speed, 0, 7) * .006; lean.position.y = -.18 + Math.sin(m.t * 2.1) * .03;
      foam.visible = Math.abs(m.speed) > .5; wm.opacity = clamp(Math.abs(m.speed) / 12, 0, .5);
    },
    seat(out, side = 0) { const s = Math.sin(m.yaw), c = Math.cos(m.yaw), sd = .3 * side, back = .35; out.x = m.x + s * back + c * sd; out.y = m.y + lean.position.y - .08; out.z = m.z + c * back - s * sd; return out; },
    dispose() { hg.dispose(); sg.dispose(); wg.dispose(); vm.dispose(); sm.dispose(); wm.dispose(); },
  };
  return m;
}
