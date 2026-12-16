// V-9 Feria: los tres minijuegos (🎯 tiro al blanco, 🎳 bolos, 🎣 pesca de premios). Los crea fair.js con un contexto `c` (ver createFair).
// Sin texto, sin tiempo, sin fallos que quiten nada. Cada juego es UNA RONDA con nivel c.level (1..12) e intentos limitados:
// al llegar a la meta llama a c.roundWon(), si se acaban los intentos a c.roundLost(aciertos); fair.js reinicia la caseta con el nivel nuevo.
// c.help (true tras 3 rondas perdidas seguidas) = objetivos grandes, lentos y brillantes.
// Cada juego devuelve { prog() -> {n,total,ammo,ammoIcon}, update(dt,time), cleanup(), press(hold), debug }.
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
  const { F, player, camera, sfx, easy, group } = c, T = F.tiro, L = clamp(c.level || 1, 1, 12), h = !!c.help, N = 6, BALLS = 12;
  const TOTAL = 8 + Math.min(4, Math.floor(L / 2)), AMMO = TOTAL + Math.max(3, 10 - L);
  const scale = h ? Math.max(Math.max(.45, 1 - .06 * (L - 1)), .9) : Math.max(.45, 1 - .06 * (L - 1)), HIT_R = (h ? 1.6 : 1.05 * scale) * (easy ? 1.3 : 1);
  const SPD = (1 + .2 * (L - 1)) * (h ? .6 : 1) * (easy ? .7 : 1), HOME = h ? 8 : Math.max(0, 4 - .6 * (L - 1)), CONE = h ? .45 : Math.min(.95, .75 + .03 * (L - 1)), LOCK = L < 3;
  const geo = new THREE.CircleGeometry(.95, 24), tex = targetTex(), mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), matB = new THREE.MeshBasicMaterial({ map: tex, color: 0xffd23f, side: THREE.DoubleSide });
  const ballG = new THREE.SphereGeometry(.3, 10, 8), ballM = new THREE.MeshBasicMaterial({ color: 0xffffff }), ballIM = new THREE.InstancedMesh(ballG, ballM, BALLS); ballIM.frustumCulled = false; group.add(ballIM);
  const D = new THREE.Object3D(), BC = [0xffd23f, 0xff4a5a, 0xf0eef6, 0x38e8ff];
  const hideI = i => { D.position.set(0, -50, 0); D.scale.set(0, 0, 0); D.updateMatrix(); ballIM.setMatrixAt(i, D.matrix); };
  for (let i = 0; i < BALLS; i++) { ballIM.setColorAt(i, new THREE.Color(BC[i % 4])); hideI(i); } ballIM.instanceColor.needsUpdate = ballIM.instanceMatrix.needsUpdate = true;
  const gl = c.glowTex(), amp = L >= 4 ? .6 + .4 * Math.min(1, (L - 4) / 6) : 0, popEvery = () => rnd(4, 8) / (1 + .1 * Math.max(0, L - 6));
  const ts = Array.from({ length: N }, (_, k) => {
    const rail = k % 2, idx = k >> 1, bonus = L >= 3 && k === 4, m = new THREE.Mesh(geo, bonus ? matB : mat); m.position.z = T.z + idx * .1; group.add(m);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, color: 0xffe27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false })); g.scale.set(2.6, 2.6, 1); m.add(g); g.position.z = .05;
    const by = rail ? T.y1 : T.y0;
    return { k, rail, m, g, bonus, base: scale * (bonus ? .6 : 1), by, ph: idx * 2.1 + rail * 1.2, ph2: rnd(0, 6.28), sp: (rail ? -1 : 1) * (.7 + idx * .12), st: 'up', t: 0, x: T.cx, y: by, z: T.z + idx * .1, sc: 1, popT: popEvery() };
  });
  const balls = Array.from({ length: BALLS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tg: null, hit: false })); let bi = 0;
  const S = { n: 0, hits: 0, ammo: AMMO, cd: 0, shots: 0, firing: false, over: false, level: L, help: h };
  const pos = t => ({ x: t.x, y: t.y, z: t.z });
  function fire(target) {
    if (S.over || S.ammo <= 0) return false; S.ammo--; const b = balls[bi], ey = c.eyeY(); bi = (bi + 1) % BALLS;
    const v3 = c.v3; camera.getWorldDirection(v3); const ax = camera.position.x + v3.x * 34, ay = camera.position.y + v3.y * 34, az = camera.position.z + v3.z * 34;
    const ox = player.x, oz = player.z; let dx = ax - ox, dy = ay - ey, dz = az - oz;
    if (target) { dx = target.x - ox; dy = target.y - ey; dz = target.z - oz; }
    const Ln = Math.hypot(dx, dy, dz) || 1, SP = 24;
    Object.assign(b, { on: true, x: ox - Math.sin(player.yaw) * .6, y: ey, z: oz - Math.cos(player.yaw) * .6, vx: dx / Ln * SP, vy: dy / Ln * SP, vz: dz / Ln * SP, t: 0, tg: target && LOCK ? target : null, hit: false });
    S.shots++; sfx('bubble'); return true;
  }
  function hit(t, b) {
    if (t.st !== 'up') return; t.st = 'hit'; t.t = 0; S.n = Math.min(TOTAL, S.n + (t.bonus ? 2 : 1)); S.hits++; if (b) b.hit = true;
    sfx('pop'); sfx('coin'); c.burst(t.x, t.y, t.z, GOLD); c.burst(t.x, t.y, t.z, 0xff4a5a); c.puff(t.x, t.y + .6, t.z, t.bonus ? '🌟' : '⭐');
    if (S.n >= TOTAL && !S.over) { S.over = true; c.roundWon(); }
  }
  function onTap(e) { // tocar una diana en pantalla dispara hacia ella (desde el nivel 3, a donde está AHORA: hay que adelantarse)
    if (e.target.closest?.('button') || S.cd > 0 || S.over) return; const r = c.host.getBoundingClientRect(); let best = null, bd = 120;
    for (const t of ts) { if (t.st !== 'up') continue; const p = c.screenOf(t.x, t.y, t.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd) { bd = d; best = t; } }
    if (best && fire(pos(best))) S.cd = .28;
  }
  c.host.addEventListener('pointerdown', onTap, true);
  return {
    prog: () => ({ n: S.n, total: TOTAL, ammo: S.ammo, ammoIcon: '⚪' }),
    press(hold) { S.firing = hold; if (hold && S.cd <= 0 && fire(null)) S.cd = .3; },
    update(dt, time) {
      S.cd -= dt; if (S.firing && S.cd <= 0 && fire(null)) S.cd = .3;
      for (const t of ts) {
        if (t.st === 'up') {
          t.x = T.cx + Math.sin(time * t.sp * SPD + t.ph) * T.ax; if (amp) t.y = t.by + Math.sin(time * (1.3 + .08 * L) + t.ph2) * amp;
          t.sc = Math.min(1, t.sc + dt * 4); t.m.rotation.x = 0; t.g.material.opacity = h ? .55 + .35 * Math.sin(time * 6) : 0;
          if (L >= 6 && !S.over && (t.popT -= dt) <= 0) { t.st = 'hide'; t.t = 0; }
        } else if (t.st === 'hide') { t.sc = Math.max(0, t.sc - dt * 6); t.g.material.opacity = 0; if (t.sc <= 0) { t.st = 'down'; t.t = 0; t.m.visible = false; } }
        else if (t.st === 'hit') { t.t += dt; t.m.rotation.x = -Math.min(1, t.t / .35) * 1.6; t.y -= dt * 1.4; t.g.material.opacity = 0; if (t.t > .4) { t.st = 'down'; t.t = 0; t.m.visible = false; } }
        else { t.t += dt; if (t.t > (L >= 6 ? .8 : 1.6)) { t.st = 'up'; t.m.visible = true; t.y = t.by; t.sc = .01; t.popT = popEvery(); if (L >= 6) { t.ph = rnd(0, 6.28); t.ph2 = rnd(0, 6.28); } } }
        t.m.position.set(t.x, t.y, t.z); t.m.scale.setScalar(Math.max(.001, t.sc * t.base));
      }
      for (let i = 0; i < BALLS; i++) {
        const b = balls[i]; if (!b.on) continue; b.t += dt;
        let tg = null, bd = 1e9; const sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
        if (HOME > 0) for (const t of ts) { if (t.st !== 'up') continue; const dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, d = Math.hypot(dx, dy, dz); if (d < 1 || d > 40) continue; if ((dx * b.vx + dy * b.vy + dz * b.vz) / (d * sp) < CONE) continue; if (d < bd) { bd = d; tg = t; } }
        if (b.tg) { const q = ts.find(t => t.st === 'up' && Math.hypot(t.x - b.tg.x, t.y - b.tg.y) < 3.6); if (q) tg = q; }
        if (tg && (HOME > 0 || b.tg)) { const dx = tg.x - b.x, dy = tg.y - b.y, dz = tg.z - b.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, Math.max(HOME, b.tg ? 4 : 0) * dt); b.vx += (dx / d * sp - b.vx) * k; b.vy += (dy / d * sp - b.vy) * k; b.vz += (dz / d * sp - b.vz) * k; } else b.vy -= (HOME > 0 ? 5 : 2.5) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        let done = false;
        for (const t of ts) if (t.st === 'up' && Math.hypot(t.x - b.x, t.y - b.y, t.z - b.z) < HIT_R * (t.bonus ? .85 : 1)) { hit(t, b); done = true; break; }
        if (!done && (b.z < T.z - .4 || b.y < 25.3 || b.t > 2.4)) done = true;
        if (done) { b.on = false; hideI(i); } else { D.position.set(b.x, b.y, b.z); D.scale.setScalar(1); D.updateMatrix(); ballIM.setMatrixAt(i, D.matrix); }
      }
      ballIM.instanceMatrix.needsUpdate = true;
      if (!S.over && S.ammo <= 0 && !balls.some(b => b.on)) { S.over = true; c.roundLost(S.hits); }
    },
    cleanup() { c.host.removeEventListener('pointerdown', onTap, true); for (const t of ts) group.remove(t.m); group.remove(ballIM); ballIM.dispose(); geo.dispose(); tex.dispose(); mat.dispose(); matB.dispose(); ballG.dispose(); ballM.dispose(); for (const t of ts) t.g.material.dispose(); },
    debug: { ts, balls, S, fire, TOTAL, AMMO, HIT_R, hit: () => { const t = ts.find(q => q.st === 'up'); if (t) hit(t, null); return S.n; }, aimAt() { const t = ts.find(q => q.st === 'up'); if (!t) return; const dx = t.x - player.x, dz = t.z - player.z, dy = t.y - c.eyeY(); player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
      autoComplete() { let g = 40; while (S.n < TOTAL && !S.over && g--) { const t = ts[g % N]; t.st = 'up'; t.m.visible = true; hit(t, null); } },
      loseRound() { S.ammo = 0; for (const b of balls) b.on = false; } },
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
// ================================================= 🎳 Bolos =================================================
export function bolos(c) {
  const { F, player, sfx, easy, group } = c, K = F.bolos, L = clamp(c.level || 1, 1, 12), h = !!c.help, THROWS = 2, NP = 10, GOAL = Math.min(10, 6 + L);
  const ASSIST = h ? .6 : Math.max(0, .35 - .07 * (L - 1)) + (easy ? .3 : 0), R = h ? 1.2 : Math.max(easy ? .95 : .5, .72 - .02 * (L - 1)), CHAIN = h ? .75 : Math.max(.4, .65 - .03 * (L - 1));
  const SWEEP = (1.2 + .25 * (L - 1)) * (h ? .5 : 1) * (easy ? .7 : 1), SLIDE = L >= 7, SL_AMP = .9, SL_SP = .5 + .09 * (L - 6);
  const AMAX = Math.atan2((K.x1 - K.x0) / 2 - .2, K.zFoot - K.zHead), CUR_Y = 27.5; // CUR_Y: altura del cursor sobre la pista (por encima del mostrador)
  const g = pinGeo(), m = new THREE.MeshBasicMaterial({ vertexColors: true }), im = new THREE.InstancedMesh(g, m, NP); im.frustumCulled = false; group.add(im);
  const bg = new THREE.SphereGeometry(.42, 14, 10), bm = new THREE.MeshBasicMaterial({ color: 0x1c2468 }), ball = new THREE.Mesh(bg, bm); ball.visible = false; group.add(ball);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: GOLD })); shine.position.set(.16, .26, .3); ball.add(shine);
  // cursor de puntería: una flecha dorada 🔻 barre de lado a lado por encima de los bolos; la bola sale hacia donde señala en ese instante
  const arrow = new THREE.Group(), aMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .95, depthWrite: false, fog: false }), aBeamM = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const coneG = new THREE.ConeGeometry(.55, 1.1, 4), beamG = new THREE.CylinderGeometry(.06, .06, 2.4, 6), cone = new THREE.Mesh(coneG, aMat), beam = new THREE.Mesh(beamG, aBeamM);
  cone.rotation.x = Math.PI; cone.position.y = .55; beam.position.y = -.7 - .1; arrow.add(cone, beam); arrow.renderOrder = 5; group.add(arrow);
  const aGlow = c.glow(K.cx, 27.4, K.zHead, 0xffd23f, 2.6, .5);
  const pins = []; { let k = 0; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const bx = K.cx + (i - r / 2) * K.dx; pins.push({ k: k++, bx, x: bx, z: K.zHead - r * K.rowDz, st: 0, t: 0, vx: 0, vz: 0, dx: 0, dz: -1, ang: 0, ox: 0, oz: 0, rise: 0 }); } }
  const S = { throws: 0, total: 0, last: 0, phase: 'ready', t: 0, over: false, sweep: 0, aim: 0, level: L, help: h, ball: { on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, gutter: false, hit: false } };
  const D = new THREE.Object3D(), Q = new THREE.Quaternion(), AX = new THREE.Vector3(), down = () => pins.filter(p => p.st).length;
  const footX = () => clamp(player.x, K.x0 + 1, K.x1 - 1), baseAngle = x0 => Math.atan2(K.cx - x0, K.zFoot - K.zHead);
  function knock(p, dx, dz, sp) { if (p.st) return; p.st = 1; p.t = 0; const Ln = Math.hypot(dx, dz) || 1; p.dx = dx / Ln; p.dz = dz / Ln; p.vx = p.dx * sp; p.vz = p.dz * sp; sfx('place'); }
  function paint() {
    for (const p of pins) {
      let y = 25, sc = 1;
      if (p.st === 0) { sc = p.rise; D.quaternion.identity(); } else { const e = Math.min(1, p.t / .55), a = e * 1.5; AX.set(p.dz, 0, -p.dx); Q.setFromAxisAngle(AX, a); D.quaternion.copy(Q); y = 25 + Math.sin(a) * .17; }
      D.position.set(p.x + p.ox, y, p.z + p.oz); D.scale.setScalar(sc * 1.3); D.updateMatrix(); im.setMatrixAt(p.k, D.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  function throwBall() {
    if (S.over || S.phase !== 'ready' || S.throws >= THROWS) return;
    const x0 = footX(), aC = baseAngle(x0), a = (aC + S.aim) * (1 - ASSIST) + aC * ASSIST, sp = 9.5;
    Object.assign(S.ball, { on: true, x: x0, y: 26.3, z: K.zFoot, vx: Math.sin(a) * sp, vz: -Math.cos(a) * sp, vy: -1, gutter: false, hit: false }); ball.visible = true; arrow.visible = aGlow.visible = false; S.phase = 'roll'; S.t = 0; sfx('bubble'); sfx('jump');
  }
  function onTap(e) { if (!e.target.closest?.('button')) throwBall(); } // tocar la pantalla también lanza (al tiempo justo)
  c.host.addEventListener('pointerdown', onTap, true); paint();
  function endThrow() {
    const k = down(); S.last = k; S.total = k; S.throws++; S.phase = 'done';
    if (k >= GOAL) { S.over = true; if (k >= NP) { sfx('fanfare'); c.puff(K.cx, 27.5, K.zHead - 2, '🎳'); c.burst(K.cx, 27, K.zHead - 1, GOLD); c.burst(K.cx, 27, K.zHead - 1, 0x38e8ff); } else sfx('coin'); c.roundWon(); return; }
    if (k > 0) sfx('coin');
    if (S.throws >= THROWS) { S.over = true; c.roundLost(k); return; }
    S.phase = 'ready'; arrow.visible = aGlow.visible = true; // los bolos caídos se quedan caídos para el segundo tiro
  }
  return {
    prog: () => ({ n: Math.min(GOAL, down()), total: GOAL, ammo: THROWS - S.throws, ammoIcon: '🔵' }),
    press() { throwBall(); },
    update(dt, time) {
      S.t += dt; const b = S.ball;
      S.sweep += dt * SWEEP; S.aim = Math.sin(S.sweep) * AMAX; const x0 = footX(), aC = baseAngle(x0), ang = (aC + S.aim) * (1 - ASSIST) + aC * ASSIST, cx = x0 + Math.tan(ang) * (K.zFoot - K.zHead);
      arrow.position.set(clamp(cx, K.x0 - .2, K.x1 + .2), CUR_Y + Math.sin(time * 7) * .12, K.zHead + .2); aGlow.position.set(arrow.position.x, CUR_Y + .2, K.zHead + .2); aGlow.material.opacity = .35 + .25 * Math.sin(time * 8);
      aMat.color.setHex(h ? 0x7dff9a : GOLD);
      for (const p of pins) {
        if (p.st === 0) { if (SLIDE) p.x = p.bx + Math.sin(time * SL_SP * 2 + 1) * SL_AMP; if (p.rise < 1) p.rise = Math.min(1, p.rise + dt * 3.2); }
        else if (p.st === 1) { p.t += dt; p.ox += p.vx * dt; p.oz += p.vz * dt; const dec = Math.exp(-3 * dt); p.vx *= dec; p.vz *= dec; if (p.t < .38) for (const q of pins) if (!q.st && Math.random() < CHAIN && Math.hypot(q.x - p.x - p.ox, q.z - p.z - p.oz) < .95) knock(q, q.x - p.x, q.z - p.z, 2.6); if (p.t > .6) p.st = 2; }
      }
      if (b.on) {
        if (b.y > 25.45) { b.vy -= 16 * dt; b.y = Math.max(25.45, b.y + b.vy * dt); if (b.y <= 25.45) { b.vy = 0; sfx('land'); } } else b.y = b.gutter ? 25.08 : 25.45;
        b.x += b.vx * dt; b.z += b.vz * dt;
        if (b.x < K.x0 + .15 || b.x > K.x1 - .15) { b.gutter = true; b.vx = 0; b.x = clamp(b.x, K.x0 + .15, K.x1 - .15); }
        if (!b.gutter && b.y <= 25.5) for (const p of pins) if (!p.st && Math.hypot(p.x - b.x, p.z - b.z) < R) { knock(p, p.x - b.x + b.vx * .12, p.z - b.z + b.vz * .12, 3.8); b.hit = true; c.burst(p.x, 26, p.z, 0xffffff); }
        ball.position.set(b.x, b.y, b.z); ball.rotation.x -= dt * 14;
        if (b.z < 21.6) { b.on = false; ball.visible = false; S.phase = 'settle'; S.t = 0; }
      }
      if (S.phase === 'settle' && S.t > 1.4) endThrow();
      paint();
    },
    cleanup() { c.host.removeEventListener('pointerdown', onTap, true); group.remove(im); group.remove(ball); group.remove(arrow); c.group.remove(aGlow); aGlow.material.dispose(); im.dispose(); g.dispose(); m.dispose(); bg.dispose(); bm.dispose(); shine.geometry.dispose(); shine.material.dispose(); coneG.dispose(); beamG.dispose(); aMat.dispose(); aBeamM.dispose(); },
    debug: { pins, S, GOAL, R, CHAIN, ASSIST, arrow, throwBall, down, endThrow, autoComplete() { let n = 0; for (const p of pins) if (n < GOAL && !p.st) { p.st = 2; p.rise = 1; n++; } S.phase = 'settle'; if (!S.over) endThrow(); },
      loseRound() { S.throws = THROWS - 1; S.phase = 'settle'; for (const p of pins) { p.st = 0; p.ox = p.oz = 0; } if (!S.over) endThrow(); } },
  };
}

// ================================================= 🎣 Pesca de premios =================================================
const PRIZES = ['🦆', '🐟', '🎁', '🐠', '🦆', '🎁', '🐡', '🐟'];
export function pesca(c) {
  const { F, player, sfx, easy, group } = c, P = F.pesca, L = clamp(c.level || 1, 1, 12), h = !!c.help, TOTAL = 5 + Math.min(3, Math.floor(L / 3)), CASTS = TOTAL + Math.max(2, 8 - L), NI = 9;
  const SPD = (1 + .22 * (L - 1)) * (easy ? .7 : 1) * (h ? .5 : 1), TAP_R = h ? 130 : Math.max(45, 100 - 6 * (L - 1)) * (easy ? 1.3 : 1), HOOK_K = h ? .3 : easy ? .22 : Math.max(.08, .16 - .008 * (L - 1)), TURNS = L >= 3 && !h, DIVES = L >= 4 && !h;
  // agua: disco oscuro con ondas doradas, girando muy despacio
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#0c3a5a'); gr.addColorStop(1, '#06182c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,210,90,.35)'; g.lineWidth = 3; for (const r of [30, 62, 96, 122]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(160,240,255,.5)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(cv), wGeo = new THREE.CircleGeometry(P.r + .3, 36); wGeo.rotateX(-Math.PI / 2);
  const wMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .92 }), water = new THREE.Mesh(wGeo, wMat); water.position.set(P.cx, P.y, P.cz); group.add(water);
  const own = []; let seq = 0; // materiales propios (uno por premio desde el nivel 4, para poder atenuarlos al sumergirse)
  const mkItem = (k, a0) => {
    const e = PRIZES[(k + Math.floor(Math.random() * 8)) % PRIZES.length], ring = k % 3, s = c.sprite(e, 1.35); if (DIVES) { s.material = s.material.clone(); own.push(s.material); }
    return { k, e, s, r: 1.5 + ring * 1.25, a: a0 ?? Math.random() * 6.283, w: (ring % 2 ? -1 : 1) * (.42 + ring * .08), dir: 1, dirT: rnd(3, 8), st: 'float', t: 0, x: 0, y: P.y + .4, z: 0, dive: 0, diveT: rnd(2, 6), vis: 1, diver: DIVES && Math.random() < .55 };
  };
  const items = Array.from({ length: NI }, (_, k) => mkItem(seq = k, (k / NI) * 6.283 + (k % 3)));
  const S = { n: 0, casts: CASTS, cd: 0, over: false, level: L, help: h };
  const ret = c.mk('div', 'position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;border:5px solid rgba(255,210,63,.9);box-shadow:0 0 14px rgba(255,210,63,.7),inset 0 0 10px rgba(255,210,63,.5);pointer-events:none;z-index:6;transition:transform .12s,border-color .12s'); ret.setAttribute('aria-hidden', 'true'); c.host.append(ret);
  const hookR = () => { const r = c.host.getBoundingClientRect(); return Math.min(r.width, r.height) * HOOK_K; };
  const catchable = it => it.st === 'float' && it.dive <= 0;
  function nearestToCenter() {
    const r = c.host.getBoundingClientRect(); let best = null, bd = 1e9;
    for (const it of items) { if (!catchable(it)) continue; const p = c.screenOf(it.x, it.y, it.z); if (!p) continue; const d = Math.hypot(p.x - r.width / 2, p.y - r.height / 2); if (d < bd) { bd = d; best = it; } }
    return { it: best, d: bd };
  }
  function grab(it) {
    if (it.st !== 'float') return; it.st = 'fly'; it.t = 0; it.fx = it.x; it.fy = it.y; it.fz = it.z; sfx('pop'); sfx('quack'); c.burst(it.x, it.y, it.z, 0x7ad8ff); c.burst(it.x, it.y, it.z, GOLD);
  }
  function land(it) {
    it.st = 'got'; c.dropSprite(it.s); const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); items.push(mkItem(++seq)); // siempre hay premios de sobra flotando
    S.n++; sfx('coin'); c.puff(player.x, player.y + 2.2, player.z - .5, it.e); if (S.n >= TOTAL && !S.over) { S.over = true; c.roundWon(); }
  }
  const spend = () => { if (S.over || S.casts <= 0) return false; S.casts--; return true; };
  function press() { if (S.cd > 0 || !spend()) return; S.cd = .35; const { it, d } = nearestToCenter(); if (it && d < hookR()) grab(it); else sfx('try'); }
  function onTap(e) {
    if (e.target.closest?.('button') || S.cd > 0 || S.over || S.casts <= 0) return; const r = c.host.getBoundingClientRect(); let best = null, bd = TAP_R;
    for (const it of items) { if (!catchable(it)) continue; const p = c.screenOf(it.x, it.y + .2, it.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd) { bd = d; best = it; } }
    spend(); S.cd = .25; if (best) grab(best); else sfx('try');
  }
  c.host.addEventListener('pointerdown', onTap, true);
  return {
    prog: () => ({ n: S.n, total: TOTAL, ammo: S.casts, ammoIcon: '🪝' }),
    press,
    update(dt, time) {
      S.cd -= dt; water.rotation.y += dt * .05;
      for (const it of items.slice()) {
        if (it.st === 'float') {
          if (TURNS && (it.dirT -= dt) <= 0) { it.dirT = rnd(3, 8); it.dir = -it.dir; }
          if (DIVES && it.diver) { if (it.dive > 0) it.dive -= dt; else if ((it.diveT -= dt) <= 0) { it.diveT = rnd(5, 9); it.dive = 1.5; } }
          it.vis += ((it.dive > 0 ? 0 : 1) - it.vis) * Math.min(1, dt * 6); if (DIVES) it.s.material.opacity = .25 + .75 * it.vis;
          it.a += it.w * it.dir * SPD * dt; it.x = P.cx + Math.cos(it.a) * it.r; it.z = P.cz + Math.sin(it.a) * it.r; it.y = P.y + .45 + Math.sin(time * 2.2 + it.k) * .1 - (1 - it.vis) * .25; it.s.scale.setScalar((h ? 1.5 + .12 * Math.sin(time * 7) : 1.35) * (.6 + .4 * it.vis));
        } else if (it.st === 'fly') { it.t += dt; const e = Math.min(1, it.t / .7), tx = player.x, ty = player.y + 1.6, tz = player.z - .6; it.x = it.fx + (tx - it.fx) * e; it.z = it.fz + (tz - it.fz) * e; it.y = it.fy + (ty - it.fy) * e + Math.sin(e * Math.PI) * 2.4; it.s.scale.setScalar(1.35 * (1 + .5 * Math.sin(e * Math.PI))); if (it.s.material.opacity < 1) it.s.material.opacity = 1; if (e >= 1) { land(it); continue; } }
        if (it.st !== 'got') it.s.position.set(it.x, it.y + .7, it.z);
      }
      if (!S.over && S.casts <= 0 && !items.some(q => q.st === 'fly')) { S.over = true; c.roundLost(S.n); }
      const { it, d } = nearestToCenter(), on = it && d < hookR(), sz = hookR() * 2;
      ret.style.width = ret.style.height = sz + 'px'; ret.style.margin = `${-sz / 2}px 0 0 ${-sz / 2}px`; ret.style.borderColor = on ? '#7dff9a' : 'rgba(255,210,63,.9)'; ret.style.transform = on ? 'scale(1.08)' : '';
    },
    cleanup() { c.host.removeEventListener('pointerdown', onTap, true); ret.remove(); for (const it of items) c.dropSprite(it.s); for (const m of own) m.dispose(); group.remove(water); wGeo.dispose(); wMat.dispose(); tex.dispose(); },
    debug: { items, S, TOTAL, CASTS, TAP_R, grab: () => { const it = items.find(catchable); if (it) grab(it); return S.n; }, autoComplete() { let g = 20; while (S.n < TOTAL && !S.over && g--) { const it = items.find(q => q.st === 'float'); if (!it) break; grab(it); land(it); } },
      loseRound() { S.casts = 0; } },
  };
}
