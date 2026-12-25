// Voz (síntesis del propio iPad, en español) y sonidos sencillos generados por código.
import * as save from './save.js';
import { playLine } from './voices.js';
let ctx = null;
let voice = null;

export function getCtx() { return ctx; }
export function unlock() {
  // Safari solo permite sonido tras un toque del niño.
  // "playback": que suene aunque el iPad esté en modo silencio (como un vídeo). Safari 17+; en otros no hace nada.
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch {}
  if (!ctx || ctx.state === 'closed') { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  try { ctx?.resume?.()?.catch?.(() => {}); } catch {}
  try { // un sonido vacío dentro del toque: el truco clásico para "despertar" el audio en iOS
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch {}
  pickVoice();
}
// Cada toque despierta el audio si está dormido (iOS lo suspende hasta un gesto y lo "interrumpe" al volver de segundo plano).
// En iPad el dedo solo cuenta como "permiso de sonido" al levantarlo (pointerup/touchend/click), no al apoyarlo.
if (typeof document !== 'undefined') {
  const wake = () => { if (!ctx || ctx.state !== 'running') unlock(); };
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { try { speechSynthesis.cancel(); } catch {} } });
}

function pickVoice() {
  const vs = speechSynthesis?.getVoices?.() || [];
  voice = vs.find(v => v.lang === 'es-ES' && /m[oó]nica|paulina|siri/i.test(v.name))
       || vs.find(v => v.lang === 'es-ES') || vs.find(v => v.lang?.startsWith('es')) || null;
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = pickVoice;

// Último momento en que se dijo cada frase clave (para no repetir sin parar).
const lastSaid = {};
// say(texto, { key, gap, soft, icons, anchor }): icons = dibujos para el bocadillo (ver ui.js showBubble);
//    gap (ms) = no repetir esa key antes de ese tiempo;
// line = [personaje, clave]: clip grabado (voices.js); si suena, no se usa la voz del iPad.
// soft = no corta una frase que ya está sonando.
// Bocadillo con dibujos: ui.js registra aquí cómo se muestra (así audio.js no depende de ui.js).
let bubbleHook = null; const lastIcon = {};
export function onBubble(fn) { bubbleHook = fn; }
export function say(text, opts = {}) {
  const s = save.get().settings;
  if (opts.icons && bubbleHook) { // lo que diría la voz, en dibujos (siempre, aunque la voz esté apagada)
    const ik = opts.key || text, t = Date.now();
    if (!(opts.gap && t - (lastIcon[ik] || 0) < opts.gap)) { lastIcon[ik] = t; try { bubbleHook(opts.icons, opts); } catch {} }
  }
  const k = opts.key || text, now = Date.now();
  if (opts.line) { // clip grabado del personaje: [quien, clave]
    if (opts.gap && now - (lastSaid['L' + k] || 0) < opts.gap) return;
    if (playLine(opts.line[0], opts.line[1])) { lastSaid['L' + k] = now; return; }
  }
  if (!s.voice || !(s.voiceVol > 0) || !('speechSynthesis' in window)) return;
  if (opts.gap && now - (lastSaid[k] || 0) < opts.gap) return;
  try {
    if (opts.soft && speechSynthesis.speaking) return;
    lastSaid[k] = now;
    if (!voice) pickVoice();
    speechSynthesis.cancel(); // una frase nueva sustituye a la anterior
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES'; if (voice) u.voice = voice;
    u.rate = 0.92; u.pitch = 1.15; u.volume = Math.min(1, Math.max(0, s.voiceVol ?? 1));
    speechSynthesis.speak(u);
  } catch {}
}

const SOUNDS = {
  tap:  [[520, 0.09]],                       // suave: seno con envolvente corta
  ok:   [[523, 0.1], [659, 0.1], [784, 0.18]],
  try:  [[392, 0.12], [349, 0.16]],          // suave, nunca "castigo"
  party:[[523, .1], [659, .1], [784, .1], [1047, .3]],
};

export function sfx(name) {
  if (name === 'pop') return pop();
  if (name === 'place') return place();
  if (name === 'break') return brk();
  if (name === 'tss') return tss();
  if (RACE[name]) return synth(RACE[name]);
  if (!ctx) return;
  const vol = save.get().settings.volume * 0.25;
  let t = ctx.currentTime;
  for (const [f, d] of SOUNDS[name] || []) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
    t += d * 0.9;
  }
}

