// Piezas de la casa (V-12): puertas que se abren, ventanas (cristales) y muebles. Solo datos, sin THREE (los usan world, mesher, edit, hotbar y build).
// Cada pieza son varios ids de bloque seguidos (uno por orientación y, en las puertas, abierta/cerrada y mitad de abajo/arriba);
// así el estado se guarda en el mundo como cualquier bloque (IndexedDB, deshacer/rehacer) sin metadatos aparte.
// El hueco de la barra y de la tienda lleva el id BASE de la pieza (cerrada, abajo, orientación 0); al poner se elige la orientación según hacia dónde mira Ian.
// Modelo: lista de cajas { b:[x0,y0,z0,x1,y1,z1] (0..1 dentro de la celda, el FRENTE mira a +z), t: baldosa | [+x,-x,+y,-y,+z,-z], g: 1 si brilla }.
// Las texturas se recortan de la baldosa según la posición dentro de la celda (como un trozo de bloque), ver mesher.js.
export const START = 61; // primer id libre (el último bloque normal es 60)
const WOOD = 9, DWOOD = 93, METAL = 66, BLACK = 81, STEEL = 85;
const S = (side, top = side, bot = side) => [side, side, top, bot, side, side]; // baldosas de una caja: lados, arriba, abajo
const F = (arr, front) => { const a = arr.slice(); a[4] = front; return a; }; // cambia la cara del frente (+z)

// kind: 'door' (16 ids: estado × mitad × 4 giros) · 'pane' (4 ids) · 'mueble' (4 ids)
export const ITEMS_H = [
  { k: 'puerta', kind: 'door', name: 'puerta', lo: 68, hi: 69, edge: WOOD, color: 0xa8743a },
  { k: 'puertam', kind: 'door', name: 'puerta de metal', lo: 70, hi: 71, edge: METAL, color: 0x6a7480 },
  { k: 'vidrio', kind: 'pane', name: 'ventana', tile: 72, color: 0xbfe6f2 },
  { k: 'vidrioa', kind: 'pane', name: 'cristal azul', tile: 73, color: 0x3d8bff, price: 10 },
  { k: 'vidrior', kind: 'pane', name: 'cristal rojo', tile: 74, color: 0xe8453c, price: 10 },
  { k: 'vidriod', kind: 'pane', name: 'cristal dorado', tile: 75, color: 0xffc933, price: 15 },
  { k: 'alfombra', kind: 'mueble', name: 'alfombra', price: 10, solid: false, color: 0xb02e28, boxes: [{ b: [0, 0, 0, 1, .06, 1], t: 88 }] },
  { k: 'maceta', kind: 'mueble', name: 'planta', price: 12, solid: false, color: 0x3fa83a, boxes: [
    { b: [.28, 0, .28, .72, .34, .72], t: [86, 86, 2, 86, 86, 86] }, { b: [.46, .34, .46, .54, .6, .54], t: 87 },
    { b: [.2, .5, .2, .8, .88, .8], t: 87 }, { b: [.32, .88, .32, .68, 1, .68], t: 87 }] },
  { k: 'silla', kind: 'mueble', name: 'silla', price: 15, solid: false, color: 0xa8743a, boxes: [
    { b: [.14, 0, .14, .26, .36, .26], t: DWOOD }, { b: [.74, 0, .14, .86, .36, .26], t: DWOOD }, { b: [.14, 0, .74, .26, .36, .86], t: DWOOD }, { b: [.74, 0, .74, .86, .36, .86], t: DWOOD },
    { b: [.12, .36, .12, .88, .48, .88], t: WOOD }, { b: [.12, .48, .12, .88, 1, .24], t: WOOD }] },
  { k: 'mesa', kind: 'mueble', name: 'mesa', price: 20, solid: true, color: 0xdba961, boxes: [
    { b: [.06, 0, .06, .2, .74, .2], t: DWOOD }, { b: [.8, 0, .06, .94, .74, .2], t: DWOOD }, { b: [.06, 0, .8, .2, .74, .94], t: DWOOD }, { b: [.8, 0, .8, .94, .74, .94], t: DWOOD },
    { b: [0, .74, 0, 1, .94, 1], t: WOOD }] },
  { k: 'lampara', kind: 'mueble', name: 'lámpara', price: 20, solid: false, color: 0xffd27a, boxes: [
    { b: [.3, 0, .3, .7, .08, .7], t: BLACK }, { b: [.46, .08, .46, .54, .62, .54], t: METAL }, { b: [.22, .6, .22, .78, 1, .78], t: 89, g: 1 }] },
  { k: 'sofa', kind: 'mueble', name: 'sofá', price: 30, solid: true, color: 0x7a2c4e, boxes: [
    { b: [0, 0, .08, 1, .34, 1], t: 78 }, { b: [0, .34, .08, 1, .88, .34], t: 78 }, { b: [0, .34, .34, .17, .62, 1], t: 78 }, { b: [.83, .34, .34, 1, .62, 1], t: 78 },
    { b: [.17, .34, .34, .83, .5, .98], t: 78 }] },
  { k: 'cama', kind: 'mueble', name: 'cama', price: 30, solid: true, color: 0xc43b3b, boxes: [
    { b: [0, 0, 0, 1, .28, 1], t: DWOOD }, { b: [0, .28, 0, 1, .9, .1], t: DWOOD }, { b: [0, .28, .92, 1, .46, 1], t: DWOOD },
    { b: [.05, .28, .1, .95, .5, .92], t: [77, 77, 76, 77, 77, 77] }, { b: [.12, .5, .12, .88, .6, .4], t: 77 }] },
  { k: 'libreria', kind: 'mueble', name: 'librería', price: 30, solid: true, color: 0x7a4a26, boxes: [{ b: [0, 0, 0, 1, 1, 1], t: F(S(DWOOD), 79) }] },
  { k: 'cocina', kind: 'mueble', name: 'cocina', price: 35, solid: true, color: 0x9aa3ae, boxes: [
    { b: [0, 0, 0, 1, .88, 1], t: F(S(DWOOD), 82) }, { b: [0, .88, 0, 1, 1, 1], t: 83 }] },
  { k: 'nevera', kind: 'mueble', name: 'nevera', price: 35, solid: true, color: 0xdfe6ee, boxes: [{ b: [.06, 0, .06, .94, 1, .94], t: F(S(STEEL), 84) }] },
  { k: 'tele', kind: 'mueble', name: 'tele', price: 45, solid: true, color: 0x3ef2ff, boxes: [
    { b: [.1, 0, .22, .9, .36, .78], t: DWOOD }, { b: [.04, .36, .34, .96, .9, .58], t: BLACK }, { b: [.1, .42, .58, .9, .84, .6], t: 80, g: 1 }] },
  { k: 'escritorio', kind: 'mueble', name: 'escritorio gaming', price: 60, solid: true, color: 0xff3df0, boxes: [
    { b: [.04, 0, .06, .14, .62, .94], t: BLACK }, { b: [.86, 0, .06, .96, .62, .94], t: BLACK }, { b: [0, .62, 0, 1, .72, 1], t: 91 },
    { b: [.12, .72, .2, .66, .98, .3], t: BLACK }, { b: [.14, .75, .3, .64, .95, .31], t: 90, g: 1 },
    { b: [.72, .72, .4, .94, .98, .85], t: F(S(BLACK), 92), g: 0 }, { b: [.2, .72, .55, .6, .75, .8], t: 92, g: 1 }] },
];

