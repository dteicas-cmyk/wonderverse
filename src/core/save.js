// Guardado local: todo en el propio dispositivo. Sin servidores.
// La partida (mascota, carreras, premios, ajustes, posición en cada mundo) va en localStorage;
// los cambios del mundo de bloques van por trozos en IndexedDB (blocks/store.js) y entran también en las copias.
import * as store from '../blocks/store.js';
const KEY = 'wonderverse-save';
const VERSION = 1;
const V1_DY = 16; // la isla de la V1 subió 16 bloques en el mundo grande (blocks/gen.js ISLAND.dy)

// Mina: bag = minerales en la mochila (solo suben al picar y bajan justo lo que se entrega); seen = clases ya encontradas; rides = viajes en vagoneta;
// job = tareas hechas del minero (acumulado; la tarea actual es JOBS[job % JOBS.length]); jobN = reservado; helmet = casco con linterna; met = ya conoció al minero.
// Tanda 2: items = lo fabricado en la mesa { rail, cart, boost } (enteros >= 0; las vías y vagonetas puestas se recuperan al picarlas, nunca se pierden);
// carts = vagonetas aparcadas [{ w: mundo, x, y, z, r }] (como mucho 3 a la vez, la más vieja primero; r = hacia dónde miran, 0..3); gap = la vía rota de la estación (0 aún no, 1 se ven los fantasmas, 2 arreglada);
// gift = ya cobró el regalo 🎁 del final de esa vía; tbl = ya abrió la mesa de fabricar.
// Tanda 3: floors = pisos ya alcanzados a pie [1, 2] (el 1 siempre; 3 reservado), geodes = ids (índices) de las geodas ya abiertas.
// Tanda 4: pick = 'diamond' (pico de diamante fabricado: los minerales picados dan el doble), allSeen = ya se celebró la colección completa; floors puede llevar el 3.
// Tanda 5: surprises = { clase: veces completadas } (solo para contar); molesOwe = { k: mineral, n } lo que un topo "tiene prestado" (se devuelve siempre, también al recargar);
// secretRooms = paredes falsas [{ x, y, z, d (0..3 hacia dónde está la sala), f (piso), o (0/1 cofre ya abierto) }] (como mucho 24); bonusOre = celdas [x,y,z] de menas que dejaron los murciélagos (se pueden picar como las naturales; como mucho 90).
export const SURPRISES = ['fantasma', 'derrumbe', 'topos', 'murcielagos', 'pared'];
export const MINERALS = ['carbon', 'hierro', 'cobre', 'esmeralda', 'amatista', 'rubi', 'diamante', 'luna']; // las 8 de la colección
export const ITEM_KINDS = ['rail', 'cart', 'boost'], CART_WORLDS = ['city', 'mine'], MAX_CARTS = 3;
function freshMine() { return { v: 1, bag: { carbon: 0, hierro: 0, cobre: 0, esmeralda: 0, amatista: 0, rubi: 0, diamante: 0, luna: 0 }, seen: {}, rides: 0, job: 0, jobN: 0, helmet: false, met: false, items: { rail: 0, cart: 0, boost: 0 }, carts: [], gap: 0, gift: false, tbl: false, floors: [1], geodes: [], pick: null, allSeen: false, surprises: {}, molesOwe: null, secretRooms: [], bonusOre: [] }; }
const cnt = v => Math.min(99999, Math.max(0, Math.floor(Number(v)) || 0)); // entero >= 0, nunca basura ni Infinity
function cleanMine(m) { // guardado raro o a medias → valores por defecto; claves desconocidas, fuera
  const b = freshMine(); if (!m || typeof m !== 'object' || Array.isArray(m)) return b;
  for (const k of MINERALS) { b.bag[k] = cnt(m.bag?.[k]); if (m.seen?.[k] === true) b.seen[k] = true; }
  b.rides = cnt(m.rides); b.job = cnt(m.job); b.jobN = cnt(m.jobN); b.helmet = m.helmet === true; b.met = m.met === true;
  for (const k of ITEM_KINDS) b.items[k] = cnt(m.items?.[k]);
  if (Array.isArray(m.carts)) for (const c of m.carts) { // vagonetas: mundo conocido y números enteros razonables; basura fuera; como mucho las 3 últimas
    if (b.carts.length >= MAX_CARTS || !c || typeof c !== 'object' || !CART_WORLDS.includes(c.w)) continue;
    const { x, y, z } = c; if (![x, y, z].every(Number.isInteger) || Math.abs(x) > 30000 || Math.abs(z) > 30000 || y < 0 || y > 63) continue;
    b.carts.push({ w: c.w, x, y, z, r: Number.isInteger(c.r) ? c.r & 3 : 0 });
  }
  b.gap = m.gap === 1 || m.gap === 2 ? m.gap : 0; b.gift = m.gift === true; b.tbl = m.tbl === true;
  if (Array.isArray(m.floors)) for (const f of m.floors) if ((f === 2 || f === 3) && !b.floors.includes(f)) b.floors.push(f); // pisos: solo 2 y 3 (el 1 ya está)
  b.floors.sort((x, y) => x - y); b.pick = m.pick === 'diamond' ? 'diamond' : null; b.allSeen = m.allSeen === true;
  if (Array.isArray(m.geodes)) for (const g of m.geodes) if (Number.isInteger(g) && g >= 0 && g < 64 && !b.geodes.includes(g)) b.geodes.push(g);
  if (m.surprises && typeof m.surprises === 'object') for (const k of SURPRISES) b.surprises[k] = cnt(m.surprises[k]);
  if (m.molesOwe && typeof m.molesOwe === 'object' && MINERALS.includes(m.molesOwe.k)) b.molesOwe = { k: m.molesOwe.k, n: Math.min(5, Math.max(1, cnt(m.molesOwe.n))) };
  if (Array.isArray(m.secretRooms)) for (const r of m.secretRooms) { // paredes falsas ya usadas: enteros razonables, basura fuera, como mucho 24 (se olvidan las más viejas)
    if (!r || typeof r !== 'object' || ![r.x, r.y, r.z].every(Number.isInteger) || Math.abs(r.x) > 30000 || Math.abs(r.z) > 30000 || r.y < 0 || r.y > 63) continue;
    b.secretRooms.push({ x: r.x, y: r.y, z: r.z, d: Number.isInteger(r.d) ? r.d & 3 : 0, f: r.f === 2 || r.f === 3 ? r.f : 1, o: r.o ? 1 : 0 });
  }
  if (b.secretRooms.length > 24) b.secretRooms.splice(0, b.secretRooms.length - 24);
  if (Array.isArray(m.bonusOre)) for (const c of m.bonusOre) if (Array.isArray(c) && c.length === 3 && c.every(Number.isInteger) && c[1] >= 0 && c[1] < 64 && Math.abs(c[0]) < 30000 && Math.abs(c[2]) < 30000) b.bonusOre.push([c[0], c[1], c[2]]);
  if (b.bonusOre.length > 90) b.bonusOre.splice(0, b.bonusOre.length - 90);
  return b;
}

