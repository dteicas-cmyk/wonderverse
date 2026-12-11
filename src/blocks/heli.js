// Helicóptero de la ciudad (Noche C-4): diseño propio, rojo y blanco, de cajas con color por vértice (cabina de cristal, patines,
// rotor principal y de cola que giran más rápido al volar). 6 llamadas de dibujo (casco, cristal, rotor, rotor de cola, disco borroso, sombra).
// Mira hacia -Z (yaw 0 = norte), igual que el resto de vehículos. Física propia de vuelo, pero la misma interfaz que vehicle.js
// (x, y, z, yaw, speed, stepOff, sus, ev, place, hit, update, seat, dispose) para que build.js lo trate como a la moto y al jeep.
// Nunca hace daño: rebota suave en paredes, sin entrada se queda flotando quieto, baja despacio y se posa en cualquier tejado o suelo llano.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { B } from './world.js';

const HW = 1.15, HT = 1.9, ROTOR_R = 2.7, ROTOR_Y = 2.12, ROTOR_Z = .35, TAIL_Z = 3.95, TAIL_Y = 1.62; // medio ancho y alto de la caja de choque; rotor
const RED = 0xe23b3b, RED2 = 0xb82b2f, WHITE = 0xfafafa, CREAM = 0xfff1c9, DARK = 0x2c2f38, GREY = 0x9aa3b0, SILVER = 0xd9dee6, YEL = 0xffd23f, GLASS = 0xbfe8ff, BLUE = 0x3d8bff;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EPS = .001, G_DOWN = 4.2, UP = 5.6; // velocidades máximas de subida y bajada (m/s)

function bodyGeo() {
  const b = new Builder();
  // patines: dos rieles largos, patas y travesaños
  for (const sx of [-1, 1]) {
    const a = sx < 0 ? -.95 : .83, c = sx < 0 ? -.83 : .95;
    b.box(a, c, .04, .14, -1.75, 1.45, DARK);                    // riel
    b.box(a, c, .1, .2, -2.0, -1.7, DARK);                       // punta curvada hacia arriba
    b.box(sx < 0 ? -.9 : .78, sx < 0 ? -.78 : .9, .14, .56, -.85, -.73, GREY); // patas delanteras
    b.box(sx < 0 ? -.9 : .78, sx < 0 ? -.78 : .9, .14, .56, .65, .77, GREY);   // patas traseras
  }
  b.box(-.9, .9, .52, .6, -.85, -.73, GREY); b.box(-.9, .9, .52, .6, .65, .77, GREY); // travesaños
  // casco: panza roja, cintura blanca, nariz roja
  b.box(-.7, .7, .5, .86, -1.0, 1.3, RED);
  b.box(-.62, .62, .5, .8, -1.38, -1.0, RED2);                   // nariz
  b.box(-.46, .46, .56, .76, -1.52, -1.38, RED2);
  b.box(-.28, .28, .62, .72, -1.58, -1.52, YEL);                 // foco delantero
  b.box(-.72, .72, .86, .92, -1.0, 1.3, CREAM);                  // franja crema
  b.box(-.68, .68, .92, 1.34, -.05, 1.3, WHITE);                 // cuerpo blanco detrás de la cabina
  b.box(-.7, .7, 1.0, 1.1, -.05, 1.3, RED);                      // raya roja del costado
  b.box(-.44, .44, 1.34, 1.62, .08, 1.15, WHITE);                // joroba del motor
  b.box(-.3, .3, 1.38, 1.5, 1.15, 1.3, DARK);                    // escape
  b.box(-.7, -.66, .96, 1.3, .05, .5, GREY); b.box(.66, .7, .96, 1.3, .05, .5, GREY); // marcas de las puertas
  // interior: asiento, respaldo y salpicadero
  b.box(-.4, .4, .5, .74, -.75, -.3, DARK);                      // asiento
  b.box(-.4, .4, .74, 1.1, -.3, -.18, DARK);                     // respaldo
  b.box(-.5, .5, .74, .98, -1.25, -1.1, DARK);                   // salpicadero
  b.box(-.15, .15, .98, 1.06, -1.2, -1.12, BLUE);                // panel
  b.box(-.1, .1, .74, 1.0, -.95, -.9, GREY);                     // palanca
  // mástil y buje del rotor
  b.box(-.1, .1, 1.6, ROTOR_Y - .02, ROTOR_Z - .1, ROTOR_Z + .1, GREY);
  b.box(-.2, .2, ROTOR_Y - .12, ROTOR_Y - .02, ROTOR_Z - .2, ROTOR_Z + .2, DARK);
  // cola: viga con raya roja, aleta vertical y estabilizador
  b.box(-.17, .17, 1.0, 1.32, 1.3, 2.6, WHITE); b.box(-.12, .12, 1.04, 1.3, 2.6, 3.7, WHITE);
  b.box(-.175, .175, 1.14, 1.2, 1.3, 2.6, RED); b.box(-.125, .125, 1.12, 1.18, 2.6, 3.7, RED);
  b.box(-.07, .07, 1.04, 2.0, 3.45, 4.0, RED);                   // aleta
  b.box(-.07, .07, 1.9, 2.0, 3.55, 4.0, RED2);
  b.box(-.6, .6, 1.2, 1.26, 3.0, 3.5, WHITE); b.box(-.6, -.5, 1.16, 1.3, 3.0, 3.5, RED); b.box(.5, .6, 1.16, 1.3, 3.0, 3.5, RED);
  b.box(-.1, .1, TAIL_Y - .05, TAIL_Y + .05, TAIL_Z - .06, TAIL_Z + .06, DARK); // buje de cola (sobre la aleta)
  b.box(-.06, .06, 1.9, 1.96, 3.58, 3.66, YEL);                  // luz de la aleta
  b.box(-.35, .35, .5, .56, .8, 1.3, SILVER);                    // placa del vientre
  return b.build(THREE);
}
// Cristal de la cabina: parabrisas, techo y costados (translúcido para ver al piloto).
function glassGeo() {
  const b = new Builder();
  b.box(-.62, .62, .8, 1.5, -1.42, -1.0, GLASS);                 // morro acristalado
  b.box(-.7, .7, .92, 1.5, -1.0, -.05, GLASS);                   // cabina
  b.box(-.62, .62, 1.5, 1.58, -1.0, -.1, WHITE);                 // techo
  b.box(-.46, .46, 1.34, 1.5, -1.42, -1.0, GLASS);
  return b.build(THREE);
}
// Palas del rotor principal: cruz de 4 palas finas (plano XZ, centrada en el origen), punta roja.
function rotorGeo() {
  const b = new Builder(), R = ROTOR_R, w = .17, t = .035;
  b.box(-R, R, 0, t, -w, w, DARK); b.box(-w, w, 0, t, -R, R, DARK);
  for (const s of [-1, 1]) { b.box(s < 0 ? -R : R - .5, s < 0 ? -R + .5 : R, t, t + .008, -w, w, RED); b.box(-w, w, t, t + .008, s < 0 ? -R : R - .5, s < 0 ? -R + .5 : R, RED); }
  return b.build(THREE);
}
// Rotor de cola: dos palas cruzadas en el plano YZ (gira sobre el eje X).
function tailRotorGeo() {
  const b = new Builder(), r = .5, w = .09, t = .025;
  b.box(0, t, -r, r, -w, w, DARK); b.box(0, t, -w, w, -r, r, DARK);
  return b.build(THREE);
}

