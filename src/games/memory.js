// Minijuego 'memory' — Encuentra la pareja. Niveles: 2, 3 y 4 parejas.
import { el } from '../core/ui.js';
import { sfx, say } from '../core/audio.js';
import { backdrop } from '../core/scenery.js';

const ANIMALS = { '🐶': 'perro', '🐱': 'gato', '🐰': 'conejo', '🐻': 'oso', '🐼': 'panda', '🦊': 'zorro', '🐸': 'rana', '🐵': 'mono',
  '🐷': 'cerdo', '🐮': 'vaca', '🦁': 'león', '🐯': 'tigre', '🐔': 'gallina', '🐧': 'pingüino', '🐙': 'pulpo', '🐢': 'tortuga' };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function mount(stage, { level, onRound, onExit }) {
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const root = el('div', { className: 'mem' });
  stage.append(backdrop(), root);
  let lvl = level, helped = false;

  function board() {
    root.replaceChildren();
    const pairs = Math.min(4, Math.max(2, lvl + 1));
    const faces = shuffle(shuffle(Object.keys(ANIMALS)).slice(0, pairs).flatMap(f => [f, f]));
    const grid = el('div', { className: `mem-grid n${faces.length}` });
    const fx = el('div', { className: 'mem-fx' });
    root.append(grid, fx);
    const cards = faces.map((f, i) => {
      const c = el('button', { className: 'mem-card', ariaLabel: 'Carta' });
      c.innerHTML = `<span class="mem-in"><span class="mem-back"></span><span class="mem-face">${f}</span></span>`;
      c.dataset.face = f; c.dataset.i = i;
      return c;
    });
    grid.append(...cards);

    const useHelp = helped;
    let open = [], busy = true, misses = 0, streak = 0, found = 0;
    const flip = (c, on) => c.classList.toggle('up', on);

    // Ayuda: se enseñan todas las cartas un momento al empezar.
    if (useHelp) {
      cards.forEach(c => flip(c, true)); say('¡Mira bien!', { icons: ['👀'], line: ['menta', 'mira-bien'] });
      later(() => { cards.forEach(c => flip(c, false)); later(() => (busy = false), 500); }, 2400);
    } else later(() => (busy = false), 300);
    helped = false;

    function sparkle(c) {
      const r = c.getBoundingClientRect(), b = root.getBoundingClientRect();
      for (let k = 0; k < 6; k++) {
        const s = el('span', { className: 'mem-spark', textContent: '✨' });
        s.style.cssText = `left:${r.left - b.left + r.width / 2}px;top:${r.top - b.top + r.height / 2}px;--dx:${Math.cos(k * 1.05) * 90}px;--dy:${Math.sin(k * 1.05) * 90}px`;
        fx.append(s); later(() => s.remove(), 900);
      }
    }
    function confetti() {
      const cols = ['#ff8c42', '#4fd1b5', '#ffd23f', '#ff6b9d', '#7ec8e3', '#8fd16a'];
      for (let k = 0; k < 40; k++) {
        const s = el('span', { className: 'mem-conf' });
        s.style.cssText = `left:${Math.random() * 100}%;background:${cols[k % 6]};--d:${1.8 + Math.random() * 1.6}s;--l:${Math.random() * .6}s;--r:${Math.random() * 720 - 360}deg;border-radius:${k % 3 ? '3px' : '50%'}`;
        fx.append(s); later(() => s.remove(), 4000);
      }
    }
    function finish() {
      const r = onRound(misses <= pairs);
      lvl = r.level; helped = r.helped;
      sfx('party'); say('¡Lo has conseguido!', { icons: ['🎉', '⭐'], line: ['menta', 'conseguido'] }); confetti();
      later(() => {
        const b = el('button', { className: 'big-btn mem-again', textContent: '🔄', ariaLabel: 'Jugar otra vez' });
        b.addEventListener('pointerup', () => { sfx('tap'); board(); });
        root.append(b);
      }, 2000);
    }
    function hint(card) { // brilla la pareja de la carta abierta
      const p = cards.find(c => c !== card && c.dataset.face === card.dataset.face && !c.classList.contains('done'));
      p?.classList.add('hint'); later(() => p?.classList.remove('hint'), 2500);
    }

    grid.addEventListener('pointerup', e => {
      const c = e.target.closest('.mem-card');
      if (!c || busy || c.classList.contains('up')) return;
      flip(c, true); sfx('tap'); say(ANIMALS[c.dataset.face]); open.push(c);
      if (open.length < 2) return;
      busy = true;
      const [a, b] = open; open = [];
      if (a.dataset.face === b.dataset.face) {
        streak = 0;
        later(() => {
          for (const x of [a, b]) { x.classList.add('done', 'bounce'); sparkle(x); }
          sfx('pop'); say('¡Muy bien!', { icons: ['👍'], duration: 1400, line: ['menta', 'muy-bien'] });
          if (++found === pairs) finish(); else later(() => (busy = false), 400);
        }, 600);
      } else {
        misses++; streak++;
        later(() => { a.classList.add('wobble'); b.classList.add('wobble'); sfx('try'); }, 500);
        later(() => {
          for (const x of [a, b]) { x.classList.remove('wobble'); flip(x, false); }
          later(() => {
            busy = false;
            if (useHelp && streak >= 2) { hint(a); }
          }, 400);
        }, 1400);
      }
    });
  }
  board();
  return () => { timers.forEach(clearTimeout); timers.clear(); stage.replaceChildren(); };
}
