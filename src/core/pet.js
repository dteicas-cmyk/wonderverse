// La mascota: dibujada con código (SVG). Huevo, 3 formas y 4 emociones.
import * as save from './save.js';

// Experiencia total para evolucionar (suma de todos los minijuegos).
export const FORM1_XP = 10, FORM2_XP = 30;

export function totalXp(pet) { return Object.values(pet?.xp || {}).reduce((a, b) => a + (+b || 0), 0); }
export function formFor(pet) { const t = totalXp(pet); return t >= FORM2_XP ? 2 : t >= FORM1_XP ? 1 : 0; }
// Para llamar desde los minijuegos al acertar.
export function addXp(gameId, n = 1) { save.update(s => { s.pet.xp[gameId] = (s.pet.xp[gameId] || 0) + n; }); }

const OUT = '#2f5d62', DARK = '#7a2f45', CREAM = '#fff3d1', PINK = '#ffb3b8';
const SKIN = [['#74e0c4', '#4cbba3'], ['#62dcc0', '#3bb59d'], ['#4fe6c3', '#27bda0']]; // [claro, sombra] por forma
const SIZES = [{ rx: 50, ry: 46, cy: 140 }, { rx: 56, ry: 52, cy: 132 }, { rx: 60, ry: 56, cy: 128 }];
let uid = 0;

function toEl(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
}

const star = (x, y, s, cls = 'spk', d = 0) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path class="${cls}" style="animation-delay:${d}s" d="M0-10Q2-2 10 0Q2 2 0 10Q-2 2-10 0Q-2-2 0-10Z" fill="#ffd84a" stroke="#d9a023" stroke-width="1.6" stroke-linejoin="round"/></g>`;

// Huevo naranja con manchas; crack = 0, 1 (grieta pequeña) o 2 (grietas grandes).
export function eggSVG(crack = 0) {
  const id = 'e' + (uid++);
  const body = 'M100 52C140 52 158 112 158 138C158 168 134 188 100 188C66 188 42 168 42 138C42 112 60 52 100 52Z';
  const cracks = [
    '',
    `<path d="M92 68L101 81L94 91L104 101" />`,
    `<path d="M92 68L101 81L94 91L104 101L119 108L112 121L127 131M94 91L79 100L84 113M104 101L98 118L106 128" />`,
  ][crack];
  return toEl(`<svg class="pet-svg egg-svg" viewBox="0 0 200 200" role="img" aria-label="Huevo" xmlns="http://www.w3.org/2000/svg">
<ellipse cx="100" cy="190" rx="50" ry="8" fill="rgba(0,0,0,.18)"/>
<g class="mv"><clipPath id="${id}"><path d="${body}"/></clipPath>
<path d="${body}" fill="#d9823f"/>
<g clip-path="url(#${id})"><ellipse cx="92" cy="130" rx="60" ry="82" fill="#f4a261"/>
<g fill="#d9823f"><circle cx="82" cy="112" r="5"/><circle cx="116" cy="140" r="6"/><circle cx="76" cy="152" r="4.5"/><circle cx="104" cy="96" r="3.5"/><circle cx="128" cy="116" r="3.5"/><circle cx="96" cy="168" r="4"/></g></g>
<path d="M76 92Q80 76 92 70" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round" fill="none"/>
<path d="${body}" fill="none" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>
<g fill="none" stroke="${OUT}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${cracks}</g></g></svg>`);
}

// Pedazo de cáscara (para el estallido).
export function shellPiece() {
  return toEl(`<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><path d="M4 30L10 6L22 12L36 4L34 28L20 36Z" fill="#f4a261" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><circle cx="14" cy="22" r="3" fill="#d9823f"/></svg>`);
}
export function starPiece() {
  return toEl(`<svg viewBox="-12 -12 24 24" xmlns="http://www.w3.org/2000/svg">${star(0, 0, 1, 'x')}</svg>`);
}

