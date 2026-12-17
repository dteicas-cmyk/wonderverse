// V-11 Oficios (parte 3): 🏎️ carrera de karts por las calles y 🚲 trucos de bici en el parque. Los crea oficios.js con el mismo contexto `c` y contrato que oficiosgames.js:
// cada juego es UNA RONDA con nivel c.level (1..12); al terminar llama a c.roundWon({coins, up, rest}). Sin texto: medallas, números y dibujos. Nada se quita nunca:
// quedar último también da monedas (menos) y se repite el nivel. Cada juego devuelve { prog() -> {n,total,left,leftIcon}, update(dt,time), cleanup(), press(), debug }.
// Vehículos: c.veh.kart / c.veh.bike = { v, show(x,y,z,yaw), mount(), riding } (build.js; son los vehículos normales del garaje, no invitados).
import * as THREE from '../vendor/three/three.module.js';
import { part, merge, BOX, CONE } from './vox.js';
import { kartRig } from './kart.js';
import { BIKEPARK } from './city.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const NUMF = '-apple-system,"Segoe UI",system-ui,Roboto,sans-serif', FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const FONTH = FONT.replace(/"/g, "'"), NUMH = NUMF.replace(/"/g, "'"); // para usar dentro de style="..."
const GOLD2 = 0xffd23f, CYAN = 0x38e8ff, DARK = 0x14151c, CHAR = 0x262a36;

// Marcas de inicio. kart: línea de salida en la calle z 48..56, entre las calles x 96..104 y 144..152 (lleva al este). bici: puerta sur del parque (city.js BIKEPARK).
export const SITES3 = {
  kart: { x: 124.5, z: 52.5, y: 25, yaw: -Math.PI / 2, w: { cx: 100, cz: 100, r: 230 } },
  bici: { x: BIKEPARK.x, z: BIKEPARK.z, y: 25, yaw: 0, w: { cx: 172, cz: 76, r: 160 }, exists: world => world.get(BIKEPARK.check.x, BIKEPARK.check.y, BIKEPARK.check.z) === 8 }, // 8 = tablón (cima de la pirámide); si falta, el parque no está
};

// ================================================= 🏎️ Carrera de karts =================================================
// Circuito cerrado por las calles (x o z = 52.5, 100.5, 148.5), en el sentido de las agujas del reloj: salida (124.5, 52.5) → este → sur → oeste → sur → oeste → norte → este.
const VERTS = [[148.5, 52.5], [148.5, 100.5], [100.5, 100.5], [100.5, 148.5], [52.5, 148.5], [52.5, 52.5]];
const SP = 1.5; // separación de las muestras del circuito (m)
export const circuit = (() => {
  let pts = [[SITES3.kart.x, SITES3.kart.z], ...VERTS];
  for (let it = 0; it < 3; it++) { const n = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; n.push([.75 * p[0] + .25 * q[0], .75 * p[1] + .25 * q[1]], [.25 * p[0] + .75 * q[0], .25 * p[1] + .75 * q[1]]); } pts = n; }
  const cum = [0]; for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; cum.push(cum[i] + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])); }
  const tot = cum[pts.length], N = Math.round(tot / SP), sp = tot / N, X = new Float32Array(N), Z = new Float32Array(N); let k = 0;
  for (let i = 0; i < N; i++) { const d = i * sp; while (cum[k + 1] < d) k++; const f = (d - cum[k]) / (cum[k + 1] - cum[k]), p = pts[k], q = pts[(k + 1) % pts.length]; X[i] = p[0] + (q[0] - p[0]) * f; Z[i] = p[1] + (q[1] - p[1]) * f; }
  let j0 = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - SITES3.kart.x, Z[i] - SITES3.kart.z); if (d < bd) { bd = d; j0 = i; } }
  const x = new Float32Array(N), z = new Float32Array(N); for (let i = 0; i < N; i++) { x[i] = X[(i + j0) % N]; z[i] = Z[(i + j0) % N]; }
  const turn = new Float32Array(N), hd = i => { const a = (i + 1) % N, b = (i + N - 1) % N; return Math.atan2(z[a] - z[b], x[a] - x[b]); };
  for (let i = 0; i < N; i++) { let d = hd((i + 5) % N) - hd((i + N - 5) % N); d = Math.atan2(Math.sin(d), Math.cos(d)); turn[i] = d; }
  const L = N * sp;
  return {
    N, L, sp, x, z, turn,
    at(s, out = {}) { s = ((s % L) + L) % L; const f = s / sp, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f); out.x = x[i] + (x[j] - x[i]) * u; out.z = z[i] + (z[j] - z[i]) * u; const k2 = (i + 2) % N; out.yaw = Math.atan2(-(x[k2] - x[(i + N - 1) % N]), -(z[k2] - z[(i + N - 1) % N])); out.turn = turn[i]; return out; },
  };
})();
const LAPS = [3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5];
const COLORS = [{ acc: 0xe0403a, acc2: 0xffffff, glow: 0xff4a5a, helmet: 0xe0403a, suit: 0x2a2733 }, { acc: 0x38e8ff, acc2: 0xffffff, glow: 0x38e8ff, helmet: 0x38e8ff, suit: 0x1b2d48 }, { acc: 0xb45cff, acc2: 0xffd0ff, glow: 0xb45cff, helmet: 0xb45cff, suit: 0x2a2733 }];
const MEDAL = ['🥇', '🥈', '🥉', '4️⃣'];
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
let fourth = 0; // cuartos puestos seguidos (solo en esta visita): los rivales se calman un poco

