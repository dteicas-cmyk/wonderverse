// Sorpresas de la mina, parte 1 (la tanda 5): 👻 vagoneta fantasma → cofre · 🪨 derrumbe + mini excavadora · 🧱 pared falsa con salita secreta (ver minesurprise.js).
// Cada clase es makeX(X, W, piso) → sorpresa | null (null = no hay sitio válido). Una sorpresa es { update(dt, t), end(done), tap?, info(), engaged, done }.
// X = caja de herramientas del director (mundo, búsqueda de suelo W, premios, cofre, avisos...).
import * as THREE from '../vendor/three/three.module.js';
import { B } from './world.js';
import { createCart } from './rails.js';
import { part, merge } from './vox.js';

export const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1];
// Minerales que da cada piso (para cofres, topos y rocas): basic = los de siempre, rare = uno más raro
export const ORE_KEYS = { 1: { basic: ['carbon', 'hierro', 'cobre'], rare: ['esmeralda'] }, 2: { basic: ['cobre', 'amatista'], rare: ['rubi', 'esmeralda'] }, 3: { basic: ['amatista', 'rubi'], rare: ['diamante', 'luna'] } };
export const ORE_BLOCK = { 1: [B.CARBON, B.HIERRO, B.COBRE, B.CARBON, B.HIERRO, B.ESMERALDA], 2: [B.AMATISTA, B.RUBI, B.AMATISTA, B.COBRE], 3: [B.DIAMANTE, B.AMATISTA, B.DIAMANTE, B.PIEDRA_LUNA] };

const GREYS = [0x8a8f98, 0x9aa0a8, 0x777c85, 0xa8aeb6];
const D = new THREE.Object3D();
const put = (im, i, x, y, z, s, ry = 0, rz = 0, sy = s) => { D.position.set(x, y, z); D.rotation.set(0, ry, rz); D.scale.set(s, sy, s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); };