// Oreja/cuernos/cresta/alas/cola según la forma.
function parts(form, { rx, ry, cy }, [light, shade]) {
  const cx = 100, top = cy - ry, ex = rx * 0.64, ey = cy - ry * 0.78;
  const ear = (s) => form === 0
    ? `<g><circle cx="${cx + s * ex}" cy="${ey + 4}" r="11" fill="${light}" stroke="${OUT}" stroke-width="3"/><circle cx="${cx + s * ex}" cy="${ey + 5}" r="5" fill="${PINK}"/></g>`
    : `<g transform="translate(${cx + s * (ex + 4)} ${ey + 4}) rotate(${s * 14}) scale(${s * (form === 2 ? 1.1 : 1)} 1)"><path d="M-15 10Q-20-22 0-32Q18-16 15 10Z" fill="${light}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M-7 6Q-9-14 0-20Q8-10 7 6Z" fill="${PINK}"/></g>`;
  const horn = (s) => `<path d="M${cx + s * 15 - 7} ${top + 6}L${cx + s * 15 + s * 3} ${top - 14}L${cx + s * 15 + 7} ${top + 6}Z" fill="#ffd166" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>`;
  const fin = (a, c) => `<ellipse cx="${cx}" cy="${top - 14}" rx="8" ry="19" transform="rotate(${a} ${cx} ${top + 8})" fill="${c}" stroke="${OUT}" stroke-width="3"/>`;
  const wing = `<g class="wing"><path d="M${cx - rx + 10} ${cy - 2}Q${cx - rx - 40} ${cy - 22} ${cx - rx - 26} ${cy - 62}Q${cx - rx + 4} ${cy - 54} ${cx - rx + 18} ${cy - 22}Z" fill="#ffe08a" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M${cx - rx - 22} ${cy - 40}Q${cx - rx - 2} ${cy - 40} ${cx - rx + 10} ${cy - 20}" stroke="#f0b94a" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
  const tail = `<g transform="rotate(-28 ${cx + rx - 6} ${cy + ry * 0.45})"><ellipse cx="${cx + rx + 12}" cy="${cy + ry * 0.45}" rx="22" ry="10" fill="${shade}" stroke="${OUT}" stroke-width="3"/>${form === 2 ? `<circle cx="${cx + rx + 32}" cy="${cy + ry * 0.45}" r="9" fill="#ffcf4a" stroke="${OUT}" stroke-width="3"/>` : ''}</g>`;
  const back = (form >= 1 ? tail : '') + (form === 2 ? wing + `<g transform="translate(200 0) scale(-1 1)">${wing}</g>` : '');
  const front = form === 1 ? horn(-1) + horn(1) : form === 2 ? fin(-30, '#ff9f5a') + fin(30, '#ff9f5a') + fin(0, '#ffcf4a') : '';
  return { back: back + ear(-1) + ear(1), front };
}

function face(emo, form, { rx, ry, cy }) {
  const cx = 100, fy = cy - ry * 0.1, ex = rx * 0.4, er = 6.5 + form * 0.7, my = fy + er * 2.2;
  const hi = (x, r, s = 1) => `<circle cx="${x + s * r * 0.3}" cy="${fy - r * 0.5}" r="${r * 0.42}" fill="#fff"/><circle cx="${x - s * r * 0.35}" cy="${fy + r * 0.55}" r="${r * 0.2}" fill="#fff"/>`;
  let eyes, mouth;
  if (emo === 'sleepy') {
    eyes = [-1, 1].map(s => `<path d="M${cx + s * ex - er} ${fy}Q${cx + s * ex} ${fy + er * 1.1} ${cx + s * ex + er} ${fy}" fill="none" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>`).join('');
    mouth = `<ellipse cx="${cx}" cy="${my + 1}" rx="4" ry="3" fill="${DARK}" stroke="${OUT}" stroke-width="2.5"/>`;
  } else if (emo === 'surprised') {
    const r = er * 1.35;
    eyes = [-1, 1].map(s => `<circle cx="${cx + s * ex}" cy="${fy}" r="${r}" fill="#fff" stroke="${OUT}" stroke-width="3"/><circle cx="${cx + s * ex}" cy="${fy + 1}" r="${r * 0.5}" fill="${OUT}"/><circle cx="${cx + s * ex + 1.5}" cy="${fy - 1.5}" r="${r * 0.18}" fill="#fff"/>`).join('');
    mouth = `<ellipse cx="${cx}" cy="${my + 4}" rx="6" ry="8" fill="${DARK}" stroke="${OUT}" stroke-width="3"/>`;
  } else {
    const r = emo === 'excited' ? er * 1.2 : er;
    eyes = [-1, 1].map(s => `<ellipse cx="${cx + s * ex}" cy="${fy}" rx="${r}" ry="${r * 1.25}" fill="${OUT}"/>${hi(cx + s * ex, r * 1.2)}`).join('');
    mouth = emo === 'excited'
      ? `<path d="M${cx - 13} ${my - 3}Q${cx} ${my + 3} ${cx + 13} ${my - 3}Q${cx + 11} ${my + 19} ${cx} ${my + 19}Q${cx - 11} ${my + 19} ${cx - 13} ${my - 3}Z" fill="${DARK}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="${cx}" cy="${my + 14}" rx="6" ry="3.5" fill="#ff8fa3"/>`
      : `<path d="M${cx - 9} ${my}Q${cx} ${my + 10} ${cx + 9} ${my}" fill="none" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/>`;
  }
  const cheeks = [-1, 1].map(s => `<ellipse cx="${cx + s * ex * 1.65}" cy="${fy + er * 1.6}" rx="7" ry="5" fill="#ff8fa3" opacity=".6"/>`).join('');
  const blink = emo === 'happy' ? ' blink' : '';
  return `${cheeks}<g class="eyes${blink}" style="transform-origin:${cx}px ${fy}px">${eyes}</g>${mouth}`;
}

