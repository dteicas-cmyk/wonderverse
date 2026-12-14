// Amigos de la aldea (Noche 1.1-5): cuatro personajes con el mismo cuerpo que el niño (avatar.js) pero otros colores y gorros.
// Pasean, saludan, uno construye poco a poco en su solar, piden ayuda con dibujos (bloques fantasma, como los encargos de la mascota)
// y regalan un bloque nuevo. Uno puede acompañar al niño. Nunca empujan, nunca quitan nada y, si se atascan, vuelven a casa sin ruido.
// Solo se mueven cuando el niño está cerca de la aldea (o si van con él). El sitio de la aldea sale del generador (gen.js: village()).
import * as THREE from '../vendor/three/three.module.js';
import { B, BLOCKS, SOLID } from './world.js';
import { createAvatar } from './avatar.js';
import { icon } from './hotbar.js';
import { edgeArrow } from '../core/ui.js';

// shirt: posición en SHIRTS de avatar.js; hat: 0 pelo, 1 gorra, 2 corona, 3 gorro de lana, 4 explorador
const LOOKS = [
  { id: 'a', shirt: 1, hat: 4, hairC: 0x2b2622, skinC: 0xd9a273, pants: 0x6b4a2e },
  { id: 'b', shirt: 6, hat: 3, hairC: 0xd9822b, skinC: 0xf6d1b0, pants: 0x3b3b6b },
  { id: 'c', shirt: 3, hat: 0, hairC: 0xf2d36b, skinC: 0x8d5a3b, pants: 0x2f5a4a },
  { id: 'd', shirt: 2, hat: 1, hairC: 0x6b3d1f, skinC: 0xe8b48a, pants: 0x4a6b3a }, // el constructor
];
const GIFTS = [B.NIEVE, B.LANA_ROJA, B.ARENISCA, B.LANA_AZUL, B.ARENAROJA, B.LANA_AMARILLA, B.MUSGO, B.LANA_VERDE, B.ABEDUL, B.LANA_MORADA, B.TAPA, B.LANA_ROSA, B.CONCHA, B.LANA_NARANJA, B.LANA_BLANCA]; // uno por petición cumplida, siempre en este orden
const ASKS = [B.BRICK, B.PLANK, B.GLASS, B.STONE, B.LOG, B.SAND]; // lo que piden (todo está en la barra de bloques)
const NUM = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'];
const ACTIVE = 48, TALK = 3.4, SPEED = 1.7;
// Cosas que construye el constructor, en un hueco de 3x3 cada una: [x, y, z, bloque] relativos (y = 0 sobre el suelo).
const DESIGNS = [
  (() => { const c = []; for (let y = 0; y < 2; y++) for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) { if (x === 1 && z === 1) continue; if (x === 1 && z === 2) continue; c.push([x, y, z, y === 1 && x === 0 && z === 1 ? B.GLASS : B.BRICK]); } for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) c.push([x, 2, z, B.PLANK]); return c; })(),
  (() => { const c = []; for (let y = 0; y < 3; y++) for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) c.push([x, y, z, B.STONE]); c.push([0, 3, 0, B.LIGHT]); return c; })(),
  [[0, 0, 1, B.LOG], [2, 0, 1, B.LOG], [0, 1, 1, B.LOG], [2, 1, 1, B.LOG], [0, 2, 1, B.PLANK], [1, 2, 1, B.PLANK], [2, 2, 1, B.PLANK]],
  [[0, 0, 1, B.PLANK], [1, 0, 1, B.PLANK], [2, 0, 1, B.PLANK], [0, 1, 1, B.GLASS], [1, 1, 1, B.GLASS], [2, 1, 1, B.GLASS], [1, 2, 1, B.LIGHT]],
];
const BTN = 'position:absolute;right:20px;top:262px;width:100px;height:100px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:none;align-items:center;justify-content:center;font-size:58px;line-height:1;background:linear-gradient(#fff6c9,#ffd96a);box-shadow:0 7px 0 #d9a93a,0 12px 18px rgba(0,0,0,.25);transition:transform .08s;-webkit-tap-highlight-color:transparent';
const isolate = n => { for (const ev of ['touchstart', 'mousedown']) n.addEventListener(ev, e => e.stopPropagation(), { passive: true }); };
const rnd = (a, b) => a + Math.random() * (b - a);

