// V-11 Oficios (parte 2): 🚌 autobús con pasajeros, 🚂 tren turístico y 🎣 pescador. Los crea oficios.js con el mismo contexto `c` y contrato que oficiosgames.js:
// cada juego es UNA RONDA con nivel c.level (1..12); al terminar llama a c.roundWon(). Sin texto ni cronómetro; fallar nunca quita nada (el pez se escapa y se vuelve a lanzar,
// el tren da otra vuelta, el autobús espera). c.help (tras 3 turnos abandonados) = más margen y guía. Devuelve { prog() -> {n,total,left,leftIcon}, update(dt,time), cleanup(), press(), debug }.
// Vehículos: c.veh.bus / c.veh.tren = { v, show(x,y,z,yaw), hide(), mount(), riding } que da build.js (se crean escondidos, como la excavadora).
import * as THREE from '../vendor/three/three.module.js';
import { B } from './world.js';
import { part, merge, BOX, SPH, CYL, CONE, HALF } from './vox.js';
import { BUS } from './bus.js';
import { LOOP } from './train.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pickOf = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const GOLD = 0xe0a41a, GOLD2 = 0xffd23f, CHAR = 0x262a36, DARK = 0x14151c, CYAN = 0x38e8ff;

// Marcas de inicio (x, z de la marca; y = suelo donde se pisa). bus: acera junto a la calle z 96..104 (el autobús espera en la calzada, depot). tren: andén del parque (estación 0).
// pesca: punta del muelle del lago (agua al norte) y punta del muelle del puerto (agua al sur); cast = dónde cae el flotador.
export const SITES2 = {
  bus: { x: 88.5, z: 104.5, y: 25, w: { cx: 100, cz: 100, r: 230 }, depot: { x: 88.5, z: 101.5, yaw: -Math.PI / 2 } },
  tren: { x: 70.5, z: 56.5, y: 25, w: { cx: 100, cz: 76, r: 150 } },
  pesca: { job: 'pesca', x: 196.5, z: -52.5, y: 25, aim: [0, -1], yaw: 0, cast: [196.5, -61.5], w: { cx: 196.5, cz: -52, r: 50 } },
  pesca2: { job: 'pesca', x: 100.5, z: 195.5, y: 25, aim: [0, 1], yaw: Math.PI, cast: [100.5, 206.5], w: { cx: 100.5, cz: 195, r: 50 } },
};

// ---------- gente de bloques (como los vecinos: cabeza cuadrada, pelo, camisa y pantalón) ----------
const SKIN = [0xe0b08a, 0x8d5a3b, 0xf2c6a0, 0xd9a273, 0xc68642], SHIRT = [0xe84a3a, 0x2fbf6a, 0x9a4ae0, 0x1fb8d8, 0xffc61a, 0xf4f1ea, 0xff7a1a, 0x2f6fe0], PANTS = [0x2b3a6b, 0x3a3a44, 0x5a4a2e, 0x2f5a4a], HAIR = [0x2b2622, 0x6b3d1f, 0xd9822b, 0xf2d36b, 0xe6e6e6];
function personGeo(k, sit = false, tourist = false) { // de pie (origen en los pies) o sentado (origen en la cadera); mira a -Z
  const sk = SKIN[k % 5], sh = SHIRT[(k * 3 + 1) % 8], pa = PANTS[k % 4], ha = HAIR[(k * 2 + 1) % 5], dy = sit ? -.7 : 0;
  const L = sit ? [part(BOX, -.13, .1, -.28, pa, { sx: .22, sy: .2, sz: .6 }), part(BOX, .13, .1, -.28, pa, { sx: .22, sy: .2, sz: .6 }), part(BOX, -.13, -.2, -.56, pa, { sx: .22, sy: .52, sz: .22 }), part(BOX, .13, -.2, -.56, pa, { sx: .22, sy: .52, sz: .22 })]
    : [part(BOX, -.13, .4, 0, pa, { sx: .22, sy: .8, sz: .26 }), part(BOX, .13, .4, 0, pa, { sx: .22, sy: .8, sz: .26 })];
  L.push(part(BOX, 0, 1.15 + dy, 0, sh, { sx: .58, sy: .7, sz: .32 }), part(BOX, -.38, 1.12 + dy, sit ? -.1 : 0, sh, { sx: .14, sy: .62, sz: .16, rx: sit ? -.5 : 0 }), part(BOX, .38, 1.12 + dy, sit ? -.1 : 0, sh, { sx: .14, sy: .62, sz: .16, rx: sit ? -.5 : 0 }),
    part(BOX, 0, 1.72 + dy, 0, sk, { sx: .4, sy: .4, sz: .4 }), part(BOX, 0, 1.95 + dy, .03, ha, { sx: .44, sy: .14, sz: .44 }), part(BOX, 0, 1.76 + dy, .19, ha, { sx: .44, sy: .34, sz: .08 }),
    part(BOX, -.1, 1.74 + dy, -.205, 0x14121c, { sx: .07, sy: .07, sz: .03 }), part(BOX, .1, 1.74 + dy, -.205, 0x14121c, { sx: .07, sy: .07, sz: .03 }));
  if (tourist) L.push(part(BOX, 0, 2.05 + dy, 0, k & 1 ? 0xf4e3b0 : GOLD, { sx: .74, sy: .05, sz: .74 }), part(BOX, 0, 2.14 + dy, 0, k & 1 ? 0xf4e3b0 : GOLD, { sx: .44, sy: .14, sz: .44 }), part(BOX, .2, 1.3 + dy, -.24, DARK, { sx: .24, sy: .16, sz: .12 }), part(BOX, .2, 1.3 + dy, -.31, 0xcfd6e6, { sx: .09, sy: .09, sz: .03 })); // sombrero y cámara
  return merge(L);
}
// Geometría de un grupo de piezas rotadas alrededor de Y y movidas al mundo.
function placed(list, x, y, z, ang) { const g = merge(list); g.applyMatrix4(new THREE.Matrix4().makeRotationY(ang)); g.translate(x, y, z); return g; }
function shelterParts(len, col) { // marquesina / andén en coordenadas locales: +Z = hacia la calle, X a lo largo de la acera
  const h = len / 2, L = [part(BOX, 0, .07, .1, 0x2d3140, { sx: len, sy: .14, sz: 2.2 }), part(BOX, 0, .12, 1.12, col, { sx: len, sy: .06, sz: .12 }), part(BOX, 0, .12, -.98, col, { sx: len, sy: .06, sz: .12 }),
    part(BOX, 0, 1.2, -.8, 0x1b2d48, { sx: len - .2, sy: 2.0, sz: .08 }), part(BOX, 0, 2.38, .1, CHAR, { sx: len + .3, sy: .12, sz: 1.9 }), part(BOX, 0, 2.46, .1, col, { sx: len + .34, sy: .05, sz: 1.95 }), part(BOX, 0, 2.28, 1.0, CYAN, { sx: len + .2, sy: .04, sz: .05 }),
    part(BOX, 0, .6, -.5, 0x6a4a2a, { sx: Math.min(1.8, len * .5), sy: .1, sz: .38 })];
  for (const x of [-h + .1, h - .1]) L.push(part(BOX, x, 1.25, .95, col, { sx: .1, sy: 2.3, sz: .1 }), part(BOX, x, 1.25, -.85, col, { sx: .1, sy: 2.3, sz: .1 }));
  return L;
}
const toWorld = (s, lx, lz) => { const a = s.ang, c = Math.cos(a), sn = Math.sin(a); return { x: s.x + lx * c + lz * sn, z: s.z - lx * sn + lz * c }; };

