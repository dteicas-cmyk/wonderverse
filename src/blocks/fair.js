// V-9 Feria (parte 1): la feria oscura, dorada y de neón de la ciudad (manzana noreste, ver FAIR y fair() en city.js) con tres casetas y sus minijuegos
// (fairgames.js): 🎯 tiro al blanco, 🎳 bolos, 🎣 pesca de premios. Se juega acercándose a la marca dorada de una caseta: sale una burbuja grande ▶️ (se toca)
// o empieza sola tras ~2,5 s parado en la marca. Un juego a la vez; mientras dura, las micromisiones y los eventos esperan (build.js pasa busy a life/builds/events).
// Sin texto, sin tiempo, sin fallos que quiten algo: ❌ o alejarse >8 bloques lo termina sin castigo.
// Niveles (v2): cada juego juega RONDAS. Ganar una (c.roundWon) sube el nivel (máx. 12), da monedas (+⭐ si es récord) y sigue solo al nuevo nivel;
// perder una (c.roundLost: se acaban los intentos) da un consuelo pequeño y, tras 3 seguidas, baja 1 nivel y activa la ayuda. Nunca se resta nada.
// Guardado en save.life: fairLv {tiro,bolos,pesca} (nivel actual), fairBest (el nivel más alto superado), fairWins (rondas ganadas).
import * as THREE from '../vendor/three/three.module.js';
import { FAIR, LAKE } from './city.js';
import { tiro, bolos, pesca } from './fairgames.js';
import { globos, estrellas } from './ridegames.js';

const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const MAKERS = { tiro, bolos, pesca, globos, estrellas };
const PAD_R = 3.2, DWELL = 2.5, WALK_AWAY = 8.5, MAXLV = 12, REST = 1.8;
const clampLv = v => Math.max(1, Math.min(MAXLV, Math.floor(Number(v)) || 1));
const ICONS = { tiro: '⚪', bolos: '🔵', pesca: '🪝', globos: '⚪', estrellas: '🛡️' }; // lo que se gasta en cada juego (intentos)
// Juegos desde vehículos (parte 2): marca dorada en el agua (🎈 barca) y en el cielo (⭐ helicóptero). r = radio para empezar; w = dónde se acaba si te alejas; by = altura de la burbuja ▶️; btn = botón de acción.
const RIDES = [
  { id: 'globos', icon: '🎈', ride: 'boat', x: 190, y: 24.3, z: -58, r: 4.5, by: 28.5, btn: '🎯', w: { cx: LAKE.x, cz: LAKE.z, r: 70 } },
  { id: 'estrellas', icon: '⭐', ride: 'heli', x: 76, y: 40, z: 76, r: 6.5, by: 45, btn: null, w: { cx: 76, cz: 76, r: 120 } },
];

