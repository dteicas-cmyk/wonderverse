// Plan de misiones (ciudad): UNA misión cada vez, que llega por una llamada 📞; al terminarla no vuelve y salta la siguiente. Van por tandas
// (la 1.ª de 8, las demás de 5); desde la 8.ª se generan solas y no se acaban nunca. Panel 📋: hechas, la de ahora y las que quedan.
// Las misiones en sí viven en life.js (recados), builds.js (obras) y events.js (eventos): aquí solo se decide cuál toca y se escucha cómo acaba.
// Hilo conductor: llama la mascota y manda a Ian con quien le espera (los recados se cuentan allí, life.js fase 'meet').
// Todo con dibujos y números; ningún texto para el niño. Sin insistir: el timbre suena una vez; si dice que no (❌) o deja la misión a medias, no se
// vuelve a llamar ('off') hasta que él elija una en el panel 📋 (cualquiera de las que quedan) o vuelva a entrar. A la 3.ª vez que deja una, baja de tamaño.
// Ciclo: 'idle' (cuenta atrás) → 'ring' (llamada) → 'on' (en marcha) → hecha → 'idle'.
// Guardado: save.life.plan = { t: tanda, list: [{ k: 'life'|'build'|'event', id, lv, done, q }], total: misiones hechas }.
import { MISSIONS, NEIGHBORS, missionDef } from './life.js';
import { DEFS } from './builds.js';
import { EVENTS } from './events.js';
import { playLine } from '../core/voices.js';
import { petSVG, formFor } from '../core/pet.js';

const E = (k, id, lv = 0) => [k, id, lv];
export const TANDAS = [
  [E('life', 'pizza'), E('life', 'gatito'), E('event', 'abuelito'), E('life', 'flores'), E('build', 'caseta'), E('life', 'patitos'), E('life', 'globo-arbol'), E('event', 'camion')],
  [E('life', 'carta', 1), E('event', 'perro'), E('build', 'parada'), E('life', 'pelota', 1), E('event', 'virus')],
  [E('life', 'basura', 1), E('event', 'medicinas'), E('build', 'picnic'), E('life', 'gatito-tejado'), E('event', 'simulacro')],
  [E('life', 'helado', 2), E('event', 'animales'), E('build', 'puente'), E('life', 'llave', 2), E('event', 'robot')],
  [E('life', 'regalo', 2), E('event', 'castillo'), E('event', 'mascota'), E('life', 'peluche', 2), E('event', 'delfin')],
  [E('life', 'medicina', 2), E('event', 'manzanas'), E('event', 'pista'), E('life', 'patitos', 2), E('event', 'gallina')],
  [E('life', 'flores', 3), E('event', 'hojas'), E('event', 'helados'), E('life', 'pizza', 3), E('event', 'portal')],
];
const FIRST = 8, NEXT = 12, MAX_LV = 4, RINGS = [0, 2, 4], SHRINK = 20, TALK = 3.5;
const entry = ([k, id, lv]) => ({ k, id, lv, done: false, q: 0 });
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };

// La tanda t. prev = la anterior (desde la 8.ª no se repite ninguna misión de la anterior).
export function makeTanda(t, prev = []) {
  if (t <= TANDAS.length) return TANDAS[t - 1].map(entry);
  const used = new Set(prev.map(e => e.k + ':' + e.id)), free = (k, ids) => shuffle(ids.filter(id => !used.has(k + ':' + id)));
  const life = free('life', MISSIONS.filter(m => !m.roof).map(m => m.id)).slice(0, 3), ev = free('event', EVENTS.map(e => e.id)).filter(id => !life.includes(id)).slice(0, 2), lv = t >= 10 ? 4 : 3;
  return [['life', life[0], lv], ['event', ev[0], 0], ['life', life[1], lv], ['event', ev[1], 0], ['life', life[2], lv]].map(entry);
}

