// Sorpresas de la mina (Mundo subterráneo, tanda 5): de vez en cuando, mientras Ian explora, pasa algo divertido cerca (nunca da miedo, nunca quita nada):
//   👻 vagoneta fantasma que lleva a un cofre · 🪨 derrumbe que despeja la mini excavadora · 🐹 topos traviesos · 🦇 murciélagos que descubren menas · 🧱 pared falsa con una salita secreta
// El DIRECTOR (aquí) decide cuándo, con FRENO: solo salta una sorpresa si pasaron ~100-150 s sin novedad (o ~40-60 s tras entrar, si aún no hubo ninguna en la visita) y
//   · no hay viaje, vagoneta de Ian, ascensor, panel (mesa, 🎒, mapa), celebración del minero ni otra sorpresa,
//   · pasaron ≥60 s desde que acabó la anterior y ≥25 s desde que llegó a un piso nuevo,
//   · hay un sitio válido cerca (se explora a pie con una búsqueda en anchura por el suelo; si no, se prueba otra clase). Nunca dos veces seguidas la misma.
// Cada una avisa con un sonido + icono grande + flecha de borde, y si se ignora ~90 s se va sola sin castigo. Las clases viven en minesorp1.js (fantasma, derrumbe, pared) y minesorp2.js (topos, murciélagos).
// Sin texto para el niño. Guardado mínimo: save.mine.surprises (cuántas completó), molesOwe (lo que un topo tiene prestado: se devuelve siempre), secretRooms y bonusOre.
import * as THREE from '../vendor/three/three.module.js';
import { B, ckey } from './world.js';
import { edgeArrow } from '../core/ui.js';
import { Builder } from '../race/geo.js';
import { SURPRISES } from '../core/save.js';
import { makeGhost, makeCollapse, makeWall, crumbleRoom, roomAt, pendingRooms, DX, DZ, ORE_KEYS } from './minesorp1.js';
import { makeMoles, makeBats } from './minesorp2.js';

const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const DY = [0, 1, -1];
const rnd = (a, b) => a + Math.random() * (b - a), irnd = (a, b) => Math.floor(rnd(a, b + 1)), pick = a => a[(Math.random() * a.length) | 0];
const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };
export const FLOORS = { fantasma: [1, 2], derrumbe: [1, 2], topos: [1, 2, 3], murcielagos: [1, 2], pared: [1, 2, 3] };
const TIPS = { fantasma: ['👻', '🛒', '➡️', '🎁'], derrumbe: ['🪨', '🪨', '➡️', '🚜'], topos: ['🐹', '➡️', '👆'], murcielagos: ['🦇', '✨'], pared: ['🧱', '⛏️', '➡️', '🎁'] };
const COIN_ICON = { fantasma: '👻', derrumbe: '🪨', topos: '🐹', murcielagos: '🦇', pared: '🧱' };

