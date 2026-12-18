// Sorpresas de la mina, parte 2 (tanda 5): 🐹 topos traviesos (uno se lleva un mineral y SIEMPRE lo devuelve) · 🦇 murciélagos que salen volando y descubren menas (ver minesurprise.js).
import * as THREE from '../vendor/three/three.module.js';
import { B } from './world.js';
import { part, merge, BOX, SPH, CYL, CONE, HALF } from './vox.js';
import { icon } from './hotbar.js';
import { ID_OF, KINDS } from './minebag.js';
import { DX, DZ, wallSpot, ORE_COLORS, ORE_BLOCK } from './minesorp1.js';

const ORDER = ['carbon', 'hierro', 'cobre', 'esmeralda', 'amatista', 'rubi', 'diamante', 'luna']; // de menos a más valioso

// ---- el topo: pequeño, redondo, con casco de minero amarillo con linterna (mira hacia +z) ----
const moleGeo = merge([
  part(SPH, 0, .48, 0, 0x7a5236, { sx: .42, sy: .5, sz: .4 }), part(SPH, 0, .42, .2, 0xb08a64, { sx: .3, sy: .36, sz: .22 }), part(SPH, 0, .88, .08, 0x8a6040, { sx: .34, sy: .3, sz: .32 }),
  part(SPH, 0, .8, .36, 0xf4a0b0, { sx: .16, sy: .12, sz: .17 }), part(SPH, 0, .84, .52, 0xd9507a, { sx: .065, sy: .055, sz: .06 }),
  part(SPH, -.14, .95, .3, 0x14100c, { sx: .065, sy: .075, sz: .05 }), part(SPH, .14, .95, .3, 0x14100c, { sx: .065, sy: .075, sz: .05 }),
  part(SPH, -.12, .98, .34, 0xffffff, { sx: .022, sy: .022, sz: .02 }), part(SPH, .16, .98, .34, 0xffffff, { sx: .022, sy: .022, sz: .02 }),
  part(HALF, 0, 1.06, .06, 0xffc61a, { sx: .37, sy: .26, sz: .37 }), part(CYL, 0, 1.06, .06, 0xe0a41a, { sx: .44, sy: .03, sz: .44 }),
  part(BOX, 0, 1.2, .4, 0xfff3a0, { sx: .1, sy: .08, sz: .07 }), part(BOX, 0, 1.2, .35, 0x6d7482, { sx: .13, sy: .11, sz: .06 }),
  part(SPH, -.31, .88, 0, 0x8a6040, { sx: .08, sy: .08, sz: .06 }), part(SPH, .31, .88, 0, 0x8a6040, { sx: .08, sy: .08, sz: .06 }),
  part(SPH, -.27, .46, .36, 0xf4a0b0, { sx: .1, sy: .09, sz: .1 }), part(SPH, .27, .46, .36, 0xf4a0b0, { sx: .1, sy: .09, sz: .1 }),
]);
const gemGeo = new THREE.OctahedronGeometry(.16, 0), holeDisc = new THREE.CircleGeometry(.66, 20), holeRing = new THREE.RingGeometry(.64, .98, 20);
const sm = (c, extra) => new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...extra });

