// V-9 (parte 2): minijuegos que se juegan DESDE un vehículo: 🎈 globos desde la barca (lago) y ⭐ atrapa estrellas en helicóptero (cielo del parque).
// Los crea fair.js (mismo controlador, mismo sistema de niveles 1..12, intentos y récord que las casetas) con el contexto `c` (ver createFair).
// Mismo contrato que fairgames.js: cada juego es UNA RONDA con nivel c.level e intentos limitados (sin tiempo): al llegar a la meta c.roundWon(),
// si se acaban los intentos c.roundLost(aciertos). c.help (tras 3 rondas perdidas seguidas) = objetivos grandes, lentos y con más ayuda.
// Devuelve { prog() -> {n,total,ammo,ammoIcon}, update(dt,time), cleanup(), press(hold), debug }. El jugador sigue conduciendo con libertad.
import * as THREE from '../vendor/three/three.module.js';
import { LAKE } from './city.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GOLD = 0xffd23f, COLS = [0xe23b3b, 0xffd23f, 0x38e8ff, 0xb45cff];
const UP = new THREE.Vector3(0, 1, 0);

function flash(c, rgba) { // destello de pantalla (sin texto)
  const e = c.mk('div', `position:absolute;left:0;top:0;right:0;bottom:0;background:${rgba};pointer-events:none;z-index:8`); c.host.append(e);
  const an = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); an.finished.then(() => e.remove(), () => e.remove());
}
function glowSprite(c, col, size, op) { // brillo propio (se libera en cleanup)
  const m = new THREE.SpriteMaterial({ map: c.glowTex(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, fog: false }), s = new THREE.Sprite(m);
  s.scale.set(size, size, 1); s.renderOrder = 3; s.frustumCulled = false; return s;
}

// ================================================= 🎈 Globos desde la barca =================================================
export function globos(c) {
  const { player, camera, sfx, group, easy } = c, L = clamp(c.level || 1, 1, 12), h = !!c.help;
  const TOTAL = 8 + Math.min(6, L), AMMO = TOTAL + Math.max(4, 12 - L), BALLS = 12;
  const scale = h ? Math.max(.9, Math.max(.5, 1 - .05 * (L - 1))) : Math.max(.5, 1 - .05 * (L - 1)), SPD = (1 + .2 * (L - 1)) * (h ? .6 : 1) * (easy ? .8 : 1);
  const HOME = h ? 6 : Math.max(0, 3.5 - .5 * (L - 1)) + (easy ? 1 : 0), CONE = h ? .3 : .6, BR = .95 * (h ? 1.25 : 1) * scale; // BR: radio de un globo
  const NN = 9, NG = L >= 3 ? 1 : 0, NS = L >= 7 ? (L >= 10 ? 2 : 1) : 0, NB = NN + NG + NS, NSP = Math.max(1, NS) * 8;
  const sphG = new THREE.SphereGeometry(1, 14, 10), strG = new THREE.CylinderGeometry(.03, .03, 1, 5), spkG = new THREE.ConeGeometry(.13, .5, 5); spkG.translate(0, .25, 0);
  const bodyM = new THREE.MeshBasicMaterial({ color: 0xffffff }), hiM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 }), strM = new THREE.MeshBasicMaterial({ color: 0xf0eef6 }), spkM = new THREE.MeshBasicMaterial({ color: 0x2c2f38 });
  const body = new THREE.InstancedMesh(sphG, bodyM, NB), hi = new THREE.InstancedMesh(sphG, hiM, NB), str = new THREE.InstancedMesh(strG, strM, NB), spk = new THREE.InstancedMesh(spkG, spkM, NSP);
  for (const m of [body, hi, str, spk]) { m.frustumCulled = false; group.add(m); }
  const ballG = new THREE.SphereGeometry(.3, 10, 8), ballM = new THREE.MeshBasicMaterial({ color: 0xffffff }), ballIM = new THREE.InstancedMesh(ballG, ballM, BALLS); ballIM.frustumCulled = false; group.add(ballIM);
  const D = new THREE.Object3D(), dirs = []; // 8 direcciones de las púas
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, y = i % 2 ? .55 : -.2, k = Math.sqrt(1 - y * y); dirs.push(new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k)); }
  const hideI = (im, i) => { D.position.set(0, -50, 0); D.scale.set(0, 0, 0); D.quaternion.identity(); D.updateMatrix(); im.setMatrixAt(i, D.matrix); };
  for (let i = 0; i < BALLS; i++) hideI(ballIM, i); for (let i = 0; i < NSP; i++) hideI(spk, i);
  const S = { n: 0, hits: 0, ammo: AMMO, cd: 0, shots: 0, firing: false, over: false, level: L, help: h, spiked: 0 };
  const LX = LAKE.x, LZ = LAKE.z, RX = LAKE.rx * .85, RZ = LAKE.rz * .85;
  const bs = Array.from({ length: NB }, (_, k) => {
    const kind = k < NN ? 'n' : k < NN + NG ? 'g' : 's', b = {
      k, kind, x: 0, y: 28, z: 0, y0: 28, ang: 0, sp: 1, ph: rnd(0, 6.28), vx: 0, vz: 0, st: 'up', t: 0, sc: .01, wob: 0, si: kind === 's' ? (k - NN - NG) : -1,
      bob: L >= 5 && kind === 'n' && k % 3 === 0 ? 1.3 : 0, zig: L >= 5 && kind === 'n' && k % 4 === 1, col: kind === 's' ? 0x6c7480 : kind === 'g' ? GOLD : COLS[k % 4],
    }; respawn(b, true); return b;
  });
  for (const b of bs) { body.setColorAt(b.k, new THREE.Color(b.col)); hi.setColorAt(b.k, new THREE.Color(0xffffff)); } body.instanceColor.needsUpdate = hi.instanceColor.needsUpdate = true;
  function respawn(b, first) { // sitio nuevo sobre el lago
    for (let t = 0; t < 8; t++) {
      const a = rnd(0, 6.28), r = Math.sqrt(rnd(.04, 1)); b.x = LX + Math.cos(a) * r * RX; b.z = LZ + Math.sin(a) * r * RZ;
      if (Math.hypot(b.x - player.x, b.z - player.z) > (first ? 13 : 9)) break; // no justo encima de la barca ni de la cámara
    }
    b.y0 = b.y = rnd(25.8, 30.2) + (b.bob ? 0 : 0); b.ang = rnd(0, 6.28); b.sp = rnd(.8, 1.5); b.st = 'up'; b.t = 0; b.sc = first ? 1 : .01; b.wob = 0;
  }
  const balls = Array.from({ length: BALLS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 })); let bi = 0;
  const rad = b => BR * (b.kind === 'g' ? .72 : b.kind === 's' ? 1.05 : 1) * b.sc;
  function fire(target) {
    if (S.over || S.ammo <= 0) return false; S.ammo--; const b = balls[bi]; bi = (bi + 1) % BALLS;
    const ox = player.x, oy = player.y + 1.7, oz = player.z, SP = 24; let dx, dy, dz;
    if (target) { // adelantarse: apunta a donde estará el globo cuando llegue la bola
      const tt = Math.hypot(target.x - ox, target.z - oz) / SP, g = HOME > 0 ? 4 : 3;
      dx = target.x + target.vx * tt - ox; dz = target.z + target.vz * tt - oz; dy = target.y - oy + .5 * g * tt * tt;
    } else { camera.getWorldDirection(c.v3); dx = camera.position.x + c.v3.x * 34 - ox; dy = camera.position.y + c.v3.y * 34 - oy + 2; dz = camera.position.z + c.v3.z * 34 - oz; }
    const Ln = Math.hypot(dx, dy, dz) || 1;
    Object.assign(b, { on: true, x: ox, y: oy, z: oz, vx: dx / Ln * SP, vy: dy / Ln * SP, vz: dz / Ln * SP, t: 0 }); S.shots++; sfx('bubble'); return true;
  }
  function pop(b) {
    b.st = 'pop'; b.t = 0; const g = b.kind === 'g'; S.n = Math.min(TOTAL, S.n + (g ? 2 : 1)); S.hits++;
    sfx('pop'); sfx('coin'); c.burst(b.x, b.y, b.z, b.col); c.burst(b.x, b.y + .5, b.z, 0xffffff); c.puff(b.x, b.y + .8, b.z, g ? '🌟' : '⭐');
    if (S.n >= TOTAL && !S.over) { S.over = true; c.roundWon(); }
  }
  function spiked(b) { // globo gris con púas: cuesta 2 bolas (nunca monedas)
    b.wob = .6; S.ammo = Math.max(0, S.ammo - 2); S.spiked++; sfx('try'); c.puff(b.x, b.y + .6, b.z, '💥'); flash(c, 'rgba(255,90,90,.22)');
  }
  function onTap(e) { // tocar un globo dispara hacia él (con adelanto); las púas no se eligen
    if (e.target.closest?.('button') || S.cd > 0 || S.over) return; const r = c.host.getBoundingClientRect(); let best = null, bd = 130;
    for (const b of bs) { if (b.st !== 'up' || b.kind === 's') continue; const p = c.screenOf(b.x, b.y, b.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd) { bd = d; best = b; } }
    if (best && fire(best)) S.cd = .28;
  }
  c.host.addEventListener('pointerdown', onTap, true);
  const tmp = new THREE.Vector3();
  function paint(time) {
    const cx = camera.position.x, cz = camera.position.z;
    for (const b of bs) {
      const r = b.st === 'gone' ? 0 : rad(b) * (b.st === 'pop' ? 1 + b.t * 3 : 1), wx = b.wob > 0 ? Math.sin(time * 40) * .12 * b.wob : 0;
      if (b.st === 'gone' || r <= .001) { hideI(body, b.k); hideI(hi, b.k); hideI(str, b.k); if (b.si >= 0) for (let i = 0; i < 8; i++) hideI(spk, b.si * 8 + i); continue; }
      D.quaternion.identity(); D.position.set(b.x + wx, b.y, b.z); D.scale.set(r, r * 1.15, r); D.updateMatrix(); body.setMatrixAt(b.k, D.matrix);
      const dx = cx - b.x, dz = cz - b.z, dl = Math.hypot(dx, dz) || 1;
      D.position.set(b.x + wx + dx / dl * r * .55 - dz / dl * r * .25, b.y + r * .5, b.z + dz / dl * r * .55 + dx / dl * r * .25); D.scale.setScalar(r * .26); D.updateMatrix(); hi.setMatrixAt(b.k, D.matrix);
      const sl = b.st === 'pop' ? 0 : 1.7 * Math.max(.5, scale);
      D.position.set(b.x + wx, b.y - r * 1.15 - sl / 2, b.z); D.scale.set(1, sl, 1); D.rotation.z = Math.sin(time * 2 + b.ph) * .14; D.updateMatrix(); str.setMatrixAt(b.k, D.matrix); D.rotation.z = 0;
      if (b.si >= 0) for (let i = 0; i < 8; i++) {
        const d = dirs[i]; D.quaternion.setFromUnitVectors(UP, d); D.position.set(b.x + wx + d.x * r * .95, b.y + d.y * r * 1.1, b.z + d.z * r * .95); D.scale.setScalar(Math.max(.6, r)); D.updateMatrix(); spk.setMatrixAt(b.si * 8 + i, D.matrix);
      }
    }
    D.quaternion.identity(); body.instanceMatrix.needsUpdate = hi.instanceMatrix.needsUpdate = str.instanceMatrix.needsUpdate = spk.instanceMatrix.needsUpdate = true; void tmp;
  }
  return {
    prog: () => ({ n: S.n, total: TOTAL, ammo: S.ammo, ammoIcon: '⚪' }),
    press(hold) { S.firing = hold; if (hold && S.cd <= 0 && fire(null)) S.cd = .3; },
    update(dt, time) {
      S.cd -= dt; if (S.firing && S.cd <= 0 && fire(null)) S.cd = .3;
      for (const b of bs) {
        b.t += dt; b.wob = Math.max(0, b.wob - dt);
        if (b.st === 'up') {
          b.sc = Math.min(1, b.sc + dt * 2.5); b.ang += Math.sin(time * .4 + b.ph) * .35 * dt; const v = b.sp * SPD * (b.zig ? 2.2 : 1);
          let vx = Math.cos(b.ang) * v, vz = Math.sin(b.ang) * v; if (b.zig) { const z = Math.cos(time * 3 + b.ph) * 3 * SPD; vx += -Math.sin(b.ang) * z; vz += Math.cos(b.ang) * z; }
          b.vx = vx; b.vz = vz; b.x += vx * dt; b.z += vz * dt;
          if (((b.x - LX) / RX) ** 2 + ((b.z - LZ) / RZ) ** 2 > 1) b.ang = Math.atan2(LZ - b.z, LX - b.x) + rnd(-.4, .4);
          b.y = b.y0 + (b.bob ? Math.sin(time * 1.1 + b.ph) * b.bob : Math.sin(time * 1.3 + b.ph) * .12);
        } else if (b.st === 'pop') { if (b.t > .18) { b.st = 'gone'; b.t = 0; } }
        else if (!S.over && b.t > (b.kind === 'g' ? 5 : 1.1)) respawn(b);
      }
      for (let i = 0; i < BALLS; i++) {
        const b = balls[i]; if (!b.on) continue; b.t += dt;
        const sp = Math.hypot(b.vx, b.vy, b.vz) || 1; let tg = null, bd = 1e9;
        if (HOME > 0) for (const q of bs) { if (q.st !== 'up' || q.kind === 's') continue; const dx = q.x - b.x, dy = q.y - b.y, dz = q.z - b.z, d = Math.hypot(dx, dy, dz); if (d < 1.2 || d > 45) continue; if ((dx * b.vx + dy * b.vy + dz * b.vz) / (d * sp) < CONE) continue; if (d < bd) { bd = d; tg = q; } }
        if (tg) { const dx = tg.x - b.x, dy = tg.y - b.y, dz = tg.z - b.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, HOME * dt); b.vx += (dx / d * sp - b.vx) * k; b.vy += (dy / d * sp - b.vy) * k; b.vz += (dz / d * sp - b.vz) * k; } else b.vy -= (HOME > 0 ? 4 : 3) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        let done = false;
        for (const q of bs) if (q.st === 'up' && Math.hypot(q.x - b.x, (q.y - b.y) * .87, q.z - b.z) < rad(q) + .3) { if (q.kind === 's') spiked(q); else pop(q); done = true; break; }
        if (!done && (b.y < 23.8 || b.t > 2.8)) done = true;
        if (done) { b.on = false; hideI(ballIM, i); } else { D.position.set(b.x, b.y, b.z); D.scale.setScalar(1); D.updateMatrix(); ballIM.setMatrixAt(i, D.matrix); }
      }
      ballIM.instanceMatrix.needsUpdate = true; spk.instanceMatrix.needsUpdate = true; paint(time);
      if (!S.over && S.ammo <= 0 && !balls.some(q => q.on)) { S.over = true; c.roundLost(S.hits); }
    },
    cleanup() {
      c.host.removeEventListener('pointerdown', onTap, true); for (const m of [body, hi, str, spk, ballIM]) { group.remove(m); m.dispose(); }
      for (const g of [sphG, strG, spkG, ballG]) g.dispose(); for (const m of [bodyM, hiM, strM, spkM, ballM]) m.dispose();
    },
    debug: { bs, balls, S, fire, TOTAL, AMMO, HOME, BR,
      hit() { const q = bs.find(t => t.st === 'up' && t.kind !== 's'); if (q) pop(q); return S.n; },
      autoComplete() { let g = 40; while (S.n < TOTAL && !S.over && g--) { const q = bs.find(t => t.kind !== 's'); q.st = 'up'; pop(q); } },
      loseRound() { S.ammo = 0; for (const q of balls) q.on = false; } },
  };
}

