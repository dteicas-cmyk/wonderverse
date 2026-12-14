// Ciudad viva V-6 (parte 2): secretos por la ciudad, además de las 20 estrellas (stars.js).
//   💎 10 gemas brillantes que flotan sobre el agua (lago, río, puerto) · ⚡ 12 cartas secretas (negras y doradas, con brillo holográfico) que giran en sitios raros
//   🦖 6 huevos de dinosaurio (piedra moteada con grietas naranjas; se agitan, se rompen y sale un bebé) · 💰 5 tesoros enterrados: una ❌ roja en el suelo; se cavan con el pico
//   (build.js llama a secrets.onRemove) y sale un cofre con monedas.
// Internamente los tipos siguen llamándose 'duck' (gema), 'sticker' (carta), 'egg' (huevo): no cambian ids ni campos de guardado.
// Todo se coge al pasar cerca (a pie, nadando o en vehículo), salvo los tesoros. Guardado en save.life: duckIds, stickerIds, eggIds, treasureIds (listas de ids; se leen con valores
// por defecto, así que un guardado antiguo no falla). Lo que no se ha cogido NO sale en el mapa. Fallar nunca quita nada: no hay nada que se pierda ni que corra.
import * as THREE from '../vendor/three/three.module.js';
import { B, H, CH, ckey } from './world.js';

// Los sitios están comprobados con el generador (suelo plano de hierba/tierra/arena sin árboles ni edificios; el agua, a y=24).
export const DUCK_SITES = [[0, 165, -75], [1, 190, -62], [2, 150, -60], [3, 196, -77], [4, 60, -34], [5, -36, -40], [6, -85, -44], [7, 20, -34], [8, 80, 215], [9, 140, 215]];
export const STICKER_SITES = [
  [0, 69, 91, '🦖'], [1, 300, 100, '🚀'], [2, 111, 167, '🦈'], [3, -83, 108, '🐉'], [4, 29, 71, '🏎️'], [5, -61, 149, '🤖'],
  [6, 169, 115, '⚡'], [7, 88, 76, '🌋'], [8, 57, 143, '🛸'], [9, 232, 169, '🦅'], [10, -73, 23, '🐺'], [11, 192, -37, '🏆'],
]; // 0 parque · 1 llanura de las montañas · 2 playa · 3 junto a la cabaña · 4 y 6 y 8 detrás de edificios · 5 bosque · 7 parque · 9 prado · 10 claro de los troncos · 11 muelle del lago
export const EGG_SITES = [
  [0, -60, 60, '🦖'], [1, -36, 186, '🦕'], [2, 315, 17, '🐊'],
  [3, -100, -10, '🦎'], [4, 317, 134, '🐉'], [5, 252, 101, '🐲'],
]; // bosque oeste · bosque sur · cumbre nevada · bosque norte · montaña del mirador · prado
export const TREASURE_SITES = [[0, 95, 95], [1, 124, 160], [2, -50, 30], [3, 228, 142], [4, 170, -28]]; // parque · playa del puerto · claro del bosque · prado · orilla del lago
export const SECRET_TOTAL = { ducks: DUCK_SITES.length, stickers: STICKER_SITES.length, eggs: EGG_SITES.length, treasures: TREASURE_SITES.length };
const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const R = 2.8, R2 = R * R;
const FIELD = { ducks: 'duckIds', stickers: 'stickerIds', eggs: 'eggIds', treasures: 'treasureIds' };
const COLS = ['#ffd23f', '#ff7fb5', '#3d8bff', '#4cc65a', '#fff'];
const GEMS = [0x38e8ff, 0xb45cff, 0x3dff7a, 0xff3b4f, 0xffc933]; // cian, morada, verde, roja, dorada

