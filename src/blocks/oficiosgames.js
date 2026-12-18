// V-11 Oficios (parte 1): los tres juegos de mundo abierto: 🍕 repartidor de pizzas, 🛟 socorrista, 🌻 jardinero. Los crea oficios.js con un contexto `c`.
// Mismo contrato que fairgames.js: cada juego es UNA RONDA con nivel c.level (1..12). Al terminar llama a c.roundWon() y oficios.js reinicia con el nivel nuevo.
// Sin texto, sin cronómetro, sin castigo: el nivel sube el número de entregas/rescates/plantas y la distancia o la dificultad. c.help (tras 3 turnos abandonados) = más cerca, más grande, con guía.
// Cada juego devuelve { prog() -> {n,total,left,leftIcon}, update(dt,time), cleanup(), press(), debug }.
import * as THREE from '../vendor/three/three.module.js';
import { B } from './world.js';
import { part, merge, BOX, SPH, CYL, CONE, HALF } from './vox.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pickOf = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Marcas de inicio y sitios fijos (x, z del centro; y = suelo donde se pisa).
//  pizza: acera delante de la tienda (PLACES.shop 70,43), junto a la calle z 48..56. socorrista: arena de la playa del sur (el agua empieza en z≈170); pad = orilla con la torre.
//  jardinero: camino norte del parque (centro 77,77).
export const SITES = {
  pizza: { x: 66.5, z: 45.5, y: 25, kiosk: { x: 60.8, z: 44.5 }, w: { cx: 66.5, cz: 45.5, r: 270 } },
  socorrista: { x: 119.5, z: 168.5, y: 24, pad: { x: 127.5, z: 168.6 }, tower: { x: 131.5, z: 167 }, w: { cx: 125, cz: 190, r: 80 } },
  jardinero: { x: 77.5, z: 63.5, y: 25, center: { x: 77.5, z: 77.5 }, w: { cx: 77.5, cz: 77.5, r: 48 } },
};

// ================================================= 🍕 Repartidor de pizzas =================================================
// Aceras de las calles (x o z = 48, 56, 96, 104, 144, 152, 192, 200): cada punto se comprueba al elegirlo (acera libre).
const LINES = [48.5, 56.5, 96.5, 104.5, 144.5, 152.5, 192.5, 200.5];
const RAW = (() => { const a = []; for (const s of LINES) for (let t = 20.5; t <= 190.5; t += 8) { a.push([s, t], [t, s]); } return a; })();

