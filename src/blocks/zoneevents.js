// V-10 Eventos por zonas: 14 eventos nuevos (barrio, parque, playa, hospital, bomberos, granja) que events.js mezcla con los de siempre.
// Cada evento lleva zone + rar (c común 60 % · u poco común 30 % · r raro 10 %); events.js prefiere los de la zona donde está Ian (zoneAt) y los de rareza sorteada.
// Mismo contrato que events.js: BUILD[id]() → { update(dt, time), target(), marks(), prog(), done, cleanup(), dur?, debug }. Recibe el "kit" de helpers de createEvents (K).
// Todo con dibujos: modelos de cajitas (vox.js), anillos/columnas de luz, flechas de borde, marcas del mapa. Fallar no existe: no hay prisas ni castigos (el cronómetro de la pista solo guarda un récord).
// Recompensas: común 8-10 monedas (+⭐ a veces) · poco común 12-14 + ⭐ · raro 18-25 + ⭐⭐/⭐⭐⭐ y, en gallina dorada y cofre del cielo, un bloque de premio (prizes.js).
import * as THREE from '../vendor/three/three.module.js';
import { part, merge, BOX, SPH, CYL, CONE, MAT } from './vox.js';
import { FARM, HOSPITAL, SKY } from './city.js';
import { B } from './world.js';

export const ZONES = [ // centro y radio de cada zona (fuera de todas: 'barrio')
  { id: 'parque', x: 76, z: 76, r: 34 }, { id: 'hospital', x: 28, z: 78, r: 32 }, { id: 'bomberos', x: 122, z: 42, r: 34 },
  { id: 'playa', x: 100, z: 185, r: 48 }, { id: 'granja', x: 220, z: 180, r: 52 },
];
export function zoneAt(x, z) { let b = 'barrio', bd = 1e9; for (const q of ZONES) { const d = Math.hypot(x - q.x, z - q.z) - q.r; if (d < 0 && d < bd) { bd = d; b = q.id; } } return b; }
export const ZONE_DEFS = [
  { id: 'perro', icon: '🐕', color: '#d9a05a', zone: 'barrio', rar: 'c' }, { id: 'robot', icon: '🤖', color: '#46d8ff', zone: 'barrio', rar: 'r' },
  { id: 'hojas', icon: '🍂', color: '#f08a24', zone: 'parque', rar: 'c' }, { id: 'pista', icon: '🏁', color: '#ffd23f', zone: 'parque', rar: 'u' }, { id: 'portal', icon: '🌀', color: '#a56cff', zone: 'parque', rar: 'r' },
  { id: 'castillo', icon: '🏰', color: '#f3d58a', zone: 'playa', rar: 'c' }, { id: 'delfin', icon: '🐬', color: '#4aa8ff', zone: 'playa', rar: 'r' },
  { id: 'medicinas', icon: '💊', color: '#ff5a6e', zone: 'hospital', rar: 'c' }, { id: 'mascota', icon: '🩺', color: '#46e0c0', zone: 'hospital', rar: 'r' },
  { id: 'simulacro', icon: '🚒', color: '#ff5a3a', zone: 'bomberos', rar: 'c' }, { id: 'desfile', icon: '🎆', color: '#ffb02e', zone: 'bomberos', rar: 'r' },
  { id: 'manzanas', icon: '🍎', color: '#ff4d4d', zone: 'granja', rar: 'c' }, { id: 'animales', icon: '🐄', color: '#e8e0d0', zone: 'granja', rar: 'u' }, { id: 'gallina', icon: '🐓', color: '#ffd23f', zone: 'granja', rar: 'r' },
];

const GRID = [4, 52, 100, 148, 196]; // centros de las calles
const P = part;