export function createFair({ scene, world, camera, player, host, life, save, sfx, parts, getRide, events, guide, tp, view = null, easy = false, nudge = null, vehicle = null, rideTo = null }) {
  const F = FAIR, group = new THREE.Group(), rideGroup = new THREE.Group(); scene.add(group); scene.add(rideGroup);
  // Todas las marcas de inicio: primero las 3 casetas (mismo índice que F.stalls), luego los juegos de vehículo.
  const STARTS = [...F.stalls.map(s => ({ id: s.id, icon: s.icon, ride: null, x: s.x, y: 25, z: s.z, r: PAD_R, by: 27.9, btn: s.icon, w: { cx: s.x, cz: s.z, r: WALK_AWAY } })), ...RIDES];
  let bz = 0, dead = false, G = null, lvPop = null, prevView = null, dwell = 0, shownI = -1, nearHint = false, lx = 0, ly = 0, lz = 0, spd = 0;
  const armed = STARTS.map(() => true), hinted = STARTS.map(() => false), v3 = new THREE.Vector3(), nodes = [];
  const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };

  // ---- niveles guardados (save.life.fairLv / fairBest; pueden faltar en partidas viejas) ----
  const lifeOf = s => (s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }));
  const getLv = id => clampLv(save.get().life?.fairLv?.[id]);
  const getBest = id => Math.max(0, Math.min(MAXLV, Math.floor(Number(save.get().life?.fairBest?.[id])) || 0));
  function setLv(id, lv) { save.update(s => { const l = lifeOf(s); if (!l.fairLv || typeof l.fairLv !== 'object') l.fairLv = {}; l.fairLv[id] = clampLv(lv); }); save.saveNow?.(); }
  function setBest(id, lv) { save.update(s => { const l = lifeOf(s); if (!l.fairBest || typeof l.fairBest !== 'object') l.fairBest = {}; l.fairBest[id] = Math.min(MAXLV, lv); }); save.saveNow?.(); }

  // ---- dibujos ----
  const texCache = new Map(), mats = new Map(), sprites = new Set(), disposables = [];
  function emojiTex(e) {
    let t = texCache.get(e); if (t) return t;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.font = `96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70);
    t = new THREE.CanvasTexture(cv); texCache.set(e, t); return t;
  }
  function sprite(e, size, parent = group) {
    let m = mats.get(e); if (!m) { m = new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, fog: false, depthWrite: false }); mats.set(e, m); }
    const s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.renderOrder = 4; s.frustumCulled = false; parent.add(s); sprites.add(s); return s;
  }
  const dropSprite = s => { s.parent?.remove(s); sprites.delete(s); };
  let gTex = null;
  const glowTex = () => {
    if (gTex) return gTex; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); gTex = new THREE.CanvasTexture(cv); return gTex;
  };
  function glow(x, y, z, col, size, op, parent = group) {
    const m = new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, fog: false }), s = new THREE.Sprite(m);
    s.position.set(x, y, z); s.scale.set(size, size, 1); s.renderOrder = 3; parent.add(s); disposables.push(m); return s;
  }

  // ---- decorado: carteles con emoji sobre cada caseta, 🎡 en las dos puertas, marcas doradas que laten ----
  const signs = F.stalls.map(st => {
    const x = st.x, z = F.z0 + 25 + .45; glow(x, 33.6, z, 0xffc83a, 7.5, .45); const s = sprite(st.icon, 4.2); s.position.set(x, 33.7, z); return s;
  });
  for (const [x, z] of [[F.gate.x, F.gate.z - 1.4], [F.gateW.x + 1.4, F.gateW.z]]) { glow(x, 41.2, z, 0xffc83a, 14, .5); glow(x, 41.2, z, 0xb45cff, 9, .28); const s = sprite('🎡', 6.6); s.position.set(x, 41.2, z); }
  glow(F.x, 34, F.z0 + 5.5, 0x38e8ff, 17, .22); // luz de la noria
  const padG = new THREE.RingGeometry(1.15, 1.7, 40); padG.rotateX(-Math.PI / 2);
  const pads = F.stalls.map(st => { const m = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r = new THREE.Mesh(padG, m); r.position.set(st.x, 25.07, st.z); r.renderOrder = 3; group.add(r); disposables.push(m); return r; });

  // marcas de los juegos de vehículo: anillo dorado que late + columna de luz suave + icono (se ven de lejos)
  const ringG = new THREE.RingGeometry(2.3, 3.3, 40), colG = new THREE.CylinderGeometry(1.3, 1.3, 1, 20, 1, true);
  const rideMarks = RIDES.map(st => {
    const g = new THREE.Group(), big = st.ride === 'heli', k = big ? 1.55 : 1, am = () => new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    const m1 = am(), m2 = am(), m3 = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }); disposables.push(m1, m2, m3);
    const r1 = new THREE.Mesh(ringG, m1); r1.rotation.x = -Math.PI / 2; r1.scale.setScalar(k); r1.position.y = st.y; g.add(r1);
    let r2 = null; if (big) { r2 = new THREE.Mesh(ringG, m2); r2.scale.setScalar(k); r2.position.y = st.y; g.add(r2); }
    const h = big ? 22 : 34, col = new THREE.Mesh(colG, m3); col.scale.set(big ? 1.1 : 1, h, big ? 1.1 : 1); col.position.y = big ? st.y - h / 2 : st.y + h / 2; g.add(col);
    glow(st.x, 0, st.z, 0xffc83a, big ? 20 : 11, .5, g).position.set(0, big ? st.y : st.y + 5.5, 0); const sp = sprite(st.icon, big ? 7.5 : 5, g); sp.position.set(0, big ? st.y : st.y + 5.5, 0);
    g.position.set(st.x, 0, st.z); g.traverse(o => { o.frustumCulled = false; o.renderOrder = 3; }); rideGroup.add(g); return { st, g, r1, r2, sp };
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
  function lvlPop(icon, n) { // cartel grande de cambio de nivel en mitad de la pantalla: icono + número
    lvPop?.remove(); const e = mk('div', `position:absolute;left:50%;top:34%;z-index:9;pointer-events:none;display:flex;align-items:center;gap:10px;padding:6px 26px;border-radius:70px;background:linear-gradient(#26223a,#0f0e1a);border:6px solid #e0a41a;box-shadow:0 0 30px rgba(255,200,60,.8);font-family:${FONT};font-size:92px;line-height:1.1;font-weight:900;color:#ffd23f`, `<span>${icon}</span><span style="font-family:-apple-system,'Segoe UI',system-ui,Roboto,sans-serif">${n}</span>`);
    host.append(e); lvPop = e; const an = e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-80%) scale(1)', opacity: 0 }], { duration: 1700, easing: 'ease-out' });
    an.finished.then(() => { e.remove(); if (lvPop === e) lvPop = null; }, () => e.remove());
  }
  const burst = (x, y, z, col) => parts.burst(Math.floor(x), Math.floor(y), Math.floor(z), col);
  const eyeY = () => { const r = getRide?.(); return player.y + (r ? ({ moto: 1.9, jeep: 2.1, heli: 2.4, boat: 2.0 }[r] || 2) : 1.45); };

  // ---- pantalla: burbuja ▶️ junto a la marca, chip con puntitos, ❌ y botón de acción ----
  const bub = mk('button', `position:absolute;left:0;top:0;z-index:7;display:none;align-items:center;gap:4px;padding:6px 18px;border-radius:60px;border:5px solid #e0a41a;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 0 18px rgba(255,200,60,.65),0 8px 14px rgba(0,0,0,.4);touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:${FONT}`);
  bub.setAttribute('aria-label', 'Jugar'); host.append(bub); nodes.push(bub);
  const bubIcon = mk('span', 'font-size:84px;line-height:1;pointer-events:none'), bubPlay = mk('span', 'font-size:72px;line-height:1;pointer-events:none', '▶️'); bub.append(bubIcon, bubPlay);
  bub.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' });
  bub.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (shownI >= 0 && !G) start(shownI); });
  const chip = mk('div', 'position:absolute;top:134px;right:16px;z-index:7;display:none;flex-direction:column;align-items:flex-end;gap:2px;padding:4px 16px 4px 10px;border-radius:34px;background:linear-gradient(#26223a,#0f0e1a);border:4px solid #e0a41a;box-shadow:0 0 14px rgba(255,200,60,.45),0 6px 12px rgba(0,0,0,.35);pointer-events:none');
  const NUMF = '-apple-system,"Segoe UI",system-ui,Roboto,sans-serif', chipTop = mk('div', 'display:flex;align-items:center;gap:8px'), chipBot = mk('div', `display:flex;align-items:center;gap:14px;font-size:30px;line-height:1.1;font-weight:800;color:#ffd23f;font-family:${NUMF}`);
  const chipIcon = mk('div', 'font-size:40px;line-height:1'), chipLv = mk('div', `min-width:46px;height:46px;border-radius:50%;background:radial-gradient(#ffe27a,#e0a41a);border:3px solid #fff;color:#2a1d00;font:900 28px/40px ${NUMF};text-align:center;box-shadow:0 2px 4px rgba(0,0,0,.4)`);
  const chipPips = mk('div', 'display:flex;gap:5px;flex-wrap:wrap;max-width:190px;align-items:center'), chipAmmo = mk('div', ''), chipBest = mk('div', '');
  chipTop.append(chipIcon, chipLv, chipPips); chipBot.append(chipAmmo, chipBest); chip.append(chipTop, chipBot); chip.setAttribute('aria-hidden', 'true'); host.append(chip); nodes.push(chip);
  const exitB = mk('button', 'position:absolute;top:340px;right:24px;z-index:7;display:none;width:88px;height:88px;border-radius:50%;border:4px solid #e0a41a;padding:0;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 5px 0 #6b4a0e,0 8px 14px rgba(0,0,0,.35);cursor:pointer;touch-action:none;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent', '<span style="font-size:50px;line-height:1;pointer-events:none">❌</span>');
  exitB.setAttribute('aria-label', 'Salir'); host.append(exitB); nodes.push(exitB);
  exitB.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(false); sfx('tap'); });
  let chipKey = '';
  function paintChip(p) {
    const k = `${G.id}|${p.n}|${p.total}|${p.lv}|${p.ammo}|${p.best}|${p.ammoIcon}`; if (k === chipKey) return; chipKey = k;
    chipIcon.textContent = G.icon; chipLv.textContent = '⚡' + p.lv; chipLv.style.font = `900 ${p.lv > 9 ? 22 : 26}px/40px ${NUMF}`; chipPips.textContent = ''; chipAmmo.textContent = `${p.ammoIcon}×${p.ammo}`; chipBest.textContent = p.best > 0 ? '🏆' + p.best : '🏆–';
    const sm = p.total > 8 ? 13 : 20; for (let i = 0; i < p.total; i++) chipPips.append(mk('span', `width:${sm}px;height:${sm}px;border-radius:50%;background:${i < p.n ? '#ffd23f' : '#3a3550'};border:2px solid ${i < p.n ? '#fff' : '#5a5478'};box-shadow:0 1px 3px rgba(0,0,0,.4)`));
  }
  const prog = () => { const p = G.game.prog(); return { n: p.n, total: p.total, lv: G.level, ammo: p.ammo, best: getBest(G.id), ammoIcon: p.ammoIcon || ICONS[G.id] }; };
  let actBtn = null, lay = null;
  function makeBtn(icon, hold) {
    const b = mk('button', 'position:absolute;right:196px;bottom:196px;width:112px;height:112px;border-radius:50%;border:5px solid #e0a41a;padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(#2b2745,#0f0e1a);box-shadow:0 8px 0 #6b4a0e,0 12px 20px rgba(0,0,0,.35),0 0 16px rgba(255,200,60,.4);-webkit-tap-highlight-color:transparent', `<span style="font-size:70px;line-height:1;pointer-events:none">${icon}</span>`);
    b.setAttribute('aria-label', 'Jugar'); host.append(b);
    lay = () => { const port = host.clientHeight > host.clientWidth; b.style.right = port ? '50px' : '196px'; b.style.bottom = port ? '574px' : '196px'; }; lay(); window.addEventListener('resize', lay);
    const on = e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId); b.style.transform = 'translateY(6px)'; if (G && !G.done) G.game.press(true); };
    const off = () => { b.style.transform = ''; if (G && !G.done && hold) G.game.press(false); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    return b;
  }

  // ---- juego en marcha ----
  const ctx = {
    F, group, player, camera, world, sfx, parts, easy, host, v3, mk, screenOf, puff, burst, eyeY, sprite, dropSprite, glowTex, glow, nudge, vehicle, st: null,
    level: 1, help: false,
    roundWon() { // se llegó a la meta: sube de nivel, monedas (+⭐ si es récord) y la misma caseta sigue sola en el nivel nuevo
      if (!G || G.done) return; G.done = true; G.rest = REST; G.fails = 0; G.help = false;
      const lv = G.level, record = lv > getBest(G.id), coins = 6 + 2 * lv; if (record) setBest(G.id, lv);
      life.give(coins, record ? 1 : 0); life.celebrate(coins, record ? 1 : 0); life.tally?.('fairWins'); G.coins += coins;
      G.level = Math.min(MAXLV, lv + 1); setLv(G.id, G.level); lvlPop(record ? '🏆' : '⬆️', G.level);
      if (record) { sfx('fanfare'); c_puffFront('🏆'); } if (actBtn) actBtn.style.opacity = .4;
    },
    roundLost(hits = 0) { // se acabaron los intentos: consuelo pequeño (nunca se resta); 3 seguidas = baja 1 nivel y ayuda
      if (!G || G.done) return; G.done = true; G.rest = REST; const cons = Math.floor(hits / 3); if (cons > 0) { life.give(cons, 0); G.coins += cons; }
      sfx('try'); G.fails++;
      if (G.fails >= 3) { G.fails = 0; G.help = true; if (G.level > 1) { G.level--; setLv(G.id, G.level); } lvlPop('⬇️', G.level); sfx('star'); }
      if (actBtn) actBtn.style.opacity = .4;
    },
  };
  function c_puffFront(icon) { const y = player.yaw || 0; puff(player.x - Math.sin(y) * 3, eyeY() + .6, player.z - Math.cos(y) * 3, icon); }
  function start(i) {
    if (G || dead || i < 0 || i >= STARTS.length) return false; const st = STARTS[i];
    if (events?.active) events.stop(true); life.blocked = true; life.hideArrow = true; guide?.hide?.();
    const lv = easy ? Math.min(3, getLv(st.id)) : getLv(st.id); ctx.level = lv; ctx.help = false; ctx.st = st; ctx.group = st.ride ? rideGroup : group;
    G = { id: st.id, icon: st.icon, i, game: null, done: false, coins: 0, t: 0, level: lv, help: false, fails: 0, rest: 0 }; G.game = MAKERS[st.id](ctx);
    armed[i] = false; dwell = 0; chipKey = ''; bub.style.display = 'none'; shownI = -1;
    chip.style.display = 'flex'; exitB.style.display = 'flex'; actBtn = st.btn ? makeBtn(st.btn, st.id === 'tiro' || st.ride === 'boat') : null; sfx('event');
    if (!getRide?.() && !st.ride) { // vista en primera persona (sin el muñeco delante ni los mostradores tapando); al acabar vuelve la vista de antes
      if (view && view.get() !== 'first') { prevView = view.get(); view.set('first'); save.update(s => { s.settings.view = prevView; }); }
      player.yaw = 0; player.pitch = st.id === 'pesca' ? -.2 : st.id === 'bolos' ? -.1 : -.03; // mira al fondo de la caseta
    }
    guide?.first('fair:' + st.id, 'tu-puedes', st.ride ? [st.icon, st.ride === 'boat' ? '🎯' : '🚁'] : [st.icon, '👆']);
    paintChip(prog()); return true;
  }
  function restart() { // misma caseta, ronda nueva (con el nivel y la ayuda que toquen)
    try { G.game.cleanup(); } catch { /* sin errores al reiniciar */ } ctx.level = G.level; ctx.help = G.help; G.game = MAKERS[G.id](ctx); G.done = false; G.rest = 0;
    if (actBtn) actBtn.style.opacity = 1; chipKey = ''; paintChip(prog()); sfx('event');
  }
  function end(quiet = true) {
    if (!G) return; try { G.game.cleanup(); } catch { /* sin errores al salir */ } G = null; chip.style.display = 'none'; exitB.style.display = 'none'; lvPop?.remove(); lvPop = null;
    if (actBtn) { actBtn.remove(); actBtn = null; window.removeEventListener('resize', lay); } life.blocked = false; life.hideArrow = false; life.quietT = 0; if (prevView && view) { const v = prevView; prevView = null; view.set(v); } if (!quiet) sfx('tap');
  }

  function update(dt, time, busy) {
    if (dead) return; const dc = Math.hypot(player.x - F.x, player.z - F.z), rd = getRide?.() || null, nearFair = dc < 95;
    group.visible = dc < 80;
    if (dt > 0) { spd += (Math.hypot(player.x - lx, player.y - ly, player.z - lz) / dt - spd) * Math.min(1, dt * 4); } lx = player.x; ly = player.y; lz = player.z; // velocidad aproximada (para "parado")
    for (const m of rideMarks) { // marcas de los vehículos: se ven desde ~150 bloques y laten
      const d = Math.hypot(player.x - m.st.x, player.z - m.st.z); m.g.visible = d < 150 && !(G && STARTS[G.i] === m.st); if (!m.g.visible) continue; // mientras se juega, su marca se esconde
      const p = (G ? .3 : .75) + .25 * Math.sin(time * 3 + m.st.x); m.r1.material.opacity = p; if (m.r2) m.r2.material.opacity = p; m.r1.scale.setScalar((m.r2 ? 1.55 : 1) * (1 + .06 * Math.sin(time * 3))); if (m.r2) m.r2.rotation.y = time * .8; m.sp.position.y = (m.r2 ? m.st.y : m.st.y + 5.5) + .25 * Math.sin(time * 2);
    }
    if (nearFair) for (let i = 0; i < pads.length; i++) { const p = pads[i], d = Math.hypot(player.x - F.stalls[i].x, player.z - F.stalls[i].z); p.material.opacity = (G ? .25 : .55) + .3 * Math.sin(time * 3 + i) + (d < PAD_R ? .2 : 0); p.scale.setScalar(1 + .06 * Math.sin(time * 3 + i)); }
    if (busy) return;
    if (!nearHint && dc < 26) { nearHint = true; guide?.first('fair', 'mira', ['🎡', '🎯', '🎳', '🎣']); }
    if (G) {
      G.t += dt; const st = STARTS[G.i];
      if (st.ride && rd !== st.ride) { end(true); return; } // se bajó del vehículo
      if (Math.hypot(player.x - st.w.cx, player.z - st.w.cz) > st.w.r) { end(true); return; } // se alejó demasiado
      life.blocked = true; G.game.update(dt, time); paintChip(prog());
      if (G.done) { G.rest -= dt; if (G.rest <= 0) restart(); }
      return;
    }
    // sin juego: ¿hay una marca cerca?
    let cand = -1, cd = 1e9;
    for (let i = 0; i < STARTS.length; i++) {
      const st = STARTS[i]; let d;
      if (st.ride) {
        if (rd !== st.ride) { armed[i] = true; continue; }
        d = st.ride === 'heli' ? Math.hypot(player.x - st.x, player.y - st.y, player.z - st.z) : (Math.abs(player.y - st.y) < 5 ? Math.hypot(player.x - st.x, player.z - st.z) : 1e9);
        if (!hinted[i] && d < 32) { hinted[i] = true; guide?.first('ride:' + st.id, 'mira', [st.icon, st.ride === 'boat' ? '⛵' : '🚁']); }
        if (d > st.r + 2.5) armed[i] = true; if (d < st.r && armed[i] && d < cd) { cd = d; cand = i; }
      } else {
        d = Math.hypot(player.x - st.x, player.z - st.z); if (d > PAD_R + 2.5) armed[i] = true; if (d < PAD_R && Math.abs(player.y - 25) < 4 && armed[i] && d < cd) { cd = d; cand = i; }
      }
    }
    if (cand >= 0) {
      const st = STARTS[cand];
      if (shownI !== cand) { shownI = cand; bubIcon.textContent = st.icon; bub.style.display = 'flex'; sfx('pop'); }
      const p = screenOf(st.x, st.by, st.z); if (p) { if (!bz) bz = parseFloat(getComputedStyle(bub).zoom) || 1; bub.style.left = p.x / bz + 'px'; bub.style.top = p.y / bz + 'px'; bub.style.display = 'flex'; } else bub.style.display = 'none';
      dwell = st.ride ? (cd < st.r * .75 && spd < 1.8 ? dwell + dt : 0) : (cd < 2.4 ? dwell + dt : 0); if (dwell > DWELL) start(cand);
    } else { dwell = 0; if (shownI >= 0) { shownI = -1; bub.style.display = 'none'; } }
  }

  const dbg = {
    stalls: F.stalls, group, rideGroup, ctx, rideStarts: RIDES, rideMarks,
    get state() { return { active: G ? { id: G.id, i: G.i, done: G.done, coins: G.coins, level: G.level, help: G.help, fails: G.fails, ...G.game.prog() } : null, lv: Object.fromEntries(STARTS.map(t => [t.id, getLv(t.id)])), best: Object.fromEntries(STARTS.map(t => [t.id, getBest(t.id)])), shown: shownI, wins: save.get().life?.fairWins || 0, armed: [...armed] }; },
    get game() { return G ? G.game.debug : null; },
    get bubble() { return bub; }, get actBtn() { return actBtn; }, exitBtn: exitB,
    startRide(id) { // sube al vehículo que toca, lo deja en la marca y empieza
      const st = RIDES.find(r => r.id === id), i = STARTS.indexOf(st); if (!st || !rideTo) return false; if (G) end(true);
      if (!rideTo(st.ride, st.x, st.y + (st.ride === 'heli' ? 0 : 0), st.z, 0)) return false; armed[i] = false; return start(i);
    },
    teleport(i, dz = 0) { const st = F.stalls[i]; tp?.(st.x, st.z + dz, 0); },
    start, stop: () => end(true), tapBubble: () => bub.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })),
    hit() { return G ? (G.game.debug.hit ? G.game.debug.hit() : G.game.debug.grab ? G.game.debug.grab() : G.game.debug.throwBall()) : null; },
    get level() { return G ? G.level : null; }, setLevel(id, lv) { setLv(id, lv); if (G && G.id === id) { G.level = clampLv(lv); restart(); } },
    autoComplete() { if (G && !G.done) G.game.debug.autoComplete(); }, loseRound() { if (G && !G.done) G.game.debug.loseRound(); },
    skipRest() { if (G?.done) { G.rest = 0; restart(); } },
  };
  return {
    update, start, stop: end, debug: dbg,
    get active() { return !!G; },
    dispose() {
      dead = true; end(true); for (const n of nodes) n.remove(); for (const s of [...sprites]) dropSprite(s); for (const m of mats.values()) m.dispose(); for (const t of texCache.values()) t.dispose();
      for (const m of disposables) m.dispose(); padG.dispose(); gTex?.dispose(); scene.remove(group); scene.remove(rideGroup); ringG.dispose(); colG.dispose();
    },
  };
}