export function createHeli(world, { easy = false, ceil = 64, bounds = { x0: -110, z0: -110, x1: 360, z1: 310 } } = {}) {
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const vm = new THREE.MeshBasicMaterial({ vertexColors: true }), gm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false });
  const rm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const dm = new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
  const bg = bodyGeo(), gg = glassGeo(), rg = rotorGeo(), tg = tailRotorGeo(), dg = new THREE.CircleGeometry(ROTOR_R, 24), shG = new THREE.CircleGeometry(.5, 20);
  const body = new THREE.Mesh(bg, vm), glass = new THREE.Mesh(gg, gm), rotor = new THREE.Mesh(rg, rm), tail = new THREE.Mesh(tg, rm), disc = new THREE.Mesh(dg, dm), blob = new THREE.Mesh(shG, sm);
  rotor.position.set(0, ROTOR_Y, ROTOR_Z); tail.position.set(.12, TAIL_Y, TAIL_Z); disc.position.set(0, ROTOR_Y + .03, ROTOR_Z); disc.rotation.x = -Math.PI / 2;
  blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; glass.renderOrder = 2; disc.renderOrder = 3;
  for (const m of [body, glass, rotor, tail, disc, blob]) m.frustumCulled = false;
  lean.add(body, glass, rotor, tail, disc); root.add(blob);

  const vMax = easy ? 7.5 : 13, up = easy ? 3.6 : UP, down = easy ? 3 : G_DOWN;
  const m = {
    root, easy, x: 0, y: 0, z: 0, yaw: 0, speed: 0, vy: 0, stepOff: 0, sus: 0, ev: 0, // ev: 1 = choque suave, 3 = se posa (se pone a 0 al leerlo)
    onGround: true, lean: 0, pitch: 0, cool: 0, yawRate: 0, rot: 0, ang: 0, lift: 0, active: false, surface: 0, floor: 0, wet: false, alt: 0, flying: false,
    // Está posado en tierra o tejado (no en el aire ni sobre el agua): solo entonces se puede bajar.
    get canExit() { return !m.wet && m.alt < .12 && Math.abs(m.vy) < .6; },
    get level() { return m.rot; }, // 0..1: ruido del rotor
    place(x, y, z, yaw) { m.x = x; m.y = y; m.z = z; m.yaw = yaw; m.speed = 0; m.vy = 0; m.yawRate = 0; m.lean = 0; m.lift = 0; m._ground(); m.rot = 0; m._pose(); },
    hit(x, y, z) {
      const x0 = Math.floor(x - HW + EPS), x1 = Math.floor(x + HW - EPS), z0 = Math.floor(z - HW + EPS), z1 = Math.floor(z + HW - EPS);
      for (let j = Math.floor(y + EPS); j <= Math.floor(y + HT - EPS); j++) for (let k = z0; k <= z1; k++) for (let i = x0; i <= x1; i++) if (world.solidAt(i, j, k)) return true;
      return false;
    },
    // Suelo bajo el helicóptero: el bloque más alto bajo la huella (sólido o agua). Sobre agua no se posa: se queda 1,5 por encima.
    _top(x, z) { // devuelve la altura de la cara de arriba; m._w = true si es agua
      const fx = Math.floor(x), fz = Math.floor(z);
      for (let j = Math.min(Math.floor(m.y + .3), 62); j >= 0; j--) { if (world.solidAt(fx, j, fz)) { m._w = false; return j + 1; } if (world.get(fx, j, fz) === B.WATER) { m._w = true; return j + 1; } }
      m._w = false; return 0;
    },
    _ground() {
      const d = HW - .25; let f = -1, wet = false;
      for (const [dx, dz] of [[0, 0], [-d, -d], [d, -d], [-d, d], [d, d]]) { const t = m._top(m.x + dx, m.z + dz); if (t > f) { f = t; wet = m._w; } else if (t === f && m._w) wet = true; }
      m.floor = f; m.wet = wet; m.minY = f + (wet ? 1.5 : 0); m.alt = Math.max(0, m.y - m.minY);
    },
    _axis(dx, dz) { // 0 = movió, 1 = chocó
      const nx = m.x + dx, nz = m.z + dz;
      if (!m.hit(nx, m.y, nz)) { m.x = nx; m.z = nz; return 0; }
      if (m.alt < .12 && !m.hit(nx, m.y + 1, nz)) { m.y += 1; m.x = nx; m.z = nz; return 0; } // posado: sube un escalón de 1 sin chocar
      return 1;
    },
    // mv: joystick (x derecha, y delante), turn: giro de teclado (+1 izquierda). m.lift: +1 sube, -1 baja (botones). m.active: lo pilotan.
    update(dt, mv, turn = 0) {
      const calm = document.documentElement.classList.contains('calm');
      m.cool = Math.max(0, m.cool - dt); m.ev = 0;
      const act = m.active;
      if (m.hit(m.x, m.y, m.z)) for (let k = 1; k <= 12 && m.hit(m.x, m.y, m.z); k++) m.y += .25; // si le pusieron un bloque encima, sube
      m._ground();
      const wasLanded = m.canExit, lim = Math.max(0, m.minY), ceilY = ceil;
      // ---- vertical ----
      let vyT = 0;
      if (act) {
        if (m.lift > 0) vyT = up * (m.y > ceilY - 3 ? Math.max(.15, (ceilY - m.y) / 3) : 1); // se frena suave al llegar al techo
        else if (m.lift < 0) vyT = -Math.min(down, .55 + m.alt * 1.3); // baja y se frena justo antes de posarse
      } else if (m.alt > .02) vyT = -Math.min(1.8, .45 + m.alt * .9); // aparcado en el aire: baja despacio solo
      m.vy += (vyT - m.vy) * Math.min(1, dt * (m.lift && act ? 4 : 3));
      let ny = m.y + m.vy * dt;
      if (m.vy > 0 && m.hit(m.x, ny, m.z)) { m.vy = 0; ny = m.y; } // se da con un techo: se queda quieto
      if (m.vy <= 0 && ny <= lim + .004) { ny = lim; if (m.vy < -.3 && !wasLanded) m.ev = 3; m.vy = 0; } // se posa suave (la bajada ya va frenada)
      m.y = Math.min(ny, ceilY);
      if (m.y >= ceilY && m.vy > 0) m.vy = 0;
      // ---- horizontal: adelante acelera, atrás frena y luego marcha atrás lenta, izquierda/derecha giran ----
      m.flying = m.alt > .12;
      const vmax = m.flying ? vMax : Math.min(vMax, 3.5) * (easy ? .8 : 1); // posado solo desliza despacio sobre los patines
      if (act) {
        if (mv.y > .2) m.speed = m.speed < vmax * mv.y ? Math.min(vmax * mv.y, m.speed + (easy ? 6 : 9) * dt) : Math.max(vmax * mv.y, m.speed - 7 * dt);
        else if (mv.y < -.2) m.speed = m.speed > .3 ? Math.max(0, m.speed - 12 * dt) : Math.max(-3.5, m.speed - 5 * dt);
        else m.speed -= Math.sign(m.speed) * Math.min(Math.abs(m.speed), 8 * dt); // si suelta: frena y se queda flotando
      } else m.speed -= Math.sign(m.speed) * Math.min(Math.abs(m.speed), 14 * dt);
      const steer = act ? clamp(-mv.x + turn, -1, 1) : 0, v = Math.abs(m.speed);
      const rate = steer * (easy ? 1.7 : 2.2) * (.7 + .3 * Math.min(1, v / 3)); // gira suave y ágil (también parado en el aire)
      m.yaw += rate * dt; m.yawRate += (rate - m.yawRate) * Math.min(1, dt * 7);
      const n = Math.max(1, Math.ceil(v * dt / .15)), h = dt / n;
      for (let i = 0; i < n; i++) {
        if (!m.speed) break;
        const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw), d = m.speed * h;
        const r = Math.max(d ? m._axis(-sy * d, 0) : 0, d ? m._axis(0, -cy * d) : 0);
        if (r === 1) { // rebote suave contra paredes: un poquito hacia atrás, sin daño
          if (m.speed > 1.5) { m.speed = -Math.min(calm ? 1.2 : 2.4, m.speed * (calm ? .12 : .25)); if (m.cool === 0) { m.ev = 1; m.cool = .5; } } else m.speed = 0;
        }
      }
      const bx = clamp(m.x, bounds.x0, bounds.x1), bz = clamp(m.z, bounds.z0, bounds.z1); // nunca sale de los límites del mundo
      if (bx !== m.x || bz !== m.z) { m.x = bx; m.z = bz; m.speed = Math.min(m.speed, 0); }
      m._ground();
      if (m.y < m.minY) { m.y = m.minY; if (m.vy < 0) m.vy = 0; }
      // ---- rotor: parado si está posado sin piloto; ralentí con piloto posado; a tope en vuelo ----
      const rt = m.flying ? .8 + .2 * Math.min(1, v / vMax) + (m.vy > .5 ? .06 : 0) : act ? (m.lift > 0 || v > .3 ? .85 : .28) : 0;
      m.rot += (rt - m.rot) * Math.min(1, dt * (rt > m.rot ? 1.6 : .8));
      if (m.rot < .01 && rt === 0) m.rot = 0;
      m.ang += m.rot * 30 * dt;
      const lm = calm ? .06 : .16, lr = calm ? .05 : .2;
      m.lean += (clamp(m.yawRate * m.speed * .03, -lr, lr) - m.lean) * Math.min(1, dt * 6);
      m.pitch += (-clamp(m.speed / vMax, -.5, 1) * lm - m.pitch) * Math.min(1, dt * 5);
      m._pose();
    },
    _pose() {
      root.position.set(m.x, m.y, m.z); root.rotation.y = m.yaw;
      const bob = m.flying ? Math.sin(performance.now() / 420) * .035 : 0;
      lean.rotation.z = m.lean; lean.rotation.x = m.pitch; lean.position.y = bob;
      rotor.rotation.y = m.ang; tail.rotation.x = -m.ang * 1.6;
      const f = clamp((m.rot - .3) / .5, 0, 1); disc.visible = f > .02; dm.opacity = .17 * f; 
      const a = Math.max(0, m.y - m.floor);
      blob.position.y = m.floor - m.y + .03; blob.scale.set(1.9 + a * .03, 4.4 + a * .05, 1); sm.opacity = clamp(.3 - a * .006, .08, .3);
    },
    // Dónde se sienta el personaje (en el mundo).
    seat(out, side = 0) {
      const s = Math.sin(m.yaw), c = Math.cos(m.yaw), sd = .3 * side, back = -.52;
      out.x = m.x + s * back + c * sd; out.y = m.y + .2 + lean.position.y; out.z = m.z + c * back - s * sd; return out;
    },
    dispose() { bg.dispose(); gg.dispose(); rg.dispose(); tg.dispose(); dg.dispose(); shG.dispose(); vm.dispose(); gm.dispose(); rm.dispose(); dm.dispose(); sm.dispose(); },
  };
  return m;
}