export function createSurprises(o) {
  const { scene, world, camera, player, host, save, sfx, parts, bag, atlas, guide, zoom = .72, floorOf, brake, addMineral, later, screenOf, canvas = null, digger = null, M, upd } = o;
  const v3 = new THREE.Vector3(), nodes = [], objs = [], anims = new Set(), points = [];
  let dead = false, clk = 0, sinceNov = 0, thr = rnd(100, 150), idleT = 0, entryAt = rnd(40, 60), visitHad = false, lastEnd = -999, lastKind = null, lastFloor = 0, sinceArrive = 99, retryT = 0, ignoreT = 0, shakeT = 0, pendT = 0, why = '';
  let S = null; // la sorpresa activa { kind, s, t0 }
  const calm = () => document.documentElement.classList.contains('calm');
  const anim = (n, kf, op) => { try { const a = n.animate(kf, { fill: 'forwards', ...op }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; } catch { return null; } };

  // ---- luz suave para los brillos (sprite aditivo) ----
  const gcv = mk('canvas', ''); gcv.width = gcv.height = 64; { const g = gcv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const glowTex = new THREE.CanvasTexture(gcv);

  // ---- terreno: celdas donde se puede estar de pie (suelo sólido, 2 libres encima, sin agua ni lava) y búsqueda en anchura desde Ian ----
  const free = (x, y, z) => !world.solidAt(x, y, z) && !world.solidAt(x, y + 1, z) && world.solidAt(x, y - 1, z) && world.get(x, y, z) !== B.WATER && world.get(x, y - 1, z) !== B.WATER && world.get(x, y, z) !== B.LAVA;
  const keyOf = (x, y, z) => (x * 4096 + z) * 64 + y;
  function walk(R = 30, cap = 7000) {
    const px = Math.floor(player.x), py = Math.floor(player.y + .01), pz = Math.floor(player.z);
    const W = { xs: [px], ys: [py], zs: [pz], ds: [0], ps: [-1], map: new Map([[keyOf(px, py, pz), 0]]), R };
    for (let i = 0; i < W.xs.length && W.xs.length < cap; i++) {
      const x = W.xs[i], y = W.ys[i], z = W.zs[i];
      for (let q = 0; q < 4; q++) {
        const nx = x + DX[q], nz = z + DZ[q]; if (Math.abs(nx - px) > R || Math.abs(nz - pz) > R) continue;
        for (let k = 0; k < 3; k++) {
          const ny = y + DY[k]; if (!free(nx, ny, nz)) continue;
          if (k === 1 && world.solidAt(x, y + 2, z)) continue; // subir un escalón: hace falta techo libre
          if (k === 2 && world.solidAt(nx, y + 1, nz)) continue;
          const kk = keyOf(nx, ny, nz); if (W.map.has(kk)) continue; W.map.set(kk, W.xs.length); W.xs.push(nx); W.ys.push(ny); W.zs.push(nz); W.ds.push(W.ds[i] + 1); W.ps.push(i); break;
        }
      }
    }
    W.n = W.xs.length; return W;
  }
  const pathTo = (W, i) => { const a = []; for (let j = i; j >= 0; j = W.ps[j]) a.push(j); return a.reverse(); };
  const shuffled = (a, b, n) => { const r = []; for (let i = a; i < b; i++) r.push(i); for (let i = r.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [r[i], r[j]] = [r[j], r[i]]; } return r.slice(0, n); };
  const clearLine = (x0, y0, z0, x1, y1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / .5); for (let i = 1; i < n; i++) { const u = i / n; if (world.solidAt(Math.floor(x0 + (x1 - x0) * u), Math.floor(y0 + (y1 - y0) * u), Math.floor(z0 + (z1 - z0) * u))) return false; } return true; };
  const pristine = (x, y, z) => { const em = world.edits.get(ckey(x >> 4, z >> 4)); return !(em && em.has((x & 15) | ((z & 15) << 4) | (y << 8))); }; // sin cambios del jugador (ni de otra sorpresa)
  const rock = (x, y, z) => { const id = world.get(x, y, z); return (id === B.STONE || id === B.BASALTO) && pristine(x, y, z); };
  const inStation = (x, z) => x > 68 && x < 92 && z > 72 && z < 90; // la estación y el hueco del ascensor no se tocan
  const floor = () => floorOf(player.y);

  // ---- avisos: icono grande que bota sobre el objetivo + flecha de borde ----
  function pointer(icon, size = 86) {
    const bob = mk('div', `position:absolute;left:0;top:0;z-index:6;display:none;font-size:${size}px;line-height:1;pointer-events:none;font-family:${FONT};filter:drop-shadow(0 4px 4px rgba(0,0,0,.5));zoom:${zoom}`, icon); host.append(bob); nodes.push(bob);
    anim(bob, [{ transform: 'translate(-50%,-100%)' }, { transform: 'translate(-50%,-72%)' }], { duration: 650, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    const arrow = edgeArrow(host, { icon }); nodes.push(arrow.el);
    const me = { bob, arrow, setIcon(i) { if (bob.textContent !== i) { bob.textContent = i; arrow.el.querySelector('.wv-edge-i').textContent = i; } },
      update(x, y, z, on = true) {
        if (!on) { me.hide(); return; }
        v3.set(x, y, z).project(camera); const shown = arrow.update(v3.x, v3.y, v3.z > 1);
        if (shown || v3.z > 1) { bob.style.display = 'none'; return; }
        bob.style.display = 'block'; bob.style.left = ((v3.x * .5 + .5) * host.clientWidth / zoom) + 'px'; bob.style.top = ((1 - (v3.y * .5 + .5)) * host.clientHeight / zoom) + 'px';
      },
      hide() { bob.style.display = 'none'; arrow.hide(); },
      dispose() { me.hide(); bob.remove(); arrow.el.remove(); const i = points.indexOf(me); if (i >= 0) points.splice(i, 1); const j = nodes.indexOf(bob); if (j >= 0) nodes.splice(j, 1); } };
    points.push(me); return me;
  }

  // ---- premios ----
  const coinsNum = n => mk('div', 'font:900 110px/1 -apple-system,system-ui,sans-serif;color:#ffd23f;-webkit-text-stroke:6px #7a4a00;paint-order:stroke fill', '+' + n);
  function coins(n, icon = '🪙', quiet = false) { // monedas a la cartera (como el minero) + tarjeta
    n = Math.max(0, n | 0); if (!n) return;
    save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.coins = (Number(l.coins) || 0) + n; }); save.saveNow?.();
    sfx('coin'); if (!quiet) { sfx('ok'); bag.card([icon, coinsNum(n)], { ms: 2400, size: 130 }); bag.sparks(); }
  }
  const availKeys = f => { const L = ORE_KEYS[Math.min(3, f)], a = [...L.basic]; if (Math.random() < .3) a.push(...L.rare); return a; };
  function pickKey(f, rare = false) { const L = ORE_KEYS[Math.min(3, f)]; return rare && Math.random() < .35 ? pick(L.rare) : pick(L.basic); }
  function minerals(keys, p) { for (let i = 0; i < keys.length; i++) later(() => addMineral(keys[i], 1, p), i * 260); }
  function shake(ms = 700, amp = 4) { if (calm() || !canvas) return; shakeT = ms / 1000; shakeA = amp; shakeD = ms / 1000; }
  let shakeA = 0, shakeD = 1;
  function announce(kind) {
    sfx('pop'); sfx('event'); bag.card([COIN_ICON[kind]], { ms: 1500, size: 150 });
    guide?.first('sp-' + kind, 'sorpresa-' + kind, TIPS[kind]);
  }

  // ---- el cofre (dibujado con cajas; se abre con un toque o al acercarse) ----
  const chestMat = new THREE.MeshBasicMaterial({ vertexColors: true }), chestGeo = [];
  const chestBody = (() => { const b = new Builder(); b.box(-.5, .5, 0, .42, -.36, .36, 0x7a4e22); b.box(-.52, -.4, 0, .42, -.38, .38, 0xd9a62a); b.box(.4, .52, 0, .42, -.38, .38, 0xd9a62a); b.box(-.08, .08, .26, .5, .34, .4, 0xffd23f); const g = b.build(THREE); chestGeo.push(g); return g; })();
  const chestLid = (() => { const l = new Builder(); l.box(-.52, .52, 0, .22, -.74, 0, 0x8a5a2b); l.box(-.54, -.42, 0, .24, -.76, .02, 0xd9a62a); l.box(.42, .54, 0, .24, -.76, .02, 0xd9a62a); const g = l.build(THREE); chestGeo.push(g); return g; })();
  const chests = new Set();
  function chest(x, y, z, yaw, f, onOpen) { // cofre en el suelo (y = suelo); onOpen() cuando se abre (tras dar el premio)
    const g = new THREE.Group(), lid = new THREE.Group(), body = new THREE.Mesh(chestBody, chestMat), top = new THREE.Mesh(chestLid, chestMat); body.frustumCulled = top.frustumCulled = false;
    lid.position.set(0, .42, .36); lid.add(top); g.add(body, lid); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(.01); scene.add(g);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd23f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })); halo.scale.set(3.4, 3.4, 1); halo.position.set(0, .5, 0); halo.renderOrder = 3; g.add(halo);
    const c = { g, lid, x, y, z, f, t: 0, open: 0, opened: false, gone: false, sparkT: 0, onOpen, ptr: pointer('🎁', 90),
      openIt() {
        if (c.opened) return; c.opened = true; sfx('fanfare'); sfx('star'); for (const col of [0xffd23f, 0xffffff, 0xffa8e0, 0x47e0ff]) parts.burst(Math.floor(x), Math.floor(y + 1), Math.floor(z), col);
        const p = screenOf(x, y + .8, z); bag.sparks(p?.x, p?.y, 46, 14); coins(irnd(8, 15), '🎁'); // 8-15 monedas
        const n = irnd(1, 3), keys = []; for (let i = 0; i < n; i++) keys.push(pickKey(f, true)); minerals(keys, p); // 1-3 minerales de este piso
        c.ptr.hide(); onOpen?.(c);
      } };
    chests.add(c); return c;
  }
  function updChest(c, dt, t, canTouch) {
    c.t += dt; const grow = Math.min(1, c.t / .45); c.g.scale.setScalar(c.gone ? Math.max(.01, c.g.scale.x - dt * 2.4) : Math.max(.01, 1 + .15 * Math.sin(Math.PI * grow) * (grow < 1 ? 1 : 0)) * Math.min(1, grow * 1.2));
    if (c.opened) { c.open = Math.min(1, c.open + dt * 3); c.lid.rotation.x = 1.15 * c.open; if (c.t - (c.tOpen ?? (c.tOpen = c.t)) > 3.2) c.gone = true; } else {
      c.g.position.y = c.y + Math.sin(t * 3) * .04; c.sparkT -= dt; if (c.sparkT <= 0) { c.sparkT = .7; parts.burst(Math.floor(c.x), Math.floor(c.y + .8), Math.floor(c.z), Math.random() < .5 ? 0xfff0a0 : 0xffffff); }
      if (canTouch && Math.hypot(player.x - c.x, player.z - c.z) < 1.7 && Math.abs(player.y - c.y) < 2.2) c.openIt(); // tocarlo andando
    }
    c.ptr.update(c.x, c.y + 1.7, c.z, !c.opened && c.t > .3);
    return !(c.gone && c.g.scale.x <= .02);
  }
  function dropChest(c) { scene.remove(c.g); c.g.traverse(q => { if (q.isSprite) q.material.dispose(); }); c.ptr.dispose(); chests.delete(c); }

  // ---- la caja de herramientas que ven las clases ----
  const X = { scene, world, camera, player, host, save, sfx, parts, bag, atlas, zoom, v3, floor, free, walk, pathTo, shuffled, clearLine, pristine, rock, inStation, pointer, coins, minerals, pickKey, availKeys, shake, announce, chest, glowTex, addMineral, later, screenOf, digger, M, upd, rnd, irnd, pick, objs, anims, mk,
    refund: () => refund(), floorsSeen: () => M().floors, chestsAll: chests, onBonus: null };

  // ---- las topos piden prestado: SIEMPRE se devuelve (al capturarlo, al acabar, al irse y al recargar) ----
  function refund(silent = false) {
    const m = M(), w = m.molesOwe; if (!w) return false;
    upd(mm => { mm.bag[w.k] = Math.min(99999, (mm.bag[w.k] | 0) + w.n); mm.molesOwe = null; }); save.saveNow?.(); bag.sync();
    if (!silent) { sfx('ok'); } return true;
  }
  refund(true); // por si se recargó con un topo con el mineral prestado

  // ---- director ----
  const KINDS_FN = { fantasma: makeGhost, derrumbe: makeCollapse, topos: makeMoles, murcielagos: makeBats, pared: makeWall };
  const count = k => M().surprises?.[k] | 0, total = () => SURPRISES.reduce((a, k) => a + count(k), 0);
  function candidates() { // clases válidas en este piso, sin repetir la anterior; la primera vez de la partida, la fácil (fantasma o pared falsa)
    const f = floor(); let a = SURPRISES.filter(k => FLOORS[k].includes(f) && k !== lastKind);
    if (total() === 0) { const e = a.filter(k => k === 'fantasma' || k === 'pared'); if (e.length) a = e; }
    for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function start(kind) { // true si hay sitio y arranca
    const W = walk(kind === 'fantasma' ? 48 : 30, kind === 'fantasma' ? 14000 : 7000), s = KINDS_FN[kind](X, W, floor()); if (!s) return false;
    S = { kind, s, t0: clk, f: floor() }; ignoreT = 0; announce(kind); return true;
  }
  function end(reason, done = false) {
    if (!S) return; const { kind, s } = S; S = null; try { s.end(done); } catch (e) { console.warn(e); }
    if (done) upd(m => { m.surprises[kind] = Math.min(99999, (m.surprises[kind] | 0) + 1); }); // solo para contar
    lastEnd = clk; lastKind = kind; sinceNov = 0; thr = rnd(100, 150); visitHad = true; entryAt = 1e9; ignoreT = 0; lastReason = reason;
  }
  let lastReason = '';
  const novelty = () => { sinceNov = 0; };
  function blocked() { return !!why || !!S || clk - lastEnd < 60 || sinceArrive < 25; }
  function update(dt, t, ctx) {
    if (dead) return; clk += dt; why = brake(); // brake(): '' si no hay nada que lo impida
    if (shakeT > 0 && canvas) { shakeT -= dt; const k = Math.max(0, shakeT / shakeD), a = shakeA * k; canvas.style.transform = shakeT > 0 ? `translate(${(Math.sin(t * 61) * a).toFixed(1)}px,${(Math.cos(t * 53) * a).toFixed(1)}px) scale(1.012)` : ''; }
    const f = floor(); if (lastFloor && f !== lastFloor) { sinceArrive = 0; sinceNov = 0; if (S) end('piso'); } lastFloor = f; sinceArrive += dt;
    if (!why) { idleT += dt; sinceNov += dt; } // el reloj de novedad solo corre cuando se juega con libertad
    if (S) { // viva
      S.s.update(dt, t); if (S.s.done) end('hecha', true); else { if (S.s.engaged) ignoreT = 0; else { ignoreT += dt; if (ignoreT > 90) end('ignorada'); } }
    } else {
      retryT -= dt; const due = (!visitHad && idleT >= entryAt) || sinceNov >= thr;
      if (due && !blocked() && retryT <= 0) { retryT = 4; for (const k of candidates()) if (start(k)) break; }
    }
    for (const c of chests) { if (!updChest(c, dt, t, !why)) { dropChest(c); c.dead = true; } }
    pendT -= dt; if (pendT <= 0) { pendT = 1.5; pendingRooms(X, chests); } // salitas ya abiertas cuyo cofre aún no se cogió (por ejemplo, al recargar)
  }
  function tap(cx, cy, tool) {
    const r = host.getBoundingClientRect(), lx = cx - r.left, ly = cy - r.top;
    for (const c of chests) if (!c.opened) { const p = screenOf(c.x, c.y + .6, c.z); if (p && Math.hypot(p.x - lx, p.y - ly) < 120 && Math.hypot(c.x - player.x, c.z - player.z) < 12) { c.openIt(); return true; } }
    return S ? !!S.s.tap?.(lx, ly, tool) : false;
  }
  // un bloque picado: pared falsa (GRIETA) y menas que dejaron los murciélagos
  function onGrieta(x, y, z) { const r = roomAt(X, x, y, z); if (r) { crumbleRoom(X, r, x, y, z); if (S?.s.onCrumble) S.s.onCrumble(r); } return true; }
  const bonusOre = (x, y, z) => { const a = M().bonusOre, i = a.findIndex(c => c[0] === x && c[1] === y && c[2] === z); if (i < 0) return false; upd(m => { m.bonusOre.splice(i, 1); }); return true; };

  // ---- pruebas ----
  const debug = {
    get state() { return S ? { kind: S.kind, age: +(clk - S.t0).toFixed(1), ignore: +ignoreT.toFixed(1), ...S.s.info?.() } : null; },
    get active() { return !!S; }, get kind() { return S?.kind || null; }, why: () => why, get lastReason() { return lastReason; },
    get stats() { return { clk: +clk.toFixed(1), sinceNov: +sinceNov.toFixed(1), thr: +thr.toFixed(1), idleT: +idleT.toFixed(1), entryAt: +entryAt.toFixed(1), visitHad, sinceEnd: +(clk - lastEnd).toFixed(1), sinceArrive: +sinceArrive.toFixed(1), last: lastKind, why, counts: { ...M().surprises }, owe: M().molesOwe, rooms: M().secretRooms.length, bonus: M().bonusOre.length, chests: chests.size, canStart: !blocked() }; },
    force(kind) { if (S) end('forzada'); lastKind = null; return start(kind); }, end(done = false) { end('manual', done); }, novelty,
    set(o) { if ('sinceNov' in o) sinceNov = o.sinceNov; if ('idleT' in o) idleT = o.idleT; if ('lastEnd' in o) lastEnd = clk - o.lastEnd; if ('sinceArrive' in o) sinceArrive = o.sinceArrive; if ('thr' in o) thr = o.thr; if ('entryAt' in o) entryAt = o.entryAt; if ('visitHad' in o) visitHad = o.visitHad; if ('ignoreT' in o) ignoreT = o.ignoreT; },
    advance(sec) { // simula el paso del tiempo del director sin fotogramas (solo relojes)
      if (!why) { sinceNov += sec; idleT += sec; } clk += sec; sinceArrive += sec; },
    catchAll() { return S?.s.catchAll?.(); }, clear() { return S?.s.clear?.(); }, open() { for (const c of chests) c.openIt(); return chests.size; },
    s: () => S?.s, X, walk, rooms: () => M().secretRooms.map(r => ({ ...r })), chests: () => [...chests].map(c => ({ x: c.x, y: c.y, z: c.z, opened: c.opened })), candidates, canStart: () => !blocked(), idle: () => ({ why, S: !!S }),
    project(x, y, z) { const p = screenOf(x, y, z), r = host.getBoundingClientRect(); return p && { x: r.left + p.x, y: r.top + p.y }; },
  };
  return {
    update, tap, novelty, onGrieta, bonusOre, refund, debug, X,
    get busy() { return !!S; }, get active() { return S ? S.kind : null; },
    dispose() {
      dead = true; if (S) end('salir'); refund(true); for (const c of [...chests]) dropChest(c);
      for (const a of anims) { try { a.cancel(); } catch {} } anims.clear(); for (const p of [...points]) p.dispose(); for (const n of nodes) n.remove(); nodes.length = 0;
      for (const ob of objs) { scene.remove(ob); } objs.length = 0; if (canvas) canvas.style.transform = '';
      for (const g of chestGeo) g.dispose(); chestMat.dispose(); glowTex.dispose();
    },
  };
}