export function kart(c) {
  const L = clamp(c.level || 1, 1, 12), help = !!c.help, S = SITES3.kart, V = c.veh.kart, v = V.v, LAPN = LAPS[L - 1], TOT = LAPN * circuit.L;
  const base = (10.5 + .75 * L) * (help ? .82 : 1) * (c.easy ? .88 : 1) * (1 - Math.min(.12, fourth * .04)), kDown = Math.max(.55, 1 - (L - 4) * .05), tmp = {};
  const slotOf = k => ({ s: -3.2 - 4.2 * (k >> 1), lat: (k & 1 ? 1.5 : -1.5) }), mine = L <= 3 ? 0 : 2, rivalSlots = [0, 1, 2, 3].filter(k => k !== mine);
  const right = (yaw, o) => { o.rx = Math.cos(yaw); o.rz = -Math.sin(yaw); return o; };

  // ---- decorado del circuito: puertas de neón, conos en las curvas y línea de carrera de neón ----
  const decor = [], cones = [], gates = 8;
  const gate = (s, first) => {
    const o = circuit.at(s, {}), yw = o.yaw, rx = Math.cos(yw), rz = -Math.sin(yw), P = (lat, y, sx, sy, sz, col) => part(BOX, o.x + rx * lat, 25 + y, o.z + rz * lat, col, { sx, sy, sz, ry: yw });
    for (const sd of [-1, 1]) decor.push(P(sd * 4.1, 2.2, .34, 4.4, .34, CHAR), P(sd * 4.1, 2.2, .22, 4.5, .4, first ? GOLD2 : CYAN), P(sd * 4.1, .15, .8, .3, .8, 0x262a36));
    decor.push(P(0, 4.5, 8.8, .3, .34, CHAR));
    if (first) for (let i = 0; i < 12; i++) decor.push(P(-3.85 + i * .7, 4.3, .7, .35, .12, (i + (Math.floor(i / 1) & 1)) & 1 ? 0xffffff : 0x111218), P(-3.85 + i * .7, 4.65, .7, .35, .12, i & 1 ? 0x111218 : 0xffffff));
    else decor.push(P(0, 4.5, 8.4, .12, .4, CYAN));
    return o;
  };
  const gp = []; for (let i = 0; i < gates; i++) { const o = gate(i * circuit.L / gates + (i ? 0 : 1.5), i === 0); gp.push(o); }
  for (let i = 0; i < circuit.N; i += 2) { // línea de carrera discontinua (cian) y conos en el interior de las curvas
    const o = circuit.at(i * circuit.sp, tmp), a = Math.abs(o.turn);
    if (i % 4 === 0) decor.push(part(BOX, o.x, 25.05, o.z, 0x1ab0c9, { sx: .16, sy: .04, sz: 2, ry: o.yaw }));
    if (a > .3 && i % 6 === 0) { const sg = o.turn > 0 ? 1 : -1, r2 = right(o.yaw, {}), lx = o.x + r2.rx * 3.4 * sg, lz = o.z + r2.rz * 3.4 * sg; cones.push([lx, lz]); decor.push(part(CONE, lx, 25.28, lz, 0xff7a1a, { sx: .24, sy: .56, sz: .24 }), part(BOX, lx, 25.33, lz, 0xffffff, { sx: .22, sy: .07, sz: .22 }), part(BOX, lx, 25.04, lz, 0x14151c, { sx: .46, sy: .08, sz: .46 })); }
  }
  const decorG = merge(decor), decorM = new THREE.Mesh(decorG, c.vmat); decorM.frustumCulled = false; c.root.add(decorM); c.own(decorG);
  for (const o of gp) c.glow(o.x, 29.8, o.z, CYAN, 6, .35); c.glow(gp[0].x, 29.8, gp[0].z, GOLD2, 9, .5);

  // ---- rivales ----
  const rivals = rivalSlots.map((k, ri) => {
    const rig = kartRig({ ...COLORS[ri], driver: true }); rig.root.visible = true; c.root.add(rig.root); c.own({ dispose: () => rig.dispose() }); const sl = slotOf(k);
    return { rig, s: sl.s, lat: sl.lat, lat0: sl.lat, lane: [-1.4, 0, 1.4][ri] * (ri === 1 ? 1 : 1), mul: [.98, 1.0, 1.03][ri], v: 0, spin: 0, steer: 0, done: false, t: 0, prog: sl.s, ph: Math.random() * 6 };
  });
  const place = (r, dt) => { // coloca el kart rival en el circuito
    const o = circuit.at(r.s, tmp), ex = right(o.yaw, {}), px = o.x + ex.rx * r.lat, pz = o.z + ex.rz * r.lat, R = r.rig;
    R.root.position.set(px, 25, pz); const dyaw = Math.atan2(Math.sin(o.yaw - R.root.rotation.y), Math.cos(o.yaw - R.root.rotation.y)); R.root.rotation.y += dyaw * Math.min(1, dt * 8); r.steer += (clamp(dyaw * 2.2, -1, 1) - r.steer) * Math.min(1, dt * 8);
    r.spin -= r.v * dt / .3; for (const w of R.wheels) w.rotation.x = r.spin; for (const s of R.steerers) s.rotation.y = r.steer * .4; R.lean.rotation.y = clamp(dyaw * .5, -.3, .3);
  };
  rivals.forEach(r => { const o = circuit.at(r.s, tmp); r.rig.root.rotation.y = o.yaw; place(r, 1); });

  // ---- Ian: parrilla, cuenta atrás y marcha ----
  const sl0 = slotOf(mine), o0 = circuit.at(sl0.s, {}), e0 = right(o0.yaw, {}), gx = o0.x + e0.rx * sl0.lat, gz = o0.z + e0.rz * sl0.lat;
  V.show(gx, 25.01, gz, o0.yaw); if (!V.riding) V.mount();
  let t = 0, go = -1, raceT = 0, lap = 0, last = 0, ci = 0, done = false, pos = 1, over = false, pp = sl0.s, fin = 0, smoke = 0, lastPos = 0, hudT = 0, book = null;
  const finishers = [];
  const hud = c.mk('div', `position:absolute;left:50%;top:21%;z-index:9;transform:translate(-50%,-50%);pointer-events:none;font:900 190px/1 ${NUMF};color:#ffd23f;text-shadow:0 0 30px rgba(255,200,60,.9),0 6px 0 #6b4a0e;opacity:0`); c.host.append(hud); c.own({ dispose: () => hud.remove() });
  const card = c.mk('div', `position:absolute;left:50%;top:15%;z-index:9;transform:translate(-50%,-50%);pointer-events:none;display:none;align-items:center;gap:14px;padding:6px 30px;border-radius:70px;background:linear-gradient(#26223a,#0f0e1a);border:6px solid #e0a41a;box-shadow:0 0 30px rgba(255,200,60,.8);color:#ffd23f;font-family:${FONT}`); c.host.append(card); c.own({ dispose: () => card.remove() });
  c.panel.style.display = 'flex'; c.own({ dispose: () => { c.panel.style.display = 'none'; c.panel.textContent = ''; } });
  const showHud = (txt, ms = 700) => { hud.textContent = txt; hud.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(1.25)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }], { duration: ms, easing: 'ease-out' }); hud.style.opacity = 0; };
  const paintPanel = () => { const k = `${MEDAL[Math.min(3, pos - 1)]}|${Math.min(LAPN, lap + 1)}|${Math.floor(raceT * 10)}`; if (k === book) return; book = k; c.panel.innerHTML = `<span style="font:56px/1 ${FONTH}">${MEDAL[Math.min(3, pos - 1)]}</span><span style="font:900 34px/1 ${NUMH};color:#ffd23f">🏁${Math.min(LAPN, lap + 1)}/${LAPN}</span><span style="font:800 32px/1 ${NUMH};color:#fff">${fmt(raceT)}</span>`; };
  const bestKey = 'kart' + L, bestOf = () => Number(c.save.get().life?.jobTime?.[bestKey]) || 0;
  const prog = () => ({ n: Math.min(LAPN, Math.max(0, lap)), total: LAPN, left: Math.max(0, LAPN - lap), leftIcon: '🏁' });

  const rankNow = () => { let r = 1 + finishers.filter(f => f !== 'ian').length; if (!done) for (const q of rivals) if (!q.done && q.prog > pp) r++; return Math.min(4, r); };
  function finish() {
    done = true; fin = raceT; pos = Math.min(4, 1 + finishers.length); finishers.push('ian');
    const prev = bestOf(), rec = !prev || fin < prev; if (rec) c.putMap('jobTime', bestKey, +fin.toFixed(2));
    fourth = pos === 4 ? fourth + 1 : 0;
    const coins = [10, 7, 5, 3][pos - 1] + L;
    card.style.display = 'flex'; card.innerHTML = `<span style="font-size:96px;line-height:1.1">${MEDAL[pos - 1]}</span><span style="font:900 52px/1 ${NUMH}">${fmt(fin)}</span>${rec ? '<span style="font-size:70px;line-height:1">🏆</span>' : ''}`;
    card.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 600, easing: 'ease-out' });
    c.sfx(pos === 1 ? 'fanfare' : 'ok'); c.puff(v.x, v.y + 2, v.z, MEDAL[pos - 1]); for (const col of [0xffd23f, 0x38e8ff, 0xff4a5a]) c.burst(v.x, v.y + 2.5, v.z, col);
    c.roundWon({ coins, up: pos <= 3, rest: 6 });
  }

  return {
    prog, press() {},
    update(dt, time) {
      t += dt;
      // cuenta atrás: 3, 2, 1, ¡YA! (el kart de Ian espera en su sitio)
      if (go < 0) {
        const n = Math.ceil(3.4 - t); if (n !== lastPos) { lastPos = n; if (n >= 1 && n <= 3) { showHud(String(n), 900); c.sfx('tap'); } }
        v.place(gx, 25.01, gz, o0.yaw); if (t >= 3.4) { go = 0; showHud('🏁', 900); c.sfx('flag'); c.sfx('turbo'); }
      } else raceT += dt;
      // progreso de Ian: proyección sobre el circuito cerca de donde iba (laps = vueltas completas)
      { const px = v.x, pz = v.z, N = circuit.N, i0 = ((Math.round((((pp % circuit.L) + circuit.L) % circuit.L) / circuit.sp) % N) + N) % N; let bi = i0, bd = 1e9;
        for (let k = -26; k <= 26; k++) { const i = (i0 + k + N) % N, d = (circuit.x[i] - px) ** 2 + (circuit.z[i] - pz) ** 2; if (d < bd) { bd = d; bi = i; } }
        const loc = bi * circuit.sp, prevLoc = (((pp % circuit.L) + circuit.L) % circuit.L); let dl = loc - prevLoc; if (dl > circuit.L / 2) dl -= circuit.L; else if (dl < -circuit.L / 2) dl += circuit.L; if (go >= 0 || pp < 0 || Math.abs(dl) < 30) pp += dl; }
      if (go < 0) pp = sl0.s; // en la parrilla (antes de la línea) cuenta como negativo
      const nl = Math.max(0, Math.floor(pp / circuit.L)); if (nl > lap && !done) { lap = nl; if (lap < LAPN) { c.sfx('flag'); showHud('🏁', 600); } }
      if (!done && go >= 0 && pp >= TOT) { lap = LAPN; finish(); }
      // rivales: avanzan por el circuito con elástico (si van muy por delante frenan; si van detrás, aprietan)
      for (const r of rivals) {
        if (go >= 0) {
          const gap = pp - r.prog, o = circuit.at(r.s, tmp), cf = 1 - .3 * Math.min(1, Math.abs(o.turn) / 1.1);
          const rub = gap > 0 ? 1 + Math.min(1, gap / 60) * .32 : 1 - Math.min(1, -gap / 50) * .4 * kDown;
          const tv = base * r.mul * cf * rub; r.v += (tv - r.v) * Math.min(1, dt * 1.6); r.s += r.v * dt; r.prog = r.s; r.t += dt;
          r.lat += (r.lane + Math.sin(time * .7 + r.ph) * .5 - r.lat) * Math.min(1, dt * 1.2);
          if (!r.done && r.prog >= TOT) { r.done = true; finishers.push(r); }
        }
        place(r, dt);
      }
      if (!done) pos = rankNow();
      // humito al derrapar
      smoke -= dt; if (smoke <= 0 && Math.abs(v.slip) > .13 && v.speed > 9) { smoke = .16; c.burst(v.x + Math.sin(v.yaw) * .9, v.y + .3, v.z + Math.cos(v.yaw) * .9, 0xd9dee6); }
      hudT -= dt; if (hudT <= 0) { hudT = .1; paintPanel(); }
    },
    cleanup() { c.panel.style.display = 'none'; },
    debug: {
      circuit, rivals, get pos() { return pos; }, get lap() { return lap; }, get lapN() { return LAPN; }, get pp() { return pp; }, get raceT() { return raceT; }, get done() { return done; }, get fin() { return fin; }, get go() { return go; }, vehicle: v,
      autoStep() { // salta 70 m por el circuito (y se salta la cuenta atrás); al acabar, termina
        if (go < 0) { t = 3.4; go = 0; }
        const o = circuit.at(pp + 70, {}); v.place(o.x, 25.01, o.z, o.yaw); return true;
      },
    },
  };
}