// =========================================================== 🚌 Autobús con pasajeros ===========================================================
// Paradas (acera junto a la calle, rd = hacia la calzada). Icono = destino (lo que ve el pasajero sobre la cabeza).
const STOPS = [
  { icon: '🛒', x: 84.5, z: 48.5, rd: [0, 1] }, { icon: '🌳', x: 70.5, z: 96.5, rd: [0, 1] }, { icon: '🏥', x: 48.5, z: 90.5, rd: [1, 0] },
  { icon: '🏖️', x: 110.5, z: 152.5, rd: [0, -1] }, { icon: '🎡', x: 172.5, z: 48.5, rd: [0, 1] }, { icon: '⛽', x: 76.5, z: 144.5, rd: [0, 1] },
];
const PARADA = { icon: '🚏', x: 94.6, z: 121, rd: [1, 0] }; // la parada de la misión V-2 (si Ian la construyó)

export { shelterParts, placed };
export function bus(c) {
  const L = clamp(c.level || 1, 1, 12), h = !!c.help, V = c.veh.bus, v = V.v, D = SITES2.bus.depot, SEATS = 4, TOTAL = [2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8][L - 1];
  const built = (c.save.get().life?.built || []).includes?.('parada'), pool = STOPS.concat(built ? [PARADA] : []), nS = Math.min(pool.length, 3 + (L >= 3) + (L >= 6) + (L >= 9));
  const stops = shuffle(pool).slice(0, nS).map(s => ({ ...s, ang: Math.atan2(s.rd[0], s.rd[1]), n: 0 })), R = h ? 8 : 6.2, VS = h ? 4.5 : 2.6;
  for (const s of stops) { s.road = { x: s.x + s.rd[0] * 2.6, z: s.z + s.rd[1] * 2.6 }; s.bG = c.beacon(0xffd23f, 26); s.bC = c.beacon(0x38e8ff, 26); s.bG.set(s.x, 25, s.z); s.bC.set(s.x, 25, s.z); s.spr = c.sprite(s.icon, 1.3); }
  const decor = new THREE.Mesh(merge(stops.map(s => { const g = placed(shelterParts(3.4, GOLD), s.x, 25, s.z, s.ang); return g; })), c.vmat); decor.frustumCulled = false; c.root.add(decor); c.own(decor.geometry);
  for (const s of stops) { const p = toWorld(s, 1.9, .5); s.spr.position.set(p.x, 27.6, p.z); const pole = placed([part(BOX, 1.9, 1.6, .5, GOLD, { sx: .08, sy: 3.2, sz: .08 }), part(BOX, 1.9, 3.1, .5, DARK, { sx: 1.15, sy: 1.15, sz: .1 }), part(BOX, 1.9, 3.1, .45, GOLD, { sx: 1.25, sy: 1.25, sz: .06 })], s.x, 25, s.z, s.ang); const m = new THREE.Mesh(pole, c.vmat); m.frustumCulled = false; c.root.add(m); c.own(pole); s.spr.position.y = 28.1; }
  // pasajeros: origen y destino distintos; los 2 últimos aparecen más tarde en niveles altos
  const P = [], slotOf = s => stops.indexOf(s); let nid = 0;
  for (let i = 0; i < TOTAL; i++) {
    const from = Math.floor(Math.random() * nS); let to = Math.floor(Math.random() * (nS - 1)); if (to >= from) to++;
    const g = personGeo(nid++ + (Math.random() * 40 | 0)); c.own(g); const m = new THREE.Mesh(g, c.vmat); c.root.add(m); const sp = c.sprite(stops[to].icon, 1.15);
    const slot = stops[from].n++, late = L >= 6 && i >= TOTAL - 2;
    P.push({ i, from, to, st: late ? 'late' : 'wait', m, sp, slot, t: 0, x: 0, z: 0, ph: rnd(0, 6.28) });
    const p = P[i], w = toWorld(stops[from], -1.2 + slot * .8, .55); p.x = p.hx = w.x; p.z = p.hz = w.z; m.position.set(p.x, 25.14, p.z); m.rotation.y = Math.atan2(-stops[from].rd[0], -stops[from].rd[1]); m.visible = sp.visible = p.st === 'wait';
  }
  const door = () => { const s = Math.sin(v.yaw), co = Math.cos(v.yaw); return { x: v.x + BUS.door.x * co + BUS.door.z * s, z: v.z - BUS.door.x * s + BUS.door.z * co }; };
  let done = 0, over = false, cool = 0, target = -1, dpan = null; const arrow = c.arrow('🚏'), riders = () => P.filter(p => p.st === 'ride' || p.st === 'board');
  // panel de asientos: puntos con el icono de destino de cada pasajero
  const panel = c.panel; panel.style.display = 'flex'; const paintPanel = () => {
    const r = riders(), key = r.map(p => stops[p.to].icon).join(); if (key === dpan) return; dpan = key; panel.textContent = ''; panel.append(c.mk('div', 'font-size:34px;line-height:1', '🚌'));
    for (let i = 0; i < SEATS; i++) panel.append(c.mk('div', `width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:30px;line-height:1;${i < r.length ? 'background:radial-gradient(#3a3550,#1b1a2b);border:3px solid #ffd23f;box-shadow:0 0 10px rgba(255,210,63,.7)' : 'background:#1b1a2b;border:3px dashed #4a4568'}`, i < r.length ? stops[r[i].to].icon : ''));
  };
  paintPanel();
  c.own({ dispose() { panel.style.display = 'none'; panel.textContent = ''; } });
  V.show(D.x, 25, D.z, D.yaw); V.mount();
  const nearStop = (s, m = R) => Math.hypot(v.x - s.road.x, v.z - s.road.z) < m && Math.abs(v.speed) < VS;
  function retarget() { // el sitio al que ir ahora (primero lo de los que ya van dentro)
    let b = -1, bd = 1e9; const rs = riders(); const cand = rs.length ? rs.map(p => p.to) : P.filter(p => p.st === 'wait').map(p => p.from);
    for (const k of cand) { const d = Math.hypot(stops[k].x - v.x, stops[k].z - v.z); if (d < bd) { bd = d; b = k; } }
    if (b !== target) { target = b; if (b >= 0 && (h || L <= 2)) c.routeTo(stops[b].road.x, stops[b].road.z, stops[b].icon); else if (b < 0) c.routeClear(); }
  }
  function update(dt, time) {
    const rs = riders(); cool -= dt; const dr = door();
    for (const p of P) {
      const s0 = stops[p.from], s1 = stops[p.to];
      if (p.st === 'wait') {
        p.m.position.y = 25.14 + Math.abs(Math.sin(time * 2.4 + p.ph)) * .06; p.sp.position.set(p.x, 27.7 + .12 * Math.sin(time * 3 + p.ph), p.z);
        if (!over && cool <= 0 && riders().length < SEATS && nearStop(s0)) { p.st = 'board'; p.t = 0; cool = .45; c.sfx('pop'); paintPanel(); }
      } else if (p.st === 'board') {
        p.t += dt; const f = Math.min(1, p.t / .55), e = f * f * (3 - 2 * f); p.m.position.set(p.x + (dr.x - p.x) * e, 25.14 + Math.sin(f * Math.PI) * .7, p.z + (dr.z - p.z) * e); p.sp.position.set(p.m.position.x, 27.4 - f * 1.5, p.m.position.z); p.sp.scale.setScalar(1.15 * (1 - f * .6));
        if (f >= 1) { p.st = 'ride'; p.m.visible = p.sp.visible = false; c.sfx('tap'); paintPanel(); }
      } else if (p.st === 'ride') {
        if (!over && cool <= 0 && nearStop(s1)) { p.st = 'alight'; p.t = 0; cool = .45; p.m.visible = true; p.sp.visible = false; const w = toWorld(s1, -1.2 + (p.i % 4) * .8, .55); p.x = w.x; p.z = w.z; p.ax = dr.x; p.az = dr.z; p.m.scale.setScalar(1); c.sfx('pop'); paintPanel(); }
      } else if (p.st === 'alight') {
        p.t += dt; const f = Math.min(1, p.t / .7), e = f * f * (3 - 2 * f); p.m.position.set(p.ax + (p.x - p.ax) * e, 25.14 + Math.sin(f * Math.PI) * .5, p.az + (p.z - p.az) * e); p.m.rotation.y = Math.atan2(-(p.x - p.ax), -(p.z - p.az));
        if (f >= 1) { p.st = 'gone'; p.t = 0; done++; const pay = 2 + (L >> 1); c.pay(pay, p.x, 27, p.z, '🚌'); c.sfx('pop'); c.burst(p.x, 26.5, p.z, 0xffd23f); c.burst(p.x, 26.5, p.z, 0x38e8ff); c.puff(p.x, 28, p.z, '😊'); if (done >= TOTAL) { over = true; arrow.hide(); c.routeClear(); c.roundWon(); } }
      } else if (p.st === 'gone') { p.t += dt; p.m.scale.setScalar(Math.max(0, 1 - p.t / .8)); if (p.t > .8) { p.m.visible = false; p.st = 'out'; } }
      else if (p.st === 'late' && done >= Math.ceil(TOTAL / 2)) { p.st = 'wait'; p.m.visible = p.sp.visible = true; c.puff(p.x, 27, p.z, '❗'); c.sfx('star'); }
    }
    // balizas: doradas = alguien espera; cian = alguien baja aquí
    const wait = new Set(P.filter(p => p.st === 'wait').map(p => p.from)), drop = new Set(rs.map(p => p.to));
    stops.forEach((s, i) => { s.bG.show(!over && wait.has(i)); s.bC.show(!over && drop.has(i)); if (wait.has(i)) s.bG.tick(time); if (drop.has(i)) s.bC.tick(time + 1); });
    if (!over) { retarget(); if (!V.riding) arrow.setIcon('🚌'), arrow.aim(v.x, v.y + 2, v.z); else if (target >= 0) { arrow.setIcon(stops[target].icon); arrow.aim(stops[target].x, 27, stops[target].z); } }
  }
  return {
    prog: () => ({ n: done, total: TOTAL, left: TOTAL - done, leftIcon: '🚏' }),
    press() {}, update,
    cleanup() { c.routeClear(); V.hide(); },
    debug: {
      get stops() { return stops.map(s => ({ icon: s.icon, x: s.x, z: s.z })); }, get pax() { return P.map(p => ({ from: p.from, to: p.to, st: p.st })); }, get done() { return done; }, get total() { return TOTAL; }, get seats() { return SEATS; }, get riding() { return V.riding; }, vehicle: v,
      autoStep() {
        if (over) return false; const rs = riders(); let k = -1;
        if (rs.length) k = rs[0].to; else { const w = P.find(p => p.st === 'wait'); if (w) k = w.from; }
        if (k < 0) { this.upd?.(.5, performance.now() / 1000); return true; }
        const s = stops[k]; v.place(s.road.x, 25, s.road.z, -Math.PI / 2); v.speed = 0; cool = 0;
        for (let i = 0; i < 14; i++) this.upd?.(.3, performance.now() / 1000); return true;
      },
      upd: null,
      autoComplete() { let n = 0; while (!over && n++ < 60) this.autoStep(); },
    },
  };
}

