// Botones grandes de la vista desde fuera: cambiar de vista (icono) y elegir el aspecto del personaje (colores y gorro, solo iconos).
import { SHIRTS, HATS } from './avatar.js';
import { ITEMS } from './shopdata.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const BTN = 'position:absolute;left:20px;width:88px;height:88px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#f4fbff,#bfe3f7);box-shadow:0 7px 0 #86b9d6,0 12px 18px rgba(0,0,0,.25)';
const CIRCLE = 'width:88px;height:88px;border-radius:50%;border:5px solid #fff;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:50px;line-height:1;box-shadow:0 5px 0 rgba(0,0,0,.22);touch-action:manipulation;position:relative';

// Muñequito del botón: cabeza y camiseta del color elegido.
const mini = shirt => `<svg viewBox="0 0 64 64" width="62" height="62" style="pointer-events:none;display:block"><rect x="14" y="34" width="36" height="26" rx="8" fill="${hex(shirt)}" stroke="rgba(0,0,0,.3)" stroke-width="2"/><rect x="18" y="8" width="28" height="28" rx="8" fill="#f2c6a0" stroke="rgba(0,0,0,.3)" stroke-width="2"/><rect x="18" y="8" width="28" height="9" rx="4" fill="#5a3a24"/><circle cx="26" cy="25" r="2.8" fill="#2a1f1a"/><circle cx="38" cy="25" r="2.8" fill="#2a1f1a"/><path d="M27 31q5 4 10 0" stroke="#2a1f1a" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;
// Icono de vista: "desde fuera" = muñequito con una cámara; "primera persona" = ojo.
const EYE = '<svg viewBox="0 0 64 64" width="62" height="62" style="pointer-events:none;display:block"><path d="M4 32C14 16 50 16 60 32 50 48 14 48 4 32Z" fill="#fff" stroke="#35508f" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="32" r="10" fill="#3d8bff" stroke="#35508f" stroke-width="3"/><circle cx="32" cy="32" r="4.5" fill="#1b2145"/></svg>';
// Vista lejana: muñequito diminuto entre colinas y arbolitos, con las esquinas de "alejar".
const FAR = '<svg viewBox="0 0 64 64" width="62" height="62" style="pointer-events:none;display:block"><path d="M6 50Q18 34 30 50ZM26 50Q42 30 58 50Z" fill="#7bc96a" stroke="#3f7f3a" stroke-width="2.5" stroke-linejoin="round"/><rect x="47" y="38" width="3" height="8" fill="#8a5a2b"/><circle cx="48.5" cy="35" r="5" fill="#4cae4c" stroke="#3f7f3a" stroke-width="2"/><rect x="29" y="31" width="6" height="8" rx="2" fill="#e8504a" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><rect x="29.5" y="24" width="5" height="7" rx="2" fill="#f2c6a0" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><rect x="30" y="39" width="2" height="4" fill="#35508f"/><rect x="32.5" y="39" width="2" height="4" fill="#35508f"/><path d="M4 12h12M4 12v12M60 12H48M60 12v12M4 52h12M4 52V40M60 52H48M60 52V40" stroke="#35508f" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
const OUT = shirt => `<svg viewBox="0 0 64 64" width="62" height="62" style="pointer-events:none;display:block"><rect x="19" y="26" width="26" height="22" rx="7" fill="${hex(shirt)}" stroke="rgba(0,0,0,.3)" stroke-width="2"/><rect x="22" y="8" width="20" height="20" rx="6" fill="#f2c6a0" stroke="rgba(0,0,0,.3)" stroke-width="2"/><rect x="24" y="48" width="6" height="10" rx="2" fill="#35508f"/><rect x="34" y="48" width="6" height="10" rx="2" fill="#35508f"/><path d="M4 12h12M4 12v12M60 12H48M60 12v12M4 52h12M4 52V40M60 52H48M60 52V40" stroke="#35508f" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;