function deco(emo, form, { rx, ry, cy }) {
  if (emo === 'excited') return star(34, cy - ry - 4, 1.3, 'spk', 0) + star(168, cy - ry + 4, 1.1, 'spk', .25) + star(176, cy + 14, .8, 'spk', .5) + star(24, cy + 22, .7, 'spk', .15);
  if (emo === 'sleepy') return `<g class="zz" font-family="system-ui,sans-serif" font-weight="800" fill="#6c8cc9" stroke="#fff" stroke-width="2" paint-order="stroke"><text x="140" y="${cy - ry + 8}" font-size="22">z</text><text x="156" y="${cy - ry - 12}" font-size="17" style="animation-delay:.6s">z</text><text x="168" y="${cy - ry - 28}" font-size="13" style="animation-delay:1.2s">z</text></g>`;
  if (emo === 'surprised' && form < 2) return [-1, 1].map(s => [0, 1, 2].map(i => `<path d="M${100 + s * (rx + 14 + i * 2)} ${cy - ry * 0.55 + (i - 1) * 14}l${s * 10} ${(i - 1) * 6}" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>`).join('')).join('');
  return '';
}

// emo: 'happy' | 'excited' | 'sleepy' | 'surprised'. form: 0, 1 o 2.
// Traje espacial (premio de estrellas): burbuja de cristal con brillo, collar y antenita.
function suit({ rx, ry, cy }) {
  const cx = 100, R = rx + 12, Ry = ry + 14, by = cy + ry - 6;
  return `<g class="suit"><ellipse cx="${cx}" cy="${cy - 2}" rx="${R}" ry="${Ry}" fill="#bfeaff" fill-opacity=".28" stroke="#fff" stroke-width="5"/><ellipse cx="${cx}" cy="${cy - 2}" rx="${R}" ry="${Ry}" fill="none" stroke="#7fc8ee" stroke-width="2" stroke-opacity=".8"/>
<path d="M${cx - R * .72} ${cy - Ry * .55}Q${cx - R * .5} ${cy - Ry * .86} ${cx - R * .1} ${cy - Ry * .92}" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" stroke-opacity=".85"/>
<rect x="${cx - R * .62}" y="${by}" width="${R * 1.24}" height="17" rx="8.5" fill="#f4f6fb" stroke="${OUT}" stroke-width="3"/><rect x="${cx - R * .62 + 8}" y="${by + 6}" width="${R * 1.24 - 16}" height="5" rx="2.5" fill="#ff7a45"/>
<path d="M${cx + R * .55} ${cy - Ry * .8}L${cx + R * .7} ${cy - Ry - 14}" stroke="${OUT}" stroke-width="3.5" stroke-linecap="round"/><circle cx="${cx + R * .7}" cy="${cy - Ry - 16}" r="6" fill="#ff5a5a" stroke="${OUT}" stroke-width="3"/></g>`;
}

export function petSVG(form = 0, emo = 'happy', opts = {}) {
  const wear = opts.suit ?? (save.get().rewards?.includes('traje') && save.get().pet?.suit !== false);
  form = Math.max(0, Math.min(2, form | 0));
  const S = SIZES[form], { rx, ry, cy } = S, cx = 100, [light, shade] = SKIN[form], id = 'p' + (uid++);
  const { back, front } = parts(form, S, SKIN[form]);
  const foot = (s) => `<ellipse cx="${cx + s * rx * 0.5}" cy="${cy + ry - 2}" rx="18" ry="10" fill="${shade}" stroke="${OUT}" stroke-width="3"/>`;
  const arm = (s) => `<ellipse cx="${cx + s * (rx - 1)}" cy="${cy + ry * 0.2}" rx="9" ry="15" transform="rotate(${s * -24} ${cx + s * (rx - 1)} ${cy + ry * 0.2})" fill="${light}" stroke="${OUT}" stroke-width="3"/>`;
  return toEl(`<svg class="pet-svg emo-${emo} f-${form}" viewBox="0 0 200 200" role="img" aria-label="Mascota" xmlns="http://www.w3.org/2000/svg">
<ellipse cx="${cx}" cy="${cy + ry + 4}" rx="${rx * 0.95}" ry="9" fill="rgba(0,0,0,.2)"/>
<g class="mv"><g class="breath">${back}${foot(-1)}${foot(1)}
<clipPath id="${id}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${shade}"/>
<g clip-path="url(#${id})"><ellipse cx="${cx - 9}" cy="${cy - 3}" rx="${rx}" ry="${ry}" fill="${light}"/><ellipse cx="${cx - 2}" cy="${cy + ry * 0.58}" rx="${rx * 0.58}" ry="${ry * 0.52}" fill="${CREAM}"/>
<path d="M${cx - rx * 0.75} ${cy - ry * 0.72}Q${cx - rx * 0.55} ${cy - ry * 0.92} ${cx - rx * 0.2} ${cy - ry * 0.95}" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round" fill="none"/></g>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${OUT}" stroke-width="3.2"/>
${arm(-1)}${arm(1)}${front}${face(emo, form, S)}${wear ? suit(S) : ''}</g>${deco(emo, form, S)}</g></svg>`);
}