// Guardado raro o a medias → se rehace la tanda (si se sabe cuál) o se empieza por la 1.ª.
export function readPlan(p) {
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const known = { life: id => MISSIONS.some(m => m.id === id), build: id => DEFS.some(d => d.id === id), event: id => EVENTS.some(e => e.id === id) };
  const obj = p && typeof p === 'object' && !Array.isArray(p), t = obj && int(p.t, 1, 100000) ? p.t : 1, total = obj && int(p.total, 0, 1e7) ? p.total : 0;
  let ok = obj && p.t === t && Array.isArray(p.list) && p.list.length === (t <= TANDAS.length ? TANDAS[t - 1].length : 5);
  ok = ok && p.list.every((e, i) => e && typeof e === 'object' && Object.hasOwn(known, e.k) && known[e.k](e.id) && int(e.lv, 0, MAX_LV) && int(e.q, 0, 2) && typeof e.done === 'boolean'
    && (t > TANDAS.length ? p.list.findIndex(o => o?.id === e.id && o?.k === e.k) === i : e.k === TANDAS[t - 1][i][0] && e.id === TANDAS[t - 1][i][1]));
  ok = ok && p.list.some(e => !e.done); // una tanda entera hecha no se guarda nunca
  return { t, total, list: ok ? p.list.map(({ k, id, lv, done, q }) => ({ k, id, lv, done, q })) : makeTanda(t) };
}