// =========================================================== 🚂 Tren turístico ===========================================================
// Estaciones en el circuito (calles alrededor del parque y la plaza). El andén queda en la acera de dentro; rd = hacia la vía.
const STATIONS = [
  { icon: '🌳', x: 70.5, z: 56.5, rd: [0, -1] }, { icon: '⛲', x: 136.5, z: 56.5, rd: [0, -1] }, { icon: '🏛️', x: 144.5, z: 80.5, rd: [1, 0] }, { icon: '🌷', x: 76.5, z: 96.5, rd: [0, 1] },
];
const DOCK = 6.7; // la locomotora para 6,7 m por delante del centro del andén (así los dos vagones quedan frente a él)
export const TRACK = { ties: 1.5 };

export function tren(c) {
  const L = clamp(c.level || 1, 1, 12), h = !!c.help, V = c.veh.tren, v = V.v, nSt = L < 5 ? 3 : 4, legs = Math.min(4, 2 + (L >> 2)), G = 1 + (L >> 2), TOTAL = legs * G;
  const st = STATIONS.slice(0, nSt).map(s => { const o = { ...s, ang: Math.atan2(s.rd[0], s.rd[1]) }; o.s = LOOP.project(s.x + s.rd[0] * 4, s.z + s.rd[1] * 4); o.dock = o.s + DOCK; o.b = c.beacon(0xffd23f, 28); o.b.set(s.x, 25, s.z); o.spr = c.sprite(s.icon, 1.5); return o; });
  const zone = h ? 5.5 : L >= 6 ? 2.6 : 3.6, VS = h ? 2.6 : L >= 8 ? .9 : 1.3;
  // decorado: andenes (una malla) + vías (rieles y traviesas)
  const decor = new THREE.Mesh(merge(st.slice(1).map(s => placed(shelterParts(8.4, GOLD), s.x, 25, s.z, s.ang))), c.vmat); // el andén 0 es fijo (oficios.js: deco) decor.frustumCulled = false; c.root.add(decor); c.own(decor.geometry);
  for (const s of st) { const p = toWorld(s, 0, -.1); s.spr.position.set(p.x, 29.2, p.z); const sg = placed([part(BOX, 0, 3.0, -.2, DARK, { sx: 2.2, sy: .9, sz: .1 }), part(BOX, 0, 3.0, -.25, GOLD, { sx: 2.3, sy: 1.0, sz: .06 })], s.x, 25, s.z, s.ang); const m = new THREE.Mesh(sg, c.vmat); m.frustumCulled = false; c.root.add(m); c.own(sg); s.spr.position.y = 28.8; }
  const rg = new THREE.BufferGeometry(), pos = [], idx = [], N = LOOP.P.length, tmp = { x: 0, z: 0, yaw: 0 }; let vi = 0;
  for (let k = 0; k < N; k += 2) { const a = LOOP.P[k], b = LOOP.P[(k + 2) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; for (const o of [-.56, -.44, .44, .56]) pos.push(a[0] + nx * o, 25.06, a[1] + nz * o); if (k) for (const q of [0, 2]) { const p0 = vi - 4 + q, p1 = vi - 4 + q + 1, n0 = vi + q, n1 = vi + q + 1; idx.push(p0, p1, n1, p0, n1, n0); } vi += 4; }
  for (const q of [0, 2]) { const p0 = vi - 4 + q, p1 = vi - 4 + q + 1, n0 = q, n1 = q + 1; idx.push(p0, p1, n1, p0, n1, n0); }
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); const rm = new THREE.MeshBasicMaterial({ color: GOLD2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const rails = new THREE.Mesh(rg, rm), nT = Math.floor(LOOP.len / TRACK.ties), tg = new THREE.BoxGeometry(1.7, .06, .26), tm = new THREE.MeshBasicMaterial({ color: 0x2a2630 }), ties = new THREE.InstancedMesh(tg, tm, nT), D = new THREE.Object3D();
  for (let i = 0; i < nT; i++) { LOOP.at(i * TRACK.ties, tmp); D.position.set(tmp.x, 25.03, tmp.z); D.rotation.y = tmp.yaw; D.updateMatrix(); ties.setMatrixAt(i, D.matrix); }
  rails.frustumCulled = ties.frustumCulled = false; c.root.add(rails, ties); c.own(rg); c.own(rm); c.own(tg); c.own(tm); c.own(ties);
  // viajeros
  const seats = v.seats, seatOrder = [0, 1, 6, 7, 2, 3, 8, 9, 4, 5, 10, 11], T = [], vv = new THREE.Vector3(); let nid = 0, leg = 0, phase = 'dock', t0 = 0, done = 0, over = false, groups = [];
  const seq = [0]; for (let i = 0; i < legs; i++) seq.push((seq[i] + 1) % nSt);
  function spawnGroup(li) { // grupo de G turistas esperando en la estación seq[li], con 📸
    const s = st[seq[li]], grp = []; const cam = c.sprite('📸', 1.3); const w0 = toWorld(s, 0, .6); cam.position.set(w0.x, 28, w0.z);
    for (let k = 0; k < G; k++) {
      const gs = personGeo(nid++ + (Math.random() * 30 | 0), false, true), gt = personGeo(nid + 7, true, true); c.own(gs); c.own(gt);
      const m = new THREE.Mesh(gs, c.vmat), ms = new THREE.Mesh(gt, c.vmat), seat = seats[seatOrder[(li * G + k) % 12]]; c.root.add(m); seat.g.add(ms); ms.position.set(seat.x, seat.y, seat.z); ms.visible = false;
      const w = toWorld(s, -2.2 + (k + li) % 6 * .9, .5); m.position.set(w.x, 25.14, w.z); m.rotation.y = Math.atan2(-s.rd[0], -s.rd[1]);
      grp.push({ m, ms, seat, st: 'wait', t: 0, x: w.x, z: w.z, ph: rnd(0, 6), s, ax: 0, az: 0, ay: 0 });
    }
    const o = { li, grp, cam, s }; groups[li] = o; T.push(...grp); return o;
  }
  const seatWorld = (tt, o) => { vv.set(tt.seat.x, tt.seat.y, tt.seat.z); tt.seat.g.localToWorld(vv); o.x = vv.x; o.y = vv.y; o.z = vv.z; return o; };
  const sw = { x: 0, y: 0, z: 0 };
  V.show(st[0].x + st[0].rd[0] * 4, 25, st[0].z + st[0].rd[1] * 4, 0); v.setS(st[0].dock); v.speed = 0; V.mount(); spawnGroup(0); if (legs > 0) spawnGroup(1);
  const arrow = c.arrow(st[seq[1]].icon); v.vmax = 0; const vmax0 = easyMax(v);
  function easyMax(x) { return x.easy ? 5 : 6.2; }
  const docked = s => Math.abs(LOOP.wrap(v.s - s.dock)) < zone && v.speed < VS;
  const pose = () => { for (const g of groups) if (g) g.cam.position.y = 28.2 + .15 * Math.sin(performance.now() / 400); };
  function update(dt, time) {
    // asiento visible de pie → sube → sentado; baja → camina al andén → 📸 y monedas
    for (const g of groups) { if (!g) continue; for (const tt of g.grp) {
      if (tt.st === 'wait') tt.m.position.y = 25.14 + Math.abs(Math.sin(time * 2.4 + tt.ph)) * .07;
      else if (tt.st === 'board') { tt.t += dt; seatWorld(tt, sw); const f = Math.min(1, tt.t / .8), e = f * f * (3 - 2 * f); tt.m.position.set(tt.x + (sw.x - tt.x) * e, 25.14 + (sw.y - 25.14) * e + Math.sin(f * Math.PI) * .8, tt.z + (sw.z - tt.z) * e); tt.m.rotation.y += (v.yaw - tt.m.rotation.y) * Math.min(1, dt * 8); if (f >= 1) { tt.st = 'ride'; tt.m.visible = false; tt.ms.visible = true; c.sfx('tap'); } }
      else if (tt.st === 'alight') { tt.t += dt; const f = Math.min(1, tt.t / .9), e = f * f * (3 - 2 * f); tt.m.visible = true; tt.ms.visible = false; tt.m.position.set(tt.ax + (tt.x - tt.ax) * e, tt.ay + (25.14 - tt.ay) * e + Math.sin(f * Math.PI) * .6, tt.az + (tt.z - tt.az) * e); tt.m.rotation.y = Math.atan2(-(tt.x - tt.ax), -(tt.z - tt.az)); if (f >= 1) { tt.st = 'gone'; tt.t = 0; done++; c.pay(2 + (L >> 2), tt.x, 27.5, tt.z, '📸'); c.sfx('pop'); c.burst(tt.x, 26.5, tt.z, 0xffffff); c.burst(tt.x, 27, tt.z, 0xffd23f); if (done >= TOTAL) { over = true; arrow.hide(); c.roundWon(); } } }
      else if (tt.st === 'gone') { tt.t += dt; tt.m.scale.setScalar(Math.max(0, 1 - tt.t / .8)); if (tt.t > .8) { tt.m.visible = false; tt.st = 'out'; } }
    } }
    pose();
    if (over) { v.vmax = vmax0; return; }
    const cur = groups[leg], nxt = seq[leg + 1], sT = st[nxt], sF = st[seq[leg]];
    // balizas: la estación a la que toca ir (dorada) mientras se viaja
    for (let i = 0; i < nSt; i++) { const on = phase === 'ride' && i === nxt; st[i].b.show(on); if (on) st[i].b.tick(time); st[i].spr.visible = true; }
    if (phase === 'dock') { // parado en la estación de salida: suben los de este grupo (el tren no se va hasta que acaban)
      v.vmax = .2; t0 += dt; if (t0 > .9) { phase = 'load'; t0 = 0; cur.grp.forEach((tt, k) => { tt.st = 'board'; tt.t = -k * .25; tt.x = tt.m.position.x; tt.z = tt.m.position.z; }); cur.cam.visible = false; c.sfx('pop'); }
    } else if (phase === 'load') {
      v.vmax = .2; if (cur.grp.every(tt => tt.st === 'ride')) { phase = 'ride'; t0 = 0; v.vmax = vmax0; c.sfx('ok'); arrow.setIcon(sT.icon); if (h || L <= 2) c.routeTo(sT.x, sT.z, sT.icon); }
    } else if (phase === 'ride') {
      v.vmax = vmax0; arrow.aim(sT.x, 27, sT.z);
      if (docked(sT)) { phase = 'unload'; t0 = 0; v.vmax = .2; c.routeClear(); c.sfx('star'); cur.grp.forEach((tt, k) => { tt.st = 'alight'; tt.t = -k * .25; seatWorld(tt, sw); tt.ax = sw.x; tt.az = sw.z; tt.ay = sw.y; const w = toWorld(sT, -2.2 + (k + leg + 1) % 6 * .9, .5); tt.x = w.x; tt.z = w.z; tt.m.position.set(sw.x, sw.y, sw.z); tt.m.scale.setScalar(1); }); }
    } else if (phase === 'unload') {
      v.vmax = .2; t0 += dt; if (over) return; if (cur.grp.every(tt => tt.st === 'gone' || tt.st === 'out') && t0 > .9) { leg++; if (leg < legs) { phase = 'dock'; t0 = 0; if (leg + 1 < legs) spawnGroup(leg + 1); } }
    }
    if (phase === 'unload' || phase === 'dock' || phase === 'load') { arrow.hide(); }
  }
  return {
    prog: () => ({ n: done, total: TOTAL, left: TOTAL - done, leftIcon: '📸' }),
    press() {}, update,
    cleanup() { c.routeClear(); v.vmax = vmax0; V.hide(); },
    debug: {
      get stations() { return st.map(s => ({ icon: s.icon, s: s.s, dock: s.dock })); }, get phase() { return phase; }, get leg() { return leg; }, get legs() { return legs; }, get done() { return done; }, get total() { return TOTAL; }, vehicle: v, loop: LOOP,
      get docked() { return phase === 'ride' ? docked(st[seq[leg + 1]]) : null; },
      autoStep() {
        if (over) return false;
        if (phase === 'ride') { v.setS(st[seq[leg + 1]].dock); v.speed = 0; }
        for (let i = 0; i < 16; i++) this.upd?.(.25, performance.now() / 1000); return true;
      },
      upd: null,
      autoComplete() { let n = 0; while (!over && n++ < 40) this.autoStep(); },
    },
  };
}

// =========================================================== 🎣 Pescador ===========================================================
// 8 peces (el orden es el del álbum y de los premios "fish:i"). minL = primer nivel en que pican; w = peso para salir; pw = fuerza (más difícil de sacar); coins = monedas.
export const FISH = [
  { id: 'sardina', icon: '🐟', minL: 1, w: 5, coins: 3, pw: .75, col: '#38b8ff' }, { id: 'payaso', icon: '🐠', minL: 1, w: 4, coins: 3, pw: .8, col: '#ff8a1f' },
  { id: 'cangrejo', icon: '🦀', minL: 2, w: 3, coins: 4, pw: .9, col: '#ff4a3a' }, { id: 'globo', icon: '🐡', minL: 3, w: 2.4, coins: 6, pw: 1, col: '#ffd23f' },
  { id: 'calamar', icon: '🦑', minL: 5, w: 2, coins: 7, pw: 1.1, col: '#ff7fb5' }, { id: 'pulpo', icon: '🐙', minL: 6, w: 1.8, coins: 8, pw: 1.2, col: '#b45cff' },
  { id: 'tiburon', icon: '🦈', minL: 8, w: 1.2, coins: 12, pw: 1.5, col: '#9aa7c0' }, { id: 'dorado', icon: '🐟', svg: true, minL: 4, w: .5, coins: 25, pw: 1.4, col: '#ffc61a' },
];
const GOLDEN_SVG = '<svg viewBox="0 0 64 44" width="100%" height="100%" style="display:block;filter:drop-shadow(0 0 5px #ffd23f)"><defs><linearGradient id="gfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a0"/><stop offset=".5" stop-color="#ffc61a"/><stop offset="1" stop-color="#d68a00"/></linearGradient></defs><path d="M46 22 L62 8 L58 22 L62 36 Z" fill="#ff9a1a"/><path d="M4 22 C14 4 38 2 48 22 C38 42 14 40 4 22 Z" fill="url(#gfg)" stroke="#8a5a00" stroke-width="1.6"/><path d="M22 6 L30 -1 L36 8 Z" fill="#ff9a1a"/><path d="M26 30 L34 40 L38 30 Z" fill="#ff9a1a"/><path d="M26 14 C30 22 30 22 26 30" fill="none" stroke="#fff5b8" stroke-width="2.4" opacity=".8"/><circle cx="14" cy="19" r="3.6" fill="#fff"/><circle cx="13.3" cy="19" r="1.8" fill="#14151c"/></svg>';
export function fishNode(f, size = 56) { // dibujo de un pez para pantallas (emoji, o el dorado dibujado con SVG)
  const n = document.createElement('span'); n.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;font-size:${size * .86}px;line-height:1`;
  if (f.svg) n.innerHTML = GOLDEN_SVG.replace('id="gfg"', 'id="gfg' + size + '"').replace('url(#gfg)', `url(#gfg${size})`); else n.textContent = f.icon; return n;
}
function fishGeo(i) { // peces de bloques pequeños (nariz hacia -Z), se ven un momento al sacarlos
  const e = (x, y, z) => part(SPH, x, y, z, 0x14151c, { sx: .06, sy: .06, sz: .06 });
  if (i === 0 || i === 7) { const g = i === 7, a = g ? 0xffc61a : 0x4f93d8, b = g ? 0xfff0a0 : 0xdfe8f2, f = g ? 0xff8a1a : 0x2f6aa8; return merge([part(SPH, 0, 0, 0, a, { sx: .28, sy: .32, sz: .72 }), part(SPH, 0, -.1, -.04, b, { sx: .24, sy: .18, sz: .62 }), part(BOX, 0, 0, .8, f, { sx: .05, sy: .55, sz: .32 }), part(BOX, 0, .34, .05, f, { sx: .05, sy: .3, sz: .42 }), part(BOX, 0, -.3, .2, f, { sx: .05, sy: .18, sz: .3 }), e(-.22, .1, -.5), e(.22, .1, -.5), ...(g ? [part(BOX, 0, .12, -.1, 0xffe27a, { sx: .3, sy: .05, sz: .5 })] : [])]); }
  if (i === 1) return merge([part(SPH, 0, 0, 0, 0xff7a1a, { sx: .3, sy: .36, sz: .55 }), ...[-.25, .02, .28].map(z => part(BOX, 0, 0, z, 0xf4f1ea, { sx: .33, sy: .38, sz: .09 })), part(BOX, 0, 0, .6, 0xff9a3a, { sx: .05, sy: .5, sz: .3 }), part(BOX, 0, .38, .05, 0xff9a3a, { sx: .05, sy: .24, sz: .4 }), e(-.24, .1, -.42), e(.24, .1, -.42)]);
  if (i === 2) { const L = [part(BOX, 0, 0, 0, 0xd8342a, { sx: .66, sy: .22, sz: .5 }), part(BOX, 0, .12, 0, 0xff5a4a, { sx: .5, sy: .06, sz: .36 }), part(BOX, -.1, .22, -.22, 0x14151c, { sx: .06, sy: .16, sz: .06 }), part(BOX, .1, .22, -.22, 0x14151c, { sx: .06, sy: .16, sz: .06 })]; for (const s of [-1, 1]) { L.push(part(BOX, s * .5, 0, -.3, 0xd8342a, { sx: .3, sy: .16, sz: .34 }), part(BOX, s * .6, 0, -.52, 0xff5a4a, { sx: .14, sy: .14, sz: .22 })); for (let k = 0; k < 3; k++) L.push(part(BOX, s * .5, -.08, -.12 + k * .16, 0xb02a20, { sx: .4, sy: .05, sz: .06, rz: s * .4 })); } return merge(L); }
  if (i === 3) { const L = [part(SPH, 0, 0, 0, 0xf2c12e, { sx: .42, sy: .42, sz: .42 }), part(SPH, 0, -.15, -.02, 0xfff0b0, { sx: .34, sy: .26, sz: .36 }), part(BOX, 0, 0, .5, 0xe0a41a, { sx: .05, sy: .3, sz: .24 }), e(-.2, .12, -.35), e(.2, .12, -.35)]; for (let k = 0; k < 12; k++) { const a = k * 2.399, y = Math.cos(k * 1.3) * .8, r = Math.sqrt(1 - y * y); L.push(part(CONE, Math.cos(a) * r * .44, y * .44, Math.sin(a) * r * .44, 0xd18a1a, { sx: .07, sy: .2, sz: .07, rx: Math.sin(a) * r * 1.4, rz: -Math.cos(a) * r * 1.4 })); } return merge(L); }
  if (i === 4) return merge([part(SPH, 0, 0, .35, 0xe07ab0, { sx: .22, sy: .22, sz: .7 }), part(SPH, 0, 0, -.3, 0xf0a0c8, { sx: .26, sy: .26, sz: .3 }), part(BOX, -.2, 0, .8, 0xc85a95, { sx: .3, sy: .05, sz: .3 }), part(BOX, .2, 0, .8, 0xc85a95, { sx: .3, sy: .05, sz: .3 }), ...[-.16, -.06, .06, .16].map((x, k) => part(BOX, x, (k & 1) * .06 - .03, -.75, 0xc85a95, { sx: .06, sy: .06, sz: .6 })), e(-.22, .08, -.4), e(.22, .08, -.4)]);
  if (i === 5) { const L = [part(SPH, 0, .12, 0, 0x8a4ad0, { sx: .4, sy: .46, sz: .4 }), part(SPH, 0, .0, -.18, 0xb078ee, { sx: .3, sy: .2, sz: .2 }), e(-.17, .08, -.38), e(.17, .08, -.38)]; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; L.push(part(BOX, Math.cos(a) * .4, -.28, Math.sin(a) * .4, 0x7a3ac0, { sx: .12, sy: .14, sz: .5, ry: -a + Math.PI / 2 })); } return merge(L); }
  return merge([part(SPH, 0, 0, 0, 0x6b7a90, { sx: .36, sy: .36, sz: 1.0 }), part(SPH, 0, -.14, -.05, 0xeef2f8, { sx: .3, sy: .22, sz: .9 }), part(CONE, 0, .5, .1, 0x56637a, { sx: .1, sy: .5, sz: .3, rx: -.3 }), part(BOX, 0, .12, 1.0, 0x56637a, { sx: .05, sy: .55, sz: .3, rx: .5 }), part(BOX, 0, -.14, 1.0, 0x56637a, { sx: .05, sy: .35, sz: .26, rx: -.5 }), part(BOX, -.4, -.12, -.1, 0x56637a, { sx: .4, sy: .05, sz: .2, rz: .4 }), part(BOX, .4, -.12, -.1, 0x56637a, { sx: .4, sy: .05, sz: .2, rz: -.4 }), e(-.27, .1, -.6), e(.27, .1, -.6), part(BOX, 0, -.12, -.88, 0x14151c, { sx: .3, sy: .03, sz: .12 })]);
}
function rodGeo() { // caña de bloques: mango oscuro con anillos dorados, carrete dorado y punta fina (apunta a -Z y hacia arriba)
  const L = [], segs = [[0, 0, 0, .1, 0x14151c], [0, .3, -.5, .08, 0x262a36], [0, .62, -1.0, .065, 0x14151c], [0, .94, -1.5, .05, 0x262a36], [0, 1.26, -2.0, .035, 0x14151c], [0, 1.58, -2.5, .025, GOLD2]];
  for (const [x, y, z, r, col] of segs) L.push(part(BOX, x, y, z, col, { sx: r * 2.2, sy: r * 2.2, sz: .78, rx: -.5 }));
  L.push(part(BOX, 0, .05, .05, GOLD, { sx: .26, sy: .26, sz: .1 }), part(BOX, .1, .2, -.15, GOLD2, { sx: .18, sy: .18, sz: .18 }), part(BOX, 0, .4, -.62, GOLD, { sx: .16, sy: .16, sz: .08 }), part(BOX, 0, .96, -1.5, GOLD, { sx: .12, sy: .12, sz: .06 })); return merge(L);
}
function bobberGeo() { return merge([part(SPH, 0, .12, 0, 0xe0202e, { sx: .16, sy: .16, sz: .16 }), part(SPH, 0, -.03, 0, 0xf4f1ea, { sx: .15, sy: .1, sz: .15 }), part(BOX, 0, .38, 0, 0x14151c, { sx: .03, sy: .26, sz: .03 })]); }

export function pesca(c) {
  const L = clamp(c.level || 1, 1, 12), h = !!c.help, S = c.site, TOTAL = Math.min(6, 3 + (L >> 2)), WY = 24, P = c.player;
  const f = { x: S.aim[0], z: S.aim[1] }, rt = { x: -f.z, z: f.x }, yaw = S.yaw;
  const rodG = c.own(rodGeo()), bobG = c.own(bobberGeo()), rod = new THREE.Mesh(rodG, c.vmat), bob = new THREE.Mesh(bobG, c.vmat), fishG = FISH.map((_, i) => c.own(fishGeo(i)));
  rod.frustumCulled = bob.frustumCulled = false; c.root.add(rod, bob); bob.visible = false;
  const lg = new THREE.BufferGeometry(), lp = new Float32Array(6); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); const lm = new THREE.LineBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: .85 }), line = new THREE.Line(lg, lm); line.frustumCulled = false; line.visible = false; c.root.add(line); c.own(lg); c.own(lm);
  const rg = new THREE.RingGeometry(.35, .5, 28); rg.rotateX(-Math.PI / 2); const rmm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), ripple = new THREE.Mesh(rg, rmm); ripple.frustumCulled = false; ripple.renderOrder = 3; c.root.add(ripple); c.own(rg); c.own(rmm);
  const bang = c.sprite('❗', 1.7), flyF = new THREE.Mesh(fishG[0], c.vmat); flyF.visible = false; flyF.frustumCulled = false; c.root.add(flyF); bang.visible = false;
  // botón de pescar (🎣) y medidor de carrete
  const btn = c.mk('button', 'position:absolute;right:64px;bottom:340px;z-index:8;width:132px;height:132px;border-radius:50%;border:6px solid #e0a41a;padding:0;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 8px 0 #6b4a0e,0 0 22px rgba(255,200,60,.55),0 12px 18px rgba(0,0,0,.4);cursor:pointer;touch-action:none;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent', '<span class="bi" style="font-size:78px;line-height:1;pointer-events:none">🎣</span><span class="bb" style="position:absolute;right:-6px;top:-10px;font-size:48px;line-height:1;pointer-events:none;display:none">❗</span>');
  const bi = btn.querySelector('.bi'), bb = btn.querySelector('.bb'); btn.setAttribute('aria-label', 'Pescar'); c.host.append(btn); c.own({ dispose() { btn.remove(); } });
  const meter = c.mk('div', 'position:absolute;right:226px;bottom:318px;z-index:8;width:92px;height:310px;display:none;border-radius:46px;background:linear-gradient(#0e1c36,#0a0c1c);border:5px solid #e0a41a;box-shadow:0 0 22px rgba(56,232,255,.45),0 10px 16px rgba(0,0,0,.4);overflow:hidden;pointer-events:none');
  const mzone = c.mk('div', 'position:absolute;left:8px;width:46px;border-radius:20px;background:linear-gradient(rgba(255,210,63,.85),rgba(255,160,20,.7));border:3px solid #fff3b0;box-shadow:0 0 16px rgba(255,210,63,.9)'), mfish = c.mk('div', 'position:absolute;left:5px;width:52px;height:52px;font-size:44px;line-height:52px;text-align:center'), mprog = c.mk('div', 'position:absolute;right:8px;bottom:8px;width:14px;border-radius:7px;background:linear-gradient(#38e8ff,#ffd23f);box-shadow:0 0 10px rgba(56,232,255,.8)'), mback = c.mk('div', 'position:absolute;right:8px;top:8px;bottom:8px;width:14px;border-radius:7px;background:#1b1a2b;border:2px solid #3a3550;box-sizing:border-box');
  meter.append(mback, mprog, mzone, mfish); c.host.append(meter); c.own({ dispose() { meter.remove(); } });
  // estado
  let phase = 'idle', t = 0, caught = 0, over = false, hold = false, bx = S.cast[0], bz = S.cast[1], cur = null, fishIdx = 0, tWait = 0, tBite = 0, sx = 0, sz = 0, ripT = 0, curIdx = 0;
  let fp = .5, ft = .5, ftT = 0, zp = .3, zv = 0, pr = .3, zh = .3, card = null;
  const tip = o => { o.x = P.x + rt.x * .35 + f.x * 2.8; o.y = P.y + 2.75; o.z = P.z + rt.z * .35 + f.z * 2.8; return o; }, tp = { x: 0, y: 0, z: 0 };
  const setBtn = (icon, glow, op = 1) => { bi.textContent = icon; bb.style.display = glow ? 'block' : 'none'; btn.style.opacity = op; };
  const have = idx => (c.save.get().life?.fish?.[FISH[idx].id] | 0) > 0, avail = () => FISH.map((q, i) => ({ q, i })).filter(o => o.q.minL <= L);
  function pick() { const a = avail().map(o => ({ ...o, w: o.q.w * (o.i === 7 ? (1 + L * .3) : 1) * (have(o.i) ? 1 : 1.9) })); let r = Math.random() * a.reduce((s, o) => s + o.w, 0); for (const o of a) { r -= o.w; if (r <= 0) return o.i; } return 0; }
  const splash = (x, z, big) => { c.burst(x, WY + .3, z, 0xaad8ff); c.burst(x, WY + .6, z, 0xffffff); if (big) c.burst(x, WY + .9, z, 0x4aa8ff); c.sfx('bubble'); };
  function cast() {
    phase = 'cast'; t = 0; sx = tip(tp).x; sz = tp.z; const d = rnd(9.5, 12.5) + (L > 6 ? 2 : 0); bx = P.x + f.x * d + rt.x * rnd(-2.5, 2.5); bz = P.z + f.z * d + rt.z * rnd(-2.5, 2.5);
    if (c.col(bx, bz).id !== B.WATER) { bx = S.cast[0]; bz = S.cast[1]; } bob.visible = line.visible = true; c.sfx('tap'); setBtn('🎣', false, .55);
  }
  function startWait() { phase = 'wait'; t = 0; tWait = h ? rnd(1.2, 2.4) : rnd(1.8, 4.2); bob.position.set(bx, WY + .04, bz); splash(bx, bz, false); c.sfx('pop'); }
  function bite() { phase = 'bite'; t = 0; fishIdx = pick(); tBite = h ? 5.5 : Math.max(2, 3.6 - .14 * L); splash(bx, bz, true); c.sfx('pop'); c.sfx('star'); bang.visible = true; setBtn('🎣', true, 1); }
  function retract(quiet) { phase = 'idle'; t = 0; bob.visible = line.visible = bang.visible = false; meter.style.display = 'none'; hold = false; setBtn('🎣', false, 1); if (!quiet) c.puff(bx, WY + 1.5, bz, '💨'); }
  function reel() { // empieza el carrete: aguanta ✋ para subir la zona dorada y mantén el pez dentro
    phase = 'reel'; t = 0; bang.visible = false; meter.style.display = 'block'; zh = h ? .36 : clamp(.34 - .014 * L, .2, .34); zp = .3; zv = 0; fp = .5; ft = .5; ftT = 0; pr = .3; mfish.textContent = FISH[fishIdx].svg ? '🐟' : FISH[fishIdx].icon;
    if (FISH[fishIdx].svg) { mfish.textContent = ''; mfish.append(fishNode(FISH[fishIdx], 48)); } else mfish.replaceChildren(document.createTextNode(FISH[fishIdx].icon));
    mzone.style.height = (zh * 294) + 'px'; c.sfx('ok'); setBtn('🎣', false, 1);
  }
  function land() { // sacado: el pez vuela hacia Ian y sale su tarjeta
    phase = 'catch'; t = 0; meter.style.display = 'none'; hold = false; flyF.geometry = fishG[fishIdx]; flyF.visible = true; line.visible = false; bob.visible = false; setBtn('🎣', false, .4);
    const F = FISH[fishIdx], first = c.catchFish(fishIdx); caught++; const pay = F.coins + (L >> 1); c.pay(pay, P.x, P.y + 3.2, P.z, F.svg ? '✨' : F.icon); c.sfx('coin'); c.sfx('pop'); splash(bx, bz, true);
    if (fishIdx === 7 || first) { c.sfx('fanfare'); c.burst(P.x, P.y + 2.8, P.z, 0xffd23f); } showCard(F, first);
  }
  function showCard(F, first) {
    card?.remove(); const e = c.mk('div', `position:absolute;left:50%;top:40%;z-index:9;pointer-events:none;display:flex;align-items:center;gap:12px;padding:10px 30px;border-radius:70px;background:linear-gradient(#26223a,#0f0e1a);border:6px solid ${first ? '#ffd23f' : '#e0a41a'};box-shadow:0 0 36px ${F.col}, 0 0 20px rgba(255,200,60,.7)`); e.append(fishNode(F, 110)); if (first) e.append(c.mk('span', 'font-size:64px;line-height:1', '⭐')); e.append(c.mk('span', 'font:900 56px/1 -apple-system,system-ui,sans-serif;color:#ffd23f', '🪙' + (F.coins + (L >> 1))));
    c.host.append(e); card = e; const an = e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-90%) scale(1)', opacity: 0 }], { duration: 1900, easing: 'ease-out' }); an.finished.then(() => { e.remove(); if (card === e) card = null; }, () => e.remove());
  }
  c.own({ dispose() { card?.remove(); } });
  const press = on => { // botón: lanzar / sacar la línea / (mantener) carrete
    if (over) return; hold = on && phase === 'reel';
    if (!on) return;
    if (phase === 'bite') { reel(); hold = true; return; } // el dedo sigue abajo: ya cuenta como carrete
    if (phase === 'idle') cast(); else if (phase === 'wait') { retract(true); c.sfx('tap'); } 
  };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); btn.setPointerCapture?.(e.pointerId); btn.style.transform = 'translateY(6px)'; press(true); });
  const up = () => { btn.style.transform = ''; hold = false; }; for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, up);
  P.yaw = yaw; P.pitch = -.42; // empieza mirando al agua, algo desde arriba
  function update(dt, time) {
    // caña: en la mano de Ian, mirando al agua
    const ry = Math.atan2(-f.x, -f.z); rod.position.set(P.x + rt.x * .35 + f.x * .35, P.y + 1.1, P.z + rt.z * .35 + f.z * .35); rod.rotation.y = ry; 
    tip(tp); t += dt;
    if (phase === 'cast') { const k = Math.min(1, t / .6), y = tp.y + (WY + .1 - tp.y) * k + Math.sin(k * Math.PI) * 3.2; bob.position.set(tp.x + (bx - tp.x) * k, y, tp.z + (bz - tp.z) * k); if (k >= 1) startWait(); }
    else if (phase === 'wait') { bob.position.y = WY + .05 + .03 * Math.sin(time * 3); bob.position.x = bx + .06 * Math.sin(time * 1.3); if (t > tWait) bite(); }
    else if (phase === 'bite') { bob.position.y = WY - .08 + .1 * Math.sin(time * 22); bob.position.x = bx + .12 * Math.sin(time * 17); bang.position.set(bx, WY + 2.3 + .15 * Math.sin(time * 9), bz); bang.scale.setScalar(1.7 + .25 * Math.sin(time * 10)); btn.style.transform = `scale(${1 + .06 * Math.sin(time * 14)})`; if (t > tBite) { retract(false); c.sfx('try'); } }
    else if (phase === 'reel') {
      bob.position.set(bx + .15 * Math.sin(time * 25), WY - .1 + .08 * Math.sin(time * 18), bz); const F = FISH[fishIdx];
      ftT -= dt; if (ftT <= 0) { ft = rnd(.05, .95); ftT = rnd(.7, 1.5) / (1 + L * .07) / F.pw * (h ? 1.3 : 1); }
      fp += (ft - fp) * Math.min(1, dt * (1.4 + L * .12) * F.pw * (h ? .7 : 1)) + Math.sin(time * 9) * .004 * L * F.pw;
      zv += ((hold ? 2.6 : -2.4) - 0) * dt; zv *= Math.exp(-2.2 * dt); zp += zv * dt; if (zp < zh / 2) { zp = zh / 2; zv = Math.max(0, zv); } if (zp > 1 - zh / 2) { zp = 1 - zh / 2; zv = Math.min(0, zv) * .3; }
      const inZ = Math.abs(fp - zp) < zh / 2 + .02; pr = clamp(pr + (inZ ? .34 / F.pw : -(h ? .035 : .15)) * dt, 0, 1);
      mzone.style.bottom = ((zp - zh / 2) * 294 + 8) + 'px'; mfish.style.bottom = (fp * 294 - 22 + 8) + 'px'; mprog.style.height = (pr * 294) + 'px'; mzone.style.opacity = inZ ? 1 : .75;
      if (pr >= 1) land(); else if (pr <= 0) { retract(false); c.sfx('try'); } // se escapa: sin castigo, se vuelve a lanzar
    }
    else if (phase === 'catch') {
      const k = Math.min(1, t / .9), x = bx + (P.x - bx) * k, z = bz + (P.z - bz) * k, y = WY + Math.sin(k * Math.PI) * 4.2 + k * 2.2; flyF.position.set(x, y, z); flyF.rotation.set(0, time * 5, Math.sin(time * 14) * .6); flyF.scale.setScalar(FISH[fishIdx].id === 'tiburon' ? .9 : 1.2);
      if (t > 1.7) { flyF.visible = false; if (caught >= TOTAL) { over = true; setBtn('🎣', false, .3); c.roundWon(); } else retract(true); }
    }
    // hilo y ondas
    if (line.visible) { const a = lg.attributes.position; a.setXYZ(0, tp.x, tp.y, tp.z); a.setXYZ(1, bob.position.x, bob.position.y + .3, bob.position.z); a.needsUpdate = true; }
    const rp = phase === 'wait' || phase === 'bite' || phase === 'reel'; ripple.visible = rp; if (rp) { const k = (time * (phase === 'wait' ? .8 : 2.2)) % 1; ripple.position.set(bx, WY + .06, bz); ripple.scale.setScalar(1 + k * (phase === 'wait' ? 2.4 : 4)); rmm.opacity = (1 - k) * (phase === 'wait' ? .55 : .9); }
    if (phase !== 'bite' && btn.style.transform.startsWith('scale')) btn.style.transform = '';
    if (!over && Math.hypot(P.x - S.x, P.z - S.z) > 14) { P.x += (S.x - P.x) * Math.min(1, dt * 3); P.z += (S.z - P.z) * Math.min(1, dt * 3); } // el muelle es pequeño: si se aleja, vuelve suave al puesto
  }
  return {
    prog: () => ({ n: caught, total: TOTAL, left: TOTAL - caught, leftIcon: '🐟' }),
    press, update,
    cleanup() {},
    debug: {
      get phase() { return phase; }, get caught() { return caught; }, get total() { return TOTAL; }, get fishIdx() { return fishIdx; }, get hold() { return hold; }, btn, meter, bob, site: S, get pr() { return pr; }, get fp() { return fp; }, get zp() { return zp; },
      forceBite() { if (phase === 'idle') cast(); phase === 'cast' && startWait(); bite(); }, forceReel() { reel(); }, catchNow(i) { fishIdx = i ?? pick(); bx = S.cast[0]; bz = S.cast[1]; land(); },
      autoStep() { if (over) return false; if (phase === 'catch') { t = 2; this.upd?.(.1, performance.now() / 1000); return true; } this.catchNow(pick()); return true; },
      upd: null,
      autoComplete() { let n = 0; while (!over && n++ < 40) { this.autoStep(); this.upd?.(.1, performance.now() / 1000); } },
    },
  };
}
