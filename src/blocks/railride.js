// Vagonetas de Ian (Mundo subterráneo, tanda 2): las aparcadas (save.mine.carts, como mucho 3 a la vez entre todos los mundos) y el viaje por la red de vías (railnet.js).
//  · Se pone con la casilla 🛒 de la barra sobre una vía; se coge con el pico; se sube tocándola o con el botón ⬆️ cuando Ian está junto a ella; ⬇️ para bajar.
//  · Rueda sola: ~5 bloques/s en llano, más rápido cuesta abajo y más despacio cuesta arriba (nunca se para); los aceleradores la lanzan a ~10 durante unos segundos.
//    En un cruce sigue recto si puede y si no gira; al final de una vía frena suave y da la vuelta; en un circuito cerrado da vueltas hasta que Ian baje.
//  · Si le quitan el raíl de debajo, lo trata como fin de vía; si una aparcada se queda sin vía, desaparece con un humito y vuelve a la barra.
// La cámara va detrás (con paredes), el muñeco sentado; build.js solo cede la cámara, el muñeco y los toques mientras `riding`.
import * as THREE from '../vendor/three/three.module.js';
import { B } from './world.js';
import { createCart } from './rails.js';
import { icon } from './hotbar.js';
import { DX, DZ, opp } from './railnet.js';
import { MAX_CARTS } from '../core/save.js';

export const BASE_V = 5, BOOST_V = 10, BOOST_T = 2.2, BRAKE = 5;
const BASE_Y = .12, FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const yawOf = d => Math.atan2(-DX[d], -DZ[d]); // la vagoneta mira hacia -Z: giro que la pone mirando hacia la dirección d

