// Ciudad viva V-3: eventos de ciudad ("algo está pasando"). Solo en el mundo 'city'; se apoya en la API de life.js (monedas, confeti, vecinos).
// Cada 3-5 minutos de juego (dt x life.timeScale) empieza UN evento (nunca dos a la vez) que dura 2-4 minutos o hasta completarlo.
// Eventos (tabla EVENTS): 🎈 festival de globos · 🐥 invasión de patitos · 🎁 lluvia de regalos · 🍦 camión de helados · 👴 abuelito sin gafas · 🦠 ¡Defiende la ciudad! (virus graciosos + cañón de pelotas, V-4) · 🚛 camión de piedras volcado + excavadora (V-5; la excavadora la crea build.js escondida y el evento la enseña con digger.show/hide).
// Todo con dibujos: aviso grande que bota, icono + puntitos de progreso arriba, flecha de borde, iconos en el mapa. Nada de texto, nada hace daño.
// Para añadir un evento: una entrada en EVENTS (id, icon, color) y una función en BUILD que devuelve
//   { update(dt, time), target() -> {x,y,z,icon}|null, marks() -> [...], prog() -> {n, total, extra}, done, cleanup() }.
// Rendimiento: todo instanciado (globos, patitos, regalos: 1-6 llamadas de dibujo) y el camión es UNA malla; al acabar se quita todo.
import * as THREE from '../vendor/three/three.module.js';
import { B, H, CS, CH, ckey } from './world.js';
import { edgeArrow } from '../core/ui.js';
import { say } from '../core/audio.js';
import { part, merge, BOX, SPH, CYL, CONE, HALF, MAT } from './vox.js';
import { createZoneEvents, ZONE_DEFS, zoneAt } from './zoneevents.js';

const GY1 = 25;
// zone = dónde pasa (any = en cualquier sitio) · rar = rareza: c común 60 % · u poco común 30 % · r raro 10 % (V-10). Los eventos nuevos por zonas están en zoneevents.js (ZONE_DEFS).
export const EVENTS = [
  { id: 'globos', icon: '🎈', color: '#ff5a5a', zone: 'any', rar: 'c' },
  { id: 'patitos', icon: '🐥', color: '#ffc61a', zone: 'parque', rar: 'c' },
  { id: 'regalos', icon: '🎁', color: '#9a5cf0', zone: 'any', rar: 'c' },
  { id: 'helados', icon: '🍦', color: '#ff8fb8', zone: 'barrio', rar: 'c' },
  { id: 'abuelito', icon: '👓', color: '#6a9bd8', zone: 'barrio', rar: 'u' },
  { id: 'virus', icon: '🦠', color: '#7ad04a', zone: 'any', rar: 'u' },
  { id: 'camion', icon: '🚛', color: '#ffc61a', zone: 'any', rar: 'u' },
  ...ZONE_DEFS,
];
const FOUNTAIN = { x: 124.5, z: 76.5, r: 9, orbit: 2.3, y: 25.15, icon: '⛲' }; // fuente de la plaza (agua en y 24)
const LAKE_ZONE = { x: 196, z: -29, r: 8, orbit: 3, y: GY1 + .1, icon: '🏞️' };  // orilla del lago, al final de la carretera
const PLAZA_BALLOONS = [[115, 76], [134, 76], [124.5, 64]];
const ROOFS = [[70, 33], [124, 30], [74, 138]];                                   // tejados con helipuerto
const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[(Math.random() * a.length) | 0];
const streetPt = () => { const i = irnd(0, 4), t = rnd(14, 186); return Math.random() < .5 ? [4 + 48 * i + rnd(-2, 2), t] : [t, 4 + 48 * i + rnd(-2, 2)]; };
const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';


