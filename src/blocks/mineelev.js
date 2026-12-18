// El ascensor de la mina (Mundo subterráneo, tanda 3): una jaula de barras con suelo de madera y farol en el hueco 3x3 de la sala de la estación (SHAFT).
// Al entrar en la jaula sale un panelito vertical de botones redondos con dibujos: ☀️ (la ciudad), 1, 2 y 🔒3. Un piso se abre al llegar a él una vez a pie (save.mine.floors).
// Al tocar un piso la jaula baja o sube suave (~3 s) con Ian dentro y la cámara siguiéndolo; después Ian sale caminando. Sin texto, sin prisas, nada que se pierda.
// La jaula siempre está en el piso donde está Ian (así nunca hay que esperarla): se dibuja en el suelo de ese piso. El agujero del suelo del piso 1 no es de bloques
// (el generador lo deja abierto): mientras Ian está en el piso 1, solidAt lo tapa a la altura del suelo (y 40) para que se pueda pisar la jaula.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { SHAFT } from './minegen2.js';
import { Y3 } from './minegen3.js';

const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif', DUR = 3.2, CAB = 1.2; // medio lado de la jaula
export const floorOf = y => (y >= 30 ? 1 : y >= 12.5 ? 2 : 3); // piso 1: suelo en y 41; piso 2: suelo en y 21; piso 3: suelo en y 5 (las rampas pasan por medio)
export const dockY = f => (f === 1 ? SHAFT.top : f === 2 ? SHAFT.bottom : Y3);
const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };
const ease = u => u * u * (3 - 2 * u);