// 'pop' burbujeante para tocar una zona: seno que sube de tono rápidamente.
export function pop() {
  if (!ctx) return;
  const vol = save.get().settings.volume * 0.3, t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.12);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.23);
}

// Poner un bloque: golpecito suave y grave (seno que baja de tono).
function place() {
  if (!ctx) return;
  const vol = save.get().settings.volume * 0.35, t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.1);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.15);
}

// Quitar un bloque: soplido corto de ruido suave + tono grave.
let noiseBuf = null;
function brk() {
  if (!ctx) return;
  const vol = save.get().settings.volume * 0.3, t = ctx.currentTime;
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.18);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  n.connect(f).connect(g).connect(ctx.destination); n.start(t); n.stop(t + 0.2);
  const o = ctx.createOscillator(), g2 = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
  g2.gain.setValueAtTime(vol * .8, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g2).connect(ctx.destination); o.start(t); o.stop(t + 0.15);
}

// "tss": soplido corto de vapor (lava que se enfría), suave y agudo; nunca asusta.
function tss() {
  if (!ctx) return;
  const vol = save.get().settings.volume * 0.22, t = ctx.currentTime;
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.setValueAtTime(2600, t); f.frequency.linearRampToValueAtTime(4200, t + 0.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  n.connect(f).connect(g).connect(ctx.destination); n.start(t); n.stop(t + 0.2);
}

// Sonidos de las carreras, generados por código: [tipo, f inicial, f final, duración, volumen, retardo]. Suaves y agradables.
const RACE = {
  jump:   [['sine', 300, 620, .16, .9, 0]],                                  // boing
  land:   [['sine', 200, 110, .09, .6, 0]],
  star:   [['triangle', 988, 988, .09, .8, 0], ['triangle', 1319, 1319, .22, .8, .07]], // ding
  spring: [['sine', 180, 900, .32, .9, 0], ['triangle', 360, 1500, .3, .4, .02]],
  turbo:  [['sawtooth', 200, 900, .45, .22, 0], ['sine', 300, 1200, .45, .5, 0]],     // whoosh
  bubble: [['sine', 700, 380, .12, .7, 0], ['sine', 500, 800, .25, .4, .1]],          // burbuja que se forma
  pop:    [['sine', 420, 1100, .1, .9, 0]],
  flag:   [['triangle', 660, 660, .1, .6, 0], ['triangle', 880, 880, .18, .6, .09]],
  float:  [['sine', 392, 440, .5, .35, 0], ['sine', 494, 523, .5, .3, .25]],
  boing:  [['sine', 150, 420, .22, .95, 0], ['sine', 420, 200, .2, .7, .2], ['triangle', 300, 600, .12, .25, 0]], // monstruo: bote blandito
  giggle: [['triangle', 700, 940, .08, .55, 0], ['triangle', 760, 1020, .08, .55, .1], ['triangle', 820, 1100, .08, .55, .2], ['triangle', 880, 1180, .12, .5, .3]], // risita
  help:   [['triangle', 523, 523, .12, .6, 0], ['triangle', 659, 659, .12, .6, .12], ['triangle', 784, 784, .25, .6, .24]],
  meow:   [['triangle', 520, 820, .16, .6, 0], ['triangle', 820, 430, .3, .6, .14]],       // maullido
  honk:   [['triangle', 330, 330, .14, .45, 0], ['triangle', 262, 262, .2, .45, .16]],     // bocina suave
  dooropen:  [['sawtooth', 150, 250, .2, .22, 0], ['triangle', 250, 380, .16, .45, .1]],     // puerta que se abre: crujido corto y suave
  doorclose: [['triangle', 300, 110, .1, .8, 0], ['sine', 110, 70, .14, .7, .04]],           // puerta que se cierra: golpecito
  boop:   [['sine', 330, 540, .09, .8, 0], ['sine', 540, 400, .1, .5, .08]],          // vagoneta fantasma: boop juguetón
  rumble: [['sawtooth', 62, 38, .7, .35, 0], ['triangle', 50, 34, .9, .6, .12], ['sine', 90, 45, .5, .3, .3]], // derrumbe: retumbar grave y suave
  flutter:[['triangle', 880, 520, .06, .35, 0], ['triangle', 940, 540, .06, .35, .1], ['triangle', 880, 520, .06, .35, .2], ['triangle', 940, 540, .06, .35, .3], ['triangle', 900, 500, .06, .3, .4]], // aleteo
  squeak: [['sine', 900, 1500, .08, .7, 0], ['sine', 1500, 980, .12, .5, .07]],      // topo: piquito
  glint:  [['sine', 1568, 1568, .1, .3, 0], ['sine', 2093, 2093, .22, .3, .08]],   // destello de la pared falsa
  coin:   [['square', 1318, 1318, .07, .25, 0], ['square', 1760, 1760, .2, .25, .07]],  // moneda
  quack:  [['sawtooth', 460, 300, .09, .35, 0], ['sawtooth', 430, 280, .11, .35, .13]],   // cuá cuá
  event:  [['triangle', 523, 523, .1, .6, 0], ['triangle', 659, 659, .1, .6, .1], ['triangle', 784, 784, .1, .6, .2], ['triangle', 1047, 1047, .1, .6, .3], ['triangle', 784, 784, .1, .5, .4], ['triangle', 1047, 1047, .3, .7, .5]], // aviso alegre de evento
  ring:   [['sine', 784, 784, .16, .6, 0], ['sine', 988, 988, .16, .6, .14], ['sine', 1175, 1175, .22, .6, .28], ['sine', 784, 784, .16, .5, .62], ['sine', 988, 988, .16, .5, .76], ['sine', 1175, 1175, .3, .5, .9]], // llamada de una misión (teléfono alegre y suave)
  jingle: [['sine', 659, 659, .22, .3, 0], ['sine', 784, 784, .22, .3, .26], ['sine', 880, 880, .22, .3, .52], ['sine', 784, 784, .4, .3, .78]], // musiquita del camión de helados
  fanfare:[['triangle', 523, 523, .16, .8, 0], ['triangle', 659, 659, .16, .8, .16], ['triangle', 784, 784, .16, .8, .32], ['triangle', 1047, 1047, .5, .9, .48], ['sine', 1319, 1319, .5, .5, .5], ['sine', 784, 784, .6, .4, .48]],
};
function synth(steps) {
  if (!ctx) return;
  const vol = save.get().settings.volume * 0.28, t0 = ctx.currentTime;
  for (const [type, f0, f1, d, v, dl] of steps) {
    const t = t0 + dl, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
  }
}

// Zumbido suave del rotor del helicóptero (Noche C-4): ruido grave filtrado con un pulso lento. level 0..1; 0 lo apaga; -1 lo suelta del todo.
// Discreto a propósito: mucho más bajo que los demás sonidos y casi nada en modo calma.
let rotorN = null;
export function rotorHum(level) {
  if (!ctx) return;
  if (level < 0) { if (rotorN) { try { rotorN.src.stop(); rotorN.lfo.stop(); } catch {} rotorN = null; } return; }
  if (!rotorN) {
    if (level <= 0) return;
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 260;
    am.gain.value = .65; lfo.frequency.value = 9; lg.gain.value = .35; lfo.connect(lg).connect(am.gain); // pulso de las palas
    g.gain.value = 0.0001; src.connect(f).connect(am).connect(g).connect(ctx.destination); src.start(); lfo.start();
    rotorN = { src, f, g, lfo };
  }
  const calm = document.documentElement.classList.contains('calm'), vol = save.get().settings.volume * (calm ? .02 : .06) * Math.min(1, level);
  rotorN.g.gain.setTargetAtTime(Math.max(0.0001, vol), ctx.currentTime, .15); rotorN.lfo.frequency.setTargetAtTime(6 + level * 8, ctx.currentTime, .3); rotorN.f.frequency.setTargetAtTime(180 + level * 160, ctx.currentTime, .3);
}