// ================================================= 🚲 Trucos de bici =================================================
// Estrellas flotantes por el parque (city.js BIKEPARK): al nivel 1, de suelo; con el nivel salen sobre las rampas (arco de salto), en la cima de la pirámide y encadenadas.
const BP = BIKEPARK;
const ptw = (lx, lz) => [BP.x0 + lx, BP.z0 + lz];
function starSpecs() {
  const g = [[8.5, 8.5], [24.5, 7.5], [31.5, 7.5], [31.5, 24.5], [31.5, 31.5], [19.5, 31.5], [7.5, 31.5], [7.5, 15.5]].map(([lx, lz], i) => ({ tier: 0, kind: 'g', i, p: ptw(lx, lz), y: 26.15 }));
  const arc = [];
  BP.ramps.forEach((r, i) => { // salto: la estrella sale ~2,8 m más allá del filo, 2 de altura sobre la cima de la rampa; la encadenada, a 5,4 m
    const f = r.dir === 0 ? [1, 0] : r.dir === 1 ? [-1, 0] : r.dir === 2 ? [0, 1] : [0, -1], H = 25 + r.n, c0 = f[0] ? [r.lip, r.lz + .5] : [r.lx + .5, r.lip];
    const at = d => ptw(c0[0] + f[0] * d, c0[1] + f[1] * d);
    arc.push({ tier: r.n === 2 ? 1 : 2, kind: 'a', i, p: at(2.8), y: H + 2 }, { tier: 4, kind: 'c', i, p: at(5.4), y: H + 1.4 });
  });
  const pyr = { tier: 3, kind: 'p', i: 0, p: ptw(19.5, 19.5), y: 29.1 };
  return { g, arc, pyr };
}
const MINLV = { 0: 1, 1: 3, 2: 5, 3: 7, 4: 9 };
function starGeo() {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i & 1 ? .45 : 1, a = i / 10 * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); } sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: .5, bevelEnabled: false }); g.translate(0, 0, -.25); return g;
}