// ================================================= ⭐ Atrapa estrellas en helicóptero =================================================
function starGeo() {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .46 : 1; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: .36, bevelEnabled: false }); g.translate(0, 0, -.18); return g;
}
export function estrellas(c) {
  const { player, sfx, group, easy, world } = c, L = clamp(c.level || 1, 1, 12), h = !!c.help, st = c.st;
  const TOTAL = 8 + Math.min(6, L), SH = Math.max(3, 7 - Math.floor(L / 2)) + (h ? 2 : 0);
  const CATCH = h ? 3.5 : Math.max(1.6, 3 - .12 * (L - 1)) * (easy ? 1.25 : 1), NC = Math.min(12, 2 + L), CS = (1 + .15 * (L - 1)) * (h ? .6 : 1) * (easy ? .8 : 1), CSIZE = (2 + .12 * (L - 1)) * (h ? .8 : 1);
  const CX = st.x, CZ = st.z, HALF = 31, NN = 6, NBIG = L >= 3 ? 1 : 0, NSTAR = NN + NBIG;
  const sg = starGeo(), sM = new THREE.MeshBasicMaterial({ color: GOLD }), sIM = new THREE.InstancedMesh(sg, sM, NSTAR); sIM.frustumCulled = false; group.add(sIM);
  const pg = new THREE.SphereGeometry(1, 10, 8), pM = new THREE.MeshBasicMaterial({ color: 0xffffff }), PUF = [[0, 0, 0, 1], [1.1, -.15, .25, .72], [-1.1, -.1, -.25, .78], [.3, .5, -.1, .7], [-.5, .35, .5, .6]], pIM = new THREE.InstancedMesh(pg, pM, NC * PUF.length); pIM.frustumCulled = false; group.add(pIM);
  const D = new THREE.Object3D(), S = { n: 0, caught: 0, shields: SH, grace: 2, over: false, level: L, help: h, hits: 0 };
  const free = (x, y, z) => !world.solidAt(Math.floor(x), Math.floor(y), Math.floor(z));
  const spots = (k, big) => { // sitio libre de bloques para una estrella
    for (let t = 0; t < 14; t++) {
      const x = CX + rnd(-HALF, HALF), z = CZ + rnd(-HALF, HALF), y = rnd(30, 50), o = L >= 3 && !big && k % 3 === 2, rad = o ? rnd(3, 5.5) : 0;
      if (Math.hypot(x - player.x, z - player.z) < 8 && Math.abs(y - player.y) < 6) continue;
      if (free(x, y, z) && (!o || [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => free(x + a * rad, y, z + b * rad)))) return { x, y, z, o, rad };
    } return { x: CX + rnd(-8, 8), y: 44, z: CZ + rnd(-8, 8), o: false, rad: 0 };
  };
  const glows = [];
  const stars = Array.from({ length: NSTAR }, (_, k) => {
    const big = k >= NN, s = { k, big, x: 0, y: 40, z: 0, cx: 0, cz: 0, rad: 0, o: false, ang: rnd(0, 6.28), w: rnd(.45, .8) * (Math.random() < .5 ? 1 : -1), life: 0, st: 'up', t: 0, sc: .01, ph: rnd(0, 6.28) };
    const g = glowSprite(c, 0xffd23f, big ? 8 : 5, .5); group.add(g); glows.push(g); place(s); s.sc = 1; return s;
  });
  function place(s) {
    const p = spots(s.k, s.big); s.cx = s.x = p.x; s.y = p.y; s.cz = s.z = p.z; s.o = p.o; s.rad = p.rad; s.st = 'up'; s.t = 0; s.sc = .01; s.life = rnd(9, 16) / (1 + .05 * L);
  }
  const nearest = () => { let b = null, bd = 1e9; for (const s of stars) { if (s.st !== 'up') continue; const d = Math.hypot(s.x - player.x, s.y - player.y, s.z - player.z); if (d < bd) { bd = d; b = s; } } return b; };
  // nubes de tormenta: bolas grises que derivan por la zona; cada una es un grupo de 5 esferas
  const clouds = Array.from({ length: NC }, (_, k) => {
    const s = CSIZE * rnd(.9, 1.15), cl = { k, s, x: 0, y: 40, z: 0, y0: 40, ang: rnd(0, 6.28), sp: rnd(1.4, 2.4), ph: rnd(0, 6.28), bolt: null };
    for (let t = 0; t < 12; t++) { cl.x = CX + rnd(-HALF, HALF); cl.z = CZ + rnd(-HALF, HALF); cl.y0 = cl.y = rnd(30, 50); if (Math.hypot(cl.x - player.x, cl.z - player.z) > 20) break; }
    cl.bolt = c.sprite('⚡', 1.6 * s * .7, group); return cl;
  });
  { const col = new THREE.Color(); for (let k = 0; k < NC; k++) for (let j = 0; j < PUF.length; j++) { col.setHSL(.62, .1, .3 + .12 * ((j + k) % 3) / 2); pIM.setColorAt(k * PUF.length + j, col); } pIM.instanceColor.needsUpdate = true; }
  // escudo de gracia (burbuja azul alrededor del helicóptero) y flecha suave hacia la estrella más cercana
  const shM = new THREE.MeshBasicMaterial({ color: 0x59d8ff, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), shG = new THREE.SphereGeometry(2.7, 16, 12), shield = new THREE.Mesh(shG, shM); shield.visible = false; shield.renderOrder = 4; group.add(shield);
  const arrow = new THREE.Group(), aM = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .92, depthTest: false, depthWrite: false, fog: false });
  const aCone = new THREE.ConeGeometry(.5, 1.5, 4), aShaft = new THREE.CylinderGeometry(.14, .14, 1.1, 6); aCone.rotateX(Math.PI / 2); aShaft.rotateX(Math.PI / 2); aShaft.translate(0, 0, -.9); aCone.translate(0, 0, .55);
  arrow.add(new THREE.Mesh(aCone, aM), new THREE.Mesh(aShaft, aM)); arrow.renderOrder = 6; for (const o of arrow.children) o.frustumCulled = false; group.add(arrow);
  const tgt = new THREE.Vector3();
  function collect(s) {
    if (s.st !== 'up') return; s.st = 'got'; s.t = 0; S.n = Math.min(TOTAL, S.n + (s.big ? 2 : 1)); S.caught++; S.hits = S.caught;
    sfx('star'); sfx('coin'); c.burst(s.x, s.y, s.z, GOLD); c.burst(s.x, s.y, s.z, 0xffffff); c.puff(s.x, s.y + .5, s.z, s.big ? '🌟' : '⭐');
    if (S.n >= TOTAL && !S.over) { S.over = true; c.roundWon(); }
  }
  function touch(cl) { // choque suave con una nube: gasta un escudo, rebota y da 1,5 s de gracia
    S.grace = 1.5; S.shields = Math.max(0, S.shields - 1); sfx('try'); flash(c, 'rgba(255,255,255,.4)');
    let dx = player.x - cl.x, dz = player.z - cl.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; c.nudge?.(dx * 1.6, dz * 1.6);
    const v = c.vehicle?.(); if (v) { v.speed = Math.min(v.speed, 0) - 1.5; v.vy = player.y > cl.y ? 1.4 : -1.4; }
    if (S.shields <= 0 && !S.over) { S.over = true; c.roundLost(S.caught); }
  }
  return {
    prog: () => ({ n: S.n, total: TOTAL, ammo: S.shields, ammoIcon: '🛡️' }),
    press() {},
    update(dt, time) {
      S.grace = Math.max(0, S.grace - dt); const px = player.x, py = player.y + 1, pz = player.z;
      for (const s of stars) {
        if (s.st === 'up') {
          s.sc = Math.min(1, s.sc + dt * 3); if (s.o) { s.ang += s.w * dt; s.x = s.cx + Math.cos(s.ang) * s.rad; s.z = s.cz + Math.sin(s.ang) * s.rad; }
          const d = Math.hypot(s.x - px, s.y - py, s.z - pz);
          if (d < CATCH * (s.big ? 1.35 : 1) && !S.over) collect(s);
          else if (L >= 5 && !S.over && (s.life -= dt) <= 0) { if (d < 10) s.life = 3; else { s.st = 'fade'; s.t = 0; } }
        } else if (s.st === 'got') { s.t += dt; s.sc = Math.max(0, 1 - s.t * 5); if (s.t > .9) place(s); else if (s.t > .25) s.sc = 0; }
        else if (s.st === 'fade') { s.t += dt; s.sc = Math.max(0, 1 - s.t * 2.2); if (s.t > .5) place(s); }
        const q = s.big ? 1.7 : 1.05, z = s.sc * q; D.position.set(s.x, s.y + Math.sin(time * 2 + s.ph) * .25, s.z); D.rotation.set(Math.sin(time + s.ph) * .15, time * 1.7 + s.ph, 0); D.scale.setScalar(Math.max(.001, z)); D.updateMatrix(); sIM.setMatrixAt(s.k, D.matrix);
        const g = glows[s.k]; g.position.set(s.x, s.y, s.z); g.material.opacity = (.35 + .2 * Math.sin(time * 4 + s.ph)) * s.sc; g.scale.setScalar((s.big ? 8 : 5) * Math.max(.01, s.sc));
      }
      D.rotation.set(0, 0, 0); sIM.instanceMatrix.needsUpdate = true;
      for (const cl of clouds) {
        cl.ang += Math.sin(time * .3 + cl.ph) * .5 * dt; const v = cl.sp * CS; cl.x += Math.cos(cl.ang) * v * dt; cl.z += Math.sin(cl.ang) * v * dt;
        if (Math.abs(cl.x - CX) > HALF + 6 || Math.abs(cl.z - CZ) > HALF + 6) cl.ang = Math.atan2(CZ - cl.z, CX - cl.x) + rnd(-.5, .5);
        cl.y = clamp(cl.y0 + Math.sin(time * .5 + cl.ph) * 2, 29, 52);
        for (let j = 0; j < PUF.length; j++) { const p = PUF[j]; D.position.set(cl.x + p[0] * cl.s, cl.y + p[1] * cl.s, cl.z + p[2] * cl.s); D.scale.setScalar(p[3] * cl.s * (1 + Math.sin(time * 1.5 + j + cl.ph) * .04)); D.updateMatrix(); pIM.setMatrixAt(cl.k * PUF.length + j, D.matrix); }
        cl.bolt.position.set(cl.x, cl.y - cl.s * .95, cl.z); cl.bolt.visible = Math.sin(time * 5 + cl.ph) > -.3;
        if (S.grace <= 0 && !S.over) { const dh = Math.hypot(px - cl.x, pz - cl.z), dv = Math.abs(py - cl.y); if (dh < (1.3 * cl.s + 1.0) * (h ? .85 : 1) && dv < .9 * cl.s + 1.3) touch(cl); }
      }
      pIM.instanceMatrix.needsUpdate = true;
      shield.visible = S.grace > 0 && Math.sin(time * 22) > -.4; shield.position.set(px, py, pz);
      const n = nearest();
      if (n && !S.over) {
        const d = Math.hypot(n.x - px, n.y - py, n.z - pz); arrow.visible = d > CATCH + 2.5; tgt.set(n.x - px, n.y - py, n.z - pz).normalize();
        arrow.position.set(px + tgt.x * 4.4, py + 1.4 + tgt.y * 4.4, pz + tgt.z * 4.4); arrow.lookAt(n.x, n.y, n.z); arrow.scale.setScalar(1 + .12 * Math.sin(time * 6));
      } else arrow.visible = false;
    },
    cleanup() {
      for (const m of [sIM, pIM, shield, arrow]) { group.remove(m); } sIM.dispose(); pIM.dispose();
      for (const g of glows) { group.remove(g); g.material.dispose(); } for (const cl of clouds) c.dropSprite(cl.bolt);
      for (const x of [sg, pg, shG, aCone, aShaft, sM, pM, shM, aM]) x.dispose();
    },
    debug: { stars, clouds, S, TOTAL, CATCH, hit() { const s = stars.find(q => q.st === 'up'); if (s) collect(s); return S.n; },
      ram() { const cl = clouds[0]; cl.x = player.x; cl.z = player.z; cl.y = cl.y0 = player.y + 1; S.grace = 0; },
      autoComplete() { let g = 40; while (S.n < TOTAL && !S.over && g--) { const s = stars[g % stars.length]; s.st = 'up'; collect(s); } },
      loseRound() { if (S.over) return; S.over = true; S.shields = 0; c.roundLost(S.caught); } },
  };
}
