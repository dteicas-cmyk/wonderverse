// Edición del mundo: rayo por vóxeles (Amanatides-Woo), reglas de poner/quitar, diferencias con la isla generada y partículas.
import * as THREE from '../vendor/three/three.module.js';
import { B, BLOCKS, SOLID, IS_RAIL, H } from './world.js';
import { COLORS as HOGAR_COLORS, doorInfo, doorId, ITEM_OF, rotFromYaw, isHueco, rotOf } from './hogar.js';

export const REACH = 5;
// Colores de cada bloque para iconos y partículas.
export const BLOCK_COLOR = { 1: 0x6cbf4a, 2: 0x8a5a36, 3: 0x8d9196, 4: 0x7a5230, 5: 0x4c9a3a, 6: 0xe8d493, 7: 0x57a9df, 8: 0xc8934f, 9: 0xb5533c, 10: 0xbfe6f2, 11: 0xe8548a, 12: 0xffe27a, 13: 0xf3c63c, 14: 0xff8fb8, 15: 0xd8312f, 16: 0xf0e6ff, 17: 0xa066ff, 18: 0xd24b3a, 19: 0x4fc3b5, 20: 0xffd75a, 53: 0x4a4f5a, 54: 0xf4f4ee, 55: 0xd2d5da, 56: 0x241a36, 57: 0x3ef2ff, 58: 0xff7a1a, 59: 0x9aa3ae, 60: 0x8a9199, ...HOGAR_COLORS };
BLOCK_COLOR[B.RAIL] = 0x9aa3ae; BLOCK_COLOR[B.RAIL_BOOST] = 0xffb81c; // vías: partículas al picarlas
BLOCK_COLOR[B.COBRE] = 0xe8863a; BLOCK_COLOR[B.ESMERALDA] = 0x1fd25a; BLOCK_COLOR[B.CARBON] = 0x2b2d33; BLOCK_COLOR[B.HIERRO] = 0xe6b894; // minerales de la mina: partículas y mapa
BLOCK_COLOR[B.GRIETA] = 0x8d8a94; BLOCK_COLOR[B.BASALTO] = 0x2c303c; BLOCK_COLOR[B.LAVA] = 0xff6a10; BLOCK_COLOR[B.DIAMANTE] = 0x2fe0ff; BLOCK_COLOR[B.PIEDRA_LUNA] = 0xd8ecff; BLOCK_COLOR[B.SUELO_DIAMANTE] = 0x58dcf0; BLOCK_COLOR[B.LAMPARA_LUNAR] = 0xf4fbff; BLOCK_COLOR[B.RUBI_PULIDO] = 0xd4203c; // piso 3

// Primer bloque apuntable (ni aire ni agua) en el rayo. out = { x, y, z, nx, ny, nz } (n = normal de la cara tocada; 0,0,0 si el ojo está dentro).
export function raycast(world, ox, oy, oz, dx, dy, dz, reach, out, water = false, rails = true) {
  // water: también se apunta al agua (para picarla), salvo el agua en la que ya está el ojo (buceando).
  // rails: las vías (bloques no sólidos que dibuja railnet.js) se apuntan solo por su franja baja (0,32 de alto de la celda); false = el rayo las atraviesa (para poner una vía sobre el suelo).
  let wet0 = water && world.get(Math.floor(ox), Math.floor(oy), Math.floor(oz)) === B.WATER;
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz), nx = 0, ny = 0, nz = 0, tin = 0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
  let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
  for (let i = 0; i < 40; i++) {
    const id = world.get(x, y, z);
    if (id !== B.WATER) wet0 = false;
    let hitIt = id !== B.AIR && (id !== B.WATER || (water && !wet0));
    if (hitIt && IS_RAIL[id]) { // franja baja: la altura del rayo al entrar o al salir de la celda tiene que bajar de y + .32
      const tout = Math.min(tx, ty, tz), lo = Math.min(oy + dy * tin, oy + dy * tout);
      hitIt = rails && lo <= y + .32;
    }
    if (hitIt) { out.x = x; out.y = y; out.z = z; out.nx = nx; out.ny = ny; out.nz = nz; return true; }
    let t;
    if (tx <= ty && tx <= tz) { t = tx; x += sx; tx += tdx; nx = -sx; ny = nz = 0; }
    else if (ty <= tz) { t = ty; y += sy; ty += tdy; ny = -sy; nx = nz = 0; }
    else { t = tz; z += sz; tz += tdz; nz = -sz; nx = ny = 0; }
    tin = t;
    if (t > reach) return false;
  }
  return false;
}

// ¿La caja del jugador (x±.3, y..y+1.7, z±.3) solapa la celda?
export const inPlayer = (x, y, z, p) => p.x + .3 > x && p.x - .3 < x + 1 && p.z + .3 > z && p.z - .3 < z + 1 && p.y + 1.7 > y && p.y < y + 1;