export function createBots({ scene, world, camera, player, host, atlas, save, say, sfx, parts, hotbar, easy }) {
  const V = world.gen.village?.();
  if (!V) return null;
  const Y = V.y + 1; // altura de los pies sobre el suelo de la aldea
  const timers = new Set(), anims = new Set(), nodes = [];
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const anim = (node, kf, opt) => { const a = node.animate(kf, { fill: 'forwards', ...opt }); anims.add(a); a.finished.then(() => anims.delete(a), () => anims.delete(a)); return a; };
  const upd = fn => save.update(s => { const v = s.villagers || (s.villagers = { v: 1 }); if (!v.bots) v.bots = {}; fn(v); });
  const sv = () => save.get().villagers || {};
  const solid = (x, y, z) => SOLID[world.get(x, y, z)] === 1;
  // Altura de los pies donde puede estar un amigo en (x, z) viniendo de fromY (sube o baja como mucho 1-2 bloques); -1 si no se puede.
  function ground(x, z, fromY) {
    const ix = Math.floor(x), iz = Math.floor(z);
    if (!world.loaded(ix, iz)) return -1;
    for (let y = Math.floor(fromY + .01) + 1; y >= Math.floor(fromY + .01) - 2; y--) {
      if (solid(ix, y - 1, iz) && !solid(ix, y, iz) && !solid(ix, y + 1, iz) && world.get(ix, y, iz) !== B.WATER && world.get(ix, y + 1, iz) !== B.WATER) return y;
    }
    return -1;
  }
  const inZone = (x, z) => Math.abs(x + .5 - V.x) <= V.hs && Math.abs(z + .5 - V.z) <= V.hs;

  // ---- Los amigos ----
  const bots = LOOKS.map((look, i) => {
    const av = createAvatar(look); scene.add(av.root); av.root.visible = false;
    const [hx, hz] = V.homes[i];
    return { i, id: look.id, av, x: hx, y: Y, z: hz, hx, hz, yaw: Math.PI * (i % 2 ? .6 : -.6), mode: 'idle', t: rnd(.5, 3), tx: hx, tz: hz, stuck: 0, stuckT: 0, talkT: 0, waveT: 0, greeted: false, following: false, offT: 0, req: null, done: 0, restT: 0, workT: 2, active: false, speed: 0, mx: 0, mz: 0,
      s: { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, face: 0, wave: false }, hop: 0 };
  });
  const st0 = sv();
  for (const b of bots) { const r = st0.bots?.[b.id]; if (r) { b.done = r.done | 0; b.req = r.req && Array.isArray(r.req.cells) && BLOCKS[r.req.block] ? r.req : null; } }
  const builder = bots[3];

  // Seguir al niño: guardado en villagers.follower
  function teleportNear(b, x, z, y) {
    for (const [dx, dz] of [[0, 2], [1.5, 1.5], [-1.5, 1.5], [2, 0], [-2, 0], [0, -2], [0, 0]]) {
      const g = ground(x + dx, z + dz, y); if (g >= 0) { b.x = x + dx; b.z = z + dz; b.y = g; b.stuck = b.stuckT = 0; return true; }
    }
    return false;
  }
  const fol = bots.find(b => b.id === st0.follower);
  if (fol) { fol.following = true; teleportNear(fol, player.x, player.z, player.y); fol.active = true; }

  // ---- Bocadillos sobre la cabeza ----
  const v3 = new THREE.Vector3();
  const anchorOf = b => () => { v3.set(b.x, b.y + 2.35, b.z).project(camera); if (v3.z > 1) return null; const r = host.getBoundingClientRect(); return { x: r.left + (v3.x * .5 + .5) * r.width, y: r.top + (1 - (v3.y * .5 + .5)) * r.height }; };
  const VOZ = ['vecino', 'vecina', 'vecino2', 'nina'];
  const talk = (b, text, icons, extra = {}) => { const { k, ...o } = extra; return say(text, { icons, anchor: anchorOf(b), key: 'bot', line: k ? [VOZ[b.i % 4], k] : undefined, ...o }); };
  const wave = (b, s = 2.4) => { b.waveT = s; b.talkT = Math.max(b.talkT, s + .8); };

  // ---- Peticiones: N bloques de un tipo en un sitio marcado al lado del amigo ----
  const geo = new THREE.BoxGeometry(1, 1, 1), ghosts = new Map(), dummy = new THREE.Object3D(), used = new Map();
  function ghostFor(id) {
    if (ghosts.has(id)) return ghosts.get(id);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), t = BLOCKS[id].tiles[1], N = 4, T = 16, im = atlas.image;
    c.imageSmoothingEnabled = false; c.globalAlpha = .62; c.drawImage(im, (t % N) * T, ((t / N) | 0) * T, T, T, 0, 0, 64, 64); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(0, 0, 64, 64);
    c.lineWidth = 7; c.strokeStyle = 'rgba(25,40,70,.85)'; c.strokeRect(3.5, 3.5, 57, 57); c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeRect(5, 5, 54, 54);
    const tex = new THREE.CanvasTexture(cv), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    const m = new THREE.InstancedMesh(geo, mat, 16); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    const g = { m, mat, tex }; ghosts.set(id, g); return g;
  }
  function makeReq(b) {
    const block = ASKS[(b.done + b.i) % ASKS.length], n = easy ? 2 : 3 + (b.done % 2), bx = Math.floor(b.x), bz = Math.floor(b.z), by = Math.round(b.y);
    for (const r of [2, 3]) for (let q = 0; q < 4; q++) {
      const d = (q + b.i) % 4, dx = [0, 1, 0, -1][d] * r, dz = [1, 0, -1, 0][d] * r, px = -[1, 0, -1, 0][d], pz = [0, 1, 0, -1][d];
      const cells = []; let ok = true;
      for (let k = 0; k < n && ok; k++) {
        const o = k - ((n - 1) >> 1), cx = bx + dx + px * o, cz = bz + dz + pz * o, g = ground(cx + .5, cz + .5, by);
        if (g !== by || (cx === bx && cz === bz) || Math.hypot(cx + .5 - player.x, cz + .5 - player.z) < .9 || BLOCKS[world.get(cx, g, cz)].solid) ok = false; else cells.push([cx, g, cz]);
      }
      if (ok) return { block, n, cells };
    }
    return null;
  }
  const saveBot = b => upd(v => { v.bots[b.id] = { done: b.done, req: b.req }; });
  function showReq(b) { talk(b, '¿Me pones ' + n(b.req) + '?', [icon(atlas.image, b.req.block), NUM[b.req.n - 1] || '4️⃣', '❓'], { duration: 3600 }); }
  const n = r => r.n + ' ' + (BLOCKS[r.block].name === 'tablon' ? 'tablones' : BLOCKS[r.block].name + 's');
  function offer(b) { // al saludar: recuerda la petición o hace una nueva
    if (b.req && b.req.cells.some(([x, y, z]) => { const c = world.get(x, y, z); return BLOCKS[c].solid && c !== b.req.block; })) b.req = null; // alguien puso otra cosa: se cambia
    if (!b.req) { b.req = makeReq(b); if (b.req) saveBot(b); }
    if (b.req) { showReq(b); hotbar.glow(b.req.block); glowOwner = b; refreshGhosts(); }
  }
  let glowOwner = null;
  function refreshGhosts() {
    for (const g of ghosts.values()) g.m.count = 0; used.clear();
    for (const b of bots) {
      const r = b.req; if (!r || !b.active) continue;
      let missing = 0;
      for (const [x, y, z] of r.cells) {
        if (world.get(x, y, z) === r.block) continue; missing++;
        const g = ghostFor(r.block), k = used.get(g) || 0; if (k >= 16) continue; used.set(g, k + 1);
        dummy.position.set(x + .5, y + .5, z + .5); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1.04); dummy.updateMatrix(); g.m.setMatrixAt(k, dummy.matrix); g.m.count = k + 1; g.m.instanceMatrix.needsUpdate = true;
      }
      if (!missing) complete(b);
    }
  }
  const anchorScreen = (cx, cy, size, text) => { // pequeños brillos de colores en pantalla
    const w = host.clientWidth, h = host.clientHeight;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + Math.random() * .4, d = Math.min(w, h) * .4 * (.6 + Math.random() * .5), s = document.createElement('div');
      s.textContent = ['✨', '⭐', '💖', '✨'][i % 4]; s.style.cssText = `position:absolute;left:${cx ?? w / 2}px;top:${cy ?? h / 2}px;font-size:${size}px;line-height:1;pointer-events:none;z-index:9`; host.append(s);
      anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
  };
  function complete(b) {
    const r = b.req; b.req = null; b.done++; b.hop = 1.6; wave(b, 3);
    const first = GIFTS.find(id => !save.get().unlocked.includes(id));
    upd(v => { v.done = (v.done | 0) + 1; v.bots[b.id] = { done: b.done, req: null }; if (first != null) { const u = save.get().unlocked; if (!u.includes(first)) u.push(first); } });
    if (glowOwner === b) { hotbar.glow(null); glowOwner = null; }
    for (const [x, y, z] of r.cells) parts.burst(x, y, z, 0xfff3a0);
    sfx('party'); anchorScreen(null, null, 46);
    talk(b, '¡Gracias! ¡Toma un regalo!', ['🎁', first != null ? icon(atlas.image, first) : '✨'], { duration: 3600, k: 'gracias-regalo' });
    if (first != null) later(() => {
      hotbar.add(first); sfx('party');
      const big = icon(atlas.image, first); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) drop-shadow(0 0 22px rgba(255,255,255,.8))';
      const nd = document.createElement('div'); nd.style.cssText = `position:absolute;left:${host.clientWidth / 2}px;top:${host.clientHeight / 2}px;pointer-events:none;z-index:9`; nd.append(big); host.append(nd);
      anchorScreen(null, null, 40);
      anim(nd, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(6deg)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-10%) scale(.3)', opacity: 0 }], { duration: 2200, easing: 'ease-out' }).finished.then(() => nd.remove(), () => nd.remove());
    }, 1700);
  }

  // ---- Saludo ----
  function greet(b) {
    b.greeted = true; wave(b, 2.4); sfx('pop');
    if (!sv().met) upd(v => { v.met = true; });
    talk(b, '¡Hola!', ['👋', '😊'], { duration: 1500, k: 'saludo' });
    later(() => { if (!dead) offer(b); }, 1600);
  }

  // ---- Seguir al niño (botón grande 👣 / 🏠) ----
  const btn = document.createElement('button'); btn.style.cssText = BTN; isolate(btn); host.append(btn); nodes.push(btn);
  let sel = null, selT = 0, btnBot = null;
  const nearest = (maxD) => { let best = null, bd = maxD; for (const b of bots) { if (!b.active) continue; const d = Math.hypot(b.x - player.x, b.z - player.z); if (d < bd) { bd = d; best = b; } } return best; };
  function toggleFollow(b) {
    if (b.following) {
      b.following = false; upd(v => { v.follower = null; }); b.mode = 'walk'; b.tx = b.hx; b.tz = b.hz; b.stuck = 0; wave(b, 1.6);
      talk(b, '¡Hasta luego!', ['🏠', '👋'], { duration: 1800, k: 'adios' }); sfx('tap');
    } else {
      for (const o of bots) if (o.following) { o.following = false; o.mode = 'walk'; o.tx = o.hx; o.tz = o.hz; }
      b.following = true; b.talkT = 0; upd(v => { v.follower = b.id; }); wave(b, 1.4);
      talk(b, '¡Voy contigo!', ['👣', '😊'], { duration: 1800, k: 'voy' }); sfx('ok');
    }
  }
  btn.setAttribute('aria-label', 'Acompañar');
  btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.style.transform = 'translateY(5px)'; if (btnBot) toggleFollow(btnBot); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => { btn.style.transform = ''; });
  function updBtn(dt) {
    selT -= dt;
    let t = null;
    if (sel && selT > 0 && sel.active && Math.hypot(sel.x - player.x, sel.z - player.z) < 12) t = sel;
    else t = bots.find(b => b.following) || nearest(5);
    if (t !== btnBot) { btnBot = t; btn.style.display = t ? 'flex' : 'none'; if (t) btn.textContent = t.following ? '🏠' : '👣'; }
    else if (t) { const want = t.following ? '🏠' : '👣'; if (btn.textContent !== want) btn.textContent = want; }
  }

  // ---- Toque sobre un amigo ----
  const sp = new THREE.Vector3();
  function tapAt(cx, cy) {
    const r = host.getBoundingClientRect(); let best = null, bd = 95;
    for (const b of bots) {
      if (!b.active || Math.hypot(b.x - player.x, b.z - player.z) > 14) continue;
      for (const h of [.9, 1.5]) { sp.set(b.x, b.y + h, b.z).project(camera); if (sp.z > 1) continue; const d = Math.hypot(r.left + (sp.x * .5 + .5) * r.width - cx, r.top + (1 - (sp.y * .5 + .5)) * r.height - cy); if (d < bd) { bd = d; best = b; } }
    }
    if (!best) return false;
    sel = best; selT = 10; best.greeted = true; wave(best, 2.2); sfx('pop');
    if (!sv().met) upd(v => { v.met = true; });
    if (!best.req) talk(best, '¡Hola!', ['👋', '😊'], { duration: 1200, k: 'saludo' });
    later(() => { if (!dead) offer(best); }, best.req ? 0 : 1000);
    return true;
  }
  let tp = null;
  const onTS = e => { if (e.touches.length === 1 && !e.target.closest('button')) { const t = e.touches[0]; tp = { x: t.clientX, y: t.clientY, t: performance.now() }; } else tp = null; };
  const onTE = e => { if (!tp || e.changedTouches.length !== 1) { tp = null; return; } const t = e.changedTouches[0], q = tp; tp = null; if (Math.hypot(t.clientX - q.x, t.clientY - q.y) < 14 && performance.now() - q.t < 450) tapAt(t.clientX, t.clientY); };
  host.addEventListener('touchstart', onTS, { passive: true }); host.addEventListener('touchend', onTE, { passive: true });

  // ---- Flecha hacia la aldea hasta conocer a alguien ----
  const edge = edgeArrow(host, { icon: '🏘️' }); nodes.push(edge.el);

  // ---- Movimiento ----
  function step(b, dx, dz, dist, speed, dt) { // un paso hacia (dx,dz) normalizado; devuelve si pudo moverse
    const k = Math.min(dist, speed * dt), ux = dx / dist, uz = dz / dist;
    for (const [mx, mz] of [[ux, uz], [ux, 0], [0, uz]]) {
      if (!mx && !mz) continue;
      const nx = b.x + mx * k, nz = b.z + mz * k, g = ground(nx, nz, b.y), g2 = ground(nx + mx * .35, nz + mz * .35, b.y);
      if (g >= 0 && g2 >= 0 && Math.abs(g2 - g) <= 1) { b.x = nx; b.z = nz; b.y += (g - b.y) * Math.min(1, dt * 12); b.mx = mx; b.mz = mz; b.speed = k / dt; b.yaw = Math.atan2(-mx, -mz); return true; }
    }
    return false;
  }
  function lineClear(b, tx, tz) { // ¿se puede ir en línea recta?
    const dx = tx - b.x, dz = tz - b.z, L = Math.hypot(dx, dz), n = Math.ceil(L / .4); let y = b.y;
    for (let i = 1; i <= n; i++) { const g = ground(b.x + dx * i / n, b.z + dz * i / n, y); if (g < 0) return false; y = g; }
    return true;
  }
  function pickWalk(b) {
    const cand = V.wp.concat([[b.hx, b.hz]]).filter(([x, z]) => Math.hypot(x - b.x, z - b.z) > 2.5 && Math.hypot(x - b.x, z - b.z) < 14);
    for (let k = 0; k < 6 && cand.length; k++) { const j = (Math.random() * cand.length) | 0, [x, z] = cand.splice(j, 1)[0]; if (lineClear(b, x, z)) { b.tx = x; b.tz = z; b.mode = 'walk'; b.stuck = 0; return; } }
    b.mode = 'idle'; b.t = rnd(1, 3);
  }
  const goHome = b => { for (const [i, j] of [[0, 0]]) { b.x = b.hx + i; b.z = b.hz + j; } b.y = Y; b.stuck = b.stuckT = 0; b.mode = 'idle'; b.t = 2; };
  function build(b, dt) { // el constructor pone un bloque cada rato, solo dentro de su solar
    const seq = builder.seq, bp = sv().bp | 0;
    if (bp >= seq.length) { b.mode = 'idle'; return false; }
    const c = seq[bp], sl = V.slots[c.slot];
    if (Math.hypot(sl.stand[0] - b.x, sl.stand[1] - b.z) > .5) { // entra al solar por la columna libre del medio
      const ez = V.vz + 3.5, out = b.z < V.vz + 3.9 && Math.abs(b.x - sl.stand[0]) > .6;
      b.tx = out ? sl.stand[0] : sl.stand[0]; b.tz = out ? ez : sl.stand[1]; b.mode = 'walk'; return true;
    }
    b.mode = 'work'; b.yaw = Math.atan2(-(c.x + .5 - b.x), -(c.z + .5 - b.z));
    if ((b.workT -= dt) > 0) return true;
    if (!inZone(c.x, c.z) || !world.loaded(c.x, c.z)) { b.workT = 1; return true; }
    if (Math.hypot(c.x + .5 - player.x, c.z + .5 - player.z) < 1 && Math.abs(c.y - player.y) < 2) { b.workT = .8; return true; } // no se pone un bloque encima del niño
    const cur = world.get(c.x, c.y, c.z);
    if (cur === B.AIR || !BLOCKS[cur].solid && cur !== B.WATER) { world.set(c.x, c.y, c.z, c.id); parts.burst(c.x, c.y, c.z, 0xf0e0b0); b.av.swing(); if (Math.hypot(b.x - player.x, b.z - player.z) < 22) sfx('place'); }
    upd(v => { v.bp = bp + 1; });
    b.workT = 2.4;
    if (seq[bp + 1]?.slot !== c.slot) { b.restT = 30; b.mode = 'idle'; b.t = 3; wave(b, 1.6); }
    return true;
  }
  builder.seq = []; DESIGNS.forEach((d, si) => { for (const [x, y, z, id] of d.slice().sort((p, q) => p[1] - q[1])) builder.seq.push({ slot: si, x: V.slots[si].ox + x, y: Y + y, z: V.slots[si].oz + z, id }); });

  function updBot(b, dt) {
    const dx = player.x - b.x, dz = player.z - b.z, dp = Math.hypot(dx, dz), s = b.s;
    b.speed = 0; b.mx = b.mz = 0;
    if (b.talkT > 0) b.talkT -= dt; if (b.waveT > 0) b.waveT -= dt; if (b.restT > 0) b.restT -= dt;
    if (dp > 10) b.greeted = false;
    if (b.following) { // va detrás del niño, un poco a un lado
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw), tx = player.x + sy * 2.3 + cy * 1.1, tz = player.z + cy * 2.3 - sy * 1.1, ex = tx - b.x, ez = tz - b.z, ed = Math.hypot(ex, ez);
      if (dp > 16 || b.stuckT > 2.5) { if (teleportNear(b, tx, tz, player.y) || teleportNear(b, player.x, player.z, player.y)) b.stuckT = 0; }
      else if (b.talkT > 0 && dp < 2.4) { b.yaw = Math.atan2(-dx, -dz); }
      else if (ed > .6) { if (step(b, ex, ez, ed, Math.min(8.5, 1.7 + ed * 2.6), dt)) b.stuckT = Math.max(0, b.stuckT - dt); else b.stuckT += dt; }
      else { b.y += ((ground(b.x, b.z, b.y) >= 0 ? ground(b.x, b.z, b.y) : b.y) - b.y) * Math.min(1, dt * 10); if (dp < 5) b.yaw += (Math.atan2(-dx, -dz) - b.yaw) * Math.min(1, dt * 4); }
      b.mode = 'follow';
    } else {
      if (dp < TALK && !b.greeted && b.talkT <= 0) greet(b);
      const hold = b.talkT > 0 || (b.req && dp < 12);
      if (hold) { if (dp < 14) { b.yaw = Math.atan2(-dx, -dz); } b.y += ((ground(b.x, b.z, b.y) >= 0 ? ground(b.x, b.z, b.y) : b.y) - b.y) * Math.min(1, dt * 10); }
      else if (b === builder && b.restT <= 0 && build(b, dt) && b.mode === 'work') { /* poniendo bloques */ }
      else if (b.mode === 'walk') {
        const ex = b.tx - b.x, ez = b.tz - b.z, ed = Math.hypot(ex, ez);
        if (ed < .25) { b.mode = 'idle'; b.t = rnd(1.5, 5); if (Math.random() < .35) wave(b, 1.6); }
        else if (step(b, ex, ez, ed, SPEED, dt)) b.stuck = 0;
        else { b.stuck += dt; b.stuckT += dt; if (b.stuck > 1.2) { b.stuck = 0; pickWalk(b); } if (b.stuckT > 6) goHome(b); }
        if (b.speed > .5) b.stuckT = Math.max(0, b.stuckT - dt * .5);
      } else { // quieto un rato, luego pasea
        b.y += ((ground(b.x, b.z, b.y) >= 0 ? ground(b.x, b.z, b.y) : b.y) - b.y) * Math.min(1, dt * 10);
        if ((b.t -= dt) <= 0) pickWalk(b);
      }
    }
    if (b.hop > 0) b.hop = Math.max(0, b.hop - dt);
    s.x = b.x; s.y = b.y + (b.hop > 0 ? Math.abs(Math.sin(b.hop * 6)) * .5 : 0); s.z = b.z; s.speed = b.speed; s.mx = b.mx; s.mz = b.mz; s.groundY = b.y; s.face = b.yaw; s.wave = b.waveT > 0 || b.hop > 0; s.onGround = !(b.hop > 0);
    s.camYaw = b.yaw;
    b.av.update(dt, s);
  }

  const vc = new THREE.Vector3(); let refT = 0, time0 = 0;
  const api = {
    bots, V, get builder() { return builder; }, tapAt,
    get seqLength() { return builder.seq.length; },
    follow(i) { toggleFollow(bots[i]); },
    greetAll() { for (const b of bots) b.greeted = false; },
    update(dt, time) {
      time0 = time;
      const dv = Math.hypot(player.x - V.x, player.z - V.z), near = dv < ACTIVE;
      for (const b of bots) {
        const on = (near || b.following) && (b.following || world.loaded(Math.floor(b.x), Math.floor(b.z)));
        if (on !== b.active) { b.active = on; b.av.root.visible = on; refT = 0; }
        if (on) updBot(b, dt);
      }
      refT -= dt; if (refT <= 0) { refT = .25; refreshGhosts(); if (glowOwner && !glowOwner.req) { hotbar.glow(null); glowOwner = null; } }
      for (const g of ghosts.values()) g.mat.opacity = .8 + .2 * Math.sin(time * 3.2);
      updBtn(dt);
      if (!sv().met && dv > 22) { vc.set(V.x, V.y + 3, V.z).project(camera); edge.update(vc.x, vc.y, vc.z > 1); } else edge.hide();
    },
    dispose() { dead = true; timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); nodes.forEach(nd => nd.remove()); host.removeEventListener('touchstart', onTS); host.removeEventListener('touchend', onTE);
      for (const b of bots) { scene.remove(b.av.root); b.av.dispose(); }
      for (const g of ghosts.values()) { scene.remove(g.m); g.m.dispose(); g.mat.dispose(); g.tex.dispose(); } geo.dispose(); },
  };
  let dead = false;
  return api;
}
