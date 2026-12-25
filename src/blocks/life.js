// Ciudad viva V-1: vecinos que pasean y micromisiones (llevar, buscar, recoger N) y monedas.
// Solo en el mundo 'city'. Todo con dibujos (emojis, flechas, anillos de luz); ningún texto para el niño.
// Las misiones las pide el plan (blocks/plan.js), de una en una: start(id, vecino, nivel) manda a Ian con ese vecino, que se la cuenta; onDone / onQuit avisan de cómo acaba.
// Para añadir una misión: una fila más en MISSIONS (kind 'deliver' | 'find' | 'collect') y ponerla en las tandas de plan.js. Para un sitio nuevo: una fila en PLACES.
// Reglas: una sola misión a la vez; abandonar (❌) no castiga; nada se pierde.
import * as THREE from '../vendor/three/three.module.js';
import { B, SOLID, CS, H, CH } from './world.js';
import { createAvatar } from './avatar.js';
import { PLOT, HELIPADS } from './city.js';
import { edgeArrow } from '../core/ui.js';
import { playLine, hasLine } from '../core/voices.js';

const GY1 = 25; // altura de los pies sobre el suelo llano de la ciudad
// Vecinos: aspecto (camiseta y sombrero de avatar.js), emoji para el mapa y casa (sitio donde viven y pasean, en la acera o la calle).
export const NEIGHBORS = [
  { id: 'n0', face: '🧑‍🍳', look: { shirt: 0, hat: 1, hairC: 0x2b2622, skinC: 0xd9a273, pants: 0x3b3b6b }, home: [112, 102] },
  { id: 'n1', face: '👵', look: { shirt: 7, hat: 0, hairC: 0xe6e6e6, skinC: 0xf2c6a0, pants: 0x6b4a6b }, home: [100, 124] },
  { id: 'n2', face: '🧑‍🌾', look: { shirt: 3, hat: 4, hairC: 0x6b3d1f, skinC: 0xe8b48a, pants: 0x5a4a2e }, home: [148, 112] },
  { id: 'n3', face: '👷', look: { shirt: 1, hat: 1, hairC: 0x2b2b2b, skinC: 0x8d5a3b, pants: 0x35508f }, home: [124, 148] },
  { id: 'n4', face: '👧', look: { shirt: 6, hat: 3, hairC: 0xf2d36b, skinC: 0xf6d1b0, pants: 0x2f5a4a }, home: [76, 100] },
  { id: 'n5', face: '🧔', look: { shirt: 5, hat: 2, hairC: 0xd9822b, skinC: 0xd9a273, pants: 0x4a6b3a }, home: [100, 76] },
];
// Sitios fijos (en la calle o acera delante): meta de los repartos.
export const PLACES = { fire: { x: 122, z: 42, icon: '🚒' }, shop: { x: 70, z: 43, icon: '🏪' }, park: { x: 77, z: 84, icon: '🌳' }, hospital: { x: 28, z: 90, icon: '🏥' } }; // hospital (V-10): manzana (0,1), delante de la puerta
// Puntos del parque que seguro son camino (sin árboles): basura que recoger.
const PARK_PATH = [[77, 60], [77, 66], [77, 88], [77, 94], [60, 77], [66, 77], [88, 77], [94, 77], [80, 80], [72, 72], [80, 72], [72, 80]];
// Misiones. ask = lo que dice el bocadillo; coins = [mín, máx]; star = probabilidad de estrella.
//  deliver: item sobre la cabeza → to: 'npc' (otro vecino) o clave de PLACES (o lista, se elige una).
//  find: thing escondido en la calle (brilla y se ve de lejos), se coge y se vuelve con el vecino.
//  collect: n cosas (thing) por: 'street' (en la calle), 'row' (en fila por una calle), 'park' (camino del parque); follow = siguen a Ian; done = emoji al cogerlas.
export const MISSIONS = [
  { id: 'pizza', kind: 'deliver', item: '🍕', to: 'npc', ask: ['🍕', '➡️', '🏠'], coins: [6, 10], star: .2 },
  { id: 'carta', kind: 'deliver', item: '✉️', to: 'npc', ask: ['✉️', '➡️', '🏠'], coins: [5, 9], star: .2 },
  { id: 'regalo', kind: 'deliver', item: '🎁', to: 'npc', ask: ['🎁', '➡️', '🎂'], coins: [8, 12], star: .3 },
  { id: 'medicina', kind: 'deliver', item: '💊', to: ['hospital', 'hospital', 'fire', 'shop'], ask: ['💊', '➡️', '🏥'], coins: [7, 11], star: .25 },
  { id: 'helado', kind: 'deliver', item: '🍦', to: 'park', ask: ['🍦', '➡️', '🌳'], coins: [6, 10], star: .2 },
  { id: 'gatito', kind: 'find', thing: '🐱', ask: ['🐱', '❓'], sound: 'meow', coins: [9, 14], star: .35 },
  { id: 'gatito-tejado', kind: 'find', roof: true, thing: '🐱', ask: ['🐱', '⬆️', '🏠', '🚁'], sound: 'meow', coins: [12, 18], star: 1 },
  { id: 'globo-arbol', kind: 'find', roof: true, high: true, thing: '🎈', ask: ['🎈', '⬆️', '🌳'], sound: 'pop', coins: [10, 16], star: 1 },
  { id: 'pelota', kind: 'find', thing: '⚽', ask: ['⚽', '❓'], coins: [7, 11], star: .25 },
  { id: 'llave', kind: 'find', thing: '🔑', ask: ['🔑', '❓'], coins: [7, 11], star: .25 },
  { id: 'peluche', kind: 'find', thing: '🧸', ask: ['🧸', '❓'], coins: [8, 12], star: .3 },
  { id: 'patitos', kind: 'collect', thing: '🐥', n: 3, by: 'street', follow: true, ask: ['🐥', '❓', '3️⃣'], coins: [10, 15], star: .4 },
  { id: 'flores', kind: 'collect', thing: '🥀', done: '🌸', n: 5, by: 'row', ask: ['🌸', '💧', '5️⃣'], coins: [9, 14], star: .3 },
  { id: 'basura', kind: 'collect', thing: '📄', n: 5, by: 'park', ask: ['📄', '🗑️', '5️⃣'], coins: [8, 13], star: .3 },
];
const CARRY_H = { moto: 2.9, jeep: 3.4, heli: 3.9, boat: 4.3 };
const WANDER = 5, SPEED = 1.7, FAR = 60, TALK = 4, GOT = 2.4, ARRIVE = 3.6, HELLO_GAP = 40;
const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[(Math.random() * a.length) | 0];
export const VOZ = { n0: 'vecino', n1: 'vecina', n2: 'vecino2', n3: 'vecino', n4: 'nina', n5: 'vecino2' };
const NUMS = ['0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
export const numIcon = n => NUMS[n] || String(n);

// La misma misión con el tamaño del nivel lv (0 = la de siempre). Siempre una COPIA: MISSIONS no se toca.
export function missionDef(id, lv = 0) {
  const base = MISSIONS.find(m => m.id === id); if (!base) return null;
  const d = { ...base, lv: Math.max(0, Math.min(4, Math.floor(Number(lv)) || 0)), stops: 1, extra: 0 };
  d.extra = 25 * d.lv; d.coins = base.coins.map(c => Math.round(c * (1 + .5 * d.lv))); if (d.lv >= 2) d.star = 1;
  if (d.kind === 'deliver') d.stops = Math.min(4, 1 + d.lv);
  else if (d.kind === 'collect') d.n = Math.min(d.by === 'park' ? Math.min(11, PARK_PATH.length) : 11, base.n + 2 * d.lv);
  else if (d.lv > 0 && !d.roof && !d.high) { d.kind = 'collect'; d.by = 'street'; d.n = Math.min(5, 1 + d.lv); } // buscar varias
  if (d.kind === 'collect') d.ask = d.ask.some(e => e.includes('\u20e3')) ? d.ask.map(e => (e.includes('\u20e3') ? numIcon(d.n) : e)) : [d.thing, '❓', numIcon(d.n)];
  if (d.stops > 1) d.ask = [...d.ask, '×' + d.stops];
  return d;
}

export function createLife({ scene, world, camera, player, host, save, say, sfx, parts, easy, getRide, firstPerson }) {
  const timers = new Set(), anims = new Set(), nodes = [];
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); };
  const anim = (node, kf, opt) => { const a = node.animate(kf, { fill: 'forwards', ...opt }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; };
  let dead = false, tScale = 1;
  const ev = []; // registro para pruebas
  const log = (...a) => { ev.push(a.join(' ')); if (ev.length > 80) ev.shift(); };

  // ---- guardado: life { coins, stars, done } (save.js lo rellena al migrar) ----
  const num = v => Math.max(0, Math.min(999999, Math.floor(Number(v) || 0)));
  const L = () => { const l = save.get().life || {}; return { coins: num(l.coins), stars: num(l.stars), done: num(l.done) }; };
  const addReward = (c, st) => { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.coins = num(l.coins) + c; l.stars = num(l.stars) + st; l.done = num(l.done) + 1; }); save.saveNow?.(); };

  // ---- dibujos (sprites de emoji) ----
  const texCache = new Map();
  const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
  function emojiTex(e) {
    if (texCache.has(e)) return texCache.get(e);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    c.font = `96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 64, 70);
    const t = new THREE.CanvasTexture(cv); texCache.set(e, t); return t;
  }
  const sprites = new Set();
  function sprite(tex, scale, { depthTest = true } = {}) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthTest, depthWrite: false });
    const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); s.renderOrder = depthTest ? 4 : 6; s.frustumCulled = false; s.visible = false; scene.add(s); sprites.add(s); return s;
  }
  const dropSprite = s => { scene.remove(s); s.material.dispose(); sprites.delete(s); };

  // ---- balizas: anillo + columna de luz + emoji ----
  const ringG = new THREE.RingGeometry(1.6, 2.5, 40); ringG.rotateX(-Math.PI / 2);
  const colG = new THREE.CylinderGeometry(.8, .8, 40, 16, 1, true); colG.translate(0, 20, 0);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: .9, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const colM = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: .3, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const beacons = [];
  function beacon() {
    const g = new THREE.Group(), ring = new THREE.Mesh(ringG, ringM), col = new THREE.Mesh(colG, colM);
    ring.frustumCulled = col.frustumCulled = false; ring.renderOrder = 3; col.renderOrder = 3; g.add(ring, col); g.visible = false; scene.add(g);
    const b = { g, ring, col, spr: null, tall: true }; beacons.push(b); return b;
  }
  function freeBeacon() { return beacons.find(b => !b.used) || beacon(); }
  function setBeacon(t, tall) { // le da una baliza al objetivo t (tall: columna alta de luz; si no, una columnita)
    const b = freeBeacon(); b.used = true; b.g.visible = true; t.b = b; b.col.visible = true; b.col.scale.set(tall ? 1 : .6, tall ? 1 : .3, tall ? 1 : .6);
    if (!b.spr) b.spr = sprite(emojiTex(t.icon), 2.6, { depthTest: false });
    b.spr.material.map = emojiTex(t.icon); b.spr.scale.set(t.item ? 2.4 : 2.9, t.item ? 2.4 : 2.9, 1); b.spr.visible = true; return b;
  }
  function freeTarget(t) { if (!t.b) return; t.b.used = false; t.b.g.visible = false; if (t.b.spr) { t.b.spr.visible = false; } t.b = null; }

  // ---- suelo para pasear ----
  const solid = (x, y, z) => SOLID[world.get(x, y, z)] === 1;
  function ground(x, z, fromY) {
    const ix = Math.floor(x), iz = Math.floor(z);
    if (!world.loaded(ix, iz)) return -1;
    for (let y = Math.floor(fromY + .01) + 1; y >= Math.floor(fromY + .01) - 2; y--) if (solid(ix, y - 1, iz) && !solid(ix, y, iz) && !solid(ix, y + 1, iz) && world.get(ix, y - 1, iz) !== B.WATER) return y;
    return -1;
  }
  function lineClear(n, tx, tz) {
    const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz), c = Math.ceil(d / .4); let y = n.y;
    for (let i = 1; i <= c; i++) { const g = ground(n.x + dx * i / c, n.z + dz * i / c, y); if (g < 0) return false; y = g; }
    return true;
  }
  function step(n, dx, dz, dist, speed, dt) {
    const k = Math.min(dist, speed * dt), ux = dx / dist, uz = dz / dist;
    for (const [mx, mz] of [[ux, uz], [ux, 0], [0, uz]]) {
      if (!mx && !mz) continue;
      const nx = n.x + mx * k, nz = n.z + mz * k, g = ground(nx, nz, n.y), g2 = ground(nx + mx * .35, nz + mz * .35, n.y);
      if (g >= 0 && g2 >= 0 && Math.abs(g2 - g) <= 1) { n.x = nx; n.z = nz; n.y += (g - n.y) * Math.min(1, dt * 12); n.mx = mx; n.mz = mz; n.speed = k / dt; n.yaw = Math.atan2(-mx, -mz); return true; }
    }
    return false;
  }

  // ---- vecinos ----
  const neighbors = NEIGHBORS.map((d, i) => {
    const av = createAvatar(d.look); av.root.visible = false; scene.add(av.root);
    return { i, id: d.id, face: d.face, av, x: d.home[0] + .5, y: GY1, z: d.home[1] + .5, hx: d.home[0] + .5, hz: d.home[1] + .5, yaw: Math.PI * (i % 2 ? .6 : -.6), mode: 'idle', t: rnd(.5, 3), tx: 0, tz: 0, stuck: 0, waveT: 0, hop: 0, active: false, near: false, helloAt: -1e9, speed: 0, mx: 0, mz: 0, talkT: 0,
      s: { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, face: 0, wave: false } };
  });
  const nd = n => Math.hypot(n.x - player.x, n.z - player.z);

  const v3 = new THREE.Vector3();
  const anchorOf = n => () => { v3.set(n.x, n.y + 2.4, n.z).project(camera); if (v3.z > 1) return null; const r = host.getBoundingClientRect(); return { x: r.left + (v3.x * .5 + .5) * r.width, y: r.top + (1 - (v3.y * .5 + .5)) * r.height }; };
  const talk = (n, text, icons, duration = 3800, key) => say(text, { icons, anchor: anchorOf(n), key: 'life', duration, line: [VOZ[n.id] || 'vecino', key || 'hola'] });
  const wave = (n, s = 2.2) => { n.waveT = s; n.talkT = Math.max(n.talkT, s + .6); };

  function pickWalk(n) {
    const far = Math.hypot(n.x - n.hx, n.z - n.hz) > WANDER + 2;
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * 6.283, d = far ? 0 : rnd(2, WANDER), x = n.hx + Math.cos(a) * d, z = n.hz + Math.sin(a) * d;
      if (lineClear(n, x, z)) { n.tx = x; n.tz = z; n.mode = 'walk'; n.stuck = 0; return; }
    }
    n.mode = 'idle'; n.t = rnd(1, 3);
  }
  function updNeighbor(n, dt) {
    const dx = player.x - n.x, dz = player.z - n.z, dp = Math.hypot(dx, dz), s = n.s;
    n.speed = 0; n.mx = n.mz = 0;
    if (n.waveT > 0) n.waveT -= dt; if (n.talkT > 0) n.talkT -= dt;
    const gy = ground(n.x, n.z, n.y);
    if (n.talkT > 0) { if (dp < 14) n.yaw = Math.atan2(-dx, -dz); if (gy >= 0) n.y += (gy - n.y) * Math.min(1, dt * 10); }
    else if (n.mode === 'walk') {
      const ex = n.tx - n.x, ez = n.tz - n.z, ed = Math.hypot(ex, ez);
      if (ed < .25) { n.mode = 'idle'; n.t = rnd(1.5, 5); if (Math.random() < .3) wave(n, 1.4); }
      else if (step(n, ex, ez, ed, SPEED, dt)) n.stuck = 0; else { n.stuck += dt; if (n.stuck > 1.2) { n.stuck = 0; pickWalk(n); } }
    } else { if (gy >= 0) n.y += (gy - n.y) * Math.min(1, dt * 10); if ((n.t -= dt) <= 0) pickWalk(n); }
    if (n.hop > 0) n.hop = Math.max(0, n.hop - dt);
    s.x = n.x; s.y = n.y + (n.hop > 0 ? Math.abs(Math.sin(n.hop * 6)) * .6 : 0); s.z = n.z; s.speed = n.speed; s.mx = n.mx; s.mz = n.mz; s.groundY = n.y; s.face = n.yaw; s.wave = n.waveT > 0 || n.hop > 0; s.onGround = !(n.hop > 0); s.camYaw = n.yaw;
    n.av.update(dt, s);
  }

  // ---- calles: puntos al azar para esconder cosas ----
  const streetPt = () => { const i = irnd(0, 4), t = rnd(14, 186); return Math.random() < .5 ? [4 + 48 * i + rnd(-2, 2), t] : [t, 4 + 48 * i + rnd(-2, 2)]; };
  const farFrom = (x, z, a, b) => Math.hypot(x - a, z - b);
  // busca un árbol de verdad (hojas sobre un tronco) a 20-70 bloques de Ian; devuelve { x, z, y } con y = justo encima de las hojas
  function treeTop(max = 70) {
    const tmp = new Uint8Array(CH), c0x = Math.floor(player.x / CS), c0z = Math.floor(player.z / CS), cs = [];
    const R = Math.ceil(max / CS) + 1; for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) cs.push([c0x + dx, c0z + dz]);
    cs.sort(() => Math.random() - .5);
    for (const [cx, cz] of cs) {
      const cand = [];
      for (let i = 0; i < 256; i++) {
        const x = cx * CS + (i & 15), z = cz * CS + (i >> 4), d = Math.hypot(x + .5 - player.x, z + .5 - player.z);
        if (d < 20 || d > max || (x > PLOT.x0 - 2 && x < PLOT.x1 + 3 && z > PLOT.z0 - 2 && z < PLOT.z1 + 3)) continue;
        cand.push(i);
      }
      if (!cand.length) continue;
      const loaded = world.loaded(cx * CS, cz * CS); if (!loaded) world.gen.fill(tmp, cx, cz);
      const at = (i, y) => loaded ? world.get(cx * CS + (i & 15), y, cz * CS + (i >> 4)) : tmp[i | (y << 8)];
      const found = [];
      for (const i of cand) {
        let top = -1, log = false;
        for (let y = H - 1; y >= 20; y--) { const id = at(i, y); if (id === B.LEAVES && top < 0) top = y; else if (id === B.LOG) log = true; else if (top >= 0 && !log && (id === B.GRASS || id === B.DIRT)) break; }
        if (top >= 24 && log && at(i, top + 1) === B.AIR && at(i, top + 2) === B.AIR) found.push({ x: cx * CS + (i & 15), z: cz * CS + (i >> 4), y: top + 1 });
      }
      if (found.length) return pick(found);
    }
    return null;
  }
  function spotNear(min, max, avoid = []) { // punto de calle a min..max de Ian, lejos de los demás
    for (let k = 0; k < 60; k++) { const p = streetPt(), d = farFrom(p[0], p[1], player.x, player.z); if (d >= min && d <= max && avoid.every(q => farFrom(p[0], p[1], q.x, q.z) > 12) && !(p[0] > PLOT.x0 - 2 && p[0] < PLOT.x1 + 3 && p[1] > PLOT.z0 - 2 && p[1] < PLOT.z1 + 3)) return p; }
    return streetPt();
  }

  // ---- misión en marcha (la pide el plan) ----
  let M = null;

  // Entregas seguidas: primero las paradas de sitio (PLACES), las demás a vecinos distintos (nunca quien la pide).
  function makeStops(def, nb) {
    const out = [], used = new Set([nb]);
    if (def.to !== 'npc') { const to = Array.isArray(def.to) ? pick(def.to) : def.to; out.push({ place: to }); }
    while (out.length < def.stops) {
      const want = 40 + def.extra, c = neighbors.filter(o => !used.has(o)).sort((a, b) => Math.abs(nd(a) - want) - Math.abs(nd(b) - want));
      if (!c.length) break;
      const r = pick(c.slice(0, def.stops > 1 ? 2 : 3)); used.add(r); out.push({ ref: r });
    }
    return out;
  }
  const stopTarget = st => (st.ref ? { x: st.ref.x, z: st.ref.z, icon: '🏠', ref: st.ref } : { x: PLACES[st.place].x, z: PLACES[st.place].z, icon: PLACES[st.place].icon, place: st.place });
  const stopIcon = st => (st.ref ? st.ref.face : PLACES[st.place].icon);

  function makeTargets(def, nb) {
    if (def.kind === 'deliver') { const stops = makeStops(def, nb); return { stops, targets: [stopTarget(stops[0])] }; }
    if (def.high) { const t = treeTop(70 + def.extra); if (t) return { targets: [{ x: t.x + .5, z: t.z + .5, y: t.y, icon: def.thing, item: true, high: true }] }; }
    if (def.roof) { const h = pick(['shop', 'fire', 'gas']); const H = HELIPADS[h]; return { targets: [{ x: H.x + .5, z: H.z + .5, y: H.y + 1, icon: def.thing, item: true }] }; }
    if (def.kind === 'find') { const p = spotNear(30, 75 + def.extra, [nb]); return { targets: [{ x: p[0], z: p[1], icon: def.thing, item: true }] }; }
    const T = [];
    if (def.by === 'park') { const l = PARK_PATH.slice().sort(() => Math.random() - .5).slice(0, def.n); for (const p of l) T.push({ x: p[0], z: p[1], icon: def.thing, item: true }); }
    else if (def.by === 'row') {
      const p = spotNear(25, 70 + def.extra, [nb]), alongX = Math.abs(p[1] - Math.round((p[1] - 4) / 48) * 48 - 4) < 6, half = (def.n - 1) / 2 * 3.4, k0 = alongX ? 0 : 1;
      p[k0] = Math.max(14 + half, Math.min(186 - half, p[k0])); // la fila entera cabe en la calle
      for (let k = 0; k < def.n; k++) { const o = (k - (def.n - 1) / 2) * 3.4, side = k % 2 ? 1.8 : -1.8; T.push({ x: p[0] + (alongX ? o : side), z: p[1] + (alongX ? side : o), icon: def.thing, item: true }); }
    } else { const used = []; for (let k = 0; k < def.n; k++) { const p = spotNear(22, 70 + def.extra, [nb, ...used]); used.push({ x: p[0], z: p[1] }); T.push({ x: p[0], z: p[1], icon: def.thing, item: true }); } }
    return { targets: T };
  }

  // Empieza ya la misión id: la pide el vecino nbIndex, con el nivel lv. false si ya hay una o no existe.
  function start(id, nbIndex = 0, lv = 0) {
    const def = missionDef(id, lv), n = neighbors[((nbIndex | 0) % neighbors.length + neighbors.length) % neighbors.length];
    if (M || !def || dead) return false;
    // 1.º ir a ver al vecino que espera ('meet'); allí lo cuenta y empieza de verdad ('go')
    M = { def, nb: n, phase: 'meet', targets: [{ x: n.x, z: n.z, icon: n.face, ref: n }], stops: null, stop: 0, carry: null, got: 0, t: 0, ducks: 0, meowT: 0 };
    setBeacon(M.targets[0], true);
    wave(n, 1.6); sfx('ok');
    paintHud(); log('accept', def.id, n.id);
    return true;
  }
  function meet() { // ya está con el vecino: cuenta qué pasa (bocadillo y voz) y salen las metas
    const { def, nb } = M, mk = makeTargets(def, nb);
    for (const t of M.targets) freeTarget(t);
    Object.assign(M, { phase: 'go', targets: mk.targets, stops: mk.stops || null, carry: def.kind === 'deliver' ? def.item : null, t: 0 });
    for (const t of M.targets) setBeacon(t, def.kind !== 'collect' || def.by === 'park');
    wave(nb, 2.6); sfx('ok'); carry.setIcon(M.carry); paintHud(); log('meet', def.id, nb.id);
    talk(nb, '', def.ask, 5000, hasLine(VOZ[nb.id], def.id) ? def.id : 'hola');
  }
  function clearMission() {
    if (!M) return; for (const t of M.targets) freeTarget(t); M = null; carry.setIcon(null); duckSet(0); arrow.hide(); paintHud();
  }
  function abandon() {
    if (!M) return; const id = M.def.id; log('abandon', id); clearMission(); sfx('tap'); api.onQuit?.(id);
  }
  function finish() {
    const { def, nb } = M, who = (M.stops && M.stops[M.stop].ref) || nb;
    const c = irnd(def.coins[0], def.coins[1]), star = Math.random() < (def.star || .2) ? 1 : 0;
    log('complete', def.id, c, star);
    clearMission(); addReward(c, star);
    who.hop = 2.2; wave(who, 3); nb.hop = Math.max(nb.hop, 1.6);
    sfx('fanfare'); sfx('coin'); confetti(c, star);
    talk(who, '¡Gracias!', ['🎉', '🪙'], 3200, 'gracias');
    for (const [dx, dz, col] of [[0, 0, 0xffe066], [1, 0, 0xff8fa3], [-1, 0, 0x6ad1ff], [0, 1, 0x8be05a]]) parts.burst(Math.floor(who.x + dx), GY1 + 1, Math.floor(who.z + dz), col);
    bump(); api.onDone?.(def.id);
  }
  function deliver() { // llega a una parada: si quedan más, a por la siguiente; si no, terminada
    const st = M.stops[M.stop];
    if (M.stop >= M.stops.length - 1) return finish();
    if (st.ref) { st.ref.hop = 1.8; wave(st.ref, 2.5); }
    sfx('ok'); sfx('coin'); parts.burst(Math.floor(M.targets[0].x), GY1 + 1, Math.floor(M.targets[0].z), 0xffe066);
    for (const t of M.targets) freeTarget(t); M.stop++; M.targets = [stopTarget(M.stops[M.stop])]; setBeacon(M.targets[0], true); paintHud(); log('stop', M.def.id, M.stop);
  }

  // ---- progreso de la misión ----
  const duckSprites = [], duckPos = [];
  function duckSet(n) {
    while (duckSprites.length > n) dropSprite(duckSprites.pop());
    while (duckSprites.length < n) { const s = sprite(emojiTex('🐥'), 1.3); s.visible = true; duckSprites.push(s); const k = duckSprites.length; duckPos[k - 1] = { x: player.x + k, z: player.z + k }; }
  }
  function updMission(dt) {
    if (!M) return;
    M.t += dt;
    const def = M.def;
    const near = (t, r) => Math.hypot(t.x - player.x, t.z - player.z) < r && Math.abs(player.y - (t.y ?? GY1)) < 14 && (!t.high || player.y >= t.y - 2.5);
    for (const t of M.targets) if (t.ref) { t.x = t.ref.x; t.z = t.ref.z; }
    if (M.phase === 'meet') { M.nb.talkT = Math.max(M.nb.talkT, .5); /* espera quieto */ if (near(M.targets[0], ARRIVE + .4)) meet(); return; }
    if (def.kind === 'deliver') { if (near(M.targets[0], ARRIVE + .4)) deliver(); return; }
    if (M.phase === 'back') { const t = M.targets[0]; if (near(t, ARRIVE)) finish(); return; }
    if (def.kind === 'find') {
      const t = M.targets[0];
      M.meowT -= dt; if (def.sound && M.meowT <= 0 && Math.hypot(t.x - player.x, t.z - player.z) < 45) { M.meowT = 3.2; sfx(def.sound); }
      if (near(t, GOT + .4)) { freeTarget(t); M.carry = def.thing; carry.setIcon(M.carry); sfx('star'); toBack(); }
      return;
    }
    // collect
    if (def.sound) { M.meowT -= dt; if (M.meowT <= 0 && M.targets.some(t => !t.got && Math.hypot(t.x - player.x, t.z - player.z) < 45)) { M.meowT = 3.2; sfx(def.sound); } }
    for (const t of M.targets) if (!t.got && near(t, GOT)) {
      t.got = true; M.got++; sfx(def.follow ? 'pop' : 'star');
      if (def.done) { t.icon = def.done; t.b.spr.material.map = emojiTex(def.done); t.b.col.visible = false; t.b.spr.scale.set(2.4, 2.4, 1); parts.burst(Math.floor(t.x), GY1, Math.floor(t.z), 0x6ad1ff); }
      else freeTarget(t);
      if (def.follow) { M.ducks++; duckSet(M.ducks); }
      paintHud();
    }
    if (M.got >= M.targets.length && M.phase === 'go') { for (const t of M.targets) freeTarget(t); M.carry = def.follow ? null : def.done || def.thing; if (!def.follow) carry.setIcon(M.carry); toBack(); }
  }
  function toBack() { M.phase = 'back'; for (const t of M.targets) freeTarget(t); const nb = M.nb; M.targets = [{ x: nb.x, z: nb.z, icon: nb.face, ref: nb }]; setBeacon(M.targets[0], true); sfx('ok'); paintHud(); log('back', M.def.id); }

  // ---- objeto sobre la cabeza (y patitos que siguen) ----
  const carry = (() => {
    let spr = null, icon = null;
    return {
      setIcon(e) { if (e === icon) return; icon = e; if (spr) { dropSprite(spr); spr = null; } if (e) spr = sprite(emojiTex(e), 1.1, { depthTest: false }); },
      update(time) { if (!spr) return; spr.visible = !(firstPerson?.() && !getRide?.()); spr.position.set(player.x, player.y + (CARRY_H[getRide?.()] || 2.5) + Math.sin(time * 4) * .12, player.z); },
      dispose() { if (spr) dropSprite(spr); },
    };
  })();
  function updDucks(dt, time) {
    let lx = player.x, lz = player.z;
    for (let k = 0; k < duckSprites.length; k++) {
      const p = duckPos[k], dx = lx - p.x, dz = lz - p.z, d = Math.hypot(dx, dz), want = 1.7;
      if (d > 22) { p.x = player.x - 2; p.z = player.z - 2; } else if (d > want) { const m = Math.min(d - want, (4 + d * 2.2) * dt); p.x += dx / d * m; p.z += dz / d * m; }
      duckSprites[k].position.set(p.x, (riding() ? player.y : GY1) + .75 + Math.abs(Math.sin(time * 7 + k * 2)) * .3, p.z); lx = p.x; lz = p.z;
    }
  }
  const riding = () => !!getRide?.();

  // ---- pantalla: monedas, misión actual con ❌, ✅ para aceptar ----
  const css = (n, c) => { n.style.cssText = c; return n; };
  const mk = (tag, c, html = '') => { const n = document.createElement(tag); n.style.cssText = c; if (html) n.innerHTML = html; return n; };
  const isolate = n => { for (const e of ['touchstart', 'mousedown']) n.addEventListener(e, ev2 => ev2.stopPropagation(), { passive: true }); };
  const press = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = (b.dataset.t || '') + ' translateY(5px)'; fn(); }); const up = () => { b.style.transform = b.dataset.t || ''; }; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, up); };
  const hud = mk('div', 'position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:7;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;width:max-content');
  const coinBox = mk('div', 'display:flex;gap:14px;align-items:center;padding:3px 20px 3px 10px;border-radius:30px;background:linear-gradient(#1b1e48,#0b0d26);border:3px solid #e0a41a;box-shadow:0 0 12px rgba(255,200,60,.4),0 6px 12px rgba(0,0,0,.35);font:800 30px/1.2 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 8px rgba(255,200,60,.5)');
  const coinTxt = mk('span', ''), starTxt = mk('span', 'display:none');
  coinBox.append(coinTxt, starTxt); coinBox.setAttribute('aria-hidden', 'true');
  const missBox = mk('div', 'display:none;align-items:center;gap:10px;padding:6px 8px 6px 22px;border-radius:60px;background:#fffdf6;border:5px solid #fff;box-shadow:0 0 0 3px #e3c996,0 10px 20px rgba(0,0,0,.3);pointer-events:auto');
  const missIcons = mk('div', 'display:flex;gap:6px;align-items:center;font-size:52px;line-height:1');
  const quit = mk('button', 'width:84px;height:84px;border-radius:50%;border:5px solid #fff;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 6px 0 #c9453a,0 10px 16px rgba(0,0,0,.3);font-size:44px;line-height:1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:none', '❌');
  quit.setAttribute('aria-label', 'Dejar la misión'); isolate(quit); isolate(missBox); press(quit, abandon);
  missBox.append(missIcons, quit); hud.append(coinBox, missBox); host.append(hud); nodes.push(hud);
  // En vertical, la tarjeta de la misión (y la de la obra) va por debajo de los botones de arriba a la izquierda, para no taparlos.
  missBox.className = 'wv-miss'; const st = document.createElement('style'); st.textContent = '@media (orientation:portrait){.wv-miss{margin-top:150px}}'; document.head.append(st); nodes.push(st);
  let shownCoins = L().coins, shownStars = L().stars;
  function paintCoins() { coinTxt.textContent = '🪙 ' + shownCoins; starTxt.style.display = shownStars > 0 ? '' : 'none'; starTxt.textContent = '⭐ ' + shownStars; }
  function refresh() { const l = L(); shownCoins = l.coins; shownStars = l.stars; paintCoins(); }
  function bump() { const l = L(); anim(coinBox, [{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], { duration: 500, delay: 700 }); later(() => { shownCoins = l.coins; shownStars = l.stars; paintCoins(); }, 900); }
  function paintHud() {
    if (!M) { missBox.style.display = 'none'; return; }
    missBox.style.display = 'flex'; missIcons.textContent = '';
    const d = M.def;
    if (d.kind === 'collect' && M.phase === 'go') { const sz = d.n > 7 ? Math.floor(320 / d.n) + 4 : 46; missIcons.style.gap = d.n > 7 ? '2px' : '6px'; for (let k = 0; k < d.n; k++) { const s = mk('span', `font-size:${sz}px;opacity:${k < M.got ? 1 : .35}`); s.textContent = k < M.got ? (d.done || d.thing) : d.thing; missIcons.append(s); } return; }
    missIcons.style.gap = '6px';
    if (M.phase === 'meet') { for (const e of ['➡️', M.nb.face]) missIcons.append(mk('span', '', e)); return; }
    if (M.phase === 'back') { for (const e of [d.thing || d.item, '➡️', M.nb.face]) missIcons.append(mk('span', '', e)); }
    else if (M.stops && M.stops.length > 1) { // entregas seguidas: cuántas van (encendidas las hechas) y adónde toca ahora
      for (let k = 0; k < M.stops.length; k++) missIcons.append(mk('span', `font-size:36px;opacity:${k < M.stop ? 1 : .35}`, d.item));
      for (const e of ['➡️', stopIcon(M.stops[M.stop])]) missIcons.append(mk('span', '', e));
    } else for (const e of d.ask) missIcons.append(mk('span', '', e));
  }
  paintCoins(); paintHud();

  function confetti(coins, star) {
    const w = host.clientWidth, h = host.clientHeight, cols = ['#ff5a5a', '#ffd23f', '#4cc65a', '#3d8bff', '#ff7fb5', '#9a5cf0'];
    for (let i = 0; i < 46; i++) {
      const s = mk('div', `position:absolute;left:${w / 2 + rnd(-60, 60)}px;top:${h * .34}px;width:${irnd(12, 22)}px;height:${irnd(18, 30)}px;background:${pick(cols)};border-radius:3px;pointer-events:none;z-index:9`);
      host.append(s); const dx = rnd(-w * .42, w * .42), dy = rnd(h * .15, h * .62), rot = rnd(-900, 900);
      anim(s, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${dx * .6}px,${-dy * .5}px) rotate(${rot * .5}deg)`, opacity: 1, offset: .35 }, { transform: `translate(${dx}px,${dy}px) rotate(${rot}deg)`, opacity: 0 }], { duration: rnd(1300, 2100), easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
    const cr = hud.getBoundingClientRect();
    for (let i = 0; i < Math.min(8, 3 + Math.round(coins / 2)); i++) {
      const s = mk('div', `position:absolute;left:${w / 2}px;top:${h * .45}px;font-size:60px;line-height:1;pointer-events:none;z-index:9`, '🪙'); host.append(s);
      anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${rnd(-120, 120)}px),calc(-50% - ${rnd(40, 120)}px)) scale(1.3)`, opacity: 1, offset: .35 }, { transform: `translate(calc(-50% + ${cr.left + cr.width / 2 - w / 2 - 30}px),calc(-50% - ${h * .45 - 40}px)) scale(.5)`, opacity: .9 }], { duration: 1100, delay: i * 90, easing: 'ease-in-out' }).finished.then(() => s.remove(), () => s.remove());
    }
    const big = mk('div', `position:absolute;left:50%;top:${h * .4}px;font-size:130px;line-height:1;pointer-events:none;z-index:9;filter:drop-shadow(0 8px 14px rgba(0,0,0,.3))`, star ? '⭐' : '🎉'); host.append(big);
    anim(big, [{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-70%) scale(1)', opacity: 0 }], { duration: 1800, easing: 'ease-out' }).finished.then(() => big.remove(), () => big.remove());
  }

  // ---- flecha guía (solo hacia las metas de la misión) ----
  const arrow = edgeArrow(host, { icon: '📍' }); nodes.push(arrow.el);
  const arrowIcon = arrow.el.querySelector('.wv-edge-i'); let arrowE = '📍';
  const aim = (x, y, z, e) => { if (e !== arrowE) { arrowE = e; if (arrowIcon) arrowIcon.textContent = e; } v3.set(x, y, z).project(camera); arrow.update(v3.x, v3.y, v3.z > 1); };

  // ---- bucle ----
  let time0 = 0;
  // Al pasar al lado, un vecino solo saluda con la mano (y como mucho la voz 'saludo' cada 40 s por vecino; sin bocadillo).
  function hello(n, time) {
    const d = nd(n);
    if (d > 9) n.near = false;
    else if (!n.near && d < TALK && n.active && Math.abs(player.y - n.y) < 8) {
      n.near = true; wave(n, 1.8);
      if (time - n.helloAt >= HELLO_GAP) { n.helloAt = time; playLine(VOZ[n.id], 'saludo'); log('hello', n.id); }
    }
  }
  function update(dt, time, busy) {
    time0 = time;
    if (busy) { arrow.hide(); return; } // oficio o feria en marcha: que no quede quieta la flecha de la misión
    // vecinos
    for (const n of neighbors) {
      const on = nd(n) < FAR && world.loaded(Math.floor(n.x), Math.floor(n.z));
      if (on !== n.active) { n.active = on; n.av.root.visible = on; }
      if (on) { updNeighbor(n, dt); if (!M) hello(n, time); }
    }
    updMission(dt);
    carry.update(time); updDucks(dt, time);
    // balizas
    for (const b of beacons) if (b.used) {
      const t = M?.targets.find(q => q.b === b); if (!t) continue;
      b.g.position.set(t.x, (t.y ?? GY1) + .06, t.z); const pul = 1 + Math.sin(time * 4 + (t.x | 0)) * .08; b.ring.scale.set(pul, 1, pul);
      b.col.rotation.y = time * .8;
      if (b.spr) b.spr.position.set(t.x, (t.y ?? GY1) + (t.item ? 1.5 + Math.abs(Math.sin(time * 3)) * .5 : 5.2), t.z);
    }
    // flecha
    let ae = null;
    if (M) {
      const tg = M.targets.filter(t => !t.got), me = M.def.kind === 'find' && !M.def.roof && M.phase === 'go';
      if (tg.length && (!me || easy || M.t > 25)) { let b = tg[0], bd = 1e9; for (const t of tg) { const d = Math.hypot(t.x - player.x, t.z - player.z); if (d < bd) { bd = d; b = t; } } if (bd > (easy ? 6 : 10)) ae = [b.x, (b.y ?? GY1) + 3, b.z, b.icon === '🏠' || b.ref ? (b.ref?.face || '🏠') : b.icon]; }
    }
    if (ae) aim(ae[0], ae[1], ae[2], ae[3]); else arrow.hide();
  }

  function marks() { // para el mapa: solo las metas de la misión
    return M ? M.targets.filter(t => !t.got).map(t => ({ x: t.x, z: t.z, icon: t.ref?.face || t.icon, badge: '📍' })) : [];
  }

  const api = {
    neighbors, marks, update, start, abandon, ev, MISSIONS, onDone: null, onQuit: null,
    get mission() { return M ? { id: M.def.id, kind: M.def.kind, phase: M.phase, lv: M.def.lv, n: M.def.n ?? null, stops: M.stops?.length ?? 0, stop: M.stop, coins: M.def.coins, nb: M.nb.id, targets: M.targets.map(t => ({ x: t.x, y: t.y, z: t.z, icon: t.icon, got: !!t.got })), carry: M.carry, got: M.got, ducks: M.ducks, t: M.t } : null; },
    get coins() { return L().coins; }, get stars() { return L().stars; }, get done() { return L().done; },
    get busy() { return !!M; },
    give(c, st = 0) { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.coins = num(l.coins) + c; l.stars = num(l.stars) + st; }); save.saveNow?.(); bump(); }, // monedas/estrellas sin contar misión (eventos)
    // Gastar monedas (tienda): false si no alcanzan (no pasa nada). Es lo único que las baja.
    spend(c) { if (!(c > 0) || L().coins < c) return false; save.update(s => { s.life.coins = num(s.life.coins) - c; }); save.saveNow?.(); refresh(); return true; },
    tally(key, n = 1) { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l[key] = num(l[key]) + n; }); save.saveNow?.(); return num(save.get().life[key]); }, // contadores sueltos (p. ej. virusWins)
    get coinBox() { return coinBox; }, refresh,
    celebrate(c, star) { confetti(c, star); sfx('fanfare'); sfx('coin'); bump(); },
    get timeScale() { return tScale; }, set timeScale(v) { tScale = Math.max(0, +v || 1); },
    get quitBtn() { return quit; }, get hud() { return hud; },
    force(id, i = 0, lv = 0) { return start(id, i, lv); }, // para pruebas
    setPos(i, x, z) { const n = neighbors[i]; n.x = x; n.z = z; n.y = GY1; n.hx = x; n.hz = z; },
    dispose() {
      dead = true; timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); nodes.forEach(x => x.remove());
      for (const n of neighbors) { scene.remove(n.av.root); n.av.dispose(); }
      for (const s of [...sprites]) dropSprite(s);
      for (const b of beacons) scene.remove(b.g);
      ringG.dispose(); colG.dispose(); ringM.dispose(); colM.dispose(); for (const t of texCache.values()) t.dispose(); arrow.remove();
    },
  };
  return api;
}