export function createEvents({ scene, world, camera, player, host, life, save = null, sfx, parts, nudge, getRide, digger = null, easy = false, farm = null, tp = null, prize = null, boat = null }) {
  let dead = false, E = null, nextT = rnd(100, 150), lastId = null, time0 = 0, blinkT = 0;
  const anims = new Set(), nodes = [], D = new THREE.Object3D(), v3 = new THREE.Vector3();
  const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };
  const anim = (node, kf, opt) => { const a = node.animate(kf, { fill: 'forwards', ...opt }); anims.add(a); const d = () => anims.delete(a); a.finished.then(d, d); return a; };
  const riding = () => !!getRide?.();
  const hd = (a, x, z) => Math.hypot(a.x - x, a.z - z);

  // ---- suelo: y de los pies sobre el bloque más alto (también donde el trozo aún no está cargado, con el generador) ----
  const hcache = new Map();
  function chunkTop(cx, cz) {
    const k = ckey(cx, cz); let h = hcache.get(k); if (h) return h;
    const tmp = new Uint8Array(CH); world.gen.fill(tmp, cx, cz); h = new Int16Array(256);
    for (let i = 0; i < 256; i++) { h[i] = -1; for (let y = H - 1; y > 0; y--) { const id = tmp[i | (y << 8)]; if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2) { h[i] = (id === B.WATER || id === B.LEAVES || id === B.LOG) ? -1 : y + 1; break; } } }
    hcache.set(k, h); return h;
  }
  function surfY(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    if (world.loaded(ix, iz)) { for (let y = H - 1; y > 0; y--) { const id = world.get(ix, y, iz); if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2) return (id === B.WATER || id === B.LEAVES || id === B.LOG) ? -1 : y + 1; } return -1; }
    return chunkTop(ix >> 4, iz >> 4)[(ix & 15) | ((iz & 15) << 4)];
  }

  // ---- dibujos para sprites ----
  const texCache = new Map(), spriteMats = new Map(), sprites = new Set();
  function emojiTex(e) {
    if (texCache.has(e)) return texCache.get(e);
    const n3 = [...e].length >= 3, wide = [...e].length > 1 && !/^.️?$/u.test(e), cv = document.createElement('canvas'); cv.width = n3 ? 384 : wide ? 256 : 128; cv.height = 128; const c = cv.getContext('2d');
    c.font = `${n3 ? 76 : wide ? 84 : 96}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, cv.width / 2, 70);
    const t = new THREE.CanvasTexture(cv); texCache.set(e, t); return t;
  }
  function sprite(e, scale, { depthTest = true } = {}) {
    const key = e + depthTest; let m = spriteMats.get(key); if (!m) { m = new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, fog: false, depthTest, depthWrite: false }); spriteMats.set(key, m); }
    const s = new THREE.Sprite(m); s.scale.set(scale * emojiTex(e).image.width / 128, scale, 1); s.renderOrder = depthTest ? 4 : 6; s.frustumCulled = false; scene.add(s); sprites.add(s); return s;
  }
  const dropSprite = s => { scene.remove(s); sprites.delete(s); };
  function retex(s, e, scale) { const k = e + 'T'; let m = spriteMats.get(k); if (!m) { m = new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, fog: false, depthTest: false, depthWrite: false }); spriteMats.set(k, m); } s.material = m; s.scale.set(scale * emojiTex(e).image.width / 128, scale, 1); } // cambia el dibujo de un sprite (siempre visible)

  // ---- anillos y columnas de luz instanciados (1 + 1 llamadas de dibujo para todos) ----
  const ringG = new THREE.RingGeometry(1.6, 2.5, 36); ringG.rotateX(-Math.PI / 2);
  const colG = new THREE.CylinderGeometry(.7, .7, 40, 14, 1, true); colG.translate(0, 20, 0);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const colM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  function beaconSet(cap, color) {
    const ring = new THREE.InstancedMesh(ringG, ringM, cap), col = new THREE.InstancedMesh(colG, colM, cap), c = new THREE.Color(color);
    for (const m of [ring, col]) { m.frustumCulled = false; m.renderOrder = 3; scene.add(m); for (let i = 0; i < cap; i++) m.setColorAt(i, c); m.instanceColor.needsUpdate = true; }
    const off = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++) { ring.setMatrixAt(i, off); col.setMatrixAt(i, off); }
    return {
      set(i, x, y, z, on, time, tall = 1, sc = 1) {
        if (!on) { ring.setMatrixAt(i, off); col.setMatrixAt(i, off); } else {
          const p = (1 + Math.sin(time * 4 + i) * .08) * sc; D.position.set(x, y + .06, z); D.rotation.set(0, 0, 0); D.scale.set(p, 1, p); D.updateMatrix(); ring.setMatrixAt(i, D.matrix);
          D.rotation.set(0, time * .8, 0); D.scale.set(1, tall, 1); D.updateMatrix(); col.setMatrixAt(i, D.matrix);
        }
        ring.instanceMatrix.needsUpdate = col.instanceMatrix.needsUpdate = true;
      },
      dispose() { scene.remove(ring); scene.remove(col); ring.dispose(); col.dispose(); },
    };
  }
  function instanced(geo, n) { const im = new THREE.InstancedMesh(geo, MAT, n); im.frustumCulled = false; scene.add(im); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) im.setMatrixAt(i, z); return im; }
  const put = (im, i, x, y, z, s = 1, ry = 0, rz = 0, sy = s) => { D.position.set(x, y, z); D.rotation.set(0, ry, rz); D.scale.set(s, sy, s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); };
  const hide = (im, i) => { D.position.set(0, -50, 0); D.rotation.set(0, 0, 0); D.scale.set(0, 0, 0); D.updateMatrix(); im.setMatrixAt(i, D.matrix); };
  const dropIM = im => { scene.remove(im); im.dispose(); };

  // ---- efectos de pantalla: confeti pequeño y monedas que suben ----
  function screenOf(x, y, z) { v3.set(x, y, z).project(camera); if (v3.z > 1) return null; const r = host.getBoundingClientRect(); return { x: (v3.x * .5 + .5) * r.width, y: (1 - (v3.y * .5 + .5)) * r.height }; }
  function puff(x, y, z, colors, icon) {
    const p = screenOf(x, y, z); if (!p) return;
    for (let i = 0; i < 9; i++) {
      const s = mk('div', `position:absolute;left:${p.x}px;top:${p.y}px;width:${irnd(9, 15)}px;height:${irnd(12, 20)}px;background:${pick(colors)};border-radius:3px;pointer-events:none;z-index:9`); host.append(s);
      const a = rnd(0, 6.28), d = rnd(50, 120);
      anim(s, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${rnd(-500, 500)}deg)`, opacity: 0 }], { duration: rnd(600, 900), easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
    if (icon) {
      const s = mk('div', `position:absolute;left:${p.x}px;top:${p.y}px;font-size:54px;line-height:1;pointer-events:none;z-index:9`, icon); host.append(s);
      anim(s, [{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 1 }, { transform: 'translate(-50%,-190%) scale(1.2)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 }], { duration: 1000, easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
  }
  const burst = (x, y, z, c) => parts.burst(Math.floor(x), Math.floor(y), Math.floor(z), c);
  const COLS = ['#ff5a5a', '#ffd23f', '#4cc65a', '#3d8bff', '#ff7fb5', '#9a5cf0'];

  // ---- pantalla: aviso grande que bota, icono + puntitos de progreso, flecha ----
  const chip = mk('div', 'position:absolute;top:120px;right:16px;z-index:7;display:none;align-items:center;gap:10px;padding:4px 18px 4px 8px;border-radius:50px;background:linear-gradient(#1c1f33,#0d0e1a);border:2px solid #d9b45a;box-shadow:0 0 0 2px rgba(0,0,0,.55),0 0 16px rgba(255,205,100,.35),0 6px 12px rgba(0,0,0,.4);pointer-events:none');
  const chipIcon = mk('div', 'font-size:44px;line-height:1'), chipPips = mk('div', 'display:flex;gap:5px;flex-wrap:wrap;max-width:150px;align-items:center'), chipExtra = mk('div', 'font-size:30px;line-height:1;color:#ffe9a8;font-weight:700;font-family:ui-rounded,system-ui,sans-serif');
  chip.append(chipIcon, chipPips, chipExtra); chip.setAttribute('aria-hidden', 'true'); host.append(chip); nodes.push(chip);
  let chipKey = '';
  function paintChip(def, n, total, extra) {
    const k = `${def.id}|${n}|${total}|${extra}`; if (k === chipKey) return; chipKey = k;
    chipIcon.textContent = def.icon; chipPips.textContent = ''; chipExtra.textContent = extra || '';
    const sm = total > 8 ? 13 : 18;
    for (let i = 0; i < total; i++) chipPips.append(mk('span', `width:${sm}px;height:${sm}px;border-radius:50%;background:${i < n ? def.color : '#2b2e45'};border:2px solid ${i < n ? '#fff6d8' : '#565b7a'};box-shadow:${i < n ? `0 0 7px ${def.color}` : 'none'}`));
  }
  const arrow = edgeArrow(host, { icon: '🎈' }); nodes.push(arrow.el);
  const arrowIcon = arrow.el.querySelector('.wv-edge-i'); let arrowE = '';
  function aim(t) {
    if (!t || Math.hypot(t.x - player.x, t.z - player.z) < 10) return arrow.hide();
    if (t.icon !== arrowE) { arrowE = t.icon; if (arrowIcon) arrowIcon.textContent = t.icon; }
    v3.set(t.x, t.y ?? GY1 + 3, t.z).project(camera); arrow.update(v3.x, v3.y, v3.z > 1);
  }
  function banner(def) {
    const b = mk('div', `position:absolute;left:50%;top:104px;width:190px;height:190px;margin-left:-95px;border-radius:50%;background:radial-gradient(circle at 50% 35%,#2a2e4c,#0e0f1a);border:7px solid ${def.color};box-shadow:0 0 0 4px #d9b45a,0 0 34px ${def.color},0 18px 30px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-size:118px;line-height:1;z-index:8;pointer-events:none`, def.icon); host.append(b);
    const up = (o, y, s, op) => ({ transform: `translateY(${y}px) scale(${s})`, opacity: op, offset: o });
    anim(b, [up(0, -30, 0, 0), up(.08, 0, 1.25, 1), up(.14, 0, 1, 1), up(.25, -26, 1, 1), up(.36, 0, 1, 1), up(.47, -26, 1, 1), up(.58, 0, 1, 1), up(.69, -26, 1, 1), up(.8, 0, 1, 1), up(1, -70, .2, 0)], { duration: 4600 }).finished.then(() => b.remove(), () => b.remove());
  }

  // ======================================================================== EVENTOS ========================================================================
  const BUILD = {};

  // ---- 🎈 festival de globos ----
  BUILD.globos = () => {
    const N = irnd(12, 15), pts = [];
    const c = []; for (let k = 0; k < 90; k++) { const p = streetPt(), d = Math.hypot(p[0] - player.x, p[1] - player.z); if (d > 6 && d < 120) c.push([p[0], p[1], d]); }
    c.sort((a, b) => a[2] - b[2]); for (const p of c) { if (pts.length >= N - 3) break; if (pts.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 9)) pts.push(p); }
    for (const p of PLAZA_BALLOONS) pts.push(p);
    while (pts.length < N) pts.push(streetPt());
    const geo = merge([part(SPH, 0, .9, 0, 0xffffff, { sx: .72, sy: .86, sz: .72 }), part(CONE, 0, .02, 0, 0xffffff, { sx: .14, sy: .22, sz: .14, rx: Math.PI }), part(BOX, 0, -.8, 0, 0xcfcfcf, { sx: .035, sy: 1.7, sz: .035 })]);
    const im = new THREE.InstancedMesh(geo, MAT, pts.length); im.frustumCulled = false; scene.add(im);
    const PAL = [0xff4d4d, 0xffb02e, 0xffe14d, 0x4cd964, 0x3ea6ff, 0xb06cff, 0xff7fc0];
    const items = pts.map((p, i) => ({ x: p[0], z: p[1], y: GY1 + 2.1 + rnd(0, 1.5), ph: rnd(0, 6.28), alive: true, col: PAL[i % PAL.length] }));
    items.forEach((b, i) => im.setColorAt(i, new THREE.Color(b.col))); im.instanceColor.needsUpdate = true;
    const ev = { n: 0, total: items.length, done: false };
    const bx = (b, time) => b.y + Math.sin(time * 1.6 + b.ph) * .35;
    function pop(i, time) {
      const b = items[i]; if (!b.alive) return; b.alive = false; ev.n++; hide(im, i); im.instanceMatrix.needsUpdate = true;
      sfx('pop'); burst(b.x, bx(b, time) + .8, b.z, b.col); puff(b.x, bx(b, time) + .9, b.z, [COLS[i % 6], '#' + b.col.toString(16).padStart(6, '0'), '#fff'], '🪙'); life.give(1);
      if (ev.n >= ev.total) { ev.done = true; life.give(8, 1); life.celebrate(8, 1); }
    }
    const onTap = e => { // tocar un globo cerca de Ian lo revienta
      const r = host.getBoundingClientRect(); let bi = -1, bd = 85;
      items.forEach((b, i) => { if (!b.alive || Math.hypot(b.x - player.x, b.z - player.z) > 18) return; const p = screenOf(b.x, bx(b, time0) + .9, b.z); if (!p) return; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd) { bd = d; bi = i; } });
      if (bi >= 0) pop(bi, time0);
    };
    host.addEventListener('pointerdown', onTap, true);
    Object.assign(ev, {
      update(dt, time) {
        const r = riding(), py = player.y + (r ? 0 : 1);
        items.forEach((b, i) => {
          if (!b.alive) return; put(im, i, b.x, bx(b, time), b.z, 1, Math.sin(time * .7 + b.ph) * .4, Math.sin(time * 1.1 + b.ph) * .06);
          if (Math.hypot(b.x - player.x, b.z - player.z) < (r ? 4.3 : 2.4) && Math.abs(bx(b, time) + .8 - py) < (r ? 4.2 : 3.4)) pop(i, time);
        });
        im.instanceMatrix.needsUpdate = true;
      },
      target() { let best = null, bd = 1e9; for (const b of items) if (b.alive) { const d = Math.hypot(b.x - player.x, b.z - player.z); if (d < bd) { bd = d; best = b; } } return best && { x: best.x, y: best.y + 1, z: best.z, icon: '🎈' }; },
      marks: () => items.filter(b => b.alive).map(b => ({ x: b.x, z: b.z, icon: '🎈', s: 50, ring: '#ff5a5a' })),
      prog: () => ({ n: ev.n, total: ev.total }),
      cleanup() { host.removeEventListener('pointerdown', onTap, true); dropIM(im); geo.dispose(); },
      debug: { pop: i => pop(i ?? items.findIndex(b => b.alive), time0), items, popAll() { items.forEach((b, i) => pop(i, time0)); } },
    });
    return ev;
  };

  // ---- 🐥 invasión de patitos ----
  BUILD.patitos = () => {
    const TOTAL = 10, geo = merge([
      part(SPH, 0, .55, 0, 0xffd93d, { sx: .5, sy: .42, sz: .65 }), part(SPH, 0, 1.0, .42, 0xffd93d, { sx: .32, sy: .32, sz: .32 }), part(BOX, 0, .95, .78, 0xff8a2b, { sx: .26, sy: .1, sz: .26 }),
      part(CONE, 0, .72, -.68, 0xffc61a, { sx: .18, sy: .4, sz: .18, rx: -Math.PI / 2 }), part(SPH, -.27, .6, -.02, 0xf2b705, { sx: .12, sy: .22, sz: .38 }), part(SPH, .27, .6, -.02, 0xf2b705, { sx: .12, sy: .22, sz: .38 }),
      part(SPH, -.14, 1.07, .68, 0x222222, { sx: .06, sy: .06, sz: .06 }), part(SPH, .14, 1.07, .68, 0x222222, { sx: .06, sy: .06, sz: .06 }),
    ]);
    const im = new THREE.InstancedMesh(geo, MAT, TOTAL); im.frustumCulled = false; scene.add(im);
    // fila por una calle cercana, a unos 20-60 bloques de Ian
    let line = null; for (let k = 0; k < 40 && !line; k++) { const p = streetPt(), d = Math.hypot(p[0] - player.x, p[1] - player.z); if (d > 18 && d < 60) line = { axis: Math.abs(p[0] - (4 + 48 * Math.round((p[0] - 4) / 48))) < 3 ? 'z' : 'x', p }; }
    if (!line) { const p = streetPt(); line = { axis: Math.random() < .5 ? 'x' : 'z', p }; }
    const fixed = line.axis === 'x' ? 4 + 48 * Math.round((line.p[1] - 4) / 48) : 4 + 48 * Math.round((line.p[0] - 4) / 48);
    const head = { s: line.axis === 'x' ? line.p[0] : line.p[1], dir: Math.random() < .5 ? 1 : -1 };
    const ducks = Array.from({ length: TOTAL }, (_, k) => ({ k, st: 'line', x: 0, z: 0, y: GY1, yaw: 0, hopT: 0, a0: rnd(0, 6.28), sx: 0, sz: 0 }));
    const followers = [], zones = [FOUNTAIN, LAKE_ZONE], beacons = beaconSet(2, 0x66d9ff);
    const ev = { n: 0, total: TOTAL, done: false };
    function release(z, time) {
      if (!followers.length) return; sfx('quack'); const base = rnd(0, 6.28);
      followers.forEach((d, i) => { d.st = 'home'; d.zone = z; d.t = 0; d.sx = d.x; d.sz = d.z; d.a0 = base + i * 2.1; d.sy = d.y; ev.n++; life.give(1); puff(d.x, d.y + 1, d.z, ['#ffd93d', '#66d9ff', '#fff'], '🪙'); });
      followers.length = 0;
      if (ev.n >= TOTAL) { ev.done = true; life.give(10, 1); life.celebrate(10, 1); }
    }
    Object.assign(ev, {
      update(dt, time) {
        head.s += head.dir * 1.5 * dt; if (head.s > 170) head.dir = -1; if (head.s < 30) head.dir = 1;
        const r = riding();
        for (const d of ducks) {
          if (d.st === 'line') {
            const s = head.s - head.dir * d.k * 2.1, wob = Math.sin(time * 2 + d.k) * .35;
            d.x = line.axis === 'x' ? s : fixed + 1.5 + wob; d.z = line.axis === 'x' ? fixed + 1.5 + wob : s; d.y = GY1 + Math.abs(Math.sin(time * 7 + d.k)) * .1; d.yaw = line.axis === 'x' ? head.dir * Math.PI / 2 : (head.dir > 0 ? 0 : Math.PI);
            if (Math.hypot(d.x - player.x, d.z - player.z) < 2.4 && Math.abs(player.y - GY1) < 4.5) { d.st = 'follow'; followers.push(d); sfx('quack'); burst(d.x, d.y + 1, d.z, 0xffd93d); }
          } else if (d.st === 'follow') {
            const i = followers.indexOf(d), L = i > 0 ? followers[i - 1] : player, dx = L.x - d.x, dz = L.z - d.z, dd = Math.hypot(dx, dz);
            if (dd > 24) { d.x = player.x - 2 - i * .3; d.z = player.z - 2; } else if (dd > 1.8) { const m = Math.min(dd - 1.8, (4 + dd * 2.2) * dt); d.x += dx / dd * m; d.z += dz / dd * m; d.yaw = Math.atan2(dx, dz); }
            d.y = (r ? Math.max(GY1, player.y - 1.3) : GY1) + Math.abs(Math.sin(time * 7 + i * 2)) * .2;
          } else { // en el agua: salta hasta el borde y da vueltas despacio
            d.t += dt; const z = d.zone, a = d.a0 + time * .5 * (d.k % 2 ? 1 : -1), tx = z.x + Math.cos(a) * z.orbit, tz = z.z + Math.sin(a) * z.orbit, e = Math.min(1, d.t / 1.1), q = e * e * (3 - 2 * e);
            d.x = d.sx + (tx - d.sx) * q; d.z = d.sz + (tz - d.sz) * q; d.y = d.sy + (z.y - d.sy) * q + Math.sin(e * Math.PI) * 1.6 + (e >= 1 ? Math.sin(time * 3 + d.k) * .05 : 0);
            { const sg = d.k % 2 ? 1 : -1; d.yaw = Math.atan2(-sg * Math.sin(a), sg * Math.cos(a)); }
          }
          put(im, d.k, d.x, d.y, d.z, 1, d.yaw, d.st === 'line' ? Math.sin(time * 8 + d.k) * .12 : 0);
        }
        im.instanceMatrix.needsUpdate = true;
        if (followers.length) for (const z of zones) if (Math.hypot(z.x - player.x, z.z - player.z) < z.r) { release(z, time); break; }
        zones.forEach((z, i) => beacons.set(i, z.x, z === FOUNTAIN ? GY1 : z.y - .1, z.z, followers.length > 0 && !ev.done, time, 1, 2.6));
      },
      target() {
        if (followers.length) { let b = null, bd = 1e9; for (const z of zones) { const d = Math.hypot(z.x - player.x, z.z - player.z); if (d < bd) { bd = d; b = z; } } return { x: b.x, y: GY1 + 3, z: b.z, icon: b.icon }; }
        let b = null, bd = 1e9; for (const d of ducks) if (d.st === 'line') { const q = Math.hypot(d.x - player.x, d.z - player.z); if (q < bd) { bd = q; b = d; } } return b && { x: b.x, y: GY1 + 2, z: b.z, icon: '🐥' };
      },
      marks() { const o = ducks.filter(d => d.st === 'line').map(d => ({ x: d.x, z: d.z, icon: '🐥', s: 46, ring: '#ffc61a' })); if (followers.length) for (const z of zones) o.push({ x: z.x, z: z.z, icon: z.icon, badge: '🐥', ring: '#66d9ff' }); return o; },
      prog: () => ({ n: ev.n, total: TOTAL, extra: followers.length ? '🐥'.repeat(Math.min(3, followers.length)) : '' }),
      cleanup() { dropIM(im); geo.dispose(); beacons.dispose(); },
      debug: { ducks, followers, catchAll() { for (const d of ducks) if (d.st === 'line') { d.st = 'follow'; followers.push(d); } }, release: () => release(FOUNTAIN, time0) },
    });
    return ev;
  };

  // ---- 🎁 lluvia de regalos ----
  BUILD.regalos = () => {
    const sites = [], add = (x, z, tag) => { const y = surfY(x, z); if (y > 0) sites.push({ x, z, y, tag }); };
    for (let k = 0; k < 40 && sites.filter(s => s.tag === 'calle').length < 2; k++) { const p = streetPt(), d = Math.hypot(p[0] - player.x, p[1] - player.z); if (d > 14 && d < 90) add(p[0], p[1], 'calle'); }
    add(124.5, 94, 'plaza');
    for (const r of ROOFS.slice().sort(() => Math.random() - .5).slice(0, 2)) add(r[0], r[1], 'tejado');
    add(-30 + rnd(-3, 3), pick([52, 100, 148]) + rnd(-1, 1), 'bosque');
    add(196, -40, 'lago'); add(322, 154, 'montaña'); add(262 + rnd(-3, 3), 150, 'montaña');
    while (sites.length > 8) sites.splice(irnd(2, sites.length - 1), 1);
    while (sites.length < 6) { const p = streetPt(); add(p[0], p[1], 'calle'); }
    const N = sites.length, PAL = [0xff6b6b, 0x4dabf7, 0x69db7c, 0xffd43b, 0xda77f2, 0xff922b, 0x38d9a9, 0xf783ac];
    const bodyG = merge([part(BOX, 0, .5, 0, 0xffffff, { sx: .95, sy: .75, sz: .95 })]), lidG = merge([part(BOX, 0, 0, 0, 0xffffff, { sx: 1.1, sy: .25, sz: 1.1 })]);
    const rib1G = merge([part(BOX, 0, .5, 0, 0xfff3bf, { sx: .2, sy: .8, sz: 1 })]), rib2G = merge([part(BOX, 0, .5, 0, 0xfff3bf, { sx: 1, sy: .8, sz: .2 })]);
    const chuteG = merge([part(HALF, 0, 0, 0, 0xffffff, { sx: 1.9, sy: 1.1, sz: 1.9 })]), ropeG = merge([part(BOX, 0, .9, 0, 0xeeeeee, { sx: .05, sy: 1.8, sz: .05 })]);
    const body = instanced(bodyG, N), lid = instanced(lidG, N), r1 = instanced(rib1G, N), r2 = instanced(rib2G, N), chute = instanced(chuteG, N), rope = instanced(ropeG, N), ims = [body, lid, r1, r2, chute, rope];
    const gifts = sites.map((s, i) => ({ ...s, i, ph: rnd(0, 6.28), delay: i * .55, t: 0, cy: s.y + 26, landed: false, opened: false, ot: 0, gone: false, col: PAL[i % PAL.length], chuteCol: PAL[(i + 3) % PAL.length] }));
    gifts.forEach(g => { body.setColorAt(g.i, new THREE.Color(g.col)); lid.setColorAt(g.i, new THREE.Color(g.col).offsetHSL(0, 0, .08)); chute.setColorAt(g.i, new THREE.Color(g.chuteCol)); r1.setColorAt(g.i, new THREE.Color(1, 1, 1)); r2.setColorAt(g.i, new THREE.Color(1, 1, 1)); rope.setColorAt(g.i, new THREE.Color(1, 1, 1)); });
    for (const m of ims) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    const beacons = beaconSet(N, 0xffe9a0);
    const ev = { n: 0, total: N, done: false, gifts };
    function open(g, time) {
      if (g.opened) return; g.opened = true; g.ot = 0; ev.n++; sfx('star'); sfx('coin');
      const c = irnd(3, 6), star = Math.random() < .3 ? 1 : 0; life.give(c, star); puff(g.x, g.y + 1.2, g.z, COLS, star ? '⭐' : '🪙'); burst(g.x, g.y + 1, g.z, g.col);
      if (ev.n >= ev.total) { ev.done = true; life.give(8, 1); life.celebrate(8, 1); }
    }
    Object.assign(ev, {
      update(dt, time) {
        const r = riding();
        for (const g of gifts) {
          if (g.gone) { beacons.set(g.i, 0, 0, 0, false, time); continue; }
          if (g.delay > 0) g.delay -= dt; else if (!g.landed) { g.t += dt; const e = Math.min(1, g.t / 5); g.cy = g.y + 26 * (1 - e * (2 - e)); if (e >= 1) { g.landed = true; g.cy = g.y; burst(g.x, g.y + .5, g.z, 0xffffff); } }
          const sway = g.landed ? 0 : Math.sin(time * 1.5 + g.ph) * .6, x = g.x + sway, cy = g.cy;
          if (!g.opened) {
            put(body, g.i, x, cy, g.z, 1, g.ph); put(lid, g.i, x, cy + 1.25, g.z, 1, g.ph); put(r1, g.i, x, cy, g.z, 1, g.ph); put(r2, g.i, x, cy, g.z, 1, g.ph);
            if (g.landed) { hide(chute, g.i); hide(rope, g.i); } else { put(chute, g.i, x, cy + 2.7, g.z, 1, g.ph); put(rope, g.i, x, cy + 1.3, g.z, 1, g.ph); }
            if (g.landed && Math.hypot(g.x - player.x, g.z - player.z) < 3 && Math.abs(player.y + 1 - (g.y + .6)) < (r ? 5 : 3.2)) open(g, time);
          } else { // se abre: la tapa sale volando y todo se encoge
            g.ot += dt; const k = Math.max(0, 1 - g.ot / .7);
            if (k <= 0) { g.gone = true; for (const m of [body, lid, r1, r2, chute, rope]) hide(m, g.i); } else {
              put(body, g.i, x, cy, g.z, k, g.ph); put(r1, g.i, x, cy, g.z, k, g.ph); put(r2, g.i, x, cy, g.z, k, g.ph); put(lid, g.i, x, cy + 1.25 + g.ot * 5, g.z, k, g.ph + g.ot * 9); hide(chute, g.i); hide(rope, g.i);
            }
          }
          beacons.set(g.i, g.x, g.y, g.z, !g.opened, time, g.landed ? 1 : .8);
        }
        for (const m of ims) m.instanceMatrix.needsUpdate = true;
      },
      target() { let b = null, bd = 1e9; for (const g of gifts) if (!g.opened) { const d = Math.hypot(g.x - player.x, g.z - player.z); if (d < bd) { bd = d; b = g; } } return b && { x: b.x, y: b.y + 3, z: b.z, icon: '🎁' }; },
      marks: () => gifts.filter(g => !g.opened).map(g => ({ x: g.x, z: g.z, icon: '🎁', s: 66, ring: '#9a5cf0' })),
      prog: () => ({ n: ev.n, total: ev.total }),
      cleanup() { for (const m of ims) dropIM(m); for (const g of [bodyG, lidG, rib1G, rib2G, chuteG, ropeG]) g.dispose(); beacons.dispose(); },
      debug: { gifts, open: i => open(gifts[i ?? gifts.findIndex(g => !g.opened)], time0) },
    });
    return ev;
  };

  // ---- 🍦 camión de helados ----
  BUILD.helados = () => {
    const P = (g, x, y, z, c, o) => part(g, x, y, z, c, o);
    const geo = merge([
      P(BOX, 0, 1.75, -.5, 0xffc4dc, { sx: 2.7, sy: 2.1, sz: 3.7 }),                    // caja rosa
      P(BOX, 0, 1.45, 2.1, 0xb8f0d8, { sx: 2.5, sy: 1.5, sz: 1.5 }),                    // cabina menta
      P(BOX, 0, 1.95, 2.86, 0xcdeeff, { sx: 2.1, sy: .75, sz: .1 }),                    // parabrisas
      P(BOX, 0, 3, -.5, 0xfff0c8, { sx: 2.9, sy: .16, sz: 3.9 }),                       // techo crema
      P(BOX, -1.37, 2.05, -.5, 0xfff7b8, { sx: .06, sy: .95, sz: 1.7 }), P(BOX, 1.37, 2.05, -.5, 0xfff7b8, { sx: .06, sy: .95, sz: 1.7 }), // ventanillas
      P(BOX, -1.55, 2.7, -.5, 0xff8fb0, { sx: .75, sy: .1, sz: 2.1, rz: .25 }), P(BOX, 1.55, 2.7, -.5, 0xff8fb0, { sx: .75, sy: .1, sz: 2.1, rz: -.25 }), // toldos
      P(BOX, -1.55, 2.72, -1.1, 0xffffff, { sx: .76, sy: .11, sz: .45, rz: .25 }), P(BOX, 1.55, 2.72, -1.1, 0xffffff, { sx: .76, sy: .11, sz: .45, rz: -.25 }),
      P(BOX, -1.55, 2.72, .1, 0xffffff, { sx: .76, sy: .11, sz: .45, rz: .25 }), P(BOX, 1.55, 2.72, .1, 0xffffff, { sx: .76, sy: .11, sz: .45, rz: -.25 }),
      P(CONE, 0, 4, -.5, 0xe8b878, { sx: .85, sy: 1.8, sz: .85, rx: Math.PI }),         // cucurucho gigante (punta abajo)
      P(SPH, 0, 5.3, -.5, 0xffb3d1, { sx: .95, sy: .8, sz: .95 }), P(SPH, 0, 6.05, -.5, 0xc6f0d8, { sx: .72, sy: .62, sz: .72 }), P(SPH, 0, 6.6, -.5, 0xff5a6e, { sx: .2, sy: .2, sz: .2 }),
      ...[[-1.35, 1.8], [1.35, 1.8], [-1.35, -1.9], [1.35, -1.9]].map(([x, z]) => P(CYL, x, .55, z, 0x4a4a5c, { sx: .55, sy: .36, sz: .55, rz: Math.PI / 2 })),
      P(SPH, -.8, 1.0, 2.9, 0xfff3a0, { sx: .2, sy: .2, sz: .2 }), P(SPH, .8, 1.0, 2.9, 0xfff3a0, { sx: .2, sy: .2, sz: .2 }),
    ]);
    const mesh = new THREE.Mesh(geo, MAT); mesh.frustumCulled = false; scene.add(mesh);
    // recorrido: una vuelta cuadrada por las calles más cercanas a Ian
    const I0 = Math.max(0, Math.min(3, Math.round((player.x - 4) / 48 - .5))), J0 = Math.max(0, Math.min(3, Math.round((player.z - 4) / 48 - .5))), X0 = 4 + 48 * I0, Z0 = 4 + 48 * J0, X1 = X0 + 48, Z1 = Z0 + 48;
    const way = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], T = { x: X0, z: Z0, seg: 1, yaw: Math.PI / 2, pause: 0 }; mesh.position.set(T.x, GY1, T.z);
    const kids = ['👧', '🧒', '👦'].map(e => sprite(e, 1.9)); kids.forEach(k => { k.center.set(.5, 0); });
    const nbs = life.neighbors.slice().sort(() => Math.random() - .5).slice(0, 3);
    const reqs = nbs.map(n => ({ n, got: false, spr: sprite('❗🍦', 2.2, { depthTest: false }) }));
    const ev = { n: 0, total: 3, done: false, carry: 0, jT: 0, truck: T };
    const carrySpr = sprite('🍦', 1.4, { depthTest: false }); carrySpr.visible = false;
    function deliver(r) { r.got = true; r.spr.visible = false; ev.carry--; ev.n++; sfx('ok'); sfx('star'); r.n.hop = 1.8; r.n.waveT = 2.5; r.n.talkT = 3; life.give(4); puff(r.n.x, GY1 + 2.4, r.n.z, ['#ffb3d1', '#c6f0d8', '#fff3a0'], '🍦'); if (ev.n >= 3) { ev.done = true; life.give(8, 1); life.celebrate(8, 1); } }
    Object.assign(ev, {
      update(dt, time) {
        // el camión avanza despacio por la vuelta y se para un rato cuando Ian llega
        const dTruck = Math.hypot(T.x - player.x, T.z - player.z), low = Math.abs(player.y - GY1) < 6;
        if (T.pause > 0) T.pause -= dt; else { const w = way[T.seg], dx = w[0] - T.x, dz = w[1] - T.z, dd = Math.hypot(dx, dz), m = Math.min(dd, 3.3 * dt); if (dd < .2) T.seg = (T.seg + 1) % 4; else { T.x += dx / dd * m; T.z += dz / dd * m; const ty = Math.atan2(dx, dz); let da = ty - T.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); T.yaw += da * Math.min(1, dt * 3); } }
        mesh.position.set(T.x, GY1 + Math.sin(time * 6) * .02, T.z); mesh.rotation.y = T.yaw;
        // la cola de niños detrás
        const fx = Math.sin(T.yaw), fz = Math.cos(T.yaw);
        kids.forEach((k, i) => { const back = 4.6 + i * 1.7, side = (i % 2 ? .8 : -.8); k.position.set(T.x - fx * back + fz * side, GY1 + Math.abs(Math.sin(time * 5 + i * 2)) * .15, T.z - fz * back - fx * side); });
        // musiquita suave si Ian está cerca
        ev.jT -= dt; if (ev.jT <= 0) { ev.jT = 4.6; if (dTruck < 45) sfx('jingle'); }
        // rebote suave: nada hace daño
        if (low && dTruck < 3.4 && dTruck > .01) { const push = (3.4 - dTruck) * Math.min(1, dt * 10); nudge((player.x - T.x) / dTruck * push, (player.z - T.z) / dTruck * push); }
        // helados: al llegar al camión le dan 3; luego se llevan a los vecinos que los piden
        if (ev.carry === 0 && ev.n < 3 && low && dTruck < 5.8) { ev.carry = 3 - ev.n; T.pause = 3; sfx('ok'); sfx('star'); puff(T.x, GY1 + 3, T.z, ['#ffb3d1', '#c6f0d8', '#fff3a0'], '🍦'); }
        for (const r of reqs) if (!r.got) {
          r.spr.position.set(r.n.x, (r.n.y || GY1) + 5.3 + Math.abs(Math.sin(time * 3 + r.n.i)) * .5, r.n.z);
          if (ev.carry > 0 && low && Math.hypot(r.n.x - player.x, r.n.z - player.z) < 3.6) deliver(r);
        }
        carrySpr.visible = ev.carry > 0; if (carrySpr.visible) carrySpr.position.set(player.x, player.y + ({ moto: 3.2, jeep: 3.7, heli: 4.2, boat: 4.6 }[getRide?.()] || 2.8) + Math.sin(time * 4) * .12, player.z);
      },
      target() {
        if (ev.carry > 0) { let b = null, bd = 1e9; for (const r of reqs) if (!r.got) { const d = Math.hypot(r.n.x - player.x, r.n.z - player.z); if (d < bd) { bd = d; b = r; } } if (b) return { x: b.n.x, y: GY1 + 3, z: b.n.z, icon: '🍦' }; }
        return { x: T.x, y: GY1 + 6, z: T.z, icon: '🍦' };
      },
      marks() { const o = [{ x: T.x, z: T.z, icon: '🍦', badge: '🚚', ring: '#ff8fb8' }]; if (ev.carry > 0) for (const r of reqs) if (!r.got) o.push({ x: r.n.x, z: r.n.z, icon: r.n.face, badge: '🍦', s: 70, ring: '#ff8fb8' }); return o; },
      prog: () => ({ n: ev.n, total: 3, extra: ev.carry > 0 ? '🍦'.repeat(ev.carry) : '' }),
      cleanup() { scene.remove(mesh); geo.dispose(); for (const s of [...kids, carrySpr, ...reqs.map(r => r.spr)]) dropSprite(s); },
      debug: { truck: T, reqs, give() { ev.carry = 3 - ev.n; }, deliver: i => deliver(reqs[i ?? reqs.findIndex(r => !r.got)]) },
    });
    return ev;
  };

  // ---- 👴 el abuelito que perdió las gafas: fase 1 buscar 👓 en la calle, fase 2 llevárselas al coche ----
  BUILD.abuelito = () => {
    const P = (g, x, y, z, c, o) => part(g, x, y, z, c, o);
    const geo = merge([
      P(BOX, 0, 1.05, 0, 0x8fd3a8, { sx: 2.2, sy: 1, sz: 3.6 }), P(BOX, 0, 1.9, -.2, 0xb8e6c8, { sx: 1.9, sy: .85, sz: 1.9 }),
      P(BOX, 0, 1.95, .78, 0xcdeeff, { sx: 1.7, sy: .6, sz: .08 }), P(BOX, 0, 2.38, -.2, 0xfff0c8, { sx: 2.1, sy: .1, sz: 2.1 }),
      P(SPH, -.7, 1.05, 1.8, 0xfff3a0, { sx: .22, sy: .22, sz: .22 }), P(SPH, .7, 1.05, 1.8, 0xfff3a0, { sx: .22, sy: .22, sz: .22 }),
      ...[[-1.1, 1.2], [1.1, 1.2], [-1.1, -1.2], [1.1, -1.2]].map(([x, z]) => P(CYL, x, .45, z, 0x4a4a5c, { sx: .45, sy: .3, sz: .45, rz: Math.PI / 2 })),
    ]);
    const mesh = new THREE.Mesh(geo, MAT); mesh.frustumCulled = false; scene.add(mesh);
    const I0 = Math.max(0, Math.min(3, Math.round((player.x - 4) / 48 - .5))), J0 = Math.max(0, Math.min(3, Math.round((player.z - 4) / 48 - .5)));
    const X0 = 4 + 48 * I0, Z0 = 4 + 48 * J0, ring = [[X0, Z0], [X0 + 48, Z0], [X0 + 48, Z0 + 48], [X0, Z0 + 48]], way = ring.slice();
    // el coche empieza en una esquina lejos de Ian; las gafas, a 20-50 bloques del coche sobre otra calle
    const C = { x: 0, z: 0, seg: 1, yaw: 0, pause: 0, zig: 0, speed: 1.6 };
    const c0 = ring.slice().sort((a, b) => Math.hypot(b[0] - player.x, b[1] - player.z) - Math.hypot(a[0] - player.x, a[1] - player.z))[0]; C.x = c0[0]; C.z = c0[1]; C.seg = (ring.findIndex(p => p[0] === c0[0] && p[1] === c0[1]) + 1) % 4;
    let G = null;
    for (let k = 0; k < 80 && !G; k++) { const p = streetPt(); const d = Math.hypot(p[0] - C.x, p[1] - C.z); if (d >= 20 && d <= 50 && !(p[0] > 105 && p[0] < 132 && p[1] > 105 && p[1] < 132)) G = { x: p[0], z: p[1] }; }
    if (!G) G = { x: C.x + 25, z: C.z + 5 };
    mesh.position.set(C.x, GY1, C.z);
    const head = sprite('👓❓', 2.4, { depthTest: false }), gl = sprite('👓', 2, { depthTest: false });
    const glassSpr = sprite('👓', 1.4, { depthTest: false }); glassSpr.visible = false;
    const ev = { n: 0, total: 2, done: false, carry: 0, phase: 1, dur: 1500, hT: 0, jT: 0, car: C, glasses: G, gone: false };
    const cd = () => Math.hypot(C.x - player.x, C.z - player.z);
    function finish() {
      ev.phase = 3; ev.n = 2; ev.carry = 0; ev.done = true; glassSpr.visible = false; C.pause = 1.2; C.speed = 3.2;
      sprSet(head, '👴😎'); say('', { icons: ['👴', '😎', '❤️'], key: 'abu', line: ['abuelito', 'gracias'] }); sfx('ok'); sfx('star'); sfx('honk'); puff(C.x, GY1 + 3, C.z, COLS, '😎'); life.give(irnd(12, 18), 1); life.celebrate(14, 1);
    }
    function sprSet(s, e) { const k = e + 'T'; let m = spriteMats.get(k); if (!m) { m = new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, fog: false, depthTest: false, depthWrite: false }); spriteMats.set(k, m); } s.material = m; s.scale.set(2.4 * 2, 2.4, 1); }
    Object.assign(ev, {
      update(dt, time) {
        const d = cd(), low = Math.abs(player.y - GY1) < 8;
        // el coche va muy despacio haciendo eses; se para cuando Ian trae las gafas y está cerca
        const stopNear = ev.phase === 2 && d < 8;
        if (C.pause > 0) C.pause -= dt;
        if (!stopNear && C.pause <= 0) {
          const w = way[C.seg], dx = w[0] - C.x, dz = w[1] - C.z, dd = Math.hypot(dx, dz);
          if (dd < .6) C.seg = (C.seg + 1) % 4; else {
            C.zig += dt; const m = Math.min(dd, C.speed * dt), ux = dx / dd, uz = dz / dd, sw = Math.sin(C.zig * .9) * 1.1;
            C.x += ux * m - uz * sw * dt; C.z += uz * m + ux * sw * dt;
            const ty = Math.atan2(dx + (-uz) * sw * 2, dz + ux * sw * 2); let da = ty - C.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); C.yaw += da * Math.min(1, dt * 3);
          }
        }
        mesh.position.set(C.x, GY1 + Math.sin(time * 6) * .02, C.z); mesh.rotation.y = C.yaw;
        head.position.set(C.x, GY1 + 4.4 + Math.sin(time * 2.5) * .25, C.z);
        ev.jT -= dt; if (ev.jT <= 0 && !ev.done) { ev.jT = 5; if (d < 40) { sfx('honk'); if (ev.phase === 1 && d < 25) say('', { icons: ['👴', '👓', '❓'], key: 'abu', gap: 30000, line: ['abuelito', 'perdido'] }); } }
        if (low && d < 3.2 && d > .01) { const push = (3.2 - d) * Math.min(1, dt * 10) * .6; nudge((player.x - C.x) / d * push, (player.z - C.z) / d * push); }
        if (ev.phase === 1) {
          gl.position.set(G.x, GY1 + 1.2 + Math.abs(Math.sin(time * 3)) * .5, G.z);
          if (low && Math.hypot(G.x - player.x, G.z - player.z) < 3) { ev.phase = 2; ev.n = 1; ev.carry = 1; gl.visible = false; say('', { icons: ['👴', '👓', '🚗'], key: 'abu', line: ['abuelito', 'llevame'] }); glassSpr.visible = true; sfx('pop'); sfx('star'); puff(G.x, GY1 + 2, G.z, ['#9ad0ff', '#fff3a0'], '👓'); }
        } else if (ev.phase === 2) {
          glassSpr.position.set(player.x, player.y + ({ moto: 3.2, jeep: 3.7, heli: 4.2, boat: 4.6 }[getRide?.()] || 2.8) + Math.sin(time * 4) * .12, player.z);
          if (d < 4.2) finish();
        }
      },
      target() { return ev.phase === 1 ? { x: G.x, y: GY1 + 3, z: G.z, icon: '👓' } : { x: C.x, y: GY1 + 4, z: C.z, icon: '👴' }; },
      marks() { return ev.phase === 1 ? [{ x: G.x, z: G.z, icon: '👓', badge: '📍', ring: '#6a9bd8' }, { x: C.x, z: C.z, icon: '👴', badge: '🚗', ring: '#6a9bd8' }] : [{ x: C.x, z: C.z, icon: '👴', badge: '🚗', ring: '#6a9bd8' }]; },
      prog: () => ({ n: ev.n, total: 2, extra: ev.carry > 0 ? '👓' : '' }),
      cleanup() { scene.remove(mesh); geo.dispose(); for (const s of [head, gl, glassSpr]) dropSprite(s); },
      debug: { car: C, glasses: G, get phase() { return ev.phase; }, giveGlasses() { if (ev.phase === 1) { player.x = G.x; player.z = G.z; } }, teleportCar() { player.x = C.x + 2; player.z = C.z + 2; } },
    });
    return ev;
  };

  // ---- 🦠 ¡Defiende la ciudad! (V-4): virus graciosos que botan por las calles + cañón de pelotas ----
  BUILD.virus = () => {
    const vd = Math.min(5, Math.max(0, Math.floor(Number(save?.get?.().life?.virusWins)) || 0)); // cada victoria sube un escalón de dificultad (máx. 5)
    const N = irnd(14, 18) + 2 * vd, BALLS = 20, STAINS = 40, GRID = [4, 52, 100, 148, 196];
    const VCOL = [0x9be12e, 0xa56cf0, 0xff6fb5];
    // cuerpo (se tiñe con el color de la instancia): bola + pinchitos de gominola
    const bp = [part(SPH, 0, 1, 0, 0xffffff, { sx: 1, sy: .96, sz: 1 })], DIRS = [];
    for (let i = 0; i < 14; i++) { const y = 1 - (i + .5) / 7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    for (const [dx, dy, dz] of DIRS) {
      if (dz > .55 && dy > -.5 && dy < .75) continue; // la cara queda libre
      const a = -Math.asin(Math.max(-1, Math.min(1, dx))), b = Math.atan2(dz, dy);
      bp.push(part(CYL, dx * 1.08, 1 + dy * 1.08, dz * 1.08, 0xffffff, { sx: .17, sy: .32, sz: .17, rx: b, rz: a }));
      bp.push(part(SPH, dx * 1.38, 1 + dy * 1.38, dz * 1.38, 0xffffff, { sx: .27, sy: .27, sz: .27 }));
    }
    const bodyG = merge(bp);
    // cara (sin teñir): ojitos bizcos, sonrisa traviesa, mofletes y lengüita
    const fp = [], fz = (x, y) => Math.sqrt(Math.max(.05, 1 - x * x - y * y)) * .98;
    for (const sx of [-1, 1]) {
      fp.push(part(SPH, sx * .33, 1.3, fz(.33, .3), 0xffffff, { sx: .27, sy: .3, sz: .2 }));
      fp.push(part(SPH, sx * .2, 1.27, fz(.2, .27) + .13, 0x222233, { sx: .11, sy: .12, sz: .08 })); // pupilas hacia la nariz
      fp.push(part(SPH, sx * .64, .95, fz(.64, -.05) * .92, 0xff9ab8, { sx: .17, sy: .12, sz: .08 }));  // mofletes
    }
    for (let i = 0; i < 7; i++) { const x = -.42 + i * .14, y = .82 - .25 * (1 - (x / .45) ** 2) + (i === 6 ? .06 : 0); fp.push(part(SPH, x, 1 + (y - 1), fz(x, y - 1) , 0x3a2030, { sx: .075, sy: .075, sz: .06 })); }
    fp.push(part(SPH, .12, .66, fz(.12, -.34) * .97, 0xff6f8f, { sx: .12, sy: .1, sz: .06 }));
    const faceG = merge(fp);
    const body = instanced(bodyG, N), face = instanced(faceG, N);
    for (let i = 0; i < N; i++) body.setColorAt(i, new THREE.Color(VCOL[i % 3])); body.instanceColor.needsUpdate = true;
    // manchitas planas (anillo de 40) y pelotas (pool de 20)
    const dp = []; for (const [x, z, r] of [[0, 0, .95], [.7, .3, .45], [-.55, .55, .38], [-.2, -.75, .42]]) { const g = new THREE.CircleGeometry(1, 14); g.rotateX(-Math.PI / 2); dp.push(part(g, x, 0, z, 0xffffff, { sx: r, sy: 1, sz: r })); g.dispose(); }
    const stainG = merge(dp), stainM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const stain = new THREE.InstancedMesh(stainG, stainM, STAINS); stain.frustumCulled = false; stain.renderOrder = 1; scene.add(stain);
    const ballG = new THREE.SphereGeometry(.38, 12, 9), ballM = new THREE.MeshBasicMaterial({ color: 0xffffff }), ballIM = new THREE.InstancedMesh(ballG, ballM, BALLS); ballIM.frustumCulled = false; scene.add(ballIM);
    const BCOL = [0xff5a5a, 0xffd23f, 0x4cc65a, 0x3d8bff, 0xff7fb5, 0x9a5cf0];
    for (let i = 0; i < STAINS; i++) { stain.setColorAt(i, new THREE.Color(1, 1, 1)); hide(stain, i); } for (let i = 0; i < BALLS; i++) { ballIM.setColorAt(i, new THREE.Color(BCOL[i % 6])); hide(ballIM, i); }
    stain.instanceColor.needsUpdate = ballIM.instanceColor.needsUpdate = true; stain.instanceMatrix.needsUpdate = ballIM.instanceMatrix.needsUpdate = true;
    // ruta de aparición: un nodo del borde de la cuadrícula de calles
    const nodes = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (i === 0 || i === 4 || j === 0 || j === 4) nodes.push([i, j]);
    const far = nodes.filter(([i, j]) => { const d = Math.hypot(GRID[i] - player.x, GRID[j] - player.z); return d > 30 && d < 150; });
    const [si, sj] = pick(far.length ? far : nodes), SPAWN = { x: GRID[si], z: GRID[sj] };
    const speed = easy ? 1.6 : 2.8 + .25 * vd, hitR = easy ? 2.3 : Math.max(1.1, 1.5 - .07 * vd), cone = easy ? .55 : Math.min(.93, .84 + .02 * vd), homeK = easy ? 5 : Math.max(.8, 2.2 - .25 * vd), spawnEvery = easy ? 3.5 : Math.max(1.2, 2.2 - .2 * vd);
    const vs = Array.from({ length: N }, (_, k) => ({ k, st: 'wait', x: SPAWN.x, z: SPAWN.z, i: si, j: sj, pi: -1, pj: -1, ti: si, tj: sj, ph: rnd(0, 6.28), lane: (k % 2 ? 1 : -1) * rnd(.8, 1.8), kx: 0, kz: 0, cool: 0, t: 0, yaw: 0, sc: 0, col: VCOL[k % 3], stT: rnd(1, 2.5), hy: 0 }));
    const stains = Array.from({ length: STAINS }, () => ({ owner: -1 })); let stainI = 0;
    const balls = Array.from({ length: BALLS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tg: null })); let ballI = 0;
    const ev = { n: 0, total: N, done: false, dur: rnd(180, 240), spawned: 0, spT: .3, firing: false, cd: 0, shots: 0 };
    const eyeY = () => { const r = getRide?.(); return player.y + (r ? ({ moto: 1.9, jeep: 2.1, heli: 2.4, boat: 2.0 }[r] || 2) : 1.45); };
    const tgY = v => GY1 + 1.2 + v.hy;
    function nextNode(v) {
      const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [v.i + a, v.j + b]).filter(([a, b]) => a >= 0 && a <= 4 && b >= 0 && b <= 4 && !(a === v.pi && b === v.pj));
      if (!c.length) return [v.pi, v.pj];
      if (Math.random() < .45) { c.sort((p, q) => Math.hypot(GRID[p[0]] - player.x, GRID[p[1]] - player.z) - Math.hypot(GRID[q[0]] - player.x, GRID[q[1]] - player.z)); return c[0]; }
      return pick(c);
    }
    function fire(target) { // una pelota desde Ian (o su vehículo) hacia donde mira la cámara
      const b = balls[ballI]; ballI = (ballI + 1) % BALLS;
      const ox = player.x, oy = eyeY(), oz = player.z;
      camera.getWorldDirection(v3); const ax = camera.position.x + v3.x * 34, ay = camera.position.y + v3.y * 34, az = camera.position.z + v3.z * 34;
      let dx = ax - ox, dy = ay - oy, dz = az - oz; const L = Math.hypot(dx, dy, dz) || 1, S = 25;
      if (target) { dx = target.x - ox; dy = tgY(target) - oy; dz = target.z - oz; }
      const L2 = Math.hypot(dx, dy, dz) || 1;
      Object.assign(b, { on: true, x: ox - Math.sin(player.yaw) * .6, y: oy, z: oz - Math.cos(player.yaw) * .6, vx: dx / L2 * S, vy: dy / L2 * S + (target ? 1 : 3), vz: dz / L2 * S, t: 0, tg: target || null }); void L;
      ev.shots++; sfx('bubble');
    }
    function hit(v) {
      if (v.st !== 'alive') return; v.st = 'inflate'; v.t = 0; sfx('boing');
    }
    function finishPop(v, time) {
      v.st = 'gone'; ev.n++; hide(body, v.k); hide(face, v.k); body.instanceMatrix.needsUpdate = face.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < STAINS; i++) if (stains[i].owner === v.k) { stains[i].owner = -1; hide(stain, i); } stain.instanceMatrix.needsUpdate = true;
      sfx('pop'); sfx('giggle'); say('', { key: 'virus', gap: 2500, line: ['virus', Math.random() < .5 ? 'pillado' : 'risa'] }); burst(v.x, GY1 + 1.6, v.z, v.col); burst(v.x, GY1 + 2.4, v.z, 0xffe14d);
      puff(v.x, GY1 + 2 + v.hy, v.z, ['#ff5a5a', '#ffd23f', '#4cc65a', '#3d8bff', '#ff7fb5', '#9a5cf0', '#fff'], '🪙⭐'); life.give(1);
      if (ev.n >= ev.total) { ev.done = true; life.give(12 + 3 * vd, 2); life.celebrate(12 + 3 * vd, 2); life.tally?.('virusWins'); }
    }
    // botón del cañón: grande, a la izquierda de "poner"; mantener = ráfaga suave
    const btn = mk('button', 'position:absolute;right:196px;bottom:196px;width:124px;height:124px;border-radius:50%;border:5px solid rgba(255,255,255,.92);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(#ffd0d0,#ff7d7d);box-shadow:0 8px 0 #c94a4a,0 12px 20px rgba(0,0,0,.25);-webkit-tap-highlight-color:transparent', '<span style="font-size:76px;line-height:1;pointer-events:none">🎯</span>');
    btn.setAttribute('aria-label', 'Cañón'); host.append(btn);
    const lay = () => { const port = host.clientHeight > host.clientWidth; btn.style.right = port ? '50px' : '196px'; btn.style.bottom = port ? '574px' : '196px'; }; // vertical: columna derecha, sobre el botón de vehículo
    lay(); window.addEventListener('resize', lay);
    const on = e => { e.preventDefault(); e.stopPropagation(); btn.setPointerCapture?.(e.pointerId); ev.firing = true; btn.style.transform = 'translateY(6px)'; if (ev.cd <= 0) { fire(null); ev.cd = .26; } };
    const off = () => { ev.firing = false; btn.style.transform = ''; };
    btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
    const onTap = e => { // tocar un virus en pantalla dispara hacia él
      if (e.target.closest?.('button') || ev.cd > 0) return; const r = host.getBoundingClientRect(); let bv = null, bd = 100;
      for (const v of vs) { if (v.st !== 'alive') continue; const p = screenOf(v.x, tgY(v), v.z); if (!p) continue; const d = Math.hypot(p.x + r.left - e.clientX, p.y + r.top - e.clientY); if (d < bd && Math.hypot(v.x - player.x, v.z - player.z) < 70) { bd = d; bv = v; } }
      if (bv) { fire(bv); ev.cd = .25; }
    };
    host.addEventListener('pointerdown', onTap, true);
    function nearest(any) { let b = null, bd = 1e9; for (const v of vs) if (v.st === 'alive') { const d = Math.hypot(v.x - player.x, v.z - player.z); if (d < bd) { bd = d; b = v; } } return any ? b : b; }
    Object.assign(ev, {
      update(dt, time) {
        // aparición escalonada por el borde
        if (ev.spawned < N && !ev.byeing) { ev.spT -= dt; if (ev.spT <= 0) { ev.spT = spawnEvery; const v = vs[ev.spawned++]; v.st = 'alive'; v.x = SPAWN.x; v.z = SPAWN.z; [v.ti, v.tj] = nextNode(v); sfx('boing'); } }
        ev.cd -= dt; if (ev.firing && ev.cd <= 0) { fire(null); ev.cd = .26; }
        for (const v of vs) {
          if (v.st === 'wait' || v.st === 'gone') continue;
          const hop = Math.abs(Math.sin(time * 3.3 + v.ph)); v.hy = hop * 1.3; const land = Math.pow(1 - hop, 5);
          if (v.st === 'alive') {
            v.sc = Math.min(1, v.sc + dt * 2.2);
            const tx = GRID[v.ti] + v.lane, tz = GRID[v.tj] + v.lane, dx = tx - v.x, dz = tz - v.z, dd = Math.hypot(dx, dz);
            if (dd < .7) { v.pi = v.i; v.pj = v.j; v.i = v.ti; v.j = v.tj; [v.ti, v.tj] = nextNode(v); } else { const m = Math.min(dd, speed * dt * (.4 + hop)); v.x += dx / dd * m; v.z += dz / dd * m; }
            v.yaw = Math.atan2(player.x - v.x, player.z - v.z); // miran a Ian
            v.x += v.kx * dt; v.z += v.kz * dt; const dec = Math.exp(-3.5 * dt); v.kx *= dec; v.kz *= dec; v.cool -= dt;
            v.stT -= dt; if (v.stT <= 0 && land > .5) { v.stT = rnd(2.2, 3.5); const i = stainI; stainI = (stainI + 1) % STAINS; stains[i].owner = v.k; stain.setColorAt(i, new THREE.Color(v.col)); stain.instanceColor.needsUpdate = true; put(stain, i, v.x + rnd(-.4, .4), GY1 + .04, v.z + rnd(-.4, .4), rnd(1, 1.5), rnd(0, 6.28)); stain.instanceMatrix.needsUpdate = true; }
            const dp = Math.hypot(v.x - player.x, v.z - player.z); // si tocan a Ian: rebotan y se ríen
            if (dp < 2.4 && Math.abs(player.y - GY1) < 5 && v.cool <= 0 && dp > .01) { v.cool = 1.2; v.kx = (v.x - player.x) / dp * 9; v.kz = (v.z - player.z) / dp * 9; v.ph = -time * 3.3 + Math.PI / 2; sfx('giggle'); }
          } else if (v.st === 'bye') { // despedida: botan y se encogen con una risita
            v.t += dt; const e = Math.min(1, v.t / .95); v.sc = Math.max(.001, 1 - e * e); v.hy = hop * 1.8 * (1 - e * .4); if (v.t >= .95) { v.st = 'gone'; hide(body, v.k); hide(face, v.k); for (let i = 0; i < STAINS; i++) if (stains[i].owner === v.k) { stains[i].owner = -1; hide(stain, i); } stain.instanceMatrix.needsUpdate = true; continue; }
          } else { // se infla (boing) y explota
            v.t += dt; const e = Math.min(1, v.t / .5); v.sc = 1 + .75 * e * e + Math.sin(e * 25) * .06 * e; if (v.t >= .5) { finishPop(v, time); continue; }
          }
          const sq = 1 - .3 * land + (v.st === 'inflate' ? 0 : 0), s = 1.2 * v.sc * (v.st === 'alive' ? 1 : 1);
          put(body, v.k, v.x, GY1 + v.hy * (v.st === 'alive' ? 1 : .2), v.z, s * (1 + .12 * land), v.yaw, 0, s * sq); put(face, v.k, v.x, GY1 + v.hy * (v.st === 'alive' ? 1 : .2), v.z, s * (1 + .12 * land), v.yaw, 0, s * sq);
        }
        body.instanceMatrix.needsUpdate = face.instanceMatrix.needsUpdate = true;
        // pelotas: arco, rebote y puntería generosa hacia el virus más cercano delante
        for (let bi = 0; bi < BALLS; bi++) {
          const b = balls[bi]; if (!b.on) continue; b.t += dt;
          let tg = b.tg && b.tg.st === 'alive' ? b.tg : null, hv = false;
          const sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
          if (!tg) { let bd = 1e9; for (const v of vs) { if (v.st !== 'alive') continue; const dx = v.x - b.x, dy = tgY(v) - b.y, dz = v.z - b.z, d = Math.hypot(dx, dy, dz); if (d < 1 || d > 44) continue; if ((dx * b.vx + dy * b.vy + dz * b.vz) / (d * sp) < cone) continue; if (d < bd) { bd = d; tg = v; } } }
          if (tg) { const dx = tg.x - b.x, dy = tgY(tg) - b.y, dz = tg.z - b.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, homeK * dt); b.vx += (dx / d * sp - b.vx) * k; b.vy += (dy / d * sp - b.vy) * k; b.vz += (dz / d * sp - b.vz) * k; hv = true; }
          if (!hv) b.vy -= 9 * dt;
          let nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt;
          const sol = (x, y, z) => world.solidAt(Math.floor(x), Math.floor(y), Math.floor(z)); // rebote por ejes
          if (sol(b.x, ny + (b.vy < 0 ? -.3 : .3), b.z)) { b.vy = -b.vy * .6; ny = b.y; b.vx *= .9; b.vz *= .9; if (Math.abs(b.vy) < 1.5) b.vy = 2.5; }
          if (sol(nx, ny, b.z)) { b.vx = -b.vx * .6; nx = b.x; }
          if (sol(nx, ny, nz)) { b.vz = -b.vz * .6; nz = b.z; }
          b.x = nx; b.y = ny; b.z = nz;
          for (const v of vs) if (v.st === 'alive' && Math.hypot(v.x - b.x, tgY(v) - b.y, v.z - b.z) < hitR) { hit(v); b.t = 99; break; }
          if (b.t > 3.4 || b.y < 5) { b.on = false; hide(ballIM, bi); } else put(ballIM, bi, b.x, b.y, b.z, b.t > 2.8 ? Math.max(.1, (3.4 - b.t) / .6) : 1);
        }
        ballIM.instanceMatrix.needsUpdate = true;
      },
      bye() { ev.byeing = true; ev.firing = false; let any = false; for (const v of vs) { if (v.st === 'alive') { v.st = 'bye'; v.t = rnd(0, .15); any = true; } else if (v.st === 'wait') v.st = 'gone'; } if (any) sfx('giggle'); },
      target() { const v = nearest(); return v ? { x: v.x, y: GY1 + 3, z: v.z, icon: '🦠' } : (ev.spawned < N ? { x: SPAWN.x, y: GY1 + 3, z: SPAWN.z, icon: '🦠' } : null); },
      marks: () => vs.filter(v => v.st === 'alive').map(v => ({ x: v.x, z: v.z, icon: '🦠', s: 46, ring: '#7ad04a' })),
      prog: () => ({ n: ev.n, total: N }),
      cleanup() {
        host.removeEventListener('pointerdown', onTap, true); window.removeEventListener('resize', lay); btn.remove(); for (const m of [body, face, stain, ballIM]) dropIM(m);
        for (const g of [bodyG, faceG, stainG, ballG]) g.dispose(); stainM.dispose(); ballM.dispose();
      },
      debug: { vs, balls, stains, spawn: SPAWN, btn, nearest, fire, hit, stainCount: () => stains.filter(s => s.owner >= 0).length, ballsOn: () => balls.filter(b => b.on).length,
        face(v) { v = v || nearest(); if (!v) return; const dx = v.x - player.x, dz = v.z - player.z, dy = tgY(v) - eyeY(); player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
        popAll() { for (const v of vs) { if (v.st === 'wait') { v.st = 'alive'; ev.spawned++; } if (v.st === 'alive') hit(v); } } },
    });
    return ev;
  };

  // ---- 🚛 camión de piedras volcado + excavadora (V-5): fase 1 ir a la excavadora 🚜, fase 2 montarla y recoger las piedras, fase 3 el camión se endereza ----
  BUILD.camion = () => {
    const P = (g, x, y, z, c, o) => part(g, x, y, z, c, o);
    // sitio: una calle a 25-60 bloques de Ian (lejos de los cruces y de la parcela); las piedras caen detrás del camión, a lo largo de la calle
    let T = null;
    for (let k = 0; k < 300 && !T; k++) {
      const axisX = Math.random() < .5, c = 4 + 48 * irnd(0, 3) + rnd(-1, 1), t = rnd(20, 180), dir = Math.random() < .5 ? 1 : -1, o = (((t - 4) % 48) + 48) % 48;
      if (dir > 0 ? (o < 12 || o > 24) : (o < 24 || o > 36)) continue;
      const x = axisX ? t : c, z = axisX ? c : t, d = Math.hypot(x - player.x, z - player.z);
      if (d < 25 || d > 60 || (x > 100 && x < 138 && z > 100 && z < 138)) continue;
      T = { x, z, dx: axisX ? dir : 0, dz: axisX ? 0 : dir };
    }
    if (!T) T = { x: 52 + rnd(-1, 1), z: 60, dx: 0, dz: 1 };
    T.yaw = Math.atan2(-T.dx, -T.dz); // el morro mira contra las piedras; la caja volcada está del lado de las piedras
    T.y = GY1; const px = -T.dz, pz = T.dx; // lado
    // camión de carga: chasis, caja naranja con raya, cabina azul, ruedas. Eje de giro en el borde x = +1.4 (por ahí se apoya tumbado)
    const geo = merge([
      P(BOX, 0, .75, 0, 0x4a4a5c, { sx: 2.3, sy: .4, sz: 6.4 }),                       // chasis
      P(BOX, 0, 2.15, -1.3, 0xff8a1f, { sx: 2.7, sy: 2.0, sz: 4.2 }),                  // caja
      P(BOX, 0, 2.15, -1.3, 0xfff3c4, { sx: 2.74, sy: .35, sz: 3.6 }),                 // raya
      P(BOX, 0, 3.3, -1.3, 0xd96a00, { sx: 2.9, sy: .22, sz: 4.4 }),                   // borde de arriba
      P(BOX, 0, 1.95, 2.15, 0x3d8bff, { sx: 2.6, sy: 2.0, sz: 2.0 }),                  // cabina
      P(BOX, 0, 2.55, 3.17, 0xcdeeff, { sx: 2.1, sy: .95, sz: .1 }),                   // parabrisas
      P(BOX, 0, 3.05, 2.15, 0x2a62c4, { sx: 2.7, sy: .18, sz: 2.2 }),                  // techo cabina
      P(BOX, 0, .55, 3.2, 0xd9dee6, { sx: 2.6, sy: .3, sz: .35 }),                     // paragolpes
      P(SPH, -.85, 1.2, 3.25, 0xfff3a0, { sx: .25, sy: .25, sz: .2 }), P(SPH, .85, 1.2, 3.25, 0xfff3a0, { sx: .25, sy: .25, sz: .2 }), // faros
      P(BOX, 0, 3.4, 2.15, 0xffd23f, { sx: .9, sy: .22, sz: .35 }),                    // luz de aviso
      ...[[-1.3, 2.3], [1.3, 2.3], [-1.3, 0], [1.3, 0], [-1.3, -2.5], [1.3, -2.5]].map(([x, z]) => P(CYL, x, .62, z, 0x2c2f38, { sx: .62, sy: .3, sz: .62, rz: Math.PI / 2 })),
      ...[[-1.55, 2.3], [1.55, 2.3], [-1.55, 0], [1.55, 0], [-1.55, -2.5], [1.55, -2.5]].map(([x, z]) => P(CYL, x, .62, z, 0xd9dee6, { sx: .3, sy: .05, sz: .3, rz: Math.PI / 2 })), // tapacubos
    ]);
    const grp = new THREE.Group(), pivot = new THREE.Group(), mesh = new THREE.Mesh(geo, MAT); mesh.frustumCulled = false; mesh.position.x = -1.4; pivot.add(mesh); grp.add(pivot); grp.rotation.y = T.yaw; grp.position.set(T.x, GY1, T.z); scene.add(grp);
    // el eje de giro se aleja del centro mientras se endereza para que el camión quede en su sitio
    const setAngle = a => { pivot.rotation.z = -Math.PI / 2 * a; pivot.position.x = -1.6 + 3 * (1 - a); }; // a = 1 tumbado, 0 de pie
    setAngle(1);
    // piedras: 8 trozos grises en un montón sobre la calle detrás del camión (mallas, no bloques: el mundo no cambia)
    const rockG = merge([part(new THREE.DodecahedronGeometry(1, 0), 0, 0, 0, 0xffffff)]), RN = 8, rims = instanced(rockG, RN), GREYS = [0x8a8f98, 0x9aa0a8, 0x777c85, 0xa8aeb6];
    const rocks = [];
    for (let i = 0; i < RN; i++) {
      const along = 4.8 + (i % 4) * 1.9 + rnd(-.6, .6), side = (Math.floor(i / 4) ? 1 : -1) * rnd(.5, 2.7), s = rnd(.62, 1.05);
      const r = { i, x: T.x + T.dx * along + px * side, z: T.z + T.dz * along + pz * side, s, sy: s * rnd(.65, .85), ry: rnd(0, 6.28), rz: rnd(-.25, .25), st: 'idle', t: 0 };
      r.y = GY1 + r.sy * .75; rocks.push(r); rims.setColorAt(i, new THREE.Color(GREYS[i % 4])); put(rims, i, r.x, r.y, r.z, r.s, r.ry, r.rz, r.sy);
    }
    if (rims.instanceColor) rims.instanceColor.needsUpdate = true; rims.instanceMatrix.needsUpdate = true;
    const mid = { x: T.x + T.dx * 8.5, z: T.z + T.dz * 8.5 };
    // excavadora: aparcada en una calle a 10-20 bloques del camión, mirando hacia él
    let Dg = null;
    for (let k = 0; k < 300 && !Dg; k++) {
      const p = streetPt(), d = Math.hypot(p[0] - T.x, p[1] - T.z);
      if (d < 10 || d > 20 || (p[0] - T.x) * T.dx + (p[1] - T.z) * T.dz < 6 || (p[0] > 100 && p[0] < 138 && p[1] > 100 && p[1] < 138) || rocks.some(r => Math.hypot(r.x - p[0], r.z - p[1]) < 5)) continue;
      Dg = { x: p[0], z: p[1] };
    }
    if (!Dg) Dg = { x: T.x + T.dx * 15 + T.dz * 3, z: T.z + T.dz * 15 - T.dx * 3 };
    const dgYaw = Math.atan2(-(T.x - Dg.x), -(T.z - Dg.z));
    digger?.show(Dg.x, GY1, Dg.z, dgYaw);
    const beacons = beaconSet(2, 0xffd23f);
    const head = sprite('🚛🪨❗', 2.6, { depthTest: false }), dgHead = sprite('🚜', 2.2, { depthTest: false });
    const sprSet = (s, e) => { const k = e + 'T'; let m = spriteMats.get(k); if (!m) { m = new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, fog: false, depthTest: false, depthWrite: false }); spriteMats.set(k, m); } s.material = m; s.scale.set(2.6 * emojiTex(e).image.width / 128, 2.6, 1); };
    const ev = { n: 0, total: RN, done: false, phase: 1, dur: 1500, cd: 0, rt: 0, righting: false, bye: null };
    const Bk = { x: 0, z: 0 };
    const left = () => rocks.filter(r => r.st !== 'gone').length;
    const dgNow = () => (digger ? digger.v : Dg);
    function take(r) { // la pala empieza a recoger una piedra
      r.st = 'lift'; r.t = 0; r.fx = r.x; r.fy = r.y; r.fz = r.z; digger.v.scoop(); sfx('place');
    }
    function gone(r) { r.st = 'gone'; hide(rims, r.i); rims.instanceMatrix.needsUpdate = true; ev.n++; sfx('break'); burst(r.x, GY1 + 1, r.z, 0xa8aeb6); burst(r.x + .5, GY1 + 1.5, r.z, 0xd9dee6); }
    function finish() {
      if (ev.done) return; ev.done = true; ev.phase = 3; ev.righting = true; ev.rt = 0; sprSet(head, '🚛😄');
    }
    function celebrate() { sfx('ok'); sfx('star'); sfx('honk'); puff(T.x, GY1 + 3, T.z, COLS, '😄'); life.give(irnd(12, 18), 1); life.celebrate(14, 1); burst(T.x, GY1 + .5, T.z, 0xd9dee6); }
    let paid = false;
    Object.assign(ev, {
      update(dt, time) {
        const dv = dgNow(), mounted = digger?.riding;
        if (ev.phase === 1 && mounted) { ev.phase = 2; sfx('ok'); }
        // fase 2: con la excavadora, las piedras a menos de 3,5 bloques de la pala se recogen solas (una cada ~0,6 s)
        if (digger && mounted && ev.phase === 2) {
          digger.v.bucket(Bk); ev.cd -= dt;
          if (ev.cd <= 0 && !digger.v.scooping()) {
            let b = null, bd = 3.5; for (const r of rocks) if (r.st === 'idle') { const d = Math.min(Math.hypot(r.x - Bk.x, r.z - Bk.z), Math.hypot(r.x - dv.x, r.z - dv.z) + 1.1); if (d < bd) { bd = d; b = r; } } // también las que quedan bajo o junto al cuerpo
            if (b) { take(b); ev.cd = .6; }
          }
        }
        // el camión tumbado es sólido para la excavadora: la empuja suave hacia fuera (nada hace daño)
        if (mounted) {
          const rx = dv.x - T.x, rz = dv.z - T.z, al = rx * T.dx + rz * T.dz, sd = rx * -T.dz + rz * T.dx, HA = 3.6 + 1.3, HS = 1.6 + 1.1;
          if (Math.abs(al) < HA && Math.abs(sd) < HS) { const pa = HA - Math.abs(al), ps = HS - Math.abs(sd), k = Math.min(1, dt * 8); if (pa < ps) nudge(T.dx * Math.sign(al) * pa * k, T.dz * Math.sign(al) * pa * k); else nudge(-T.dz * Math.sign(sd) * ps * k, T.dx * Math.sign(sd) * ps * k); }
        }
        for (const r of rocks) if (r.st === 'lift') {
          r.t += dt; const p = Math.min(1, r.t / .7);
          digger.v.bucket(Bk); const up = Math.min(1, p / .5), e = up * up * (3 - 2 * up);
          const x = r.fx + (Bk.x - r.fx) * e, z = r.fz + (Bk.z - r.fz) * e, y = r.fy + (GY1 + 1.2 - r.fy) * e + Math.sin(Math.PI * p) * 1.6 + Math.max(0, p - .5) * 1.4, k = p < .6 ? 1 : Math.max(.05, 1 - (p - .6) / .4);
          r.x = x; r.z = z; put(rims, r.i, x, y, z, r.s * k, r.ry + p * 6, r.rz, r.sy * k); rims.instanceMatrix.needsUpdate = true;
          if (p >= 1) gone(r);
        }
        if (!ev.done && ev.phase === 2 && left() === 0) finish();
        // el camión se endereza con un botecito; luego el conductor saluda
        if (ev.righting) {
          ev.rt += dt; const p = Math.min(1, ev.rt / 2.2), a = 1 - p * p * (3 - 2 * p), over = p > .85 ? Math.sin((p - .85) / .15 * Math.PI) * .06 : 0;
          setAngle(Math.max(0, a - over)); if (p >= 1 && !paid) { paid = true; ev.righting = false; setAngle(0); celebrate(); }
        }
        // avisos: columna de luz en el camión; en la excavadora mientras nadie la ha montado
        beacons.set(0, T.x, GY1, T.z, !ev.done, time, 1);
        beacons.set(1, dv.x, GY1, dv.z, ev.phase === 1 && !mounted && digger?.visible, time, .8, .8);
        head.position.set(T.x, GY1 + 5.6 + Math.sin(time * 2.4) * .25, T.z);
        dgHead.visible = ev.phase === 1 && !mounted && !!digger?.visible; if (dgHead.visible) dgHead.position.set(dv.x, GY1 + 6 + Math.abs(Math.sin(time * 3)) * .5, dv.z);
      },
      target() {
        const dv = dgNow(); if (!digger?.riding) return ev.phase === 3 ? null : { x: dv.x, y: GY1 + 3, z: dv.z, icon: '🚜' };
        let b = null, bd = 1e9; for (const r of rocks) if (r.st === 'idle') { const d = Math.hypot(r.x - player.x, r.z - player.z); if (d < bd) { bd = d; b = r; } }
        return b ? { x: b.x, y: GY1 + 2, z: b.z, icon: '🪨' } : { x: T.x, y: GY1 + 3, z: T.z, icon: '🚛' };
      },
      marks() { const o = [{ x: T.x, z: T.z, icon: '🚛', badge: ev.done ? '😄' : '❗', ring: '#ffc61a' }]; if (!ev.done && left() > 0) o.push({ x: mid.x, z: mid.z, icon: '🪨', s: 66, ring: '#a8aeb6' }); return o; },
      prog: () => ({ n: ev.n, total: RN, extra: ev.phase === 1 ? '🚜' : ev.phase === 2 ? '🪨' : '' }),
      cleanup() {
        if (digger?.visible) { const dv = digger.v; burst(dv.x, GY1 + 1, dv.z, 0xffc61a); digger.hide(); }
        scene.remove(grp); geo.dispose(); dropIM(rims); rockG.dispose(); beacons.dispose(); dropSprite(head); dropSprite(dgHead);
      },
      debug: {
        truck: T, rocks, digger: Dg, get phase() { return ev.phase; }, get rocksLeft() { return left(); }, get angle() { return pivot.rotation.z; }, get paid() { return paid; },
        toDigger() { const dv = dgNow(); player.x = dv.x + 3.2; player.z = dv.z; player.y = GY1 + .01; },
        mount() { digger?.mount(); },
        clearAll() { for (const r of rocks) if (r.st !== 'gone') { r.st = 'lift'; gone(r); } if (ev.phase !== 3) finish(); },
      },
    });
    return ev;
  };

  // ---- V-10: eventos por zonas (zoneevents.js) ----
  const ZE = createZoneEvents({ scene, world, camera, player, host, life, save, sfx, say, mk, anim, puff, burst, sprite, dropSprite, retex, beaconSet, instanced, put, hide, dropIM, surfY, riding, screenOf, rnd, irnd, pick, COLS, GY1, easy, getRide, farm, tp, prize, boat });
  Object.assign(BUILD, ZE.BUILD);

  // ======================================================================== planificador ========================================================================
  function start(id) {
    if (E || dead) return false; const def = EVENTS.find(e => e.id === id); if (!def) return false;
    const ev = BUILD[id](); E = { def, ev, t: 0, dur: ev.dur || rnd(120, 240), lingerT: 0 }; lastId = id; chipKey = '';
    chip.style.display = 'flex'; banner(def); sfx('event'); life.quietT = 0; life.hideArrow = true; paintChip(def, 0, ev.prog().total, ''); return true;
  }
  function stop(quiet = true) {
    if (!E) return; E.ev.cleanup(); E = null; chip.style.display = 'none'; arrow.hide(); life.hideArrow = false; nextT = rnd(120, 180); life.quietT = 0; if (!quiet) sfx('tap');
  }
  // Elige el siguiente: primero la rareza (60/30/10), luego entre los de esa rareza pesa más la zona donde está Ian (x6; 'any' x2; el resto x1).
  function pickEvent(zone = zoneAt(player.x, player.z), r = Math.random()) {
    const rar = r < .6 ? 'c' : r < .9 ? 'u' : 'r'; let pool = EVENTS.filter(e => e.id !== lastId && e.rar === rar); if (!pool.length) pool = EVENTS.filter(e => e.id !== lastId);
    const w = e => (e.zone === zone ? 6 : e.zone === 'any' ? 2 : 1); let t = Math.random() * pool.reduce((a, e) => a + w(e), 0);
    for (const e of pool) { t -= w(e); if (t <= 0) return e; } return pool[0];
  }
  function update(dt, time, busy) {
    time0 = time; if (busy || dead) return;
    const tdt = dt * life.timeScale;
    if (E) {
      E.t += tdt; E.ev.update(dt, time); const p = E.ev.prog(); paintChip(E.def, p.n, p.total, p.extra);
      aim(E.ev.done || E.ev.byeing ? null : E.ev.target());
      if (E.ev.done) { E.lingerT += dt; if (E.lingerT > 3.5) stop(); }
      else if (E.t > E.dur) { if (E.ev.bye) { if (!E.ev.byeing) E.ev.bye(); E.lingerT += dt; if (E.lingerT > 1.1) stop(false); } else stop(false); }
      return;
    }
    nextT -= tdt;
    if (nextT <= 0 || (life.quietT >= 150 && !life.busy && !life.blocked)) {
      if (life.busy || life.blocked) { nextT = 20; return; } // con una misión o una obra en marcha, se espera
      start(pickEvent().id);
    }
  }
  const api = {
    update, start, stop, EVENTS, pickEvent, zoneAt: () => zoneAt(player.x, player.z),
    marks: () => (E ? E.ev.marks() : []),
    get active() { return !!E; },
    get state() { return E ? { id: E.def.id, t: +E.t.toFixed(1), dur: +E.dur.toFixed(0), n: E.ev.prog().n, total: E.ev.prog().total, done: E.ev.done, carry: E.ev.carry } : null; },
    get ev() { return E?.ev || null; },
    get nextT() { return nextT; }, set nextT(v) { nextT = v; },
    dispose() {
      dead = true; ZE.dispose(); if (E) { E.ev.cleanup(); E = null; } anims.forEach(a => a.cancel()); nodes.forEach(n => n.remove()); arrow.remove();
      for (const s of [...sprites]) dropSprite(s); for (const m of spriteMats.values()) m.dispose(); for (const t of texCache.values()) t.dispose();
      ringG.dispose(); colG.dispose(); ringM.dispose(); colM.dispose(); life.hideArrow = false;
    },
  };
  return api;
}
