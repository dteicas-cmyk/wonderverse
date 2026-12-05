// Robots rivales amistosos (Noche 1.1-5): corren por la misma pista con las mismas reglas (suelo, escalones, huecos, muelles) y un piloto
// automático sencillo: siguen el carril, saltan antes de los huecos y pasan por los muelles. Van al ritmo del niño (la velocidad se
// acerca a la suya y la distancia que los separa se va cerrando), así que unas veces van delante y otras detrás. No chocan con nadie:
// se cruzan sin tocarse. Si alguno llegara a caerse, vuelve sin ruido al siguiente tramo (nunca pasa en las pistas actuales).
// Al llegar a la meta celebran; el orden de llegada solo sirve para repartir medallas (todos reciben una).
import { createRobot, COLORS } from './robot.js';

const STEP = .55, G = 26, JV = 9.4, SPRING_V = 16, SPRING_MIN = 13, FALL_Y = -1.4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LANES = [-2.3, 2.3, 1.0];

export function createRivals(THREE, { scene, track: T, runner, fx, easy = false, playerColor = 0 }) {
  const S = runner.S, colors = COLORS.filter(c => c.hex !== playerColor).slice(0, 3);
  const shG = new THREE.CircleGeometry(.62, 20), R0 = { lo: 0, hi: 0 }, R1 = { lo: 0, hi: 0 };
  const list = colors.map((c, i) => {
    const robot = createRobot(THREE, c.hex); scene.add(robot.root);
    const shadow = new THREE.Mesh(shG, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false, fog: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 2; scene.add(shadow);
    return { i, hex: c.hex, robot, shadow, d: 0, x: LANES[i], y: 0, vy: 0, grounded: true, speed: 0, springT: 0, cd: 0, holdT: 0, lane: LANES[i], ph: i * 2.1, finished: false, finishAt: 0, minY: 99, rescues: 0, jumps: 0, t: 0 };
  });

  function range(d, out) { // lado a lado permitido a la distancia d
    let lo = 1e9, hi = -1e9, near = null, nd = 1e9;
    for (const s of T.segs) {
      if (d >= s.d0 - .2 && d <= s.d1 + .2) { if (s.x0 < lo) lo = s.x0; if (s.x1 > hi) hi = s.x1; }
      else if (s.d0 > d && s.d0 - d < nd) { nd = s.d0 - d; near = s; }
    }
    if (lo > hi && near) { lo = near.x0; hi = near.x1; }
    out.lo = lo + .5; out.hi = hi - .5; if (out.lo > out.hi) out.lo = out.hi = (lo + hi) / 2;
  }
  function ground(d, x, yRef) {
    let best = -1e9;
    for (const s of T.segs) if (d >= s.d0 && d <= s.d1 && x >= s.x0 - .25 && x <= s.x1 + .25 && s.top <= yRef + STEP && s.top > best) best = s.top;
    return best;
  }
  function gapDist(d) { // metros hasta el próximo hueco (Infinity si no hay)
    let cur = d; for (let k = 0; k < 4; k++) { let e = -1e9; for (const s of T.segs) if (s.d0 <= cur + .01 && s.d1 + .2 >= cur && s.d1 > e) e = s.d1; if (e <= cur) break; cur = e; }
    let nx = 1e9; for (const s of T.segs) if (s.d0 > cur - .01 && s.d0 < nx) nx = s.d0;
    return nx < 1e8 && nx - cur > .5 ? cur - d : Infinity;
  }
  function placeShadow(r) {
    const g = ground(r.d, r.x, r.y + .6), ok = g > -1e8 && r.y >= g - .1; r.shadow.visible = ok;
    if (ok) { const h = Math.max(0, r.y - g); r.shadow.position.set(r.x, g + .03, -r.d); r.shadow.scale.setScalar(clamp(1 - h * .08, .4, 1)); r.shadow.material.opacity = clamp(.35 - h * .03, .1, .35); }
  }
  function reset() {
    list.forEach(r => {
      r.d = 0; r.x = r.lane = LANES[r.i]; r.vy = 0; r.grounded = true; r.speed = 0; r.springT = 0; r.cd = 0; r.finished = false; r.minY = 99; r.rescues = 0; r.jumps = 0; r.t = 0;
      const g = ground(0, r.x, 99); r.y = g > -1e8 ? g : 0; r.robot.root.rotation.y = 0; r.robot.root.position.set(r.x, r.y, 0);
    });
  }
  function rescue(r) { // red de seguridad: sin ruido, al siguiente tramo
    const nx = T.segs.filter(s => s.d0 > r.d - 1 && !s.bridge).sort((a, b) => a.d0 - b.d0)[0] || T.segs[0];
    r.d = nx.d0 + 1.2; r.x = nx.cx; r.y = nx.top; r.vy = 0; r.grounded = true; r.rescues++;
  }
  function stepOne(r, i, dt) {
    r.t += dt;
    if (r.finished) { // frena junto a la meta y celebra
      r.speed = Math.max(0, r.speed - r.speed * 2.4 * dt - 1.2 * dt);
      const lastEnd = Math.max(...T.segs.map(s => s.d1)); r.d = Math.min(r.d + r.speed * dt, Math.min(T.finish + 14, lastEnd - 3));
      const a = T.arch, tx = a.x + (i - 1) * 1.7; r.x += (tx - r.x) * (1 - Math.exp(-3 * dt));
    } else {
      // velocidad: la del niño más un vaivén propio, y una goma que acerca las distancias (así se cruzan de puesto)
      const pv = Math.max(S.v0, S.base), pe = S.state === 'bubble' ? pv : Math.max(pv, S.speed), dd = S.d - r.d, bias = (easy ? -.07 : .03) + Math.sin(r.t * .35 + r.ph) * .14 + (i - 1) * .02;
      let tgt = pe * (1 + bias) + clamp(dd * .28, -4.5, 6);
      if (easy && r.d > S.d - 2.5 - i * 1.5) tgt = Math.min(tgt, pv * .6); // en modo fácil se quedan un poquito detrás
      const gd = gapDist(r.d); if (gd < 30) tgt = Math.max(tgt, 8.3); // para saltar un hueco hace falta algo de carrerilla
      tgt = clamp(tgt, 5.5, 13.5); if (r.springT > 0) { r.springT -= dt; tgt = Math.max(tgt, SPRING_MIN); }
      r.speed += (tgt - r.speed) * (1 - Math.exp(-2.4 * dt));
      const dOld = r.d; r.d += r.speed * dt;
      // carril: dentro de lo que hay ahora y un poco más adelante; hacia el muelle si viene uno
      range(r.d, R0); range(r.d + Math.max(5, r.speed * .6), R1);
      let lo = Math.max(R0.lo, R1.lo), hi = Math.min(R0.hi, R1.hi); if (lo > hi) lo = hi = clamp((R1.lo + R1.hi) / 2, R0.lo, R0.hi);
      let lane = r.lane + Math.sin(r.t * .5 + r.ph) * .55;
      for (const sp of T.springs) if (sp.d > r.d - 1 && sp.d - r.d < 26 && gapDist(sp.d) < 14) { lane = sp.x; break; }
      r.x += (clamp(lane, lo, hi) - r.x) * (1 - Math.exp(-5 * dt));
      // saltar: antes de un hueco o un escalón alto
      if (r.grounded && r.cd <= 0) {
        const la = r.speed * .09 + .3, ahead = ground(r.d + la, r.x, r.y + .05);
        if (ahead < -1e8 && gapDist(r.d) < la + .8) { r.vy = JV; r.grounded = false; r.holdT = 0; r.jumps++; }
        else for (const s of T.segs) if (r.x >= s.x0 - .25 && r.x <= s.x1 + .25 && dOld + .3 <= s.d0 && r.d + .6 > s.d0 && r.y < s.top - STEP) { r.vy = JV; r.grounded = false; r.holdT = 0; r.jumps++; break; }
      }
      if (r.cd > 0) r.cd -= dt;
      for (const sp of T.springs) if (r.cd <= 0 && Math.abs(r.d - sp.d) < .9 && Math.abs(r.x - sp.x) < 1.1 && r.y <= sp.y + 1.2 && r.y >= sp.y - .4) {
        r.d = sp.d; r.vy = SPRING_V; r.grounded = false; r.springT = 1.45; r.cd = .6; fx.burst(sp.x, sp.y + .8, -sp.d, 10, [0xffd23f, 0x3d8bff, 0xffffff], 3, .6, 1.5);
      }
      if (r.d >= T.finish) { r.finished = true; r.finishAt = S.time; fx.burst(r.x, r.y + 1.2, -r.d, 18, [0xff5fa0, 0x7ff6ff, 0xffe27a], 4, 1, 2); }
    }
    r.holdT += dt;
    const hold = r.vy > 0 && r.holdT < .3 && r.springT <= 0 && !r.finished, yPrev = r.y;
    r.vy -= G * (hold ? .5 : 1) * dt; r.y += r.vy * dt;
    const gn = ground(r.d, r.x, yPrev);
    if (gn > -1e8 && r.y <= gn && r.vy <= 0) { r.y = gn; r.vy = 0; r.grounded = true; r.springT = 0; } else r.grounded = false;
    if (r.y < r.minY) r.minY = r.y;
    if (r.y < FALL_Y) rescue(r);
  }
  function update(dt) {
    const st = S.state;
    list.forEach((r, i) => {
      if (st === 'ready') { r.robot.update(dt, 'idle'); }
      else {
        const n = Math.max(1, Math.ceil(dt / .0167)); for (let k = 0; k < n; k++) stepOne(r, i, dt / n);
        r.robot.update(dt, r.finished ? 'spin' : r.grounded ? 'run' : 'air', r.speed, r.vy);
      }
      r.robot.root.position.set(r.x, r.y, -r.d); placeShadow(r);
    });
  }
  // Orden de llegada para repartir medallas: primero quien ya cruzó la meta (por hora), luego por distancia. Todos reciben una.
  function rank() {
    const me = { kind: 'me', hex: playerColor, fin: S.state === 'finish', t: S.time - S.finishT, d: S.d };
    const all = [me, ...list.map(r => ({ kind: 'rival', hex: r.hex, fin: r.finished, t: r.finishAt, d: r.d }))];
    all.sort((a, b) => (b.fin - a.fin) || (a.fin && b.fin ? a.t - b.t : b.d - a.d));
    return all;
  }
  reset();
  return {
    list, update, reset, rank,
    stats: () => list.map(r => ({ i: r.i, d: +r.d.toFixed(1), y: +r.y.toFixed(2), minY: +r.minY.toFixed(2), rescues: r.rescues, jumps: r.jumps, finished: r.finished, speed: +r.speed.toFixed(1) })),
    dispose() { list.forEach(r => { scene.remove(r.robot.root); r.robot.dispose(); scene.remove(r.shadow); r.shadow.material.dispose(); }); shG.dispose(); },
  };
}
