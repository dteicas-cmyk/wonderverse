// Ciudad viva V-6 (parte 2): la amiga guía. Una tarjeta arriba a la derecha con la cara de Menta y un bocadillo de 2-4 dibujos (nada de texto);
// suena su voz grabada (playLine) si existe, y si no, igual se ve. Se esconde sola a los ~6 s o al tocarla. Cola: si hay una, la siguiente espera.
// Guardado: life.seen = { clase: true } (las "primeras veces" salen una sola vez) y life.tipI (consejo que toca al empezar; da la vuelta).
// Nunca lanza errores: todo va en try/catch (como voices.js).
import { petSVG, formFor } from '../core/pet.js';
import { playLine } from '../core/voices.js';

// Consejos que rotan al empezar cada partida en la ciudad: [clave de voz, dibujos, nombre para saber si ya no hace falta].
export const TIPS = [
  ['tip-estrellas', ['🔍', '⭐'], 'stars'], ['tip-vecinos', ['🧑', '❗', '🤝']], ['tip-mapa', ['🗺️', '👆', '➡️']], ['tip-patitos', ['💧', '🦆'], 'ducks'],
  ['tip-tesoro', ['❌', '⛏️', '💰'], 'treasures'], ['tip-album', ['📒', '⭐', '🦆'], 'album'], ['tip-coches', ['🏍️', '🚙', '🚁']], ['tip-huevos', ['🥚', '❓'], 'eggs'], ['tip-pegatinas', ['🏷️', '🔍'], 'stickers'],
];
const SHOW_MS = 6000, GAP_MS = 500;

export function createGuide({ host, save, say, sfx, busy }) {
  const readLife = () => { const l = save.get().life; return l && typeof l === 'object' ? l : {}; };
  const lifeW = fn => { try { save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); fn(l); }); } catch {} };
  let dead = false, cur = null, tid = 0, qid = 0, introT = 0, progress = null;
  const queue = [];

  // Tarjeta: cara de Menta (el mismo dibujo de la mascota) + bocadillo de dibujos.
  const card = document.createElement('div');
  card.setAttribute('aria-hidden', 'true');
  card.style.cssText = 'position:absolute;right:14px;top:14px;z-index:9;display:none;align-items:center;gap:6px;padding:8px 10px 8px 8px;border-radius:56px;background:#fffdf6;border:5px solid #fff;box-shadow:0 0 0 3px #7fd9bf,0 10px 20px rgba(0,0,0,.3);touch-action:none;cursor:pointer;max-width:calc(100% - 28px);transform-origin:100% 0';
  const face = document.createElement('div');
  face.style.cssText = 'width:88px;height:88px;flex:none;border-radius:50%;background:radial-gradient(#e9fff7,#a8ecd6);border:4px solid #7fd9bf;overflow:hidden;position:relative;pointer-events:none';
  const talk = document.createElement('div');
  talk.style.cssText = 'display:flex;align-items:center;gap:6px;padding:6px 16px;border-radius:34px;background:#fff;border:3px solid #cdeee3;font-size:50px;line-height:1.1;pointer-events:none;white-space:nowrap';
  card.append(face, talk); host.append(card);
  for (const e of ['pointerdown', 'touchstart', 'mousedown']) card.addEventListener(e, ev => { ev.stopPropagation(); if (e === 'pointerdown') { ev.preventDefault(); hide(); } }, { passive: false });

  function paintFace() {
    try {
      face.textContent = '';
      const svg = petSVG(formFor(save.get().pet), 'happy', { suit: false });
      svg.style.cssText = 'position:absolute;left:-14px;top:-14px;width:116px;height:116px'; face.append(svg);
    } catch { face.textContent = '🐲'; face.style.cssText += ';font-size:56px;display:flex;align-items:center;justify-content:center'; }
  }
  function anim(n, kf, o) { try { return n.animate(kf, { fill: 'forwards', ...o }); } catch { return null; } }
  function hide() {
    if (!cur) return; clearTimeout(tid); const c = cur; cur = null;
    const a = anim(card, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 250, easing: 'ease-in' });
    setTimeout(() => { if (!cur) card.style.display = 'none'; }, 260);
    clearTimeout(qid); qid = setTimeout(next, GAP_MS); return c;
  }
  function next() {
    if (dead || cur) return;
    if (busy?.()) { qid = setTimeout(next, 400); return; } // cortina de carga puesta: espera
    const it = queue.shift(); if (!it) return;
    cur = it; paintFace(); talk.textContent = '';
    for (const ic of it.icons.slice(0, 4)) { const s = document.createElement('span'); s.textContent = ic; talk.append(s); }
    card.style.display = 'flex';
    anim(card, [{ transform: 'scale(.2) translateY(-30px)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .55 }, { transform: 'scale(.96)', offset: .78 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'ease-out' });
    try { sfx?.('pop'); } catch {}
    try { if (it.key) playLine('menta', it.key); } catch {}
    clearTimeout(tid); tid = setTimeout(hide, SHOW_MS);
  }
  function tell(key, icons) {
    try {
      if (dead || !Array.isArray(icons) || !icons.length) return false;
      if (queue.some(q => q.key === key) || cur?.key === key) return false;
      queue.push({ key, icons }); if (queue.length > 4) queue.shift();
      if (!cur) { clearTimeout(qid); qid = setTimeout(next, 0); }
      return true;
    } catch { return false; }
  }
  const seen = () => { const s = readLife().seen; return s && typeof s === 'object' ? s : {}; };
  function first(kind, key, icons) { // una sola vez en la vida de la partida, por clase
    try { if (seen()[kind]) return false; lifeW(l => { if (!l.seen || typeof l.seen !== 'object') l.seen = {}; l.seen[kind] = true; }); return tell(key, icons); } catch { return false; }
  }
  const mark = kind => lifeW(l => { if (!l.seen || typeof l.seen !== 'object') l.seen = {}; l.seen[kind] = true; });
  function intro(delay = 1500) { // al empezar la ciudad: un consejo, el siguiente de la rotación (mejor uno de algo aún por encontrar)
    try {
      clearTimeout(introT);
      introT = setTimeout(() => {
        if (dead) return;
        const l = readLife(), p = progress?.() || {}, n = TIPS.length; let i = Number.isInteger(l.tipI) ? ((l.tipI % n) + n) % n : 0, pick = i;
        for (let k = 0; k < n; k++) { const j = (i + k) % n, t = TIPS[j][2]; if (!t || !p[t]) { pick = j; break; } } // p[t] = true: ya está todo (no hace falta el consejo)
        lifeW(x => { x.tipI = (pick + 1) % n; });
        tell(TIPS[pick][0], TIPS[pick][1]);
      }, delay);
    } catch {}
  }
  return {
    tell, first, intro, mark, hide, card,
    setProgress(fn) { progress = fn; },
    get showing() { return cur ? cur.key : null; }, get queued() { return queue.map(q => q.key); }, get seen() { return { ...seen() }; },
    resetSeen() { lifeW(l => { l.seen = {}; l.tipI = 0; }); },
    dispose() { dead = true; clearTimeout(tid); clearTimeout(qid); clearTimeout(introT); card.remove(); },
  };
}