export function createPlan({ host, save, life, builds, events, sfx, guide, busy = () => false }) {
  const saved = save.get().life?.plan;
  let { t, list, total } = readPlan(saved);
  let dead = false, phase = 'idle', cd = FIRST, ringT = 0, rings = 0, sel = -1, talkT = 0, lostT = 0, mute = false;
  let celeb = null, celebT = 0, openT = 0, isOpen = false, shell = null;
  const persist = () => { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.plan = { t, total, list: list.map(e => ({ ...e })) }; }); save.saveNow?.(); };
  const index = () => (list[sel] && !list[sel].done ? sel : list.findIndex(e => !e.done)); // la elegida en el panel o, si no, la primera sin hacer
  const current = () => list[index()];
  const running = () => life.busy || builds.active || events.active;
  const overlay = () => document.documentElement.classList.contains('wv-ov');

  // ---- cómo se dibuja cada misión ----
  function info(e, i) {
    if (e.k === 'life') {
      const d = missionDef(e.id, e.lv), nbi = (i + t - 1) % NEIGHBORS.length;
      return { nbi, who: NEIGHBORS[nbi].face, icon: d.done || d.item || d.thing, line: ['menta', 'vamos'] };
    }
    if (e.k === 'build') { const d = DEFS.find(q => q.id === e.id); return { who: '👷', icon: d.icon, ask: d.ask, line: ['vecino', e.id] }; }
    const d = EVENTS.find(q => q.id === e.id);
    return { who: e.id === 'abuelito' ? '👴' : '', icon: d.icon, ask: [d.icon, '❓'], line: e.id === 'abuelito' ? ['abuelito', 'perdido'] : ['menta', 'vamos'] };
  }

  // ---- pantalla: tarjeta de llamada, botón 📋 ----
  const el = (css, txt, tag = 'div') => { const n = document.createElement(tag); n.style.cssText = css; if (txt != null) n.textContent = txt; return n; };
  const tap = (b, fn) => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
  const isolate = n => { for (const e of ['pointerdown', 'touchstart', 'mousedown']) n.addEventListener(e, ev => ev.stopPropagation(), { passive: true }); };
  const anim = (n, kf, o) => { try { return n.animate(kf, o); } catch { return null; } };
  const style = el('', null, 'style');
  style.textContent = '@keyframes wvPlanShake{0%,60%,100%{rotate:0deg}10%,30%,50%{rotate:-14deg}20%,40%{rotate:14deg}}@keyframes wvPlanBeat{0%,100%{scale:1}50%{scale:1.12}}'
    + '@keyframes wvPlanGlow{0%,100%{box-shadow:0 0 12px 3px rgba(255,200,60,.6)}50%{box-shadow:0 0 34px 12px rgba(255,214,90,.95)}}.wv-ov .wv-plan-card{display:none!important}';
  document.head.append(style);
  const DARK = 'background:linear-gradient(#1c1f33,#0d0e1a);border:3px solid #d9b45a;box-shadow:0 0 0 2px rgba(0,0,0,.55),0 0 18px rgba(255,205,100,.45),0 8px 16px rgba(0,0,0,.4)';
  const card = el('position:absolute;left:50%;transform:translateX(-50%);z-index:8;display:none;align-items:center;gap:12px;width:max-content;touch-action:none'); card.className = 'wv-plan-card'; isolate(card);
  const faceBox = el('width:76px;height:76px;flex:none;border-radius:50%;background:radial-gradient(#fff8dc,#ffd978);border:4px solid #d9b45a;font-size:50px;line-height:1;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden');
  const what = el('display:flex;align-items:center;gap:8px;font-size:56px;line-height:1;white-space:nowrap;color:#ffd978;font-weight:800;font-family:ui-rounded,system-ui,sans-serif');
  const call = el('flex:none;border-radius:50%;border:5px solid #fff;padding:0;cursor:pointer;line-height:1;display:flex;align-items:center;justify-content:center;touch-action:none;background:linear-gradient(#b8f5a0,#34b54a);box-shadow:0 6px 0 #2f8f3a,0 10px 16px rgba(0,0,0,.35)', null, 'button');
  const phone = el('pointer-events:none;display:block', '📞', 'span'); call.append(phone); call.setAttribute('aria-label', 'Contestar');
  const no = el('flex:none;width:80px;height:80px;border-radius:50%;border:5px solid #fff;padding:0;cursor:pointer;font-size:40px;line-height:1;display:flex;align-items:center;justify-content:center;touch-action:none;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 6px 0 #c9453a,0 10px 16px rgba(0,0,0,.35)', '❌', 'button'); no.setAttribute('aria-label', 'Ahora no');
  card.append(faceBox, what, call, no); host.append(card);
  tap(call, () => answer()); tap(no, () => decline());
  function paintPet() { // la cara de la mascota, como en la tarjeta de la guía
    faceBox.textContent = '';
    try { const svg = petSVG(formFor(save.get().pet), 'happy', { suit: false }); svg.style.cssText = 'position:absolute;left:-6px;top:-16px;width:80px;height:80px'; faceBox.append(svg); } catch { faceBox.textContent = '🐲'; }
  }
  let look = '', shown = '';
  function paintCard() { // '' (nada), 'big' (llamada), 'small' (solo el 📞), 'talk' (qué hay que hacer)
    const want = phase === 'ring' ? (ringT < SHRINK ? 'big' : 'small') : phase === 'on' && talkT > 0 ? 'talk' : '';
    const e = current(), port = host.clientHeight > host.clientWidth;
    card.style.top = (want === 'talk' ? (e?.k === 'event' ? 310 : port ? 340 : 200) : port ? 226 : 72) + 'px';
    const key = want + (e ? e.k + e.id + e.lv : '');
    shown = want; if (key === look) return; look = key;
    if (!want) { card.style.display = 'none'; return; }
    const m = info(e, index()), big = want === 'big';
    card.style.display = 'flex';
    card.style.cssText += want === 'small' ? ';padding:0;background:none;border:0;box-shadow:none;border-radius:0' : ';padding:8px 14px 8px 10px;border-radius:60px;' + DARK;
    faceBox.style.display = want === 'small' ? 'none' : 'flex'; paintPet();
    what.style.display = want === 'small' ? 'none' : 'flex'; what.textContent = '';
    for (const ic of want === 'talk' ? m.ask : [m.who, m.icon].filter(Boolean)) what.append(el('font-size:' + (want === 'talk' && m.ask.length > 3 ? 44 : 56) + 'px', ic, 'span'));
    call.style.display = want === 'talk' ? 'none' : 'flex'; no.style.display = big ? 'flex' : 'none';
    const s = big ? 96 : 84; call.style.width = call.style.height = s + 'px'; call.style.fontSize = (big ? 52 : 44) + 'px';
    phone.style.animation = big ? 'wvPlanShake 1s linear infinite' : ''; call.style.animation = big ? '' : 'wvPlanBeat 1.1s ease-in-out infinite';
    if (big) anim(card, [{ scale: .2, opacity: 0 }, { scale: 1.08, opacity: 1, offset: .7 }, { scale: 1, opacity: 1 }], { duration: 420, easing: 'ease-out' });
  }

  const btn = el('position:absolute;left:218px;top:208px;width:88px;height:88px;border-radius:50%;border:5px solid #e0a41a;padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#3a2d7a,#141235);box-shadow:0 7px 0 #7a5a12,0 0 16px rgba(255,200,60,.45),0 12px 18px rgba(0,0,0,.35)', null, 'button');
  btn.setAttribute('aria-label', 'Plan de misiones');
  const leftMark = el('position:absolute;right:-12px;top:-10px;min-width:38px;height:38px;border-radius:20px;background:#ff5a4a;border:3px solid #fff;color:#fff;font:800 24px/38px system-ui,sans-serif;pointer-events:none', '', 'span');
  btn.append(el('font-size:52px;line-height:1;pointer-events:none', '📋', 'span'), leftMark); host.append(btn);
  tap(btn, () => (isOpen ? close() : open()));
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(e, () => { btn.style.transform = ''; });
  btn.addEventListener('pointerdown', () => { btn.style.transform = 'translateY(6px)'; });
  const paintBtn = () => { leftMark.textContent = list.filter(e => !e.done).length; };

  // ---- panel ----
  function paint() {
    if (!shell) return;
    const body = shell.body; body.textContent = '';
    const W = host.clientWidth, H = host.clientHeight, n = list.length, done = list.filter(e => e.done).length, cur = index();
    // cabecera: ✅ hechas / todas, barra y 🏆 de tandas terminadas
    const head = el('position:absolute;left:24px;right:140px;top:20px;height:96px;display:flex;align-items:center;gap:18px;font:800 40px/1 ui-rounded,system-ui,sans-serif;color:#ffd978');
    const bar = el('flex:1;max-width:340px;height:30px;border-radius:16px;background:#2b2e45;border:3px solid #d9b45a;overflow:hidden'); bar.append(el(`height:100%;width:${done / n * 100}%;background:linear-gradient(#b8f5a0,#34b54a)`));
    head.append(el('font-size:58px', '📋'), el('white-space:nowrap', `✅ ${done} / ${n}`), bar, el('white-space:nowrap', `🏆 ${t - 1}`)); body.append(head);
    // el camino: casillas en orden, ida y vuelta por filas, unidas
    const cols = W > H ? Math.min(n, n > 5 ? 4 : 5) : 2, rows = Math.ceil(n / cols), TOP = 140, gap = 34;
    const S = Math.floor(Math.min(210, (W - 48 - gap * (cols - 1)) / cols, (H - TOP - 30 - gap * (rows - 1)) / rows));
    const x0 = (W - cols * S - (cols - 1) * gap) / 2, y0 = TOP + Math.max(0, (H - TOP - 30 - rows * S - (rows - 1) * gap) / 2);
    const pos = list.map((_, i) => { const r = (i / cols) | 0, c = r % 2 ? cols - 1 - (i % cols) : i % cols; return { x: x0 + c * (S + gap), y: y0 + r * (S + gap) }; });
    for (let i = 1; i < n; i++) {
      const a = pos[i - 1], b = pos[i], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
      body.append(el(`position:absolute;left:${a.x + S / 2}px;top:${a.y + S / 2 - 8}px;width:${L}px;height:16px;border-radius:8px;transform-origin:0 50%;transform:rotate(${Math.atan2(dy, dx)}rad);background:${list[i - 1].done ? '#ffd23f' : '#3a3e63'}`));
    }
    list.forEach((e, i) => {
      const m = info(e, i), state = e.done ? 'done' : i === cur ? 'now' : 'todo';
      const tile = el(`position:absolute;left:${pos[i].x}px;top:${pos[i].y}px;width:${S}px;height:${S}px;box-sizing:border-box;border-radius:28px;cursor:pointer;touch-action:none;display:flex;align-items:center;justify-content:center;font-size:${Math.round(S * .5)}px;line-height:1;`
        + (state === 'done' ? 'background:linear-gradient(135deg,#1f5a34,#123a24);border:6px solid #5ee07a' : state === 'now' ? 'background:linear-gradient(135deg,#4a3a10,#2a2170);border:7px solid #ffd23f;animation:wvPlanGlow 1.4s ease-in-out infinite' : 'background:#171a2e;border:5px solid #3a3e63'));
      tile.dataset.i = i; tile.dataset.state = state;
      tile.append(el(state === 'todo' ? 'opacity:.6;filter:grayscale(.45);pointer-events:none' : 'pointer-events:none', m.icon));
      const badge = state === 'done' ? '✅' : state === 'now' ? (phase === 'ring' ? '📞' : '▶️') : '';
      if (badge) tile.append(el(`position:absolute;right:-8px;bottom:-8px;font-size:${Math.round(S * .28)}px;line-height:1;pointer-events:none`, badge));
      if (e.lv > 0) tile.append(el(`position:absolute;left:0;right:0;top:4px;text-align:center;font-size:${Math.round(S * .13)}px;color:#ffd978;pointer-events:none`, '●'.repeat(e.lv)));
      tap(tile, () => {
        if (!e.done && e !== current() && phase !== 'on') { sel = i; close(); wait(1e9); answer(); return; } // elige otra de las que quedan
        if (e !== current()) { sfx(e.done ? 'star' : 'tap'); anim(tile, e.done ? [{ filter: 'brightness(1)' }, { filter: 'brightness(1.9)', scale: 1.06 }, { filter: 'brightness(1)' }] : [{ translate: '0 0' }, { translate: '-7px 0' }, { translate: '7px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 420 }); return; }
        const start = phase !== 'on'; close(); if (start) answer();
      });
      body.append(tile);
    });
  }
  function open() {
    if (isOpen || dead) return false;
    if (phase !== 'on') settle();
    isOpen = true; sfx('pop'); document.documentElement.classList.add('wv-ov');
    const root = el('position:absolute;inset:0;z-index:12;background:radial-gradient(ellipse at 30% 0%,#2a2170,#0d0b2a 60%,#05040f);overflow:hidden;touch-action:none'); root.className = 'wv-plan-panel'; isolate(root);
    const body = el('position:absolute;inset:0');
    const x = el('position:absolute;right:22px;top:18px;z-index:13;width:96px;height:96px;border-radius:50%;border:6px solid #e0a41a;padding:0;cursor:pointer;font-size:52px;line-height:1;background:linear-gradient(#ffb0a8,#ff6f63);box-shadow:0 7px 0 #c9453a,0 12px 18px rgba(0,0,0,.3);touch-action:none;display:flex;align-items:center;justify-content:center', '✖️', 'button');
    x.setAttribute('aria-label', 'Cerrar plan'); tap(x, () => close());
    root.append(body, x); host.append(root); shell = { root, body, x }; paint();
    anim(root, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    return true;
  }
  function close() { if (!isOpen) return; isOpen = false; document.documentElement.classList.remove('wv-ov'); sfx('tap'); shell.root.remove(); shell = null; }
  const onResize = () => paint();
  window.addEventListener('resize', onResize);

  // ---- el ciclo ----
  // Deja la misión hecha; si era la última de la tanda, premio y tanda nueva (la fiesta y el panel salen un momento después).
  function markDone() {
    const e = current(); e.done = true; e.q = 0; sel = -1; total++;
    if (index() < 0) { const coins = t === 1 ? 50 : 30; life.give(coins, 0); celeb = coins; celebT = 3.5; const prev = list; t++; list = makeTanda(t, prev); }
    persist(); paintBtn(); paint();
  }
  // Una obra que el niño ya construyó se da por hecha en silencio cuando le llega el turno.
  function settle() { for (let k = 0; k < 8; k++) { const e = current(); if (e.k !== 'build' || !builds.complete(e.id)) return; markDone(); } }
  function wait(s) { phase = 'idle'; cd = s; talkT = 0; lostT = 0; }
  function ring() { settle(); if (celeb != null) return wait(NEXT); phase = 'ring'; ringT = 0; rings = 0; guide?.hide?.(); }
  function off() { phase = 'off'; talkT = 0; lostT = 0; } // sin llamadas: la misión espera en el panel
  function decline() { if (phase !== 'ring') return false; sfx('tap'); off(); anim(btn, [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 900, easing: 'ease-in-out' }); paintCard(); paint(); return true; } // el 📋 bota: ahí se queda
  function answer() {
    if (dead || phase === 'on' || busy() || running()) return false;
    settle();
    const e = current(), m = info(e, index());
    const ok = e.k === 'life' ? life.start(e.id, m.nbi, e.lv) : e.k === 'build' ? builds.start(e.id) : events.start(e.id);
    if (!ok) return false;
    phase = 'on'; talkT = e.k === 'life' ? 0 : TALK; /* en los recados basta el ➡️ del HUD: lo cuenta el vecino */ lostT = 0; playLine(m.line[0], m.line[1]); paintCard(); paint();
    return true;
  }
  const mine = (k, id) => { const e = current(); return !mute && phase === 'on' && e.k === k && e.id === id; };
  function onDone(k, id) { if (!mine(k, id)) return; wait(NEXT); markDone(); paintCard(); }
  function onQuit(k, id) { if (!mine(k, id)) return; const e = current(); if (++e.q >= 3) { e.q = 0; e.lv = Math.max(0, e.lv - 1); } off(); persist(); paintCard(); paint(); }
  life.onDone = id => onDone('life', id); life.onQuit = id => onQuit('life', id);
  builds.onDone = id => onDone('build', id); builds.onQuit = id => onQuit('build', id);
  events.onDone = id => onDone('event', id); events.onQuit = id => onQuit('event', id);
  events.onCut = id => { if (!mine('event', id)) return; wait(NEXT); paintCard(); paint(); }; // lo cortó la feria o un oficio: pausa, sin contar

  function party() {
    const w = el('position:absolute;left:50%;top:42%;font-size:220px;line-height:1;pointer-events:none;z-index:11;filter:drop-shadow(0 0 30px #ffd23f)', '🏆'); host.append(w);
    const a = anim(w, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.2)', offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', offset: .8 }, { transform: 'translate(-50%,-80%) scale(.4)', opacity: 0 }], { duration: 2200, easing: 'ease-out' });
    if (a) a.finished.then(() => w.remove(), () => w.remove()); else w.remove();
    life.celebrate(celeb, 0); celeb = null; openT = 2;
  }
  function update(dt, stop = busy()) {
    if (dead) return;
    if (stop) { card.style.display = 'none'; look = ''; return; }
    if (celeb != null) { if ((celebT -= dt) <= 0 && !overlay()) party(); }
    else if (openT > 0) { if ((openT -= dt) <= 0 && !overlay()) open(); }
    if (phase === 'idle') {
      if (!running() && !overlay() && celeb == null && openT <= 0 && (cd -= dt * (life.timeScale || 1)) <= 0) ring();
    } else if (phase === 'ring') {
      if (!overlay()) {
        ringT += dt;
        if (rings < RINGS.length && ringT >= RINGS[rings]) { rings++; sfx('ring'); }
      }
    } else if (phase === 'on') {
      if (talkT > 0) talkT -= dt;
      if (running()) lostT = 0; else if ((lostT += dt) > 1) wait(NEXT); // por si algo la cierra sin avisar
    }
    paintCard();
  }

  // ---- pruebas ----
  function silence() { mute = true; if (life.busy) life.abandon(); if (builds.active) builds.abandon(); if (events.active) events.stop(true); mute = false; }
  function completeNow() { silence(); const id = current().id; wait(NEXT); markDone(); paintCard(); return id; }
  function setTanda(n) { silence(); t = Math.max(1, n | 0); list = makeTanda(t, list); sel = -1; celeb = null; openT = 0; wait(FIRST); persist(); paintBtn(); paint(); paintCard(); }
  function reset() { total = 0; setTanda(1); }

  if (!saved || JSON.stringify(saved) !== JSON.stringify({ t, total, list })) persist();
  paintBtn();
  return {
    update, answer, decline, noBtn: no, open, close, completeNow, reset, setTanda, btn, card, callBtn: call,
    get state() { const e = current(), i = index(); return { phase, t, total, i, k: e.k, id: e.id, lv: e.lv, q: e.q, cd, ringT, card: card.style.display === 'none' ? '' : shown, open: isOpen, nb: e.k === 'life' ? info(e, i).nbi : null }; },
    get list() { return list.map(e => ({ ...e })); },
    get countdown() { return cd; }, set countdown(v) { cd = v; },
    dispose() { if (isOpen) close(); dead = true; window.removeEventListener('resize', onResize); card.remove(); btn.remove(); style.remove(); },
  };
}