export function createSecrets({ scene, world, camera, player, host, life, save, sfx, parts, getRide, guide, albumBtn, prize }) {
  // ---- altura del suelo y del agua (del generador, como stars.js) ----
  const hcache = new Map();
  function chunkTop(cx, cz) {
    const k = ckey(cx, cz); let h = hcache.get(k); if (h) return h;
    const tmp = new Uint8Array(CH); world.gen.fill(tmp, cx, cz); h = { y: new Int16Array(256), id: new Uint8Array(256) };
    for (let i = 0; i < 256; i++) { h.y[i] = -1; for (let y = H - 1; y > 0; y--) { const id = tmp[i | (y << 8)]; if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2 && id !== B.MATORRAL && id !== B.SETITA) { h.y[i] = y + 1; h.id[i] = id; break; } } }
    hcache.set(k, h); return h;
  }
  const col = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), c = chunkTop(ix >> 4, iz >> 4), i = (ix & 15) | ((iz & 15) << 4); return [c.y[i], c.id[i]]; };
  const ground = (x, z) => { const [h] = col(x, z); return h > 0 ? h : 24; };
  const water = (x, z) => { const [h, id] = col(x, z); return id === B.WATER ? h : 24; }; // superficie del agua

  // ---- guardado ----
  const readIds = (f, n) => { const l = save.get().life; return Array.isArray(l?.[f]) ? l[f].filter(i => Number.isInteger(i) && i >= 0 && i < n) : []; };
  const got = { ducks: new Set(readIds(FIELD.ducks, SECRET_TOTAL.ducks)), stickers: new Set(readIds(FIELD.stickers, SECRET_TOTAL.stickers)), eggs: new Set(readIds(FIELD.eggs, SECRET_TOTAL.eggs)), treasures: new Set(readIds(FIELD.treasures, SECRET_TOTAL.treasures)) };
  function saveId(kind, id) {
    got[kind].add(id);
    save.update(st => { const l = st.life && typeof st.life === 'object' ? st.life : (st.life = { v: 1 }); const a = Array.isArray(l[FIELD[kind]]) ? l[FIELD[kind]] : (l[FIELD[kind]] = []); if (!a.includes(id)) a.push(id); });
  }

  // ---- dibujos (lienzos) ----
  const texes = [], geos = [], mats = [];
  const tex = cv => { const t = new THREE.CanvasTexture(cv); texes.push(t); return t; };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const emojiCache = new Map();
  function emojiTex(e) {
    let t = emojiCache.get(e); if (t) return t;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    c.font = `96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 64, 70); t = tex(cv); emojiCache.set(e, t); return t;
  }
  function cardTex(e) { // carta secreta: fondo azul noche, borde dorado, destellos y el dibujo
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#0b1230'); g.addColorStop(.55, '#161a4a'); g.addColorStop(1, '#05060f');
    c.fillStyle = g; rr(c, 14, 14, 228, 228, 26); c.fill();
    c.lineWidth = 9; const gg = c.createLinearGradient(0, 0, 256, 256); gg.addColorStop(0, '#fff2a8'); gg.addColorStop(.5, '#e0a41a'); gg.addColorStop(1, '#fff2a8'); c.strokeStyle = gg; rr(c, 14, 14, 228, 228, 26); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,215,90,.55)'; rr(c, 30, 30, 196, 196, 16); c.stroke();
    c.fillStyle = 'rgba(120,200,255,.5)'; for (const [x, y, r] of [[48, 52, 3], [208, 70, 2.5], [60, 206, 2.5], [200, 198, 3.5], [128, 44, 2]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    const rg = c.createRadialGradient(128, 128, 10, 128, 128, 100); rg.addColorStop(0, 'rgba(90,140,255,.55)'); rg.addColorStop(1, 'rgba(90,140,255,0)'); c.fillStyle = rg; c.fillRect(30, 30, 196, 196);
    c.font = `124px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 128, 138); return tex(cv);
  }
  function shimmerTex() { // franjas holográficas en diagonal (se desplazan)
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 256, 0); ['rgba(255,60,200,0)', 'rgba(255,60,200,.7)', 'rgba(60,220,255,.8)', 'rgba(255,240,90,.7)', 'rgba(255,255,255,0)'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
    c.fillStyle = g; c.fillRect(0, 0, 256, 256); const t = tex(cv); t.wrapS = THREE.RepeatWrapping; t.repeat.set(.45, 1); return t;
  }
  function glowTex() { // brillo suave redondo
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.3, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return tex(cv);
  }
  function eggTex() { // huevo de dinosaurio: piedra gris-verde moteada con grietas que brillan naranja
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#5f6b5c'; c.fillRect(0, 0, 256, 256);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { const l = 30 + rnd() * 40; c.fillStyle = `hsl(${70 + rnd() * 60},${8 + rnd() * 20}%,${l}%)`; c.beginPath(); c.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 9, 0, 7); c.fill(); }
    for (let i = 0; i < 12; i++) { c.fillStyle = 'rgba(40,60,35,.55)'; c.beginPath(); c.arc(rnd() * 256, rnd() * 256, 5 + rnd() * 9, 0, 7); c.fill(); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    const crack = (x, y, n) => { const pts = [[x, y]]; for (let i = 0; i < n; i++) { x += (rnd() - .5) * 34; y += 16 + rnd() * 18; pts.push([x, y]); } for (const [w, col, blur] of [[12, 'rgba(255,110,20,.45)', 0], [6, '#ff7a1a', 0], [2.5, '#ffe07a', 0]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke(); } };
    for (const x of [20, 70, 120, 170, 220]) crack(x, 36 + rnd() * 70, 4 + Math.floor(rnd() * 3));
    return tex(cv);
  }
  function xTex() { // ❌ roja grande y plana, con borde blanco
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.lineCap = 'round'; for (const [w, s] of [[62, '#fff'], [40, '#e5251d']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(48, 48); c.lineTo(208, 208); c.moveTo(208, 48); c.lineTo(48, 208); c.stroke(); }
    return tex(cv);
  }

  // ---- mallas ----
  const group = new THREE.Group(); scene.add(group);
  const own = (g, m) => { if (g) geos.push(g); if (m) mats.push(m); };
  // gemas: cristal facetado (octaedro alargado, caras planas con distinto brillo) + resplandor
  const gemGeo = (() => { const top = new THREE.ConeGeometry(.62, .7, 6, 1, true).toNonIndexed(), bot = new THREE.ConeGeometry(.62, 1.15, 6, 1, true).toNonIndexed(); top.translate(0, .35, 0); bot.rotateX(Math.PI); bot.translate(0, -.575, 0);
    const parts2 = [[top, [1, .62, .85, .5, .95, .7]], [bot, [.55, .9, .45, .75, 1, .6]]], pos = [], cl = [];
    for (const [g, ks] of parts2) { const p = g.attributes.position; for (let f = 0; f < p.count; f += 3) { const k = ks[(f / 3) % 6]; for (let j = 0; j < 3; j++) { pos.push(p.getX(f + j), p.getY(f + j), p.getZ(f + j)); cl.push(k, k, k); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.scale(1.05, 1.15, 1.05); return g; })();
  const gemTex = glowTex(), glowMats = GEMS.map(c => new THREE.SpriteMaterial({ map: gemTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .85 }));
  const gemMats = GEMS.map(c => new THREE.MeshBasicMaterial({ color: c, vertexColors: true, side: THREE.DoubleSide }));
  own(gemGeo); for (const m of glowMats) own(null, m); for (const m of gemMats) own(null, m);
  function gemMesh(id) {
    const g = new THREE.Group(), k = id % GEMS.length, c = new THREE.Mesh(gemGeo, gemMats[k]), gl = new THREE.Sprite(glowMats[k]);
    gl.scale.set(3.4, 3.4, 1); g.add(c, gl); g.userData = { core: c, glow: gl }; return g;
  }
  const eggGeo = new THREE.SphereGeometry(.72, 20, 16); own(eggGeo);
  const eggMat = new THREE.MeshBasicMaterial({ map: eggTex() }); own(null, eggMat);
  const eggGlowMat = new THREE.SpriteMaterial({ map: gemTex, color: 0xff7a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 }); own(null, eggGlowMat);
  const rockGeo = new THREE.DodecahedronGeometry(.18, 0), rockMat = new THREE.MeshBasicMaterial({ color: 0x69745f }), rockMat2 = new THREE.MeshBasicMaterial({ color: 0x3f473b }); own(rockGeo, rockMat); own(null, rockMat2);
  const stickGeo = new THREE.PlaneGeometry(2.2, 2.2); own(stickGeo);
  const shimTex = shimmerTex(), shimMat = new THREE.MeshBasicMaterial({ map: shimTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55 }); own(null, shimMat);
  const xGeo = new THREE.PlaneGeometry(2.7, 2.7); xGeo.rotateX(-Math.PI / 2); own(xGeo);
  const xMat = new THREE.MeshBasicMaterial({ map: xTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); own(null, xMat);

  const ducks = DUCK_SITES.map(([id, x, z]) => { const m = gemMesh(id), y = water(x + .5, z + .5) + 1.3; m.scale.setScalar(1.5); group.add(m); return { id, x: x + .5, z: z + .5, y, m, ph: id * 1.7, pop: got.ducks.has(id) ? 1 : 0 }; });
  const stickers = STICKER_SITES.map(([id, x, z, e]) => { const mt = new THREE.MeshBasicMaterial({ map: cardTex(e), transparent: true, side: THREE.DoubleSide, alphaTest: .05 }); own(null, mt); const m = new THREE.Mesh(stickGeo, mt), sh = new THREE.Mesh(stickGeo, shimMat); sh.position.z = .02; sh.scale.set(.88, .88, 1); m.add(sh); group.add(m); return { id, e, x: x + .5, z: z + .5, y: ground(x + .5, z + .5) + 2.1, m, ph: id * .8, pop: got.stickers.has(id) ? 1 : 0 }; });
  const eggs = EGG_SITES.map(([id, x, z, animal]) => { const m = new THREE.Mesh(eggGeo, eggMat), gl = new THREE.Sprite(eggGlowMat), gy = ground(x + .5, z + .5); gl.scale.set(2.6, 2.6, 1); gl.position.y = -.2; m.add(gl); m.scale.set(1.5, 2, 1.5); m.rotation.y = id * 1.3; group.add(m); return { id, animal, x: x + .5, z: z + .5, y: gy + 1.45, gy, m, st: got.eggs.has(id) ? 3 : 0, t: 0 }; });
  const treasures = TREASURE_SITES.map(([id, x, z]) => { const h = ground(x, z), m = new THREE.Mesh(xGeo, xMat); m.position.set(x + .5, h + .04, z + .5); m.renderOrder = 3; group.add(m); return { id, x, z, h, m, open: got.treasures.has(id), warned: false }; });
  for (const d of ducks) d.m.visible = !got.ducks.has(d.id); for (const s of stickers) s.m.visible = !got.stickers.has(s.id);
  for (const e of eggs) e.m.visible = !got.eggs.has(e.id); for (const t of treasures) t.m.visible = !t.open;

  // ---- efectos en pantalla ----
  const v3 = new THREE.Vector3();
  const screen = (x, y, z) => { v3.set(x, y, z).project(camera); if (v3.z > 1) return null; return [(v3.x * .5 + .5) * host.clientWidth, (1 - (v3.y * .5 + .5)) * host.clientHeight]; };
  const mk = css => { const n = document.createElement('div'); n.style.cssText = css + ';position:absolute;pointer-events:none;z-index:9'; host.append(n); return n; };
  const go = (n, kf, o) => { try { n.animate(kf, { fill: 'forwards', ...o }).finished.then(() => n.remove(), () => n.remove()); } catch { n.remove(); } };
  function puff(x, y, z, emoji, cols = COLS) { // confeti pequeño y el dibujo que sube
    const p = screen(x, y, z) || [host.clientWidth / 2, host.clientHeight * .45], [X, Y] = p;
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = 60 + Math.random() * 90; go(mk(`left:${X}px;top:${Y}px;width:12px;height:18px;border-radius:3px;background:${cols[i % cols.length]}`), [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${Math.random() * 600 - 300}deg)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'ease-out' }); }
    if (emoji) { const n = mk(`left:${X}px;top:${Y}px;font-size:90px;line-height:1`); n.textContent = emoji; go(n, [{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 1 }, { transform: 'translate(-50%,-170%) scale(1.3)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-230%) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }); }
    return [X, Y];
  }
  function fly(emoji, from) { // la pegatina vuela hasta el botón del álbum
    try {
      const b = albumBtn?.() || null, r = b?.getBoundingClientRect(), hr = host.getBoundingClientRect(); if (!r || !from) return;
      const n = mk(`left:${from[0]}px;top:${from[1]}px;font-size:80px;line-height:1;background:linear-gradient(135deg,#0b1230,#1b1f5a);border-radius:16px;padding:6px 8px;box-shadow:0 0 18px rgba(255,200,60,.8);border:4px solid #e0a41a`); n.textContent = emoji;
      const tx = r.left - hr.left + r.width / 2 - from[0], ty = r.top - hr.top + r.height / 2 - from[1];
      go(n, [{ transform: 'translate(-50%,-50%) scale(.4) rotate(-10deg)', opacity: 1 }, { transform: 'translate(-50%,-90%) scale(1.15) rotate(8deg)', opacity: 1, offset: .3 }, { transform: `translate(calc(-50% + ${tx}px),calc(-50% + ${ty}px)) scale(.3) rotate(0)`, opacity: .9 }], { duration: 1200, delay: 250, easing: 'ease-in-out' });
      setTimeout(() => { try { b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 400 }); } catch {} }, 1350);
    } catch {}
  }
  let onChange = null;
  const changed = () => { try { onChange?.(); } catch {} };
  const rare = () => Math.random() < .3;

  // ---- coger ----
  const GEMCOLS = ['#38e8ff', '#b45cff', '#3dff7a', '#ff3b4f', '#ffc933', '#fff'];
  function takeDuck(d) {
    if (got.ducks.has(d.id)) return; saveId('ducks', d.id); d.pop = 0; d.taken = true;
    sfx('star'); sfx('coin'); const gc = GEMS[d.id % GEMS.length]; parts?.burst(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z), gc); parts?.burst(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z), 0xffffff);
    puff(d.x, d.y + 1, d.z, '💎', GEMCOLS); life.give(2, 0); prize?.('ducks', 'duck:' + d.id);
    if (!guide?.first('duck', 'primer-patito', ['💎', '🔍', '🔟']) && rare()) guide?.tell('patito', ['💎', '🎉']);
    changed();
  }
  function takeSticker(s) {
    if (got.stickers.has(s.id)) return; saveId('stickers', s.id); s.taken = true; s.pop = 0;
    sfx('star'); sfx('coin'); parts?.burst(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z), 0xffc933);
    const p = puff(s.x, s.y, s.z, null, ['#ffc933', '#38e8ff', '#b45cff', '#fff']); fly(s.e, p); prize?.('stickers', 'sticker:' + s.id);
    if (!guide?.first('sticker', 'primera-pegatina', ['⚡', '➡️', '📖']) && rare()) guide?.tell('pegatina', ['⚡', '😄']);
    changed();
  }
  function takeEgg(e) { if (e.st === 0 && !got.eggs.has(e.id)) { e.st = 1; e.t = 0; sfx('boing'); } } // se agita y se rompe en update()
  const rocks = [];
  function crackEgg(e) {
    saveId('eggs', e.id); e.st = 2; e.t = 0; e.m.visible = false;
    sfx('pop'); sfx('fanfare'); for (const c of [0xff7a1a, 0xffc933, 0x69745f, 0xffffff]) parts?.burst(Math.floor(e.x), Math.floor(e.gy + 1), Math.floor(e.z), c);
    for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(rockGeo, i % 3 ? rockMat : rockMat2), a = Math.random() * 6.28, v = 3 + Math.random() * 3; r.scale.setScalar(.8 + Math.random() * 1.4); r.position.set(e.x, e.gy + 1.4, e.z); scene.add(r); rocks.push({ r, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 4 + Math.random() * 4, t: 0, gy: e.gy }); }
    life.give(5, 0); const p = puff(e.x, e.gy + 1.4, e.z, null, ['#ff7a1a', '#ffc933', '#9aa592', '#fff']); fly(e.animal, p); prize?.('eggs', 'egg:' + e.id);
    e.spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(e.animal), transparent: true, depthWrite: false })); e.spr.scale.set(1.8, 1.8, 1); e.spr.position.set(e.x, e.gy + 1, e.z); e.spr.renderOrder = 5; scene.add(e.spr);
    if (!guide?.first('egg', 'primer-huevo', ['🥚', '🦖']) && rare()) guide?.tell('sorpresa', ['🦖', '😄']);
    changed();
  }
  const chests = [];
  function openTreasure(t) {
    if (t.open) return; t.open = true; saveId('treasures', t.id); t.m.visible = false;
    const x = t.x + .5, y = t.h, z = t.z + .5;
    sfx('fanfare'); sfx('coin'); for (const c of [0xffd23f, 0xffb300, 0xff7fb5, 0xffffff]) parts?.burst(t.x, Math.floor(y + 1), t.z, c);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('🧰'), transparent: true, depthWrite: false })); spr.position.set(x, y + .2, z); spr.scale.set(.1, .1, 1); spr.renderOrder = 5; scene.add(spr);
    chests.push({ spr, x, y, z, t: 0 }); life.give(15, 0); life.celebrate(15, 0); prize?.('treasures', 'treasure:' + t.id);
    if (!guide?.first('treasure', 'primer-tesoro', ['💰', '🎉']) && rare()) guide?.tell('tesoro', ['💰', '😄']);
    changed();
  }
  // El pico (build.js llama aquí tras quitar un bloque): vale el bloque de la X o uno pegado (a 1 de distancia, a su altura o por debajo).
  function onRemove(x, y, z) {
    for (const t of treasures) if (!t.open && Math.abs(x - t.x) <= 1 && Math.abs(z - t.z) <= 1 && y <= t.h - 1 && y >= t.h - 4) { openTreasure(t); return true; }
    return false;
  }

  // ---- bucle ----
  let time = 0, dead = false;
  const D = { duck: 3.1 }, ride = () => !!getRide?.();
  function update(dt) {
    if (dead) return; time += dt;
    const py = player.y + 1, rd = ride(), vy = rd ? 5 : 3.4;
    for (const d of ducks) {
      if (got.ducks.has(d.id)) { if (d.m.visible) { d.pop = Math.min(1, (d.pop || 0) + dt * 2.5); d.m.position.set(d.x, d.y + d.pop * 2.5, d.z); d.m.scale.setScalar(1.5 * (1 + d.pop * .8) * (1 - d.pop)); d.m.rotation.y += dt * 12; if (d.pop >= 1) d.m.visible = false; } continue; }
      const b = Math.sin(time * 1.6 + d.ph); d.m.position.set(d.x, d.y + b * .25, d.z); d.m.rotation.y = time * .9 + d.ph; d.m.userData.glow.material.opacity = .65 + Math.sin(time * 3 + d.ph) * .2; d.m.userData.glow.scale.setScalar(3.2 + Math.sin(time * 3 + d.ph) * .5);
      const dx = d.x - player.x, dz = d.z - player.z; if (dx * dx + dz * dz < D.duck * D.duck && Math.abs(py - d.y) < vy + 1) takeDuck(d);
    }
    shimTex.offset.x = (time * .35) % 1; eggGlowMat.opacity = .45 + Math.sin(time * 3) * .15;
    for (const s of stickers) {
      if (got.stickers.has(s.id)) { if (s.m.visible) { s.pop = Math.min(1, s.pop + dt * 2.2); s.m.position.set(s.x, s.y + s.pop * 2, s.z); s.m.rotation.y += dt * 9; s.m.scale.setScalar(Math.max(.01, 1 - s.pop)); if (s.pop >= 1) s.m.visible = false; } continue; }
      s.m.position.set(s.x, s.y + Math.sin(time * 1.5 + s.ph) * .25, s.z); s.m.rotation.set(0, time * .9 + s.ph, Math.sin(time * .8 + s.ph) * .12);
      const dx = s.x - player.x, dz = s.z - player.z; if (dx * dx + dz * dz < R2 && Math.abs(py - s.y) < (rd ? 5 : 3.2)) takeSticker(s);
    }
    for (const e of eggs) {
      if (e.st === 0) {
        const dx = e.x - player.x, dz = e.z - player.z; e.m.position.set(e.x, e.y, e.z); e.m.rotation.z = Math.sin(time * 2 + e.id) * .03;
        if (dx * dx + dz * dz < R2 && Math.abs(py - e.y) < (rd ? 5 : 3.2)) takeEgg(e);
      } else if (e.st === 1) { // se agita, cada vez más
        e.t += dt; const k = Math.min(1, e.t / 1.1); e.m.position.set(e.x, e.y + Math.abs(Math.sin(e.t * 14)) * .2 * k, e.z); e.m.rotation.z = Math.sin(e.t * 26) * .45 * k; e.m.scale.set(1.5 + k * .3, 2 - k * .2, 1.5 + k * .3); eggGlowMat.opacity = .5 + k * .5;
        if (e.t >= 1.1) crackEgg(e);
      } else if (e.st === 2 && e.spr) { // el animalito sube y se despide
        e.t += dt; const k = Math.min(1, e.t / 1.8); e.spr.position.y = e.gy + 1 + k * 2.2 + Math.sin(e.t * 8) * .1; e.spr.scale.setScalar(1.8 + Math.sin(Math.min(1, e.t / .5) * Math.PI) * .6); e.spr.material.opacity = k < .7 ? 1 : (1 - k) / .3;
        if (k >= 1) { scene.remove(e.spr); e.spr.material.dispose(); e.spr = null; e.st = 3; }
      }
    }
    for (const t of treasures) if (!t.open) {
      const s = 1 + Math.sin(time * 3 + t.id) * .06; t.m.scale.set(s, 1, s);
      const dx = t.x + .5 - player.x, dz = t.z + .5 - player.z; if (!t.warned && dx * dx + dz * dz < 196 && Math.abs(py - t.h - 1) < 8) { t.warned = true; guide?.first('x', 'primera-x', ['❌', '⛏️']); }
    }
    for (let i = rocks.length - 1; i >= 0; i--) { const k = rocks[i]; k.t += dt; k.vy -= 14 * dt; k.r.position.x += k.vx * dt; k.r.position.z += k.vz * dt; k.r.position.y = Math.max(k.gy + .15, k.r.position.y + k.vy * dt); k.r.rotation.x += dt * 8; k.r.rotation.z += dt * 6; if (k.t > 1.4) { k.r.scale.multiplyScalar(1 - dt * 3); } if (k.t > 1.9) { scene.remove(k.r); rocks.splice(i, 1); } }
    for (let i = chests.length - 1; i >= 0; i--) { // el cofre sale rebotando y se va
      const c = chests[i]; c.t += dt; const k = Math.min(1, c.t / .6), sc = k < 1 ? 2.6 * (1 - Math.pow(1 - k, 3)) * (1 + Math.sin(k * 9) * .12 * (1 - k)) : 2.6;
      c.spr.scale.set(sc, sc, 1); c.spr.position.set(c.x, c.y + .8 + Math.min(1, c.t) * .9 + Math.sin(c.t * 5) * .08, c.z);
      if (c.t > 2.6) c.spr.material.opacity = Math.max(0, 1 - (c.t - 2.6) / .5);
      if (c.t > 3.1) { scene.remove(c.spr); c.spr.material.dispose(); chests.splice(i, 1); }
    }
  }
  const api = {
    update, onRemove, total: SECRET_TOTAL, get counts() { return { ducks: got.ducks.size, stickers: got.stickers.size, eggs: got.eggs.size, treasures: got.treasures.size }; },
    has: (kind, id) => !!got[kind]?.has(id), set onChange(f) { onChange = f; },
    sites: { ducks, stickers, eggs, treasures },
    debug: { take(kind, i) { const a = { duck: [ducks, takeDuck], sticker: [stickers, takeSticker], egg: [eggs, takeEgg], treasure: [treasures, openTreasure] }[kind]; if (a?.[0][i]) { a[1](a[0][i]); return true; } return false; },
      teleport(kind, i) { const a = { duck: ducks, sticker: stickers, egg: eggs, treasure: treasures }[kind]; const s = a?.[i]; if (!s) return null; return kind === 'treasure' ? [s.x + .5, s.z + .5] : [s.x, s.z]; },
      dig(i) { const t = treasures[i]; return t ? onRemove(t.x, t.h - 1, t.z) : false; }, got },
    dispose() { dead = true; scene.remove(group); for (const k of rocks) scene.remove(k.r); for (const c of chests) { scene.remove(c.spr); c.spr.material.dispose(); } for (const e of eggs) if (e.spr) { scene.remove(e.spr); e.spr.material.dispose(); } for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texes) t.dispose(); },
  };
  return api;
}
