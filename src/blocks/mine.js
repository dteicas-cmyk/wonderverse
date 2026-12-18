// La mina (Mundo subterráneo, tanda 1): lo que pasa dentro del mundo 'mine'. build.js lo crea solo si worldId === 'mine'.
//  · El viaje en vagoneta (la 1.ª vez el recorrido entero, ~30 s; después solo los últimos ~8 s). Un toque muestra ⏩ para saltarlo.
//  · La estación: vagoneta de vuelta (⬆️☀️ → la ciudad), el minero con su tarea de 5 puntitos y las luces de los faroles.
//  · La mochila 🎒 (minebag.js): picar un mineral lo guarda; el minero se lleva exactamente lo que pide y nunca se quita nada más.
//  · Tanda 3: piso 2 (la rampa de bajada, la llegada con fiesta, geodas que se abren al picarlas), el ascensor (mineelev.js), el mapa de la mina (minemap.js) con 📍 y flecha de borde.
//  · Tanda 2: la mesa de fabricar (mesa.js; ⬇️ la primera vez), la vía rota de la estación (huecos fantasma que Ian rellena con vías; al acabar, una vagoneta de regalo
//    y al llegar al final con ella, un 🎁 de 10 monedas una sola vez). Las vías y vagonetas de Ian las llevan railnet.js y railride.js (build.js).
// Sin texto para el niño: solo dibujos, números y puntitos. Nada de tiempos límite ni fallos.
import * as THREE from '../vendor/three/three.module.js';
import { go } from '../core/router.js';
import { B, CH, CS } from './world.js';
import { MINE, STATION, TRACK } from './minegen.js';
import { createTrack, createCart } from './rails.js';
import { createMesa, RECIPES, PRICES } from './mesa.js';
import { lineGeometry, straightLine } from './railnet.js';
import { Builder } from '../race/geo.js';
import { createAvatar } from './avatar.js';
import { icon, pickIcon } from './hotbar.js';
import { createBag, KEY_OF, ID_OF, KINDS, seenCount } from './minebag.js';
import { createElevator, floorOf, dockY } from './mineelev.js';
import { createMineMap } from './minemap.js';
import { SHAFT } from './minegen2.js';
import { Y3 } from './minegen3.js';
import { edgeArrow } from '../core/ui.js';
import { hash } from './noise.js';
import { createSurprises } from './minesurprise.js';

// Tareas del minero (en una tabla para que la tanda 2 añada más): need = clave del mineral, n = cuántos, reward = { helmet } o { coins }.
// La tarea actual es JOBS[job % JOBS.length]; tras la primera vuelta, el casco se paga con monedas.
export const JOBS = [
  { need: 'hierro', n: 5, reward: { helmet: true, coins: 15 } },
  { need: 'carbon', n: 5, reward: { coins: 15 } },
  { need: 'cobre', n: 5, reward: { coins: 20 } },
  { need: 'esmeralda', n: 1, reward: { coins: 30, big: true } },
  { need: 'amatista', n: 4, reward: { coins: 25 }, floor: 2 }, // tanda 3: solo se piden cuando ya se ha estado en el piso 2
  { need: 'rubi', n: 1, reward: { coins: 40, big: true }, floor: 2 },
  { need: 'diamante', n: 2, reward: { coins: 60 }, floor: 3 }, // tanda 4: solo cuando ya se ha estado en el piso 3
  { need: 'luna', n: 1, reward: { coins: 100, big: true }, floor: 3 },
];
export const FOG_FAR = 16, FOG_FAR_HELMET = 28, FOG_NEAR = 3, FOG_HOT = 8, HORIZON_HEX = 0x0d0f14, HOT_HEX = 0x4a1a08; // en el piso 3 la niebla se vuelve cálida y se ve FOG_HOT más lejos (la lava se ve de lejos) // la mina es más oscura que en la tanda 1 (20 / 34); con el casco se ve más lejos
const START_S = 4.5, NEAR_MINER = 2.5, FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };

export function createMine({ scene, world, camera, player, host, avatar, save, sfx, parts, atlas, hotbar, guide, ui, net, rr, items, placeRail, digger = null, canvas = null, zoom = .72 }) {
  const R = MINE.ride, S = STATION, v3 = new THREE.Vector3(), timers = new Set(), nodes = [], objs = [], anims = new Set();
  let surp = null, curtainNow = false, dead = false, mode = 'idle', time = 0, leaving = false, mapShown = true, hotT = 0; // hotT: 0..1, cuánto del piso 3 (niebla cálida) se ve ahora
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
    for (const g of glows) if (g.visible) g.material.opacity = .5 * Math.min(1, camera.position.distanceTo(g.position) / 4.5); // junto a la cámara se apagan (si no, emborronan la vista)
    glowT -= dt; if (glowT > 0) return; glowT = .35;
    const near = []; for (const l of lamps) { const d = (l[0] - px) ** 2 + (l[1] - py) ** 2 + (l[2] - pz) ** 2; if (d < 900) near.push([d, l]); }
    near.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < glows.length; i++) { const e = near[i]; if (!e || world.get(e[1][0], e[1][1], e[1][2]) !== B.FAROL) { glows[i].visible = false; continue; } glows[i].visible = true; glows[i].position.set(e[1][0] + .5, e[1][1] + .5, e[1][2] + .5); }
  }

  // ---- el minero ----
  const miner = createAvatar({ suit: 's-builder', hatX: 'h-hard', shirt: 1, hairC: 0x3a2a20, skinC: 0xd9a273 }); miner.root.position.set(S.miner.x, S.miner.y, S.miner.z); add(miner.root);
  const mS = { x: S.miner.x, y: S.miner.y, z: S.miner.z, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: S.miner.y, face: Math.atan2(S.spawn.x - S.miner.x, S.spawn.z - S.miner.z) + Math.PI, wave: false };
  let waveT = 0, hop = 0, busy = false, wasNear = false, nearT = 0, fAng = mS.face;
  const hasFloor = n => M().floors.includes(n);
  const task = () => { const a = JOBS.filter(j => !j.floor || hasFloor(j.floor)); return a[M().job % a.length]; };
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
    const show = !busyUI && !busy && d < 34 && Math.abs(player.y - S.miner.y) < 6 && !bag.isOpen && !mesa.isOpen && !map.isOpen && mode === 'idle', p = show ? screenOf(S.miner.x, S.miner.y + 2.45, S.miner.z) : null;
    if (p) {
      paintBub(); const r = host.getBoundingClientRect(); bub.style.display = 'flex'; bub.style.left = Math.round(r.left + p.x) + 'px'; bub.style.top = Math.round(r.top + p.y) + 'px';
      if (!M().met && d < 4.5) upd(m => { m.met = true; });
    } else bub.style.display = 'none';
    // entrega: cerca de él y con lo que pide en la mochila
    if (!busy && !busyUI && mode === 'idle' && near && d < NEAR_MINER && Math.abs(player.y - S.miner.y) < 2.5) { const t = task(); if ((M().bag[t.need] | 0) >= t.n) deliver(t); }
  }
  function deliver(t) { surp?.novelty(); // se lleva EXACTAMENTE t.n (nunca baja de 0) y da el premio; a los ~3 s pide lo siguiente
    busy = true; const helmet = !!t.reward.helmet && !M().helmet, coins = helmet ? 0 : (t.reward.coins | 0);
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
  const fogFar = () => (M().helmet ? FOG_FAR_HELMET : FOG_FAR) + FOG_HOT * hotT;
  function setHelmet(on) { ui.fog(fogFar()); if (on) avatar.setLook({ ...save.get().avatar, hatX: 'h-hard' }); } // el casco: se ve más lejos y se lleva puesto en la mina

  // ---- la mesa de fabricar (mesa.js): burbuja 🛠️ cerca, ⬇️ la primera vez tras el casco, y al fabricar las primeras vías aparece la vía rota ----
  const tSpot = { x: S.mesa.x + 1, y: S.miner.y + 1, z: S.mesa.z + 1 }; // el centro de arriba de la mesa (2x2)
  const mesa = createMesa({ host, atlas, save, sfx, bag, items, spot: tSpot, zoom, screenOf, reserve: k => { const t = task(); return t.need === k ? t.n : 0; },
    owned: id => (save.get().unlocked || []).includes(id), unlock: id => unlockBlock(id), tool: k => givePick(k),
    onCraft: r => { surp?.novelty(); if (r.out.pick) celebratePick(); if (r.out.item === 'rail' && M().gap === 0) { upd(m => { m.gap = 1; }); syncGhosts(); guide?.tell('hueco', ['🛤️', '👆', '🎁']); } } });
  function updMesa(busyUI) {
    const idle = mode === 'idle' && !busyUI, d = Math.hypot(player.x - tSpot.x, player.z - tSpot.z), vis = Math.abs(player.y - S.miner.y) < 3;
    mesa.update(!idle || busy || bag.isOpen || leaving, d < 3.4 && vis, !!M().helmet && !M().tbl && d < 40 && vis);
    if (idle && M().helmet && !M().tbl && !busy && !surp?.busy) guide?.first('mesa', 'primera-mesa', ['⛏️', '➡️', '🛠️', '➡️', '🛤️']); // una sola vez en la vida de la partida
  }

  // ---- la vía rota: fantasmas en los 4 huecos mientras gap = 1; al llenarlos (gap = 2) sale la vagoneta de regalo; el 🎁 del final se cobra una vez ----
  const ghostMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(.5, .95, 1.1), transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const ghosts = [];
  function syncGhosts() {
    for (const g of ghosts.splice(0)) { scene.remove(g); g.geometry.dispose(); }
    if (M().gap !== 1) return;
    for (const [x, y, z] of TRACK.gap) { if (net.has(x, y, z)) continue; const g = new THREE.Mesh(lineGeometry([straightLine(x, y, z, 3)]).track, ghostMat); g.renderOrder = 3; scene.add(g); ghosts.push(g); }
  }
  function checkGap() {
    if (M().gap !== 1 || !TRACK.gap.every(([x, y, z]) => net.has(x, y, z))) return;
    upd(m => { m.gap = 2; }); syncGhosts(); rr.spawnFree(...TRACK.start, 3); sfx('fanfare'); bag.sparks(); bag.card(['🛤️', '✅'], { ms: 2400, size: 140 }); guide?.tell('carrito', ['🛒', '⬆️', '🎁']);
  }
  const offNet = net.onChange(checkGap);
  // el cofrecito del final de la vía (se abre al cobrar)
  const chest = new THREE.Group(), lid = new THREE.Group();
  { const b = new Builder(); b.box(-.5, .5, 0, .42, -.36, .36, 0x7a4e22); b.box(-.52, -.4, 0, .42, -.38, .38, 0xd9a62a); b.box(.4, .52, 0, .42, -.38, .38, 0xd9a62a); b.box(-.08, .08, .26, .5, .34, .4, 0xffd23f);
    const l = new Builder(); l.box(-.52, .52, 0, .22, -.74, 0, 0x8a5a2b); l.box(-.54, -.42, 0, .24, -.76, .02, 0xd9a62a); l.box(.42, .54, 0, .24, -.76, .02, 0xd9a62a);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true }), body = new THREE.Mesh(b.build(THREE), mat), top = new THREE.Mesh(l.build(THREE), mat); top.frustumCulled = body.frustumCulled = false;
    lid.position.set(0, .42, .36); lid.add(top); chest.add(body, lid); chest.position.set(TRACK.chest.x, TRACK.chest.y, TRACK.chest.z); chest.userData.dispose = () => { body.geometry.dispose(); top.geometry.dispose(); mat.dispose(); }; add(chest); }
  lid.rotation.x = M().gift ? 1.15 : 0;
  const gift = mk('div', `position:absolute;left:0;top:0;z-index:6;display:none;font-size:84px;line-height:1;pointer-events:none;font-family:${FONT};filter:drop-shadow(0 4px 4px rgba(0,0,0,.45));zoom:${zoom}`, '🎁'); host.append(gift); nodes.push(gift);
  anim(gift, [{ transform: 'translate(-50%,-100%)' }, { transform: 'translate(-50%,-78%)' }], { duration: 700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  let gzoom = 0;
  function updGift(busyUI, t) {
    ghostMat.opacity = .55 + .3 * Math.sin(t * 4);
    const p = !busyUI && !M().gift && M().gap >= 1 && !mesa.isOpen && !bag.isOpen && Math.hypot(player.x - TRACK.chest.x, player.z - TRACK.chest.z) < 30 ? screenOf(TRACK.chest.x, TRACK.chest.y + .9, TRACK.chest.z) : null;
    if (!gzoom) gzoom = parseFloat(getComputedStyle(gift).zoom) || 1;
    if (p) { gift.style.display = 'block'; gift.style.left = p.x / gzoom + 'px'; gift.style.top = p.y / gzoom + 'px'; } else gift.style.display = 'none';
    if (M().gift && lid.rotation.x < 1.15) lid.rotation.x = Math.min(1.15, lid.rotation.x + .06);
  }
  function onCartCell(c) { // una vagoneta (con Ian) entra en una celda: la última de la vía fija da el regalo, una sola vez
    if (!c.fixed || M().gift || c.x !== TRACK.reward[0] || c.y !== TRACK.reward[1] || c.z !== TRACK.reward[2]) return;
    upd(m => { m.gift = true; }); save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.coins = (Number(l.coins) || 0) + 10; }); save.saveNow?.();
    sfx('fanfare'); sfx('coin'); const num = mk('div', 'font:900 110px/1 -apple-system,system-ui,sans-serif;color:#ffd23f;-webkit-text-stroke:6px #7a4a00;paint-order:stroke fill', '+10');
    bag.card(['🎁', num], { ms: 3000, size: 150 }); bag.sparks(); later(() => bag.sparks(host.clientWidth * .3, host.clientHeight * .5, 52, 10), 300); later(() => bag.sparks(host.clientWidth * .7, host.clientHeight * .5, 52, 10), 500);
  }
  syncGhosts(); checkGap();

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

  // ---- tanda 3: pisos, ascensor, mapa, rampa y geodas ----
  const F2 = world.gen.f2, F3 = world.gen.f3, RAMP = F2.ramp, RAMP3 = F3.ramp, floorOpen = n => n === 1 || hasFloor(n);
  const elev = createElevator({ scene, world, camera, player, host, avatar, save, sfx, ui, zoom, floorOpen, onSun: () => { if (mode === 'idle' && !leaving) leave(); } });
  let marker = null; // el 📍 del mapa (solo mientras se juega: no se guarda)
  const map = createMineMap({ host, world, save, sfx, zoom, floorOpen, getState: () => ({ floor: floorOf(player.y), player: { x: player.x, z: player.z, yaw: player.yaw }, marker, lake: F2.lake, vault: F3.vault, heart: F3.caverns[0] }),
    onPick: m => { marker = m; }, onClear: () => { marker = null; pinArrow.hide(); liftArrow.hide(); pinDom.style.display = 'none'; } });
  nodes.push(map.btn);
  const pinArrow = edgeArrow(host, { icon: '📍' }), liftArrow = edgeArrow(host, { icon: '🛗' }); nodes.push(pinArrow.el, liftArrow.el);
  const bob = (txt, css) => { const n = mk('div', `position:absolute;left:0;top:0;z-index:6;display:none;line-height:1;pointer-events:none;font-family:${FONT};filter:drop-shadow(0 4px 4px rgba(0,0,0,.5));zoom:${zoom};${css}`, txt); host.append(n); nodes.push(n); anim(n, [{ transform: 'translate(-50%,-100%)' }, { transform: 'translate(-50%,-72%)' }], { duration: 650, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); return n; };
  const pinDom = bob('📍', 'font-size:72px'), hintDom = bob('⬇️', 'font-size:92px;filter:drop-shadow(0 0 12px #47e0ff) drop-shadow(0 0 26px #47e0ff)');
  let zm2 = 0, hintHot = false; const placeDom = (el, p) => { if (!zm2) zm2 = parseFloat(getComputedStyle(el).zoom) || 1; el.style.left = p.x / zm2 + 'px'; el.style.top = p.y / zm2 + 'px'; el.style.display = 'block'; };
  const sees = (x, y, z) => { const ex = player.x, ey = player.eyeY, ez = player.z; for (let i = 1; i < 12; i++) { const u = i / 12; if (world.solidAt(Math.floor(ex + (x - ex) * u), Math.floor(ey + (y - ey) * u), Math.floor(ez + (z - ez) * u))) return false; } return true; };
  function updGuides(busyUI) { // ⬇️ junto a la rampa (tras el casco, hasta bajar una vez) y la flecha/📍 del mapa
    const f = floorOf(player.y), idle = !busyUI && mode === 'idle' && !map.isOpen && !bag.isOpen && !mesa.isOpen;
    let hp = null, hot = false; if (idle && M().helmet && !hasFloor(2) && f === 1 && Math.hypot(player.x - RAMP.entry.x, player.z - RAMP.entry.z) < 40 && sees(RAMP.entry.x, 43.5, RAMP.entry.z)) hp = screenOf(RAMP.entry.x, 44.2, RAMP.entry.z);
    else if (idle && hasFloor(2) && !hasFloor(3) && f === 2 && Math.hypot(player.x - RAMP3.entry.x, player.z - RAMP3.entry.z) < 40 && sees(RAMP3.entry.x, 23.6, RAMP3.entry.z)) { hot = true; hp = screenOf(RAMP3.entry.x, 24.2, RAMP3.entry.z); } // tanda 4: ⬇️ naranja junto a la rampa al piso 3
    if (hot !== hintHot) { hintHot = hot; hintDom.style.filter = hot ? 'drop-shadow(0 0 12px #ff8a1c) drop-shadow(0 0 26px #ff5a10)' : 'drop-shadow(0 0 12px #47e0ff) drop-shadow(0 0 26px #47e0ff)'; }
    if (hp) placeDom(hintDom, hp); else hintDom.style.display = 'none';
    if (!marker || !idle) { pinArrow.hide(); liftArrow.hide(); pinDom.style.display = 'none'; return; }
    const same = marker.floor === f, tx = same ? marker.x : SHAFT.cx, tz = same ? marker.z : SHAFT.cz, ty = dockY(same ? f : f) + 1.9, arrow = same ? pinArrow : liftArrow;
    if (same && Math.hypot(player.x - tx, player.z - tz) < 3.2 && Math.abs(player.y - dockY(f)) < 3.5) { // llegó al 📍
      marker = null; pinArrow.hide(); liftArrow.hide(); pinDom.style.display = 'none'; sfx('ok'); sfx('coin'); for (const c of [0xffd23f, 0x47e0ff, 0xb06aff]) parts.burst(Math.floor(tx), Math.floor(ty), Math.floor(tz), c); return;
    }
    (same ? liftArrow : pinArrow).hide(); v3.set(tx, ty, tz).project(camera);
    const shown = arrow.update(v3.x, v3.y, v3.z > 1);
    const p = !shown && v3.z < 1 ? screenOf(tx, ty, tz) : null; if (same && p) placeDom(pinDom, p); else pinDom.style.display = 'none';
  }
  function arriveFloor2() { // la primera vez que se pisa el piso 2 a pie: fiesta y se abre el botón 2 del ascensor
    upd(m => { if (!m.floors.includes(2)) m.floors.push(2); m.floors.sort((a, b) => a - b); }); save.saveNow?.();
    sfx('fanfare'); later(() => sfx('party'), 450);
    const big = icon(atlas.image, B.CRISTAL_MORADO); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated';
    bag.card([big, mk('div', 'font:900 170px/1 -apple-system,system-ui,sans-serif;color:#fff;-webkit-text-stroke:9px #5a1f9c;paint-order:stroke fill', '2')], { ms: 3400, size: 150 }); bag.sparks();
    later(() => bag.sparks(host.clientWidth * .3, host.clientHeight * .5, 52, 10), 300); later(() => bag.sparks(host.clientWidth * .7, host.clientHeight * .5, 52, 10), 500);
    later(() => guide?.first('ascensor', 'primer-ascensor', ['🛗', '➡️', '2️⃣']), 3700);
  }
  function unlockBlock(id) { save.update(s => { if (!s.unlocked.includes(id)) s.unlocked.push(id); }); hotbar.add(id); }
  function addMineral(key, n, p) { // minerales que llegan solos a la mochila (geodas): vuelan uno a uno hasta el 🎒
    const id = ID_OF[key], firstTime = !M().seen[key];
    upd(m => { m.bag[key] = Math.min(99999, (m.bag[key] | 0) + n); m.seen[key] = true; });
    if (firstTime) { surp?.novelty(); unlockBlock(id); later(() => bag.first(key), 900); checkAllSeen(2200); }
    for (let i = 0; i < n; i++) later(() => bag.gain(key, p?.x, p?.y), i * 220);
  }
  // Geoda: al picar el primer bloque de su cáscara salta toda la cáscara y deja ver el cristal; da +2 amatista (y a veces +1 rubí) una sola vez por geoda.
  const geodeNear = (x, y, z) => F2.geodes.find(g => Math.hypot(g.x - x - .5, g.y - y - .5, g.z - z - .5) < 3.1);
  function crack(g) {
    let n = 0;
    for (let dz = -3; dz <= 3; dz++) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (Math.hypot(dx, dy, dz) > 2.9) continue; const x = g.x + dx, y = g.y + dy, z = g.z + dz;
      if (world.get(x, y, z) !== B.GEODA) continue; world.set(x, y, z, B.AIR); n++; if (n % 3 === 0) parts.burst(x, y, z, n % 2 ? 0x8a8294 : 0xc59bff);
    }
    sfx('pop'); sfx('party'); for (const c of [0xe6c4ff, 0xb06aff, 0xffffff]) parts.burst(g.x, g.y, g.z, c);
    if (M().geodes.includes(g.id)) return;
    upd(m => { m.geodes.push(g.id); m.geodes.sort((a, b) => a - b); }); save.saveNow?.();
    const p = screenOf(g.x + .5, g.y + .5, g.z + .5); bag.sparks(p?.x, p?.y, 44, 12); addMineral('amatista', 2, p);
    if (hash(g.id, 5, 91) < 1 / 3) later(() => { addMineral('rubi', 1, p); sfx('star'); }, 500);
  }

  // ---- picar minerales ----
  const tmp = new Uint8Array(CH); let tmpK = '';
  const natural = (x, y, z, id) => { const cx = x >> 4, cz = z >> 4, k = cx + ',' + cz; if (k !== tmpK) { tmp.fill(0); world.gen.fill(tmp, cx, cz); tmpK = k; } return tmp[(x & 15) | ((z & 15) << 4) | (y << 8)] === id; };
  const mined = new Set(); // celdas ya picadas en esta visita: poner y volver a picar un mineral no cuenta (la mochila solo sube con la roca de verdad)
  function onRemove(x, y, z, id) {
    if (id === B.GRIETA && mode === 'idle') { surp?.novelty(); return surp ? surp.onGrieta(x, y, z) : false; } // tanda 5: la pared falsa se deshace y deja ver la salita secreta
    if (id === B.GEODA && mode === 'idle' && !elev.lifting) { const g = geodeNear(x, y, z); if (g) crack(g); return !!g; }
    const key = KEY_OF[id]; if (!key || mode !== 'idle' || !(natural(x, y, z, id) || surp?.bonusOre(x, y, z))) return false; // las menas que dejan los murciélagos (bonusOre) también cuentan
    const ck = x + ',' + y + ',' + z; if (mined.has(ck)) return false; mined.add(ck);
    const firstTime = !M().seen[key];
    const n = M().pick === 'diamond' ? 2 : 1; // el pico de diamante: el doble de cada mineral
    upd(m => { m.bag[key] = Math.min(99999, (m.bag[key] | 0) + n); m.seen[key] = true; });
    if (firstTime) { surp?.novelty(); save.update(s => { if (!s.unlocked.includes(id)) s.unlocked.push(id); }); hotbar.add(id); later(() => bag.first(key), 650); checkAllSeen(3300); }
    const p = screenOf(x + .5, y + .5, z + .5); bag.gain(key, p?.x, p?.y);
    if (n > 1) later(() => bag.gain(key, p?.x, p?.y), 160);
    return true;
  }


  // ---- tanda 4: piso 3 (el corazón de lava) ----
  function arriveFloor3() { // la primera vez que se baja del todo al piso 3 a pie: fiesta y se abre el botón 3 del ascensor
    upd(m => { if (!m.floors.includes(3)) m.floors.push(3); m.floors.sort((a, b) => a - b); }); save.saveNow?.();
    sfx('fanfare'); later(() => sfx('party'), 450);
    const big = icon(atlas.image, B.DIAMANTE); big.style.cssText = 'width:190px;height:190px;image-rendering:pixelated';
    bag.card(['🔥', big, mk('div', 'font:900 170px/1 -apple-system,system-ui,sans-serif;color:#fff;-webkit-text-stroke:9px #b8420a;paint-order:stroke fill', '3')], { ms: 3400, size: 150 }); bag.sparks();
    later(() => bag.sparks(host.clientWidth * .3, host.clientHeight * .5, 52, 10), 300); later(() => bag.sparks(host.clientWidth * .7, host.clientHeight * .5, 52, 10), 500);
    later(() => guide?.first('lava', 'primera-lava', ['🔥', '➡️', '🦘']), 3700); // la lava solo empuja hacia atrás
  }
  // La lava NUNCA hace daño: si Ian la toca (o se cae dentro), un saltito suave lo devuelve al último sitio seguro cercano, con un "tss" y vapor. No se pierde nada.
  const lavaSafe = { x: 0, y: 0, z: 0, ok: false }, lavaSoft = { x: 0, y: 0, z: 0, ok: false }, lav = { cool: 0, hits: 0, bubT: 0, last: null };
  const lavaAround = (x, y, z, r = 1) => { const fx = Math.floor(x), fy = Math.floor(y + .01), fz = Math.floor(z); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let dy = -2; dy <= 0; dy++) if (world.get(fx + dx, fy + dy, fz + dz) === B.LAVA) return true; return false; };
  const steam = (x, y, z) => { for (const c of [0xf2f2f6, 0xffffff, 0xffb86a]) parts.burst(Math.floor(x), Math.floor(y) + 1, Math.floor(z), c); };
  function bounceLava() {
    lav.cool = 1.3; lav.hits++;
    const from = { x: player.x, y: player.y, z: player.z };
    const near = (q, d) => q.ok && Math.abs(q.y - player.y) < 7 && Math.hypot(q.x - player.x, q.z - player.z) < d && !player.hit(q.x, q.y, q.z) && world.solidAt(Math.floor(q.x), Math.floor(q.y + .01) - 1, Math.floor(q.z));
    const t = near(lavaSafe, 16) ? lavaSafe : near(lavaSoft, 30) ? lavaSoft : near(lavaSafe, 45) ? lavaSafe : null; // el sitio firme más cercano (con 2 bloques de margen), si no, el último junto al borde, si no, la sala de llegada
    const to = t || F3.hall.spawn; world.ensureAround(to.x, to.z, 1);
    steam(from.x, from.y, from.z); sfx('tss');
    Object.assign(player, { x: to.x, y: to.y, z: to.z, vy: 7.2, stepOff: 0, onGround: false }); steam(to.x, to.y, to.z);
    bag.card(['🔥', '😅'], { ms: 1300, size: 96 });
    lav.last = { from, to: { x: to.x, y: to.y, z: to.z }, safe: !!t, dist: +Math.hypot(to.x - from.x, to.z - from.z).toFixed(1) };
  }
  // resplandor naranja sobre la lava cercana (sprites aditivos, como los de los faroles) y alguna burbujita que salta
  const lg = [], lgMat = new THREE.SpriteMaterial({ map: gtex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5, color: 0xff6a1a });
  for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(lgMat); sp.scale.set(10, 10, 1); sp.visible = false; sp.renderOrder = 3; sp.frustumCulled = false; add(sp); lg.push(sp); }
  let lgT = 0; const fogCol = new THREE.Color(), hotCol = new THREE.Color(HOT_HEX); let fogHot = false;
  function updFloor3(dt, busyX) {
    const on = player.y < 14.5 || hotT > .004;
    // niebla cálida con la profundidad
    const target = Math.max(0, Math.min(1, (14 - player.y) / 5)); hotT += (target - hotT) * Math.min(1, dt * 3); if (Math.abs(target - hotT) < .002) hotT = target;
    if (hotT > 0) { fogHot = true; scene.fog.color.copy(fogCol.set(HORIZON_HEX).lerp(hotCol, hotT)); ui.fog(fogFar()); } else if (fogHot) { fogHot = false; scene.fog.color.setHex(HORIZON_HEX); ui.fog(fogFar()); }
    if (!on) { for (const sp of lg) sp.visible = false; return; }
    lav.cool -= dt; lgT -= dt;
    if (lgT <= 0) { lgT = .4; const near = []; for (const g of F3.glow) { const d = (g[0] - player.x) ** 2 + (g[2] - player.z) ** 2; if (d < 1100) near.push([d, g]); } near.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < lg.length; i++) { const e = near[i]; if (!e) { lg[i].visible = false; continue; } lg[i].visible = true; lg[i].position.set(e[1][0], 4.6, e[1][2]); } }
    lgMat.opacity = .42 + .08 * Math.sin(time * 3.1);
    if (busyX) return;
    lav.bubT -= dt; if (lav.bubT <= 0 && hotT > .5) { lav.bubT = 1.5; const g = F3.glow.filter(q => Math.hypot(q[0] - player.x, q[2] - player.z) < 14); if (g.length) { const q = g[(Math.random() * g.length) | 0]; parts.burst(Math.floor(q[0]), 3, Math.floor(q[2]), Math.random() < .5 ? 0xff9a2e : 0xffd23f); } }
    if (player.onGround && !lavaAround(player.x, player.y, player.z, 1)) { // sitio seguro: en el suelo y sin canal de lava pegado (soft) / ni a 2 bloques (strict)
      lavaSoft.x = player.x; lavaSoft.y = player.y; lavaSoft.z = player.z; lavaSoft.ok = true;
      if (!lavaAround(player.x, player.y, player.z, 2)) { lavaSafe.x = player.x; lavaSafe.y = player.y; lavaSafe.z = player.z; lavaSafe.ok = true; }
    }
    if (lav.cool <= 0 && world.get(Math.floor(player.x), Math.floor(player.y + .25), Math.floor(player.z)) === B.LAVA) bounceLava();
    if (hotT > .9 && mode === 'idle' && Math.hypot(player.x - (F3.vaultTunnel.band.x0 + F3.vaultTunnel.band.x1 + 1) / 2, player.z - 96.5) < 9) guide?.first('puente', 'primer-puente', ['🧱', '➡️', '💎']); // un puente de cualquier bloque lleva a los diamantes
  }
  function givePick(k) { upd(m => { m.pick = k; }); hotbar.setPick?.(k); }
  function celebratePick() { // el pico de diamante: premio grande
    mesa.close(); sfx('fanfare'); later(() => sfx('party'), 450);
    bag.card([pickIcon('diamond', 230), mk('div', 'font:900 150px/1 -apple-system,system-ui,sans-serif;color:#fff;-webkit-text-stroke:9px #0b7c9c;paint-order:stroke fill', '×2')], { ms: 3400, size: 150 }); bag.sparks();
    later(() => bag.sparks(host.clientWidth * .3, host.clientHeight * .5, 52, 10), 300); later(() => bag.sparks(host.clientWidth * .7, host.clientHeight * .5, 52, 10), 500);
    for (const c of [0x2fe0ff, 0xffffff, 0xb8f6ff]) parts.burst(Math.floor(player.x), Math.floor(player.y + 1), Math.floor(player.z), c);
    guide?.tell('pico-diamante', ['⛏️', '💎', '2️⃣']);
  }
  // La colección completa (las 8 clases vistas): una sola vez, fiesta grande con los 8 dibujos, confeti y Menta.
  function checkAllSeen(ms = 0) {
    if (M().allSeen || seenCount(save) < KINDS.length) return;
    upd(m => { m.allSeen = true; }); save.saveNow?.();
    later(() => {
      sfx('fanfare'); later(() => sfx('party'), 400); later(() => sfx('party'), 1200);
      const g = mk('div', 'display:grid;grid-template-columns:repeat(4,auto);gap:12px;padding:18px 24px;border-radius:40px;background:rgba(14,16,24,.88);border:6px solid #ffd978;box-shadow:0 0 40px rgba(255,200,60,.8)');
      for (const k of KINDS) { const c = icon(atlas.image, k.id); c.style.cssText = 'width:112px;height:112px;image-rendering:pixelated;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))'; g.append(c); }
      bag.card(['🎉', g, '🏆'], { ms: 5200, size: 120 });
      for (let i = 0; i < 4; i++) later(() => { bag.sparks(host.clientWidth * (.2 + .2 * i), host.clientHeight * .45, 56, 12); sfx('star'); }, 200 + i * 450);
      for (const c of [0xffd23f, 0xff7fb5, 0x4cc65a, 0x3d8bff, 0xff7a1a, 0x2fe0ff]) parts.burst(Math.floor(player.x), Math.floor(player.y + 1), Math.floor(player.z), c);
      guide?.tell('coleccion-completa', ['🏆', '🎉', '⛏️']);
    }, ms);
  }

  // ---- bucle ----
  function update(dt, t, curtain) {
    if (dead) return; time = t; curtainNow = !!curtain;
    if (mode === 'ride' && rd) {
      if (!curtain) { rd.t = Math.min(R.time, rd.t + dt); rd.el += dt; }
      const o = placeCart(curtain ? 0 : dt); ridecam(Math.max(dt, .001), o.s);
      if (!rd.done && rd.t >= R.time) { rd.done = true; later(() => end(false), 650); }
      avatarSeat(dt);
    }
    updGlows(dt, player.x, player.y + 1, player.z);
    const cb = curtain || elev.lifting, busyX = cb || mode !== 'idle' || leaving || !!rr?.riding; // ocupado: viaje, ascensor, cortina, vagoneta de Ian
    elev.update(dt, t, busyX || bag.isOpen || mesa.isOpen || map.isOpen);
    if (mode !== 'fade') updReturn(dt, cb);
    updMiner(dt, cb); updMesa(cb); updGift(cb || mode !== 'idle' || floorOf(player.y) !== 1, t);
    const mapOn = !busyX; if (mapOn !== mapShown) { mapShown = mapOn; map.show(mapOn); } if (busyX && map.isOpen) map.close();
    if (!busyX) { if (!hasFloor(2) && player.y < 22.3 && player.y > 12.5) arriveFloor2(); if (!hasFloor(3) && player.y < 14 && player.y > 2) arriveFloor3(); updGuides(false); } else updGuides(true);
    updFloor3(dt, busyX || bag.isOpen || mesa.isOpen || map.isOpen);
    surp?.update(dt, t);
    retCart.visible = true; if (mode === 'idle') cart.rotation.z *= .9;
  }
  const seatS = { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, sit: true, face: 0 };
  function avatarSeat(dt) { // el niño sentado en la vagoneta (se llama desde update; build.js solo lo oculta o no)
    seatS.x = cart.position.x; seatS.y = cart.position.y + .2; seatS.z = cart.position.z; seatS.groundY = cart.position.y; seatS.face = cart.rotation.y; seatS.camYaw = cart.rotation.y;
    avatar.update(dt, seatS); avatar.setOpacity(1);
  }
  // ---- tanda 5: sorpresas (minesurprise.js). El freno: nada durante el viaje, la vagoneta de Ian, el ascensor, un panel abierto, la celebración del minero o la cortina ----
  const brakeWhy = () => (mode !== 'idle' ? 'viaje' : leaving ? 'saliendo' : rr?.riding ? 'vagoneta' : elev.lifting || elev.inside() ? 'ascensor' : mesa.isOpen ? 'mesa' : bag.isOpen ? 'mochila' : map.isOpen ? 'mapa' : busy ? 'minero' : curtainNow ? 'cortina' : '');
  surp = createSurprises({ scene, world, camera, player, host, save, sfx, parts, bag, atlas, guide, zoom, floorOf, brake: brakeWhy, addMineral, later, screenOf, canvas, digger, M, upd });
  begin();

  // ---- pruebas (window.__wvDebug.mine) ----
  const place = (x, y, z, yaw) => { world.ensureAround(x, z, 1); Object.assign(player, { x, y, z, vy: 0, stepOff: 0 }); if (yaw != null) player.yaw = yaw; };
  function lavaShore() { // un sitio seco a 2 bloques de la lava del corazón (mirándola) y esa celda de lava: { x, y, z, yaw, lx, lz }
    const c = F3.caverns[0];
    for (let r = 4; r < 18; r++) for (let a = 0; a < 40; a++) {
      const lx = Math.floor(c.cx + Math.cos(a / 40 * 6.283) * r), lz = Math.floor(c.cz + Math.sin(a / 40 * 6.283) * r * .88); if (!F3.lavaAt(lx, lz)) continue;
      for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const sx = lx + dx * 2, sz = lz + dz * 2; world.ensureAround(sx, sz, 1); if (F3.lavaAt(sx, sz)) continue;
        if (world.get(sx, Y3, sz) === B.AIR && world.get(sx, Y3 + 1, sz) === B.AIR && world.solidAt(sx, Y3 - 1, sz) && !F3.lavaAt(lx + dx, lz + dz)) return { x: sx + .5, y: Y3 + .01, z: sz + .5, yaw: Math.atan2(dx, dz), lx, lz, dx, dz };
      }
    }
    return null;
  }
  const debug = {
    get state() { return { mode, ride: rd && { t: +rd.t.toFixed(2), first: rd.first, el: +rd.el.toFixed(1), time: +R.time.toFixed(1) }, mine: JSON.parse(JSON.stringify(M())), busy, leaving }; },
    get bag() { return { ...M().bag }; }, get seen() { return { ...M().seen }; }, get job() { return M().job; }, get task() { return task(); }, get helmet() { return !!M().helmet; },
    skip() { end(true); }, finishRide() { if (rd) { rd.t = R.time; } },
    give(id, n = 1) { const key = KEY_OF[id] || id; upd(m => { if (key in m.bag) m.bag[key] = Math.min(99999, (m.bag[key] | 0) + n); }); bag.sync(); },
    pick(x, y, z) { return onRemove(x, y, z, world.get(x, y, z)); },
    teleport(where) { const sp = S.spawn;
      if (where === 'station') place(sp.x, sp.y, sp.z); else if (where === 'table') place(S.mesa.x - .5, S.miner.y + .01, S.mesa.z + .5); else if (where === 'gap') place(TRACK.x + 1.8, S.miner.y + .01, 76, 0); else if (where === 'miner') place(S.miner.x - 1.2, S.miner.y + .01, S.miner.z - 1.2); else if (where === 'cart') place(S.ret.cart, retY + .01, S.ret.z + 1.2); else if (where === 'start') place(R.x[0], R.y[0], R.z[0]);
      else if (where === 'floor2') place(F2.hall.spawn.x, F2.hall.spawn.y, F2.hall.spawn.z, F2.hall.spawn.yaw); else if (where === 'elevator') place(SHAFT.cx, SHAFT.top + .01, SHAFT.cz, -Math.PI / 2);
      else if (where === 'lake') { const q = F2.lake.shore; place(q.x, q.y, q.z, q.yaw); player.pitch = -.15; } else if (where === 'ramp') place(81.5, 41.01, 67.5, -Math.PI / 2); else if (where === 'rampbottom') place(RAMP.exit.x, RAMP.exit.y, RAMP.exit.z, 0);
      else if (where === 'floor3') place(F3.hall.spawn.x, F3.hall.spawn.y, F3.hall.spawn.z, F3.hall.spawn.yaw); else if (where === 'ramp3') place(RAMP3.entry.x, RAMP3.entry.y, RAMP3.entry.z, 0); else if (where === 'rampbottom3') place(RAMP3.exit.x, RAMP3.exit.y, RAMP3.exit.z, Math.PI);
      else if (where === 'vault') { const v = F3.vault; place(v.spot.x, v.spot.y, v.spot.z, -Math.PI / 2); player.pitch = -.05; } else if (where === 'bridge') { const q = F3.spot; place(q.x, q.y, q.z, -Math.PI / 2); player.pitch = -.2; }
      else if (where === 'lava') { const q = lavaShore(); if (q) { place(q.x, q.y, q.z, q.yaw); player.pitch = -.3; } }
      else if (where === 'crystal') { const c = F2.clusters.reduce((a, b) => (Math.hypot(a.x - 77, a.z - 84) < Math.hypot(b.x - 77, b.z - 84) ? a : b)), q = F2.caverns[c.cav], dx = q.cx - c.x, dz = q.cz - c.z, l = Math.hypot(dx, dz) || 1, x = c.x + .5 + dx / l * 4.5, z = c.z + .5 + dz / l * 4.5; place(x, 22.01, z, Math.atan2(-(c.x + .5 - x), -(c.z + .5 - z))); player.pitch = -.05; } },
    // tanda 4
    get pl() { return { x: player.x, y: player.y, z: player.z, vy: player.vy, onGround: player.onGround, yaw: player.yaw, pitch: player.pitch, hit: player.hit(player.x, player.y, player.z) }; },
    touchLava() { const c = lavaShore(); if (!c) return null; const before = { x: player.x, y: player.y, z: player.z }; place(c.lx + .5, 3.0, c.lz + .5); lav.cool = 0; return before; }, get lavaInfo() { return { hits: lav.hits, last: lav.last, safe: lavaSafe.ok ? { ...lavaSafe } : null, soft: lavaSoft.ok ? { ...lavaSoft } : null, hotT }; }, lavaSafe, F3,
    bridge() { const B0 = F3.vaultTunnel; for (let x = B0.band.x0; x <= B0.band.x1; x++) { world.ensureAround(x, 96, 1); world.set(x, 4, 96, B.PLANK); } }, lavaShore, arrive3: () => arriveFloor3(), checkAllSeen, givePick, celebratePick, setJob(n) { upd(m => { m.job = n; }); bag.sync(); },  setSeen(keys) { upd(m => { for (const k of keys) m.seen[k] = true; }); },
    bagUI: bag, ride: R, station: S, JOBS, mkRide: () => { if (mode === 'idle') begin(); }, get cartPos() { return { x: cart.position.x, y: cart.position.y, z: cart.position.z }; },
    leave,
    // tanda 2
    get items() { return items.all; }, get carts() { return rr.debug.carts; }, get railCount() { return net.count; }, get graph() { return net.stats(); }, get gap() { return { gap: M().gap, ghosts: ghosts.length, gift: !!M().gift, tbl: !!M().tbl }; },
    surprise: null,
    // tanda 3
    get floors() { return [...M().floors]; }, unlockFloor(n) { upd(m => { if (!m.floors.includes(n)) m.floors.push(n); m.floors.sort((a, b) => a - b); }); }, get floor() { return floorOf(player.y); },
    elevator(n) { const f = floorOf(player.y); if (!elev.inside()) place(SHAFT.cx, dockY(f) + .01, SHAFT.cz); return elev.start(n); }, get lifting() { return elev.lifting; },
    get geodes() { return { all: F2.geodes.map(g => ({ ...g })), cracked: [...M().geodes] }; }, crackGeode(i) { const g = F2.geodes[i]; if (!g) return false; world.ensureAround(g.x, g.z, 1); crack(g); return true; },
    toGeode(i) { const g = F2.geodes[i], c = F2.caverns[g.cav], dx = c.cx - g.x, dz = c.cz - g.z, l = Math.hypot(dx, dz), x = g.x + .5 + dx / l * 3.6, z = g.z + .5 + dz / l * 3.6; place(x, 22.01, z, Math.atan2(-(g.x + .5 - x), -(g.z + .5 - z))); player.pitch = -.1; },
    openMap() { map.open(); }, closeMap() { map.close(); }, map, elev, F2, get marker() { return marker; }, set marker(m) { marker = m; }, tapMap(x, z, f = floorOf(player.y)) { marker = { floor: f, x, z }; map.refresh(); },
    at(x, y, z, yaw, pitch) { place(x, y, z, yaw); if (pitch != null) player.pitch = pitch; }, arrive2: () => arriveFloor2(), hint: hintDom, pinDom, pinArrow, liftArrow,
    openTable() { mesa.open(); }, closeTable() { mesa.close(); }, craft(i) { mesa.open(); return mesa.craft(i); }, sell(key) { mesa.open(); return mesa.sellOne(key); }, mesa, RECIPES, PRICES, TRACK, net, rr: rr.debug,
    placeRail: (x, y, z, boost) => placeRail(x, y, z, boost), ride: (i = 0) => rr.debug.ride(i), dismount: () => rr.dismount(),
  };
  if (M().helmet) setHelmet(true);
  debug.surprise = surp.debug;
  return {
    update, onRemove, debug, bag, onCartCell, mesa, tap: (cx, cy, tool) => surp.tap(cx, cy, tool), get surprise() { return surp; },
    get riding() { return mode === 'ride' || mode === 'fade' || elev.lifting; },
    camera: ridecam, avatarSeat,
    dispose() {
      dead = true; surp?.dispose(); host.removeEventListener('pointerdown', onTap); clearTimeout(skipHide); for (const t of timers) clearTimeout(t); timers.clear();
      for (const a of anims) { try { a.cancel(); } catch {} } anims.clear();
      for (const n of nodes) n.remove(); nodes.length = 0; bag.dispose(); mesa.dispose(); map.dispose(); elev.dispose(); offNet();
      for (const g of ghosts.splice(0)) { scene.remove(g); g.geometry.dispose(); } ghostMat.dispose();
      for (const o of objs) { scene.remove(o); o.traverse?.(c => { if (c.isSprite) c.material.dispose(); }); o.dispose?.(); o.userData?.dispose?.(); } objs.length = 0; miner.dispose(); gtex.dispose();
      if (camera.fov !== fovOld) { camera.fov = fovOld; camera.updateProjectionMatrix(); }
    },
  };
}