// Gestor de cambios: deshacer/rehacer (en memoria). Cada cambio pasa por world.set, que guarda la diferencia con el
// mundo generado en su trozo y avisa al guardado (blocks/store.js).
export class Edits {
  constructor(world) { this.world = world; this.cur = null; this.undos = []; this.redos = []; }
  // Acción = lista de cambios de celda [x,y,z,antes,después]; begin/commit la agrupan (hasta 50 en la pila).
  begin() { this.cur = []; }
  commit() { if (this.cur?.length) { this.undos.push(this.cur); if (this.undos.length > 50) this.undos.shift(); this.redos.length = 0; } this.cur = null; }
  // Reaplica antes (deshacer) o después (rehacer) por el mismo camino de guardado. false si metería un bloque en el jugador.
  _step(from, to, p, redo) {
    const act = from[from.length - 1]; if (!act) return false;
    for (const [x, y, z, b, a] of act) if ((BLOCKS[redo ? a : b].solid && inPlayer(x, y, z, p)) || !this.world.loaded(x, z)) return false;
    from.pop(); const list = redo ? act : act.slice().reverse();
    for (const [x, y, z, b, a] of list) this.setCell(x, y, z, redo ? a : b);
    to.push(act); return true;
  }
  undo(p) { return this._step(this.undos, this.redos, p, false); }
  redo(p) { return this._step(this.redos, this.undos, p, true); }
  setCell(x, y, z, id) {
    const before = this.world.get(x, y, z);
    if (!this.world.set(x, y, z, id)) return;
    this.cur?.push([x, y, z, before, id]);
  }
  // ¿Se puede poner aquí? La caja del jugador (x±.3, y..y+1.7, z±.3) no puede solaparse con un bloque sólido.
  canPlace(x, y, z, id, p) {
    const w = this.world;
    if (!w.inside(x, y, z) || !w.loaded(x, z)) return false;
    const c = w.get(x, y, z);
    if (c !== B.AIR && c !== B.WATER && (BLOCKS[c].solid || BLOCKS[c].home)) return false; // los muebles y las puertas no se pisan al poner
    if (c === id || IS_RAIL[c] || (IS_RAIL[id] && c !== B.AIR)) return false; // sobre una vía no se pone nada (se pica primero); una vía solo va en aire
    if (ITEM_OF(id)?.kind === 'door') { // la puerta mide 2: arriba tiene que haber aire (y sitio para Ian)
      if (y + 1 >= H || w.get(x, y + 1, z) !== B.AIR || inPlayer(x, y + 1, z, p)) return false;
    }
    if (BLOCKS[id].kind === 'cross' && !SOLID[w.get(x, y - 1, z)]) return false; // las flores necesitan suelo
    return !(BLOCKS[id].solid && inPlayer(x, y, z, p));
  }
  // Hueco: al tocar una pared (cara lateral de un cubo) la abertura ocupa el sitio de ese bloque; al tocar otro hueco, sigue hacia arriba (dos = puerta).
  // Devuelve la celda, null si no se puede, o undefined si no es el caso (se pone como cualquier bloque).
  openCell(h, id) {
    if (!isHueco(id) || h.ny || !(h.nx || h.nz)) return undefined;
    const w = this.world, cube = y => { const d = BLOCKS[w.get(h.x, y, h.z)]; return y > 1 && y < H && d.solid && (d.kind === 'opaque' || d.kind === 'trans'); };
    if (cube(h.y)) return [h.x, h.y, h.z];
    if (!isHueco(w.get(h.x, h.y, h.z))) return undefined;
    return cube(h.y + 1) || (h.y + 1 < H && w.get(h.x, h.y + 1, h.z) === B.AIR) ? [h.x, h.y + 1, h.z] : null;
  }
  // Giro del hueco: como el hueco pegado en vertical; si no, según la pared en la que está; si no, según la cara tocada o hacia donde mira Ian.
  huecoRot(x, y, z, h, yaw) {
    const w = this.world, wall = (a, b) => { const d = BLOCKS[w.get(a, y, b)]; return d.solid || isHueco(w.get(a, y, b)); };
    for (const dy of [-1, 1]) { const n = w.get(x, y + dy, z); if (isHueco(n)) return rotOf(n); }
    const ax = wall(x - 1, z) + wall(x + 1, z), az = wall(x, z - 1) + wall(x, z + 1);
    if (ax !== az) return ax > az ? 0 : 1;
    return h && (h.nx || h.nz) ? (h.nx ? 1 : 0) : rotFromYaw(yaw) & 1;
  }
  // Celda donde poner: la cara apuntada; si el jugador estorba, encima del bloque apuntado; en el aire, bajo los pies (torre de salto).
  placeCell(h, has, p, id) {
    const air = !p.onGround && BLOCKS[id].solid;
    const pill = () => { const x = Math.floor(p.x), z = Math.floor(p.z), y = Math.floor(p.y + .001) - 1; return air && this.canPlace(x, y, z, id, p) ? [x, y, z] : null; };
    let r = air && p.pitch < -.8 ? pill() : null;
    if (!r && has && (h.nx || h.ny || h.nz)) {
      const x = h.x + h.nx, y = h.y + h.ny, z = h.z + h.nz;
      if (this.canPlace(x, y, z, id, p)) r = [x, y, z]; else if (h.ny !== 1 && this.canPlace(h.x, h.y + 1, h.z, id, p)) r = [h.x, h.y + 1, h.z];
    }
    return r || pill();
  }
  // Pone una pieza de la casa (id de la barra) ya con su giro (0..3, o hacia donde mira yaw); las puertas ponen sus dos mitades. Otros ids: tal cual.
  put(x, y, z, id, yaw = 0, isRot = false) {
    const it = ITEM_OF(id);
    if (!it || id !== it.base) { this.setCell(x, y, z, id); return id; }
    const rot = it.kind === 'hueco' && !isRot ? this.huecoRot(x, y, z, null, yaw) : isRot ? yaw & 3 : rotFromYaw(yaw);
    if (it.kind === 'door') { this.setCell(x, y, z, doorId(it, 0, 0, rot)); this.setCell(x, y + 1, z, doorId(it, 0, 1, rot)); } else this.setCell(x, y, z, it.base + rot);
    return it.kind === 'door' ? doorId(it, 0, 0, rot) : it.base + rot;
  }
  // Abre o cierra la puerta que ocupa la celda (cualquiera de sus dos mitades). Devuelve true (abierta) / false (cerrada) o null si no es puerta o Ian está en el hueco al cerrar. Va dentro de begin/commit.
  toggleDoor(x, y, z, p) {
    const w = this.world, d = doorInfo(w.get(x, y, z)); if (!d) return null;
    const y0 = d.top ? y - 1 : y, a = doorInfo(w.get(x, y0, z)), b = doorInfo(w.get(x, y0 + 1, z));
    if (!a || !b || a.it !== d.it || a.top || !b.top) return null;
    const open = d.open ? 0 : 1;
    if (!open && p && (inPlayer(x, y0, z, p) || inPlayer(x, y0 + 1, z, p))) return null; // cerrar sobre Ian no se puede
    this.setCell(x, y0, z, doorId(d.it, open, 0, a.rot)); this.setCell(x, y0 + 1, z, doorId(d.it, open, 1, b.rot));
    return !!open;
  }
  canRemove(x, y, z) { return y > 1 && this.world.get(x, y, z) !== B.AIR; } // las dos capas más bajas quedan siempre
  // Quita el bloque; bajo el nivel del mar junto a agua se llena de agua. Devuelve el id quitado.
  remove(x, y, z) {
    const w = this.world, id = w.get(x, y, z);
    const wet = y < w.sea && (w.get(x + 1, y, z) === B.WATER || w.get(x - 1, y, z) === B.WATER || w.get(x, y, z + 1) === B.WATER || w.get(x, y, z - 1) === B.WATER || w.get(x, y + 1, z) === B.WATER);
    this.setCell(x, y, z, wet && id !== B.WATER ? B.WATER : B.AIR); // el agua picada deja hueco
    const dr = doorInfo(id); // una puerta se quita entera
    if (dr) { const py = dr.top ? y - 1 : y + 1, o = doorInfo(w.get(x, py, z)); if (o && o.it === dr.it && o.top !== dr.top) this.setCell(x, py, z, B.AIR); }
    if (BLOCKS[w.get(x, y + 1, z)]?.kind === 'cross') this.setCell(x, y + 1, z, B.AIR); // la flor de encima no se queda flotando
    return id;
  }
}

