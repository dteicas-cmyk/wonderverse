// V-9 Feria: los tres minijuegos (🎯 tiro al blanco, 🎳 bolos, 🎣 pesca de premios). Los crea fair.js con un contexto `c` (ver createFair).
// Sin texto, sin tiempo, sin fallos que quiten nada: tras 3 fallos seguidos el juego ayuda (más puntería, más lento, objetivos que brillan).
// Cada juego devuelve { prog() -> {n,total,extra}, update(dt,time), cleanup(), press(hold), debug }.
import * as THREE from '../vendor/three/three.module.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GOLD = 0xffd23f;

// Textura de diana: aros de oro, negro, blanco y rojo con el centro dorado.
function targetTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  for (const [r, col] of [[62, '#e0a41a'], [55, '#12101c'], [47, '#f0eef6'], [38, '#12101c'], [30, '#d4202e'], [17, '#ffd23f'], [9, '#12101c']]) { g.fillStyle = col; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); return t;
}

// ================================================= 🎯 Tiro al blanco =================================================
export function tiro(c) {
  const { F, player, camera, sfx, easy, group } = c, T = F.tiro, TOTAL = 10, BALLS = 12, N = 6;
  const geo = new THREE.CircleGeometry(.95, 24), tex = targetTex(), mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const ballG = new THREE.SphereGeometry(.3, 10, 8), ballM = new THREE.MeshBasicMaterial({ color: 0xffffff }), ballIM = new THREE.InstancedMesh(ballG, ballM, BALLS); ballIM.frustumCulled = false; group.add(ballIM);
  const D = new THREE.Object3D(), BC = [0xffd23f, 0xff4a5a, 0xf0eef6, 0x38e8ff];
  const hideI = i => { D.position.set(0, -50, 0); D.scale.set(0, 0, 0); D.updateMatrix(); ballIM.setMatrixAt(i, D.matrix); };
  for (let i = 0; i < BALLS; i++) { ballIM.setColorAt(i, new THREE.Color(BC[i % 4])); hideI(i); } ballIM.instanceColor.needsUpdate = ballIM.instanceMatrix.needsUpdate = true;
  const gl = c.glowTex();
  const ts = Array.from({ length: N }, (_, k) => {
    const rail = k % 2, idx = k >> 1, m = new THREE.Mesh(geo, mat); m.position.z = T.z + idx * .1; group.add(m);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, color: 0xffe27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false })); g.scale.set(2.6, 2.6, 1); m.add(g); g.position.z = .05;
    return { k, rail, m, g, ph: idx * 2.1 + rail * 1.2, sp: (rail ? -1 : 1) * (.7 + idx * .12), st: 'up', t: 0, x: T.cx, y: rail ? T.y1 : T.y0, z: T.z + idx * .1, sc: 1 };
  });
  const balls = Array.from({ length: BALLS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tg: null, hit: false })); let bi = 0;
  const S = { n: 0, miss: 0, help: false, cd: 0, shots: 0, hits: 0, firing: false };
  const slow = () => (easy ? .7 : 1) * (S.help ? .55 : 1);
  const hitR = () => (S.help ? 2 : easy ? 1.45 : 1.05), cone = () => (S.help ? .45 : easy ? .55 : .75), homeK = () => (S.help ? 9 : easy ? 6 : 4);
  const pos = t => ({ x: t.x, y: t.y, z: t.z });
  function fire(target) {
    if (S.n >= TOTAL) return; const b = balls[bi], ey = c.eyeY(); bi = (bi + 1) % BALLS;
    const v3 = c.v3; camera.getWorldDirection(v3); const ax = camera.position.x + v3.x * 34, ay = camera.position.y + v3.y * 34, az = camera.position.z + v3.z * 34;
    const ox = player.x, oz = player.z; let dx = ax - ox, dy = ay - ey, dz = az - oz;
    if (target) { dx = target.x - ox; dy = target.y - ey; dz = target.z - oz; }
    const L = Math.hypot(dx, dy, dz) || 1, SP = 24;
    Object.assign(b, { on: true, x: ox - Math.sin(player.yaw) * .6, y: ey, z: oz - Math.cos(player.yaw) * .6, vx: dx / L * SP, vy: dy / L * SP, vz: dz / L * SP, t: 0, tg: target || null, hit: false });
    S.shots++; sfx('bubble');
  }
  function hit(t, b) {
    if (t.st !== 'up') return; t.st = 'hit'; t.t = 0; S.n++; S.hits++; S.miss = 0; S.help = false; if (b) b.hit = true;
    sfx('pop'); sfx('coin'); c.burst(t.x, t.y, t.z, GOLD); c.burst(t.x, t.y, t.z, 0xff4a5a); c.puff(t.x, t.y + .6, t.z, '⭐');
    if (S.n >= TOTAL) c.win(14);
  }
  function missed() { S.miss++; if (S.miss >= 3 && !S.help) S.help = true; }
  function onTap(e) { // tocar una diana en pantalla dispara hacia ella
    if (e.target.closest?.('button') || S.cd > 0) return; const r = c.host.getBoundingClientRect(); let best = null, bd = 120;
    for (const t of ts) { if (t.st !== 'up') continue; const p = c.screenOf(t.x, t.y, t.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd) { bd = d; best = t; } }
    if (best) { fire(pos(best)); S.cd = .28; }
  }
  c.host.addEventListener('pointerdown', onTap, true);
  return {
    prog: () => ({ n: S.n, total: TOTAL }),
    press(hold) { S.firing = hold; if (hold && S.cd <= 0) { fire(null); S.cd = .3; } },
    update(dt, time) {
      S.cd -= dt; if (S.firing && S.cd <= 0) { fire(null); S.cd = .3; }
      for (const t of ts) {
        if (t.st === 'up') { t.x = T.cx + Math.sin(time * t.sp * slow() + t.ph) * T.ax; t.sc = Math.min(1, t.sc + dt * 4); t.m.rotation.x = 0; t.g.material.opacity = S.help ? .55 + .35 * Math.sin(time * 6) : 0; }
        else if (t.st === 'hit') { t.t += dt; t.m.rotation.x = -Math.min(1, t.t / .35) * 1.6; t.y -= dt * 1.4; t.g.material.opacity = 0; if (t.t > .4) { t.st = 'down'; t.t = 0; t.m.visible = false; } }
        else { t.t += dt; if (t.t > 1.6) { t.st = 'up'; t.m.visible = true; t.y = t.rail ? T.y1 : T.y0; t.sc = .01; } }
        t.m.position.set(t.x, t.y, t.z); t.m.scale.setScalar(t.sc);
      }
      for (let i = 0; i < BALLS; i++) {
        const b = balls[i]; if (!b.on) continue; b.t += dt;
        let tg = null, bd = 1e9; const sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
        for (const t of ts) { if (t.st !== 'up') continue; const dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, d = Math.hypot(dx, dy, dz); if (d < 1 || d > 40) continue; if ((dx * b.vx + dy * b.vy + dz * b.vz) / (d * sp) < cone()) continue; if (d < bd) { bd = d; tg = t; } }
        if (b.tg) { const q = ts.find(t => t.st === 'up' && Math.hypot(t.x - b.tg.x, t.y - b.tg.y) < 3.6); if (q) tg = q; }
        if (tg) { const dx = tg.x - b.x, dy = tg.y - b.y, dz = tg.z - b.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, homeK() * dt); b.vx += (dx / d * sp - b.vx) * k; b.vy += (dy / d * sp - b.vy) * k; b.vz += (dz / d * sp - b.vz) * k; } else b.vy -= 5 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        let done = false;
        for (const t of ts) if (t.st === 'up' && Math.hypot(t.x - b.x, t.y - b.y, t.z - b.z) < hitR()) { hit(t, b); done = true; break; }
        if (!done && (b.z < T.z - .4 || b.y < 25.3 || b.t > 2.4)) { done = true; if (!b.hit) missed(); }
        if (done) { b.on = false; hideI(i); } else { D.position.set(b.x, b.y, b.z); D.scale.setScalar(1); D.updateMatrix(); ballIM.setMatrixAt(i, D.matrix); }
      }
      ballIM.instanceMatrix.needsUpdate = true;
    },
    cleanup() { c.host.removeEventListener('pointerdown', onTap, true); for (const t of ts) group.remove(t.m); group.remove(ballIM); ballIM.dispose(); geo.dispose(); tex.dispose(); mat.dispose(); ballG.dispose(); ballM.dispose(); for (const t of ts) t.g.material.dispose(); },
    debug: { ts, balls, S, fire, hit: () => { const t = ts.find(q => q.st === 'up'); if (t) hit(t, null); return S.n; }, aimAt() { const t = ts.find(q => q.st === 'up'); if (!t) return; const dx = t.x - player.x, dz = t.z - player.z, dy = t.y - c.eyeY(); player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }, autoComplete() { let g = 40; while (S.n < TOTAL && g--) { const t = ts[g % N]; t.st = 'up'; t.m.visible = true; hit(t, null); } } },
  };
}