export function makeMoles(X, W, f) {
  const { player, scene, sfx, parts } = X, px = player.x, pz = player.z, py = Math.floor(player.y + .01);
  const nb = (x, y, z) => X.free(x + 1, y, z) && X.free(x - 1, y, z) && X.free(x, y, z + 1) && X.free(x, y, z - 1);
  const holes = [], ids = X.shuffled(0, W.n, 900), fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), seeOk = i => ((W.xs[i] + .5 - px) * fx + (W.zs[i] + .5 - pz) * fz) > .35 * Math.hypot(W.xs[i] + .5 - px, W.zs[i] + .5 - pz) && X.clearLine(player.x, player.eyeY, player.z, W.xs[i] + .5, W.ys[i] + .8, W.zs[i] + .5); // pasada 0: delante de Ian y a la vista
  for (const pass of [0, 1]) for (const i of ids) {
    if (holes.length >= 3) break; const x = W.xs[i], y = W.ys[i], z = W.zs[i], d = Math.hypot(x + .5 - px, z + .5 - pz);
    if (W.ds[i] > 18 || d < 4.5 || d > 12 || Math.abs(y - py) > 1 || !nb(x, y, z) || holes.some(h => Math.hypot(h.x - x - .5, h.z - z - .5) < 3.4) || (pass === 0 && !seeOk(i))) continue;
    holes.push({ x: x + .5, y, z: z + .5 });
  }
  if (holes.length < 2) return null;
  const mats = [], geos = [], group = new THREE.Group(); scene.add(group); X.objs.push(group);
  const bodyMat = new THREE.MeshBasicMaterial({ vertexColors: true }); mats.push(bodyMat);
  const moles = holes.map((h, k) => {
    const g = new THREE.Group(), body = new THREE.Mesh(moleGeo, bodyMat); body.frustumCulled = false; g.add(body);
    const key = X.pickKey(f), gem = new THREE.Mesh(gemGeo, new THREE.MeshBasicMaterial({ color: ORE_COLORS[key] || 0xffd23f, fog: false })); gem.position.set(0, .5, .52); gem.frustumCulled = false; g.add(gem); mats.push(gem.material);
    const disc = new THREE.Mesh(holeDisc, sm(0x120d09)), ring = new THREE.Mesh(holeRing, sm(0x6b4a2a, {})); disc.rotation.x = ring.rotation.x = -Math.PI / 2; disc.position.set(h.x, h.y + .02, h.z); ring.position.set(h.x, h.y + .015, h.z); disc.renderOrder = 1; ring.renderOrder = 1; mats.push(disc.material, ring.material);
    g.position.set(h.x, h.y - 1.6, h.z); g.visible = false; group.add(g, disc, ring);
    return { k, h, g, gem, key, st: 'down', t: 0, wait: k === 0 ? .8 : 1.3 + k * .9, up: 0, thief: k === 0, hold: 0, caught: false, wob: Math.random() * 6 };
  });
  const ptr = X.pointer('🐹', 86), cx = holes.reduce((a, h) => a + h.x, 0) / holes.length, cz = holes.reduce((a, h) => a + h.z, 0) / holes.length, cy = holes[0].y;
  let left = moles.length, tt = 0, borrowed = false, finish = 0, celebrated = false;
  // ---- el préstamo: sale un mineral de la 🎒 volando hasta el topo (si hay), y queda apuntado en el guardado para devolverlo SIEMPRE ----
  function borrow(m) {
    borrowed = true; const have = ORDER.filter(k => (X.M().bag[k] | 0) > 0);
    if (!have.length) { sfx('squeak'); return; } // mochila vacía: no se lleva nada; trae su propia pepita
    const bagM = X.M().bag, tot = have.reduce((a, k) => a + bagM[k], 0); let r = Math.random() * tot, key = have[0]; for (const k of have) { r -= bagM[k]; if (r <= 0) { key = k; break; } }
    X.upd(mm => { mm.bag[key] = Math.max(0, (mm.bag[key] | 0) - 1); mm.molesOwe = { k: key, n: 1 }; }); X.save.saveNow?.(); X.bag.sync();
    m.key = key; m.gem.material.color.setHex(ORE_COLORS[key]); flyFromBag(key, m); sfx('squeak');
  }
  function flyFromBag(key, m) { // el icono del mineral vuela de la 🎒 al topo
    const id = ID_OF[key]; if (id == null) return; const ic = icon(X.atlas.image, id), hr = X.host.getBoundingClientRect(), br = X.bag.btn.getBoundingClientRect(), p = X.screenOf(m.h.x, m.h.y + 1, m.h.z);
    ic.style.cssText = 'position:absolute;left:0;top:0;width:76px;height:76px;image-rendering:pixelated;pointer-events:none;z-index:11;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))'; X.host.append(ic);
    const sx = br.left - hr.left + br.width / 2 - 38, sy = br.top - hr.top + br.height / 2 - 38, ex = (p ? p.x : X.host.clientWidth / 2) - 38, ey = (p ? p.y : X.host.clientHeight / 2) - 38;
    const fin = () => ic.remove(); try { const a = ic.animate([{ transform: `translate(${sx}px,${sy}px) scale(.5)`, opacity: 1 }, { transform: `translate(${(sx + ex) / 2}px,${Math.min(sy, ey) - 60}px) scale(1.2)`, opacity: 1, offset: .5 }, { transform: `translate(${ex}px,${ey}px) scale(.4)`, opacity: .9 }], { duration: 750, easing: 'ease-in-out', fill: 'forwards' }); X.anims.add(a); a.finished.then(() => { X.anims.delete(a); fin(); }, () => { X.anims.delete(a); fin(); }); } catch { fin(); }
  }
  // ---- capturar: devuelve el mineral prestado + un extra (más de lo mismo o algo mejor); los otros dan una pepita ----
  const avail = () => { const fl = X.M().floors, n = fl.includes(3) ? 8 : fl.includes(2) ? 6 : 4; return ORDER.slice(0, n); };
  function giveBack(m, p) {
    const w = X.M().molesOwe; let key = null;
    if (m.thief && w) { key = w.k; X.upd(mm => { mm.bag[w.k] = Math.min(99999, (mm.bag[w.k] | 0) + w.n); mm.molesOwe = null; }); X.save.saveNow?.(); for (let i = 0; i < w.n; i++) X.later(() => X.bag.gain(w.k, p?.x, p?.y), i * 200); }
    if (m.thief) { // extra: +1-2 del mismo o, a veces, uno mejor (del tramo que ya se puede encontrar)
      const a = avail(), base = key || m.key, i0 = Math.max(0, ORDER.indexOf(base)), up = Math.random() < .4 ? Math.min(a.length - 1, i0 + 1) : i0, k2 = a[Math.min(up, a.length - 1)] || base;
      X.later(() => X.addMineral(k2, X.irnd(1, 2), p), 450);
    } else { X.later(() => X.addMineral(X.pickKey(f), 1, p), 300); X.coins(2, '🐹', true); }
  }
  function catchIt(m) {
    if (m.caught || m.st === 'off') return false; m.caught = true; m.st = 'caught'; m.t = 0; left--; sfx('pop'); sfx('squeak'); sfx('star');
    const p = X.screenOf(m.h.x, m.h.y + 1, m.h.z); X.bag.sparks(p?.x, p?.y, 40, 10); for (const c of [0xffc61a, 0xfff0a0, 0xb08a64]) parts.burst(Math.floor(m.h.x), Math.floor(m.h.y + 1), Math.floor(m.h.z), c);
    giveBack(m, p); if (left <= 0) { finish = 1; X.later(() => celebrate(), 900); } return true;
  }
  function celebrate() { if (celebrated) return; celebrated = true; sfx('fanfare'); sfx('party'); X.bag.card(['🐹', '🎉'], { ms: 2600, size: 150 }); X.bag.sparks(); X.coins(X.irnd(4, 7), '🐹', true); }
  const s = {
    kind: 'topos', done: false, engaged: true, moles,
    update(dt, t) {
      tt += dt; s.engaged = Math.hypot(player.x - cx, player.z - cz) < 16;
      for (const m of moles) {
        if (m.st === 'off') continue; m.t += dt; const dx = player.x - m.h.x, dz = player.z - m.h.z;
        if (m.st === 'down') { if (m.t > m.wait) { m.st = 'rise'; m.t = 0; m.g.visible = true; sfx('pop'); if (m.thief && !borrowed) borrow(m); } }
        else if (m.st === 'rise') { m.up = Math.min(1, m.t / .35); if (m.t > .35) { m.st = 'up'; m.t = 0; m.hold = 2.8 + Math.random() * 1; sfx('squeak'); } }
        else if (m.st === 'up') { m.up = 1; if (m.t > m.hold) { m.st = 'dive'; m.t = 0; } }
        else if (m.st === 'dive') { m.up = Math.max(0, 1 - m.t / .3); if (m.t > .3) { m.st = 'down'; m.t = 0; m.wait = .9 + Math.random() * 1.1; m.g.visible = false; } }
        else if (m.st === 'caught') { m.up = 1 + m.t * 3; const k = Math.max(0, 1 - m.t / .6); m.g.scale.setScalar(Math.max(.01, k)); m.g.rotation.z = m.t * 12; if (m.t > .6) { m.st = 'off'; m.g.visible = false; continue; } }
        const e = m.up < 1 ? 1 - (1 - m.up) * (1 - m.up) * (1 + .6 * (1 - m.up)) : 1; // sube con un pelín de rebote
        m.g.position.y = m.h.y - 1.6 + 1.58 * Math.min(1.5, e) + (m.st === 'up' ? Math.sin(tt * 4 + m.wob) * .03 : 0);
        if (m.st !== 'caught') { m.g.rotation.y = Math.atan2(dx, dz); m.g.rotation.z = m.st === 'up' ? Math.sin(tt * 6 + m.wob) * .08 : 0; }
      }
      ptr.update(cx, cy + 2.4, cz, left > 0 && Math.hypot(player.x - cx, player.z - cz) > 8);
      if (finish > 0) { finish += dt; if (finish > 3.2) s.done = true; }
    },
    tap(lx, ly) { // un toque sobre un topo que asoma lo atrapa (generoso)
      let b = null, bd = 125; for (const m of moles) if (!m.caught && m.st !== 'off' && m.up > .45) { const q = X.screenOf(m.h.x, m.h.y + .8, m.h.z); if (!q) continue; const d = Math.hypot(q.x - lx, q.y - ly); if (d < bd) { bd = d; b = m; } }
      return b ? catchIt(b) : false;
    },
    catchAll() { for (const m of moles) if (!m.caught) { m.up = 1; catchIt(m); } return true; }, clear() { return s.catchAll(); },
    end(done) {
      if (!done) X.refund(); // si acaba por tiempo o al irse: el mineral prestado vuelve SIEMPRE
      ptr.dispose(); scene.remove(group); const i = X.objs.indexOf(group); if (i >= 0) X.objs.splice(i, 1); for (const m of mats) m.dispose();
      for (const m of moles) if (!m.caught && m.st !== 'off') for (const c of [0xb08a64, 0xffc61a]) parts.burst(Math.floor(m.h.x), Math.floor(m.h.y + 1), Math.floor(m.h.z), c);
    },
    info: () => ({ left, borrowed, owe: X.M().molesOwe, moles: moles.map(m => ({ st: m.st, up: +m.up.toFixed(2), thief: m.thief, x: m.h.x, y: m.h.y, z: m.h.z })) }),
  };
  return s;
}