export function pizza(c) {
  const L = clamp(c.level || 1, 1, 12), h = !!c.help, S = SITES.pizza, TOTAL = Math.min(8, 2 + (L >> 1));
  const dmin = h ? 14 : 14 + 4 * L, dmax = h ? 48 : 40 + 15 * L, useRoute = h || L <= 3;
  let at = { x: S.x, z: S.z }, cur = null, done = 0, over = false; const used = [];
  const bcn = c.beacon(0xffd23f, 30), house = c.sprite('🏠', 2.6), carry = c.sprite('🍕', 1.05), arrow = c.arrow('🏠'); house.visible = false; carry.visible = true;
  const ok = (x, z) => { if (Math.hypot(x - S.x, z - S.z) < 12) return null; for (const u of used) if (Math.hypot(x - u.x, z - u.z) < 14) return null; const g = c.col(x, z); return g.y === 25 && g.id === B.ACERA ? { x, z, y: g.y } : null; };
  function pick() {
    const ps = shuffle(RAW);
    for (const [lo, hi] of [[dmin, dmax], [10, 300]]) for (const [x, z] of ps) { const d = Math.hypot(x - at.x, z - at.z); if (d < lo || d > hi) continue; const p = ok(x, z); if (p) return p; }
    return { x: S.x + 20, z: S.z + 8, y: 25 };
  }
  function next() {
    cur = pick(); used.push(cur); at = cur; bcn.set(cur.x, cur.y, cur.z); bcn.show(true); house.visible = true; house.position.set(cur.x, cur.y + 5.2, cur.z);
    if (useRoute) c.routeTo(cur.x, cur.z, '🏠'); else c.routeClear();
  }
  function deliver() {
    done++; const pay = 2 + L; c.pay(pay, cur.x, cur.y + 2, cur.z, '🍕'); c.sfx('pop'); c.burst(cur.x, cur.y + 1.5, cur.z, 0xff7a2a); c.burst(cur.x, cur.y + 2, cur.z, 0xffd23f); c.burst(cur.x, cur.y + 1.5, cur.z, 0xff4a5a); c.puff(cur.x, cur.y + 3, cur.z, '😋');
    bcn.show(false); house.visible = false; c.routeClear();
    if (done >= TOTAL) { over = true; carry.visible = false; arrow.hide(); c.roundWon(); } else next();
  }
  next();
  return {
    prog: () => ({ n: done, total: TOTAL, left: TOTAL - done, leftIcon: '🍕' }),
    press() {},
    update(dt, time) {
      carry.position.set(player_x(c), c.player.y + (c.getRide() ? 2.9 : 2.5) + .12 * Math.sin(time * 4), player_z(c));
      if (over || !cur) return; bcn.tick(time); house.position.y = cur.y + 5.2 + .25 * Math.sin(time * 2.4);
      if (useRoute && c.routeOn()) arrow.hide(); else arrow.aim(cur.x, cur.y + 3, cur.z); // con ruta ya sale su flecha 🏠: no repetirla
      const d = Math.hypot(c.player.x - cur.x, c.player.z - cur.z), r = c.getRide() ? 4.8 : 3.2; if (d < r && Math.abs(c.player.y - cur.y) < 4) deliver();
    },
    cleanup() { c.routeClear(); },
    debug: {
      get cur() { return cur; }, get done() { return done; }, get total() { return TOTAL; }, get dist() { return cur ? Math.hypot(c.player.x - cur.x, c.player.z - cur.z) : null; }, get range() { return [dmin, dmax]; },
      autoStep() { if (over || !cur) return false; Object.assign(c.player, { x: cur.x, z: cur.z, y: cur.y + .01, vy: 0 }); this.tick(); return true; },
      tick() { this.upd?.(.05, performance.now() / 1000); }, upd: null,
      autoComplete() { let n = 0; while (!over && n++ < 20) this.autoStep(); },
    },
  };
}
const player_x = c => c.player.x, player_z = c => c.player.z;

// ================================================= 🛟 Socorrista =================================================
function swimmerGeo(skin, shirt, cap) {
  return merge([
    part(BOX, 0, .05, 0, shirt, { sx: .62, sy: .7, sz: .34 }), part(SPH, 0, .72, 0, skin, { sx: .28, sy: .28, sz: .28 }), part(HALF, 0, .78, 0, cap, { sx: .31, sy: .3, sz: .31 }),
    part(BOX, -.1, .75, -.26, 0x14121c, { sx: .07, sy: .07, sz: .04 }), part(BOX, .1, .75, -.26, 0x14121c, { sx: .07, sy: .07, sz: .04 }),
    part(BOX, -.5, .66, 0, skin, { sx: .14, sy: .62, sz: .14, rz: .5 }), part(BOX, .5, .66, 0, skin, { sx: .14, sy: .62, sz: .14, rz: -.5 }),
  ]);
}
function lifeRingGeo() { // flotador rojo con cuatro tramos blancos
  const T = new THREE.TorusGeometry(.62, .17, 8, 22), list = [part(T, 0, 0, 0, 0xe0202e, { rx: Math.PI / 2 })]; T.dispose();
  for (const [x, z] of [[.62, 0], [-.62, 0], [0, .62], [0, -.62]]) list.push(part(BOX, x, 0, z, 0xf4f1ea, { sx: x ? .22 : .42, sy: .24, sz: z ? .22 : .42 }));
  return merge(list);
}

