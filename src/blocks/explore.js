// V-8 Exploración: 5 lugares por descubrir en el mundo 'city' (el generador los pinta: ver EXPLORE y las funciones de city.js).
//   🚇 túnel de la montaña: la entrada oeste está tapada; al picar el tapón (3 bloques de piedra) y quedar paso → descubierto (dentro, un filón de cristales)
//   🦖 huellas de dinosaurio: un rastro de ~75 bloques de huellas oscuras con borde dorado que acaba en un esqueleto de bloques sobre una losa de obsidiana
//   💧 cascada escondida: una cortina de agua cae por la montaña nevada a un estanque; detrás hay una cueva con un cofre (hay que cruzar el agua)
//   🕳️ cueva secreta: en la cara norte de la montaña del túnel, tapada con 2 bloques de piedra y matorrales; dentro cristales, magma y un cofre
//   🏝️ isla misteriosa: en el mar del oeste (a la barca se llega por el río); un tótem de obsidiana con luz dorada que se ve de lejos
// Descubrir = acercarse al punto del lugar (a pie, nadando o en vehículo). Una sola vez; guardado en save.life.placeIds (se lee con [] por defecto).
// Premio: monedas + ⭐, confeti, tarjeta oscura y dorada con el dibujo del lugar, un bloque nuevo (prizes.js, lista 'places') y sitio en el mapa y en el álbum.
// Sin texto para el niño, sin tiempo, sin fallos: lo que no se descubre simplemente espera.
import * as THREE from '../vendor/three/three.module.js';
import { B, H, CH, ckey } from './world.js';
import { EXPLORE, TUNNEL } from './city.js';

const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const GY = 24;
export const PLACE_TOTAL = 5;
const COLS = ['#ffd23f', '#38e8ff', '#b45cff', '#ff7fb5', '#fff'];

