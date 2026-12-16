// V-9 Feria (parte 1): la feria oscura, dorada y de neón de la ciudad (manzana noreste, ver FAIR y fair() en city.js) con tres casetas y sus minijuegos
// (fairgames.js): 🎯 tiro al blanco, 🎳 bolos, 🎣 pesca de premios. Se juega acercándose a la marca dorada de una caseta: sale una burbuja grande ▶️ (se toca)
// o empieza sola tras ~2,5 s parado en la marca. Un juego a la vez; mientras dura, las micromisiones y los eventos esperan (build.js pasa busy a life/builds/events).
// Sin texto, sin tiempo, sin fallos que quiten algo: ❌ o alejarse >8 bloques lo termina sin castigo. Al ganar: monedas + ⭐ (life.give / life.celebrate)
// y contador life.fairWins (life.tally lo lee con 0 por defecto, sin migración).
import * as THREE from '../vendor/three/three.module.js';
import { FAIR } from './city.js';
import { tiro, bolos, pesca } from './fairgames.js';

const FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const MAKERS = { tiro, bolos, pesca };
const PAD_R = 3.2, DWELL = 2.5, WALK_AWAY = 8.5;

export function createFair({ scene, world, camera, player, host, life, save, sfx, parts, getRide, events, guide, tp, view = null, easy = false }) {
  const F = FAIR, group = new THREE.Group(); scene.add(group);
  let bz = 0, dead = false, G = null, prevView = null, dwell = 0, shownI = -1, doneLinger = 0, nearHint = false;
  const armed = [true, true, true], v3 = new THREE.Vector3(), nodes = [];
  const mk = (tag, css, html = '') => { const n = document.createElement(tag); n.style.cssText = css; if (html) n.innerHTML = html; return n; };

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
  function glow(x, y, z, col, size, op) {
    const m = new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, fog: false }), s = new THREE.Sprite(m);
    s.position.set(x, y, z); s.scale.set(size, size, 1); s.renderOrder = 3; group.add(s); disposables.push(m); return s;
  }

  // ---- decorado: carteles con emoji sobre cada caseta, 🎡 en las dos puertas, marcas doradas que laten ----
  const signs = F.stalls.map(st => {
    const x = st.x, z = F.z0 + 25 + .45; glow(x, 33.6, z, 0xffc83a, 7.5, .45); const s = sprite(st.icon, 4.2); s.position.set(x, 33.7, z); return s;
  });
  for (const [x, z] of [[F.gate.x, F.gate.z - 1.4], [F.gateW.x + 1.4, F.gateW.z]]) { glow(x, 41.2, z, 0xffc83a, 14, .5); glow(x, 41.2, z, 0xb45cff, 9, .28); const s = sprite('🎡', 6.6); s.position.set(x, 41.2, z); }
  glow(F.x, 34, F.z0 + 5.5, 0x38e8ff, 17, .22); // luz de la noria
  const padG = new THREE.RingGeometry(1.15, 1.7, 40); padG.rotateX(-Math.PI / 2);
  const pads = F.stalls.map(st => { const m = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r = new THREE.Mesh(padG, m); r.position.set(st.x, 25.07, st.z); r.renderOrder = 3; group.add(r); disposables.push(m); return r; });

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
  const burst = (x, y, z, col) => parts.burst(Math.floor(x), Math.floor(y), Math.floor(z), col);
  const eyeY = () => { const r = getRide?.(); return player.y + (r ? ({ moto: 1.9, jeep: 2.1, heli: 2.4, boat: 2.0 }[r] || 2) : 1.45); };

  // ---- pantalla: burbuja ▶️ junto a la marca, chip con puntitos, ❌ y botón de acción ----
  const bub = mk('button', `position:absolute;left:0;top:0;z-index:7;display:none;align-items:center;gap:4px;padding:6px 18px;border-radius:60px;border:5px solid #e0a41a;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 0 18px rgba(255,200,60,.65),0 8px 14px rgba(0,0,0,.4);touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;font-family:${FONT}`);
  bub.setAttribute('aria-label', 'Jugar'); host.append(bub); nodes.push(bub);
  const bubIcon = mk('span', 'font-size:84px;line-height:1;pointer-events:none'), bubPlay = mk('span', 'font-size:72px;line-height:1;pointer-events:none', '▶️'); bub.append(bubIcon, bubPlay);
  bub.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' });
  bub.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (shownI >= 0 && !G) start(shownI); });
  const chip = mk('div', 'position:absolute;top:134px;right:16px;z-index:7;display:none;align-items:center;gap:10px;padding:4px 18px 4px 10px;border-radius:50px;background:linear-gradient(#26223a,#0f0e1a);border:4px solid #e0a41a;box-shadow:0 0 14px rgba(255,200,60,.45),0 6px 12px rgba(0,0,0,.35);pointer-events:none');
  const chipIcon = mk('div', 'font-size:44px;line-height:1'), chipPips = mk('div', 'display:flex;gap:5px;flex-wrap:wrap;max-width:214px;align-items:center'), chipExtra = mk('div', `font-size:34px;line-height:1;font-weight:800;color:#ffd23f;font-family:${FONT}`);
  chip.append(chipIcon, chipPips, chipExtra); chip.setAttribute('aria-hidden', 'true'); host.append(chip); nodes.push(chip);
  const exitB = mk('button', 'position:absolute;top:284px;right:24px;z-index:7;display:none;width:88px;height:88px;border-radius:50%;border:4px solid #e0a41a;padding:0;background:linear-gradient(#26223a,#0f0e1a);box-shadow:0 5px 0 #6b4a0e,0 8px 14px rgba(0,0,0,.35);cursor:pointer;touch-action:none;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent', '<span style="font-size:50px;line-height:1;pointer-events:none">❌</span>');
  exitB.setAttribute('aria-label', 'Salir'); host.append(exitB); nodes.push(exitB);
  exitB.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(false); sfx('tap'); });
  let chipKey = '';
  function paintChip(p) {
    const k = `${G.id}|${p.n}|${p.total}|${p.extra || ''}`; if (k === chipKey) return; chipKey = k;
    chipIcon.textContent = G.icon; chipPips.textContent = ''; chipExtra.textContent = p.extra || '';
    const sm = p.total > 8 ? 13 : 20; for (let i = 0; i < p.total; i++) chipPips.append(mk('span', `width:${sm}px;height:${sm}px;border-radius:50%;background:${i < p.n ? '#ffd23f' : '#3a3550'};border:2px solid ${i < p.n ? '#fff' : '#5a5478'};box-shadow:0 1px 3px rgba(0,0,0,.4)`));
  }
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
    F, group, player, camera, world, sfx, parts, easy, host, v3, mk, screenOf, puff, burst, eyeY, sprite, dropSprite, glowTex, glow,
    win(coins) {
      if (!G || G.done) return; G.done = true; doneLinger = 0; life.give(coins, 1); life.celebrate(coins, 1); life.tally?.('fairWins'); G.coins = coins; if (actBtn) actBtn.style.opacity = .4;
    },
  };
  function start(i) {
    if (G || dead || i < 0 || i >= F.stalls.length) return false; const st = F.stalls[i];
    if (events?.active) events.stop(true); life.blocked = true; life.hideArrow = true; guide?.hide?.();
    const game = MAKERS[st.id](ctx); G = { id: st.id, icon: st.icon, i, game, done: false, coins: 0, t: 0 };
    armed[i] = false; dwell = 0; chipKey = ''; bub.style.display = 'none'; shownI = -1;
    chip.style.display = 'flex'; exitB.style.display = 'flex'; actBtn = makeBtn(st.icon, st.id === 'tiro'); sfx('event');
    if (!getRide?.()) { // vista en primera persona (sin el muñeco delante ni los mostradores tapando); al acabar vuelve la vista de antes
      if (view && view.get() !== 'first') { prevView = view.get(); view.set('first'); save.update(s => { s.settings.view = prevView; }); }
      player.yaw = 0; player.pitch = st.id === 'pesca' ? -.2 : st.id === 'bolos' ? -.1 : -.03; // mira al fondo de la caseta
    }
    guide?.first('fair:' + st.id, 'tu-puedes', [st.icon, '👆']);
    paintChip(game.prog()); return true;
  }
  function end(quiet = true) {
    if (!G) return; try { G.game.cleanup(); } catch { /* sin errores al salir */ } G = null; chip.style.display = 'none'; exitB.style.display = 'none';
    if (actBtn) { actBtn.remove(); actBtn = null; window.removeEventListener('resize', lay); } life.blocked = false; life.hideArrow = false; life.quietT = 0; if (prevView && view) { const v = prevView; prevView = null; view.set(v); } if (!quiet) sfx('tap');
  }

  function update(dt, time, busy) {
    if (dead) return; const dc = Math.hypot(player.x - F.x, player.z - F.z);
    group.visible = dc < 80;
    if (dc > 95 && !G) { if (shownI >= 0) { bub.style.display = 'none'; shownI = -1; } return; }
    for (let i = 0; i < pads.length; i++) { const p = pads[i], d = Math.hypot(player.x - F.stalls[i].x, player.z - F.stalls[i].z); p.material.opacity = (G ? .25 : .55) + .3 * Math.sin(time * 3 + i) + (d < PAD_R ? .2 : 0); p.scale.setScalar(1 + .06 * Math.sin(time * 3 + i)); }
    if (busy) return;
    if (!nearHint && dc < 26) { nearHint = true; guide?.first('fair', 'mira', ['🎡', '🎯', '🎳', '🎣']); }
    if (G) {
      G.t += dt; const st = F.stalls[G.i];
      if (Math.hypot(player.x - st.x, player.z - st.z) > WALK_AWAY) { end(true); return; }
      life.blocked = true; G.game.update(dt, time); paintChip(G.game.prog());
      if (G.done) { doneLinger += dt; if (doneLinger > 3.4) end(false); }
      return;
    }
    // sin juego: ¿hay una marca cerca?
    let cand = -1, cd = 1e9;
    for (let i = 0; i < F.stalls.length; i++) { const st = F.stalls[i], d = Math.hypot(player.x - st.x, player.z - st.z); if (d > PAD_R + 2.5) armed[i] = true; if (d < PAD_R && Math.abs(player.y - 25) < 4 && armed[i] && d < cd) { cd = d; cand = i; } }
    if (cand >= 0) {
      if (shownI !== cand) { shownI = cand; bubIcon.textContent = F.stalls[cand].icon; bub.style.display = 'flex'; sfx('pop'); }
      const p = screenOf(F.stalls[cand].x, 27.9, F.stalls[cand].z); if (p) { if (!bz) bz = parseFloat(getComputedStyle(bub).zoom) || 1; bub.style.left = p.x / bz + 'px'; bub.style.top = p.y / bz + 'px'; bub.style.display = 'flex'; } else bub.style.display = 'none';
      dwell = cd < 2.4 ? dwell + dt : 0; if (dwell > DWELL) start(cand);
    } else { dwell = 0; if (shownI >= 0) { shownI = -1; bub.style.display = 'none'; } }
  }

  const dbg = {
    stalls: F.stalls, group, ctx,
    get state() { return { active: G ? { id: G.id, i: G.i, done: G.done, coins: G.coins, ...G.game.prog() } : null, shown: shownI, wins: save.get().life?.fairWins || 0, armed: [...armed] }; },
    get game() { return G ? G.game.debug : null; },
    get bubble() { return bub; }, get actBtn() { return actBtn; }, exitBtn: exitB,
    teleport(i, dz = 0) { const st = F.stalls[i]; tp?.(st.x, st.z + dz, 0); },
    start, stop: () => end(true), tapBubble: () => bub.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })),
    hit() { return G ? (G.game.debug.hit ? G.game.debug.hit() : G.game.debug.grab ? G.game.debug.grab() : G.game.debug.throwBall()) : null; },
    autoComplete() { if (G) G.game.debug.autoComplete(); },
  };
  return {
    update, start, stop: end, debug: dbg,
    get active() { return !!G; },
    dispose() {
      dead = true; end(true); for (const n of nodes) n.remove(); for (const s of [...sprites]) dropSprite(s); for (const m of mats.values()) m.dispose(); for (const t of texCache.values()) t.dispose();
      for (const m of disposables) m.dispose(); padG.dispose(); gTex?.dispose(); scene.remove(group);
    },
  };
}