export function socorrista(c) {
  const L = clamp(c.level || 1, 1, 12), h = !!c.help, S = SITES.socorrista, P = S.pad, WY = 24, TOTAL = 2 + Math.floor((L - 1) / 3), sway = h ? 0 : Math.min(4.2, Math.max(0, .55 * (L - 3)));
  const geos = [swimmerGeo(0xe0b08a, 0xe84a3a, 0x2f6fe0), swimmerGeo(0x8d5a3b, 0x2fbf6a, 0xf0c020), swimmerGeo(0xf2c6a0, 0x9a4ae0, 0xe84a3a), swimmerGeo(0xd9a273, 0x1fb8d8, 0xf4f1ea)], ringG = lifeRingGeo();
  geos.forEach(g => c.own(g)); c.own(ringG);
  const ringM = new THREE.MeshBasicMaterial({ vertexColors: true }); c.own(ringM); // flotador (se puede compartir, es solo un material)
  const bodyM = new THREE.MeshBasicMaterial({ vertexColors: true }); c.own(bodyM);
  const S_ = []; const placed = [];
  for (let i = 0; i < TOTAL; i++) { // sitios en el agua: cada vez más lejos de la orilla según el nivel
    let x = 0, z = 0, tries = 0;
    do {
      const dd = h ? 6 + i * 2.6 : Math.min(42, 8 + 2.3 * L + i * 3.4 + rnd(0, 5)); z = 172.5 + dd; x = clamp(P.x + rnd(-1, 1) * Math.min(16, 5 + 1.2 * L + dd * .25), 109, 141); tries++;
    } while (tries < 20 && (placed.some(p => Math.hypot(p.x - x, p.z - z) < 6) || c.col(x, z).id !== B.WATER));
    placed.push({ x, z });
    const m = new THREE.Mesh(pickOf(geos), bodyM); m.rotation.y = rnd(-.4, .4); c.root.add(m);
    const spr = c.sprite('🆘', h ? 2.6 : 2, c.root), glow = c.glow(x, WY + 2, z, 0xff3a3a, h ? 7 : 4.5, h ? .6 : .3);
    S_.push({ i, x0: x, z0: z, x, z, y: WY, m, spr, glow, ring: null, st: 'wait', t: 0, ph: rnd(0, 6.28), ph2: rnd(0, 6.28), sx: 0, sz: 0 });
  }
  let tow = null, saved = 0, over = false; const pad = c.beacon(0xff4a3a, 26), arrow = c.arrow('🆘'); pad.set(P.x, 24, P.z); pad.show(false);
  const hookR = (h ? 3.8 : 2.8) * (c.getRide() ? 1.5 : 1);
  function hook(s) {
    tow = s; s.st = 'tow'; s.spr.visible = false; s.glow.visible = false; const r = new THREE.Mesh(ringG, ringM); r.position.y = .05; s.m.add(r); s.ring = r; s.sx = s.x; s.sz = s.z;
    c.sfx('star'); c.sfx('pop'); c.puff(s.x, WY + 2, s.z, '🛟'); c.burst(s.x, WY + 1, s.z, 0xe0202e); c.burst(s.x, WY + 1, s.z, 0xffffff); pad.show(true); arrow.setIcon('🛟');
  }
  function rescue(s) {
    tow = null; s.st = 'saved'; s.t = 0; saved++; const pay = 4 + L; c.pay(pay, P.x, 26.5, P.z, '🛟'); c.sfx('pop'); c.puff(P.x, 28, P.z, '😅'); c.burst(P.x, 26, P.z, 0xe0202e); c.burst(P.x, 26.5, P.z, 0xffffff); c.burst(P.x, 27, P.z, 0xffd23f);
    pad.show(false); arrow.setIcon('🆘'); s.x = P.x + 1.6 + s.i * .6; s.z = P.z - .2; s.y = c.col(s.x, s.z).y; s.m.position.set(s.x, s.y - .25, s.z);
    if (saved >= TOTAL) { over = true; arrow.hide(); c.roundWon(); }
  }
  const nearest = () => { let b = null, bd = 1e9; for (const s of S_) { if (s.st !== 'wait') continue; const d = Math.hypot(s.x - c.player.x, s.z - c.player.z); if (d < bd) { bd = d; b = s; } } return b; };
  return {
    prog: () => ({ n: saved, total: TOTAL, left: TOTAL - saved, leftIcon: '🆘' }),
    press() {},
    update(dt, time) {
      for (const s of S_) {
        if (s.st === 'wait') {
          s.x = s.x0 + Math.sin(time * .55 + s.ph) * sway; s.z = s.z0 + Math.cos(time * .43 + s.ph2) * sway * .6; s.y = WY + .06 * Math.sin(time * 2 + s.ph);
          s.m.position.set(s.x, s.y - .1, s.z); s.m.rotation.z = .08 * Math.sin(time * 1.7 + s.ph); s.spr.position.set(s.x, s.y + 2.1 + .18 * Math.sin(time * 3 + s.ph), s.z); s.glow.position.set(s.x, s.y + 1.2, s.z);
        } else if (s.st === 'tow') {
          const yaw = c.player.yaw || 0, bx = c.player.x + Math.sin(yaw) * 1.9, bz = c.player.z + Math.cos(yaw) * 1.9, k = Math.min(1, dt * 4.5);
          s.sx += (bx - s.sx) * k; s.sz += (bz - s.sz) * k; s.x = s.sx; s.z = s.sz; const g = c.col(s.x, s.z); s.y = g.id === B.WATER ? WY + .05 * Math.sin(time * 3) : g.y; s.m.position.set(s.x, s.y - (g.id === B.WATER ? .1 : .25), s.z); s.m.rotation.y = yaw; s.m.rotation.z = 0;
        } else if (s.st === 'saved') { s.t += dt; s.m.position.y = s.y - .25 + Math.abs(Math.sin(s.t * 6)) * .25 * Math.max(0, 1 - s.t / 1.6); s.m.rotation.y = Math.PI; if (s.t > 2.4) s.m.visible = false; }
      }
      if (over) return; pad.tick(time);
      if (!tow) { const n = nearest(); if (n) { arrow.aim(n.x, WY + 2, n.z); if (Math.hypot(n.x - c.player.x, n.z - c.player.z) < hookR && Math.abs(c.player.y - WY) < 4.5) hook(n); } }
      else { arrow.aim(P.x, 26, P.z); if (Math.hypot(P.x - c.player.x, P.z - c.player.z) < (c.getRide() ? 5 : 3.8) && Math.abs(c.player.y - 24) < 4) rescue(tow); }
    },
    cleanup() {},
    debug: {
      get swimmers() { return S_.map(s => ({ x: s.x, z: s.z, st: s.st })); }, get towing() { return !!tow; }, get saved() { return saved; }, get total() { return TOTAL; }, get sway() { return sway; }, pad: P,
      autoStep() {
        if (over) return false;
        if (!tow) { const n = nearest(); if (!n) return false; Object.assign(c.player, { x: n.x + .5, z: n.z, y: WY - .5, vy: 0 }); }
        else Object.assign(c.player, { x: P.x, z: P.z, y: 25, vy: 0 });
        this.upd?.(.05, performance.now() / 1000); return true;
      },
      upd: null,
      autoComplete() { let n = 0; while (!over && n++ < 30) this.autoStep(); },
    },
  };
}