export function createRailRide({ scene, world, camera, player, host, avatar, atlas, save, sfx, parts, net, items, worldId, btnCss, ui, blocked, onEnter, onChange }) {
  const M = () => save.get().mine, upd = fn => save.update(s => fn(s.mine));
  const meshes = new Map(); // entrada de save.mine.carts → malla (solo las de este mundo)
  const mine = () => M().carts.filter(e => e.w === worldId);
  let dead = false, rd = null, camP = null, camL = null, fov0 = camera.fov, ver = -1, lastNear = null;
  const tmp = { cell: null, inArm: 0 }, v3 = new THREE.Vector3();

  // ---- las aparcadas ----
  const poseOf = e => ({ x: e.x + .5, y: e.y + BASE_Y, z: e.z + .5, yaw: yawOf(e.r) });
  function show(e) {
    if (meshes.has(e)) return; const m = createCart(); const p = poseOf(e); m.position.set(p.x, p.y, p.z); m.rotation.set(0, p.yaw, 0, 'YXZ'); scene.add(m); meshes.set(e, m);
  }
  function hide(e) { const m = meshes.get(e); if (!m) return; scene.remove(m); m.dispose(); meshes.delete(e); }
  const puff = (x, y, z) => { sfx('pop'); for (const c of [0xffffff, 0xd0d6dd, 0xffd23f]) parts.burst(Math.floor(x), Math.floor(y), Math.floor(z), c); };
  const occupied = (x, y, z, but) => mine().some(e => e !== but && e.x === x && e.y === y && e.z === z);
  function drop(e, toItem = true) { // una vagoneta sale del mundo (con humito); si toItem, vuelve a la barra
    const m = meshes.get(e); if (m) puff(m.position.x, m.position.y + .4, m.position.z); hide(e);
    upd(m2 => { const i = m2.carts.indexOf(e); if (i >= 0) m2.carts.splice(i, 1); }); if (toItem) items.add('cart', 1);
  }
  function addEntry(x, y, z, r) { // la 4.ª hace desaparecer a la más vieja (que vuelve a la barra)
    while (M().carts.length >= MAX_CARTS) drop(M().carts[0], true);
    const e = { w: worldId, x, y, z, r: r & 3 }; upd(m => { m.carts.push(e); }); show(e); return e;
  }
  const headingAt = c => { const a = net.armsOf(c); const real = [0, 1, 2, 3].filter(d => a[d] >= 0); return real.length ? real[0] : 0; };
  function placeAt(x, y, z) { // sobre una vía y sin otra vagoneta; gasta una de la barra
    if (!net.has(x, y, z) || occupied(x, y, z) || (rd && rd.e.x === x && rd.e.y === y && rd.e.z === z)) return false;
    if (!items.use('cart')) { items.hint(B.CART_ITEM); return false; }
    addEntry(x, y, z, headingAt(net.get(x, y, z))); sfx('place'); const m = meshes.get(M().carts[M().carts.length - 1]); if (m) puff(m.position.x, m.position.y + .4, m.position.z); return true;
  }
  function spawnFree(x, y, z, r) { return addEntry(x, y, z, r); } // una de regalo (la vía rota de la mina)
  function validate() { for (const e of mine().slice()) if ((!rd || rd.e !== e) && !net.has(e.x, e.y, e.z)) drop(e, true); }
  for (const e of mine()) show(e); validate();

  // ---- el botón ⬆️ / ⬇️ (como el de los vehículos) ----
  const btn = document.createElement('button'); btn.setAttribute('aria-label', 'Vagoneta');
  const ic = icon(atlas.image, B.CART_ITEM); ic.style.cssText = 'width:76px;height:76px;pointer-events:none'; const bdg = document.createElement('span'); bdg.textContent = '⬆️';
  bdg.style.cssText = `position:absolute;right:2px;bottom:0;font-size:34px;line-height:1;pointer-events:none;font-family:${FONT}`; btn.append(ic, bdg);
  btn.style.cssText = btnCss + ';bottom:448px;width:112px;height:112px;display:none;background:linear-gradient(#3a3550,#14131f);box-shadow:0 8px 0 #e0a41a,0 12px 20px rgba(0,0,0,.25)';
  host.append(btn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.style.transform = 'translateY(6px)'; if (rd) dismount(); else if (lastNear) mount(lastNear); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => { btn.style.transform = ''; });
  for (const ev of ['touchstart', 'mousedown']) btn.addEventListener(ev, e => e.stopPropagation(), { passive: true });

  // ---- viaje ----
  const pathNow = () => net.path(rd.cell, rd.inArm, rd.out);
  function sample(P, s, o) { // posición y tangente a s bloques del principio del camino
    const c = P.cum; let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++;
    const u = Math.min(1, Math.max(0, (s - c[i]) / Math.max(1e-6, c[i + 1] - c[i]))), a = P.pts[i], b = P.pts[i + 1];
    o.x = a[0] + (b[0] - a[0]) * u; o.y = a[1] + (b[1] - a[1]) * u; o.z = a[2] + (b[2] - a[2]) * u; o.fx = b[0] - a[0]; o.fy = b[1] - a[1]; o.fz = b[2] - a[2]; return o;
  }
  const S0 = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 };
  function remaining() { // hasta el fin de la vía siguiendo el mismo camino (Infinity si hay más de 12 bloques o es un circuito)
    let tot = pathNow().len - rd.s, c = rd.cell, out = rd.out; const r = { cell: null, inArm: 0 };
    for (let k = 0; k < 14; k++) {
      if (tot > 12) return Infinity;
      if (!net.next(c, out, r)) return tot;
      c = r.cell; out = net.exit(c, r.inArm); tot += net.path(c, r.inArm, out).len;
    }
    return Infinity;
  }
  function enter(c) { // entrar en una celda nueva
    if (c.kind === 2) { rd.boostT = BOOST_T; sfx('turbo'); }
    onEnter?.(c);
  }
  function reverse() { // fin de la vía: frena, da la vuelta y se queda un momentito quieta
    const nin = rd.out; rd.inArm = nin; rd.out = net.exit(rd.cell, nin); rd.s = 0; rd.v = 0; rd.pause = .35; rd.yaw = wrap(rd.yaw + Math.PI); rd.bounces++;
  }
  function advance(ds) {
    rd.s += ds;
    for (let guard = 0; guard < 6; guard++) {
      const P = pathNow(); if (rd.s < P.len) break;
      const nx = net.next(rd.cell, rd.out, tmp);
      if (!nx) { rd.s = P.len; reverse(); break; }
      rd.s -= P.len; rd.prev = rd.cell; rd.prevOut = rd.out; rd.cell = nx.cell; rd.inArm = nx.inArm; rd.out = net.exit(rd.cell, rd.inArm); rd.cells++; enter(rd.cell);
    }
  }
  function mount(e) {
    if (rd || dead || blocked?.()) return false; const c = net.get(e.x, e.y, e.z); if (!c) return false;
    const a = net.armsOf(c), real = [0, 1, 2, 3].filter(d => a[d] >= 0), out = a[e.r] >= 0 || !real.length ? e.r : real[0];
    const inArm = c.n >= 2 ? (a[opp(out)] >= 0 ? opp(out) : real.find(d => d !== out)) : opp(out);
    rd = { e, cell: c, inArm, out, s: 0, v: 0, pause: .25, boostT: 0, yaw: yawOf(out), pitch: 0, roll: 0, wheel: 0, prev: null, prevOut: 0, cells: 0, bounces: 0, spark: 0, fovK: 0, seat: { x: 0, y: 0, z: 0, speed: 0, mx: 0, mz: 0, camYaw: 0, onGround: true, vy: 0, wet: false, groundY: 0, sit: true, face: 0 } };
    rd.s = pathNow().len / 2; camP = camL = null; fov0 = camera.fov; ui.ride(true); bdg.textContent = '⬇️'; btn.style.display = 'flex'; sfx('ok');
    meshes.get(e) || show(e); return true;
  }
  function freeCell(c, but) { // la celda libre más cercana siguiendo la vía (por si ya hay otra vagoneta aparcada donde se queda)
    const seen = new Set([c]), q = [c], r = { cell: null, inArm: 0 };
    while (q.length && seen.size < 12) { const k = q.shift(); if (!occupied(k.x, k.y, k.z, but)) return k; for (let d = 0; d < 4; d++) { const n = net.next(k, d, r); if (n && !seen.has(n.cell)) { seen.add(n.cell); q.push(n.cell); } } }
    return c;
  }
  function dismount(forced) {
    if (!rd) return; const e = rd.e, c = freeCell(rd.cell.dead ? (net.nearest(player.x, player.y, player.z, 3) || rd.cell) : rd.cell, e), heading = net.armsOf(c)[rd.out] >= 0 ? rd.out : (net.armsOf(c)[opp(rd.out)] >= 0 ? opp(rd.out) : rd.out);
    const m = meshes.get(e), yaw = rd.yaw; rd = null; ui.ride(false); bdg.textContent = '⬆️'; btn.style.display = 'none'; if (camera.fov !== fov0) { camera.fov = fov0; camera.updateProjectionMatrix(); }
    if (!net.has(c.x, c.y, c.z)) { drop(e, true); return; }
    upd(() => { e.x = c.x; e.y = c.y; e.z = c.z; e.r = heading & 3; });
    if (m) { m.position.set(c.x + .5, c.y + BASE_Y, c.z + .5); m.rotation.set(0, yawOf(e.r), 0, 'YXZ'); }
    // el niño baja a un lado (o delante / detrás)
    const fx = DX[e.r], fz = DZ[e.r], rx = -fz, rz = fx; let spot = null; // (rx, rz): a la derecha de la marcha
    for (const [a, b] of [[1.15, 0], [-1.15, 0], [1.5, 0], [-1.5, 0], [0, 1.7], [0, -1.7]]) {
      const px = c.x + .5 + rx * a + fx * b, pz = c.z + .5 + rz * a + fz * b; world.ensureAround(px, pz, 0);
      for (const dy of [0, 1]) { const py = c.y + dy + .01; if (!player.hit(px, py, pz) && world.solidAt(Math.floor(px), Math.floor(py - .2), Math.floor(pz))) { spot = [px, py, pz]; break; } }
      if (spot) break;
    }
    if (!spot) spot = [c.x + .5, c.y + 1.3, c.z + .5];
    Object.assign(player, { x: spot[0], y: spot[1], z: spot[2], vy: 0, stepOff: 0, yaw: Math.atan2(-DX[e.r], -DZ[e.r]) + 0, pitch: -.2 }); avatar.snap(player.yaw); ui.after?.();
    sfx(forced ? 'try' : 'tap'); upd(() => {}); save.saveNow?.(); onChange?.();
  }

  const camTo = new THREE.Vector3(), head = new THREE.Vector3();
  function placeCamera(dt, x, y, z) { // detrás y arriba; si hay pared, se acerca
    const fx = -Math.sin(rd.yaw), fz = -Math.cos(rd.yaw), back = 5 + rd.fovK * 1.4, dist = back;
    head.set(x, y + 1.3, z); camTo.set(x - fx * dist, y + 2.5, z - fz * dist);
    let f = 1; for (let i = 1; i <= 12 && f === 1; i++) { const t = i / 12, qx = head.x + (camTo.x - head.x) * t, qy = head.y + (camTo.y - head.y) * t, qz = head.z + (camTo.z - head.z) * t; if (world.solidAt(Math.floor(qx), Math.floor(qy), Math.floor(qz))) f = Math.max(.12, (i - 1.6) / 12); }
    camTo.set(head.x + (camTo.x - head.x) * f, head.y + (camTo.y - head.y) * f, head.z + (camTo.z - head.z) * f);
    const look = v3.set(x + fx * 4, y + .8, z + fz * 4);
    if (!camP) { camP = camTo.clone(); camL = look.clone(); } else { camP.lerp(camTo, 1 - Math.exp(-(f < 1 ? 18 : 7) * dt)); camL.lerp(look, 1 - Math.exp(-10 * dt)); }
    camera.position.copy(camP); camera.lookAt(camL);
    const fv = 72 + rd.fovK * 8; if (Math.abs(camera.fov - fv) > .05) { camera.fov += (fv - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  }
  function ride(dt) {
    const e = rd.e, m = meshes.get(e);
    if (rd.cell.dead) { // le quitaron el raíl de debajo: fin de vía → rebota hacia atrás (o al raíl más cercano)
      const back = rd.prev && !rd.prev.dead ? rd.prev : net.nearest(m.position.x, m.position.y, m.position.z, 2.5);
      if (!back) { dismount(true); return; }
      const k = net.armsOf(back).findIndex(a => a >= 0); rd.cell = back; rd.inArm = back === rd.prev ? rd.prevOut : (k < 0 ? 2 : k); rd.out = net.exit(back, rd.inArm); rd.s = 0; rd.v = 0; rd.pause = .3; rd.yaw = wrap(rd.yaw + Math.PI); rd.prev = null;
    }
    const P = pathNow(), grade = P.rise / P.hlen;
    let vt = BASE_V * (grade > 0 ? 1 - .45 * Math.min(1, grade) : 1 + .5 * Math.min(1, -grade));
    if (rd.boostT > 0) { rd.boostT -= dt; vt = Math.max(vt, BOOST_V); }
    const rem = remaining(), cap = rem === Infinity ? Infinity : Math.sqrt(2 * BRAKE * Math.max(0, rem - .05)) + .45;
    if (rd.pause > 0) { rd.pause -= dt; rd.v = 0; } else { rd.v += (Math.min(vt, cap) - rd.v) * (1 - Math.exp(-(vt > rd.v ? 2.4 : 4.5) * dt)); if (rd.v > cap) rd.v = cap; }
    if (rd.pause <= 0) advance(rd.v * dt);
    const Q = pathNow(); sample(Q, Math.min(Q.len, rd.s), S0);
    const h = Math.hypot(S0.fx, S0.fz) || 1, tYaw = Math.atan2(-S0.fx, -S0.fz), tPitch = Math.atan2(S0.fy, h);
    if (rd.pause <= 0 || rd.v > .2) { const dy = wrap(tYaw - rd.yaw), k = 1 - Math.exp(-16 * dt), rate = dy * k / Math.max(dt, 1e-3); rd.yaw = wrap(rd.yaw + dy * k); rd.roll += (Math.max(-.22, Math.min(.22, rate * .1)) - rd.roll) * Math.min(1, dt * 8); }
    rd.pitch += (tPitch - rd.pitch) * (1 - Math.exp(-14 * dt));
    rd.fovK += ((rd.boostT > 0 ? 1 : 0) - rd.fovK) * Math.min(1, dt * 3);
    rd.wheel += rd.v * dt / .2;
    m.position.set(S0.x, S0.y, S0.z); m.rotation.set(rd.pitch, rd.yaw, rd.roll, 'YXZ'); m.spin(rd.wheel);
    if (rd.boostT > 0 && rd.v > 6) { rd.spark -= dt; if (rd.spark <= 0) { rd.spark = .07; parts.burst(Math.floor(S0.x - Math.sin(rd.yaw) * .9), Math.floor(S0.y), Math.floor(S0.z - Math.cos(rd.yaw) * .9), Math.random() < .5 ? 0xffb347 : 0xfff0a0); } }
    Object.assign(player, { x: S0.x, y: S0.y - BASE_Y, z: S0.z, vy: 0, onGround: true, stepOff: 0, yaw: rd.yaw });
    placeCamera(dt, S0.x, S0.y, S0.z);
    const s = rd.seat; s.x = S0.x; s.y = S0.y + .2; s.z = S0.z; s.groundY = S0.y; s.face = rd.yaw; s.camYaw = rd.yaw; avatar.update(dt, s); avatar.setOpacity(1);
  }

  // ---- cada fotograma ----
  function update(dt, busy) {
    if (dead) return;
    if (net.version !== ver) { ver = net.version; validate(); }
    if (rd) { ride(Math.min(dt, .05)); return; }
    // ¿hay una vagoneta junto a Ian? → botón ⬆️ (también se sube tocándola)
    let near = null, bd = 3.3 * 3.3;
    if (!busy && !blocked?.()) for (const e of mine()) { const d = (e.x + .5 - player.x) ** 2 + (e.z + .5 - player.z) ** 2; if (d < bd && Math.abs(e.y - player.y) < 2.5) { bd = d; near = e; } }
    if (near !== lastNear) { lastNear = near; btn.style.display = near ? 'flex' : 'none'; if (near) sfx('pop'); }
  }
  function tap(cx, cy, tool) { // un toque en el mundo sobre una vagoneta aparcada: con el pico la coge, si no, se sube. true = ya atendido
    if (rd || dead || blocked?.()) return false; const r = host.getBoundingClientRect();
    for (const e of mine()) {
      const hd = Math.hypot(e.x + .5 - player.x, e.z + .5 - player.z); if (hd > 7 || Math.abs(e.y - player.y) > 3) continue;
      v3.set(e.x + .5, e.y + .7, e.z + .5).project(camera);
      if (v3.z < 1 && Math.hypot(r.left + (v3.x + 1) / 2 * r.width - cx, r.top + (1 - v3.y) / 2 * r.height - cy) < 95) {
        if (tool === 'pick') { drop(e, true); return true; }
        if (hd < 4.6) { mount(e); return true; }
      }
    }
    return false;
  }

  const debug = {
    get carts() { return M().carts.map(c => ({ ...c })); }, get here() { return mine().length; },
    ride(i = 0) { const e = mine()[i]; return e ? mount(e) : false; }, dismount: () => dismount(), place: (x, y, z) => placeAt(x, y, z), drop: i => { const e = mine()[i]; if (e) drop(e, true); },
    get riding() { return !!rd; }, get ridestate() { return rd && { cell: [rd.cell.x, rd.cell.y, rd.cell.z], v: +rd.v.toFixed(2), s: +rd.s.toFixed(2), boost: +rd.boostT.toFixed(2), bounces: rd.bounces, cells: rd.cells, yaw: +rd.yaw.toFixed(2), pos: meshes.get(rd.e) && meshes.get(rd.e).position.toArray().map(n => +n.toFixed(2)) }; },
    meshOf: i => { const m = meshes.get(mine()[i]); return m && m.position.toArray(); },
  };
  return {
    update, tap, placeAt, spawnFree, mount, dismount, validate, debug, btn,
    get riding() { return !!rd; }, cameraOwned: () => !!rd,
    dispose() {
      dead = true; if (rd) { rd = null; if (camera.fov !== fov0) { camera.fov = fov0; camera.updateProjectionMatrix(); } }
      for (const e of [...meshes.keys()]) hide(e); btn.remove();
    },
  };
}