// Cubitos que saltan al romper un bloque (reserva fija, sin crear objetos por fotograma).
export class Particles {
  constructor(scene, n = 16) {
    this.geo = new THREE.BoxGeometry(.13, .13, .13); this.i = 0;
    this.p = Array.from({ length: n }, () => {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: 0xffffff })); m.visible = false; m.frustumCulled = false; scene.add(m);
      return { m, vx: 0, vy: 0, vz: 0, life: 0 };
    });
  }
  burst(x, y, z, color) {
    for (let k = 0; k < 8; k++) {
      const q = this.p[this.i++ % this.p.length];
      q.m.material.color.setHex(color); q.m.position.set(x + .2 + Math.random() * .6, y + .2 + Math.random() * .6, z + .2 + Math.random() * .6);
      q.vx = (Math.random() - .5) * 3.2; q.vy = 1.5 + Math.random() * 2.5; q.vz = (Math.random() - .5) * 3.2; q.life = .6; q.m.scale.setScalar(1); q.m.visible = true;
    }
  }
  update(dt) {
    for (const q of this.p) {
      if (q.life <= 0) continue;
      q.life -= dt; q.vy -= 14 * dt;
      q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      q.m.rotation.x += 5 * dt; q.m.rotation.y += 4 * dt;
      q.m.scale.setScalar(Math.max(.01, Math.min(1, q.life / .25)));
      if (q.life <= 0) q.m.visible = false;
    }
  }
  dispose(scene) { for (const q of this.p) { scene.remove(q.m); q.m.material.dispose(); } this.geo.dispose(); }
}
