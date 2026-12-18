// V-11 Oficios de mundo abierto (parte 1): 🍕 repartidor de pizzas, 🛟 socorrista, 🌻 jardinero (los juegos están en oficiosgames.js).
// Mismo patrón que la feria (fair.js): marca dorada en el suelo con burbuja grande ▶️ (se toca) o tras ~2,5 s parado; un oficio a la vez; mientras dura,
// life/builds/events/feria esperan (build.js pasa busy). ❌ o alejarse mucho lo termina sin castigo (lo ya repartido/rescatado/plantado ya se pagó).
// Niveles 1-12 que suben al terminar un turno (siguen solos con otro turno más difícil); récord 🏆; sin cronómetro. Tras 3 turnos abandonados seguidos:
// baja 1 nivel y el siguiente turno viene con ayuda (más cerca, más grande, con guía). Nada se resta nunca.
// Guardado en save.life: jobLv {pizza,socorrista,jardinero} (nivel actual), jobBest (el más alto superado), jobWins (turnos ganados por oficio).
import * as THREE from '../vendor/three/three.module.js';
import { BLOCKS } from './world.js';
import { part, merge, BOX, CONE, MAT } from './vox.js';
import { edgeArrow } from '../core/ui.js';
import { SITES as SITES1, pizza, socorrista, jardinero } from './oficiosgames.js';
import { SITES2, bus, tren, pesca, FISH, shelterParts, placed } from './oficiosgames2.js';
import { SITES3, kart, bici } from './oficiosgames3.js';

export const SITES = { ...SITES1, ...SITES2, ...SITES3 };
export { FISH };
const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif', NUMF = '-apple-system,"Segoe UI",system-ui,Roboto,sans-serif';
const MAKERS = { pizza, socorrista, jardinero, bus, tren, pesca, kart, bici };
const ORDER = ['pizza', 'socorrista', 'jardinero', 'bus', 'tren', 'pesca', 'kart', 'bici'], KEYS = [...ORDER, 'pesca2'], ICON = { pizza: '🍕', socorrista: '🛟', jardinero: '🌻', bus: '🚌', tren: '🚂', pesca: '🎣', kart: '🏎️', bici: '🚲' };
const HINT = { pizza: ['🍕', '🏍️'], socorrista: ['🆘', '🛟'], jardinero: ['🥀', '💧'], bus: ['🚌', '🚏'], tren: ['🚂', '📸'], pesca: ['🎣', '🐟'], kart: ['🏎️', '🏁'], bici: ['🚲', '⭐'] };
const PAD_R = 3.2, DWELL = 2.5, MAXLV = 12, REST = 2.2;
const clampLv = v => Math.max(1, Math.min(MAXLV, Math.floor(Number(v)) || 1));

