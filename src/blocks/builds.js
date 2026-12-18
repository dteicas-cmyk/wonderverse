// Ciudad viva V-2: misiones de construir. Un vecino espera en la puerta de la parcela con ❗ y un bocadillo de dibujos; ✅ para aceptar;
// flechas al sitio; piezas fantasma brillantes que se rellenan (la barra elige sola el material); al acabar: confeti, fanfarria y un REGALO
// (un bloque nuevo para la barra). Solo en el mundo 'city'. Todo con dibujos; ningún texto para el niño.
// Para una misión nueva: una fila en DEFS (id, icon, ask, site, cells(easy) -> [[x,y,z,bloque]], gift: [bloques], logs: n si hay que traer troncos).
// Una misión de construir a la vez (y bloquea las micromisiones de life.js mientras dura); abandonar con ❌ no quita nada: lo puesto se queda en el mundo.
import * as THREE from '../vendor/three/three.module.js';
import { B, BLOCKS } from './world.js';
import { createAvatar } from './avatar.js';
import { PLOT, LOGPILE } from './city.js';
import { icon as blockIcon } from './hotbar.js';
import { edgeArrow } from '../core/ui.js';

const GY1 = 25;
const DOOR = { x: 109.6, z: 122.8 }; // junto a la puerta de la parcela (hueco de la valla x=107, z 118..121), dentro, al lado del camino
const NUMS = ['0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
const fillBox = (out, x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push([x, y, z, id]); return out; };

export const DEFS = [
  { id: 'puente', icon: '🌉', ask: ['🌉', '❓', '🪵', '6️⃣'], logs: 6, site: { x: 100.5, z: -33 }, coins: [22, 30], gift: [B.FAROL, B.BALDOSA],
    cells(easy) { // tablones 3x11 sobre el río (agua z -37..-30; orillas z -38 y -28) y 4 postes de tronco en las puntas (modo fácil: solo la cubierta)
      const c = fillBox([], 99, 24, -38, 101, 24, -28, B.PLANK);
      if (!easy) for (const z of [-38, -28]) for (const x of [98, 102]) fillBox(c, x, 24, z, x, 25, z, B.LOG);
      return c;
    } },
  { id: 'caseta', icon: '🐶', ask: ['🐶', '🏠', '❓'], site: { x: 89.5, z: 139 }, coins: [14, 20], gift: [B.TEJADO, B.LANA_ROJA],
    cells() { // caseta de 3x3, paredes de 1 de alto con hueco de puerta al sur y tejado de tablones
      const c = [];
      for (let z = 138; z <= 140; z++) for (let x = 88; x <= 90; x++) { if (x === 89 && z === 139) continue; if (z === 140 && x === 89) continue; c.push([x, 25, z, B.PLANK]); }
      return fillBox(c, 88, 26, 138, 90, 26, 140, B.BRICK);
    } },
  { id: 'parada', icon: '🚏', ask: ['🚏', '❓'], site: { x: 94.6, z: 121 }, coins: [14, 20], gift: [B.ROSA, B.LANA_AZUL],
    cells() { // marquesina: 4 postes, techo, banco y poste con luz
      const c = [];
      for (const z of [119, 122]) for (const x of [94, 95]) fillBox(c, x, 25, z, x, 26, z, B.LOG);
      fillBox(c, 94, 27, 119, 95, 27, 122, B.PLANK);
      fillBox(c, 95, 25, 120, 95, 25, 121, B.PLANK);
      c.push([95, 25, 124, B.LOG], [95, 26, 124, B.LIGHT]);
      return c.filter((q, i) => c.findIndex(r => r[0] === q[0] && r[1] === q[1] && r[2] === q[2]) === i);
    } },
  { id: 'picnic', icon: '🧺', ask: ['🧺', '🌳', '❓'], site: { x: 89.5, z: 80.5 }, coins: [14, 20], gift: [B.CANDY, B.LANA_VERDE],
    cells() { // mesa con patas, dos bancos y sombrilla (palo y cruz de ladrillo rojo)
      const c = [];
      fillBox(c, 88, 26, 80, 90, 26, 80, B.PLANK); c.push([88, 25, 80, B.LOG], [90, 25, 80, B.LOG]);
      fillBox(c, 88, 25, 78, 90, 25, 78, B.PLANK); fillBox(c, 88, 25, 82, 90, 25, 82, B.PLANK);
      c.push([89, 27, 80, B.LOG], [89, 28, 80, B.LOG], [89, 29, 80, B.BRICK], [88, 29, 80, B.BRICK], [90, 29, 80, B.BRICK], [89, 29, 79, B.BRICK], [89, 29, 81, B.BRICK]);
      return c;
    } },
];
const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';

export function createBuilds({ scene, world, camera, player, host, atlas, save, say, sfx, parts, easy, life, hotbar, edits, select, inBar, getRide }) {
  const timers = new Set(), anims = new Set(), nodes = [], sprites = new Set();
  let dead = false;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); };
  const anim = (node, kf, opt) => { const a = node.animate(kf, { fill: 'forwards', ...opt }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; };
  const mk = (tag, c, html = '') => { const n = document.createElement(tag); n.style.cssText = c; if (html) n.innerHTML = html; return n; };
  const isolate = n => { for (const e of ['touchstart', 'mousedown']) n.addEventListener(e, ev => ev.stopPropagation(), { passive: true }); };
  const press = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = 'translateY(5px)'; fn(); }); const up = () => { b.style.transform = ''; }; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, up); };
  const v3 = new THREE.Vector3();

  // ---- guardado: save.life.built = ids de las misiones de construir hechas ----
  const builtList = () => { const l = save.get().life; return Array.isArray(l?.built) ? l.built.filter(x => typeof x === 'string') : []; };
  const markBuilt = id => { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); const a = Array.isArray(l.built) ? l.built : (l.built = []); if (!a.includes(id)) a.push(id); }); save.saveNow?.(); };

  // ---- dibujos ----
  const texCache = new Map();
  function emojiTex(e) {
    if (texCache.has(e)) return texCache.get(e);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    c.font = `96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 64, 70);
    const t = new THREE.CanvasTexture(cv); texCache.set(e, t); return t;
  }
  function balloonTex() {
    if (texCache.has('balloon')) return texCache.get('balloon');
    const cv = document.createElement('canvas'); cv.width = cv.height = 192; const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.strokeStyle = '#ff9f1a'; c.lineWidth = 12; c.beginPath(); c.arc(96, 86, 74, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(72, 150); c.lineTo(96, 188); c.lineTo(120, 150); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(96, 86, 62, 0, 7); c.fillStyle = '#fff'; c.fill();
    c.font = `92px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🏗️', 96, 92);
    const t = new THREE.CanvasTexture(cv); texCache.set('balloon', t); return t;
  }
  function sprite(tex, scale, depthTest = true) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthTest, depthWrite: false });
    const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); s.renderOrder = depthTest ? 4 : 6; s.frustumCulled = false; s.visible = false; scene.add(s); sprites.add(s); return s;
  }

  // ---- el vecino de la puerta ----
  const nb = (() => {
    const av = createAvatar({ shirt: 1, hat: 1, hairC: 0x4a3320, skinC: 0xe8b48a, pants: 0x3b4b6b }); av.root.visible = false; scene.add(av.root);
    const mkr = sprite(balloonTex(), 3.4, false);
    return { av, mk: mkr, x: DOOR.x, y: GY1, z: DOOR.z, yaw: -Math.PI / 2, hop: 0, waveT: 0, on: false, s: { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, face: 0, wave: false } };
  })();
  const setNb = (on, x, y, z) => { nb.on = on; nb.av.root.visible = on; if (x != null) { nb.x = x; nb.y = y; nb.z = z; } if (!on) nb.mk.visible = false; };
  const ndist = () => Math.hypot(nb.x - player.x, nb.z - player.z);
  function updNb(dt, time) {
    if (!nb.on) return;
    const dx = player.x - nb.x, dz = player.z - nb.z, s = nb.s;
    if (Math.hypot(dx, dz) < 24) nb.yaw = Math.atan2(-dx, -dz);
    if (nb.hop > 0) nb.hop = Math.max(0, nb.hop - dt); if (nb.waveT > 0) nb.waveT -= dt;
    s.x = nb.x; s.y = nb.y + (nb.hop > 0 ? Math.abs(Math.sin(nb.hop * 6)) * .6 : 0); s.z = nb.z; s.speed = 0; s.mx = s.mz = 0; s.groundY = nb.y; s.face = nb.yaw; s.camYaw = nb.yaw; s.wave = nb.waveT > 0 || nb.hop > 0; s.onGround = !(nb.hop > 0);
    nb.av.update(dt, s);
    const m = nb.mk; m.visible = S === 'offer' && ndist() < 150;
    if (m.visible) { m.position.set(nb.x, nb.y + 3.5 + Math.abs(Math.sin(time * 3.2)) * .7, nb.z); const dd = Math.hypot(nb.x - camera.position.x, nb.z - camera.position.z), k = 3.4 * Math.max(.4, Math.min(2.2, dd / 14)) * (1 + Math.sin(time * 6.4) * .05); m.scale.set(k, k, 1); }
  }
  const anchor = () => { v3.set(nb.x, nb.y + 2.4, nb.z).project(camera); if (v3.z > 1) return null; const r = host.getBoundingClientRect(); return { x: r.left + (v3.x * .5 + .5) * r.width, y: r.top + (1 - (v3.y * .5 + .5)) * r.height }; };
  const talk = (icons, duration = 5000, key) => say('', { icons, anchor, key: 'builds', duration, line: key ? ['vecino', key] : undefined });

  // ---- fantasmas (una malla por tipo de bloque, con su textura transparente y borde claro) ----
  const geo = new THREE.BoxGeometry(1, 1, 1), ghosts = new Map(), dummy = new THREE.Object3D(), used = new Map();
  function ghostFor(id) {
    if (ghosts.has(id)) return ghosts.get(id);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), t = BLOCKS[id].tiles[1], N = 4, T = 16, im = atlas.image;
    c.imageSmoothingEnabled = false; c.globalAlpha = .62; c.drawImage(im, (t % N) * T, ((t / N) | 0) * T, T, T, 0, 0, 64, 64); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, 0, 64, 64);
    c.lineWidth = 7; c.strokeStyle = 'rgba(25,40,70,.85)'; c.strokeRect(3.5, 3.5, 57, 57); c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeRect(5, 5, 54, 54);
    const tex = new THREE.CanvasTexture(cv), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    const m = new THREE.InstancedMesh(geo, mat, 64); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    const g = { m, mat, tex }; ghosts.set(id, g); return g;
  }

  // ---- balizas (anillo + columna + dibujo) ----
  const ringG = new THREE.RingGeometry(1.8, 2.8, 40); ringG.rotateX(-Math.PI / 2);
  const colG = new THREE.CylinderGeometry(.9, .9, 40, 16, 1, true); colG.translate(0, 20, 0);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .9, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const colM = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .32, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const bc = new THREE.Group(), ring = new THREE.Mesh(ringG, ringM), col = new THREE.Mesh(colG, colM); ring.frustumCulled = col.frustumCulled = false; ring.renderOrder = col.renderOrder = 3; bc.add(ring, col); bc.visible = false; scene.add(bc);
  const bcSpr = sprite(emojiTex('🪵'), 2.9, false);
  const beaconAt = (t, e) => { if (!t) { bc.visible = false; bcSpr.visible = false; return; } bc.visible = bcSpr.visible = true; bc.position.set(t.x, GY1 + .06, t.z); bcSpr.material.map = emojiTex(e); bcSpr.position.set(t.x, GY1 + 5.2, t.z); };

  // ---- troncos sobre Ian ----
  const CARRY_H = { moto: 2.9, jeep: 3.4, heli: 3.9, boat: 4.3 };
  const carrySpr = sprite(emojiTex('🪵'), 1.4, false);

  // ---- perrito propio (diseño propio con cajas) ----
  const dogMats = [], dog = (() => {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const m = (c) => { const mt = new THREE.MeshBasicMaterial({ color: c }); dogMats.push(mt); return mt; };
    const box = (w, h, d, c, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); o.position.set(x, y, z); parent.add(o); return o; };
    box(.34, .3, .6, 0xd79b5b, 0, .38, 0); box(.3, .28, .28, 0xe6ae6e, 0, .6, -.34); box(.14, .1, .06, 0x2a1f1a, 0, .58, -.5); box(.06, .12, .1, 0x8a5a2b, -.15, .78, -.34); box(.06, .12, .1, 0x8a5a2b, .15, .78, -.34);
    box(.05, .05, .02, 0x2a1f1a, -.08, .66, -.49); box(.05, .05, .02, 0x2a1f1a, .08, .66, -.49);
    const legs = [[-.1, -.2], [.1, -.2], [-.1, .2], [.1, .2]].map(([x, z]) => box(.09, .24, .09, 0xb9803e, x, .12, z));
    const tail = new THREE.Group(); tail.position.set(0, .45, .3); g.add(tail); box(.07, .07, .26, 0xd79b5b, 0, .06, .1, tail);
    return { g, tail, legs, x: 0, z: 0, state: 'off', t: 0, tx: 0, tz: 0 };
  })();
  const dogPlace = (x, z, yaw) => { dog.x = x; dog.z = z; dog.g.position.set(x, GY1, z); dog.g.rotation.y = yaw; dog.g.visible = true; };
  function updDog(dt, time) {
    if (dog.state === 'off') return;
    dog.tail.rotation.y = Math.sin(time * 16) * .7;
    if (dog.state === 'run') {
      const dx = dog.tx - dog.x, dz = dog.tz - dog.z, d = Math.hypot(dx, dz), step = 3.6 * dt;
      if (d <= step) { dog.x = dog.tx; dog.z = dog.tz; dog.state = dog.next ? 'run2' : 'sit'; if (dog.next) { dog.tx = dog.next[0]; dog.tz = dog.next[1]; dog.state = 'run'; dog.next = null; } else dog.g.rotation.y = 0; }
      else { dog.x += dx / d * step; dog.z += dz / d * step; dog.g.rotation.y = Math.atan2(-dx, -dz); }
      dog.g.position.set(dog.x, GY1 + Math.abs(Math.sin(time * 14)) * .1, dog.z);
      for (let i = 0; i < 4; i++) dog.legs[i].position.z = (i < 2 ? -.2 : .2) + Math.sin(time * 14 + i * 1.6) * .06;
    }
  }
  const dogSit = () => { dogPlace(89.5, 139.5, 0); dog.state = 'sit'; }; // dentro de la caseta, mirando a la puerta (sur)
  const dogRun = () => { dogPlace(94.5, 143.5, Math.PI / 2); dog.tx = 89.5; dog.tz = 141.6; dog.next = [89.5, 139.5]; dog.state = 'run'; };

  // ---- pantalla: misión actual (dentro del contador de life.js), ✅ del vecino ----
  const missBox = mk('div', 'display:none;align-items:center;gap:10px;padding:6px 8px 6px 22px;border-radius:60px;background:#fffdf6;border:5px solid #fff;box-shadow:0 0 0 3px #f0b46a,0 10px 20px rgba(0,0,0,.3);pointer-events:auto');
  const missIcons = mk('div', 'display:flex;gap:6px;align-items:center;font-size:52px;line-height:1');
  const barOut = mk('div', 'width:150px;height:26px;border-radius:14px;background:#e9e1d0;border:3px solid #fff;box-shadow:inset 0 2px 4px rgba(0,0,0,.2);overflow:hidden;display:none'), barIn = mk('div', 'height:100%;width:0;background:linear-gradient(#ffd86b,#ff9f1a);transition:width .3s');
  barOut.append(barIn);
  const quit = mk('button', 'width:84px;height:84px;border-radius:50%;border:5px solid #fff;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 6px 0 #c9453a,0 10px 16px rgba(0,0,0,.3);font-size:44px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:none', '❌');
  quit.setAttribute('aria-label', 'Dejar la obra'); isolate(quit); isolate(missBox);
  missBox.append(missIcons, barOut, quit); (life.hud || host).append(missBox); nodes.push(missBox);
  const okBtn = mk('button', 'position:absolute;left:50%;bottom:210px;margin-left:-60px;width:120px;height:120px;border-radius:50%;border:6px solid #fff;background:linear-gradient(#b8f5a0,#4cc65a);box-shadow:0 8px 0 #2f8f3a,0 14px 22px rgba(0,0,0,.3);font-size:70px;line-height:1;padding:0;cursor:pointer;z-index:7;display:none;align-items:center;justify-content:center;touch-action:none', '<span style="pointer-events:none;animation:wvBuildPulse 1s ease-in-out infinite">✅</span>');
  okBtn.setAttribute('aria-label', 'Aceptar la obra'); isolate(okBtn); host.append(okBtn); nodes.push(okBtn);
  const st = document.createElement('style'); st.textContent = '@keyframes wvBuildPulse{0%,100%{scale:1}50%{scale:1.1}}'; document.head.append(st); nodes.push(st);
  const arrow = edgeArrow(host, { icon: '🌉' }); nodes.push(arrow.el);
  const arrowIcon = arrow.el.querySelector('.wv-edge-i');
  const aim = (x, y, z, e) => { if (arrowIcon && arrowIcon.textContent !== e) arrowIcon.textContent = e; v3.set(x, y, z).project(camera); arrow.update(v3.x, v3.y, v3.z > 1); };

  // ---- estado ----
  // 'wait' (cuenta atrás) · 'offer' (el vecino espera en la puerta) · 'fetch' (traer troncos) · 'site' (ir al sitio) · 'build' (fantasmas)
  const touched = new Set(); let dogChecked = false;
  let S = 'wait', cd = 8, D = null, cells = [], logs = 0, logsAnim = 0, greeted = false, progress = 0, total = 0, missingN = 0, pollT = 0, needId = null, lastNeedKey = '';
  const log = [], ev = (...a) => { log.push(a.join(' ')); if (log.length > 40) log.shift(); };
  const inPlot = () => player.x > PLOT.x0 - 3 && player.x < PLOT.x1 + 4 && player.z > PLOT.z0 - 3 && player.z < PLOT.z1 + 4;
  const active = () => S === 'fetch' || S === 'site' || S === 'build';

  function candidates() {
    const built = builtList(), left = DEFS.filter(d => !built.includes(d.id));
    const pool = left.length ? left : DEFS.filter(d => d.cells(easy).some(([x, y, z]) => !BLOCKS[world.get(x, y, z)]?.solid)); // todas hechas: solo las que ya no están
    return pool;
  }
  function makeOffer(id) {
    const pool = candidates(); let d = id ? DEFS.find(q => q.id === id) : null;
    if (!d) { const built = builtList(); d = !built.length ? pool.find(q => q.id === 'puente') || pool[0] : pool[(Math.random() * pool.length) | 0]; }
    if (!d) return false;
    D = d; S = 'offer'; greeted = false; setNb(true, DOOR.x, GY1, DOOR.z); nb.waveT = 2; nb.yaw = -Math.PI / 2; ev('offer', d.id); sfx('pop');
    return true;
  }
  function paintHud() {
    if (!active()) { missBox.style.display = 'none'; life.blocked = false; return; }
    life.blocked = true; missBox.style.display = 'flex'; missIcons.textContent = ''; barOut.style.display = 'none';
    if (S === 'fetch') { for (let k = 0; k < D.logs; k++) { const s = mk('span', `font-size:40px;opacity:${k < logs ? 1 : .35}`, '🪵'); missIcons.append(s); } }
    else if (S === 'site') for (const e of [D.icon, '📍']) missIcons.append(mk('span', '', e));
    else { missIcons.append(mk('span', '', D.icon)); barOut.style.display = 'block'; barIn.style.width = Math.round(progress * 100) + '%'; }
  }
  function accept() {
    if (S !== 'offer' || !D || life.busy) return false;
    okBtn.style.display = 'none'; setNb(false); sfx('ok'); ev('accept', D.id);
    cells = D.cells(easy); total = cells.length; logs = 0; logsAnim = 0; progress = 0;
    S = D.logs && !touched.has(D.id) ? 'fetch' : 'site'; // si ya se empezó a construir, los troncos ya se trajeron
    paintHud(); return true;
  }
  function abandon() {
    if (!active()) return; ev('abandon', D.id); sfx('tap');
    S = 'offer'; greeted = false; setNb(true, DOOR.x, GY1, DOOR.z); beaconAt(null); carrySpr.visible = false; hotbar.glow?.(null); clearGhosts(); arrow.hide(); paintHud();
  }
  press(quit, abandon); press(okBtn, accept);

  function clearGhosts() { for (const g of ghosts.values()) g.m.count = 0; used.clear(); }
  function sync() { // coloca fantasmas en los huecos y elige el material que hace falta
    clearGhosts(); if (S !== 'build') return;
    let missing = 0, best = null, bd = 1e12;
    for (const c of cells) {
      const [x, y, z, id] = c; if (BLOCKS[world.get(x, y, z)]?.solid) continue;
      missing++; const g = ghostFor(id), k = used.get(g) || 0; if (k >= 63) continue; used.set(g, k + 1);
      dummy.position.set(x + .5, y + .5, z + .5); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1.04); dummy.updateMatrix(); g.m.setMatrixAt(k, dummy.matrix); g.m.count = k + 1; g.m.instanceMatrix.needsUpdate = true;
      const dx = x + .5 - player.x, dz = z + .5 - player.z, d = y * 1000 + dx * dx + dz * dz; if (d < bd) { bd = d; best = c; }
    }
    missingN = missing; progress = total ? 1 - missing / total : 1; barIn.style.width = Math.round(progress * 100) + '%';
    needId = best ? best[3] : null;
    if (needId != null) { hotbar.glow?.(needId); const key = needId + ''; if (key !== lastNeedKey) { lastNeedKey = key; autoSelect(needId); } }
    if (!missing) finish();
  }
  function autoSelect(id) { // la barra elige sola el material que falta (si no está en la barra, se añade)
    if (!inBar(id)) hotbar.add?.(id);
    select(id);
  }

  function gift() { // regalo: primer bloque de la lista que todavía no tiene; si ya los tiene todos, monedas y estrellas de más
    const have = save.get().unlocked || [], id = D.gift.find(b => !have.includes(b));
    if (id == null) { life.give(12, 2); return null; }
    save.update(s => { if (!s.unlocked.includes(id)) s.unlocked.push(id); }); save.saveNow?.();
    hotbar.add?.(id);
    return id;
  }
  function popGift(id) {
    sfx('party'); const w = host.clientWidth, h = host.clientHeight;
    const big = blockIcon(atlas.image, id); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) drop-shadow(0 0 22px rgba(255,255,255,.8))';
    const n = mk('div', `position:absolute;left:${w / 2}px;top:${h / 2}px;pointer-events:none;z-index:9`); n.append(big); host.append(n);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + Math.random() * .4, dd = Math.min(w, h) * .4 * (.6 + Math.random() * .5), s = mk('div', `position:absolute;left:${w / 2}px;top:${h / 2}px;font-size:40px;line-height:1;pointer-events:none;z-index:9`, ['✨', '⭐', '💖', '✨'][i % 4]); host.append(s);
      anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * dd}px),calc(-50% + ${Math.sin(a) * dd}px)) scale(1.2)`, opacity: 0 }], { duration: 1000, easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
    anim(n, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(6deg)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-10%) scale(.3)', opacity: 0 }], { duration: 2400, easing: 'ease-out' }).finished.then(() => n.remove(), () => n.remove());
  }
  function groundNear() { // sitio firme y libre cerca de Ian para que llegue el vecino
    const fy = Math.floor(player.y);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * 6.283, x = player.x + Math.cos(a) * 4.2, z = player.z + Math.sin(a) * 4.2, ix = Math.floor(x), iz = Math.floor(z);
      for (const y of [fy, fy - 1, fy + 1]) if (BLOCKS[world.get(ix, y - 1, iz)]?.solid && world.get(ix, y - 1, iz) !== B.WATER && !BLOCKS[world.get(ix, y, iz)]?.solid && !BLOCKS[world.get(ix, y + 1, iz)]?.solid) return [x, y, z];
    }
    return [player.x + 3, player.y, player.z];
  }
  function finish() {
    const d = D, c = irnd(d.coins[0], d.coins[1]);
    S = 'done'; clearGhosts(); ev('complete', d.id, c); markBuilt(d.id); beaconAt(null); carrySpr.visible = false; hotbar.glow?.(null); lastNeedKey = ''; arrow.hide(); paintHud();
    life.give(c, 1); life.celebrate(c, 1);
    const [gx, gy, gz] = groundNear(); setNb(true, gx, gy, gz); nb.hop = 2.6; nb.waveT = 3; parts.burst(Math.floor(gx), Math.floor(gy), Math.floor(gz), 0xffe066);
    for (const [dx, dz, cc] of [[1, 0, 0xff8fa3], [-1, 0, 0x6ad1ff], [0, 1, 0x8be05a]]) parts.burst(Math.floor(gx + dx), Math.floor(gy), Math.floor(gz + dz), cc);
    talk(['🎉', d.icon, '🎁'], 3500, 'gracias-regalo');
    if (d.id === 'caseta') later(() => { dogRun(); sfx('quack'); }, 1200);
    const g = gift(); if (g != null) later(() => popGift(g), 1800); ev('gift', g);
    later(() => { setNb(false); }, 5200);
    cd = rnd(180, 360); S = 'wait'; D = null; // la siguiente, al cabo de 3-6 minutos de juego (o antes si Ian vuelve a la parcela, ver update)
    api.lastGift = g;
  }

  function update(dt, time, busy) {
    if (busy) { arrow.hide(); return; } // oficio o feria en marcha: sin flecha de la obra (vuelve al acabar)
    const tdt = dt * (life.timeScale || 1);
    updNb(dt, time); updDog(dt, time);
    if (!dogChecked && Math.hypot(89.5 - player.x, 139.5 - player.z) < 60 && world.loaded(89, 139)) { dogChecked = true; if (builtList().includes('caseta') && DEFS[1].cells().every(([x, y, z]) => BLOCKS[world.get(x, y, z)]?.solid)) dogSit(); }
    if (S === 'wait') { cd -= tdt; if (cd <= 0 && inPlot() && !life.busy) makeOffer(); }
    if (S === 'offer') {
      const d = ndist(), show = !!D && !life.busy && d < 9 && nb.on;
      if (d < 7 && !greeted && nb.on) { greeted = true; nb.waveT = 2.6; sfx('pop'); talk(D.ask, 6500, D.id); }
      if (d > 14) greeted = false;
      if (show !== (okBtn.style.display !== 'none')) okBtn.style.display = show ? 'flex' : 'none';
    } else if (okBtn.style.display !== 'none') okBtn.style.display = 'none';
    // troncos sobre Ian y flechas
    let ae = null; carrySpr.visible = false;
    if (S === 'fetch') {
      const t = LOGPILE, d = Math.hypot(t.x - player.x, t.z - player.z);
      beaconAt(logs >= D.logs ? null : t, '🪵'); if (d > 8) ae = [t.x, GY1 + 3, t.z, '🪵'];
      if (d < 4.8 && logs < D.logs && Math.abs(player.y - GY1) < 12) { if ((logsAnim -= dt) <= 0) { logsAnim = .22; logs++; sfx('pop'); paintHud(); if (logs >= D.logs) { later(() => { if (S === 'fetch') { S = 'site'; sfx('ok'); paintHud(); } }, 500); } } }
    } else if (S === 'site') {
      const t = D.site, d = Math.hypot(t.x - player.x, t.z - player.z);
      beaconAt(t, D.icon); if (d > 10) ae = [t.x, GY1 + 3, t.z, D.icon];
      if (d < 11) { S = 'build'; sfx('ok'); beaconAt(null); parts.burst(Math.floor(t.x), GY1, Math.floor(t.z), 0xffe066); touched.add(D.id); sync(); paintHud(); ev('arrive', D.id); }
    } else if (S === 'build') {
      pollT -= dt; if (pollT <= 0) { pollT = .2; sync(); }
      for (const g of ghosts.values()) g.mat.opacity = .8 + .2 * Math.sin(time * 3.2);
      const t = D?.site; if (t && Math.hypot(t.x - player.x, t.z - player.z) > 22) ae = [t.x, GY1 + 3, t.z, D.icon];
    }
    if (S === 'fetch' || (S === 'site' && D?.logs)) { carrySpr.material.map = emojiTex('🪵'); carrySpr.visible = logs > 0; carrySpr.position.set(player.x, player.y + (CARRY_H[getRide?.()] || 2.5) + Math.sin(time * 4) * .12, player.z); }
    life.hideArrowB = active();
    if (ae) aim(ae[0], ae[1], ae[2], ae[3]); else arrow.hide();
    if (S === 'build') { bcSpr.visible = false; }
  }

  function marks() {
    if (S === 'offer' && D && nb.on) return [{ x: nb.x, z: nb.z, icon: '👷', badge: '🏗️' }];
    if (S === 'fetch') return [{ x: LOGPILE.x, z: LOGPILE.z, icon: '🪵', badge: '📍' }];
    if (S === 'site' || S === 'build') return [{ x: D.site.x, z: D.site.z, icon: D.icon, badge: '🚧' }];
    return [];
  }

  // para pruebas y para build.js
  const api = {
    update, marks, sync, accept, abandon, DEFS, log,
    onPlace() { if (S === 'build') { pollT = 0; lastNeedKey = ''; sync(); } },
    get state() { return { S, id: D?.id || null, logs, progress, total, missing: missingN, cd, cells: cells.length, built: builtList(), nbOn: nb.on, greeted, need: needId, lastGift: api.lastGift ?? null, dog: dog.state, dogPos: [dog.x, dog.z] }; },
    get nb() { return nb; }, get okBtn() { return okBtn; }, get quitBtn() { return quit; }, get missBox() { return missBox; }, get cdEnd() { return cd; }, set cd(v) { cd = v; },
    get ghostCount() { let n = 0; for (const g of ghosts.values()) n += g.m.count; return n; },
    force(id) { if (active()) abandon(); S = 'wait'; return makeOffer(id); },
    fill(n = 1e9, upTo) { // para pruebas: pone los bloques que faltan (n como máximo) con el sistema de cambios real
      let k = 0; edits.begin();
      for (const [x, y, z, id] of cells) { if (k >= n) break; if (BLOCKS[world.get(x, y, z)]?.solid) continue; edits.setCell(x, y, z, id); k++; }
      edits.commit(); sync(); return k;
    },
    get cells() { return cells; }, get site() { return D?.site || null; },
    dispose() {
      dead = true; timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); nodes.forEach(x => x.remove()); arrow.remove();
      scene.remove(nb.av.root); nb.av.dispose(); scene.remove(bc); scene.remove(dog.g); dogMats.forEach(m => m.dispose());
      for (const s of [...sprites]) { scene.remove(s); s.material.dispose(); }
      for (const g of ghosts.values()) { scene.remove(g.m); g.m.dispose(); g.mat.dispose(); g.tex.dispose(); } geo.dispose(); ringG.dispose(); colG.dispose(); ringM.dispose(); colM.dispose();
      for (const t of texCache.values()) t.dispose(); life.blocked = false; life.hideArrowB = false;
    },
  };
  return api;
}
