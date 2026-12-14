// Motor de carrera: el robotito corre solo hacia -Z; guiar, saltar (coyote + buffer), muelles, turbos, estrellas,
// puntos de control, burbuja al caer (sin perder nada), puente de ayuda tras 3 caídas en el mismo hueco y meta.
export const V0 = 7, VMAX = 14, ACC = .6, BOOST = 4.5, G = 26, JV = 9.4, SPRING_V = 16, SPRING_MIN = 13, FALL_Y = -3, STEP = .55, COY = .12;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GAPCOL = [0xffe27a, 0xffffff, 0xff9ad0, 0x7ff6ff];

export function createRunner(THREE, o) {
  const { camera, robot, track: T, fx, lines, input, shadow, bubble, sfx, say } = o;
  const S = { state: 'ready', d: 0, x: 0, y: 0, vy: 0, grounded: true, base: V0, speed: V0, boostT: 0, springT: 0, readyT: 0, cp: 0, stars: 0, falls: {}, lastSeg: 0, coyote: 0, holdT: 0, yoff: 0, cd: 0, finishT: 0, bT: 0, time: 0, bridges: 0, fallsTotal: 0, helped: false, vmax: VMAX, v0: V0, acc: ACC, bridgeAfter: 3, fallT: [], calm: false };
  const B = { d0: 0, x0: 0, y0: 0, d1: 0, x1: 0, y1: 0, dur: 1.9 }; // trayecto de la burbuja
  const R = { lo: 0, hi: 0 }, dummy = new THREE.Object3D();
  let camX = 0, camY = 0, fov = 60, aspect = 1.4, callbacks = o.on || {};
  const spawn = a => { S.d = T.cps[a].d; S.x = T.cps[a].x; S.y = T.cps[a].y; input.tx = S.x; };

  // Rango lateral permitido a la distancia d (asistencia amable: nunca se cae por los lados).
  function range(d) {
    let lo = 1e9, hi = -1e9, near = null, nd = 1e9;
    for (const s of T.segs) {
      if (d >= s.d0 - .2 && d <= s.d1 + .2) { if (s.x0 < lo) lo = s.x0; if (s.x1 > hi) hi = s.x1; }
      else if (s.d0 > d && s.d0 - d < nd) { nd = s.d0 - d; near = s; }
    }
    if (lo > hi && near) { lo = near.x0; hi = near.x1; }
    R.lo = lo + .45; R.hi = hi - .45; if (R.lo > R.hi) R.lo = R.hi = (lo + hi) / 2;
  }
  // Altura del suelo bajo (d, x) alcanzable desde los pies en yRef (escalón máximo STEP). Guarda el tramo en S.seg.
  function ground(d, x, yRef) {
    let best = -1e9; S.seg = null;
    for (const s of T.segs) if (d >= s.d0 && d <= s.d1 && x >= s.x0 - .25 && x <= s.x1 + .25 && s.top <= yRef + STEP && s.top > best) { best = s.top; S.seg = s; }
    return best;
  }
  function reset() {
    const tn = o.tune?.() || {}; S.vmax = tn.vmax || VMAX; S.v0 = tn.v0 || V0; S.acc = tn.acc || ACC; S.bridgeAfter = tn.bridgeAfter || 3; S.fallT = []; S.calm = false;
    T.resetStars(); T.monsters?.reset(); S.mcd = 0; S.stars = 0; S.cp = 0; S.falls = {}; S.fallsTotal = 0; S.helped = false;
    spawn(0); S.vy = 0; S.grounded = true; S.base = S.v0; S.speed = S.v0; S.boostT = S.springT = 0; S.state = 'ready'; S.readyT = .9; S.yoff = 0; S.finishT = 0; S.done = false; S.helpT = 0;
    bubble.visible = false; camX = S.x * .65; camY = S.y; input.jumpQ = 0; callbacks.onStar?.(0); callbacks.onState?.('ready');
  }
  function jump() {
    S.vy = JV; S.grounded = false; S.coyote = 0; S.holdT = 0; input.jumpQ = 0;
    sfx('jump'); robot.jumpSquash(); fx.burst(S.x, S.y + .1, -S.d, 6, [0xffffff, 0xbfeaff], 1.6, .4, .5);
  }
  function startBubble() {
    S.state = 'bubble'; S.bT = 0; S.fallsTotal++;
    B.d0 = S.d; B.x0 = S.x; B.y0 = S.y; const c = T.cps[S.cp]; B.d1 = c.d; B.x1 = c.x; B.y1 = c.y + .5;
    B.dur = clamp(1.3 + Math.abs(B.d0 - B.d1) / 60, 1.3, 2.1);
    sfx('bubble'); bubble.visible = true; S.vy = 0;
    // ¿3 caídas en el mismo hueco? -> aparece un puente de ayuda
    const g = S.lastSeg; S.falls[g] = (S.falls[g] || 0) + 1;
    // 2 caídas seguidas en poco tiempo: momento de calma con voz y puente en el siguiente hueco
    S.fallT.push(S.time); S.fallT = S.fallT.filter(t => S.time - t < 40);
    const calm = S.fallT.length >= 2; if (calm) { S.calm = true; S.fallT = []; setTimeout(() => say('¡Tú puedes!', { icons: ['💪', '🌈'], line: ['menta', 'tu-puedes'] }), 700); }
    if ((S.falls[g] >= S.bridgeAfter || calm) && g >= 0 && !T.bridges[g]) { const br = T.addBridge(g); if (br) { S.bridges++; S.helped = true; br.age = 0; S.helpT = .9; } }
    callbacks.onFall?.(g, S.falls[g]);
  }
  function endBubble() {
    bubble.visible = false; sfx('pop'); fx.burst(S.x, S.y + .9, -S.d, 26, [0xbfeaff, 0xffffff, 0x9ff1ff], 4, .7, 1.5);
    spawn(S.cp); S.base = S.v0; S.speed = S.v0; S.boostT = S.springT = 0; S.vy = 0; S.grounded = false; S.state = 'run'; S.yoff = 0; callbacks.onState?.('run');
  }
  // Monstruo amable: toque suave (boing y empujoncito de lado, nunca hacia un hueco) o salto por encima (saluda y ríe)
  function monsterHit(h) {
    const m = h.m;
    if (h.type === 'jump') { sfx('giggle'); fx.burst(m.x, m.y + 1.8, -m.d, 14, [0xffe27a, 0xff9ad0, 0xffffff], 3, .7, 2); return; }
    S.mcd = 1; sfx('boing'); setTimeout(() => sfx('giggle'), 160); fx.burst(S.x, S.y + 1, -S.d, 12, [0xffffff, 0xffe27a, 0xff9ad0], 3, .5, 1);
    range(S.d); S.x = clamp(S.x + h.dir * .9, R.lo, R.hi); input.tx = clamp(S.x + h.dir * .6, R.lo, R.hi);
    const nd = S.d - .6; if (ground(nd, S.x, S.y) > -1e8) S.d = nd; // un paso atrás solo si hay suelo
    S.vy = 6; S.grounded = false; S.coyote = 0; S.base = Math.max(S.v0, Math.min(S.base, S.v0 + 2)); robot.jumpSquash();
    if (h.left) { S.helped = true; sfx('help'); }
  }
  function collect(st) {
    st.got = true; S.stars++; sfx('star'); fx.burst(st.x, st.y, -st.d, 12, [0xffe27a, 0xffffff, 0xffb347], 3.2, .6, 1);
    callbacks.onStar?.(S.stars); if (S.stars === 1 || S.stars % 9 === 0) say('¡Estrella!', { key: 'star', gap: 5000, soft: true, line: ['menta', 'estrella'] });
  }

  function stepRun(dt) {
    const fin = S.state === 'finish';
    input.tick(dt);
    // Velocidad: sube suave hasta VMAX; turbo y muelle dan un empujón temporal
    if (!fin) {
      S.base = Math.min(S.vmax, S.base + S.acc * dt); if (S.boostT > 0) S.boostT -= dt; if (S.springT > 0) S.springT -= dt;
      let sp = S.base + (S.boostT > 0 ? BOOST * Math.min(1, S.boostT / .5) : 0); if (S.springT > 0 && sp < SPRING_MIN) sp = SPRING_MIN;
      S.speed = sp;
    } else S.speed = Math.max(0, S.speed - S.speed * 2.6 * dt - 1.2 * dt);
    const dOld = S.d; S.d += S.speed * dt;
    // Guiado lateral suave, siempre dentro de lo que hay
    range(S.d); input.tx = clamp(input.tx, R.lo, R.hi);
    S.x += (clamp(fin ? S.x : input.tx, R.lo, R.hi) - S.x) * (1 - Math.exp(-14 * dt));
    // Choque suave contra un escalón alto (no se atraviesa): se queda delante y cae
    for (const s of T.segs) if (S.x >= s.x0 - .25 && S.x <= s.x1 + .25 && dOld + .3 <= s.d0 && S.d + .3 > s.d0 && S.y < s.top - STEP) { S.d = s.d0 - .3; S.speed *= .5; S.base = Math.max(S.v0, S.base * .7); }
    // Salto con coyote y buffer
    S.coyote = S.grounded ? COY : S.coyote - dt;
    if (!fin && input.jumpQ > 0 && S.coyote > 0) jump();
    // Muelles, turbos, estrellas, banderas
    if (S.cd > 0) S.cd -= dt;
    if (!fin) {
      for (const sp of T.springs) if (S.cd <= 0 && Math.abs(S.d - sp.d) < .9 && Math.abs(S.x - sp.x) < 1.1 && S.y <= sp.y + 1.2 && S.y >= sp.y - .4) {
        S.d = sp.d; S.vy = SPRING_V; S.grounded = false; S.coyote = 0; S.springT = 1.45; S.cd = .6; sfx('spring'); robot.jumpSquash(); fx.burst(sp.x, sp.y + .8, -sp.d, 18, [0xffd23f, 0x3d8bff, 0xffffff], 3, .6, 1.5);
      }
      for (const t of T.turbos) if (Math.abs(S.d - t.d) < 1.6 && Math.abs(S.x - t.x) < 1.35 && S.y < t.y + 1.5 && S.boostT < .9) {
        S.boostT = 1.6; sfx('turbo'); fx.burst(S.x, S.y + .6, -S.d, 16, [0xffe27a, 0xff9a1f, 0xffffff], 3.5, .5, .5);
      }
      for (const st of T.stars) if (!st.got && Math.abs(st.d - S.d) < 1.3) { const dx = st.x - S.x, dy = st.y - (S.y + .9); if (dx * dx + dy * dy < 1.7) collect(st); }
      if (S.mcd > 0) S.mcd -= dt;
      const hit = S.mcd > 0 ? null : T.monsters?.interact(S);
      if (hit) monsterHit(hit);
      const nx = T.cps[S.cp + 1]; if (nx && S.d >= nx.d) { S.cp++; sfx('flag'); fx.burst(nx.x, nx.y + 1.8, -nx.d, 14, [0xff5fa0, 0xffffff, 0x7ff6ff], 3, .7, 1); }
    }
    // Vertical: gravedad (menor mientras se mantiene el salto subiendo) y suelo
    const yPrev = S.y; S.holdT += dt;
    const hold = input.held && S.vy > 0 && S.holdT < .3 && S.springT <= 0;
    S.vy -= G * (hold ? .5 : 1) * dt; S.y += S.vy * dt;
    const gn = ground(S.d, S.x, yPrev), was = S.grounded;
    if (gn > -1e8 && S.y <= gn && S.vy <= 0) {
      if (gn > yPrev + .02) S.yoff -= gn - yPrev; // escalón: sube suavemente
      S.y = gn; S.vy = 0; S.grounded = true; S.lastSeg = S.seg.i === -1 ? S.lastSeg : S.seg.i; S.springT = 0;
      if (!was) { robot.land(); sfx('land'); }
    } else S.grounded = false;
    S.yoff += (0 - S.yoff) * (1 - Math.exp(-12 * dt));
    if (!fin && S.d >= T.finish) { S.state = 'finish'; S.finishT = 0; sfx('fanfare'); if (!T.friend) say('¡Lo has conseguido!', { icons: ['🎉', '⭐'], line: ['robotito', 'ganamos'] }); callbacks.onState?.('finish'); const a = T.arch; for (let i = 0; i < 4; i++) fx.burst(a.x + (i - 1.5) * 1.5, a.y + 4, -a.d, 40, [0xff5fa0, 0x7ff6ff, 0xffe27a, 0xa75bff, 0x7dff9a], 6, 1.8, 3); }
    if (S.y < FALL_Y && !fin) startBubble();
  }

  function update(dt) {
    S.time += dt;
    if (S.helpT > 0 && (S.helpT -= dt) <= 0) { sfx('help'); say('¡Mira, un puente!', { icons: ['👀', '🌉'], line: ['menta', 'puente'] }); }
    if (S.state === 'ready') { S.readyT -= dt; input.tick(dt); input.jumpQ = 0; if (S.readyT <= 0) { S.state = 'run'; callbacks.onState?.('run'); } }
    else if (S.state === 'run' || S.state === 'finish') {
      const n = Math.max(1, Math.ceil(dt / .0167)); for (let i = 0; i < n; i++) stepRun(dt / n); // paso fijo: el resultado no cambia con los fps
      if (S.state === 'finish') { S.finishT += dt; if (S.finishT > (T.friend ? 3.6 : 1.6) && !S.done) { S.done = true; callbacks.onFinish?.(S.stars); } }
    } else if (S.state === 'bubble') {
      S.bT += dt; const t = clamp(S.bT / B.dur, 0, 1), e = t * t * (3 - 2 * t);
      if (S.bT < .5) { const k = S.bT / .5; S.y = B.y0 + k * (2 - k) * 2.6; } else {
        const u = (S.bT - .5) / (B.dur - .5), k = clamp(u, 0, 1), ee = k * k * (3 - 2 * k), yb = B.y0 + 2.6;
        S.d = B.d0 + (B.d1 - B.d0) * ee; S.x = B.x0 + (B.x1 - B.x0) * ee; S.y = yb + (B.y1 - yb) * ee + Math.sin(k * Math.PI) * 2.4 + Math.sin(S.bT * 4) * .1;
        if (S.bT - dt < .5) sfx('float');
        if (u >= 1) endBubble();
      }
      const grow = Math.min(1, S.bT / .3), wob = 1 + Math.sin(S.bT * 7) * .03;
      bubble.position.set(S.x, S.y + .9, -S.d); bubble.scale.setScalar((.2 + .8 * grow) * wob * 1.15); S.speed = 0;
    }
    T.monsters?.update(dt, S.time, S.d);
    // Puentes: aparecen creciendo
    for (const b of T.segs) if (b.bridge && b.age < 1) { b.age = Math.min(1, b.age + dt * 1.6); const k = b.age; b.mesh.scale.y = Math.max(.01, k * (2 - k)); }
    // Robot
    const bub = S.state === 'bubble';
    robot.root.position.set(S.x, S.y + S.yoff, -S.d);
    robot.update(dt, S.state === 'finish' ? 'spin' : bub ? 'float' : S.state === 'ready' ? 'idle' : S.grounded ? 'run' : 'air', S.speed, S.vy);
    // Sombra: sobre el suelo que haya debajo
    const gs = bub ? -1e9 : ground(S.d, S.x, S.y + .6);
    shadow.visible = !bub && gs > -1e8;
    if (shadow.visible) { const h = Math.max(0, S.y - (gs > -1e8 ? gs : S.y)); shadow.position.set(S.x, (gs > -1e8 ? gs : S.y) + .03, -S.d); shadow.scale.setScalar(clamp(1 - h * .08, .4, 1)); shadow.material.opacity = clamp(.4 - h * .03, .12, .4); }
    // Estrellas girando
    const inst = T.inst;
    for (let i = 0; i < T.stars.length; i++) {
      const st = T.stars[i];
      dummy.position.set(st.x, st.y + Math.sin(S.time * 3 + i) * .1, -st.d); dummy.rotation.set(0, S.time * 2.4 + i, 0); const behind = clamp((S.d - st.d - 3.5) / 1.5, 0, 1); dummy.scale.setScalar(st.got ? 0 : (1.05 + Math.sin(S.time * 5 + i) * .06) * (1 - behind)); // las estrellas que se quedan atrás se encogen (no tapan la cámara) dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    // Cámara detrás y arriba, siguiendo con suavidad; el campo de visión se abre con la velocidad
    const ry = clamp(S.y + S.yoff, -1.2, 99);
    camX += (S.x * .65 - camX) * (1 - Math.exp(-6 * dt)); camY += (ry - camY) * (1 - Math.exp(-3.5 * dt));
    const sp = S.speed, back = 6.6 + clamp((sp - 5) * .12, 0, 1.2);
    let fk = S.state === 'finish' ? clamp(S.finishT / 1.1, 0, 1) : 0; fk = fk * fk * (3 - 2 * fk); // al llegar, la cámara pasa delante para verle la cara
    const bz = back + (aspect < 1 ? 2.2 : 0);
    let px = camX + (S.x * .5 - camX) * fk, py = camY + 3.3 + (S.y + 2.3 - camY - 3.3) * fk, pz = -S.d + bz + (-bz - 6.6) * fk;
    let lx = S.x * (.8 + .2 * fk), ly = camY + .9 + (S.y + 1.1 - camY - .9) * fk, lz = -S.d - 7 + 7 * fk;
    if (T.friend && fk > 0) { // con amiguito: la cámara se pone de lado y mira al robot y al amiguito a la vez
      const fr = T.friend, mx = (S.x + fr.x) / 2, mz = -(S.d + fr.d) / 2, sx = mx + (aspect < 1 ? 8.5 : 7), sy = S.y + 2.4, sz = mz + (aspect < 1 ? 4 : 1.5);
      px += (sx - px) * fk; py += (sy - py) * fk; pz += (sz - pz) * fk; lx += (mx - lx) * fk; ly += (S.y + 1.2 - ly) * fk; lz += (mz - lz) * fk;
    }
    camera.position.set(px, py, pz); camera.lookAt(lx, ly, lz);
    const tf = (aspect < 1 ? 74 : 60) + clamp((sp - 5) * 1.6, 0, 14); fov += (tf - fov) * (1 - Math.exp(-5 * dt));
    if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    lines.update(dt, sp, bub ? 0 : clamp((sp - 7.5) / 3.5, 0, 1));
    fx.update(dt);
  }
  reset();
  return {
    S, update, reset, jump, setAspect(a) { aspect = a; },
    // Ayudas para pruebas
    teleport(d, x = 0, y) { S.d = d; S.x = x; input.tx = x; const g = ground(d, x, 99); S.y = y ?? (g > -1e8 ? g : 0); S.vy = 0; S.grounded = true; },
    set callbacks(c) { callbacks = c; },
  };
}
