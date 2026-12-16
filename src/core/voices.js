// Voces de los personajes: clips grabados (assets/voices/<personaje>/<clave>-<n>.mp3). Extra al bocadillo; si falla algo, no pasa nada.
import * as save from './save.js';
import { getCtx } from './audio.js';
import { LINES } from './voicelines.js';

const cache = new Map();   // ruta -> Promise<AudioBuffer|null>
const last = {};           // 'quien/clave' -> última variante
let cur = null;            // { src, gain }
let token = 0;

function load(path, ctx) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).catch(() => { cache.delete(path); return null; }));
  }
  return cache.get(path);
}
function stopCur() { if (cur) { try { cur.src.stop(); } catch {} cur = null; } }

export function playLine(who, key) {
  try {
    const n = LINES[who]?.[key];
    if (!n) return false;
    const vol = save.get().settings.charVoiceVol ?? 1;
    if (!(vol > 0)) return false;
    const ctx = getCtx();
    if (!ctx) return false;
    let i = 1 + Math.floor(Math.random() * n);
    const id = who + '/' + key;
    if (n > 1 && i === last[id]) i = i % n + 1;
    last[id] = i;
    const my = ++token;
    stopCur();
    load(`assets/voices/${who}/${key}-${i}.mp3`, ctx).then(buf => {
      if (!buf || my !== token) return;
      try {
        if (ctx.state !== 'running') ctx.resume?.()?.catch?.(() => {});
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = buf; g.gain.value = Math.min(1, vol);
        src.connect(g).connect(ctx.destination); src.start();
        cur = { src }; src.onended = () => { if (cur?.src === src) cur = null; };
      } catch {}
    }).catch(() => {});
    return true;
  } catch { return false; }
}

export function hasLine(who, key) { return !!LINES[who]?.[key]; }