export function createZoneEvents(K) {
  const { scene, world, camera, player, host, life, save, sfx, say, mk, anim, puff, burst, sprite, dropSprite, retex, beaconSet, instanced, put, hide, dropIM, surfY, riding, screenOf, rnd, irnd, pick, COLS, GY1, easy } = K;
  const BUILD = {}, v3 = new THREE.Vector3(), D3 = new THREE.Object3D();
  const dist = (x, z) => Math.hypot(x - player.x, z - player.z);
  const lowOK = (y = GY1) => Math.abs(player.y - y) < (riding() ? 7 : 4.5);
  const ok = (x, z, r, y = GY1) => dist(x, z) < r && lowOK(y);
  const reward = (ev, c, st) => { ev.done = true; life.give(c, st); life.celebrate(c, st); };
  const coin = (x, y, z, c = 1, star = 0) => { life.give(c, star); puff(x, y, z, COLS, star ? '⭐' : '🪙'); };
  const meshOf = geo => { const m = new THREE.Mesh(geo, MAT); m.frustumCulled = false; scene.add(m); return m; };
  const dropMesh = m => { scene.remove(m); m.geometry.dispose(); };
  const lerpAng = (a, b, k) => { let d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); };
  const stat = (k, v) => save?.update?.(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l[k] = v(l[k]); }); // guarda un número en save.life
  function openSpot(x, z, rad = 6) { // sitio libre de árboles y bancos (suelo de la ciudad) lo más cerca posible de (x, z)
    const free = (a, b) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (surfY(a + dx, b + dz) !== GY1) return false; return true; };
    for (let r = 0; r <= rad; r++) for (let k = 0; k < 8 * Math.max(1, r); k++) { const a = k / (8 * Math.max(1, r)) * 6.283, a2 = Math.round(x + Math.cos(a) * r), b2 = Math.round(z + Math.sin(a) * r); if (free(a2, b2)) return [a2 + .5, b2 + .5]; }
    return [x + .5, z + .5];
  }
  // conjunto de cosas para recoger (1 malla instanciada): { items, draw(time), kill(i), left() }
  function gather(pts, geo, { bob = .18, spin = 1.4, lift = .55, scale = 1 } = {}) {
    const im = instanced(geo, pts.length), items = pts.map(p => ({ x: p[0], z: p[1], y: p[2] ?? GY1, alive: true, ph: rnd(0, 6.28) }));
    return {
      im, items, left: () => items.filter(a => a.alive).length,
      draw(time) { items.forEach((it, i) => { if (it.alive) put(im, i, it.x, it.y + lift + Math.sin(time * 2 + it.ph) * bob, it.z, scale, time * spin + it.ph); }); im.instanceMatrix.needsUpdate = true; },
      kill(i) { items[i].alive = false; hide(im, i); im.instanceMatrix.needsUpdate = true; }, dispose() { dropIM(im); },
    };
  }
  const near = (list, x, z) => { let b = null, bd = 1e9; for (const a of list) { if (a.alive === false) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; b = a; } } return b; };

  // ---- cañón de agua (como el de los virus, con bolas azules): botón 💧 grande + tocar un objetivo en pantalla ----
  function makeCannon({ targets, hitR = 2.6, cone = .78, onHit }) {
    const N = 16, g = new THREE.SphereGeometry(.45, 10, 8), m = new THREE.MeshBasicMaterial({ color: 0x59d0ff }), im = new THREE.InstancedMesh(g, m, N), balls = Array.from({ length: N }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tg: null }));
    im.frustumCulled = false; scene.add(im); for (let i = 0; i < N; i++) hide(im, i); im.instanceMatrix.needsUpdate = true;
    let bi = 0, cd = 0, firing = false;
    const eyeY = () => { const r = K.getRide?.(); return player.y + (r ? ({ moto: 1.9, jeep: 2.1, heli: 2.4, boat: 2.0 }[r] || 2) : 1.45); };
    function fire(target) {
      const b = balls[bi]; bi = (bi + 1) % N; const ox = player.x, oy = eyeY(), oz = player.z;
      camera.getWorldDirection(v3); let dx = camera.position.x + v3.x * 34 - ox, dy = camera.position.y + v3.y * 34 - oy, dz = camera.position.z + v3.z * 34 - oz;
      if (target) { dx = target.x - ox; dy = target.y - oy; dz = target.z - oz; }
      const L = Math.hypot(dx, dy, dz) || 1, S = 24;
      Object.assign(b, { on: true, x: ox - Math.sin(player.yaw) * .6, y: oy, z: oz - Math.cos(player.yaw) * .6, vx: dx / L * S, vy: dy / L * S + (target ? .5 : 2.5), vz: dz / L * S, t: 0, tg: target || null }); sfx('bubble');
    }
    const btn = mk('button', 'position:absolute;right:196px;bottom:196px;width:124px;height:124px;border-radius:50%;border:4px solid #d9b45a;padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,#2f4a7a,#121a33);box-shadow:0 0 0 3px rgba(0,0,0,.5),0 0 22px rgba(89,208,255,.6),0 8px 16px rgba(0,0,0,.4);-webkit-tap-highlight-color:transparent', '<span style="font-size:70px;line-height:1;pointer-events:none;filter:drop-shadow(0 0 8px #59d0ff)">💧</span>');
    btn.setAttribute('aria-label', 'Cañón de agua'); host.append(btn);
    const lay = () => { const port = host.clientHeight > host.clientWidth; btn.style.right = port ? '50px' : '196px'; btn.style.bottom = port ? '574px' : '196px'; };
    lay(); window.addEventListener('resize', lay);
    const on = e => { e.preventDefault(); e.stopPropagation(); btn.setPointerCapture?.(e.pointerId); firing = true; btn.style.transform = 'translateY(6px)'; if (cd <= 0) { fire(null); cd = .28; } };
    const off = () => { firing = false; btn.style.transform = ''; };
    btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
    const onTap = e => {
      if (e.target.closest?.('button') || cd > 0) return; const r = host.getBoundingClientRect(); let bt = null, bd = 110;
      for (const t of targets()) { const p = screenOf(t.x, t.y, t.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd && dist(t.x, t.z) < 80) { bd = d; bt = t; } }
      if (bt) { fire(bt); cd = .26; }
    };
    host.addEventListener('pointerdown', onTap, true);
    return {
      btn, balls, fire,
      update(dt) {
        cd -= dt; if (firing && cd <= 0) { fire(null); cd = .28; }
        for (let i = 0; i < N; i++) {
          const b = balls[i]; if (!b.on) continue; b.t += dt; const sp = Math.hypot(b.vx, b.vy, b.vz) || 1; let tg = b.tg && b.tg.alive ? b.tg : null;
          if (!tg) { let bd = 1e9; for (const t of targets()) { const dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, d = Math.hypot(dx, dy, dz); if (d < 1 || d > 50 || (dx * b.vx + dy * b.vy + dz * b.vz) / (d * sp) < cone) continue; if (d < bd) { bd = d; tg = t; } } }
          if (tg) { const dx = tg.x - b.x, dy = tg.y - b.y, dz = tg.z - b.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, 4 * dt); b.vx += (dx / d * sp - b.vx) * k; b.vy += (dy / d * sp - b.vy) * k; b.vz += (dz / d * sp - b.vz) * k; } else b.vy -= 9 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
          let hit = false; for (const t of targets()) if (Math.hypot(t.x - b.x, t.y - b.y, t.z - b.z) < hitR) { onHit(t); hit = true; break; }
          if (hit || b.t > 3.2 || b.y < 5 || world.solidAt(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z))) { if (hit || b.t < 3.2) burst(b.x, b.y, b.z, 0x59d0ff); b.on = false; hide(im, i); } else put(im, i, b.x, b.y, b.z, 1);
        }
        im.instanceMatrix.needsUpdate = true;
      },
      dispose() { host.removeEventListener('pointerdown', onTap, true); window.removeEventListener('resize', lay); btn.remove(); dropIM(im); g.dispose(); m.dispose(); },
    };
  }

  // ---- anillos grandes de pie (atravesarlos): materiales compartidos ----
  const torusG = new THREE.TorusGeometry(3.1, .3, 8, 28), torusMs = { gold: new THREE.MeshBasicMaterial({ color: 0xffd23f }), dim: new THREE.MeshBasicMaterial({ color: 0x4b5278 }), red: new THREE.MeshBasicMaterial({ color: 0xff5a3a }) };
  const flash = (color, ms = 700) => { const f = mk('div', `position:absolute;inset:0;background:${color};z-index:9;pointer-events:none;opacity:0`); host.append(f); anim(f, [{ opacity: 0 }, { opacity: .95, offset: .35 }, { opacity: 0 }], { duration: ms }).finished.then(() => f.remove(), () => f.remove()); };

  // ======================================================================== BARRIO ========================================================================
  // ---- 🏃 persecución genérica: perrito escapado (barrio) y robot-mascota del hospital. Corre por las calles, se cansa y descansa; al cogerlo, te sigue hasta su casa. ----
  function chase({ geo, icon, homeIcon, speed, flee, start, homePick, rewardC, rewardS, face, rest = '💤' }) {
    const mesh = meshOf(geo), spr = sprite(rest, 1.6, { depthTest: false }), homeSpr = sprite(homeIcon, 2.6, { depthTest: false }); homeSpr.visible = false; spr.visible = false;
    const beacons = beaconSet(1, 0xffd266), R = { i: start[0], j: start[1], pi: -1, pj: -1, ti: start[0], tj: start[1], lane: (Math.random() < .5 ? -1 : 1) * rnd(1, 2.2), x: GRID[start[0]], z: GRID[start[1]], yaw: 0, st: 'run', tired: 0, rest: 0, y: GY1, ph: rnd(0, 6) }, home = { x: 0, z: 0 };
    R.x += R.lane; R.z += R.lane; const ev = { n: 0, total: 2, done: false, dur: 240, runner: R, home };
    const nextNode = () => {
      const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [R.i + a, R.j + b]).filter(([a, b]) => a >= 0 && a <= 4 && b >= 0 && b <= 4 && !(a === R.pi && b === R.pj)); if (!c.length) return [R.pi, R.pj];
      if (Math.random() < .6) { c.sort((p, q) => Math.hypot(GRID[q[0]] - player.x, GRID[q[1]] - player.z) - Math.hypot(GRID[p[0]] - player.x, GRID[p[1]] - player.z)); return c[0]; } return pick(c);
    };
    [R.ti, R.tj] = nextNode();
    function catchIt() { R.st = 'follow'; ev.n = 1; sfx('ok'); sfx('star'); puff(R.x, GY1 + 1.5, R.z, COLS, icon); life.give(2); const h = homePick(R); home.x = h[0]; home.z = h[1]; homeSpr.visible = true; spr.visible = false; }
    Object.assign(ev, {
      update(dt, time) {
        const d = dist(R.x, R.z), low = lowOK(), r = riding();
        if (R.st === 'run' || R.st === 'rest') {
          const fleeing = d < 9 && R.st === 'run';
          if (R.st === 'rest') { R.rest -= dt; spr.visible = true; spr.position.set(R.x, GY1 + 2.6 + Math.sin(time * 3) * .15, R.z); if (R.rest <= 0) { R.st = 'run'; R.tired = 0; spr.visible = false; } }
          else {
            R.tired += fleeing ? dt : dt * .2; if (R.tired > 3.4) { R.st = 'rest'; R.rest = 3; }
            const tx = GRID[R.ti] + R.lane, tz = GRID[R.tj] + R.lane, dx = tx - R.x, dz = tz - R.z, dd = Math.hypot(dx, dz);
            if (dd < .8) { R.pi = R.i; R.pj = R.j; R.i = R.ti; R.j = R.tj; [R.ti, R.tj] = nextNode(); } else { const m = Math.min(dd, (fleeing ? flee : speed) * dt); R.x += dx / dd * m; R.z += dz / dd * m; R.yaw = lerpAng(R.yaw, Math.atan2(dx, dz), dt * 8); }
          }
          if (d < (R.st === 'rest' ? 2.8 : 2.3) && low) catchIt();
          R.y = GY1 + (R.st === 'run' ? Math.abs(Math.sin(time * 9 + R.ph)) * .18 : 0);
        } else if (R.st === 'follow') {
          const dx = player.x - R.x, dz = player.z - R.z, dd = Math.hypot(dx, dz);
          if (dd > 28) { R.x = player.x - 2; R.z = player.z - 2; } else if (dd > 2) { const m = Math.min(dd - 2, (4 + dd * 2.4) * dt); R.x += dx / dd * m; R.z += dz / dd * m; R.yaw = lerpAng(R.yaw, Math.atan2(dx, dz), dt * 8); }
          R.y = (r ? Math.max(GY1, player.y - 1.2) : GY1) + Math.abs(Math.sin(time * 9 + R.ph)) * .16;
          if (Math.hypot(home.x - player.x, home.z - player.z) < 4.5 && lowOK()) { R.st = 'home'; R.t = 0; R.sx = R.x; R.sz = R.z; ev.n = 2; sfx('ok'); sfx('star'); puff(home.x, GY1 + 2, home.z, COLS, '❤️'); reward(ev, rewardC, rewardS); }
        } else { // en casa: salta y da vueltas contento
          R.t += dt; const e = Math.min(1, R.t / .8); R.x = R.sx + (home.x - R.sx) * e; R.z = R.sz + (home.z - R.sz) * e; R.y = GY1 + Math.abs(Math.sin(R.t * 6)) * .6; R.yaw += dt * 5;
        }
        mesh.position.set(R.x, R.y, R.z); mesh.rotation.y = R.yaw; mesh.scale.y = R.st === 'rest' ? .86 : 1;
        homeSpr.position.set(home.x, GY1 + 5.4 + Math.sin(time * 3) * .3, home.z); beacons.set(0, home.x, GY1, home.z, R.st === 'follow', time, 1, 2.4);
      },
      target: () => (R.st === 'follow' ? { x: home.x, y: GY1 + 4, z: home.z, icon: homeIcon } : R.st === 'home' ? null : { x: R.x, y: GY1 + 2, z: R.z, icon }),
      marks: () => (R.st === 'follow' ? [{ x: home.x, z: home.z, icon: homeIcon, s: 66, ring: '#ffd266' }] : R.st === 'home' ? [] : [{ x: R.x, z: R.z, icon, s: 54, ring: '#ffd266' }]),
      prog: () => ({ n: ev.n, total: 2, extra: R.st === 'follow' ? icon : '' }),
      cleanup() { dropMesh(mesh); dropSprite(spr); dropSprite(homeSpr); beacons.dispose(); },
      debug: { R, home, catchIt, toHome() { player.x = home.x; player.z = home.z; player.y = GY1 + .01; }, near() { player.x = R.x + 1.2; player.z = R.z; player.y = GY1 + .01; } },
    });
    void face; return ev;
  }
  const dogGeo = () => merge([
    P(BOX, 0, .85, 0, 0xb9773c, { sx: .62, sy: .55, sz: 1.2 }), P(BOX, 0, .74, .3, 0xf1e0c0, { sx: .56, sy: .3, sz: .5 }), P(BOX, 0, 1.3, .72, 0xb9773c, { sx: .54, sy: .5, sz: .5 }), P(BOX, 0, 1.15, 1.08, 0xf1e0c0, { sx: .3, sy: .22, sz: .32 }), P(BOX, 0, 1.22, 1.26, 0x14141c, { sx: .12, sy: .1, sz: .06 }),
    P(BOX, -.31, 1.3, .66, 0x6b3f20, { sx: .1, sy: .42, sz: .22 }), P(BOX, .31, 1.3, .66, 0x6b3f20, { sx: .1, sy: .42, sz: .22 }), P(BOX, -.12, 1.4, .98, 0x14141c, { sx: .07, sy: .07, sz: .04 }), P(BOX, .12, 1.4, .98, 0x14141c, { sx: .07, sy: .07, sz: .04 }),
    P(BOX, 0, 1.18, -.72, 0xb9773c, { sx: .12, sy: .12, sz: .55, rx: -.7 }), P(BOX, 0, 1.0, .84, 0xd8334a, { sx: .4, sy: .1, sz: .1 }), // cola y collar
    ...[[-.2, .45], [.2, .45], [-.2, -.45], [.2, -.45]].map(([x, z]) => P(BOX, x, .3, z, 0xa56730, { sx: .17, sy: .6, sz: .17 })),
  ]);
  const petBot = () => merge([ // robot-mascota del hospital: cuerpo blanco con cruz roja, cabeza cuadrada con ojos de neón, antena dorada, ruedas
    P(BOX, 0, .85, 0, 0xeaf1f7, { sx: .85, sy: .65, sz: 1.1 }), P(BOX, 0, .86, -.56, 0xe23b3b, { sx: .5, sy: .16, sz: .04 }), P(BOX, 0, .86, -.56, 0xe23b3b, { sx: .16, sy: .5, sz: .04 }),
    P(BOX, 0, 1.45, .4, 0xd6e2ee, { sx: .78, sy: .62, sz: .66 }), P(BOX, 0, 1.46, .74, 0x18202e, { sx: .62, sy: .38, sz: .04 }), P(BOX, -.17, 1.48, .77, 0x44f0ff, { sx: .15, sy: .15, sz: .04 }), P(BOX, .17, 1.48, .77, 0x44f0ff, { sx: .15, sy: .15, sz: .04 }),
    P(BOX, 0, 1.95, .4, 0x8892a6, { sx: .05, sy: .4, sz: .05 }), P(SPH, 0, 2.2, .4, 0xffc94a, { sx: .12, sy: .12, sz: .12 }), P(BOX, 0, .58, .0, 0x46e0c0, { sx: .9, sy: .08, sz: 1.14 }),
    ...[[-.5, .4], [.5, .4], [-.5, -.4], [.5, -.4]].map(([x, z]) => P(CYL, x, .3, z, 0x2a2e3c, { sx: .3, sy: .2, sz: .3, rz: Math.PI / 2 })),
  ]);
  const farFromPlayer = (min, max) => { const c = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const d = Math.hypot(GRID[i] - player.x, GRID[j] - player.z); if (d > min && d < max) c.push([i, j]); } return c.length ? pick(c) : [2, 2]; };
  const homeAddr = (R, minD = 36, maxD = 110, around = null) => { const c = []; for (let k = 0; k < 60; k++) { const i = irnd(0, 4), t = rnd(14, 186), p = Math.random() < .5 ? [GRID[i] + rnd(-2, 2), t] : [t, GRID[i] + rnd(-2, 2)], d = Math.hypot(p[0] - R.x, p[1] - R.z), dp = Math.hypot(p[0] - player.x, p[1] - player.z); if (d > minD && d < maxD && dp > 14 && !(p[0] > 104 && p[0] < 133 && p[1] > 104 && p[1] < 133)) c.push(p); } return c.length ? pick(c) : (around || [GRID[2], GRID[0]]); };

  // ---- 🐕 perrito escapado (barrio, común): corre entre las casas; cógelo (se cansa y descansa) y llévalo a su casa ----
  BUILD.perro = () => chase({ geo: dogGeo(), icon: '🐕', homeIcon: '🏠', speed: easy ? 1.8 : 2.4, flee: easy ? 3.1 : 4.3, start: farFromPlayer(18, 90), homePick: R => homeAddr(R), rewardC: 9, rewardS: Math.random() < .5 ? 1 : 0, rest: '💤' });
  // ---- 🩺 robot-mascota del hospital (hospital, raro): se escapó; cógelo y devuélvelo al hospital ----
  BUILD.mascota = () => chase({ geo: petBot(), icon: '🤖', homeIcon: '🏥', speed: easy ? 2 : 2.8, flee: easy ? 3.3 : 4.8, start: [1, 2], homePick: () => [HOSPITAL.x, HOSPITAL.z], rewardC: 20, rewardS: 2, rest: '🔋' });

  // ---- 🤖 robot del vecino (barrio, raro): "mercadillo" — 3 piezas por las aceras → llevarlas al robot estropeado ----
  const robotGeo = fixed => merge([
    P(BOX, -.4, .55, 0, 0x7a8196, { sx: .4, sy: 1.1, sz: .5 }), P(BOX, .4, .55, 0, 0x7a8196, { sx: .4, sy: 1.1, sz: .5 }), P(BOX, 0, 1.75, 0, 0xc9d3e0, { sx: 1.5, sy: 1.4, sz: .95 }), P(BOX, 0, 1.75, .5, 0xe23b3b, { sx: .8, sy: .5, sz: .05 }), P(BOX, 0, 1.4, .5, 0x44566e, { sx: .9, sy: .1, sz: .06 }),
    P(BOX, -1.0, 1.9, 0, 0x7a8196, { sx: .35, sy: 1.1, sz: .4, rz: fixed ? 0 : .5 }), P(BOX, 1.0, 1.9, 0, 0x7a8196, { sx: .35, sy: 1.1, sz: .4, rz: fixed ? 0 : -.2 }),
    P(BOX, 0, 2.85, 0, 0xdfe7f1, { sx: 1.05, sy: .8, sz: .85, rz: fixed ? 0 : .22 }), P(BOX, 0, 2.85, .44, 0x14202e, { sx: .85, sy: .42, sz: .05, rz: fixed ? 0 : .22 }),
    P(BOX, -.25, 2.88, .48, fixed ? 0x5bff9a : 0x4a4f62, { sx: .2, sy: .2, sz: .04 }), P(BOX, .25, 2.88, .48, fixed ? 0x5bff9a : 0x4a4f62, { sx: .2, sy: .2, sz: .04 }),
    P(BOX, 0, 3.5, 0, 0x8892a6, { sx: .06, sy: .45, sz: .06, rz: fixed ? 0 : .5 }), P(SPH, fixed ? 0 : .12, fixed ? 3.8 : 3.65, 0, fixed ? 0xffd23f : 0x7a6a3a, { sx: .15, sy: .15, sz: .15 }),
  ]);
  const gearGeo = () => merge([P(CYL, 0, 0, 0, 0xffc94a, { sx: .5, sy: .16, sz: .5 }), P(CYL, 0, .02, 0, 0x2a2e3c, { sx: .2, sy: .18, sz: .2 }), ...Array.from({ length: 8 }, (_, k) => P(BOX, Math.cos(k * .785) * .58, 0, Math.sin(k * .785) * .58, 0xffc94a, { sx: .2, sy: .16, sz: .2, ry: -k * .785 }))]);
  BUILD.robot = () => {
    const rp = streetPtNear(player.x, player.z, 24, 80), rbx = rp[0], rbz = rp[1], gp = [];
    for (let k = 0; k < 100 && gp.length < 3; k++) { const p = streetPtNear(rbx, rbz, 22, 85); if (Math.hypot(p[0] - player.x, p[1] - player.z) > 10 && gp.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 20)) gp.push(p); }
    while (gp.length < 3) gp.push(streetPtNear(rbx, rbz, 15, 90));
    const broken = meshOf(robotGeo(false)), fixed = meshOf(robotGeo(true)); fixed.visible = false; broken.position.set(rbx, GY1, rbz); fixed.position.set(rbx, GY1, rbz);
    const g = gather(gp, gearGeo(), { lift: .8, spin: 2 }), beacons = beaconSet(4, 0xffc94a), head = sprite('🔧❓', 2.2, { depthTest: false }), carry = sprite('⚙️', 1.4, { depthTest: false }); carry.visible = false;
    const ev = { n: 0, total: 4, done: false, carry: 0, dur: 300, ft: 0, robot: { x: rbx, z: rbz } };
    Object.assign(ev, {
      update(dt, time) {
        g.draw(time); const yaw = Math.atan2(player.x - rbx, player.z - rbz) * (ev.done ? 0 : .5); broken.rotation.y = fixed.rotation.y = yaw;
        g.items.forEach((it, i) => { beacons.set(i, it.x, GY1, it.z, it.alive, time, .7, 1.2); if (it.alive && ok(it.x, it.z, 2.6)) { g.kill(i); ev.carry++; ev.n++; sfx('pop'); burst(it.x, GY1 + 1, it.z, 0xffc94a); puff(it.x, GY1 + 1.5, it.z, COLS, '🔩'); life.give(1); } });
        if (ev.carry >= 3 && !ev.done && ok(rbx, rbz, 4.5)) { // arreglado: se enciende, baila y ¡hola!
          ev.carry = 0; ev.n = 4; broken.visible = false; fixed.visible = true; retex(head, '🤖💚', 2.2); sfx('ok'); sfx('star'); burst(rbx, GY1 + 2, rbz, 0x5bff9a); puff(rbx, GY1 + 4, rbz, COLS, '🤖'); say('', { icons: ['🤖', '💚'], key: 'robotito', line: ['robotito', 'gracias'] }); reward(ev, 15, 2);
        }
        if (ev.done) { ev.ft += dt; fixed.position.y = GY1 + Math.abs(Math.sin(ev.ft * 6)) * .5; fixed.rotation.y = Math.sin(ev.ft * 4) * .8; }
        beacons.set(3, rbx, GY1, rbz, ev.carry >= 3 && !ev.done, time, 1, 1.8); head.position.set(rbx, GY1 + 6.6 + Math.sin(time * 3) * .2, rbz);
        carry.visible = ev.carry > 0; if (carry.visible) carry.position.set(player.x, player.y + ({ moto: 3.2, jeep: 3.7, heli: 4.2, boat: 4.6 }[K.getRide?.()] || 2.8) + Math.sin(time * 4) * .12, player.z);
      },
      target() { if (ev.carry >= 3 || (ev.carry > 0 && !g.left())) return { x: rbx, y: GY1 + 4, z: rbz, icon: '🤖' }; const a = near(g.items, player.x, player.z); return a ? { x: a.x, y: GY1 + 2, z: a.z, icon: '⚙️' } : { x: rbx, y: GY1 + 4, z: rbz, icon: '🤖' }; },
      marks: () => [{ x: rbx, z: rbz, icon: '🤖', badge: ev.carry >= 3 ? '⚙️' : '❓', s: 62, ring: '#46d8ff' }, ...g.items.filter(a => a.alive).map(a => ({ x: a.x, z: a.z, icon: '⚙️', s: 46, ring: '#ffc94a' }))],
      prog: () => ({ n: ev.n, total: 4, extra: ev.carry ? '⚙️'.repeat(ev.carry) : '' }),
      cleanup() { dropMesh(broken); dropMesh(fixed); g.dispose(); beacons.dispose(); dropSprite(head); dropSprite(carry); },
      debug: { g, robot: ev.robot, take() { g.items.forEach((it, i) => { if (it.alive) { g.kill(i); ev.carry++; ev.n++; } }); }, toRobot() { player.x = rbx + 2.5; player.z = rbz; player.y = GY1 + .01; } },
    });
    return ev;
  };
  function streetPtNear(cx, cz, min, max) { for (let k = 0; k < 80; k++) { const i = irnd(0, 4), t = rnd(14, 186), p = Math.random() < .5 ? [GRID[i] + rnd(-2.5, 2.5), t] : [t, GRID[i] + rnd(-2.5, 2.5)], d = Math.hypot(p[0] - cx, p[1] - cz); if (d >= min && d <= max && !(p[0] > 104 && p[0] < 133 && p[1] > 104 && p[1] < 133)) return p; } return [GRID[irnd(0, 4)], rnd(30, 170)]; }

  // ======================================================================== PARQUE ========================================================================
  // ---- 🍂 tormenta de hojas (parque, común): 8 montones brillantes por el parque, entre hojas que caen ----
  BUILD.hojas = () => {
    const pts = [];
    for (let k = 0; k < 300 && pts.length < 8; k++) { const p = openSpot(irnd(60, 92), irnd(60, 92), 0); if (surfY(p[0] | 0, p[1] | 0) === GY1 && pts.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 8) && !(Math.abs(p[0] - 87) < 8 && Math.abs(p[1] - 66) < 6)) pts.push(p); }
    while (pts.length < 8) pts.push([62 + pts.length * 4, 90]);
    const LC = [0xe8742a, 0xf2b630, 0xb8402a, 0xd98a2e, 0xf0d24a];
    const pileG = merge([...[[0, .35, 0, .95], [.55, .25, .2, .6], [-.5, .25, -.2, .65], [.1, .22, -.6, .55], [-.2, .2, .6, .5]].map(([x, y, z, r], k) => P(SPH, x, y, z, LC[k % 5], { sx: r, sy: r * .6, sz: r })), P(BOX, .3, .72, .1, 0xf2b630, { sx: .3, sy: .04, sz: .2, ry: .6 }), P(BOX, -.2, .6, .3, 0xe8742a, { sx: .3, sy: .04, sz: .2, ry: -.5 })]);
    const g = gather(pts, pileG, { lift: 0, bob: 0, spin: 0 }), beacons = beaconSet(8, 0xffa63a);
    const lf = P(BOX, 0, 0, 0, 0xffffff, { sx: .34, sy: .03, sz: .24 }), leafG = merge([lf]), L = instanced(leafG, 44), leaves = Array.from({ length: 44 }, (_, i) => ({ x: rnd(58, 94), y: rnd(GY1, GY1 + 12), z: rnd(58, 94), s: rnd(.7, 1.3), sp: rnd(.7, 1.5), ph: rnd(0, 6.28), c: LC[i % 5] }));
    leaves.forEach((l, i) => L.setColorAt(i, new THREE.Color(l.c))); L.instanceColor.needsUpdate = true; leafG.computeBoundingSphere?.();
    const ev = { n: 0, total: 8, done: false, dur: 220 };
    Object.assign(ev, {
      update(dt, time) {
        g.draw(time); for (const l of leaves) { l.y -= l.sp * dt; l.x += Math.sin(time * 1.3 + l.ph) * dt * 1.2; l.z += Math.cos(time * .9 + l.ph) * dt * .8; if (l.y < GY1 + .05) { l.y = GY1 + rnd(9, 13); l.x = rnd(58, 94); l.z = rnd(58, 94); } }
        leaves.forEach((l, i) => { D3.position.set(l.x, l.y, l.z); D3.rotation.set(time * 2 + l.ph, time * 1.5 + l.ph, time + l.ph); D3.scale.setScalar(l.s); D3.updateMatrix(); L.setMatrixAt(i, D3.matrix); }); L.instanceMatrix.needsUpdate = true;
        g.items.forEach((it, i) => { beacons.set(i, it.x, GY1, it.z, it.alive, time, .8, 1.1); if (it.alive && ok(it.x, it.z, 2.5)) { g.kill(i); ev.n++; sfx('pop'); burst(it.x, GY1 + .8, it.z, 0xe8742a); burst(it.x, GY1 + 1.4, it.z, 0xf2b630); coin(it.x, GY1 + 1.2, it.z); if (ev.n >= 8) reward(ev, 8, Math.random() < .5 ? 1 : 0); } });
      },
      target() { const a = near(g.items, player.x, player.z); return a && { x: a.x, y: GY1 + 2, z: a.z, icon: '🍂' }; },
      marks: () => g.items.filter(a => a.alive).map(a => ({ x: a.x, z: a.z, icon: '🍂', s: 50, ring: '#f08a24' })),
      prog: () => ({ n: ev.n, total: 8 }),
      cleanup() { g.dispose(); beacons.dispose(); dropIM(L); leafG.dispose(); pileG.dispose(); },
      debug: { g, takeAll() { g.items.forEach((it, i) => { if (it.alive) { player.x = it.x; player.z = it.z; player.y = GY1 + .01; } }); }, items: g.items },
    });
    return ev;
  };

  // ---- 🏁 pista americana (parque, poco común): 7 aros en orden, a pie; el reloj solo guarda tu récord ----
  BUILD.pista = () => {
    const CP = [[62, 80], [64, 63], [78, 62], [77, 76], [90, 78], [86, 90], [68, 90]].map(([x, z]) => openSpot(x, z, 4));
    const act = beaconSet(1, 0xffd23f), pend = beaconSet(CP.length, 0x5b73ff), done = beaconSet(CP.length, 0x4cff9a);
    const hurG = merge([P(BOX, -.9, .35, 0, 0xfff3e0, { sx: .1, sy: .7, sz: .1 }), P(BOX, .9, .35, 0, 0xfff3e0, { sx: .1, sy: .7, sz: .1 }), P(BOX, 0, .62, 0, 0xe23b3b, { sx: 1.9, sy: .14, sz: .1 }), P(BOX, 0, .62, 0, 0xffffff, { sx: .5, sy: .15, sz: .11 })]);
    const H = []; for (let i = 0; i < CP.length; i++) { const a = CP[i], b = CP[(i + 1) % CP.length]; H.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2]); }
    const hur = instanced(hurG, H.length); H.forEach((h, i) => put(hur, i, h[0], GY1, h[1], 1, h[2])); hur.instanceMatrix.needsUpdate = true;
    const best0 = Number(save?.get?.().life?.parkBest) || 0, ev = { n: 0, total: CP.length, done: false, dur: 420, el: 0, started: false, best: best0, cp: CP };
    Object.assign(ev, {
      update(dt, time) {
        if (ev.started && !ev.done) ev.el += dt; const cur = CP[ev.n];
        CP.forEach((c, i) => { pend.set(i, c[0], GY1, c[1], i > ev.n, time, .18, 1.1); done.set(i, c[0], GY1, c[1], i < ev.n, time, .1, .7); });
        if (cur) { act.set(0, cur[0], GY1, cur[1], true, time, 1.2, 1.35); if (ok(cur[0], cur[1], 3.2)) { ev.started = true; ev.n++; sfx('coin'); sfx('pop'); burst(cur[0], GY1 + 1, cur[1], 0xffd23f); puff(cur[0], GY1 + 1.5, cur[1], COLS, ev.n < CP.length ? '⭐' : '🏁'); life.give(1);
          if (ev.n >= CP.length) { const t = Math.round(ev.el), rec = !ev.best || t < ev.best; if (rec) { ev.best = t; stat('parkBest', () => t); } reward(ev, 8, rec ? 2 : 1); } } } else act.set(0, 0, 0, 0, false, time);
      },
      target() { const c = CP[ev.n]; return c && { x: c[0], y: GY1 + 3, z: c[1], icon: ev.n ? '➡️' : '🏁' }; },
      marks: () => CP.slice(ev.n).map((c, i) => ({ x: c[0], z: c[1], icon: i ? '⚪' : '🏁', s: i ? 36 : 56, ring: i ? '#5b73ff' : '#ffd23f' })),
      prog: () => ({ n: ev.n, total: CP.length, extra: ev.done ? '🏆' + ev.best : ev.started ? '⏱' + Math.floor(ev.el) : ev.best ? '🏆' + ev.best : '' }),
      cleanup() { act.dispose(); pend.dispose(); done.dispose(); dropIM(hur); hurG.dispose(); },
      debug: { CP, goTo(i) { const c = CP[i ?? ev.n]; player.x = c[0]; player.z = c[1]; player.y = GY1 + .01; } },
    });
    return ev;
  };

  // ---- 🌀 portal secreto (parque, raro): un portal aparece en el parque y lleva a la isla del cielo, donde hay un cofre ----
  BUILD.portal = () => {
    const base = openSpot(64, 90, 5), ISL = { x: SKY.x, z: SKY.z, y: SKY.y }, IP = { x: SKY.x + 5, z: SKY.z + 4 };
    const ringG = new THREE.TorusGeometry(2.3, .28, 10, 36), discG = new THREE.CircleGeometry(2.1, 28);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xb98cff }), discM = new THREE.MeshBasicMaterial({ color: 0x6a3cff, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), ring2M = new THREE.MeshBasicMaterial({ color: 0x4af0ff });
    const mkPortal = () => { const gr = new THREE.Group(), r1 = new THREE.Mesh(ringG, ringM), r2 = new THREE.Mesh(ringG, ring2M), d = new THREE.Mesh(discG, discM); r2.scale.setScalar(.82); gr.add(r1, r2, d); gr.userData = { r1, r2, d }; gr.visible = false; scene.add(gr); return gr; };
    const P1 = mkPortal(), P2 = mkPortal(), beacons = beaconSet(2, 0xa56cff);
    const chestBase = merge([P(BOX, 0, .5, 0, 0x6a4326, { sx: 1.7, sy: 1, sz: 1.1 }), P(BOX, -.55, .5, .56, 0xf2c14e, { sx: .16, sy: 1.02, sz: .05 }), P(BOX, .55, .5, .56, 0xf2c14e, { sx: .16, sy: 1.02, sz: .05 }), P(BOX, 0, .5, 0, 0xf2c14e, { sx: 1.72, sy: .12, sz: 1.12 })]);
    const lidG = merge([P(BOX, 0, .22, .55, 0x7a4d2c, { sx: 1.7, sy: .44, sz: 1.1 }), P(BOX, -.55, .22, .56, 0xf2c14e, { sx: .16, sy: .46, sz: 1.12 }), P(BOX, .55, .22, .56, 0xf2c14e, { sx: .16, sy: .46, sz: 1.12 }), P(BOX, 0, .38, 1.12, 0xffe08a, { sx: .3, sy: .3, sz: .06 })]);
    const chest = new THREE.Group(), cb = new THREE.Mesh(chestBase, MAT), lid = new THREE.Mesh(lidG, MAT); lid.position.set(0, 1.0, -.55); chest.add(cb, lid); chest.position.set(ISL.x, ISL.y + 1.1, ISL.z); chest.scale.setScalar(1.3); chest.visible = false; scene.add(chest);
    const sp = sprite('✨', 2.6, { depthTest: false }); sp.visible = false;
    const ev = { n: 0, total: 3, done: false, dur: 480, opened: false, openT: 0, away: false, tpT: 0 };
    const onIsland = () => player.y > 40 && Math.hypot(player.x - ISL.x, player.z - ISL.z) < 14;
    function go(x, z, yaw) { flash('#c8b0ff'); sfx('star'); sfx('event'); K.tp?.(x, z, yaw); ev.tpT = 1.2; }
    function enter() { ev.n = Math.max(ev.n, 1); ev.away = true; go(ISL.x - 5, ISL.z - 3, -2.4); }
    function openChest() { ev.opened = true; ev.openT = 0; ev.n = 2; sfx('fanfare'); sfx('coin'); burst(ISL.x, ISL.y + 2.4, ISL.z, 0xffd23f); burst(ISL.x, ISL.y + 3, ISL.z, 0xff7fb5); puff(ISL.x, ISL.y + 3, ISL.z, COLS, '💎'); life.give(14, 1); K.prize?.('eggs', 'portal'); }
    function back() { ev.away = false; ev.n = 3; go(base[0] + 3, base[1], 1.57); ev.backT = .9; }
    Object.assign(ev, {
      update(dt, time) {
        ev.tpT = Math.max(0, ev.tpT - dt); const isl = onIsland(), appear = Math.min(1, (ev.age = (ev.age || 0) + dt) / 1.5);
        P1.visible = !ev.done; P2.visible = ev.away || isl; chest.visible = true; sp.visible = isl && !ev.opened;
        for (const [pr, x, y, z] of [[P1, base[0], GY1 + 2.7, base[1]], [P2, IP.x, ISL.y + 3, IP.z]]) { pr.position.set(x, y, z); pr.rotation.y = Math.atan2(player.x - x, player.z - z); pr.scale.setScalar(appear * (1 + Math.sin(time * 4) * .03)); pr.userData.r1.rotation.z = time * .8; pr.userData.r2.rotation.z = -time * 1.2; pr.userData.d.rotation.z = time * 2; if (Math.random() < dt * 6 && pr.visible) burst(x + rnd(-1.5, 1.5), y + rnd(-1.5, 1.5), z + rnd(-1.5, 1.5), Math.random() < .5 ? 0xb98cff : 0x4af0ff); }
        beacons.set(0, base[0], GY1, base[1], P1.visible && !ev.away, time, 1.2, 1.2); beacons.set(1, IP.x, ISL.y + 1, IP.z, P2.visible && ev.opened, time, .8, 1);
        lid.rotation.x = -Math.min(1.9, (ev.openT += ev.opened ? dt : 0) * 3.2); chest.position.y = ISL.y + 1.1 + Math.sin(time * 2) * .05; sp.position.set(ISL.x, ISL.y + 4.2, ISL.z);
        if (ev.backT > 0 && (ev.backT -= dt) <= 0 && !ev.done) reward(ev, 8, 1);
        if (ev.tpT > 0) return;
        if (!ev.away && !ev.done && Math.hypot(player.x - base[0], player.z - base[1]) < 2.1 && Math.abs(player.y - GY1) < 4) enter();
        else if (isl && !ev.opened && Math.hypot(player.x - ISL.x, player.z - ISL.z) < 3 && Math.abs(player.y - ISL.y - 1) < 4) openChest();
        else if (isl && ev.opened && Math.hypot(player.x - IP.x, player.z - IP.z) < 2.3) back();
        else if (ev.away && !isl && player.y < 40 && ev.age > 4) ev.away = false; // se cayó de la isla: vuelve a buscar el portal del parque
      },
      target() { if (onIsland()) return ev.opened ? { x: IP.x, y: ISL.y + 4, z: IP.z, icon: '🌀' } : { x: ISL.x, y: ISL.y + 3, z: ISL.z, icon: '🧰' }; return { x: base[0], y: GY1 + 4, z: base[1], icon: '🌀' }; },
      marks: () => (onIsland() ? [] : [{ x: base[0], z: base[1], icon: '🌀', s: 62, ring: '#a56cff' }]),
      prog: () => ({ n: ev.n, total: 3, extra: onIsland() && !ev.opened ? '🧰' : '' }),
      cleanup() {
        if (onIsland()) K.tp?.(base[0] + 3, base[1], 1.57); // si el evento se acaba con Ian en la isla, vuelve al parque
        scene.remove(P1); scene.remove(P2); scene.remove(chest); dropSprite(sp); beacons.dispose(); for (const g of [ringG, discG, chestBase, lidG]) g.dispose(); for (const m of [ringM, discM, ring2M]) m.dispose();
      },
      debug: { base, ISL, IP, enter, openChest, back, onIsland, nearPortal() { player.x = base[0] + 1; player.z = base[1]; player.y = GY1 + .01; } },
    });
    return ev;
  };

  // ======================================================================== PLAYA ========================================================================
  // ---- 🏰 concurso de castillos de arena (playa, común): pon 12 bloques en la zona marcada de la arena ----
  const SZ = { x0: 120, z0: 159, x1: 124, z1: 163 };
  BUILD.castillo = () => {
    const N = 12, poleG = merge([P(BOX, 0, 1.2, 0, 0x6a4a2a, { sx: .14, sy: 2.4, sz: .14 }), P(BOX, .45, 2.05, 0, 0xffd23f, { sx: .8, sy: .5, sz: .05 }), P(BOX, .45, 2.05, 0, 0xe23b3b, { sx: .3, sy: .5, sz: .06 })]);
    const poles = instanced(poleG, 4); [[SZ.x0, SZ.z0], [SZ.x1 + 1, SZ.z0], [SZ.x0, SZ.z1 + 1], [SZ.x1 + 1, SZ.z1 + 1]].forEach(([x, z], i) => put(poles, i, x, GY1 - 1, z, 1, i * 1.57)); poles.instanceMatrix.needsUpdate = true;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(SZ.x1 - SZ.x0 + 1, SZ.z1 - SZ.z0 + 1), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending })); pl.rotation.x = -Math.PI / 2; pl.position.set((SZ.x0 + SZ.x1 + 1) / 2, GY1 + .04, (SZ.z0 + SZ.z1 + 1) / 2); pl.frustumCulled = false; scene.add(pl);
    const cx = (SZ.x0 + SZ.x1 + 1) / 2, cz = (SZ.z0 + SZ.z1 + 1) / 2, beacons = beaconSet(1, 0xffe08a), hint = sprite('🧱', 2, { depthTest: false }), crab = sprite('🦀', 2.4), ev = { n: 0, total: N, done: false, dur: 420, count: 0, pt: 0 };
    crab.center.set(.5, 0); crab.position.set(SZ.x1 + 3.5, GY1, cz);
    function count() { let c = 0; /* las palmeras de al lado no cuentan */ for (let x = SZ.x0; x <= SZ.x1; x++) for (let z = SZ.z0; z <= SZ.z1; z++) { if (!world.loaded(x, z)) continue; for (let y = GY1; y <= GY1 + 5; y++) { const id = world.get(x, y, z); if (id !== 0 && id !== B.PALMAS && id !== B.PALMA) c++; } } return c; }
    Object.assign(ev, {
      update(dt, time) {
        ev.pt -= dt; if (ev.pt <= 0 && !ev.done) { ev.pt = .35; const c = count(); if (c > ev.count) { sfx('pop'); burst(cx, GY1 + 1.5, cz, 0xf3d58a); } ev.count = c; ev.n = Math.min(N, c); if (c >= N) { retex(crab, '🦀', 2.4); retex(hint, '👍', 2.4); sfx('star'); puff(cx, GY1 + 3, cz, COLS, '🏆'); reward(ev, 10, 1); } }
        beacons.set(0, cx, GY1, cz, !ev.done, time, .7, 2.3); hint.position.set(cx, GY1 + 3.4 + Math.sin(time * 3) * .3, cz); hint.visible = !ev.done || time % 1 < .8;
        crab.position.y = GY1 + (ev.done ? Math.abs(Math.sin(time * 7)) * .9 : Math.abs(Math.sin(time * 1.5)) * .15); crab.position.x = SZ.x1 + 3.5 + Math.sin(time * .8) * .8;
      },
      target: () => ({ x: cx, y: GY1 + 3, z: cz, icon: '🏰' }),
      marks: () => [{ x: cx, z: cz, icon: '🏰', s: 62, ring: '#f3d58a' }],
      prog: () => ({ n: ev.n, total: N }),
      cleanup() { dropIM(poles); poleG.dispose(); scene.remove(pl); pl.geometry.dispose(); pl.material.dispose(); beacons.dispose(); dropSprite(hint); dropSprite(crab); },
      debug: { zone: SZ, count, build() { for (let i = 0; i < N; i++) window.__wvDebug?.placeAt(SZ.x0 + (i % 4), GY1 + (i / 4 | 0), SZ.z0 + 1, B.SAND); }, near() { player.x = cx; player.z = SZ.z1 + 4; player.y = GY1 + .01; } },
    });
    return ev;
  };

  // ---- 🐬 delfín perdido (playa, raro): guíalo con la barca (o nadando) desde la bahía hasta el mar abierto ----
  const SEA = { x: 102, z: 228 }, WY = 23.9;
  BUILD.delfin = () => {
    const dg = merge([P(SPH, 0, 0, 0, 0x6f8fb0, { sx: .75, sy: .72, sz: 2.2 }), P(SPH, 0, -.22, .1, 0xe6eef7, { sx: .62, sy: .42, sz: 1.9 }), P(BOX, 0, -.05, 2.25, 0x7c9cbc, { sx: .26, sy: .22, sz: .7 }), P(CONE, 0, .85, -.2, 0x56759a, { sx: .14, sy: .65, sz: .55, rx: -.35 }),
      P(BOX, -.32, .1, -2.4, 0x56759a, { sx: .6, sy: .08, sz: .4, ry: -.5 }), P(BOX, .32, .1, -2.4, 0x56759a, { sx: .6, sy: .08, sz: .4, ry: .5 }), P(BOX, -.7, -.35, .6, 0x56759a, { sx: .5, sy: .06, sz: .35, ry: .6, rz: -.4 }), P(BOX, .7, -.35, .6, 0x56759a, { sx: .5, sy: .06, sz: .35, ry: -.6, rz: .4 }),
      P(SPH, -.38, .22, 1.5, 0x10141e, { sx: .07, sy: .07, sz: .07 }), P(SPH, .38, .22, 1.5, 0x10141e, { sx: .07, sy: .07, sz: .07 })]);
    const dm = meshOf(dg), Dl = { x: 118, z: 184, cx: 118, cz: 184, yaw: 0, st: 'lost', y: WY, jp: 0, rx: 0 }, head = sprite('🐬❓', 2.4, { depthTest: false }), beacons = beaconSet(1, 0x66d9ff);
    const buoyG = merge([P(CONE, 0, .6, 0, 0xe23b3b, { sx: .5, sy: 1.2, sz: .5 }), P(CYL, 0, .5, 0, 0xffffff, { sx: .52, sy: .22, sz: .52 }), P(SPH, 0, 1.3, 0, 0xffd23f, { sx: .14, sy: .14, sz: .14 })]), buoys = instanced(buoyG, 2);
    [[SEA.x - 6, SEA.z], [SEA.x + 6, SEA.z]].forEach(([x, z], i) => put(buoys, i, x, WY, z, 1.6)); buoys.instanceMatrix.needsUpdate = true;
    const hadBoat = !!K.boat?.summon(110, 24, 176, 0), ev = { n: 0, total: 2, done: false, dur: 420, dolphin: Dl, hadBoat };
    const inW = () => world.get(Math.floor(player.x), 23, Math.floor(player.z)) === B.WATER && player.y < 26;
    Object.assign(ev, {
      update(dt, time) {
        const lead = inW(), d = dist(Dl.x, Dl.z); let jump = 0;
        if (Dl.st === 'lost') { const a = time * .5; Dl.x = Dl.cx + Math.cos(a) * 4; Dl.z = Dl.cz + Math.sin(a) * 4; Dl.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); jump = Math.max(0, Math.sin(time * 1.4)) * .9; if (lead && d < 16) { Dl.st = 'follow'; ev.n = 1; retex(head, '🐬💙', 2.4); sfx('ok'); sfx('star'); puff(Dl.x, WY + 2, Dl.z, COLS, '💙'); life.give(2); } }
        else if (Dl.st === 'follow') {
          if (!lead && d > 22) { Dl.st = 'lost'; Dl.cx = Dl.x; Dl.cz = Dl.z; ev.n = 0; retex(head, '🐬❓', 2.4); }
          else { const dx = player.x - Dl.x, dz = player.z - Dl.z, dd = Math.hypot(dx, dz); if (dd > 4.5) { const m = Math.min(dd - 4.5, (3 + dd * 1.5) * dt); Dl.x += dx / dd * m; Dl.z += dz / dd * m; Dl.yaw = lerpAng(Dl.yaw, Math.atan2(dx, dz), dt * 5); } const p = (time * .8) % 1; jump = p < .4 ? Math.sin(p / .4 * Math.PI) * 1.9 : 0; }
          if (Math.hypot(SEA.x - Dl.x, SEA.z - Dl.z) < 7) { Dl.st = 'free'; ev.n = 2; sfx('ok'); sfx('star'); puff(Dl.x, WY + 2.5, Dl.z, COLS, '🎉'); reward(ev, 18, 2); }
        } else { Dl.z += 6 * dt; Dl.yaw = lerpAng(Dl.yaw, 0, dt * 4); const p = (time * 1.1) % 1; jump = p < .5 ? Math.sin(p / .5 * Math.PI) * 2.6 : 0; }
        Dl.jp += (jump - Dl.jp) * Math.min(1, dt * 12); dm.position.set(Dl.x, WY + Dl.jp - .1, Dl.z); dm.rotation.set(Dl.jp > .1 ? -Math.cos((time * 3) % 6.28) * .5 : 0, Dl.yaw, 0);
        head.position.set(Dl.x, WY + 3.3 + Dl.jp, Dl.z); beacons.set(0, SEA.x, WY, SEA.z, Dl.st === 'follow', time, 1.4, 2.6);
      },
      target() { if (Dl.st === 'follow') return { x: SEA.x, y: GY1 + 3, z: SEA.z, icon: '🌊' }; if (!inW() && K.getRide?.() !== 'boat') return { x: 110, y: GY1 + 2, z: 176, icon: '⛵' }; return { x: Dl.x, y: GY1 + 3, z: Dl.z, icon: '🐬' }; },
      marks: () => (Dl.st === 'free' ? [] : [{ x: Dl.x, z: Dl.z, icon: '🐬', badge: Dl.st === 'follow' ? '💙' : '❓', s: 58, ring: '#4aa8ff' }, ...(Dl.st === 'follow' ? [{ x: SEA.x, z: SEA.z, icon: '🌊', s: 60, ring: '#66d9ff' }] : [])]),
      prog: () => ({ n: ev.n, total: 2, extra: Dl.st === 'follow' ? '🐬' : '' }),
      cleanup() { dropMesh(dm); dropSprite(head); beacons.dispose(); dropIM(buoys); buoyG.dispose(); K.boat?.restore(); },
      debug: { Dl, SEA, find() { Dl.st = 'follow'; ev.n = 1; retex(head, '🐬💙', 2.4); }, finish() { Dl.st = 'follow'; Dl.x = SEA.x; Dl.z = SEA.z - 3; } },
    });
    return ev;
  };

  // ======================================================================== HOSPITAL ========================================================================
  // ---- 💊 reparto de medicinas (hospital, común): recoge las cajas en la puerta y llévalas a 3 casas (a pie o en vehículo) ----
  const ADDR = [[4, 76], [52, 76], [28, 52], [28, 100], [4, 100], [52, 52], [52, 100], [76, 100], [4, 52], [76, 52]];
  BUILD.medicinas = () => {
    const pts = ADDR.map(p => p.slice()).sort(() => Math.random() - .5).filter((p, i, a) => a.slice(0, i).every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 24)).slice(0, 3); while (pts.length < 3) pts.push(ADDR[pts.length]);
    const boxG = merge([P(BOX, 0, .4, 0, 0xf4f6fa, { sx: .9, sy: .7, sz: .7 }), P(BOX, 0, .4, .36, 0xe23b3b, { sx: .5, sy: .16, sz: .04 }), P(BOX, 0, .4, .36, 0xe23b3b, { sx: .16, sy: .5, sz: .04 }), P(BOX, 0, .78, 0, 0x46e0c0, { sx: .96, sy: .1, sz: .76 })]);
    const crate = instanced(boxG, 3), beacons = beaconSet(4, 0xff5a6e), carry = sprite('💊', 1.4, { depthTest: false }), houses = pts.map(() => sprite('🏠', 2.4, { depthTest: false })), got = [false, false, false]; carry.visible = false;
    const ev = { n: 0, total: 4, done: false, dur: 300, carry: 0, taken: false, pts };
    Object.assign(ev, {
      update(dt, time) {
        const px = HOSPITAL.x, pz = HOSPITAL.z;
        for (let i = 0; i < 3; i++) { if (!ev.taken) put(crate, i, px - 1.6 + i * 1.6, GY1 + Math.abs(Math.sin(time * 2 + i)) * .12, pz + 1.2, 1.3, time * .6 + i); else hide(crate, i); } crate.instanceMatrix.needsUpdate = true;
        beacons.set(3, px, GY1, pz, !ev.taken, time, 1, 2.2);
        if (!ev.taken && ok(px, pz, 4.5)) { ev.taken = true; ev.carry = 3; ev.n = 1; sfx('ok'); sfx('star'); puff(px, GY1 + 2, pz, COLS, '💊'); life.give(1); }
        pts.forEach((p, i) => { const on = ev.taken && !got[i]; houses[i].visible = on; houses[i].position.set(p[0], GY1 + 5 + Math.sin(time * 3 + i) * .3, p[1]); beacons.set(i, p[0], GY1, p[1], on, time, 1, 2.2);
          if (on && ev.carry > 0 && ok(p[0], p[1], 4.4)) { got[i] = true; ev.carry--; ev.n++; sfx('ok'); sfx('coin'); burst(p[0], GY1 + 1.5, p[1], 0xff5a6e); coin(p[0], GY1 + 2, p[1], 3); say('', { key: 'med', gap: 8000, line: [pick(['vecino', 'vecina', 'nina']), 'gracias'] }); if (ev.n >= 4) reward(ev, 6, Math.random() < .5 ? 1 : 0); } });
        carry.visible = ev.carry > 0 && !ev.done; if (carry.visible) carry.position.set(player.x, player.y + ({ moto: 3.2, jeep: 3.7, heli: 4.2, boat: 4.6 }[K.getRide?.()] || 2.8) + Math.sin(time * 4) * .12, player.z);
      },
      target() { if (!ev.taken) return { x: HOSPITAL.x, y: GY1 + 4, z: HOSPITAL.z, icon: '🏥' }; const a = pts.map((p, i) => ({ x: p[0], z: p[1], alive: !got[i] })); const n = near(a, player.x, player.z); return n && { x: n.x, y: GY1 + 3, z: n.z, icon: '🏠' }; },
      marks: () => (!ev.taken ? [{ x: HOSPITAL.x, z: HOSPITAL.z, icon: '🏥', s: 62, ring: '#ff5a6e' }] : pts.filter((p, i) => !got[i]).map(p => ({ x: p[0], z: p[1], icon: '🏠', badge: '💊', s: 58, ring: '#ff5a6e' }))),
      prog: () => ({ n: ev.n, total: 4, extra: ev.carry ? '💊'.repeat(ev.carry) : '' }),
      cleanup() { dropIM(crate); boxG.dispose(); beacons.dispose(); dropSprite(carry); houses.forEach(dropSprite); },
      debug: { pts, got, toHospital() { player.x = HOSPITAL.x; player.z = HOSPITAL.z; player.y = GY1 + .01; }, toHouse(i) { player.x = pts[i][0]; player.z = pts[i][1]; player.y = GY1 + .01; } },
    });
    return ev;
  };

  // ======================================================================== BOMBEROS ========================================================================
  // ---- 🚒 simulacro (bomberos, común): 3 nubes de humo simpáticas en tejados; apágalas con el cañón de agua 💧 (nada de fuego de verdad) ----
  const CROOF = [[70, 29.2, 33], [124, 32.2, 30], [74, 29.2, 138]]; // [x, y de la azotea, z] de la tienda, el parque de bomberos y la gasolinera
  BUILD.simulacro = () => {
    const cg = merge([...[[0, 0, 0, 1.5], [1.3, -.2, .2, 1.1], [-1.3, -.15, -.1, 1.15], [.5, .7, .1, 1], [-.6, .6, -.1, .95], [.2, -.4, .8, .9]].map(([x, y, z, r], k) => P(SPH, x, y, z, k % 2 ? 0xa9afbd : 0xc3c8d4, { sx: r, sy: r * .85, sz: r })),
      P(SPH, -.4, .1, 1.45, 0xffffff, { sx: .28, sy: .32, sz: .1 }), P(SPH, .45, .1, 1.45, 0xffffff, { sx: .28, sy: .32, sz: .1 }), P(SPH, -.38, .08, 1.52, 0x14141c, { sx: .12, sy: .15, sz: .06 }), P(SPH, .42, .08, 1.52, 0x14141c, { sx: .12, sy: .15, sz: .06 }), P(SPH, 0, -.45, 1.5, 0x5a5f72, { sx: .16, sy: .12, sz: .06 })]);
    const im = instanced(cg, 3), cl = CROOF.map(([x, y, z], i) => ({ x, y: y + 2.3, z, by: y + 2.3, hp: 3, alive: true, sc: 1, ph: i * 2, st: 0, pt: 0 })), beacons = beaconSet(3, 0x59d0ff);
    const onHit = t => { if (!t.alive) return; t.hp--; t.sh = .35; sfx('boing'); sfx('pop'); burst(t.x, t.y, t.z, 0x59d0ff); if (t.hp <= 0) { t.alive = false; t.st = 1; t.pt = 0; ev.n++; sfx('star'); burst(t.x, t.y, t.z, 0xffffff); puff(t.x, t.y, t.z, ['#59d0ff', '#fff', '#ffd23f'], '💦'); coin(t.x, t.y - 1, t.z, 2); if (ev.n >= 3) reward(ev, 10, Math.random() < .6 ? 1 : 0); } };
    const cannon = makeCannon({ targets: () => cl.filter(c => c.alive), hitR: 3, onHit });
    const ev = { n: 0, total: 3, done: false, dur: 260, cl, cannon };
    Object.assign(ev, {
      update(dt, time) {
        cannon.update(dt);
        cl.forEach((c, i) => { let s = c.alive ? .55 + .15 * c.hp : 0; if (c.st) { c.pt += dt; s = Math.max(0, .45 - c.pt * .8); if (s <= 0) c.st = 0; } if (c.sh > 0) c.sh -= dt; const wob = Math.sin(time * 2 + c.ph) * .25 + (c.sh > 0 ? Math.sin(time * 40) * .2 : 0);
          if (s > 0) put(im, i, c.x + wob * .4, c.by + wob, c.z, s, Math.atan2(player.x - c.x, player.z - c.z)); else hide(im, i); beacons.set(i, c.x, c.by - 2.2, c.z, c.alive, time, 1, 1.4); });
        im.instanceMatrix.needsUpdate = true;
      },
      target() { const c = near(cl, player.x, player.z); return c && { x: c.x, y: c.y + 2, z: c.z, icon: '☁️' }; },
      marks: () => cl.filter(c => c.alive).map(c => ({ x: c.x, z: c.z, icon: '☁️', badge: '💧', s: 56, ring: '#59d0ff' })),
      prog: () => ({ n: ev.n, total: 3 }),
      cleanup() { cannon.dispose(); dropIM(im); cg.dispose(); beacons.dispose(); },
      debug: { cl, cannon, face(c) { c = c || cl.find(a => a.alive); if (!c) return; player.x = c.x - 14; player.z = c.z + 6; player.y = GY1 + .01; const dx = c.x - player.x, dz = c.z - player.z; player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(c.y - (player.y + 1.45), Math.hypot(dx, dz)); }, hit(c) { onHit(c || cl.find(a => a.alive) || cl[0]); } },
    });
    return ev;
  };

  // ---- 🎆 desfile (bomberos, raro): atraviesa 5 aros por la calle principal (z 100) con cualquier vehículo; con vehículo, ⭐ extra ----
  BUILD.desfile = () => {
    const RX = [28, 58, 90, 124, 158], N = RX.length, rings = RX.map((x, i) => { const m = new THREE.Mesh(torusG, torusMs.dim); m.position.set(x, GY1 + 3.4, 100); m.rotation.y = Math.PI / 2; m.frustumCulled = false; scene.add(m); return m; });
    const beacons = beaconSet(N, 0xffd23f), ev = { n: 0, total: N, done: false, dur: 300, rode: true, rx: RX };
    Object.assign(ev, {
      update(dt, time) {
        rings.forEach((m, i) => { m.material = i < ev.n ? torusMs.red : i === ev.n ? torusMs.gold : torusMs.dim; m.visible = i >= ev.n || time % .5 < .35 && i === ev.n - 1; const s = i === ev.n ? 1 + Math.sin(time * 5) * .06 : 1; m.scale.setScalar(s); m.rotation.z = time * (i === ev.n ? 1.2 : 0); beacons.set(i, RX[i], GY1, 100, i === ev.n, time, 1, 1.5); });
        const x = RX[ev.n]; if (x != null && Math.abs(player.x - x) < 3.2 && Math.abs(player.z - 100) < 5.2 && Math.abs(player.y - GY1) < 6) {
          if (!riding()) ev.rode = false; ev.n++; sfx('coin'); sfx('honk'); sfx('pop'); for (const c of [0xffd23f, 0xff5a3a, 0x59d0ff, 0xff7fb5]) burst(x + rnd(-2, 2), GY1 + rnd(3, 5), 100 + rnd(-3, 3), c); puff(x, GY1 + 4, 100, COLS, '🎆'); life.give(2);
          if (ev.n >= N) reward(ev, 8, ev.rode ? 2 : 1);
        }
      },
      target() { const x = RX[ev.n]; return x != null ? { x, y: GY1 + 4, z: 100, icon: ev.n ? '➡️' : '🎆' } : null; },
      marks: () => RX.slice(ev.n).map((x, i) => ({ x, z: 100, icon: i ? '⭕' : '🎆', s: i ? 38 : 60, ring: i ? '#9a8a60' : '#ffd23f' })),
      prog: () => ({ n: ev.n, total: N, extra: riding() ? '🚗' : '' }),
      cleanup() { rings.forEach(m => scene.remove(m)); beacons.dispose(); },
      debug: { RX, pass(i) { player.x = RX[i ?? ev.n]; player.z = 100; player.y = GY1 + .01; } },
    });
    return ev;
  };

  // ======================================================================== GRANJA ========================================================================
  // ---- 🍎 recoger manzanas (granja, común): 10 manzanas caídas bajo los manzanos ----
  BUILD.manzanas = () => {
    const pts = [];
    for (let k = 0; k < 300 && pts.length < 10; k++) { const [tx, tz] = FARM.trees[k % FARM.trees.length], a = rnd(0, 6.28), r = rnd(1.8, 4.2), x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r; if (x < FARM.x0 + 1 || x > FARM.x1 - 1 || z < FARM.z0 + 1 || z > FARM.z1 - 1 || surfY(x | 0, z | 0) !== GY1 || pts.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.8)) continue; pts.push([x, z]); }
    while (pts.length < 10) pts.push([FARM.trees[0][0] - 3, FARM.trees[0][1] + pts.length]);
    const ag = merge([P(SPH, 0, .3, 0, 0xd8262a, { sx: .34, sy: .31, sz: .34 }), P(SPH, -.1, .42, .12, 0xff7a6a, { sx: .08, sy: .06, sz: .06 }), P(BOX, 0, .62, 0, 0x6a4326, { sx: .05, sy: .14, sz: .05 }), P(BOX, .1, .64, 0, 0x4cc65a, { sx: .2, sy: .04, sz: .1, rz: .3 })]);
    const g = gather(pts, ag, { lift: .1, bob: .06, spin: 1.2, scale: 1.6 }), beacons = beaconSet(10, 0xff4d4d), ev = { n: 0, total: 10, done: false, dur: 240 };
    Object.assign(ev, {
      update(dt, time) { g.draw(time); g.items.forEach((it, i) => { beacons.set(i, it.x, GY1, it.z, it.alive, time, .7, .9); if (it.alive && ok(it.x, it.z, 2.3)) { g.kill(i); ev.n++; sfx('pop'); burst(it.x, GY1 + .7, it.z, 0xd8262a); coin(it.x, GY1 + 1.2, it.z); if (ev.n >= 10) reward(ev, 8, Math.random() < .5 ? 1 : 0); } }); },
      target() { const a = near(g.items, player.x, player.z); return a && { x: a.x, y: GY1 + 2, z: a.z, icon: '🍎' }; },
      marks: () => g.items.filter(a => a.alive).map(a => ({ x: a.x, z: a.z, icon: '🍎', s: 44, ring: '#ff4d4d' })),
      prog: () => ({ n: ev.n, total: 10 }),
      cleanup() { g.dispose(); ag.dispose(); beacons.dispose(); },
      debug: { g, takeAll() { g.items.forEach((it, i) => { if (it.alive) { player.x = it.x; player.z = it.z; player.y = GY1 + .01; } }); } },
    });
    return ev;
  };

  // ---- 🐄 animales escapados (granja, poco común): 5 animales fuera de la valla; acércate y se alejan de ti hacia la puerta; al entrar cuentan ----
  BUILD.animales = () => {
    const M = K.farm.models, kinds = ['cow', 'cow', 'pig', 'pig', 'hen'], SPD = { cow: 2.1, pig: 3, hen: 3.6 }, ims = { cow: instanced(M.cow, 2), pig: instanced(M.pig, 2), hen: instanced(M.hen, 1) }, idx = { cow: 0, pig: 0, hen: 0 };
    const inFence = (x, z) => x > FARM.x0 + 1.2 && x < FARM.x1 - 1.2 && z > FARM.z0 + 1.2 && z < FARM.z1 - 1.2;
    const an = kinds.map((k, n) => { let x = 0, z = 0; for (let t = 0; t < 40; t++) { x = rnd(FARM.x0 - 18, FARM.x1 + 14); z = rnd(FARM.z0 - 14, FARM.z1 + 6); if (!inFence(x, z) && !(z > 143 && z < 154) && Math.hypot(x - FARM.gate.x, z - FARM.gate.z) > 6 && x > 196 && x < 246 && z > 154 && z < 204) break; } return { k, i: idx[k]++, x, z, yaw: rnd(0, 6.28), home: false, wait: rnd(0, 2), tx: x, tz: z, ph: n * 1.7, alive: true }; });
    const ev = { n: 0, total: 5, done: false, dur: 300, an };
    Object.assign(ev, {
      update(dt, time) {
        for (const a of an) {
          if (a.home) { // dentro: pasea despacio por el corral
            a.wait -= dt; if (a.wait <= 0) { a.wait = rnd(2, 5); a.tx = rnd(FARM.pen.x0 + 1, FARM.pen.x1 - 1); a.tz = rnd(FARM.pen.z0 + 1, FARM.pen.z1 - 1); }
          } else {
            const d = dist(a.x, a.z), S = SPD[a.k] * (easy ? .8 : 1);
            if (d < 10) { // se aleja de Ian y se deja llevar hacia la puerta
              const gx = FARM.gate.x, gz = FARM.gate.z, inRect = a.x > FARM.x0 && a.x < FARM.x1 && a.z > FARM.z0 && a.z < FARM.z1, ax = gx, az = inRect ? FARM.z + 2 : Math.abs(a.x - gx) < 4 && a.z < gz ? gz + 6 : gz - 8; // hacia la puerta (primero se alinea al norte)
              let ux = (a.x - player.x) / (d || 1), uz = (a.z - player.z) / (d || 1); const gdx = ax - a.x, gdz = az - a.z, gd = Math.hypot(gdx, gdz) || 1; ux = ux * .5 + gdx / gd * .85; uz = uz * .5 + gdz / gd * .85; const ul = Math.hypot(ux, uz) || 1;
              const sp = S * (d < 5 ? 1 : .6); a.x += ux / ul * sp * dt; a.z += uz / ul * sp * dt; a.yaw = lerpAng(a.yaw, Math.atan2(ux, uz), dt * 5);
            } else { a.wait -= dt; if (a.wait <= 0) { a.wait = rnd(2, 4); a.tx = a.x + rnd(-5, 5); a.tz = a.z + rnd(-5, 5); } }
            if (inFence(a.x, a.z) && a.z > FARM.z0 + 2) { a.home = true; ev.n++; sfx('ok'); sfx('coin'); burst(a.x, GY1 + 1.5, a.z, 0xffd23f); coin(a.x, GY1 + 2, a.z, 2); if (ev.n >= 5) reward(ev, 10, 1); }
          }
          if (a.home || dist(a.x, a.z) >= 10) { const dx = a.tx - a.x, dz = a.tz - a.z, dd = Math.hypot(dx, dz); if (dd > .3) { const m = Math.min(dd, SPD[a.k] * .35 * dt); a.x += dx / dd * m; a.z += dz / dd * m; a.yaw = lerpAng(a.yaw, Math.atan2(dx, dz), dt * 4); } }
          put(ims[a.k], a.i, a.x, GY1 + Math.abs(Math.sin(time * 6 + a.ph)) * .05, a.z, 1, a.yaw);
        }
        for (const k of Object.keys(ims)) ims[k].instanceMatrix.needsUpdate = true;
      },
      target() { const a = near(an.filter(q => !q.home).map(q => ({ x: q.x, z: q.z })), player.x, player.z); return a ? { x: a.x, y: GY1 + 3, z: a.z, icon: '🐄' } : null; },
      marks: () => [...an.filter(a => !a.home).map(a => ({ x: a.x, z: a.z, icon: a.k === 'cow' ? '🐄' : a.k === 'pig' ? '🐖' : '🐔', s: 46, ring: '#e8e0d0' })), { x: FARM.gate.x, z: FARM.gate.z, icon: '🚪', s: 38, ring: '#9a8a60' }],
      prog: () => ({ n: ev.n, total: 5 }),
      cleanup() { for (const m of Object.values(ims)) dropIM(m); },
      debug: { an, herdAll() { for (const a of an) if (!a.home) { a.x = FARM.pen.x0 + 3; a.z = FARM.pen.z0 + 3; } }, toFarm() { player.x = FARM.gate.x; player.z = FARM.gate.z - 8; player.y = GY1 + .01; } },
    });
    return ev;
  };

  // ---- 🐓 gallina dorada (granja, raro): una gallina de oro brillante se esconde por la granja; se escapa 2 veces antes de dejarse coger ----
  BUILD.gallina = () => {
    const SP = [[210, 168], [231, 169], [214, 195], [225, 189], [233, 182], [211, 190], [228, 176], [207, 181]].map(p => p.slice()).sort(() => Math.random() - .5), H = { k: 0, x: SP[0][0], z: SP[0][1], yaw: 0, st: 'hide', t: 0, sx: 0, sz: 0, y: GY1 }, hm = new THREE.Mesh(K.farm.models.gold, MAT); hm.frustumCulled = false; hm.scale.setScalar(1.25); scene.add(hm);
    const beacons = beaconSet(1, 0xffd23f), spk = sprite('✨', 2.2, { depthTest: false }), ev = { n: 0, total: 3, done: false, dur: 360, H, SP };
    function scare() { H.k++; ev.n = H.k; H.st = 'run'; H.t = 0; H.sx = H.x; H.sz = H.z; H.tx = SP[H.k][0]; H.tz = SP[H.k][1]; sfx('quack'); sfx('pop'); burst(H.x, GY1 + 1, H.z, 0xffd23f); puff(H.x, GY1 + 2, H.z, COLS, '✨'); life.give(1); }
    Object.assign(ev, {
      update(dt, time) {
        if (H.st === 'run') { H.t += dt; const e = Math.min(1, H.t / 1.2); H.x = H.sx + (H.tx - H.sx) * e; H.z = H.sz + (H.tz - H.sz) * e; H.y = GY1 + Math.sin(e * Math.PI) * 1.4; H.yaw = Math.atan2(H.tx - H.sx, H.tz - H.sz); if (e >= 1) { H.st = 'hide'; H.y = GY1; } }
        else if (H.st === 'hide') {
          H.yaw += Math.sin(time * 2) * .02; H.y = GY1 + Math.abs(Math.sin(time * 5)) * .06; if (Math.random() < dt * 3) burst(H.x + rnd(-.5, .5), GY1 + rnd(.5, 2), H.z + rnd(-.5, .5), 0xffd23f);
          if (dist(H.x, H.z) < 4.2 && lowOK()) { if (H.k < 2) scare(); else if (dist(H.x, H.z) < 2.6) { H.st = 'caught'; ev.n = 3; sfx('fanfare'); sfx('star'); burst(H.x, GY1 + 2, H.z, 0xffd23f); burst(H.x, GY1 + 3, H.z, 0xff7fb5); puff(H.x, GY1 + 3, H.z, COLS, '🥇'); life.give(10, 1); K.prize?.('eggs', 'gallina'); reward(ev, 15, 2); } }
        } else { H.t += dt; H.y = GY1 + Math.abs(Math.sin(H.t * 7)) * .9; H.yaw += dt * 6; }
        hm.position.set(H.x, H.y, H.z); hm.rotation.y = H.yaw; beacons.set(0, H.x, GY1, H.z, H.st !== 'caught', time, .55, 1.4); spk.position.set(H.x, GY1 + 3.6 + Math.sin(time * 4) * .3, H.z);
      },
      target: () => (H.st === 'caught' ? null : { x: H.x, y: GY1 + 3, z: H.z, icon: '🐓' }),
      marks: () => (H.st === 'caught' ? [] : [{ x: H.x, z: H.z, icon: '🐓', badge: '✨', s: 58, ring: '#ffd23f' }]),
      prog: () => ({ n: ev.n, total: 3 }),
      cleanup() { scene.remove(hm); beacons.dispose(); dropSprite(spk); },
      debug: { H, SP, scare, catchIt() { while (H.k < 2) scare(); H.st = 'hide'; H.t = 0; player.x = H.x + 1.5; player.z = H.z; player.y = GY1 + .01; }, near() { player.x = H.x + 8; player.z = H.z; player.y = GY1 + .01; } },
    });
    return ev;
  };

  return { BUILD, dispose() { torusG.dispose(); for (const m of Object.values(torusMs)) m.dispose(); } };
}
