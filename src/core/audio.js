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