export function createElevator({ scene, world, camera, player, host, avatar, save, sfx, ui, zoom = .72, floorOpen, onSun }) {
  let dead = false, lifting = false, lift = null, camP = null, panelOn = false, shakeT = 0;
  const timers = new Set(), anims = new Set(), objs = [], nodes = [];
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };
  const anim = (n, kf, o) => { try { const a = n.animate(kf, { fill: 'forwards', ...o }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; } catch { return null; } };

  // ---- la jaula (una sola malla) ----
  const cab = new THREE.Group(), b = new Builder(), METAL = 0x6d7480, DARK = 0x3a3f49, WOOD = 0x9a6a36, WOOD2 = 0x7a4e22;
  b.box(-1.5, 1.5, -.2, 0, -1.5, 1.5, WOOD);
  for (let i = -1; i <= 1; i++) b.box(-1.5, 1.5, -.01, .012, i * 1 - .04, i * 1 + .04, WOOD2); // tablas del suelo
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * CAB - .07, sx * CAB + .07, 0, 2.55, sz * CAB - .07, sz * CAB + .07, METAL); // 4 postes
  for (const y of [.95, 2.45]) { // barandas (a media altura y arriba) por los cuatro lados
    b.box(-CAB, CAB, y, y + .1, -CAB - .04, -CAB + .04, METAL); b.box(-CAB, CAB, y, y + .1, CAB - .04, CAB + .04, METAL);
    b.box(-CAB - .04, -CAB + .04, y, y + .1, -CAB, CAB, METAL); b.box(CAB - .04, CAB + .04, y, y + .1, -CAB, CAB, METAL);
  }
  for (let i = -2; i <= 2; i++) { // barras verticales en los lados oeste y sur (los otros dos quedan abiertos para entrar)
    b.box(-CAB - .025, -CAB + .025, .1, 2.45, i * .5 - .025, i * .5 + .025, DARK); b.box(i * .5 - .025, i * .5 + .025, .1, 2.45, CAB - .025, CAB + .025, DARK);
  }
  b.box(-CAB, CAB, 2.55, 2.68, -CAB, CAB, DARK); // techo
  b.box(-.03, .03, 2.68, 30, -.03, .03, 0x2a2d34); // el cable
  b.box(-.14, .14, 2.28, 2.55, -.14, .14, 0xffe08a); // farol bajo el techo
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true }), body = new THREE.Mesh(b.build(THREE), mat); body.frustumCulled = false; cab.add(body);
  const glow = (() => { const c = mk('canvas', ''); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,225,150,1)'); r.addColorStop(.35, 'rgba(255,170,60,.38)'); r.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .6 })); sp.scale.set(4.2, 4.2, 1); sp.position.set(0, 2.1, 0); sp.renderOrder = 3; sp.frustumCulled = false; cab.add(sp); return { sp, tex }; })();
  cab.position.set(SHAFT.cx, dockY(floorOf(player.y)) + .02, SHAFT.cz); scene.add(cab); objs.push(cab);

  // ---- el tapón del agujero del suelo del piso 1 (físico, sin bloques): solo con Ian en el piso 1 ----
  const baseSolid = world.solidAt.bind(world);
  world.solidAt = (x, y, z) => (x >= SHAFT.x0 && x <= SHAFT.x1 && z >= SHAFT.z0 && z <= SHAFT.z1 && !lifting && ((y === SHAFT.lidY && floorOf(player.y) === 1) || (y === SHAFT.bottom - 1 && floorOf(player.y) === 2))) || baseSolid(x, y, z); // piso 2: también se tapa el suelo que el hueco le quita a la sala

  // ---- el panelito de botones ----
  const panel = mk('div', `position:absolute;left:116px;top:214px;z-index:7;display:none;flex-direction:column;gap:12px;align-items:center;padding:14px 12px;border-radius:44px;background:linear-gradient(#2b2745,#0f0e1a);border:5px solid #e0a41a;box-shadow:0 0 18px rgba(255,200,60,.5),0 10px 18px rgba(0,0,0,.4);touch-action:none;zoom:${zoom}`);
  const btns = new Map();
  const LABELS = [['sun', '☀️'], [1, '1'], [2, '2'], [3, '3']];
  for (const [k, txt] of LABELS) {
    const btn = mk('button', `position:relative;width:96px;height:96px;border-radius:50%;border:6px solid #e0a41a;padding:0;cursor:pointer;touch-action:none;display:flex;align-items:center;justify-content:center;font:900 62px/1 -apple-system,system-ui,sans-serif;color:#ffe9a8;background:radial-gradient(#4b4668,#1a1830);box-shadow:0 6px 0 #6b4a0e;transition:transform .08s`);
    btn.setAttribute('aria-label', k === 'sun' ? 'Salir' : 'Piso ' + k);
    if (k === 'sun') btn.innerHTML = `<span style="font-size:64px;line-height:1;pointer-events:none;font-family:${FONT}">☀️</span>`; else btn.append(mk('span', 'pointer-events:none', txt));
    const lock = mk('span', `position:absolute;right:-8px;bottom:-8px;font-size:40px;line-height:1;pointer-events:none;font-family:${FONT};display:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))`, '🔒'); btn.append(lock);
    btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); btn.style.transform = 'translateY(5px)'; press(k, btn); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => { btn.style.transform = ''; });
    for (const ev of ['touchstart', 'mousedown']) btn.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    panel.append(btn); btns.set(k, { btn, lock });
  }
  host.append(panel); nodes.push(panel);
  const open = k => k === 'sun' || floorOpen(k);
  function paint() {
    const cur = floorOf(player.y);
    for (const [k, { btn, lock }] of btns) {
      const ok = open(k), here = k === cur;
      btn.style.borderColor = here ? '#47e0ff' : ok ? '#e0a41a' : '#4a4f5a'; btn.style.color = ok ? '#ffe9a8' : '#7b8190'; btn.style.filter = ok ? '' : 'grayscale(1) brightness(.8)';
      btn.style.boxShadow = here ? '0 6px 0 #0b6a80,0 0 22px rgba(71,224,255,.8)' : ok ? '0 6px 0 #6b4a0e' : '0 6px 0 #2a2d34'; lock.style.display = ok ? 'none' : 'block';
    }
  }
  function press(k, el) {
    if (lifting || dead) return;
    if (k === 'sun') { sfx('tap'); onSun(); return; }
    if (!open(k)) { sfx('try'); el.classList.remove('wv-nope'); void el.offsetWidth; el.classList.add('wv-nope'); return; } // cerrado: solo una sacudidita
    if (k === floorOf(player.y)) { sfx('tap'); return; }
    sfx('tap'); start(k);
  }

  // ---- el viaje de la jaula ----
  function start(to) {
    if (lifting || dead) return false; const from = floorOf(player.y);
    if (to === from || !open(to)) return false;
    lifting = true; lift = { t: 0, from, to, y0: dockY(from), y1: dockY(to) }; camP = null; panel.style.display = 'none'; panelOn = false;
    Object.assign(player, { x: SHAFT.cx, z: SHAFT.cz, vy: 0, stepOff: 0 }); ui.ride(true); sfx('doorclose'); sfx('float');
    return true;
  }
  const seatS = { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, face: 0 };
  const camTo = new THREE.Vector3(), look = new THREE.Vector3();
  function stepLift(dt) {
    lift.t = Math.min(DUR, lift.t + dt); const u = ease(lift.t / DUR), y = lift.y0 + (lift.y1 - lift.y0) * u;
    cab.position.set(SHAFT.cx, y + .02, SHAFT.cz); Object.assign(player, { x: SHAFT.cx, y, z: SHAFT.cz, vy: 0, stepOff: 0, onGround: true });
    world.ensureAround(SHAFT.cx, SHAFT.cz, 1);
    // cámara: pegada a la pared oeste del hueco (mira a Ian a través de las barras), algo por encima de la cabeza
    camTo.set(SHAFT.cx - 1.45, y + 1.95, SHAFT.cz - .3); look.set(SHAFT.cx + .2, y + 1.0, SHAFT.cz);
    if (!camP) camP = camera.position.clone(); else { camP.lerp(camTo, 1 - Math.exp(-6 * dt)); camP.y = camTo.y; } // en horizontal suave; en vertical pegada a la jaula (si no, se queda atrás y ve el techo)
    camera.position.copy(camP); camera.lookAt(look);
    seatS.x = SHAFT.cx; seatS.y = y + .02; seatS.z = SHAFT.cz; seatS.groundY = y; seatS.face = -Math.PI / 2; seatS.camYaw = seatS.face;
    avatar.update(dt, seatS); avatar.setOpacity(1);
    if (lift.t >= DUR) end();
  }
  function end() { // llegó: suena el golpe y Ian sale caminando hacia la sala
    const to = lift.to, ex = to === 1 ? SHAFT.exit1 : SHAFT.exit2; lifting = false; lift = null; camP = null;
    sfx('doorclose'); sfx('ok'); world.ensureAround(ex.x, ex.z, 1);
    Object.assign(player, { x: ex.x, y: dockY(to) + .01, z: ex.z, vy: 0, stepOff: 0, yaw: -Math.PI / 2, pitch: -.1 }); ui.after(); ui.ride(false);
    cab.position.y = dockY(to) + .02;
  }

  // ---- cada cuadro ----
  const inside = () => Math.abs(player.x - SHAFT.cx) < 1.15 && Math.abs(player.z - SHAFT.cz) < 1.15 && Math.abs(player.y - dockY(floorOf(player.y))) < 1.2;
  function update(dt, t, busyUI) {
    if (dead) return;
    if (lifting) { stepLift(dt); return; }
    cab.position.set(SHAFT.cx, dockY(floorOf(player.y)) + .02, SHAFT.cz); // la jaula espera siempre en el piso de Ian
    glow.sp.material.opacity = (.5 + .12 * Math.sin(t * 3)) * Math.min(1, camera.position.distanceTo(cab.position) / 4.5); // cerca de la cámara se apaga (si no, lo emborrona todo)
    const show = !busyUI && inside(); if (show !== panelOn) { panelOn = show; panel.style.display = show ? 'flex' : 'none'; if (show) { paint(); sfx('pop'); } } else if (show) paint();
  }
  return {
    update, start, press, get lifting() { return lifting; }, get panelOn() { return panelOn; }, panel, btns, cab, inside,
    dispose() {
      dead = true; for (const t of timers) clearTimeout(t); timers.clear(); for (const a of anims) { try { a.cancel(); } catch {} } anims.clear();
      for (const n of nodes) n.remove(); world.solidAt = undefined; delete world.solidAt;
      for (const o of objs) { scene.remove(o); } body.geometry.dispose(); mat.dispose(); glow.sp.material.dispose(); glow.tex.dispose();
    },
  };
}