export function bici(c) {
  const L = clamp(c.level || 1, 1, 12), help = !!c.help, S = SITES3.bici, V = c.veh.bike, v = V.v, spec = starSpecs(), TOTAL = 4 + L;
  let pool = [...spec.arc.filter(s => MINLV[s.tier] <= L && (!help || s.tier <= 1)), ...(L >= MINLV[3] && !help ? [spec.pyr] : [])];
  pool = shuffle(pool).sort((a, b) => a.tier - b.tier).slice(0, Math.max(0, Math.min(pool.length, TOTAL - (help ? 4 : 2))));
  const nG = Math.min(8, TOTAL - pool.length), list = [...shuffle(spec.g).slice(0, nG), ...pool].map((s, i) => ({ ...s, id: i, got: false, mesh: null, ph: i * 1.3 }));
  const total = list.length, R = help ? 2.3 : 1.7;
  const geo = starGeo(), sg = part(geo, 0, 0, 0, GOLD2, { sx: .62, sy: .62, sz: .62 }), starG = merge([sg]); c.own({ dispose: () => { geo.dispose(); starG.dispose(); } });
  for (const s of list) {
    const m = new THREE.Mesh(starG, c.vmat); m.position.set(s.p[0], s.y, s.p[1]); m.frustumCulled = false; c.root.add(m); s.mesh = m;
    s.gl = c.glow(s.p[0], s.y, s.p[1], 0xffc83a, 3.4, .55);
  }
  const bcn = c.beacon(0x38e8ff, 26), arrow = c.arrow('⭐'); let n = 0, over = false, near = null, tt = 0;
  V.show(S.x, 25.01, S.z - 1, S.yaw); if (!V.riding) V.mount();
  const collect = s => {
    s.got = true; n++; s.mesh.visible = false; s.gl.visible = false; const trick = v.tricking ? 1 : 0, pay = 1 + (L >> 2) + trick * 2 + (s.kind === 'a' || s.kind === 'c' ? 1 : 0);
    c.pay(pay, s.p[0], s.y + .8, s.p[1], trick ? '🤸' : '⭐'); c.sfx('star'); c.burst(s.p[0], s.y, s.p[1], 0xffd23f); c.burst(s.p[0], s.y, s.p[1], 0x38e8ff);
    if (n >= total) { over = true; bcn.show(false); arrow.hide(); c.roundWon(); }
  };
  return {
    prog: () => ({ n, total, left: total - n, leftIcon: '⭐' }), press() { v.act?.(); },
    update(dt, time) {
      tt += dt; const cy = v.y + .65; let best = null, bd = 1e9;
      for (const s of list) {
        if (s.got) continue; s.mesh.rotation.y = time * 2.2 + s.ph; s.mesh.position.y = s.y + Math.sin(time * 2 + s.ph) * .12; s.gl.position.y = s.mesh.position.y;
        const dx = v.x - s.p[0], dz = v.z - s.p[1], d = Math.hypot(dx, dz); if (d < R && Math.abs(cy - s.y) < 1.4 && !over) { collect(s); continue; }
        if (d < bd) { bd = d; best = s; }
      }
      near = best; if (best && !over) { bcn.set(best.p[0], 25, best.p[1]); bcn.show(true); bcn.tick(time); arrow.aim(best.p[0], best.y, best.p[1]); } else { bcn.show(false); arrow.hide(); }
    },
    cleanup() {},
    debug: {
      stars: list, get near() { return near; }, vehicle: v, spec,
      autoStep() { const s = list.find(q => !q.got); if (!s) return false; v.place(s.p[0], s.y - .65, s.p[1], 0); collect(s); return true; },
    },
  };
}