// ============================================================ 🦇 murciélagos
const batGeo = merge([
  part(SPH, 0, 0, 0, 0x7a58b4, { sx: .17, sy: .15, sz: .17 }), part(SPH, 0, .15, .08, 0x8c68c8, { sx: .14, sy: .12, sz: .12 }),
  part(CONE, -.08, .3, .06, 0x7a58b4, { sx: .045, sy: .1, sz: .045 }), part(CONE, .08, .3, .06, 0x7a58b4, { sx: .045, sy: .1, sz: .045 }),
  part(SPH, -.06, .18, .18, 0xffffff, { sx: .06, sy: .065, sz: .04 }), part(SPH, .06, .18, .18, 0xffffff, { sx: .06, sy: .065, sz: .04 }),
  part(SPH, -.06, .18, .215, 0x14100c, { sx: .03, sy: .035, sz: .02 }), part(SPH, .06, .18, .215, 0x14100c, { sx: .03, sy: .035, sz: .02 }),
  part(SPH, 0, .09, .21, 0xff9ac0, { sx: .03, sy: .02, sz: .02 }),
]);
const wingGeo = merge([part(BOX, -.2, 0, 0, 0x6a48a4, { sx: .34, sy: .02, sz: .2 }), part(BOX, -.42, 0, .01, 0xa88ae0, { sx: .14, sy: .02, sz: .14 }), part(BOX, -.14, 0, -.1, 0x6a48a4, { sx: .2, sy: .02, sz: .1 })]);
const eyeGeo = merge((() => { const a = []; for (const [x, y] of [[-.7, .4], [.55, .55], [-.2, -.3], [.65, -.25], [-.55, -.65]]) for (const sx of [-.1, .1]) a.push(part(SPH, x + sx, y, .02, 0xfff6a8, { sx: .045, sy: .06, sz: .03 })); return a; })());