function fresh() {
  return {
    version: VERSION,
    createdAt: Date.now(),
    avatar: { skin: 0, hair: 0, outfit: 0, shirt: 5, hat: 0 }, // shirt/hat: aspecto del personaje desde fuera (blocks/avatar.js)
    pet: { hatched: false, form: 0, xp: { memory: 0, path: 0, count: 0 } },
    games: {},            // { [gameId]: { level: 1, okStreak: 0, failStreak: 0, plays: 0 } }
    rewards: [],          // ids de objetos/ropa desbloqueados
    build: { v: 2 },      // moto (ciudad): moto { x, y, z, yaw, riding }; encargos de la mascota en el mundo de casa: job, jobSeq, easy, petHome (los bloques cambiados van en blocks/store.js)
    worlds: {},           // por mundo ('home', luego 'under', 'sky', 'moon'): { pos: {x,y,z,yaw,pitch} }
    garden: { day: '', taken: [], bag: { fruta: 0, seta: 0, concha: 0, gema: 0 } }, // cosas recogidas (la mochila no se vacía; 'taken' se reinicia cada día)
    robot: { color: 0x3d8bff }, // robotito de las carreras (color principal)
    race: { stars: {}, friends: {} },  // mejor número de estrellas por pista { cheese: n } y amiguitos rescatados { cheese: true }
    villagers: { v: 1 },  // amigos de la aldea (blocks/bots.js): met, follower, done, bp (bloques puestos por el constructor), bots { id: { done, req } }
    life: { v: 1, coins: 0, stars: 0, done: 0, built: [] }, // ciudad viva (blocks/life.js): monedas 🪙, estrellas ⭐ y misiones hechas; nunca bajan. plan = { t, list, total } tanda de misiones (blocks/plan.js, que la valida)
    mine: freshMine(),    // mina (Mundo subterráneo, blocks/mine.js): mochila de minerales, hallados, viajes, tarea del minero y casco
    unlocked: [],         // ids de bloques especiales desbloqueados (ver blocks/collect.js)
    settings: { dailyLimitMin: 30, volume: 0.8, voice: false, voiceVol: 1, charVoiceVol: 1, colorblind: false, contrast: false, calm: false, easy: false, view: 'third' },
    playLog: {},          // { 'AAAA-MM-DD': minutos }
    voiceOff1: true,      // migración V1.1: la voz pasa a apagada por defecto una sola vez (en padres se puede volver a encender)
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
  out.worlds = obj(s.worlds) ? { ...s.worlds } : {};
  out.build = obj(s.build) && s.build.v === 2 ? { ...s.build }
    : obj(s.build) && s.build.v === 1 && Array.isArray(s.build.edits) ? buildV1(s.build, out) : base.build; // guardados viejos { blocks: [] } se descartan
  out.garden.bag = { ...base.garden.bag, ...(obj(s.garden?.bag) ? s.garden.bag : {}) };
  if (!Array.isArray(out.garden.taken)) out.garden.taken = [];
  out.mine = cleanMine(s.mine);
  out.race = { ...out.race, stars: obj(s.race?.stars) ? { ...s.race.stars } : {}, friends: obj(s.race?.friends) ? { ...s.race.friends } : {} };
  if (!s.voiceOff1) out.settings.voice = false; // una sola vez: las partidas antiguas pasan a sin voz
  out.voiceOff1 = true;
  out.version = VERSION;
  return out;
}

// V1 -> V1.1: el mundo creció (64 de alto, mar en y=22) y la isla de la V1 subió 16 bloques (blocks/gen.js ISLAND.dy).
// Los bloques cambiados quedan en build.legacyEdits hasta que blocks/worlds.js los pasa a los trozos guardados.
function buildV1(b, out) {
  const cell = c => Array.isArray(c) && c.length === 4 && c.every(Number.isInteger);
  const nb = { v: 2 };
  for (const k of ['petHome', 'jobSeq', 'easy']) if (b[k] !== undefined) nb[k] = b[k];
  const list = b.edits.filter(cell).map(([x, y, z, id]) => [x, y + V1_DY, z, id]);
  if (list.length) nb.legacyEdits = list;
  const j = b.job;
  if (j && typeof j === 'object' && Array.isArray(j.cells)) {
    nb.job = { ...j, cells: j.cells.map(c => cell(c) ? [c[0], c[1] + V1_DY, c[2], c[3]] : c) };
    if (Array.isArray(j.origin) && Number.isFinite(j.origin[1])) nb.job.origin = [j.origin[0], j.origin[1] + V1_DY, j.origin[2]];
  }
  const p = b.pos;
  if (p && typeof p === 'object' && Number.isFinite(p.y) && !out.worlds.home?.pos) out.worlds.home = { ...out.worlds.home, pos: { ...p, y: p.y + V1_DY } };
  return nb;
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

// Copia de seguridad a archivo (pantalla de padres): la partida + los cambios de todos los mundos (campo "mundo").
// prepareBackup() al abrir la pantalla de padres: así al tocar "Guardar copia" el archivo sale al momento
// (iOS solo deja compartir justo después del toque).
let prepared = null;
export function prepareBackup() { prepared = store.exportAll().catch(e => { console.warn('copia: mundo', e); return {}; }); }
export async function exportBackup() {
  saveNow();
  if (!prepared) prepareBackup();
  const mundo = await prepared;
  const name = `wonderverse-copia-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify({ ...state, mundo }, null, 1)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Copia de WonderVerse' }); return; } catch {}
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Recupera una copia: sustituye la partida y los mundos. Las copias de la V1 (sin "mundo") traen sus cambios dentro de la partida.
export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (!data || typeof data !== 'object' || !data.version) throw new Error('archivo no válido');
  const { mundo, ...rest } = data, next = migrate(rest);
  prepared = null;
  if (mundo && typeof mundo === 'object') await store.importAll(mundo); else await store.clearAll();
  state = next; saveNow();
}

export async function resetAll() { prepared = null; state = fresh(); saveNow(); await store.clearAll(); }

window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
