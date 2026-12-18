// Los mundos del juego (ver docs/MUNDO.md). Cada mundo tiene su id, su semilla, su generador, sus colores de cielo,
// sus cambios guardados (blocks/store.js) y su posición del jugador (save.worlds[id].pos).
// Hoy hay 'home' (la isla y el paisaje de alrededor: el "mundo libre") y 'city' (la ciudad, desde la Noche C-1). Los submundos llegarán en la V1.1:
//   'under' (mundo subterráneo, Noche 1.1-12), 'sky' (islas en el cielo, 1.1-13), 'moon' (luna de bloques, 1.1-14).
// Para añadir uno: escribir su generador (como createHomeGen en gen.js: { sea, spawn, fill(data, cx, cz) }) y una entrada aquí.
import { World, BLOCKS, ckey } from './world.js';
import { createHomeGen } from './gen.js';
import { createMineGen } from './minegen.js';
import { createCityGen, PLOT, GARAGE, GARAGE2, HELIPADS, BOAT } from './city.js';
import * as store from './store.js';
import * as save from '../core/save.js';

export const WORLDS = {
  home: { seed: 1, make: createHomeGen, sky: { horizon: 0xcfeaf6, zenith: 0x4d9fe3 }, radius: 5 },
  // Ciudad pequeña (Noche C-1): llana, calles, parcela de Ian. Siempre se entra en la parcela (resume: false).
  city: { seed: 2, make: createCityGen, sky: { horizon: 0xd6ecf7, zenith: 0x5aa8e8 }, radius: 5, resume: false, plot: { x: (PLOT.x0 + PLOT.x1 + 1) / 2, z: (PLOT.z0 + PLOT.z1 + 1) / 2 }, garage: { x: GARAGE.x - 1.4, y: 25.01, z: GARAGE.z, yaw: GARAGE.yaw }, garageJeep: { x: GARAGE.x + 1.5, y: 25.01, z: GARAGE.z + .1, yaw: GARAGE.yaw }, garageKart: { x: GARAGE2.kart.x, y: 25.01, z: GARAGE2.kart.z, yaw: GARAGE.yaw }, garageBike: { x: GARAGE2.bike.x, y: 25.01, z: GARAGE2.bike.z, yaw: GARAGE.yaw }, helipad: { x: HELIPADS.plot.x + .5, y: HELIPADS.plot.y + 1.01, z: HELIPADS.plot.z + .5, yaw: Math.PI / 2 }, boat: { x: BOAT.x, y: BOAT.y, z: BOAT.z, yaw: BOAT.yaw }, heliBounds: { x0: -135, z0: -150, x1: 400, z1: 280 }, heliCeil: 64 }, // helipad: donde aparece el helicóptero (Noche C-4); heliBounds/heliCeil: hasta dónde vuela (techo = 40 sobre el suelo de la ciudad); garage: donde aparece la moto (Noche C-2); garageJeep: el jeep, a su lado (Noche C-3)
  // Mina (Mundo subterráneo, tanda 1): oscuro, siempre se entra en el viaje en vagoneta (resume: false).
  mine: { seed: 3, make: createMineGen, sky: { horizon: 0x0d0f14, zenith: 0x07080b }, radius: 4, resume: false, dark: true },
};
const gens = new Map(); // un generador por mundo (la isla se calcula una sola vez)

// Abre un mundo: carga sus cambios guardados y lo deja listo para generar trozos. Asíncrono (IndexedDB).
export async function openWorld(id = 'home') {
  if (!WORLDS[id]) id = 'home';
  const def = WORLDS[id];
  if (!gens.has(id)) gens.set(id, def.make(def.seed));
  const edits = await store.load(id);
  const world = new World({ id, gen: gens.get(id), edits });
  world.def = def;
  if (id === 'home') migrateV1(world);
  world.onEdit = (cx, cz) => store.touch(world, cx, cz);
  return world;
}

// Partidas de la V1: sus cambios (ya subidos 16 bloques por save.js) pasan a los trozos y se quitan de la partida.
// Primero se apuntan en el diario (localStorage, al momento) y después se borran de la partida: nunca se pierden.
function migrateV1(world) {
  const list = save.get().build?.legacyEdits;
  if (!Array.isArray(list)) return;
  const touched = new Map(); // clave de trozo -> [cx, cz]
  for (const e of list) {
    if (!Array.isArray(e) || e.length !== 4 || !e.every(Number.isInteger)) continue;
    const [x, y, z, id] = e, cx = x >> 4, cz = z >> 4, k = ckey(cx, cz);
    if (!world.inside(x, y, z) || id < 0 || id >= BLOCKS.length) continue;
    let em = world.edits.get(k); if (!em) world.edits.set(k, em = new Map());
    const i = (x & 15) | ((z & 15) << 4) | (y << 8);
    if (!em.has(i)) em.set(i, id); // si ya hay algo guardado en ese bloque, gana lo guardado (es más nuevo)
    touched.set(k, [cx, cz]);
  }
  for (const [cx, cz] of touched.values()) store.touch(world, cx, cz);
  save.update(s => { delete s.build.legacyEdits; }); save.saveNow();
}