// ---- ids ----
// puerta: id = base + ((abierta*2 + mitad)*4 + giro) (mitad 0 = abajo, 1 = arriba) · cristal y mueble: id = base + giro
export const DEFS = []; // por id desde START: { item, off, ... }
const BASE = {}; // clave de pieza -> id base
let next = START;
for (const it of ITEMS_H) {
  it.base = next; BASE[it.k] = next;
  const n = it.kind === 'door' ? 16 : 4;
  for (let o = 0; o < n; o++) DEFS.push({ item: it, off: o });
  next += n;
}
export const END = next; // primer id libre después de las piezas

// Hueco (2026-12-28): marco vacío para dejar una abertura en una pared; se ve y se pasa a través. Sus 4 ids (giros) van al FINAL de la tabla de bloques
// (174-177, después de la piedra agrietada) para no mover ningún id ya guardado; world.js comprueba que coincidan.
// e = lado del marco [dx, dy]: el mallado no lo dibuja si por ahí sigue otro hueco igual, así varios juntos forman una abertura grande (dos en alto = una puerta).
const FR = .1;
export const HUECO = { k: 'hueco', kind: 'hueco', name: 'hueco', base: 174, solid: false, color: 0x7a4a26, boxes: [
  { b: [0, 0, 0, FR, 1, 1], t: DWOOD, e: [-1, 0] }, { b: [0, 0, 0, 1, FR / 2, 1], t: DWOOD, e: [0, -1] },
  { b: [1 - FR, 0, 0, 1, 1, 1], t: DWOOD, e: [1, 0] }, { b: [0, 1 - FR, 0, 1, 1, 1], t: DWOOD, e: [0, 1] }] };