// ============================================================ 👻 vagoneta fantasma
export function makeGhost(X, W, f) {
  const { player, scene, sfx, parts } = X; const px = player.x, pz = player.z;
  let goals = []; for (let i = 1; i < W.n; i++) if (W.ds[i] >= 40 && W.ds[i] <= 70 && Math.hypot(W.xs[i] + .5 - px, W.zs[i] + .5 - pz) >= 22) goals.push(i);
  if (!goals.length) for (let i = 1; i < W.n; i++) if (W.ds[i] >= 26 && Math.hypot(W.xs[i] + .5 - px, W.zs[i] + .5 - pz) >= 14) goals.push(i);
  if (!goals.length) return null;
  const idx = X.pathTo(W, X.pick(goals)), n = idx.length, P = [];
  for (let k = 0; k < n; k++) { // puntos del camino, suavizados (media de ±2 celdas) para que no vaya a saltitos por las esquinas
    let sx = 0, sy = 0, sz = 0, c = 0; for (let j = Math.max(0, k - 2); j <= Math.min(n - 1, k + 2); j++) { sx += W.xs[idx[j]] + .5; sy += W.ys[idx[j]]; sz += W.zs[idx[j]] + .5; c++; }
    P.push([k === 0 || k === n - 1 ? W.xs[idx[k]] + .5 : sx / c, sy / c, k === 0 || k === n - 1 ? W.zs[idx[k]] + .5 : sz / c]);
  }
  const S = [0]; for (let k = 1; k < n; k++) S.push(S[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1], P[k][2] - P[k - 1][2]));
  const len = S[n - 1], stopAt = len - 2.2, at = (s, out) => { s = Math.max(0, Math.min(len, s)); let k = 1; while (k < n - 1 && S[k] < s) k++; const u = (s - S[k - 1]) / Math.max(1e-6, S[k] - S[k - 1]); for (let i = 0; i < 3; i++) out[i] = P[k - 1][i] + (P[k][i] - P[k - 1][i]) * u; return out; };
  // la vagoneta: la misma de las vías, transparente y brillante (azul blanquecino), con un halo y chispitas
  const cart = createCart({ ore: false }), ghostMat = new THREE.MeshBasicMaterial({ color: 0xaee8ff, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
  cart.traverse(m => { if (m.isMesh) { m.material.dispose?.(); m.material = ghostMat; } });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowTex, color: 0x7fd6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })); halo.scale.set(3.6, 3.6, 1); halo.position.y = .5; halo.renderOrder = 3; cart.add(halo);
  const A = [0, 0, 0], Bp = [0, 0, 0], C = [0, 0, 0]; let gs = Math.min(6, stopAt * .4), waiting = false, wheel = 0, boopT = .4, sparkT = 0, tt = 0, arrived = false, opened = false, fade = 1, tOpen = 0, ch = null;
  scene.add(cart); X.objs.push(cart); cart.visible = false;
  const ptr = X.pointer('👻', 92); let ptrOn = true; const place = () => {
    at(gs, A); at(gs + .7, Bp); at(gs - .7, C); const yaw = Math.atan2(-(Bp[0] - C[0]), -(Bp[2] - C[2])), pitch = Math.atan2(Bp[1] - C[1], Math.hypot(Bp[0] - C[0], Bp[2] - C[2]) || 1);
    cart.position.set(A[0], A[1] + .12 + Math.sin(tt * 3) * .05, A[2]); cart.rotation.set(pitch, yaw, Math.sin(tt * 2) * .05, 'YXZ'); cart.spin(wheel);
  };
  place(); cart.visible = true;
  const s = {
    kind: 'fantasma', done: false, engaged: true, path: P, len,
    update(dt, t) {
      tt += dt; const dist = Math.hypot(player.x - cart.position.x, player.z - cart.position.z), vy = Math.abs(player.y - cart.position.y);
      s.engaged = dist < 12 && vy < 8;
      if (!arrived) {
        waiting = waiting ? dist > 8 : dist > 10; // espera si Ian se queda atrás (>10); sigue cuando se acerca (<8)
        const v = waiting ? 0 : dist < 4 ? 7 : dist < 7 ? 5.4 : 3.6; gs = Math.min(stopAt, gs + v * dt); wheel += v * dt * 2.2;
        boopT -= dt; if (boopT <= 0 && !waiting) { boopT = 1.5; sfx('boop'); }
        sparkT -= dt; if (sparkT <= 0 && v > 0) { sparkT = .12; at(gs - 1.1, C); parts.burst(Math.floor(C[0]), Math.floor(C[1] + .3), Math.floor(C[2]), Math.random() < .5 ? 0xbff4ff : Math.random() < .5 ? 0xffffff : 0x9ad8ff); }
        if (gs >= stopAt - .01) { // llegó: aparece el cofre un poco más allá (con brillos y un sonido)
          arrived = true; at(len, A); at(len - 1.2, Bp); sfx('star'); sfx('boop'); for (const c of [0xffd23f, 0xffffff, 0x9ad8ff]) parts.burst(Math.floor(A[0]), Math.floor(A[1] + 1), Math.floor(A[2]), c);
          ch = X.chest(A[0], A[1], A[2], Math.atan2(Bp[0] - A[0], Bp[2] - A[2]), f, () => { opened = true; tOpen = 0; });
        }
      }
      ptrOn = !arrived; ptr.update(cart.position.x, cart.position.y + 1.9, cart.position.z, ptrOn);
      if (opened) { tOpen += dt; fade = Math.max(0, 1 - tOpen / 1.2); if (tOpen > 2.4) s.done = true; } // tras abrir el cofre, la vagoneta se desvanece
      ghostMat.opacity = (.42 + .14 * Math.sin(t * 5)) * fade; halo.material.opacity = .55 * fade; halo.scale.setScalar(3.6 * (.6 + .4 * fade)); cart.visible = fade > .02; place();
    },
    end() { if (ch && !ch.opened) ch.gone = true; if (!opened) for (const c of [0xbff4ff, 0xffffff]) parts.burst(Math.floor(cart.position.x), Math.floor(cart.position.y + 1), Math.floor(cart.position.z), c); ptr.dispose(); scene.remove(cart); cart.dispose(); ghostMat.dispose(); halo.material.dispose(); const i = X.objs.indexOf(cart); if (i >= 0) X.objs.splice(i, 1); },
    info: () => ({ gs: +gs.toFixed(1), len: +len.toFixed(1), stopAt: +stopAt.toFixed(1), waiting, arrived, opened, pos: cart.position.toArray().map(v => +v.toFixed(1)), chest: ch && { x: ch.x, y: ch.y, z: ch.z } }),
    clear() { gs = stopAt; return true; }, goTo(k) { gs = Math.min(stopAt, k); },
  };
  return s;
}