export function createExplore({ scene, world, camera, player, host, life, save, sfx, parts, getRide, guide, prize, tp }) {
  // ---- altura del suelo (del generador, como secrets.js) ----
  const hcache = new Map();
  function chunkTop(cx, cz) {
    const k = ckey(cx, cz); let h = hcache.get(k); if (h) return h;
    const tmp = new Uint8Array(CH); world.gen.fill(tmp, cx, cz); h = new Int16Array(256);
    for (let i = 0; i < 256; i++) { h[i] = -1; for (let y = H - 1; y > 0; y--) { const id = tmp[i | (y << 8)]; if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2 && id !== B.MATORRAL && id !== B.SETITA) { h[i] = y + 1; break; } } }
    hcache.set(k, h); return h;
  }
  const ground = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), h = chunkTop(ix >> 4, iz >> 4)[(ix & 15) | ((iz & 15) << 4)]; return h > 0 ? h : GY + 1; };

  // ---- los 5 lugares ----
  const D = EXPLORE.dino, F = EXPLORE.fall, C = EXPLORE.cave, I = EXPLORE.island;
  const tx0 = TUNNEL.x0 ?? 323;
  const PLACES = [
    { id: 0, key: 'tunnel', icon: '🚇', x: tx0 + 18.5, z: TUNNEL.z + .5, coins: 25, spot: [tx0 - 7, TUNNEL.z + .5] },
    { id: 1, key: 'dino', icon: '🦖', x: D.x + .5, z: D.z + .5, coins: 25, r: 14, spot: [D.trail[0][0], D.trail[0][1]] },
    { id: 2, key: 'fall', icon: '💧', x: F.x + 3.5, z: F.z + .5, coins: 25, r: 3.6, spot: [F.x - 8, F.z + .5] },
    { id: 3, key: 'cave', icon: '🕳️', x: C.x + .5, z: C.z + .5, coins: 30, r: 4.6, spot: [C.x + .5, C.plugZ - 6] },
    { id: 4, key: 'island', icon: '🏝️', x: I.x + .5, z: I.z + .5, coins: 30, r: 9.5, spot: [-113, -52.5] },
  ];
  // ---- guardado ----
  const readIds = () => { const l = save.get().life; return Array.isArray(l?.placeIds) ? l.placeIds.filter(i => Number.isInteger(i) && i >= 0 && i < PLACE_TOTAL) : []; };
  const got = new Set(readIds());
  function saveId(id) {
    got.add(id);
    save.update(st => { const l = st.life && typeof st.life === 'object' ? st.life : (st.life = { v: 1 }); const a = Array.isArray(l.placeIds) ? l.placeIds : (l.placeIds = []); if (!a.includes(id)) a.push(id); });
    save.saveNow?.();
  }

  // ---- dibujos (lienzos) ----
  const texes = [], geos = [], mats = [];
  const own = (g, m) => { if (g) geos.push(g); if (m) mats.push(m); };
  const tex = cv => { const t = new THREE.CanvasTexture(cv); texes.push(t); return t; };
  const cvs = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  function glowTex() { const [c, g] = cvs(64), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return tex(c); }
  function crackTex() { // grietas doradas brillantes sobre fondo transparente
    const [c, g] = cvs(256); g.lineCap = 'round'; g.lineJoin = 'round';
    const crack = (x, y, a, n) => { const pts = [[x, y]]; for (let i = 0; i < n; i++) { a += (rnd() - .5) * 1.1; x += Math.cos(a) * (14 + rnd() * 16); y += Math.sin(a) * (14 + rnd() * 16); pts.push([x, y]); }
      for (const [w, col] of [[7, 'rgba(10,8,20,.7)'], [4, 'rgba(255,170,30,.45)'], [2, '#ffe27a']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
      if (n > 3) crack(pts[2][0], pts[2][1], a + (rnd() > .5 ? 1 : -1), 3); };
    for (const [x, y, a] of [[128, 128, 0], [128, 128, 2.1], [128, 128, 4.2], [128, 128, 1], [128, 128, 5.3]]) crack(x, y, a, 5);
    const r = g.createRadialGradient(128, 128, 4, 128, 128, 70); r.addColorStop(0, 'rgba(255,200,70,.3)'); r.addColorStop(1, 'rgba(255,200,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    return tex(c);
  }
  function hintTex() { // insignia de pico: círculo oscuro con aro dorado y ⛏️
    const [c, g] = cvs(128), r = g.createRadialGradient(64, 64, 6, 64, 64, 58); r.addColorStop(0, '#2a2368'); r.addColorStop(1, '#0a0a1c');
    g.fillStyle = r; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#e0a41a'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,230,140,.8)'; g.beginPath(); g.arc(64, 64, 49, 0, 7); g.stroke();
    g.font = `66px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⛏️', 64, 70); return tex(c);
  }
  function printTex() { // huella de dinosaurio de tres dedos: oscura con borde dorado que brilla
    const [c, g] = cvs(128, 160);
    const shape = () => { g.beginPath(); g.ellipse(64, 112, 27, 31, 0, 0, 7); g.moveTo(28, 54); g.ellipse(30, 56, 10, 25, -.35, 0, 7); g.moveTo(64, 30); g.ellipse(64, 40, 11, 29, 0, 0, 7); g.moveTo(98, 54); g.ellipse(98, 56, 10, 25, .35, 0, 7); };
    for (const [w, col] of [[16, 'rgba(255,170,30,.28)'], [9, 'rgba(255,190,60,.7)'], [4, '#ffe27a']]) { g.lineWidth = w; g.strokeStyle = col; g.lineJoin = 'round'; shape(); g.stroke(); }
    g.fillStyle = '#0b0a16'; shape(); g.fill();
    g.fillStyle = 'rgba(255,215,90,.9)'; for (const [x, y] of [[30, 27], [64, 8], [98, 27]]) { g.beginPath(); g.moveTo(x - 5, y + 8); g.lineTo(x, y - 8); g.lineTo(x + 5, y + 8); g.fill(); }
    return tex(c);
  }
  function streakTex() { // rayas blancas verticales de agua que cae
    const [c, g] = cvs(128, 256); for (let i = 0; i < 26; i++) { const x = rnd() * 128, w = 2 + rnd() * 7, y = rnd() * 256, h = 40 + rnd() * 120, a = .25 + rnd() * .5; const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(235,250,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillRect(x, y - 256, w, h); }
    const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function beamTex() { const [c, g] = cvs(64, 256), r = g.createLinearGradient(0, 256, 0, 0); r.addColorStop(0, 'rgba(255,210,80,.9)'); r.addColorStop(.6, 'rgba(255,200,60,.35)'); r.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = r; const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillRect(0, 0, 64, 256); g.globalCompositeOperation = 'destination-in'; g.fillStyle = h; g.fillRect(0, 0, 64, 256); return tex(c); }
  const emojiCache = new Map();
  function emojiTex(e) { let t = emojiCache.get(e); if (t) return t; const [c, g] = cvs(128); g.font = `96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70); t = tex(c); emojiCache.set(e, t); return t; }

  const group = new THREE.Group(); scene.add(group);
  const gTex = glowTex();
  const glowMat = (col, op = .8) => { const m = new THREE.SpriteMaterial({ map: gTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, fog: false }); own(null, m); return m; };
  const glows = []; // { s, base, ph, k }
  function glow(x, y, z, col, size, op = .7, ph = 0, lim) { const m = glowMat(col, op), s = new THREE.Sprite(m); s.position.set(x, y, z); s.scale.set(size, size, 1); group.add(s); const o = { s, m, op, size, ph, on: true, x, z, lim: lim ?? 100 }; glows.push(o); return o; }

  // ---- huellas (una malla instanciada + su brillo) ----
  const prints = [];
  (function buildTrail() {
    const pts = D.trail, stride = 2.4; let carry = 0, side = 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let d = carry; d < len; d += stride) { const x = ax + dx * d - dz * side * .85, z = az + dz * d + dx * side * .85; prints.push({ x, z, yaw: Math.atan2(-dx, -dz) }); side = -side; carry = d + stride - len; }
    }
  })();
  const pGeo = new THREE.PlaneGeometry(2.1, 2.7); pGeo.rotateX(-Math.PI / 2); own(pGeo);
  const pTex = printTex(), pMat = new THREE.MeshBasicMaterial({ map: pTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: .95 }); own(null, pMat);
  const pGlowMat = new THREE.MeshBasicMaterial({ map: pTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: .2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: 0xc88a1c }); own(null, pGlowMat);
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, prints.length), pGlow = new THREE.InstancedMesh(pGeo, pGlowMat, prints.length);
  { const o = new THREE.Object3D(); prints.forEach((p, i) => { o.position.set(p.x, ground(p.x, p.z) + .06, p.z); o.rotation.set(0, p.yaw, 0); o.scale.setScalar(1); o.updateMatrix(); pMesh.setMatrixAt(i, o.matrix); o.scale.setScalar(1.45); o.updateMatrix(); pGlow.setMatrixAt(i, o.matrix); }); pMesh.instanceMatrix.needsUpdate = pGlow.instanceMatrix.needsUpdate = true; }
  pMesh.frustumCulled = pGlow.frustumCulled = false; pMesh.renderOrder = 3; pGlow.renderOrder = 4; group.add(pMesh, pGlow);
  glow(D.x + 13.5, GY + 10.5, D.z + .5, 0xa07820, 4, .35, 1);

  // ---- pistas de pico (tapón del túnel y de la cueva) ----
  const cMat = new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }); own(null, cMat);
  const cGeo = new THREE.PlaneGeometry(7, 7); own(cGeo);
  const hMat = new THREE.SpriteMaterial({ map: hintTex(), transparent: true, depthWrite: false }); own(null, hMat);
  function hint(x, y, z, decal) { // decal: { x, y, z, ry, s }
    const d = new THREE.Mesh(cGeo, cMat); d.position.set(decal.x, decal.y, decal.z); d.rotation.y = decal.ry; d.scale.setScalar(decal.s); group.add(d);
    const s = new THREE.Sprite(hMat); s.position.set(x, y, z); s.scale.set(1.9, 1.9, 1); s.renderOrder = 6; group.add(s);
    const g = glow(x, y, z, 0xb08020, 2.6, .3, 2); return { d, s, g, y, on: true, x, z };
  }
  const tunHint = hint(tx0 - 2, GY + 8, TUNNEL.z + .5, { x: tx0 - .04, y: GY + 3.5, z: TUNNEL.z + .5, ry: -Math.PI / 2, s: 1 });
  const caveHint = hint(C.x + .5, C.y + 4.4, C.plugZ - 1.6, { x: C.x + .5, y: C.y + 1, z: C.plugZ - .04, ry: Math.PI, s: .6 });
  glow(tx0 + 18.5, GY + 3, TUNNEL.z - 3.4, 0x2090a8, 6, .4, 0); // filón de cristales del túnel

  // ---- cascada: rayas que caen, neblina y cofre detrás ----
  const sTex = streakTex(), sGeo = new THREE.PlaneGeometry(5, 14); own(sGeo);
  const sMat = new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: .55, side: THREE.DoubleSide }); own(null, sMat);
  const streaks = new THREE.Mesh(sGeo, sMat); streaks.position.set(F.x - .04, GY + 7, F.z + .5); streaks.rotation.y = -Math.PI / 2; streaks.renderOrder = 5; group.add(streaks);
  const mist = []; for (let i = 0; i < 6; i++) { const o = glow(F.x - .8 - (i % 3) * .5, GY + 1.2 + (i % 2) * .8, F.z - 1.5 + i * .65, 0xe8fbff, 4.5, .28, i); mist.push(o); }
  glow(F.x + 4.6, GY + 2.8, F.z + .5, 0xa07820, 5, .35, 3); // luz dorada en la cueva de detrás

  // ---- cofres (cascada y cueva): se abren al descubrir el sitio ----
  const chests = [
    { place: 2, x: F.x + 4.5, y: GY + 3.1, z: F.z + .5 },
    { place: 3, x: C.x + .5, y: C.y + 2.6, z: C.z + 3.5 },
  ].map(c => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('🧰'), transparent: true, depthWrite: false })); own(null, sp.material); sp.scale.set(1.9, 1.9, 1); sp.position.set(c.x, c.y, c.z); sp.renderOrder = 5; group.add(sp); const g = glow(c.x, c.y - .2, c.z, 0xa07820, 3.4, .4, c.place); return { ...c, sp, g, t: -1 }; });
  for (const c of chests) if (got.has(c.place)) { c.sp.visible = false; c.g.on = false; }
  // luces de la cueva secreta
  for (const [dx, dz, y, col] of [[-4, -2, 4.5, 0x40e8ff], [4, -2, 3.5, 0x40e8ff], [3, 3, 4.5, 0xb45cff], [-3, 3, 3.5, 0xb45cff], [-5, 0, 1, 0xff7a1a], [5, 0, 1, 0xff7a1a]]) glow(C.x + .5 + dx, C.y + y, C.z + .5 + dz, col, 5, .3, dx);

  // ---- isla: columna de luz dorada ----
  const bTex = beamTex(), bGeo = new THREE.PlaneGeometry(2.6, 34); own(bGeo);
  const bMat = new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .4, side: THREE.DoubleSide, color: 0xd8a640, fog: false }); own(null, bMat);
  const beamTop = GY + 13.5, bm1 = new THREE.Mesh(bGeo, bMat), bm2 = new THREE.Mesh(bGeo, bMat);
  for (const [m, ry] of [[bm1, 0], [bm2, Math.PI / 2]]) { m.position.set(I.x + .5, beamTop + 17, I.z + .5); m.rotation.y = ry; m.renderOrder = 5; group.add(m); }
  glow(I.x + .5, GY + 12, I.z + .5, 0xb08020, 6, .5, 0, 190);

  // ---- tarjeta de lugar descubierto (oscura y dorada) ----
  const nodes = new Set(); let cardOpen = false; const cardQ = [];
  const el = (css, txt) => { const n = document.createElement('div'); n.style.cssText = css; if (txt != null) n.textContent = txt; return n; };
  const anim = (n, kf, o) => { try { return n.animate(kf, { fill: 'forwards', ...o }); } catch { return null; } };
  function showCard(p) {
    if (cardOpen) { cardQ.push(p); return; } cardOpen = true;
    const ov = el('position:absolute;inset:0;z-index:11;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 50%,rgba(8,6,28,.55),rgba(4,3,14,.82));touch-action:none;cursor:pointer'); nodes.add(ov);
    const card = el('position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;padding:22px 46px 20px;border-radius:44px;background:linear-gradient(160deg,#1b1e55,#0b0c26 60%,#05060f);border:7px solid #e0a41a;box-shadow:0 0 0 3px #7a5a12,0 0 50px rgba(255,200,60,.65),inset 0 0 40px rgba(90,110,255,.25);max-width:86%;box-sizing:border-box');
    const top = el('font-size:44px;line-height:1;opacity:.9;filter:drop-shadow(0 0 8px #ffd23f)', '🗺️ ✨');
    const big = el('font-size:170px;line-height:1.05;filter:drop-shadow(0 0 26px rgba(255,210,70,.9))', p.icon);
    const row = el('display:flex;gap:18px;align-items:center;padding:6px 24px;border-radius:40px;background:linear-gradient(#0e1030,#05060f);border:4px solid #e0a41a;font:900 52px/1.2 system-ui,sans-serif;color:#ffd978;text-shadow:0 0 10px rgba(255,200,60,.7)', `🪙 ${p.coins}   ⭐ 1`);
    const dots = el('display:flex;gap:12px;font-size:36px;line-height:1'); for (let i = 0; i < PLACE_TOTAL; i++) dots.append(el(got.has(i) ? 'filter:drop-shadow(0 0 8px #38e8ff)' : 'filter:grayscale(1) brightness(.35)', '💠'));
    card.append(top, big, row, dots); ov.append(card); host.append(ov);
    anim(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    anim(card, [{ transform: 'scale(.3) rotate(-6deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(2deg)', opacity: 1, offset: .55 }, { transform: 'scale(.96)', offset: .8 }, { transform: 'scale(1)', opacity: 1 }], { duration: 700, easing: 'ease-out' });
    anim(big, [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 1500, iterations: 4, easing: 'ease-in-out' });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + Math.random() * .3, d = 160 + Math.random() * 230, s = el(`position:absolute;left:50%;top:50%;width:${5 + Math.random() * 7}px;height:${20 + Math.random() * 28}px;border-radius:6px;background:linear-gradient(${COLS[i % 5]},transparent);pointer-events:none`); ov.append(s); anim(s, [{ transform: `translate(-50%,-50%) rotate(${a + 1.57}rad) translateY(-60px)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${a + 1.57}rad) translateY(${-d}px)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, delay: 250, easing: 'ease-out' }); }
    let done = false;
    const end = () => { if (done) return; done = true; clearTimeout(tm); anim(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }); setTimeout(() => { ov.remove(); nodes.delete(ov); cardOpen = false; const n = cardQ.shift(); if (n) showCard(n); }, 320); };
    const tm = setTimeout(end, 3600); ov.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(); });
    for (const ev of ['touchstart', 'mousedown']) ov.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  }

  // ---- descubrir ----
  let onChange = null;
  function discover(i) {
    const p = PLACES[i]; if (!p || got.has(i)) return false; saveId(i);
    sfx('fanfare'); sfx('star'); setTimeout(() => sfx('coin'), 300);
    for (const c of [0xffd23f, 0x38e8ff, 0xb45cff, 0xffffff]) parts?.burst(Math.floor(player.x), Math.floor(player.y + 1), Math.floor(player.z), c);
    life.give(p.coins, 1); life.celebrate(p.coins, 1); prize?.('places', 'place:' + i);
    showCard(p);
    for (const c of chests) if (c.place === i) c.t = 0;
    if (!guide?.first('place', 'explorar', ['🗺️', '🔍', '✨'])) guide?.tell('conseguido', ['🗺️', p.icon, '🎉']);
    try { onChange?.(); } catch {}
    return true;
  }

  // ---- ¿quedó paso por el tapón del túnel? (3 bloques de piedra x 0..2 del túnel; hace falta aire en 2 de alto) ----
  const tunnelOpen = () => { for (let x = tx0; x <= tx0 + 2; x++) for (let y = GY + 1; y <= GY + 2; y++) if (world.solidAt(x, y, TUNNEL.z)) return false; return true; };
  const cavePlugOpen = () => { for (let z = C.plugZ; z <= C.plugZ + 1; z++) for (let y = C.y; y <= C.y + 1; y++) if (world.solidAt(C.x, y, z)) return false; return true; };
  const hz = (x, z) => Math.hypot(player.x - x, player.z - z);
  function checkAll() {
    if (!got.has(0) && hz(tx0 + 1, TUNNEL.z) < 60 && tunnelOpen()) discover(0);
    if (!got.has(1) && hz(PLACES[1].x, PLACES[1].z) < PLACES[1].r) discover(1);
    if (!got.has(2) && hz(PLACES[2].x, PLACES[2].z) < PLACES[2].r && Math.abs(player.y - 25) < 5) discover(2);
    if (!got.has(3) && hz(PLACES[3].x, PLACES[3].z) < PLACES[3].r && Math.abs(player.y - (C.y + 1)) < 5) discover(3);
    if (!got.has(4) && hz(PLACES[4].x, PLACES[4].z) < PLACES[4].r) discover(4);
  }

  // ---- bucle ----
  let time = 0, ck = 0, dead = false;
  function update(dt) {
    if (dead) return; time += dt; ck -= dt;
    if (ck <= 0) { ck = .25; try { checkAll(); } catch {} }
    const px = player.x, pz = player.z;
    pMat.opacity = .88 + Math.sin(time * 2) * .1; pGlowMat.opacity = .17 + Math.sin(time * 2.4) * .08;
    sTex.offset.y -= dt * 1.1; sMat.opacity = .5 + Math.sin(time * 3) * .08;
        for (const g of glows) { g.s.visible = g.on && Math.hypot(px - g.x, pz - g.z) < g.lim; }
    pMesh.visible = pGlow.visible = Math.hypot(px - D.x, pz - D.z) < 150; streaks.visible = Math.hypot(px - F.x, pz - F.z) < 110; bm1.visible = bm2.visible = Math.hypot(px - I.x, pz - I.z) < 190;
    for (const g of glows) if (g.on) { const k = .8 + Math.sin(time * 2.6 + g.ph) * .2; g.m.opacity = g.op * k; g.s.scale.setScalar(g.size * (.92 + k * .1)); }
    bMat.opacity = .36 + Math.sin(time * 2) * .1;
    for (const [h, open, show] of [[tunHint, got.has(0) || tunnelOpenCache, hz(tunHint.x, tunHint.z) < 70], [caveHint, got.has(3) || caveOpenCache, hz(caveHint.x, caveHint.z) < 70]]) {
      const v = !open && show; h.d.visible = !open; h.s.visible = v; h.g.on = v; if (v) { const b = Math.sin(time * 2.2) * .22; h.s.position.y = h.y + b; h.g.s.position.y = h.y + b; const k = 1.9 + Math.sin(time * 4) * .12; h.s.scale.set(k, k, 1); }
    }
    for (const c of chests) {
      if (c.t < 0) { if (!got.has(c.place)) { const b = Math.sin(time * 2 + c.place) * .12; c.sp.position.y = c.y + b; c.g.s.position.y = c.y + b - .2; } continue; }
      c.t += dt; const k = Math.min(1, c.t / .6), sc = 1.9 + 1.2 * (1 - Math.pow(1 - k, 3)); c.sp.scale.set(sc, sc, 1); c.sp.position.y = c.y + Math.min(1, c.t) * 1.1; c.g.s.position.y = c.sp.position.y;
      if (c.t > 2.4) c.sp.material.opacity = Math.max(0, 1 - (c.t - 2.4) / .5);
      if (c.t > 2.9) { c.sp.visible = false; c.g.on = false; c.t = -1; }
    }
    void px; void pz;
  }
  let tunnelOpenCache = false, caveOpenCache = false;
  const cacheT = setInterval(() => { try { if (hz(tx0 + 1, TUNNEL.z) < 70) tunnelOpenCache = tunnelOpen(); if (hz(C.x, C.plugZ) < 70) caveOpenCache = cavePlugOpen(); } catch {} }, 500);

  // El pico: tras quitar un bloque cerca de los tapones, se mira enseguida.
  function onRemove(x, y, z) { if ((Math.abs(x - tx0) < 6 && Math.abs(z - TUNNEL.z) < 5) || (Math.abs(x - C.x) < 4 && Math.abs(z - C.plugZ) < 4)) { ck = 0; tunnelOpenCache = tunnelOpen(); caveOpenCache = cavePlugOpen(); } }

  const marks = () => PLACES.filter(p => got.has(p.id)).map(p => ({ x: p.x, z: p.z, icon: p.icon, s: 72, ring: '#e0a41a' }));
  const api = {
    update, onRemove, marks, discover, total: PLACE_TOTAL, get count() { return got.size; }, has: id => got.has(id), places: PLACES, sites: PLACES.map(p => ({ icon: p.icon })),
    set onChange(f) { onChange = f; },
    debug: {
      places: PLACES.map(p => ({ id: p.id, key: p.key, icon: p.icon, x: p.x, z: p.z, r: p.r })), get state() { return { got: [...got], tunnelOpen: tunnelOpen(), cavePlugOpen: cavePlugOpen(), prints: prints.length, card: cardOpen }; },
      teleport(i, trigger = false) { const p = PLACES[i]; if (!p) return null; const [x, z] = trigger ? [p.x, p.z] : p.spot; tp?.(x, z); return [x, z]; },
      discover, tunnelOpen, cavePlugOpen, prints, hints: { tunHint, caveHint }, group, glows, bm1, bm2,
    },
    dispose() { dead = true; clearInterval(cacheT); scene.remove(group); for (const n of nodes) n.remove(); nodes.clear(); for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texes) t.dispose(); pMesh.dispose(); pGlow.dispose(); },
  };
  return api;
}