const LATE = [0, 1, 2, 3].map(off => ({ item: HUECO, off }));
const defOf = id => (id >= START && id < END ? DEFS[id - START] : id >= HUECO.base && id < HUECO.base + 4 ? LATE[id - HUECO.base] : null);
export const isHueco = id => id >= HUECO.base && id < HUECO.base + 4;

export const ITEM_OF = id => defOf(id)?.item ?? null;
export const isHome = id => defOf(id) !== null;
export const baseOf = id => { const it = ITEM_OF(id); return it ? it.base : id; }; // id de la barra de una pieza (o el mismo id)
export const rotOf = id => ((defOf(id)?.off ?? 0) & 3);
export const doorInfo = id => { const it = ITEM_OF(id); if (!it || it.kind !== 'door') return null; const o = DEFS[id - START].off; return { it, open: o >> 3, top: (o >> 2) & 1, rot: o & 3 }; };
export const doorId = (it, open, top, rot) => it.base + ((open * 2 + top) * 4 + rot);
export const HOME_ITEMS = ITEMS_H; // catálogo
export const FREE = ITEMS_H.filter(i => !i.price).map(i => i.base); // puertas y ventana: gratis en la barra desde el principio
export const BY_KEY = Object.fromEntries(ITEMS_H.map(i => [i.k, i]));
export const NAME = Object.fromEntries([...ITEMS_H, HUECO].map(i => [i.base, i.name]));
export const shopId = it => 'm-' + it.k; // id del artículo en la tienda (save.life.owned)
export const BY_SHOP = Object.fromEntries(ITEMS_H.filter(i => i.price).map(i => [shopId(i), i]));

// Giro (0..3) para que el FRENTE de la pieza mire hacia quien la pone: el frente local es +z; con yaw 0 se mira al norte (-z), así que gira = yaw / 90°.
export const rotFromYaw = yaw => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
// id que se pone de verdad (con giro) a partir del de la barra; para lo demás devuelve el mismo
export function idFor(base, rot) { const it = ITEM_OF(base); if (!it) return base; return it.kind === 'door' ? doorId(it, 0, 0, rot) : it.base + rot; }

// Cajas del bloque en su giro 0 (para el mallado y los iconos). Puertas y cristales se construyen aquí también.
const DOOR_T = (e, d) => [e, e, e, e, d, d];
export function boxesOf(id) {
  const it = ITEM_OF(id); if (!it) return null;
  const o = defOf(id).off;
  if (it.kind === 'door') {
    const open = (o >> 3) & 1, top = (o >> 2) & 1, d = top ? it.hi : it.lo;
    return open ? [{ b: [0, 0, 0, .16, 1, 1], t: [d, d, it.edge, it.edge, it.edge, it.edge] }] : [{ b: [0, 0, .42, 1, 1, .58], t: DOOR_T(it.edge, d) }];
  }
  if (it.kind === 'pane') return [{ b: [0, 0, .44, 1, 1, .56], t: [DWOOD, DWOOD, DWOOD, DWOOD, it.tile, it.tile], trans: 1, skip: 3 }]; // skip: no dibuja los extremos (±x)
  return it.boxes;
}
export function blockDefs(late = false) { // entradas para el array BLOCKS de world.js (ids START..END-1; late = las del hueco, que van al final)
  return (late ? LATE : DEFS).map((d, i) => {
    const it = d.item, id = (late ? HUECO.base : START) + i, di = doorInfo(id);
    const solid = it.kind === 'door' ? !di.open : it.kind === 'pane' ? true : it.solid;
    return { name: it.name, solid, kind: 'model', home: true, trans: it.kind === 'pane', boxes: boxesOf(id), rot: d.off & 3, tiles: [9, 9, 9] };
  });
}
// Colores para el mapa y las partículas
export const COLORS = Object.fromEntries([...DEFS.map((d, i) => [START + i, d.item.color]), ...LATE.map((d, i) => [HUECO.base + i, d.item.color])]);

// Cajas para el icono (vista isométrica): la puerta se dibuja entera (las dos mitades una sobre otra, cada baldosa estirada a media altura: v = rango de la baldosa)
export function iconBoxes(id) {
  const it = ITEM_OF(id); if (!it) return null;
  if (it.kind !== 'door') return boxesOf(id);
  return [{ b: [0, 0, .42, 1, .5, .58], t: DOOR_T(it.edge, it.lo), v: [0, 1] }, { b: [0, .5, .42, 1, 1, .58], t: DOOR_T(it.edge, it.hi), v: [0, 1] }];
}
