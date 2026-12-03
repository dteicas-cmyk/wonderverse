// Voz (síntesis del propio iPad, en español) y sonidos sencillos generados por código.
import * as save from './save.js';
let ctx = null;
let voice = null;

export function unlock() {
  // Safari solo permite sonido tras un toque del niño.
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  ctx?.resume?.();
  pickVoice();
}

function pickVoice() {
  const vs = speechSynthesis?.getVoices?.() || [];
  voice = vs.find(v => v.lang === 'es-ES' && /m[oó]nica|paulina|siri/i.test(v.name))
       || vs.find(v => v.lang === 'es-ES') || vs.find(v => v.lang?.startsWith('es')) || null;
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = pickVoice;

export function say(text) {
  const s = save.get().settings;
  if (!s.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'es-ES'; if (voice) u.voice = voice;
  u.rate = 0.92; u.pitch = 1.15; u.volume = s.volume;
  speechSynthesis.speak(u);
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