export function createOficios({ scene, world, camera, player, host, life, save, sfx, parts, getRide, events, guide, tp, route = () => null, easy = false, veh = {}, prize = null, onFish = null }) {
  const group = new THREE.Group(); scene.add(group);
  const STARTS = KEYS.map(key => { const s = SITES[key], id = s.job || key; return { key, id, icon: ICON[id], x: s.x, y: s.y, z: s.z, r: PAD_R, by: s.y + 3.4, w: s.w }; });
  let bz = 0, dead = false, G = null, lvPop = null, dwell = 0, shownI = -1, nearHint = KEYS.map(() => false), ctxRes = [], root = null;
  const armed = STARTS.map(() => true), abandon = Object.fromEntries(ORDER.map(k => [k, 0])), helpNext = Object.fromEntries(ORDER.map(k => [k, false]));
  const v3 = new THREE.Vector3(), nodes = [], disposables = [], texCache = new Map(), mats = new Map();
  const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };

  // ---- niveles guardados (pueden faltar en partidas viejas) ----
  const lifeOf = s => (s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }));
  const getLv = id => clampLv(save.get().life?.jobLv?.[id]);
  const getBest = id => Math.max(0, Math.min(MAXLV, Math.floor(Number(save.get().life?.jobBest?.[id])) || 0));
  const getWins = id => Math.max(0, Math.floor(Number(save.get().life?.jobWins?.[id])) || 0);
  const putMap = (key, id, val) => { save.update(s => { const l = lifeOf(s); if (!l[key] || typeof l[key] !== 'object') l[key] = {}; l[key][id] = val; }); save.saveNow?.(); };
  const setLv = (id, lv) => putMap('jobLv', id, clampLv(lv)), setBest = (id, lv) => putMap('jobBest', id, Math.min(MAXLV, lv)), addWin = id => putMap('jobWins', id, getWins(id) + 1);

  // ---- dibujos ----
  function emojiTex(e) {
    let t = texCache.get(e); if (t) return t;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.font = `96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70);
    t = new THREE.CanvasTexture(cv); texCache.set(e, t); return t;
  }
  function sprite(e, size, parent = group) {
    let m = mats.get(e); if (!m) { m = new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, fog: false, depthWrite: false }); mats.set(e, m); }
    const s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.renderOrder = 4; s.frustumCulled = false; parent.add(s); return s;
  }
  let gTex = null;
  const glowTex = () => {
    if (gTex) return gTex; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); gTex = new THREE.CanvasTexture(cv); return gTex;
  };
  function glow(x, y, z, col, size, op, parent = group, store = disposables) {
    const m = new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, fog: false }), s = new THREE.Sprite(m);
    s.position.set(x, y, z); s.scale.set(size, size, 1); s.renderOrder = 3; s.frustumCulled = false; parent.add(s); store.push(m); return s;
  }
  const ringG = new THREE.RingGeometry(1.15, 1.75, 40); ringG.rotateX(-Math.PI / 2);
  const bRingG = new THREE.RingGeometry(1.6, 2.5, 40); bRingG.rotateX(-Math.PI / 2);
  const bColG = new THREE.CylinderGeometry(.9, .9, 1, 18, 1, true); bColG.translate(0, .5, 0);

  // ---- decorado fijo: quiosco de pizzas, torre de socorrista, marcas doradas que laten ----
  const deco = new THREE.Group(); group.add(deco);
  (function build() {
    const K = SITES.pizza.kiosk, kp = [
      part(BOX, 0, .55, 0, 0xd8d2c4, { sx: 1.5, sy: 1.1, sz: 3.4 }), part(BOX, 0, 1.15, 0, 0x2a2733, { sx: 1.7, sy: .14, sz: 3.6 }), part(BOX, -.55, 2.2, 0, 0xc42a2a, { sx: .14, sy: 2.1, sz: .14 }),
      part(BOX, .8, 2.2, 1.65, 0x2a2733, { sx: .1, sy: 2.1, sz: .1 }), part(BOX, .8, 2.2, -1.65, 0x2a2733, { sx: .1, sy: 2.1, sz: .1 }),
      part(BOX, .55, 3.3, 0, 0xc42a2a, { sx: 2.3, sy: .16, sz: 3.8, rz: -.25 }), part(BOX, .55, 3.38, 0, 0xf4f1ea, { sx: 2.3, sy: .1, sz: 1.2, rz: -.25 }),
      part(BOX, 0, 1.3, .8, 0xe8a23a, { sx: .7, sy: .14, sz: .7 }), part(BOX, 0, 1.44, .8, 0xe8a23a, { sx: .7, sy: .14, sz: .7 }), part(BOX, -.1, .55, 1.9, 0x3a2f2a, { sx: .3, sy: 1.1, sz: .3 }),
    ];
    const m = new THREE.Mesh(merge(kp), MAT); m.position.set(K.x, 25, K.z); deco.add(m); disposables.push(m.geometry);
    const sp = sprite('🍕', 3.2, deco); sp.position.set(K.x + .6, 30, K.z); glow(K.x + .6, 29.5, K.z, 0xffa830, 6, .35, deco);
    const T = SITES.socorrista.tower, tp2 = [];
    for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) tp2.push(part(BOX, dx, 1.6, dz, 0xf4f1ea, { sx: .22, sy: 3.4, sz: .22 }));
    tp2.push(part(BOX, 0, 3.5, 0, 0xf4f1ea, { sx: 3, sy: .2, sz: 3 }), part(BOX, 0, 4.35, 0, 0xe0202e, { sx: 2.6, sy: 1.5, sz: 2.6 }), part(BOX, 0, 5.3, 0, 0xf4f1ea, { sx: 3.2, sy: .25, sz: 3.2 }), part(CONE, 0, 6.1, 0, 0xe0202e, { sx: 2.2, sy: 1.5, sz: 2.2, ry: Math.PI / 4 }),
      part(BOX, 0, 4.4, 1.34, 0x38b8ff, { sx: 1.5, sy: .8, sz: .08 }), part(BOX, 0, 1.3, 1.6, 0xf4f1ea, { sx: .2, sy: 2.6, sz: .12, rx: -.35 }), part(BOX, 0, 1.3, 1.1, 0xf4f1ea, { sx: 1, sy: .12, sz: .12 }));
    const tm = new THREE.Mesh(merge(tp2), MAT); tm.position.set(T.x, 24, T.z); deco.add(tm); disposables.push(tm.geometry);
    const ts = sprite('🛟', 1.5, deco); ts.position.set(T.x, 28.4, T.z + 1.5);
    const bd = SITES.bus, td = SITES.tren;
    for (const [s0, len, ang] of [[bd, 3.8, Math.PI], [td, 8.4, Math.PI]]) { const g = placed(shelterParts(len, 0xe0a41a), s0.x, 25, s0.z, ang), m2 = new THREE.Mesh(g, MAT); deco.add(m2); disposables.push(g); } // marquesina del depósito de autobuses y andén del tren (mirando a la calzada)
  })();
  const marks = STARTS.map((st, i) => { // anillo dorado que late + columna de luz suave + icono (se ven de lejos)
    const g = new THREE.Group(), am = () => new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    const m1 = am(), m3 = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }); disposables.push(m1, m3);
    const r1 = new THREE.Mesh(ringG, m1); r1.position.y = st.y + .07; g.add(r1);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1, 20, 1, true), m3); col.scale.y = 30; col.position.y = st.y + 15; g.add(col); disposables.push(col.geometry);
    glow(0, st.y + 5.2, 0, 0xffc83a, 10, .5, g); const sp = sprite(st.icon, 4.4, g); sp.position.y = st.y + 5.2; g.position.set(st.x, 0, st.z); g.traverse(o => { o.frustumCulled = false; o.renderOrder = 3; }); group.add(g);
    return { st, g, r1, sp };
  });

  // ---- efectos de pantalla ----
  function screenOf(x, y, z) { v3.set(x, y, z).project(camera); if (v3.z > 1) return null; return { x: (v3.x * .5 + .5) * host.clientWidth, y: (1 - (v3.y * .5 + .5)) * host.clientHeight }; }
  const COLS = ['#ffd23f', '#ff4a5a', '#38e8ff', '#b45cff', '#fff'];
  function puff(x, y, z, icon) {
    const p = screenOf(x, y, z); if (!p) return;
    for (let i = 0; i < 9; i++) {
      const s = mk('div', `position:absolute;left:${p.x}px;top:${p.y}px;width:${9 + Math.random() * 6}px;height:${12 + Math.random() * 8}px;background:${COLS[i % 5]};border-radius:3px;pointer-events:none;z-index:9`); host.append(s);
      const a = Math.random() * 6.28, d = 50 + Math.random() * 70, an = s.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${Math.random() * 900 - 450}deg)`, opacity: 0 }], { duration: 650 + Math.random() * 250, easing: 'ease-out' }); an.finished.then(() => s.remove(), () => s.remove());
    }
    if (icon) { const s = mk('div', `position:absolute;left:${p.x}px;top:${p.y}px;font-size:54px;line-height:1;pointer-events:none;z-index:9`, icon); host.append(s); const an = s.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 1 }, { transform: 'translate(-50%,-190%) scale(1.2)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 }], { duration: 1000, easing: 'ease-out' }); an.finished.then(() => s.remove(), () => s.remove()); }
  }
  function lvlPop(icon, n) {
    lvPop?.remove(); const e = mk('div', `position:absolute;left:50%;top:34%;z-index:9;pointer-events:none;display:flex;align-items:center;gap:10px;padding:6px 26px;border-radius:70px;background:linear-gradient(#26223a,#0f0e1a);border:6px solid #e0a41a;box-shadow:0 0 30px rgba(255,200,60,.8);font-family:${FONT};font-size:92px;line-height:1.1;font-weight:900;color:#ffd23f`, `<span>${icon}</span><span style="font-family:${NUMF}">${n}</span>`);
    host.append(e); lvPop = e; const an = e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-80%) scale(1)', opacity: 0 }], { duration: 1700, easing: 'ease-out' });
    an.finished.then(() => { e.remove(); if (lvPop === e) lvPop = null; }, () => e.remove());
  }
  const burst = (x, y, z, col) => parts.burst(Math.floor(x), Math.floor(y), Math.floor(z), col);

  // ---- pantalla: burbuja ▶️ junto a la marca, chip con puntitos y ❌ (pequeños, tipo Roblox: el zoom lo aplica el host) ----
  const bub = mk('button', `position:absolute;left:0;top:0;z-index:7;display:none;align-items:center;gap:4px;padding:6px 18px;border-radius:60px;border:5px solid #e0a41a;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 0 18px rgba(255,200,60,.65),0 8px 14px rgba(0,0,0,.4);touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:${FONT}`);
  bub.setAttribute('aria-label', 'Jugar'); host.append(bub); nodes.push(bub);
  const bubIcon = mk('span', 'font-size:84px;line-height:1;pointer-events:none'), bubPlay = mk('span', 'font-size:72px;line-height:1;pointer-events:none', '▶️'); bub.append(bubIcon, bubPlay);
  bub.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' });
  bub.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (shownI >= 0 && !G) start(shownI); });
  const chip = mk('div', 'position:absolute;top:134px;right:16px;z-index:7;display:none;flex-direction:column;align-items:flex-end;gap:2px;padding:4px 16px 4px 10px;border-radius:34px;background:linear-gradient(#26223a,#0f0e1a);border:4px solid #e0a41a;box-shadow:0 0 14px rgba(255,200,60,.45),0 6px 12px rgba(0,0,0,.35);pointer-events:none');
  const chipTop = mk('div', 'display:flex;align-items:center;gap:8px'), chipBot = mk('div', `display:flex;align-items:center;gap:14px;font-size:30px;line-height:1.1;font-weight:800;color:#ffd23f;font-family:${NUMF}`);
  const chipIcon = mk('div', 'font-size:40px;line-height:1'), chipLv = mk('div', `min-width:46px;height:46px;border-radius:50%;background:radial-gradient(#ffe27a,#e0a41a);border:3px solid #fff;color:#2a1d00;font:900 28px/40px ${NUMF};text-align:center;box-shadow:0 2px 4px rgba(0,0,0,.4)`);
  const chipPips = mk('div', 'display:flex;gap:5px;flex-wrap:wrap;max-width:190px;align-items:center'), chipLeft = mk('div', ''), chipBest = mk('div', '');
  chipTop.append(chipIcon, chipLv, chipPips); chipBot.append(chipLeft, chipBest); chip.append(chipTop, chipBot); chip.setAttribute('aria-hidden', 'true'); host.append(chip); nodes.push(chip);
  const exitB = mk('button', 'position:absolute;top:340px;right:24px;z-index:7;display:none;width:88px;height:88px;border-radius:50%;border:4px solid #e0a41a;padding:0;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 5px 0 #6b4a0e,0 8px 14px rgba(0,0,0,.35);cursor:pointer;touch-action:none;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent', '<span style="font-size:50px;line-height:1;pointer-events:none">❌</span>');
  exitB.setAttribute('aria-label', 'Salir'); host.append(exitB); nodes.push(exitB);
  exitB.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(false); sfx('tap'); });
  const panel = mk('div', 'position:absolute;top:150px;right:268px;z-index:7;display:none;align-items:center;gap:8px;padding:6px 14px;border-radius:40px;background:linear-gradient(#26223a,#0f0e1a);border:4px solid #e0a41a;box-shadow:0 0 14px rgba(255,200,60,.45),0 6px 12px rgba(0,0,0,.35);pointer-events:none'); panel.setAttribute('aria-hidden', 'true'); host.append(panel); nodes.push(panel); // asientos del autobús (puntos con el destino)
  let chipKey = '';
  function paintChip(p) {
    const k = `${G.id}|${p.n}|${p.total}|${G.level}|${p.left}|${getBest(G.id)}`; if (k === chipKey) return; chipKey = k;
    chipIcon.textContent = G.icon; chipLv.textContent = '⚡' + G.level; chipLv.style.font = `900 ${G.level > 9 ? 22 : 26}px/40px ${NUMF}`; chipPips.textContent = ''; chipLeft.textContent = `${p.leftIcon}×${p.left}`; const best = getBest(G.id); chipBest.textContent = best > 0 ? '🏆' + best : '🏆–';
    const sm = p.total > 8 ? 13 : 20; for (let i = 0; i < p.total; i++) chipPips.append(mk('span', `width:${sm}px;height:${sm}px;border-radius:50%;background:${i < p.n ? '#ffd23f' : '#3a3550'};border:2px solid ${i < p.n ? '#fff' : '#5a5478'};box-shadow:0 1px 3px rgba(0,0,0,.4)`));
  }

  // ---- contexto de los juegos ----
  const col = (x, z) => { // suelo en (x, z): { y: cara de arriba, id } (ignora plantas; el agua cuenta como suelo con id WATER)
    const bx = Math.floor(x), bz2 = Math.floor(z); if (!world.loaded(bx, bz2)) world.ensureAround(bx, bz2, 1);
    for (let y = 48; y >= 0; y--) { const id = world.get(bx, y, bz2); if (!id || BLOCKS[id].kind === 'cross') continue; return { y: y + 1, id }; } return { y: 0, id: 0 };
  };
  const ctx = {
    player, camera, world, sfx, parts, host, mk, screenOf, puff, burst, glowTex, col, getRide: () => getRide?.() || null, vmat: MAT, easy,
    root: null, level: 1, help: false, site: null, veh, save, panel, putMap,
    catchFish(idx) { const id = FISH[idx].id, n = Math.floor(Number(save.get().life?.fish?.[id])) || 0; putMap('fish', id, n + 1); if (n === 0) { try { prize?.('fish', 'fish:' + idx); onFish?.(); } catch { /* sin premio */ } } return n === 0; }, // pez nuevo → bloque de premio
    sprite: (e, size, parent) => sprite(e, size, parent || ctx.root),
    glow: (x, y, z, c2, size, op, parent) => glow(x, y, z, c2, size, op, parent || ctx.root, ctxRes),
    own(o) { ctxRes.push(o); return o; },
    beacon(color, h = 30) { // anillo + columna de luz (+ se puede esconder)
      const g = new THREE.Group(), cm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, fog: false, side: THREE.DoubleSide }), lm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .28, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const ring = new THREE.Mesh(bRingG, cm), cl = new THREE.Mesh(bColG, lm); cl.scale.y = h; ring.frustumCulled = cl.frustumCulled = false; ring.renderOrder = cl.renderOrder = 3; g.add(ring, cl); g.visible = false; ctx.root.add(g); ctxRes.push(cm, lm);
      return { g, set(x, y, z) { g.position.set(x, y + .08, z); }, show(v) { g.visible = !!v; }, tick(t) { ring.scale.setScalar(1 + .08 * Math.sin(t * 4)); cm.opacity = .65 + .3 * Math.sin(t * 4); } };
    },
    arrow(icon) { // flecha de borde con icono que apunta a un punto del mundo (solo sale si está fuera de la pantalla)
      const a = edgeArrow(host, { icon }), ic = a.el.querySelector('.wv-edge-i'); let cur = icon; ctxRes.push({ dispose: () => a.remove() });
      return { aim(x, y, z) { v3.set(x, y, z).project(camera); a.update(v3.x, v3.y, v3.z > 1); }, hide() { a.hide(); }, setIcon(e) { if (e !== cur) { cur = e; if (ic) ic.textContent = e; } } };
    },
    pay(n, x, y, z, icon) { life.give(n, 0); sfx('coin'); sfx('ok'); puff(x, y, z, icon); if (G) G.coins += n; },
    routeTo(x, z, icon) { const r = route(); if (r) { try { r.set({ id: 'oficio', icon, x, z, r: 2.6 }); } catch { /* sin ruta, queda la baliza */ } } },
    routeOn() { return route()?.dest?.id === 'oficio'; },
    routeClear() { const r = route(); if (r?.dest?.id === 'oficio') r.clear(true); },
    roundWon(o = {}) { // turno completo: sube de nivel (si o.up !== false), monedas (+⭐ si es récord) y sigue solo con un turno más difícil. o: { coins, up, rest, record }
      if (!G || G.done) return; G.done = true; G.rest = o.rest || REST; abandon[G.id] = 0; helpNext[G.id] = false; G.help = false;
      const up = o.up !== false, lv = G.level, record = up && (o.record ?? true) && lv > getBest(G.id), coins = o.coins ?? 6 + 2 * lv; if (record) setBest(G.id, lv);
      life.give(coins, record ? 1 : 0); life.celebrate(coins, record ? 1 : 0); if (up) addWin(G.id); G.coins += coins;
      if (up) { G.level = Math.min(MAXLV, lv + 1); setLv(G.id, G.level); lvlPop(record ? '🏆' : '⬆️', G.level); }
      if (record) { sfx('fanfare'); puff(player.x, player.y + 2.5, player.z, '🏆'); }
    },
  };
  function disposeGame() {
    if (G) { try { G.game.cleanup(); } catch { /* sin errores al limpiar */ } }
    if (root) { scene.remove(root); root = null; ctx.root = null; } for (const r of ctxRes) { try { r.dispose?.(); } catch { /* ya liberado */ } } ctxRes = [];
  }
  function make() {
    root = new THREE.Group(); scene.add(root); ctx.root = root; ctx.level = G.level; ctx.help = G.help; ctx.site = SITES[STARTS[G.i].key]; G.game = MAKERS[G.id](ctx); if (G.game.debug) G.game.debug.upd = G.game.update;
  }
  function start(i) {
    if (typeof i === 'string') i = STARTS.findIndex(s => s.key === i || s.id === i);
    if (G || dead || i < 0 || i >= STARTS.length) return false; const st = STARTS[i];
    if (events?.active) events.stop(true); life.blocked = true; life.hideArrow = true; guide?.hide?.();
    const lv = easy ? Math.min(3, getLv(st.id)) : getLv(st.id);
    G = { id: st.id, icon: st.icon, i, game: null, done: false, coins: 0, t: 0, level: lv, help: helpNext[st.id], rest: 0 }; make();
    armed[i] = false; dwell = 0; chipKey = ''; bub.style.display = 'none'; shownI = -1; chip.style.display = 'flex'; exitB.style.display = 'flex'; sfx('event');
    guide?.first('oficio:' + st.id, 'tu-puedes', HINT[st.id]);
    paintChip(G.game.prog()); return true;
  }
  function restart() { disposeGame(); make(); G.done = false; G.rest = 0; chipKey = ''; paintChip(G.game.prog()); sfx('event'); }
  function end(quiet = true) {
    if (!G) return;
    if (!G.done) { // turno abandonado (❌ o alejarse): sin castigo; tras 3 seguidos baja 1 nivel y el siguiente trae ayuda
      abandon[G.id]++; if (abandon[G.id] >= 3) { abandon[G.id] = 0; helpNext[G.id] = true; if (G.level > 1) setLv(G.id, G.level - 1); }
    }
    disposeGame(); G = null; chip.style.display = 'none'; exitB.style.display = 'none'; lvPop?.remove(); lvPop = null; life.blocked = false; life.hideArrow = false; life.quietT = 0; if (!quiet) sfx('tap');
  }

  const siteOk = i => { const s = SITES[STARTS[i].key]; if (!s.exists) return true; return world.loaded(Math.floor(s.x), Math.floor(s.z)) && s.exists(world); }; // algún sitio (parque de bici) solo existe si el trozo no se modificó
  function update(dt, time, busy) {
    if (dead) return; 
    for (let i = 0; i < marks.length; i++) { // marcas: se ven desde ~150 bloques y laten; mientras se juega, la suya se esconde
      const m = marks[i], d = Math.hypot(player.x - m.st.x, player.z - m.st.z); m.g.visible = d < 150 && !(G && G.i === i) && siteOk(i); if (!m.g.visible) continue;
      const p = .75 + .25 * Math.sin(time * 3 + i * 2); m.r1.material.opacity = p; m.r1.scale.setScalar(1 + .06 * Math.sin(time * 3 + i)); m.sp.position.y = m.st.y + 5.2 + .25 * Math.sin(time * 2 + i);
    }
    deco.visible = Math.hypot(player.x - 95, player.z - 105) < 140;
    if (busy) return;
    for (let i = 0; i < STARTS.length; i++) if (!nearHint[i] && Math.hypot(player.x - STARTS[i].x, player.z - STARTS[i].z) < 22) { nearHint[i] = true; guide?.first('oficiomark:' + STARTS[i].id, 'mira', [STARTS[i].icon, '▶️']); }
    if (G) {
      G.t += dt; const st = STARTS[G.i];
      if (Math.hypot(player.x - st.w.cx, player.z - st.w.cz) > st.w.r) { end(true); return; } // se alejó demasiado
      life.blocked = true; G.game.update(dt, time); paintChip(G.game.prog());
      if (G.done) { G.rest -= dt; if (G.rest <= 0) restart(); }
      return;
    }
    // sin juego: ¿hay una marca cerca?
    let cand = -1, cd = 1e9;
    for (let i = 0; i < STARTS.length; i++) {
      const st = STARTS[i], d = Math.hypot(player.x - st.x, player.z - st.z); if (d > PAD_R + 2.5) armed[i] = true;
      if (d < PAD_R && Math.abs(player.y - st.y) < 4 && armed[i] && d < cd && siteOk(i)) { cd = d; cand = i; }
    }
    if (cand >= 0) {
      const st = STARTS[cand];
      if (shownI !== cand) { shownI = cand; bubIcon.textContent = st.icon; bub.style.display = 'flex'; sfx('pop'); }
      const p = screenOf(st.x, st.by, st.z); if (p) { if (!bz) bz = parseFloat(getComputedStyle(bub).zoom) || 1; bub.style.left = p.x / bz + 'px'; bub.style.top = p.y / bz + 'px'; bub.style.display = 'flex'; } else bub.style.display = 'none';
      dwell = cd < 2.4 && Math.abs(player.y - st.y) < 4 ? dwell + dt : 0; if (dwell > DWELL) start(cand);
    } else { dwell = 0; if (shownI >= 0) { shownI = -1; bub.style.display = 'none'; } }
  }

  const idx = id => (typeof id === 'number' ? id : STARTS.findIndex(s => s.key === id || s.id === id));
  const dbg = {
    STARTS, group, ctx, marks,
    get state() { return { active: G ? { id: G.id, i: G.i, done: G.done, coins: G.coins, level: G.level, help: G.help, ...G.game.prog() } : null, lv: Object.fromEntries(ORDER.map(t => [t, getLv(t)])), best: Object.fromEntries(ORDER.map(t => [t, getBest(t)])), wins: Object.fromEntries(ORDER.map(t => [t, getWins(t)])), shown: shownI, abandon: { ...abandon }, helpNext: { ...helpNext } }; },
    get game() { return G ? G.game.debug : null; },
    get bubble() { return bub; }, exitBtn: exitB, chip,
    start: id => start(idx(id)), get panel() { return panel; }, stop: () => end(true), tapBubble: () => bub.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })),
    teleport(id) { const st = STARTS[idx(id)]; if (st) tp?.(st.x, st.z, 0); },
    autoStep() { if (!G || G.done) return false; return G.game.debug.autoStep(); },
    get level() { return G ? G.level : null; },
    setLevel(id, lv) { setLv(id, lv); if (G && G.id === id) { G.level = clampLv(lv); restart(); } },
    skipRest() { if (G?.done) { G.rest = 0; restart(); } },
  };
  return {
    update, start, stop: end, debug: dbg,
    get active() { return !!G; },
    dispose() {
      dead = true; end(true); for (const n of nodes) n.remove(); for (const m of mats.values()) m.dispose(); for (const t of texCache.values()) t.dispose(); for (const m of disposables) m.dispose();
      gTex?.dispose(); ringG.dispose(); bRingG.dispose(); bColG.dispose(); scene.remove(group);
    },
  };
}