// ================================================= 🌻 Jardinero =================================================
const PET = [0xff4a5a, 0xffd23f, 0xff8a1f, 0xb45cff, 0x38b8ff, 0xff7fb5];
function flowerGeo(col) {
  const list = [part(CYL, 0, .46, 0, 0x2f9a3a, { sx: .06, sy: .92, sz: .06 }), part(BOX, .17, .28, 0, 0x2f9a3a, { sx: .3, sy: .05, sz: .12, rz: .55 }), part(BOX, -.17, .38, 0, 0x2f9a3a, { sx: .3, sy: .05, sz: .12, rz: -.55 })];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; list.push(part(SPH, Math.cos(a) * .24, .96, Math.sin(a) * .24, col, { sx: .17, sy: .08, sz: .17 })); }
  list.push(part(SPH, 0, .99, 0, col === 0xffd23f ? 0xff8a1f : 0xffd23f, { sx: .15, sy: .1, sz: .15 })); return merge(list);
}
const wiltGeo = () => merge([part(CYL, .05, .32, 0, 0x6b6a2a, { sx: .06, sy: .64, sz: .06, rz: -.3 }), part(SPH, .3, .5, 0, 0x7a5a3a, { sx: .2, sy: .08, sz: .2, rz: .7 }), part(BOX, -.14, .2, 0, 0x6b5a2a, { sx: .26, sy: .04, sz: .1, rz: .6 }), part(BOX, .08, .14, .06, 0x5e4e22, { sx: .2, sy: .04, sz: .09, rz: -.5 })]);
const moundGeo = () => merge([part(HALF, 0, 0, 0, 0x5a3a1e, { sx: .6, sy: .3, sz: .6 }), part(HALF, 0, .02, 0, 0x7a5030, { sx: .42, sy: .26, sz: .42 })]);
const sproutGeo = () => merge([part(CYL, 0, .2, 0, 0x3fbf4a, { sx: .05, sy: .4, sz: .05 }), part(SPH, .1, .38, 0, 0x4fd85a, { sx: .14, sy: .05, sz: .1, rz: .5 }), part(SPH, -.1, .34, 0, 0x4fd85a, { sx: .14, sy: .05, sz: .1, rz: -.5 })]);

