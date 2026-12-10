// Moto de la ciudad (Noche C-2): diseño propio, de cajas con color por vértice. 4 llamadas de dibujo (cuerpo, 2 ruedas, sombra).
// Mira hacia -Z (yaw 0 = norte), igual que el personaje. Aquí vive también su física sencilla: nunca hace daño, rebota suave.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { B } from './world.js';

const HW = .42, HT = 1.25, EPS = .001, R = .36, WB = .66; // medio ancho, alto de la caja de choque, radio de rueda, medio largo entre ruedas
const ROAD = new Uint8Array(64); ROAD[B.ASFALTO] = ROAD[B.LINEA] = ROAD[B.ACERA] = 1;
const ORANGE = 0xff7a1a, ORANGE2 = 0xffa24d, DARK = 0x2c2f38, GREY = 0x9aa3b0, SILVER = 0xd9dee6, CREAM = 0xfff1c9, RED = 0xe0403a, BLUE = 0x3d8bff;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

  const m = {
    root, x: 0, y: 0, z: 0, yaw: 0, speed: 0, vy: 0, onGround: false, stepOff: 0, lean: 0, ev: 0, // ev: 1 = choque suave, 2 = frenó en la orilla (se pone a 0 al leerlo)
    cool: 0, yawRate: 0, spin: 0, easy, surface: 0,
    place(x, y, z, yaw) { m.x = x; m.y = y; m.z = z; m.yaw = yaw; m.speed = 0; m.vy = 0; m.stepOff = 0; m.lean = 0; m.yawRate = 0; m.onGround = false; m._pose(); },
    hit(x, y, z) {
      const x0 = Math.floor(x - HW + EPS), x1 = Math.floor(x + HW - EPS), z0 = Math.floor(z - HW + EPS), z1 = Math.floor(z + HW - EPS);
      for (let j = Math.floor(y + EPS); j <= Math.floor(y + HT - EPS); j++) for (let k = z0; k <= z1; k++) for (let i = x0; i <= x1; i++) if (world.solidAt(i, j, k)) return true;
      return false;
    },
    // Agua bajo las ruedas: la moto no entra, se queda en la orilla.
    wet(x, y, z) { const fx = Math.floor(x), fz = Math.floor(z), fy = Math.floor(y + .01); return world.get(fx, fy - 1, fz) === B.WATER || world.get(fx, fy - 2, fz) === B.WATER || world.get(fx, fy, fz) === B.WATER; },
    _axis(dx, dz) { // 0 = movió, 1 = chocó, 2 = agua
      const nx = m.x + dx, nz = m.z + dz;
      if (!m.hit(nx, m.y, nz)) { if (m.wet(nx, m.y, nz) && !m.wet(m.x, m.y, m.z)) return 2; m.x = nx; m.z = nz; return 0; }
      if (m.onGround && !m.hit(m.x, m.y + 1, m.z) && !m.hit(nx, m.y + 1, nz)) { m.x = nx; m.z = nz; m.y += 1; m.stepOff -= 1; return 0; } // escalón de 1 bloque
      return 1;
    },
    // mv: joystick (x derecha, y delante), turn: giro de teclado (+1 izquierda). Con entrada nula solo se asienta (gravedad y rozamiento).
    update(dt, mv, turn = 0) {
      const calm = document.documentElement.classList.contains('calm');
      m.cool = Math.max(0, m.cool - dt);
      if (m.hit(m.x, m.y, m.z)) for (let k = 1; k <= 12 && m.hit(m.x, m.y, m.z); k++) m.y += .25; // si le pusieron un bloque encima, sube
      const under = world.get(Math.floor(m.x), Math.floor(m.y - .1), Math.floor(m.z));
      m.surface = ROAD[under] ? 1 : 0;
      const road = m.surface === 1, vmax = easy ? (road ? 9 : 5) : (road ? 15 : 7), acc = (road ? 11 : 6) * (easy ? .8 : 1);
      if (m.onGround) {
        if (mv.y > .2) {
          if (m.speed < vmax) m.speed = Math.min(vmax, m.speed + acc * dt); else m.speed = Math.max(vmax, m.speed - 10 * dt); // al pasar a césped se frena sola
        } else if (mv.y < -.2) m.speed = m.speed > .3 ? Math.max(0, m.speed - 24 * dt) : Math.max(-3, m.speed - 5 * dt); // frena y luego marcha atrás lenta
        else m.speed -= Math.sign(m.speed) * Math.min(Math.abs(m.speed), 6 * dt);
        if (m.speed > vmax) m.speed = Math.max(vmax, m.speed - 10 * dt);
      }
      const v = Math.abs(m.speed), steer = clamp(-mv.x + turn, -1, 1);
      const rate = steer * 2.5 * (easy ? .85 : 1) * (.35 + .65 * Math.min(1, v / 4)) * (1 - .4 * Math.min(1, v / 15)); // ágil: gira más a poca velocidad
      m.yaw += rate * dt; m.yawRate += (rate - m.yawRate) * Math.min(1, dt * 10);
      const n = Math.max(1, Math.ceil(v * dt / .15)), h = dt / n;
      m.ev = 0;
      for (let i = 0; i < n; i++) {
        const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw), d = m.speed * h;
        const r1 = d ? m._axis(-sy * d, 0) : 0, r2 = d ? m._axis(0, -cy * d) : 0, r = Math.max(r1, r2);
        if (r === 1) { // choque suave: rebota un poquito hacia atrás, sin daño
          if (m.speed > 1.5) { m.speed = -Math.min(calm ? 1.2 : 2.6, m.speed * (calm ? .12 : .25)); if (m.cool === 0) { m.ev = 1; m.cool = .5; } } else m.speed = 0;
        } else if (r === 2) { m.speed = 0; if (m.cool === 0) { m.ev = 2; m.cool = .8; } }
        m.vy = Math.max(m.vy - 22 * h, -25);
        const ny = m.y + m.vy * h;
        if (!m.hit(m.x, ny, m.z)) { m.y = ny; m.onGround = false; }
        else { if (m.vy < 0) { m.y = Math.floor(ny) + 1; m.onGround = true; } m.vy = 0; }
      }
      m.stepOff *= Math.exp(-12 * dt);
      const lim = calm ? .12 : .45;
      m.lean += (clamp(m.yawRate * m.speed * .04, -lim, lim) - m.lean) * Math.min(1, dt * 8);
      m.spin -= m.speed * dt / R; // las ruedas giran con la marcha
      m._pose();
    },
    _pose() {
      root.position.set(m.x, m.y + m.stepOff, m.z); root.rotation.y = m.yaw; lean.rotation.z = m.lean;
      wF.rotation.x = wR.rotation.x = m.spin; blob.position.y = .03 - m.stepOff;
    },
    // Dónde se sienta el personaje (en el mundo).
    seat(out) { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); out.x = m.x + s * .22; out.y = m.y + m.stepOff + .27; out.z = m.z + c * .22; return out; },
    dispose() { bg.dispose(); wg.dispose(); shG.dispose(); vm.dispose(); wm.dispose(); sm.dispose(); },
  };
  return m;
}
