// Plaza: casa de la mascota y puerta a los minijuegos.
import { el, bigBtn, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { GAMES } from '../games/index.js';
import { sfx, say, pop } from '../core/audio.js';
import * as save from '../core/save.js';
import { suitOn, hasSuit, setSuit } from '../core/rewards.js';
import { petSVG, eggSVG, shellPiece, starPiece, formFor } from '../core/pet.js';

const PET_LINES = [null, null, ['menta', 'muy-bien'], null]; // frases al tocar a la mascota que tienen clip
const PHRASES = ['¡Ji, ji!', '¡Me gusta jugar contigo!', '¡Qué divertido!', '¡Eres mi amigo!'];
const PET_ICONS = [['😄'], ['❤️', '🎮'], ['🎈'], ['🤗', '❤️']]; // lo que dicen las frases, en dibujos
const SLEEP_MS = 20000; // sin toques, la mascota se duerme

// Pequeña escena con hexágonos: plaza con fuente en el centro, casas y árboles detrás.
const PIECES = [ // [tile, ancho %, izquierda %, arriba %], de atrás hacia delante
  [10, 20, 2, 2], [12, 20, 78, 4], [11, 20, 20, -4], [13, 20, 60, -2],
  [92, 40, 30, 2],
  [125, 24, 9, 30], [127, 24, 67, 30],
];

export function mount(root) {
  const stage = el('div', { className: 'plaza-stage' });
  for (const [n, w, l, t] of PIECES) {
    const i = el('img', { src: `assets/tiles/tile${n}.png`, alt: '', draggable: false });
    i.style.cssText = `width:${w}%;left:${l}%;top:${t}%`;
    stage.append(i);
  }
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const holder = el('div', { className: 'pet', role: 'button', ariaLabel: 'Mascota' });
  const art = el('div', { className: 'pet-art' });
  holder.append(art);
  stage.append(holder);
  const p = save.get().pet;
  let form = p.hatched ? formFor(p) : 0, emo = 'happy', busy = false, cracks = 0, sleepT = 0;

  const showPet = (f, e) => { form = f; emo = e; holder.classList.remove('egg'); art.replaceChildren(petSVG(f, e)); };
  const feel = (e, back, ms) => { showPet(form, e); if (back) later(() => showPet(form, back), ms); };
  // Lluvia de piezas (cáscara o estrellitas) desde el centro de la mascota.
  const fx = (n, make, cls = '') => {
    const box = el('div', { className: 'fx' });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = 90 + Math.random() * 70;
      const d = el('div', { className: cls }, make());
      d.style.cssText = `--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r * 0.7 - 50}px;--r:${(Math.random() - .5) * 600}deg`;
      box.append(d);
    }
    holder.append(box); later(() => box.remove(), 1300);
  };
  const resetSleep = () => {
    clearTimeout(sleepT);
    sleepT = later(() => { if (p.hatched && !busy && emo === 'happy') showPet(form, 'sleepy'); }, SLEEP_MS);
  };

  const hatch = () => {
    busy = true; sfx('party'); say('¡Hola! ¡Soy tu amigo!', { icons: ['👋', '❤️'], anchor: holder, line: ['menta', 'hola-amigo'] });
    fx(7, shellPiece); fx(8, starPiece, 'st');
    showPet(0, 'surprised');
    save.update(s => { s.pet.hatched = true; s.pet.form = 0; });
    p.hatched = true;
    later(() => showPet(0, 'excited'), 900);
    later(() => { showPet(0, 'happy'); busy = false; resetSleep(); }, 2700);
  };
  // Evolución: brillo + estrellas cuando la forma cambió desde la última visita.
  const evolve = (to) => {
    busy = true; holder.classList.add('glow');
    later(() => { sfx('party'); say('¡Mira, he crecido!', { icons: ['⬆️', '🌟'], anchor: holder, line: ['menta', 'crecido'] }); fx(10, starPiece, 'st'); showPet(to, 'excited'); save.update(s => { s.pet.form = to; }); }, 700);
    later(() => { holder.classList.remove('glow'); showPet(to, 'happy'); busy = false; resetSleep(); }, 3000);
  };

  if (!p.hatched) {
    holder.classList.add('egg'); art.append(eggSVG(0));
  } else {
    const prev = Math.min(2, p.form | 0), to = form;
    showPet(prev, 'happy'); resetSleep();
    if (to > prev) later(() => evolve(to), 600);
  }

  holder.addEventListener('pointerup', () => {
    if (busy) return;
    if (!p.hatched) {                           // tocar el huevo: 1 grieta, 2 grietas, 3 estalla
      cracks++;
      holder.classList.remove('wobble'); void holder.offsetWidth; holder.classList.add('wobble');
      if (cracks >= 3) return hatch();
      cracks === 1 ? sfx('tap') : pop();
      art.replaceChildren(eggSVG(cracks));
      return;
    }
    resetSleep();
    if (emo === 'sleepy') { feel('surprised', 'happy', 1000); sfx('tap'); return; }
    pop(); const pi = Math.floor(Math.random() * PHRASES.length); say(PHRASES[pi], { key: 'pet', gap: 2500, soft: true, icons: PET_ICONS[pi], anchor: holder, line: PET_LINES[pi] });
    busy = true; fx(5, starPiece, 'st'); feel('excited', 'happy', 1800);
    later(() => { busy = false; }, 1800);
  });
  // Casco: solo si ya se ganó el traje. Un toque grande lo pone o lo quita.
  if (p.hatched && hasSuit()) {
    const hb = el('button', { ariaLabel: 'Traje', textContent: '🧑‍🚀', className: 'suit-btn' });
    hb.style.cssText = 'position:absolute;right:24px;top:24px;width:96px;height:96px;border-radius:50%;border:6px solid #fff;padding:0;font-size:56px;cursor:pointer;z-index:6;touch-action:manipulation;background:linear-gradient(#bfeaff,#7fc8ee);box-shadow:0 7px 0 #4f93bd,0 10px 18px rgba(0,0,0,.25)';
    const paint = () => { hb.style.opacity = suitOn() ? 1 : .55; };
    hb.addEventListener('pointerup', () => { setSuit(!suitOn()); paint(); sfx('pop'); say(suitOn() ? '¡Traje espacial!' : '¡Sin traje!', { icons: suitOn() ? ['🧑‍🚀', '✨'] : ['🧑‍🚀', '❌'], line: ['menta', suitOn() ? 'traje' : 'sin-traje'] }); if (!busy) showPet(form, emo); });
    paint(); root.append(hb);
  }
  const row = el('div', { className: 'cards' });
  for (const g of GAMES) row.append(bigBtn(g.icon, () => go('game', { id: g.id }), { label: g.name, cls: 'card-btn' }));
  root.append(el('div', { className: 'plaza-bg' }), backBtn(() => go('island')), stage, row);
  return () => { timers.forEach(clearTimeout); };
}
