// La mina (Mundo subterráneo, tanda 1): lo que pasa dentro del mundo 'mine'. build.js lo crea solo si worldId === 'mine'.
//  · El viaje en vagoneta (la 1.ª vez el recorrido entero, ~30 s; después solo los últimos ~8 s). Un toque muestra ⏩ para saltarlo.
//  · La estación: vagoneta de vuelta (⬆️☀️ → la ciudad), el minero con su tarea de 5 puntitos y las luces de los faroles.
//  · La mochila 🎒 (minebag.js): picar un mineral lo guarda; el minero se lleva exactamente lo que pide y nunca se quita nada más.
// Sin texto para el niño: solo dibujos, números y puntitos. Nada de tiempos límite ni fallos.
import * as THREE from '../vendor/three/three.module.js';
import { go } from '../core/router.js';
import { B, CH, CS } from './world.js';
import { MINE, STATION } from './minegen.js';
import { createTrack, createCart } from './rails.js';
import { createAvatar } from './avatar.js';
import { icon } from './hotbar.js';
import { createBag, KEY_OF, ID_OF, KINDS } from './minebag.js';

// Tareas del minero (en una tabla para que la tanda 2 añada más): need = clave del mineral, n = cuántos, reward = { helmet } o { coins }.
// La tarea actual es JOBS[job % JOBS.length]; tras la primera vuelta, el casco se paga con monedas.
export const JOBS = [
  { need: 'hierro', n: 5, reward: { helmet: true, coins: 15 } },
  { need: 'carbon', n: 5, reward: { coins: 15 } },
  { need: 'cobre', n: 5, reward: { coins: 20 } },
  { need: 'esmeralda', n: 1, reward: { coins: 30, big: true } },
];
export const FOG_FAR = 20, FOG_FAR_HELMET = 34, FOG_NEAR = 3;
const START_S = 4.5, NEAR_MINER = 2.5, FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };

export function createMine({ scene, world, camera, player, host, avatar, save, sfx, parts, atlas, hotbar, guide, ui, zoom = .72 }) {
  const R = MINE.ride, S = STATION, v3 = new THREE.Vector3(), timers = new Set(), nodes = [], objs = [], anims = new Set();
  let dead = false, mode = 'idle', time = 0, leaving = false;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };
  const M = () => save.get().mine, upd = fn => { save.update(s => fn(s.mine)); };
  const anim = (n, kf, o) => { try { const a = n.animate(kf, { fill: 'forwards', ...o }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; } catch { return null; } };
  const add = o => { scene.add(o); objs.push(o); return o; };
  const screenOf = (x, y, z) => { v3.set(x, y, z).project(camera); if (v3.z > 1) return null; return { x: (v3.x * .5 + .5) * host.clientWidth, y: (1 - (v3.y * .5 + .5)) * host.clientHeight }; };
  const bag = createBag({ host, atlas, save, sfx, zoom });

  // ---- vías y vagonetas ----
  let iFlat = 0; while (iFlat < R.n - 1 && !(R.x[iFlat] > 28 && R.y[iFlat] < R.y[R.n - 1] + .02)) iFlat++; // desde aquí el viaje va llano (pasillo): sin lomo de grava
  const pts = i0 => { const a = []; for (let i = i0.a; i <= i0.b; i++) a.push([R.x[i], R.y[i], R.z[i]]); return a; };
  add(createTrack(pts({ a: 0, b: Math.min(R.n - 1, iFlat + 2) }), { bed: true }));
  add(createTrack(pts({ a: iFlat, b: R.n - 1 }), { bed: false }));
  const retY = R.y[R.n - 1];
  add(createTrack([[S.ret.x0, retY, S.ret.z], [S.ret.x1, retY, S.ret.z]], { bed: false, every: .9 }));
  const retCart = createCart(); retCart.position.set(S.ret.cart, retY, S.ret.z); retCart.rotation.y = -Math.PI / 2; add(retCart); // parada junto al tope, mirando al este
  const cart = createCart(); add(cart); // la vagoneta del viaje (al acabar se queda junto al tope)
  const endP = { x: R.x[R.n - 1], y: R.y[R.n - 1], z: R.z[R.n - 1] };

  // ---- luces: resplandor suave sobre los faroles cercanos (no son luces de verdad: sprites aditivos) ----
  const gcv = mk('canvas', ''); gcv.width = gcv.height = 64; { const g = gcv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,225,150,1)'); r.addColorStop(.35, 'rgba(255,170,60,.38)'); r.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const gtex = new THREE.CanvasTexture(gcv), lamps = world.gen.lamps || [], glows = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.SpriteMaterial({ map: gtex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 }), sp = new THREE.Sprite(m); sp.scale.set(5.5, 5.5, 1); sp.visible = false; sp.renderOrder = 3; sp.frustumCulled = false; add(sp); glows.push(sp); }
  let glowT = 0;
  function updGlows(dt, px, py, pz) {
    glowT -= dt; if (glowT > 0) return; glowT = .35;
    const near = []; for (const l of lamps) { const d = (l[0] - px) ** 2 + (l[1] - py) ** 2 + (l[2] - pz) ** 2; if (d < 900) near.push([d, l]); }
    near.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < glows.length; i++) { const e = near[i]; if (!e || world.get(e[1][0], e[1][1], e[1][2]) !== B.FAROL) { glows[i].visible = false; continue; } glows[i].visible = true; glows[i].position.set(e[1][0] + .5, e[1][1] + .5, e[1][2] + .5); }
  }

  // ---- el minero ----
  const miner = createAvatar({ suit: 's-builder', hatX: 'h-hard', shirt: 1, hairC: 0x3a2a20, skinC: 0xd9a273 }); miner.root.position.set(S.miner.x, S.miner.y, S.miner.z); add(miner.root);
  const mS = { x: S.miner.x, y: S.miner.y, z: S.miner.z, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: S.miner.y, face: Math.atan2(S.spawn.x - S.miner.x, S.spawn.z - S.miner.z) + Math.PI, wave: false };
  let waveT = 0, hop = 0, busy = false, wasNear = false, nearT = 0, fAng = mS.face;
  const task = () => JOBS[M().job % JOBS.length];
  // Bocadillo de la tarea (como los de los vecinos de la ciudad): icono del mineral + puntitos que se llenan.
  const bub = mk('div', 'position:fixed;display:none;flex-direction:column;gap:6px;padding:8px 18px 10px', ''); bub.className = 'wv-bubble'; bub.setAttribute('aria-hidden', 'true'); document.body.append(bub); nodes.push(bub);
  const bIcon = mk('div', 'display:flex;justify-content:center;height:68px'), bDots = mk('div', 'display:flex;gap:7px;justify-content:center'), bArrow = mk('div', `position:absolute;left:50%;top:-78px;font-size:60px;line-height:1;font-family:${FONT};filter:drop-shadow(0 4px 4px rgba(0,0,0,.35));display:none`, '⬇️');
  bub.append(bIcon, bDots, bArrow); anim(bArrow, [{ transform: 'translate(-50%,0)' }, { transform: 'translate(-50%,-16px)' }], { duration: 650, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  let shownKey = '', shownN = -1;
  function paintBub() {
    const t = task(), have = Math.min(t.n, M().bag[t.need] | 0), k = `${t.need}|${t.n}`;
    if (k !== shownKey) { shownKey = k; shownN = -1; bIcon.textContent = ''; const ic = icon(atlas.image, ID_OF[t.need]); ic.style.cssText = 'width:68px;height:68px;image-rendering:pixelated'; bIcon.append(ic); bDots.textContent = ''; for (let i = 0; i < t.n; i++) bDots.append(mk('span', 'width:22px;height:22px;border-radius:50%;border:3px solid #c9a24a;box-sizing:border-box;background:#f1e7cf')); }
    if (have !== shownN) { shownN = have; [...bDots.children].forEach((d, i) => { d.style.background = i < have ? '#ffc61a' : '#f1e7cf'; d.style.borderColor = i < have ? '#b8860b' : '#c9a24a'; }); }
    bArrow.style.display = !M().met ? 'block' : 'none';
  }
  function updMiner(dt, busyUI) {
    const dx = player.x - S.miner.x, dz = player.z - S.miner.z, d = Math.hypot(dx, dz), near = d < 9 && Math.abs(player.y - S.miner.y) < 4;
    if (near && !wasNear) { waveT = 2.2; sfx('pop'); } wasNear = near;
    if (waveT > 0) waveT -= dt; if (hop > 0) hop = Math.max(0, hop - dt);
    if (near) fAng = Math.atan2(-dx, -dz); // se vuelve hacia el niño
    let da = fAng - mS.face; da = Math.atan2(Math.sin(da), Math.cos(da)); mS.face += da * Math.min(1, dt * 6);
    mS.wave = waveT > 0 || hop > 0; mS.y = S.miner.y + (hop > 0 ? Math.abs(Math.sin(hop * 9)) * .45 * Math.min(1, hop) : 0); mS.groundY = S.miner.y;
    miner.update(dt, mS);
    // bocadillo: sobre su cabeza si está cerca y a la vista (si no, escondido)
    const show = !busyUI && !busy && d < 34 && !bag.isOpen && mode === 'idle', p = show ? screenOf(S.miner.x, S.miner.y + 2.45, S.miner.z) : null;
    if (p) {
      paintBub(); const r = host.getBoundingClientRect(); bub.style.display = 'flex'; bub.style.left = Math.round(r.left + p.x) + 'px'; bub.style.top = Math.round(r.top + p.y) + 'px';
      if (!M().met && d < 4.5) upd(m => { m.met = true; });
    } else bub.style.display = 'none';
    // entrega: cerca de él y con lo que pide en la mochila
    if (!busy && !busyUI && mode === 'idle' && near && d < NEAR_MINER && Math.abs(player.y - S.miner.y) < 2.5) { const t = task(); if ((M().bag[t.need] | 0) >= t.n) deliver(t); }
  }
  function deliver(t) { // se lleva EXACTAMENTE t.n (nunca baja de 0) y da el premio; a los ~3 s pide lo siguiente
    busy = true; const lap = Math.floor(M().job / JOBS.length), helmet = !!t.reward.helmet && lap === 0, coins = helmet ? 0 : (t.reward.coins | 0);
    upd(m => { m.bag[t.need] = Math.max(0, (m.bag[t.need] | 0) - t.n); m.job++; if (helmet) m.helmet = true; });
    bag.sync(); hop = 2.6; waveT = 2.6; bub.style.display = 'none';
    if (helmet) { sfx('fanfare'); setHelmet(true); bag.card(['🪖', '💡'], { ms: 3000, size: 150 }); bag.sparks(); }
    else {
      save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.coins = (Number(l.coins) || 0) + coins; }); save.saveNow?.();
      sfx('fanfare'); sfx('coin');
      const num = mk('div', 'font:900 110px/1 -apple-system,system-ui,sans-serif;color:#ffd23f;-webkit-text-stroke:6px #7a4a00;paint-order:stroke fill', '+' + coins);
      bag.card(['🪙', num], { ms: 2800, size: 150 }); bag.sparks();
    }
    if (t.reward.big) { bag.sparks(host.clientWidth * .3, host.clientHeight * .5, 52, 10); bag.sparks(host.clientWidth * .7, host.clientHeight * .5, 52, 10); later(() => sfx('party'), 350); }
    const hp = S.miner; for (const c of [0xffd23f, 0xff7fb5, 0x4cc65a, 0x3d8bff, 0xff7a1a]) parts.burst(Math.floor(hp.x), Math.floor(hp.y + 2), Math.floor(hp.z), c);
    later(() => { busy = false; shownKey = ''; }, 3200);
  }
  function setHelmet(on) { ui.fog(on ? FOG_FAR_HELMET : FOG_FAR); if (on) avatar.setLook({ ...save.get().avatar, hatX: 'h-hard' }); } // el casco: se ve más lejos y se lleva puesto en la mina

  // ---- el viaje ----
  const fade = mk('div', 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:13;transition:opacity .35s'); host.append(fade); nodes.push(fade);
  const skipBtn = mk('button', `position:absolute;right:50px;bottom:48px;width:104px;height:104px;border-radius:50%;border:5px solid #e0a41a;padding:0;cursor:pointer;z-index:14;touch-action:none;display:none;align-items:center;justify-content:center;font-size:58px;line-height:1;font-family:${FONT};background:linear-gradient(#2b2745,#0f0e1a);box-shadow:0 8px 0 #6b4a0e,0 12px 20px rgba(0,0,0,.35),0 0 16px rgba(255,200,60,.4)`, '⏩');
  skipBtn.setAttribute('aria-label', 'Saltar'); host.append(skipBtn); nodes.push(skipBtn);
  let rd = null, skipT = 0, skipHide = 0, camP = null, camL = null, fovOld = camera.fov;
  function idxAt(tt) { let lo = 0, hi = R.n - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (R.t[m] <= tt) lo = m; else hi = m; } return lo; }
  const lerp = (a, b, u) => a + (b - a) * u;
  function atS(s, o) { // punto del recorrido a s bloques desde el principio (u fuera de 0..1 extrapola en línea recta)
    const f = s / R.step, i = Math.max(0, Math.min(R.n - 2, Math.floor(f))), u = f - i; o.x = lerp(R.x[i], R.x[i + 1], u); o.y = lerp(R.y[i], R.y[i + 1], u); o.z = lerp(R.z[i], R.z[i + 1], u);
    return o;
  }
  const P0 = { x: 0, y: 0, z: 0 }, P1 = { x: 0, y: 0, z: 0 }, P2 = { x: 0, y: 0, z: 0 };
  let yawP = 0, sparkT = 0, wheelA = 0;
  const iStart = Math.max(0, Math.floor(START_S / R.step));
  function begin() { // el viaje empieza al entrar al mundo: la primera vez entero, después solo el final
    const first = (M().rides | 0) === 0, i0 = first ? iStart : R.short;
    rd = { t: R.t[i0], first, el: 0, done: false, hold: 0 }; mode = 'ride'; yawP = 0; camP = camL = null;
    atS(R.s[i0], P0); Object.assign(player, { x: P0.x, y: P0.y, z: P0.z, vy: 0, stepOff: 0 }); world.ensureAround(P0.x, P0.z, 1);
    ui.ride(true); bag.show(false); fovOld = camera.fov; camera.fov = 78; camera.updateProjectionMatrix();
    cart.visible = true; placeCart(0);
  }
  function placeCart(dt) {
    const i = idxAt(rd.t), u = (rd.t - R.t[i]) / Math.max(1e-6, R.t[i + 1] - R.t[i]), s = lerp(R.s[i], R.s[i + 1], Math.min(1, u));
    atS(s, P0); atS(s + .8, P1); atS(s - .8, P2);
    const fx = P1.x - P2.x, fy = P1.y - P2.y, fz = P1.z - P2.z, h = Math.hypot(fx, fz) || 1, yaw = Math.atan2(-fx, -fz), pitch = Math.atan2(fy, h);
    let dy = yaw - yawP; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const rate = dt > 0 ? dy / dt : 0; yawP = yaw;
    cart.position.set(P0.x, P0.y, P0.z); cart.rotation.set(pitch, yaw, Math.max(-.22, Math.min(.22, rate * .09)), 'YXZ');
    wheelA += dt * 7; cart.spin(wheelA);
    Object.assign(player, { x: P0.x, y: P0.y, z: P0.z, vy: 0, onGround: true, stepOff: 0 });
    if (dt > 0 && Math.abs(rate) > .3) { sparkT -= dt; if (sparkT <= 0) { sparkT = .09; const sx = P0.x - Math.sin(yaw) * -.4 + Math.cos(yaw) * (rate > 0 ? .55 : -.55), sz = P0.z - Math.cos(yaw) * -.4 - Math.sin(yaw) * (rate > 0 ? .55 : -.55); parts.burst(Math.floor(sx), Math.floor(P0.y + .1), Math.floor(sz), Math.random() < .5 ? 0xffb347 : 0xfff0a0); } }
    return { s, yaw, pitch };
  }
  const camTo = new THREE.Vector3(), lookTo = new THREE.Vector3();
  function ridecam(dt, s) { // detrás y arriba, siguiendo la propia curva del túnel (nunca atraviesa la pared)
    atS(s - 4.4, P1); atS(s + 5.5, P2);
    camTo.set(P1.x, P1.y + 2.15, P1.z); lookTo.set(P2.x, P2.y + .7, P2.z);
    if (!camP) { camP = camTo.clone(); camL = lookTo.clone(); } else { const k = 1 - Math.exp(-9 * dt); camP.lerp(camTo, k); camL.lerp(lookTo, 1 - Math.exp(-12 * dt)); }
    camera.position.copy(camP); camera.lookAt(camL);
  }
  function stand() { // el niño se baja en la estación, mirando al minero; la vagoneta se queda junto al tope
    cart.position.set(endP.x, endP.y, endP.z); cart.rotation.set(0, -Math.PI / 2, 0, 'YXZ'); cart.visible = true;
    const sp = S.spawn; Object.assign(player, { x: sp.x, y: sp.y, z: sp.z, vy: 0, stepOff: 0, yaw: Math.atan2(-(S.miner.x - sp.x), -(S.miner.z - sp.z)), pitch: -.1 });
    world.ensureAround(sp.x, sp.z, 1); ui.after();
  }
  function end(skipped) { // acaba el viaje (por el final o con ⏩): cortina, se baja en la estación
    if (mode !== 'ride') return; mode = 'fade'; skipBtn.style.display = 'none'; fade.style.opacity = 1;
    later(() => {
      upd(m => { m.rides = (m.rides | 0) + 1; }); save.saveNow?.();
      stand(); camera.fov = fovOld; camera.updateProjectionMatrix(); ui.ride(false); bag.show(true); rd = null; mode = 'idle'; camP = null;
      fade.style.opacity = 0; if (!skipped) sfx('ok'); guide?.first('mina', 'primera-mina', ['⛏️', '💎', '🎒']);
    }, 380);
  }
  const showSkip = () => { skipBtn.style.display = 'flex'; clearTimeout(skipHide); skipHide = setTimeout(() => { skipBtn.style.display = 'none'; }, 4200); };
  const onTap = e => { if (mode !== 'ride' || e.target.closest?.('button')) return; if (rd.first && rd.el < 5) return; showSkip(); };
  host.addEventListener('pointerdown', onTap);
  skipBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sfx('tap'); end(true); });
  for (const ev of ['touchstart', 'mousedown']) skipBtn.addEventListener(ev, e => e.stopPropagation(), { passive: true });

  // ---- vagoneta de vuelta: ⬆️☀️ (se toca, o se espera ~1,5 s encima) ----
  const rb = mk('button', `position:absolute;left:0;top:0;z-index:7;display:none;align-items:center;gap:2px;padding:6px 18px;border-radius:60px;border:5px solid #e0a41a;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 0 18px rgba(255,200,60,.65),0 8px 14px rgba(0,0,0,.4);touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:${FONT}`, '<span style="font-size:70px;line-height:1;pointer-events:none">⬆️</span><span style="font-size:70px;line-height:1;pointer-events:none">☀️</span>');
  rb.setAttribute('aria-label', 'Subir'); host.append(rb); nodes.push(rb); anim(rb, [{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' });
  let rz = 0, rbOn = false, rDwell = 0;
  function leave() {
    if (leaving || dead) return; leaving = true; sfx('ok'); fade.style.opacity = 1; rb.style.display = 'none';
    later(() => { save.saveNow?.(); go('build', { world: 'city', at: 'mine' }); }, 450);
  }
  rb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); leave(); });
  for (const ev of ['touchstart', 'mousedown']) rb.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  function updReturn(dt, busyUI) {
    const d = Math.hypot(player.x - S.ret.cart, player.z - S.ret.z), on = d < 2.4 && Math.abs(player.y - retY) < 2.5 && mode === 'idle' && !busyUI && !bag.isOpen && !leaving;
    if (on) {
      const p = screenOf(S.ret.cart, retY + 1.7, S.ret.z);
      if (p) { if (!rz) rz = parseFloat(getComputedStyle(rb).zoom) || 1; rb.style.left = p.x / rz + 'px'; rb.style.top = p.y / rz + 'px'; if (!rbOn) { rbOn = true; rb.style.display = 'flex'; sfx('pop'); } } else { rb.style.display = 'none'; rbOn = false; }
      rDwell += dt; if (rDwell > 1.5) leave();
    } else { rDwell = 0; if (rbOn) { rbOn = false; rb.style.display = 'none'; } }
  }

  // ---- picar minerales ----
  const tmp = new Uint8Array(CH); let tmpK = '';
  const natural = (x, y, z, id) => { const cx = x >> 4, cz = z >> 4, k = cx + ',' + cz; if (k !== tmpK) { tmp.fill(0); world.gen.fill(tmp, cx, cz); tmpK = k; } return tmp[(x & 15) | ((z & 15) << 4) | (y << 8)] === id; };
  const mined = new Set(); // celdas ya picadas en esta visita: poner y volver a picar un mineral no cuenta (la mochila solo sube con la roca de verdad)
  function onRemove(x, y, z, id) {
    const key = KEY_OF[id]; if (!key || mode !== 'idle' || !natural(x, y, z, id)) return false;
    const ck = x + ',' + y + ',' + z; if (mined.has(ck)) return false; mined.add(ck);
    const firstTime = !M().seen[key];
    upd(m => { m.bag[key] = Math.min(99999, (m.bag[key] | 0) + 1); m.seen[key] = true; });
    if (firstTime) { save.update(s => { if (!s.unlocked.includes(id)) s.unlocked.push(id); }); hotbar.add(id); later(() => bag.first(key), 650); }
    const p = screenOf(x + .5, y + .5, z + .5); bag.gain(key, p?.x, p?.y);
    return true;
  }

  // ---- bucle ----
  function update(dt, t, curtain) {
    if (dead) return; time = t;
    if (mode === 'ride' && rd) {
      if (!curtain) { rd.t = Math.min(R.time, rd.t + dt); rd.el += dt; }
      const o = placeCart(curtain ? 0 : dt); ridecam(Math.max(dt, .001), o.s);
      if (!rd.done && rd.t >= R.time) { rd.done = true; later(() => end(false), 650); }
      avatarSeat(dt);
    }
    updGlows(dt, player.x, player.y + 1, player.z);
    if (mode !== 'fade') updReturn(dt, curtain);
    updMiner(dt, curtain);
    retCart.visible = true; if (mode === 'idle') cart.rotation.z *= .9;
  }
  const seatS = { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, sit: true, face: 0 };
  function avatarSeat(dt) { // el niño sentado en la vagoneta (se llama desde update; build.js solo lo oculta o no)
    seatS.x = cart.position.x; seatS.y = cart.position.y + .2; seatS.z = cart.position.z; seatS.groundY = cart.position.y; seatS.face = cart.rotation.y; seatS.camYaw = cart.rotation.y;
    avatar.update(dt, seatS); avatar.setOpacity(1);
  }
  begin();

  // ---- pruebas (window.__wvDebug.mine) ----
  const place = (x, y, z, yaw) => { world.ensureAround(x, z, 1); Object.assign(player, { x, y, z, vy: 0, stepOff: 0 }); if (yaw != null) player.yaw = yaw; };
  const debug = {
    get state() { return { mode, ride: rd && { t: +rd.t.toFixed(2), first: rd.first, el: +rd.el.toFixed(1), time: +R.time.toFixed(1) }, mine: JSON.parse(JSON.stringify(M())), busy, leaving }; },
    get bag() { return { ...M().bag }; }, get seen() { return { ...M().seen }; }, get job() { return M().job; }, get task() { return task(); }, get helmet() { return !!M().helmet; },
    skip() { end(true); }, finishRide() { if (rd) { rd.t = R.time; } },
    give(id, n = 1) { const key = KEY_OF[id] || id; upd(m => { if (key in m.bag) m.bag[key] = Math.min(99999, (m.bag[key] | 0) + n); }); bag.sync(); },
    pick(x, y, z) { return onRemove(x, y, z, world.get(x, y, z)); },
    teleport(where) { const sp = S.spawn;
      if (where === 'station') place(sp.x, sp.y, sp.z); else if (where === 'miner') place(S.miner.x - 1.2, S.miner.y + .01, S.miner.z - 1.2); else if (where === 'cart') place(S.ret.cart, retY + .01, S.ret.z + 1.2); else if (where === 'start') place(R.x[0], R.y[0], R.z[0]); },
    bagUI: bag, ride: R, station: S, JOBS, mkRide: () => { if (mode === 'idle') begin(); }, get cartPos() { return { x: cart.position.x, y: cart.position.y, z: cart.position.z }; },
    leave,
  };
  if (M().helmet) setHelmet(true);
  return {
    update, onRemove, debug, bag,
    get riding() { return mode === 'ride' || mode === 'fade'; },
    camera: ridecam, avatarSeat,
    dispose() {
      dead = true; host.removeEventListener('pointerdown', onTap); clearTimeout(skipHide); for (const t of timers) clearTimeout(t); timers.clear();
      for (const a of anims) { try { a.cancel(); } catch {} } anims.clear();
      for (const n of nodes) n.remove(); nodes.length = 0; bag.dispose();
      for (const o of objs) { scene.remove(o); o.traverse?.(c => { if (c.isSprite) c.material.dispose(); }); o.dispose?.(); o.userData?.dispose?.(); } objs.length = 0; miner.dispose(); gtex.dispose();
      if (camera.fov !== fovOld) { camera.fov = fovOld; camera.updateProjectionMatrix(); }
    },
  };
}