// ================================================= 🎳 Bolos =================================================
function pinGeo() {
  const pts = [[0, 0], [.19, 0], [.24, .1], [.27, .3], [.23, .52], [.15, .7], [.115, .82], [.15, .93], [.17, 1.03], [.12, 1.13], [0, 1.16]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 12), p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), red = (y > .6 && y < .69) || (y > .73 && y < .8), k = .7 + .3 * Math.max(0, n.getX(i) * .4 + n.getY(i) * .8 + n.getZ(i) * .45);
    const r = red ? .85 : .95, gr = red ? .12 : .95, b = red ? .15 : .98; col[i * 3] = r * k; col[i * 3 + 1] = gr * k; col[i * 3 + 2] = b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
export function bolos(c) {
  const { F, player, camera, sfx, easy, group } = c, K = F.bolos, THROWS = 3, NP = 10;
  const g = pinGeo(), m = new THREE.MeshBasicMaterial({ vertexColors: true }), im = new THREE.InstancedMesh(g, m, NP); im.frustumCulled = false; group.add(im);
  const bg = new THREE.SphereGeometry(.42, 14, 10), bm = new THREE.MeshBasicMaterial({ color: 0x1c2468 }), ball = new THREE.Mesh(bg, bm); ball.visible = false; group.add(ball);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: GOLD })); shine.position.set(.16, .26, .3); ball.add(shine);
  const pins = []; { let k = 0; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) pins.push({ k: k++, x: K.cx + (i - r / 2) * K.dx, z: K.zHead - r * K.rowDz, st: 0, t: 0, vx: 0, vz: 0, dx: 0, dz: -1, ang: 0, ox: 0, oz: 0, rise: 1 }); }
  const S = { throws: 0, total: 0, last: 0, weak: 0, help: false, phase: 'ready', t: 0, ball: { on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, gutter: false, hit: false } };
  const D = new THREE.Object3D(), Q = new THREE.Quaternion(), AX = new THREE.Vector3();
  const R = () => (S.help ? 1.5 : easy ? .95 : .72);
  function knock(p, dx, dz, sp) { if (p.st) return; p.st = 1; p.t = 0; const L = Math.hypot(dx, dz) || 1; p.dx = dx / L; p.dz = dz / L; p.vx = p.dx * sp; p.vz = p.dz * sp; sfx('place'); }
  function paint(time) {
    for (const p of pins) {
      let y = 25, sc = 1;
      if (p.st === 0) { sc = p.rise; D.quaternion.identity(); } else { const e = Math.min(1, p.t / .55), a = e * 1.5; AX.set(p.dz, 0, -p.dx); Q.setFromAxisAngle(AX, a); D.quaternion.copy(Q); y = 25 + Math.sin(a) * .17; }
      D.position.set(p.x + p.ox, y, p.z + p.oz); D.scale.setScalar(sc * 1.3); D.updateMatrix(); im.setMatrixAt(p.k, D.matrix);
    }
    im.instanceMatrix.needsUpdate = true; void time;
  }
  function resetPins() { for (const p of pins) { p.st = 0; p.t = 0; p.ox = p.oz = 0; p.rise = 0; } sfx('flag'); }
  function throwBall() {
    if (S.phase !== 'ready' || S.throws >= THROWS) return;
    const x0 = clamp(player.x, K.x0 + 1, K.x1 - 1), z0 = K.zFoot, aCam = clamp(-((player.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI), -.34, .34);
    const aC = Math.atan2(K.cx - x0, -(K.zHead - z0 - .0)), ass = S.help ? .95 : easy ? .7 : .45, a = aCam * (1 - ass) + aC * ass, sp = 9.5;
    Object.assign(S.ball, { on: true, x: x0, y: 26.3, z: z0, vx: Math.sin(a) * sp, vz: -Math.cos(a) * sp, vy: -1, gutter: false, hit: false }); ball.visible = true; S.phase = 'roll'; S.t = 0; S.knockedNow = 0; sfx('bubble'); sfx('jump');
  }
  function onTap(e) { // tocar la zona de los bolos en pantalla también lanza
    if (e.target.closest?.('button')) return; const p = c.screenOf(K.cx, 25.6, K.zHead - 1); if (!p) return; const r = c.host.getBoundingClientRect();
    if (Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY) < 160) throwBall();
  }
  c.host.addEventListener('pointerdown', onTap, true); paint(0);
  function endThrow() {
    const k = pins.filter(p => p.st).length; S.last = k; S.total += k; S.throws++; if (k >= NP) { sfx('fanfare'); c.puff(K.cx, 27.5, K.zHead - 2, '🎳'); c.burst(K.cx, 27, K.zHead - 1, GOLD); c.burst(K.cx, 27, K.zHead - 1, 0x38e8ff); } else if (k > 0) sfx('coin');
    if (k < 3) { S.weak++; if (S.weak >= 3) S.help = true; } else { S.weak = 0; S.help = false; }
    if (S.throws >= THROWS) { c.win(10 + Math.min(10, S.total)); S.phase = 'over'; return; }
    S.phase = 'reset'; S.t = 0;
  }
  return {
    prog: () => ({ n: S.throws, total: THROWS, extra: S.total ? String(S.total) : '' }),
    press() { throwBall(); },
    update(dt, time) {
      S.t += dt; const b = S.ball;
      for (const p of pins) {
        if (p.st === 1) { p.t += dt; p.ox += p.vx * dt; p.oz += p.vz * dt; const dec = Math.exp(-3 * dt); p.vx *= dec; p.vz *= dec; if (p.t < .38) for (const q of pins) if (!q.st && Math.random() < .72 && Math.hypot(q.x - p.x - p.ox, q.z - p.z - p.oz) < .95) knock(q, q.x - p.x, q.z - p.z, 2.6); if (p.t > .6) p.st = 2; }
        else if (p.st === 0 && p.rise < 1) p.rise = Math.min(1, p.rise + dt * 3.2);
      }
      if (b.on) {
        if (b.y > 25.45) { b.vy -= 16 * dt; b.y = Math.max(25.45, b.y + b.vy * dt); if (b.y <= 25.45) { b.vy = 0; sfx('land'); } } else b.y = b.gutter ? 25.08 : 25.45;
        b.x += b.vx * dt; b.z += b.vz * dt;
        if (b.x < K.x0 + .15 || b.x > K.x1 - .15) { b.gutter = true; b.vx = 0; b.x = clamp(b.x, K.x0 + .15, K.x1 - .15); }
        if (!b.gutter && b.y <= 25.5) for (const p of pins) if (!p.st && Math.hypot(p.x - b.x, p.z - b.z) < R()) { knock(p, p.x - b.x + b.vx * .12, p.z - b.z + b.vz * .12, 3.8); b.hit = true; c.burst(p.x, 26, p.z, 0xffffff); }
        ball.position.set(b.x, b.y, b.z); ball.rotation.x -= dt * 14;
        if (b.z < 21.6) { b.on = false; ball.visible = false; S.phase = 'settle'; S.t = 0; }
      }
      if (S.phase === 'settle' && S.t > 1.4) endThrow();
      else if (S.phase === 'reset' && S.t > 1.0) { resetPins(); S.phase = 'ready'; }
      paint(time);
    },
    cleanup() { c.host.removeEventListener('pointerdown', onTap, true); group.remove(im); group.remove(ball); im.dispose(); g.dispose(); m.dispose(); bg.dispose(); bm.dispose(); shine.geometry.dispose(); shine.material.dispose(); },
    debug: { pins, S, throwBall, down: () => pins.filter(p => p.st).length, autoComplete() { for (let i = 0; i < 6 && S.throws < THROWS; i++) { S.phase = 'ready'; throwBall(); for (let k = 0; k < 400 && (S.phase === 'roll' || S.phase === 'settle'); k++) this.update(.016, k * .016); } } },
  };
}