export function makeBats(X, W, f) {
  const { player, scene, sfx, parts, world } = X;
  const site = wallSpot(X, W, false, 9, 28, st => { for (let k = 1; k <= 4; k++) if (!X.free(st.x - st.ax * k, st.y, st.z - st.az * k)) return false; return !X.inStation(st.x, st.z); }); if (!site) return null;
  const { x, y, z, q, ax, az, px, pz } = site, wx = x + .5 + ax * .46, wz = z + .5 + az * .46, wy = y + 1.4;
  // el rincón oscuro (un parche negro suave sobre la pared) con ojitos brillantes
  const cv = X.mk('canvas', ''); cv.width = cv.height = 128; { const g = cv.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 62); r.addColorStop(0, 'rgba(4,2,10,.96)'); r.addColorStop(.6, 'rgba(6,3,14,.85)'); r.addColorStop(1, 'rgba(6,3,14,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const tex = new THREE.CanvasTexture(cv), patchMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 1 }), eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff6a8, fog: false, transparent: true });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.0), patchMat), eyes = new THREE.Mesh(eyeGeo, eyeMat); patch.renderOrder = 2; eyes.renderOrder = 3; eyes.position.z = .03; eyes.scale.setScalar(1.15);
  const gr = new THREE.Group(); gr.add(patch, eyes); gr.position.set(wx - ax * .02, wy, wz - az * .02); gr.rotation.y = Math.atan2(-ax, -az); scene.add(gr); X.objs.push(gr);
  const bats = [], batMat = new THREE.MeshBasicMaterial({ vertexColors: true }), bgroup = new THREE.Group(); scene.add(bgroup); X.objs.push(bgroup);
  const ptr = X.pointer('🦇', 86), cxp = wx - ax * 1.8, czp = wz - az * 1.8; let trig = false, tt = 0, tb = 0, blinkT = 2, doneT = 0, ores = [];
  const reveal = () => { // 3-5 menas en la pared de detrás: solo en piedra o basalto sin tocar
    const cells = []; for (let t = -1; t <= 1; t++) for (let h = 0; h < 3; h++) cells.push([x + ax + px * t, y + h, z + az + pz * t]);
    for (let i = cells.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const n = X.irnd(3, 5); for (const [cx, cy, cz] of cells) { if (ores.length >= n) break; if (!X.rock(cx, cy, cz)) continue; const id = X.pick(ORE_BLOCK[Math.min(3, f)]); if (world.set(cx, cy, cz, id)) { ores.push([cx, cy, cz, id]); X.parts.burst(cx, cy, cz, ORE_COLORS[KINDS.find(k => k.id === id)?.key] || 0xffffff); } }
    X.upd(m => { for (const o of ores) m.bonusOre.push([o[0], o[1], o[2]]); if (m.bonusOre.length > 90) m.bonusOre.splice(0, m.bonusOre.length - 90); }); X.save.saveNow?.();
  };
  function burst() {
    trig = true; tb = 0; sfx('flutter'); X.later(() => sfx('flutter'), 450); X.later(() => sfx('flutter'), 950); sfx('squeak'); ptr.hide();
    const n = X.irnd(5, 7);
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), body = new THREE.Mesh(batGeo, batMat), l = new THREE.Group(), r = new THREE.Group(), wl = new THREE.Mesh(wingGeo, batMat), wr = new THREE.Mesh(wingGeo, batMat);
      body.frustumCulled = wl.frustumCulled = wr.frustumCulled = false; l.position.x = -.1; r.position.x = .1; r.scale.x = -1; l.add(wl); r.add(wr); wl.position.x = .0; wr.position.x = 0; g.add(body, l, r); g.scale.setScalar(1.15); bgroup.add(g);
      bats.push({ g, l, r, a0: i / n * 6.283 + Math.random(), om: 3.4 + Math.random() * 1.6, ph: Math.random() * 6, dly: i * .06, vx: 0, vz: 0, fx: 0, fy: 0, fz: 0, fl: false });
    }
    reveal(); X.coins(X.irnd(5, 8), '🦇', true); sfx('coin'); sfx('star'); X.bag.sparks();
    for (const c of [0xffd23f, 0xb06aff, 0xffffff]) parts.burst(Math.floor(wx - ax), Math.floor(wy), Math.floor(wz - az), c);
  }
  const s = {
    kind: 'murcielagos', done: false, engaged: true, patch: { x: wx, y: wy, z: wz },
    update(dt, t) {
      tt += dt; const d = Math.hypot(player.x - wx, player.z - wz, (player.y + 1 - wy) * .6); s.engaged = d < 18;
      if (!trig) {
        blinkT -= dt; eyes.scale.y = blinkT < .12 && blinkT > 0 ? .1 : 1.15; if (blinkT < 0) blinkT = 2 + Math.random() * 2; eyeMat.opacity = .75 + .25 * Math.sin(tt * 3);
        ptr.update(wx - ax * .6, wy + 1.2, wz - az * .6, d > 5.6);
        if (d < 5) burst();
      } else {
        tb += dt; patchMat.opacity = Math.max(0, 1 - tb / 1.2); eyeMat.opacity = Math.max(0, 1 - tb / .6); if (tb > 1.3) { patch.visible = eyes.visible = false; }
        for (const b of bats) {
          const u = tb - b.dly; if (u < 0) { b.g.visible = false; continue; } b.g.visible = true;
          const flap = Math.sin((tb + b.ph) * 22) * .8; b.l.rotation.z = flap; b.r.rotation.z = -flap;
          if (u < 1.5) { // remolino: dan vueltas delante de la pared, abriéndose
            const a = b.a0 + u * b.om, r = .8 + u * 1.2; b.g.position.set(cxp + Math.cos(a) * r, wy - .3 + Math.sin(u * 5 + b.ph) * .35 + u * .25, czp + Math.sin(a) * r);
            b.g.rotation.y = Math.atan2(-Math.sin(a) * b.om, Math.cos(a) * b.om) + 0; b.fx = b.g.position.x; b.fy = b.g.position.y; b.fz = b.g.position.z;
          } else { // se van volando por el pasillo (cada uno con su desvío)
            if (!b.fl) { b.fl = true; b.vx = -ax * (6 + Math.random() * 2) + px * (Math.random() - .5) * 4; b.vz = -az * (6 + Math.random() * 2) + pz * (Math.random() - .5) * 4; b.vy = 1.2 + Math.random(); sfx('flutter'); }
            b.fx += b.vx * dt; b.fy += b.vy * dt + Math.sin(tb * 7 + b.ph) * .02; b.fz += b.vz * dt; b.g.position.set(b.fx, b.fy, b.fz); b.g.rotation.y = Math.atan2(b.vx, b.vz);
            const k = Math.max(0, 1 - (u - 1.5) / 2); b.g.scale.setScalar(1.15 * Math.max(.05, k)); if (k <= 0) b.g.visible = false;
          }
        }
        if (tb > 4.2) s.done = true;
      }
    },
    tap(lx, ly) { if (trig) return false; const q = X.screenOf(wx, wy, wz); if (q && Math.hypot(q.x - lx, q.y - ly) < 150 && Math.hypot(player.x - wx, player.z - wz) < 16) { burst(); return true; } return false; },
    catchAll() { if (!trig) burst(); return true; }, clear() { return s.catchAll(); },
    end() { ptr.dispose(); scene.remove(gr, bgroup); for (const o of [gr, bgroup]) { const i = X.objs.indexOf(o); if (i >= 0) X.objs.splice(i, 1); } patch.geometry.dispose(); tex.dispose(); patchMat.dispose(); eyeMat.dispose(); batMat.dispose(); },
    info: () => ({ trig, tb: +tb.toFixed(1), bats: bats.length, ores: ores.map(o => o.slice()), patch: { x: wx, y: wy, z: wz }, site: { x, y, z, q } }),
  };
  return s;
}
