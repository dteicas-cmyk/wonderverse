// Vehículo de la ciudad (Noches C-2 y C-3): conducción, terreno y choques que comparten la moto y el jeep.
// Cada vehículo aporta su modelo (cajas con color por vértice) y sus números (cfg). Nunca hace daño: rebota suave.
// Mira hacia -Z (yaw 0 = norte). Física vertical sencilla: gravedad, escalón de 1 bloque, y (jeep) saltos con rampas y amortiguación.
import { B } from './world.js';

const EPS = .001;
const ROAD = new Uint8Array(64); ROAD[B.ASFALTO] = ROAD[B.LINEA] = ROAD[B.ACERA] = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// cfg: { easy, HW, HT, R, vRoad, vOff, vRoadEasy, vOffEasy, accRoad, accOff, steer, vRef, leanK, leanMax, leanCalm,
//        launchK, launchMax (0 = sin saltos de rampa), susK, seatBack, seatUp, seatSide, model: { root, lean, wheels[], steerers[], blob, body, dispose() } }
export function createVehicle(world, cfg) {
  const { HW, HT, R, easy, model } = cfg, { root, lean, wheels, blob } = model, steerers = model.steerers || [];
  const jump = cfg.launchK > 0, G = 22;
  const m = {
    root, x: 0, y: 0, z: 0, yaw: 0, speed: 0, vy: 0, onGround: false, stepOff: 0, lean: 0, ev: 0, // ev: 1 = choque suave, 2 = frenó en la orilla, 3 = aterrizaje (se pone a 0 al leerlo)
    cool: 0, yawRate: 0, spin: 0, slip: 0, spinV: 0, easy, surface: 0, sus: 0, susV: 0, climbT: 0, climb: 0, air: 0, steerVis: 0, lastAir: 0, maxAir: 0,
    place(x, y, z, yaw) { m.x = x; m.y = y; m.z = z; m.yaw = yaw; m.speed = 0; m.vy = 0; m.stepOff = 0; m.lean = 0; m.yawRate = 0; m.onGround = false; m.sus = m.susV = m.climbT = m.air = 0; m.slip = m.spinV = 0; m._pose(); },
    hop(vy) { if (!m.onGround || m.vy > 0) return false; m.vy = vy; m.onGround = false; m.y += .02; return true; }, // bote (bici): solo desde el suelo
    hit(x, y, z) {
      const x0 = Math.floor(x - HW + EPS), x1 = Math.floor(x + HW - EPS), z0 = Math.floor(z - HW + EPS), z1 = Math.floor(z + HW - EPS);
      for (let j = Math.floor(y + EPS); j <= Math.floor(y + HT - EPS); j++) for (let k = z0; k <= z1; k++) for (let i = x0; i <= x1; i++) if (world.solidAt(i, j, k)) return true;
      return false;
    },
    // Agua bajo las ruedas: no entra, se queda en la orilla.
    wet(x, y, z) { const fx = Math.floor(x), fz = Math.floor(z), fy = Math.floor(y + .01); return world.get(fx, fy - 1, fz) === B.WATER || (world.get(fx, fy - 2, fz) === B.WATER && !world.solidAt(fx, fy - 1, fz)) || world.get(fx, fy, fz) === B.WATER; }, // sobre un puente o muelle (suelo sólido bajo los pies) no cuenta como agua (V-2)
    _axis(dx, dz) { // 0 = movió, 1 = chocó, 2 = agua
      const nx = m.x + dx, nz = m.z + dz;
      if (!m.hit(nx, m.y, nz)) { if (m.wet(nx, m.y, nz) && !m.wet(m.x, m.y, m.z)) return 2; m.x = nx; m.z = nz; return 0; }
      if (m.onGround && !m.hit(m.x, m.y + 1, m.z) && !m.hit(nx, m.y + 1, nz)) { // escalón de 1 bloque
        m.x = nx; m.z = nz; m.y += 1; m.stepOff -= 1;
        if (jump && m.speed > 0) { m.climbT = .45; m.climb = Math.min(cfg.launchMax, m.speed * cfg.launchK) * (document.documentElement.classList.contains('calm') ? .7 : 1); } // llevada: si el suelo se acaba, sale despedido hacia arriba
        return 0;
      }
      return 1;
    },
    // mv: joystick (x derecha, y delante), turn: giro de teclado (+1 izquierda). Con entrada nula solo se asienta (gravedad y rozamiento).
    update(dt, mv, turn = 0) {
      const calm = document.documentElement.classList.contains('calm');
      m.cool = Math.max(0, m.cool - dt); m.climbT = Math.max(0, m.climbT - dt);
      if (m.hit(m.x, m.y, m.z)) for (let k = 1; k <= 12 && m.hit(m.x, m.y, m.z); k++) m.y += .25; // si le pusieron un bloque encima, sube
      const under = world.get(Math.floor(m.x), Math.floor(m.y - .1), Math.floor(m.z));
      m.surface = ROAD[under] ? 1 : 0;
      const road = m.surface === 1, vmax = easy ? (road ? cfg.vRoadEasy : cfg.vOffEasy) : (road ? cfg.vRoad : cfg.vOff), acc = (road ? cfg.accRoad : cfg.accOff) * (easy ? .8 : 1);
      if (m.onGround) {
        if (mv.y > .2) {
          if (m.speed < vmax) m.speed = Math.min(vmax, m.speed + acc * dt); else m.speed = Math.max(vmax, m.speed - 10 * dt); // al cambiar de suelo se ajusta sola
        } else if (mv.y < -.2) m.speed = m.speed > .3 ? Math.max(0, m.speed - 24 * dt) : Math.max(-3, m.speed - 5 * dt); // frena y luego marcha atrás lenta
        else m.speed -= Math.sign(m.speed) * Math.min(Math.abs(m.speed), 6 * dt);
        if (m.speed > vmax) m.speed = Math.max(vmax, m.speed - 10 * dt);
      }
      const v = Math.abs(m.speed), steer = clamp(-mv.x + turn, -1, 1);
      const rate = steer * cfg.steer * (easy ? .85 : 1) * (.35 + .65 * Math.min(1, v / 4)) * (1 - .4 * Math.min(1, v / cfg.vRef)); // ágil: gira más a poca velocidad
      m.yaw += rate * dt; m.yawRate += (rate - m.yawRate) * Math.min(1, dt * 10);
      m.steerVis += (steer - m.steerVis) * Math.min(1, dt * 10);
      const n = Math.max(1, Math.ceil(v * dt / .15)), h = dt / n;
      m.ev = 0;
      for (let i = 0; i < n; i++) {
        const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw), d = m.speed * h;
        const r1 = d ? m._axis(-sy * d, 0) : 0, r2 = d ? m._axis(0, -cy * d) : 0, r = Math.max(r1, r2);
        if (r === 1) { // choque suave: rebota un poquito hacia atrás, sin daño
          if (m.speed > 1.5) { m.speed = -Math.min(calm ? 1.2 : 2.6, m.speed * (calm ? .12 : .25)); if (m.cool === 0) { m.ev = 1; m.cool = .5; } } else m.speed = 0;
        } else if (r === 2) { m.speed = 0; if (m.cool === 0) { m.ev = 2; m.cool = .8; } }
        const was = m.onGround;
        if (jump && was && !m.hit(m.x, m.y - .05, m.z) && !m.hit(m.x, m.y - 1, m.z) && m.hit(m.x, m.y - 1.05, m.z)) { // bajada de 1 bloque
          if (m.climbT > 0 && m.speed > 7) { m.vy = m.climb; m.climbT = 0; m.onGround = false; } // cresta a velocidad: vuela un poco
          else { m.y -= 1; m.stepOff += 1; } // si no, el suelo se sigue pegado
        }
        m.vy = Math.max(m.vy - G * h, -25);
        let ny = m.y + m.vy * h;
        if (!m.hit(m.x, ny, m.z)) {
          if (jump && was && m.climbT > 0 && m.vy <= 0 && m.speed > 3) { m.vy = m.climb; m.climbT = 0; ny = m.y + m.vy * h; } // fin de rampa: despega
          m.y = ny; m.onGround = false;
        } else {
          if (m.vy < 0) {
            m.y = Math.floor(ny) + 1; m.onGround = true;
            if (jump && m.air > .25 && m.vy < -4) { m.susV = m.vy * cfg.susK; m.ev = m.ev || 3; } // aterriza: la suspensión se hunde y rebota
            m.lastAir = m.air; m.air = 0;
          }
          m.vy = 0;
        }
        if (!m.onGround) { m.air += h; if (m.air > m.maxAir) m.maxAir = m.air; }
      }
      m.stepOff *= Math.exp(-12 * dt);
      if (jump) { m.susV += (-150 * m.sus - 11 * m.susV) * dt; m.sus = clamp(m.sus + m.susV * dt, -.45, .2); } // muelle: sube y baja un poco al aterrizar
      const lim = calm ? cfg.leanCalm : cfg.leanMax;
      m.lean += (clamp(m.yawRate * m.speed * cfg.leanK, -lim, lim) - m.lean) * Math.min(1, dt * 8);
      m.spin -= m.speed * dt / R; // las ruedas giran con la marcha
      if (cfg.slide) m.slip += (clamp(m.yawRate * cfg.slide * Math.min(1, Math.abs(m.speed) / cfg.vRef), -.4, .4) - m.slip) * Math.min(1, dt * 7); // derrape visual: el coche gira un poco más que su rumbo
      m._pose();
    },
    _pose() {
      root.position.set(m.x, m.y + m.stepOff, m.z); root.rotation.y = m.yaw; lean.rotation.z = m.lean; lean.rotation.y = m.slip + m.spinV; lean.position.y = m.sus;
      for (const w of wheels) w.rotation.x = m.spin;
      for (const s of steerers) s.rotation.y = m.steerVis * .42;
      blob.position.y = .03 - m.stepOff;
    },
    // Dónde se sienta el personaje (en el mundo). side: + derecha, - izquierda.
    seat(out, side = 0) {
      const ye = m.yaw + m.slip + m.spinV, s = Math.sin(ye), c = Math.cos(ye), sd = cfg.seatSide * side;
      out.x = m.x + s * cfg.seatBack + c * sd; out.y = m.y + m.stepOff + m.sus + cfg.seatUp; out.z = m.z + c * cfg.seatBack - s * sd; return out;
    },
    dispose() { model.dispose(); },
  };
  return m;
}