// ================================================= 🎣 Pesca de premios =================================================
const PRIZES = ['🦆', '🐟', '🎁', '🐠', '🦆', '🎁', '🐡', '🐟'];
export function pesca(c) {
  const { F, player, camera, sfx, easy, group } = c, P = F.pesca, TOTAL = 5;
  // agua: disco oscuro con ondas doradas, girando muy despacio
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#0c3a5a'); gr.addColorStop(1, '#06182c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,210,90,.35)'; g.lineWidth = 3; for (const r of [30, 62, 96, 122]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(160,240,255,.5)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(cv), wGeo = new THREE.CircleGeometry(P.r + .3, 36); wGeo.rotateX(-Math.PI / 2);
  const wMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .92 }), water = new THREE.Mesh(wGeo, wMat); water.position.set(P.cx, P.y, P.cz); group.add(water);
  const items = PRIZES.map((e, k) => { const ring = k % 3, rr = 1.5 + ring * 1.25; return { k, e, s: c.sprite(e, 1.35), r: rr, a: (k / PRIZES.length) * 6.283 + ring, w: (ring % 2 ? -1 : 1) * (.42 + ring * .08), st: 'float', t: 0, x: 0, y: P.y + .4, z: 0, gl: null }; });
  const S = { n: 0, miss: 0, help: false, cd: 0 };
  const ret = c.mk('div', 'position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;border:5px solid rgba(255,210,63,.9);box-shadow:0 0 14px rgba(255,210,63,.7),inset 0 0 10px rgba(255,210,63,.5);pointer-events:none;z-index:6;transition:transform .12s,border-color .12s'); ret.setAttribute('aria-hidden', 'true'); c.host.append(ret);
  const hookR = () => { const r = c.host.getBoundingClientRect(); return Math.min(r.width, r.height) * (S.help ? .3 : easy ? .22 : .16); };
  const slow = () => (easy ? .7 : 1) * (S.help ? .5 : 1);
  function nearestToCenter() {
    const r = c.host.getBoundingClientRect(); let best = null, bd = 1e9;
    for (const it of items) { if (it.st !== 'float') continue; const p = c.screenOf(it.x, it.y, it.z); if (!p) continue; const d = Math.hypot(p.x - r.width / 2, p.y - r.height / 2); if (d < bd) { bd = d; best = it; } }
    return { it: best, d: bd };
  }
  function grab(it) {
    if (it.st !== 'float') return; it.st = 'fly'; it.t = 0; it.fx = it.x; it.fy = it.y; it.fz = it.z; S.miss = 0; S.help = false; sfx('pop'); sfx('quack'); c.burst(it.x, it.y, it.z, 0x7ad8ff); c.burst(it.x, it.y, it.z, GOLD);
  }
  function land(it) {
    it.st = 'got'; c.dropSprite(it.s); S.n++; sfx('coin'); c.puff(player.x, player.y + 2.2, player.z - .5, it.e); if (S.n >= TOTAL) c.win(12);
  }
  function miss() { S.miss++; sfx('try'); if (S.miss >= 3) S.help = true; }
  function press() { if (S.cd > 0 || S.n >= TOTAL) return; S.cd = .35; const { it, d } = nearestToCenter(); if (it && d < hookR()) grab(it); else miss(); }
  function onTap(e) {
    if (e.target.closest?.('button') || S.cd > 0) return; const r = c.host.getBoundingClientRect(); let best = null, bd = S.help ? 150 : 100;
    for (const it of items) { if (it.st !== 'float') continue; const p = c.screenOf(it.x, it.y + .2, it.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd) { bd = d; best = it; } }
    if (best) { S.cd = .25; grab(best); }
  }
  c.host.addEventListener('pointerdown', onTap, true);
  return {
    prog: () => ({ n: S.n, total: TOTAL }),
    press,
    update(dt, time) {
      S.cd -= dt; water.rotation.y += dt * .05;
      for (const it of items) {
        if (it.st === 'float') { it.a += it.w * slow() * dt; it.x = P.cx + Math.cos(it.a) * it.r; it.z = P.cz + Math.sin(it.a) * it.r; it.y = P.y + .45 + Math.sin(time * 2.2 + it.k) * .1; it.s.scale.setScalar(S.help ? 1.5 + .12 * Math.sin(time * 7) : 1.35); }
        else if (it.st === 'fly') { it.t += dt; const e = Math.min(1, it.t / .7), tx = player.x, ty = player.y + 1.6, tz = player.z - .6; it.x = it.fx + (tx - it.fx) * e; it.z = it.fz + (tz - it.fz) * e; it.y = it.fy + (ty - it.fy) * e + Math.sin(e * Math.PI) * 2.4; it.s.scale.setScalar(1.35 * (1 + .5 * Math.sin(e * Math.PI))); if (e >= 1) land(it); }
        if (it.st !== 'got') it.s.position.set(it.x, it.y + .7, it.z);
      }
      const { it, d } = nearestToCenter(), on = it && d < hookR(), sz = hookR() * 2;
      ret.style.width = ret.style.height = sz + 'px'; ret.style.margin = `${-sz / 2}px 0 0 ${-sz / 2}px`; ret.style.borderColor = on ? '#7dff9a' : 'rgba(255,210,63,.9)'; ret.style.transform = on ? 'scale(1.08)' : '';
    },
    cleanup() { c.host.removeEventListener('pointerdown', onTap, true); ret.remove(); for (const it of items) if (it.st !== 'got') c.dropSprite(it.s); group.remove(water); wGeo.dispose(); wMat.dispose(); tex.dispose(); },
    debug: { items, S, grab: () => { const it = items.find(q => q.st === 'float'); if (it) grab(it); return S.n; }, autoComplete() { for (const it of items) if (it.st === 'float' && S.n + items.filter(q => q.st === 'fly').length < TOTAL) grab(it); } },
  };
}