export function jardinero(c) {
  const L = clamp(c.level || 1, 1, 12), h = !!c.help, S = SITES.jardinero, C = S.center, TOTAL = Math.min(16, 4 + L), R = h ? 9 : Math.min(17, 8 + 1.2 * L);
  const wiltG = c.own(wiltGeo()), moundG = c.own(moundGeo()), sproutG = c.own(sproutGeo()), bloomG = PET.map(col => c.own(flowerGeo(col)));
  const BK = 1.5, mat = c.vmat, pts = []; // sitios: hierba libre del parque, separados
  for (let t = 0; t < 400 && pts.length < TOTAL; t++) {
    const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * R, x = clamp(C.x + Math.cos(a) * r, 61, 93), z = clamp(C.z + Math.sin(a) * r, 61, 93);
    if (Math.hypot(x - S.x, z - S.z) < 3 || pts.some(p => Math.hypot(p.x - x, p.z - z) < 3.4)) continue;
    const g = c.col(x, z); if (g.id !== B.GRASS || g.y !== 25) continue; pts.push({ x, z, y: g.y });
  }
  const P = pts.map((p, i) => {
    const kind = L >= 7 && i % 4 === 2 ? 'big' : L >= 3 && i % 3 === 1 ? 'hole' : 'wilt', k = kind === 'big' ? 1.55 : 1;
    const gW = new THREE.Mesh(kind === 'hole' ? moundG : wiltG, mat), gB = new THREE.Mesh(bloomG[Math.floor(Math.random() * PET.length)], mat), gS = new THREE.Mesh(sproutG, mat);
    for (const m of [gW, gB, gS]) { m.position.set(p.x, p.y, p.z); m.rotation.y = rnd(0, 6.28); c.root.add(m); } gW.scale.setScalar(k * BK); gB.visible = gS.visible = false;
    const spr = c.sprite(kind === 'hole' ? '🌱' : '💧', kind === 'big' ? 1.6 : 1.25, c.root); spr.position.set(p.x, p.y + 2.3 * k, p.z);
    return { ...p, kind, k, gW, gB, gS, spr, st: 'need', t: 0, dw: 0 };
  });
  const DROPS = 40, dropG = c.own(new THREE.SphereGeometry(.09, 6, 5)), dropM = c.own(new THREE.MeshBasicMaterial({ color: 0x4aa8ff })), drops = new THREE.InstancedMesh(dropG, dropM, DROPS), D = new THREE.Object3D(), dr = Array.from({ length: DROPS }, () => ({ on: false, x: 0, y: 0, z: 0, vy: 0, vx: 0, vz: 0 }));
  drops.frustumCulled = false; c.root.add(drops); D.scale.setScalar(0); D.updateMatrix(); for (let i = 0; i < DROPS; i++) drops.setMatrixAt(i, D.matrix); let di = 0, dropsOn = 0;
  const spawnDrops = (x, y, z) => { for (let k = 0; k < 8; k++) { const d = dr[di]; di = (di + 1) % DROPS; Object.assign(d, { on: true, x: x + rnd(-.5, .5), y: y + 1.9 + rnd(0, .6), z: z + rnd(-.5, .5), vx: rnd(-.5, .5), vz: rnd(-.5, .5), vy: rnd(-1, 0) }); } dropsOn = 1; };
  let done = 0, over = false; const arrow = c.arrow('💧'), actR = (h ? 2.8 : 2) * (c.getRide() ? 1.4 : 1);
  const waterColors = [0x4aa8ff, 0xaad8ff, 0xffffff];
  function bloom(p) {
    p.st = 'done'; done++; p.gS.visible = false; p.gW.visible = false; p.gB.visible = true; p.gB.scale.setScalar(.2 * BK); p.spr.visible = false; p.t = 0; p.pop = true;
    const col = PET[bloomG.indexOf(p.gB.geometry)]; c.pay(1 + (L >> 2), p.x, p.y + 1.5, p.z, '🌼'); c.sfx('pop'); c.burst(p.x, p.y + 1, p.z, col); c.burst(p.x, p.y + 1.4, p.z, 0xffd23f); c.burst(p.x, p.y + .6, p.z, 0x4cc65a);
    if (done >= TOTAL) { over = true; arrow.hide(); c.roundWon(); }
  }
  function water(p) {
    p.st = 'grow'; p.t = 0; spawnDrops(p.x, p.y, p.z); c.sfx('bubble'); for (const col of waterColors) c.burst(p.x, p.y + 1.6, p.z, col); if (p.kind === 'hole') { p.gW.visible = true; p.gS.visible = true; p.gS.scale.setScalar(.1 * BK); } p.spr.visible = false;
  }
  const nearest = () => { let b = null, bd = 1e9; for (const p of P) { if (p.st !== 'need') continue; const d = Math.hypot(p.x - c.player.x, p.z - c.player.z); if (d < bd) { bd = d; b = p; } } return b; };
  const upd = (dt, time) => {
    for (const p of P) {
      if (p.st === 'need') {
        p.spr.position.y = p.y + 2.3 * p.k + .15 * Math.sin(time * 3 + p.x); const d = Math.hypot(p.x - c.player.x, p.z - c.player.z);
        if (d < actR && Math.abs(c.player.y - p.y) < 3.5 && !over) {
          if (p.kind === 'big') { p.dw += dt; const f = Math.min(1, p.dw / .9); p.spr.scale.setScalar(1.6 * (1 + .5 * f)); if (p.dw >= .9) water(p); } else water(p);
        } else if (p.kind === 'big' && p.dw > 0) { p.dw = Math.max(0, p.dw - dt * 2); p.spr.scale.setScalar(1.6 * (1 + .5 * Math.min(1, p.dw / .9))); }
      } else if (p.st === 'grow') {
        p.t += dt; if (p.kind === 'hole') p.gS.scale.setScalar(BK * Math.min(1.6, .1 + p.t * 3)); if (p.t > (p.kind === 'hole' ? .6 : .5)) bloom(p);
      } else if (p.pop) { p.t += dt; const f = Math.min(1, p.t / .38); p.gB.scale.setScalar(BK * Math.max(.2, f < 1 ? .2 + 1.0 * f + .25 * Math.sin(f * Math.PI) : 1.2 - .2 * Math.min(1, (p.t - .38) * 4))); if (p.t > .8) p.pop = false; }
    }
    if (dropsOn) { let any = 0; for (let i = 0; i < DROPS; i++) { const d = dr[i]; if (d.on) { d.vy -= 9 * dt; d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt; if (d.y < 24.9) d.on = false; else any = 1; D.position.set(d.x, d.y, d.z); D.scale.setScalar(1); } else { D.position.set(0, -50, 0); D.scale.setScalar(0); } D.updateMatrix(); drops.setMatrixAt(i, D.matrix); } drops.instanceMatrix.needsUpdate = true; dropsOn = any; }
    if (over) return; const n = nearest(); if (n) arrow.aim(n.x, n.y + 2, n.z);
  };
  return {
    prog: () => ({ n: done, total: TOTAL, left: TOTAL - done, leftIcon: '🥀' }),
    press() {}, update: upd,
    cleanup() {},
    debug: {
      get plants() { return P.map(p => ({ x: p.x, z: p.z, kind: p.kind, st: p.st })); }, get done() { return done; }, get total() { return TOTAL; }, get radius() { return R; },
      autoStep() { const n = nearest(); if (!n) return false; Object.assign(c.player, { x: n.x + .3, z: n.z, y: n.y + .01, vy: 0 }); this.upd?.(.05, performance.now() / 1000); for (let i = 0; i < 12; i++) this.upd?.(.1, performance.now() / 1000); return true; },
      upd: null,
      autoComplete() { let n = 0; while (!over && n++ < 40) this.autoStep(); },
    },
  };
}