// ============================================================ 🪨 derrumbe + mini excavadora
const run = (X, x, y, z, dx, dz) => { let n = 1; for (let k = 1; k <= 5; k++) if (X.free(x + dx * k, y, z + dz * k)) n++; else break; for (let k = 1; k <= 5; k++) if (X.free(x - dx * k, y, z - dz * k)) n++; else break; return n; };
export function makeCollapse(X, W, f) {
  const { player, scene, sfx, parts, digger } = X; if (!digger) return null;
  let site = null;
  for (const i of X.shuffled(0, W.n, 4000)) {
    const d = W.ds[i]; if (d < 9 || d > 24) continue; const x = W.xs[i], y = W.ys[i], z = W.zs[i]; if (X.inStation(x, z)) continue;
    const wx = run(X, x, y, z, 1, 0), wz = run(X, x, y, z, 0, 1); let ax, az;
    if (wx <= 3 && wz >= 6) { ax = 0; az = 1; } else if (wz <= 3 && wx >= 6) { ax = 1; az = 0; } else continue;
    if (!X.free(x + ax * 2, y, z + az * 2) || !X.free(x - ax * 2, y, z - az * 2)) continue;
    site = { i, x, y, z, ax, az }; break;
  }
  if (!site) return null;
  const { ax, az } = site, ppx = -az, ppz = ax, cx = site.x + .5, cz = site.z + .5, y0 = site.y;
  // las piedras: 2 por columna del pasillo (hasta 3 columnas) + las que haga falta encima, 8 en total; 3 llevan menas a la vista
  const rocks = [], oreAt = new Set(); while (oreAt.size < 3) oreAt.add(X.irnd(0, 7));
  const slots = []; for (const o of [-1, 0, 1]) if (X.free(site.x + ppx * o, y0, site.z + ppz * o)) for (const a of [-.5, .5]) slots.push([a, o, .58, .62 + Math.random() * .15]);
  while (slots.length < 8) slots.push([Math.random() * .8 - .4, Math.random() - .5, 1.28, .5 + Math.random() * .15]); slots.length = 8;
  const rockG = merge([part(new THREE.DodecahedronGeometry(1, 0), 0, 0, 0, 0xffffff)]), oreG = merge([part(new THREE.OctahedronGeometry(1, 0), 0, 0, 0, 0xffffff)]), mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const rim = new THREE.InstancedMesh(rockG, mat, 8), oim = new THREE.InstancedMesh(oreG, mat, 9); rim.frustumCulled = oim.frustumCulled = false;
  for (let k = 0; k < 8; k++) {
    const [a, o, h, s] = slots[k], r = { k, x: cx + ax * a + ppx * o, z: cz + az * a + ppz * o, y: y0 + h, s, sy: s * (.75 + Math.random() * .2), ry: Math.random() * 6.28, rz: (Math.random() - .5) * .4, st: 'fall', t: -k * .06, ore: oreAt.has(k) ? X.pickKey(f, true) : null, y1: y0 + h };
    rocks.push(r); rim.setColorAt(k, new THREE.Color(GREYS[k % 4]));
  }
  let oi = 0; for (const r of rocks) if (r.ore) { r.oi = oi; for (let j = 0; j < 3; j++) oim.setColorAt(oi + j, new THREE.Color(ORE_COLORS[r.ore])); oi += 3; }
  oim.count = oi; for (let j = oi; j < 9; j++) put(oim, j, 0, -99, 0, .01);
  scene.add(rim, oim); X.objs.push(rim, oim);
  const draw = r => { // dibuja la piedra (y sus motitas de mena)
    put(rim, r.k, r.x, r.y, r.z, r.s * (r.sc ?? 1), r.ry, r.rz, r.sy * (r.sc ?? 1));
    if (r.ore) for (let j = 0; j < 3; j++) { const an = r.ry + j * 2.1, sc = (r.sc ?? 1) * .2; put(oim, r.oi + j, r.x + Math.cos(an) * r.s * .8 * (r.sc ?? 1), r.y + r.sy * (.25 + j * .12) * (r.sc ?? 1), r.z + Math.sin(an) * r.s * .8 * (r.sc ?? 1), sc, an, 0.4); }
  };
  for (const r of rocks) { r.y = r.y1 + 3 + r.k * .2; draw(r); }
  rim.instanceMatrix.needsUpdate = true; oim.instanceMatrix.needsUpdate = true; if (rim.instanceColor) rim.instanceColor.needsUpdate = true; if (oim.instanceColor) oim.instanceColor.needsUpdate = true;
  // la excavadora: aparcada unos 6 pasos antes de las piedras (en el camino de Ian), mirándolas
  const chain = X.pathTo(W, site.i), di = chain[Math.max(1, chain.length - 7)], dxp = W.xs[di] + .5, dzp = W.zs[di] + .5, dyaw = Math.atan2(-(cx - dxp), -(cz - dzp));
  digger.show(dxp, W.ys[di], dzp, dyaw);
  const pPile = X.pointer('🪨', 86), pDig = X.pointer('🚜', 92), Bk = { x: 0, z: 0 }, K = digger.v.reach || 1;
  X.shake(900, 4); sfx('rumble'); for (const r of rocks) X.later(() => { parts.burst(Math.floor(r.x), Math.floor(y0 + 1), Math.floor(r.z), r.k % 2 ? 0x9a8f80 : 0xc9bfae); }, 120 + r.k * 90);
  X.later(() => sfx('place'), 600);
  let mounted = false, cd = 0, tt = 0, phase = 1, cel = 0, paid = false, left = 8;
  const rewardAt = { x: cx, y: y0 + 1, z: cz };
  const gone = (r, silent) => { if (r.st === 'gone') return; r.st = 'gone'; r.sc = 0; draw(r); put(rim, r.k, 0, -99, 0, .01); if (r.ore) for (let j = 0; j < 3; j++) put(oim, r.oi + j, 0, -99, 0, .01); rim.instanceMatrix.needsUpdate = oim.instanceMatrix.needsUpdate = true; left--; if (!silent) { sfx('break'); parts.burst(Math.floor(r.x), Math.floor(y0 + 1), Math.floor(r.z), 0xa8aeb6); parts.burst(Math.floor(r.x + .5), Math.floor(y0 + 1.5), Math.floor(r.z), 0xd9dee6); } };
  const s = {
    kind: 'derrumbe', done: false, engaged: true, rocks, digger: { x: dxp, y: W.ys[di], z: dzp },
    update(dt, t) {
      tt += dt; const dv = digger.v; mounted = !!digger.riding; if (mounted && phase === 1) { phase = 2; sfx('ok'); }
      s.engaged = mounted || Math.hypot(player.x - cx, player.z - cz) < 16;
      let any = false;
      for (const r of rocks) {
        if (r.st === 'fall') { r.t += dt; if (r.t > 0) { const u = Math.min(1, r.t / .45); r.y = r.y1 + (1 - u * u) * (3 + r.k * .2); if (u >= 1) { r.st = 'idle'; r.y = r.y1; sfx('place'); } } any = true; draw(r); }
        else if (r.st === 'lift') { // la pala la recoge: vuela hasta ella y se deshace
          r.t += dt; const p = Math.min(1, r.t / .7); dv.bucket(Bk); const up = Math.min(1, p / .5), e = up * up * (3 - 2 * up);
          r.x = r.fx + (Bk.x - r.fx) * e; r.z = r.fz + (Bk.z - r.fz) * e; r.y = r.fy + (y0 + 1.2 - r.fy) * e + Math.sin(Math.PI * p) * 1.2 * K + Math.max(0, p - .5) * 1.0; r.sc = p < .6 ? 1 : Math.max(.05, 1 - (p - .6) / .4); draw(r); any = true;
          if (p >= 1) gone(r);
        }
        if (r.st === 'idle' && !mounted) { // sólidas para Ian a pie: lo empujan suave hacia fuera (nada hace daño)
          const ddx = player.x - r.x, ddz = player.z - r.z, d = Math.hypot(ddx, ddz), R = r.s * .92 + .32;
          if (d < R && player.y < r.y1 + 1.5) { const k = d > .01 ? (R - d) / d : 0; if (d > .01) { player.x += ddx * k; player.z += ddz * k; } else { player.x += ax * .3; player.z += az * .3; } }
        }
      }
      if (any) { rim.instanceMatrix.needsUpdate = true; oim.instanceMatrix.needsUpdate = true; }
      if (mounted && phase === 2) { // auto-recoger: piedras a menos de 2,7 de la pala (o bajo el cuerpo)
        dv.bucket(Bk); cd -= dt;
        if (cd <= 0 && !dv.scooping()) { let b = null, bd = 2.7 * K + .1; for (const r of rocks) if (r.st === 'idle') { const d = Math.min(Math.hypot(r.x - Bk.x, r.z - Bk.z), Math.hypot(r.x - dv.x, r.z - dv.z) + 1.1 * K); if (d < bd) { bd = d; b = r; } } if (b) { b.st = 'lift'; b.t = 0; b.fx = b.x; b.fy = b.y; b.fz = b.z; dv.scoop(); sfx('place'); cd = .6; } }
      }
      if (phase < 3 && left <= 0 && !any) { phase = 3; cel = 0; }
      if (phase === 3) { cel += dt; if (!paid) { paid = true; s.reward(); } if (cel > 1.4 && digger.visible) { const dv2 = digger.v; sfx('pop'); for (const c of [0xffc61a, 0xffffff, 0xd9dee6]) parts.burst(Math.floor(dv2.x), Math.floor(dv2.y + 1), Math.floor(dv2.z), c); digger.hide(); } if (cel > 2.6) s.done = true; }
      // avisos: la excavadora hasta que se monta; luego las piedras
      pDig.update(dv.x, dv.y + 3.3 * K, dv.z, phase === 1 && !mounted && digger.visible); let b = null, bd = 1e9;
      if (phase === 2) for (const r of rocks) if (r.st === 'idle') { const d = Math.hypot(r.x - player.x, r.z - player.z); if (d < bd) { bd = d; b = r; } }
      pPile.update(b ? b.x : cx, y0 + 2.4, b ? b.z : cz, phase <= 2 && left > 0);
    },
    reward() { // fiesta: 10-15 monedas + las menas que escondían las piedras con motitas
      sfx('fanfare'); sfx('party'); X.coins(X.irnd(10, 15), '🪨'); const keys = rocks.filter(r => r.ore).map(r => r.ore), p = X.screenOf(rewardAt.x, rewardAt.y, rewardAt.z); X.minerals(keys, p);
      for (const c of [0xffd23f, 0xd9dee6, 0xffffff]) parts.burst(Math.floor(cx), Math.floor(y0 + 1), Math.floor(cz), c);
    },
    tap(lx, ly, tool) { // plan B: con el pico ⛏️ se rompe una piedra tocándola
      if (tool !== 'pick' || phase > 2) return false; let b = null, bd = 100;
      for (const r of rocks) if (r.st === 'idle') { const q = X.screenOf(r.x, r.y, r.z); if (!q) continue; const d = Math.hypot(q.x - lx, q.y - ly); if (d < bd && Math.hypot(r.x - player.x, r.z - player.z) < 9 + 2) { bd = d; b = r; } }
      if (!b) return false; gone(b); return true;
    },
    end(done) {
      for (const r of rocks) if (r.st !== 'gone') { parts.burst(Math.floor(r.x), Math.floor(y0 + 1), Math.floor(r.z), 0xa8aeb6); gone(r, true); }
      if (digger.visible) { const dv = digger.v; for (const c of [0xffc61a, 0xffffff]) parts.burst(Math.floor(dv.x), Math.floor(dv.y + 1), Math.floor(dv.z), c); digger.hide(); }
      pPile.dispose(); pDig.dispose(); scene.remove(rim, oim); rim.dispose(); oim.dispose(); rockG.dispose(); oreG.dispose(); mat.dispose(); for (const o of [rim, oim]) { const i = X.objs.indexOf(o); if (i >= 0) X.objs.splice(i, 1); }
    },
    info: () => ({ phase, left, mounted, digger: s.digger, pile: { x: cx, y: y0, z: cz, ax, az } }),
    clear() { for (const r of rocks) if (r.st !== 'gone') { r.st = 'idle'; gone(r); } phase = 3; cel = 0; return true; },
  };
  return s;
}
export const ORE_COLORS = { carbon: 0x3a3d46, hierro: 0xe6b894, cobre: 0xe8863a, esmeralda: 0x30e070, amatista: 0xb06aff, rubi: 0xff3a5c, diamante: 0x2fe0ff, luna: 0xe8f4ff };