export function createAvatarUI({ host, save, avatar, getView, setView, sfx, say, owned }) {
  const look = () => save.get().avatar;
  const viewBtn = document.createElement('button'), meBtn = document.createElement('button');
  viewBtn.style.cssText = BTN + ';top:208px'; meBtn.style.cssText = BTN + ';top:112px';
  viewBtn.setAttribute('aria-label', 'Cambiar vista'); meBtn.setAttribute('aria-label', 'Mi personaje');
  const paint = () => { const l = look(); meBtn.innerHTML = mini(SHIRTS[l.shirt] ?? SHIRTS[0]); const v = getView(); viewBtn.innerHTML = v === 'third' ? FAR : v === 'far' ? EYE : OUT(SHIRTS[l.shirt] ?? SHIRTS[0]); };
  const press = (b, fn) => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = 'translateY(6px)'; fn(); });
    const up = () => { b.style.transform = ''; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  };
  // Panel de colores y gorros (a la derecha; tocar fuera o el ✔ lo cierra).
  const panel = document.createElement('div');
  panel.style.cssText = 'position:absolute;right:16px;top:16px;z-index:11;display:none;padding:18px;border-radius:34px;background:rgba(30,50,80,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border:4px solid rgba(255,255,255,.85);box-shadow:0 12px 30px rgba(0,0,0,.35);max-width:calc(100% - 32px);box-sizing:border-box';
  const grid = (items, cols = 4) => { const g = document.createElement('div'); g.style.cssText = `display:grid;grid-template-columns:repeat(${cols},88px);gap:14px;justify-content:center;margin-bottom:16px`; items.forEach(i => g.append(i)); return g; };
  const shirtBtns = SHIRTS.map((c, i) => { const b = document.createElement('button'); b.style.cssText = CIRCLE + `;background:${hex(c)}`; b.setAttribute('aria-label', 'Color ' + (i + 1)); return b; });
  const hatBtns = HATS.map((h, i) => { const b = document.createElement('button'); b.style.cssText = CIRCLE + ';background:#eaf4fb'; b.textContent = h.icon; b.setAttribute('aria-label', 'Gorro ' + h.id); return b; });
  const ok = document.createElement('button'); ok.textContent = '✅'; ok.setAttribute('aria-label', 'Listo');
  ok.style.cssText = CIRCLE + ';width:100%;border-radius:44px;background:#a8e6a0;font-size:48px;margin:0';
  const shopHats = document.createElement('div'); shopHats.style.cssText = 'display:grid;grid-template-columns:repeat(5,88px);gap:14px;justify-content:center;margin-bottom:16px'; // sombreros comprados en la tienda (se rellenan al abrir)
  panel.append(grid(shirtBtns), grid(hatBtns, 5), shopHats, ok);
  for (const ev of ['touchstart', 'touchmove', 'mousedown', 'pointerdown']) panel.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  const mark = () => {
    const l = look();
    shirtBtns.forEach((b, i) => { b.style.outline = i === l.shirt ? '6px solid #ffd23f' : 'none'; b.style.outlineOffset = '2px'; b.dataset.on = i === l.shirt ? '1' : '0'; b.innerHTML = i === l.shirt ? '<span style="font-size:40px;color:#fff;text-shadow:0 2px 4px rgba(0,0,0,.5)">✔</span>' : ''; });
    hatBtns.forEach((b, i) => { const on = i === l.hat && !l.hatX; b.style.outline = on ? '6px solid #ffd23f' : 'none'; b.style.outlineOffset = '2px'; b.dataset.on = on ? '1' : '0'; });
    shopHats.textContent = ''; const have = owned ? owned() : [];
    for (const it of ITEMS) if (it.cat === 'hat' && have.includes(it.id)) { const b = document.createElement('button'); b.style.cssText = CIRCLE + ';background:linear-gradient(#3a2d7a,#141235);border-color:#e0a41a'; b.textContent = it.icon; b.dataset.hat = it.id; b.style.outline = l.hatX === it.id ? '6px solid #ffd23f' : 'none'; b.style.outlineOffset = '2px'; b.addEventListener('pointerup', () => { save.update(s => { s.avatar.hatX = it.id; }); sfx('tap'); apply(); }); shopHats.append(b); }
    shopHats.style.display = shopHats.childElementCount ? 'grid' : 'none';
  };
  const apply = () => { avatar.setLook(look()); mark(); paint(); };
  shirtBtns.forEach((b, i) => b.addEventListener('pointerup', () => { save.update(s => { s.avatar.shirt = i; }); sfx('tap'); apply(); }));
  hatBtns.forEach((b, i) => b.addEventListener('pointerup', () => { save.update(s => { s.avatar.hat = i; s.avatar.hatX = ''; }); sfx('tap'); apply(); }));
  let open = false;
  const setOpen = o => { open = o; panel.style.display = o ? 'block' : 'none'; if (o) { if (getView() !== 'third') { setView('third'); paint(); } mark(); } };
  ok.addEventListener('pointerup', () => { sfx('tap'); setOpen(false); });
  press(meBtn, () => { sfx('tap'); setOpen(!open); });
  press(viewBtn, () => { const v = ({ third: 'far', far: 'first', first: 'third' })[getView()] || 'third'; setView(v); sfx('tap'); say(v === 'third' ? 'Desde fuera' : v === 'far' ? 'Desde lejos' : 'En primera persona', { icons: [v === 'third' ? '🧍' : v === 'far' ? '🔭' : '👁️'], key: 'view', duration: 1200 }); paint(); });
  host.append(meBtn, viewBtn, panel); paint(); mark();
  return { refresh: () => { paint(); mark(); }, get open() { return open; }, close() { setOpen(false); }, dispose() { meBtn.remove(); viewBtn.remove(); panel.remove(); } };
}
