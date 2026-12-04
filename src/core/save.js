// Guardado local: todo en el propio dispositivo. Sin servidores.
const KEY = 'wonderverse-save';
const VERSION = 1;

function fresh() {
  return {
    version: VERSION,
    createdAt: Date.now(),
    avatar: { skin: 0, hair: 0, outfit: 0 },
    pet: { hatched: false, form: 0, xp: { memory: 0, path: 0, count: 0 } },
    games: {},            // { [gameId]: { level: 1, okStreak: 0, failStreak: 0, plays: 0 } }
    rewards: [],          // ids de objetos/ropa desbloqueados
    build: { v: 1, edits: [] },// mundo de bloques: diferencias con la isla generada [[x,y,z,id]] + pos {x,y,z,yaw,pitch}
    garden: { day: '', taken: [], bag: { fruta: 0, seta: 0, concha: 0, gema: 0 } }, // cosas recogidas (la mochila no se vacía; 'taken' se reinicia cada día)
    robot: { color: 0x3d8bff }, // robotito de las carreras (color principal)
    race: { stars: {}, friends: {} },  // mejor número de estrellas por pista { cheese: n } y amiguitos rescatados { cheese: true }
    unlocked: [],         // ids de bloques especiales desbloqueados (ver blocks/collect.js)
    settings: { dailyLimitMin: 30, volume: 0.8, voice: true, voiceVol: 1, colorblind: false, contrast: false, calm: false, easy: false },
    playLog: {},          // { 'AAAA-MM-DD': minutos }
  };
}

let state = load();
let timer = null;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    return migrate(JSON.parse(raw));
  } catch { return fresh(); }
}

function migrate(s) {
  // Rellena campos nuevos sin perder la partida. Campos null o de tipo raro se cambian por los de una partida nueva.
  const base = fresh();
  if (!s || typeof s !== 'object') return base;
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const out = { ...base };
  for (const k of Object.keys(s)) {
    const b = base[k], v = s[k];
    if (b === undefined) out[k] = v;                                   // campo desconocido: se conserva
    else if (Array.isArray(b)) { if (Array.isArray(v)) out[k] = v; }
    else if (obj(b)) { if (obj(v)) out[k] = { ...b, ...v }; }
    else if (v != null && typeof v === typeof b) out[k] = v;
  }
  out.pet.xp = { ...base.pet.xp, ...(obj(s.pet?.xp) ? s.pet.xp : {}) };
  out.build = obj(s.build) && s.build.v === 1 && Array.isArray(s.build.edits) ? s.build : base.build; // guardados viejos { blocks: [] } se descartan
  out.garden.bag = { ...base.garden.bag, ...(obj(s.garden?.bag) ? s.garden.bag : {}) };
  if (!Array.isArray(out.garden.taken)) out.garden.taken = [];
  out.race = { ...out.race, stars: obj(s.race?.stars) ? { ...s.race.stars } : {}, friends: obj(s.race?.friends) ? { ...s.race.friends } : {} };
  out.version = VERSION;
  return out;
}

export function get() { return state; }

export function update(fn) {
  fn(state);
  clearTimeout(timer);
  timer = setTimeout(saveNow, 400);
}

export function saveNow() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
}

export async function askPersistent() {
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch {}
}

// Copia de seguridad a archivo (pantalla de padres).
export async function exportBackup() {
  saveNow();
  const name = `wonderverse-copia-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Copia de WonderVerse' }); return; } catch {}
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (!data || typeof data !== 'object' || !data.version) throw new Error('archivo no válido');
  state = migrate(data); saveNow();
}

export function resetAll() { state = fresh(); saveNow(); }

window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