// ============================================================ 🧱 pared falsa (y su salita secreta)
// Sitio: una pared de roca natural pegada a un sitio libre, con 3x3 de roca delante y una salita de 3x3x3 detrás, todo roca sin tocar (ni cambios del jugador).
export function wallSpot(X, W, deep, dmin = 6, dmax = 26, pred = null) {
  const M = X.M(), far = (x, y, z) => M.secretRooms.every(r => Math.hypot(r.x - x, r.y - y, r.z - z) > 14);
  for (const i of X.shuffled(0, W.n, 500)) {
    const d = W.ds[i]; if (d < dmin || d > dmax) continue; const x = W.xs[i], y = W.ys[i], z = W.zs[i]; if (X.inStation(x, z)) continue;
    for (let q0 = 0; q0 < 4; q0++) {
      const q = (q0 + i) & 3, ax = DX[q], az = DZ[q], px = -az, pz = ax; let ok = true;
      for (let t = -1; t <= 1 && ok; t++) for (let h = 0; h < 3 && ok; h++) if (!X.rock(x + ax + px * t, y + h, z + az + pz * t)) ok = false;
      if (!ok) continue;
      if (deep) {
        if (!far(x + ax * 3, y, z + az * 3)) continue;
        for (let k = 2; k <= 4 && ok; k++) for (let t = -1; t <= 1 && ok; t++) for (let h = 0; h < 3 && ok; h++) if (!X.rock(x + ax * k + px * t, y + h, z + az * k + pz * t)) ok = false;
        for (let k = 1; k <= 5 && ok; k++) for (let t = -2; t <= 2 && ok; t++) for (let h = -1; h <= 3 && ok; h++) { const xx = x + ax * k + px * t, yy = y + h, zz = z + az * k + pz * t; if (!X.world.solidAt(xx, yy, zz) || !X.world.get(xx, yy, zz)) ok = false; }
        if (!ok) continue;
      } else for (let k = 2; k <= 2 && ok; k++) for (let t = -1; t <= 1 && ok; t++) for (let h = 0; h < 3 && ok; h++) if (!X.world.solidAt(x + ax * k + px * t, y + h, z + az * k + pz * t)) ok = false;
      if (ok) { const site = { i, x, y, z, q, ax, az, px, pz }; if (!pred || pred(site)) return site; }
    }
  }
  return null;
}
export function makeWall(X, W, f) {
  const { player, world, parts, sfx } = X, site = wallSpot(X, W, true); if (!site) return null;
  const { x, y, z, q, ax, az, px, pz } = site;
  for (let t = -1; t <= 1; t++) for (let h = 0; h < 3; h++) world.set(x + ax + px * t, y + h, z + az + pz * t, B.GRIETA);
  for (let k = 2; k <= 4; k++) for (let t = -1; t <= 1; t++) for (let h = 0; h < 3; h++) world.set(x + ax * k + px * t, y + h, z + az * k + pz * t, B.AIR);
  world.set(x + ax * 5, y + 1, z + az * 5, B.FAROL); // un farolillo al fondo de la salita
  const room = { x: x + ax * 3, y, z: z + az * 3, d: q, f, o: 0 };
  X.upd(m => { m.secretRooms.push(room); if (m.secretRooms.length > 24) m.secretRooms.shift(); }); X.save.saveNow?.();
  const gx = x + ax + .5, gz = z + az + .5, gy = y + 1.5, ptr = X.pointer('✨', 84); let glintT = 1, phase = 1, tt = 0;
  const isOpen = () => { const e = X.M().secretRooms.find(r => r.x === room.x && r.y === room.y && r.z === room.z); return !e || !!e.o; };
  const s = {
    kind: 'pared', done: false, engaged: false, room,
    update(dt) {
      tt += dt; const d = Math.hypot(player.x - gx, player.z - gz); s.engaged = d < 12 && Math.abs(player.y - y) < 6;
      if (phase === 1) { // ✨ cada pocos segundos en la pared agrietada
        glintT -= dt; if (glintT <= 0 && d < 34) { glintT = 3; for (const c of [0xffffff, 0xfff0a0, 0xffd23f]) parts.burst(gx - .5 - ax * .3 + (Math.random() - .5) * 2 * Math.abs(px), gy - 1 + Math.random() * 2, gz - .5 - az * .3 + (Math.random() - .5) * 2 * Math.abs(pz), c); if (d < 16) sfx('glint'); }
        ptr.update(gx, gy + .9, gz, world.get(Math.floor(gx), y + 1, Math.floor(gz)) === B.GRIETA);
      } else { ptr.hide(); if (isOpen()) { s.done = true; } }
    },
    onCrumble(r) { if (r.x === room.x && r.y === room.y && r.z === room.z) phase = 2; },
    end() { ptr.dispose(); },
    info: () => ({ phase, room, g: { x: gx, y: gy, z: gz }, open: isOpen() }),
    clear() { const r = roomAt(X, Math.floor(gx), y + 1, Math.floor(gz)); if (r) { crumbleRoom(X, r, Math.floor(gx), y + 1, Math.floor(gz)); phase = 2; } return !!r; },
  };
  return s;
}
// ---- la salita (sirve tanto con la sorpresa activa como si se rompió más tarde) ----
export function roomAt(X, x, y, z) { // la pared falsa que contiene esa celda de GRIETA
  for (const r of X.M().secretRooms) { const ax = DX[r.d], az = DZ[r.d], gx = r.x - ax * 2, gz = r.z - az * 2, dx = x - gx, dz = z - gz, al = dx * ax + dz * az, pe = Math.abs(dx * -az + dz * ax); if (al === 0 && pe <= 1 && y >= r.y && y <= r.y + 2) return { ...r }; }
  return null;
}
const roomKey = r => r.x + ',' + r.y + ',' + r.z;
function spawnRoomChest(X, r) {
  const key = roomKey(r); for (const c of X.chestsAll) if (c.roomKey === key && !c.gone) return c;
  const ax = DX[r.d], az = DZ[r.d]; const c = X.chest(r.x + .5, r.y, r.z + .5, Math.atan2(-ax, -az), r.f, () => { X.upd(m => { const e = m.secretRooms.find(q => q.x === r.x && q.y === r.y && q.z === r.z); if (e) e.o = 1; }); X.save.saveNow?.(); });
  c.roomKey = key; return c;
}
export function crumbleRoom(X, r) { // la pared se deshace entera (3x3) y aparece el cofre de la salita
  const ax = DX[r.d], az = DZ[r.d], px = -az, pz = ax, gx = r.x - ax * 2, gz = r.z - az * 2; let n = 0;
  for (let t = -1; t <= 1; t++) for (let h = 0; h < 3; h++) { const xx = gx + px * t, yy = r.y + h, zz = gz + pz * t; if (X.world.get(xx, yy, zz) === B.GRIETA) { X.world.set(xx, yy, zz, B.AIR); if (n++ % 2 === 0) X.parts.burst(xx, yy, zz, n % 4 ? 0x8d8a94 : 0xc9bfae); } }
  X.sfx('break'); X.sfx('rumble'); X.shake(500, 2.5); for (const c of [0xffd23f, 0xffffff]) X.parts.burst(r.x, r.y + 1, r.z, c);
  if (!r.o) spawnRoomChest(X, r);
}
export function pendingRooms(X) { // salitas ya abiertas cuyo cofre aún no se ha cogido (por ejemplo, tras recargar): vuelve a salir el cofre
  const px = X.player.x, pz = X.player.z, py = X.player.y;
  for (const r of X.M().secretRooms) {
    if (r.o || Math.hypot(r.x - px, r.z - pz) > 36 || Math.abs(r.y - py) > 12 || !X.world.loaded(r.x, r.z)) continue;
    const ax = DX[r.d], az = DZ[r.d], gx = r.x - ax * 2, gz = r.z - az * 2, id = X.world.get(gx, r.y + 1, gz);
    if (id === B.AIR) spawnRoomChest(X, r);
  }
}
