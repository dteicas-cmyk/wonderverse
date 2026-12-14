// Compañeros de la tienda 🐾 (V-7): perrito, zorro, dron y dragoncito de cajitas dibujados con código (colores por vértice, 2-3 mallas cada uno).
// Solo hay uno a la vez. Siguen al jugador a ~2 bloques (botan al andar, el dron y el dragón flotan); al montar en un vehículo se esconden y al bajar aparecen a su lado.
// createCompanion({ scene, world }) → { set(id), update(dt, { x, y, z, riding }), dispose(), state }
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';

// Cada modelo: { body: geometría fija, tail?: geometría con pivote (0,y,z), prop?: hélice/alas, hover: altura sobre el suelo, hop: salto al andar }. Miran hacia -Z.
function model(id) {
  const B = () => new Builder(), M = {};
  if (id === 'p-dog') {
    const b = B(), br = 0xc98a4b, dk = 0x7a4a2a, lt = 0xf3e2c2;
    b.box(-.15, .15, .24, .46, -.26, .24, br); b.box(-.13, .13, .24, .3, -.24, .22, lt);                 // cuerpo + barriga
    b.box(-.13, .13, .38, .6, -.46, -.2, br); b.box(-.09, .09, .38, .5, -.58, -.46, lt); b.box(-.04, .04, .46, .52, -.6, -.57, 0x1a1a1a); // cabeza, hocico, nariz
    b.box(-.16, -.12, .4, .62, -.4, -.3, dk); b.box(.12, .16, .4, .62, -.4, -.3, dk);                   // orejas
    for (const [x, z] of [[-.1, -.2], [.1, -.2], [-.1, .17], [.1, .17]]) b.box(x - .045, x + .045, 0, .25, z - .045, z + .045, br);
    for (const x of [-.07, .07]) b.box(x - .02, x + .02, .5, .56, -.47, -.455, 0x1a1a1a);               // ojos
    M.body = b.build(THREE); const t = B(); t.box(-.035, .035, 0, .22, 0, .06, br); t.box(-.03, .03, .16, .22, 0, .06, lt); M.tail = t.build(THREE); M.tailAt = [0, .42, .24]; M.hover = 0; M.hop = .16;
  } else if (id === 'p-fox') {
    const b = B(), or = 0xf08a24, wh = 0xfff4e0, dk = 0x3a2a20;
    b.box(-.13, .13, .24, .44, -.26, .22, or); b.box(-.11, .11, .24, .34, -.3, -.1, wh);
    b.box(-.12, .12, .38, .58, -.46, -.22, or); b.box(-.08, .08, .38, .5, -.58, -.46, wh); b.box(-.035, .035, .46, .51, -.6, -.57, 0x1a1a1a);
    b.box(-.12, -.04, .58, .78, -.36, -.28, or); b.box(.04, .12, .58, .78, -.36, -.28, or); b.box(-.1, -.06, .66, .78, -.35, -.29, dk); b.box(.06, .1, .66, .78, -.35, -.29, dk); // orejas puntiagudas
    for (const [x, z] of [[-.09, -.2], [.09, -.2], [-.09, .16], [.09, .16]]) { b.box(x - .04, x + .04, 0, .24, z - .04, z + .04, dk); }
    for (const x of [-.065, .065]) b.box(x - .02, x + .02, .5, .55, -.47, -.455, 0x1a1a1a);
    M.body = b.build(THREE); const t = B(); t.box(-.07, .07, 0, .12, 0, .22, or); t.box(-.09, .09, .02, .14, .22, .42, or); t.box(-.075, .075, .02, .13, .42, .5, wh); M.tail = t.build(THREE); M.tailAt = [0, .38, .22]; M.hover = 0; M.hop = .15;
  } else if (id === 'p-drone') {
    const b = B(), g = 0xcfd6e0, d = 0x2a3042;
    b.box(-.2, .2, -.08, .1, -.2, .2, g); b.box(-.21, .21, -.02, .03, -.21, .21, d); b.box(-.1, .1, -.04, .06, -.22, -.2, 0x38e8ff); b.box(-.05, .05, -.01, .03, -.23, -.22, 0xffffff); b.box(-.1, .1, .1, .16, -.1, .1, d);
    b.box(-.3, .3, 0, .04, -.025, .025, d); b.box(-.025, .025, 0, .04, -.3, .3, d); for (const [x, z] of [[-.3, 0], [.3, 0], [0, -.3], [0, .3]]) b.box(x - .03, x + .03, 0, .1, z - .03, z + .03, g);
    for (const x of [-.12, .12]) b.box(x - .02, x + .02, -.16, -.08, -.1, .1, d); // patines
    M.body = b.build(THREE); const p = B(); p.box(-.34, .34, .17, .19, -.03, .03, 0xe8453c); p.box(-.03, .03, .17, .19, -.34, .34, 0xe8453c); p.box(-.04, .04, .16, .2, -.04, .04, 0x2a3042);
    M.prop = p.build(THREE); M.hover = 1.35; M.hop = 0; M.fly = true;
  } else { // p-dragon
    const b = B(), gr = 0x4cc65a, lt = 0xf5e27a, dk = 0x2f8f3a, hn = 0xff9f2e;
    b.box(-.16, .16, .26, .52, -.24, .24, gr); b.box(-.13, .13, .26, .46, -.25, .2, lt);
    b.box(-.14, .14, .46, .7, -.46, -.18, gr); b.box(-.1, .1, .46, .58, -.56, -.46, gr); b.box(-.05, -.02, .5, .54, -.58, -.56, dk); b.box(.02, .05, .5, .54, -.58, -.56, dk);
    for (const x of [-.09, .09]) { b.box(x - .035, x + .035, .58, .66, -.465, -.44, 0xffffff); b.box(x - .015, x + .015, .6, .65, -.47, -.465, 0x1a1a1a); }
    b.box(-.1, -.06, .7, .84, -.34, -.3, hn); b.box(.06, .1, .7, .84, -.34, -.3, hn);                    // cuernitos
    for (const z of [-.1, .02, .14]) b.box(-.025, .025, .52, .6, z - .035, z + .035, dk);               // crestas
    for (const [x, z] of [[-.1, -.14], [.1, -.14], [-.1, .14], [.1, .14]]) b.box(x - .05, x + .05, 0, .26, z - .05, z + .05, dk);
    b.box(-.09, .09, .3, .46, .24, .5, gr); b.box(-.06, .06, .3, .4, .5, .7, gr); b.box(-.03, .03, .3, .38, .7, .84, hn);   // cola
    M.body = b.build(THREE);
    const w = B(); w.box(0, .46, 0, .04, -.06, .22, 0xff8a3a); w.box(.26, .46, 0, .04, .22, .34, 0xff8a3a); w.box(0, .12, -.02, .06, -.06, .06, dk); M.prop = w.build(THREE); M.wing = true; M.hover = .35; M.hop = .12;
  }
  return M;
}

export function createCompanion({ scene, world }) {
  const root = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), sm = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .25, depthWrite: false });
  const shadowG = new THREE.CircleGeometry(.3, 12), shadow = new THREE.Mesh(shadowG, sm); shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 1; scene.add(root, shadow); root.visible = shadow.visible = false;
  const st = { id: '', x: 0, y: 0, z: 0, yaw: 0, t: 0, moving: false, hidden: false, wasRiding: false, stuck: 0, gy: 0 };
  let M = null, body = null, tail = null, prop = null, propR = null, propL = null, geos = [];
  const clear = () => { for (const g of geos) g.dispose(); geos = []; root.clear(); body = tail = prop = propR = propL = null; };
  // Altura del suelo bajo (x,z) mirando desde cerca de y hacia abajo (si no hay, devuelve y).
  const ground = (x, z, y) => { const ix = Math.floor(x), iz = Math.floor(z); world.ensure(ix >> 4, iz >> 4); for (let k = 0, y0 = Math.floor(y) + 2; k < 12; k++) if (world.solidAt(ix, y0 - k, iz)) return y0 - k + 1; return y; };
  function place(px, py, pz, ang) { const d = 1.9; st.x = px + Math.sin(ang) * d; st.z = pz + Math.cos(ang) * d; st.gy = ground(st.x, st.z, py); st.y = st.gy; }
  function set(id) {
    id = id && id.startsWith('p-') ? id : '';
    if (id === st.id) return; st.id = id; clear(); M = null;
    if (!id) { root.visible = shadow.visible = false; return; }
    M = model(id); geos.push(M.body); body = new THREE.Mesh(M.body, mat); body.frustumCulled = false; root.add(body);
    if (M.tail) { geos.push(M.tail); tail = new THREE.Mesh(M.tail, mat); tail.position.set(...M.tailAt); tail.frustumCulled = false; root.add(tail); }
    if (M.prop && M.fly) { geos.push(M.prop); prop = new THREE.Mesh(M.prop, mat); prop.frustumCulled = false; root.add(prop); }
    if (M.wing) { geos.push(M.prop); propR = new THREE.Mesh(M.prop, mat); propL = new THREE.Mesh(M.prop, mat); propL.scale.x = -1; for (const w of [propR, propL]) { w.position.set(0, .5, .02); w.frustumCulled = false; root.add(w); } }
    st.wasRiding = true; // aparece junto al jugador en el siguiente update
  }
  function update(dt, p) {
    if (!st.id) return;
    st.t += dt;
    if (p.riding || p.hide) { root.visible = shadow.visible = false; st.wasRiding = true; return; }
    if (st.wasRiding) { st.wasRiding = false; place(p.x, p.y, p.z, p.yaw + .7); root.visible = shadow.visible = true; }
    let dx = p.x - st.x, dz = p.z - st.z, d = Math.hypot(dx, dz);
    if (d > 18 || st.stuck > 1.6) { place(p.x, p.y, p.z, p.yaw); st.stuck = 0; dx = p.x - st.x; dz = p.z - st.z; d = Math.hypot(dx, dz); }
    st.moving = false;
    if (d > 2.3 || (st.moving0 && d > 1.8)) {
      const sp = Math.min(8, 3.2 + (d - 2) * 1.6) * dt, nx = st.x + dx / d * Math.min(sp, d), nz = st.z + dz / d * Math.min(sp, d), g = ground(nx, nz, st.gy);
      if (g <= st.gy + 1.1) { st.x = nx; st.z = nz; st.gy = g; st.moving = true; st.stuck = 0; } else st.stuck += dt; // un escalón alto o una pared: espera
      st.yaw = Math.atan2(-dx, -dz);
    } else if (d > .1) { st.yaw += Math.atan2(Math.sin(Math.atan2(-dx, -dz) - st.yaw), Math.cos(Math.atan2(-dx, -dz) - st.yaw)) * Math.min(1, dt * 5); st.stuck = 0; }
    st.moving0 = st.moving;
    st.y += (st.gy - st.y) * Math.min(1, dt * 12);
    const hop = st.moving ? Math.abs(Math.sin(st.t * 10)) * M.hop : M.fly ? 0 : Math.abs(Math.sin(st.t * 2)) * .012, hov = M.hover ? M.hover + Math.sin(st.t * 2.4) * .08 : 0;
    root.visible = shadow.visible = true; root.position.set(st.x, st.y + hov + hop, st.z); root.rotation.y = st.yaw;
    root.rotation.x = M.fly && st.moving ? -.2 : 0;
    shadow.position.set(st.x, st.y + .03, st.z); shadow.scale.setScalar(Math.max(.5, 1 - (hov + hop) * .25));
    if (tail) tail.rotation.y = Math.sin(st.t * (st.moving ? 14 : 5)) * .5;
    if (prop) prop.rotation.y = st.t * 40;
    if (propR) { const f = Math.sin(st.t * (st.moving ? 12 : 6)) * .6 + .2; propR.rotation.z = f; propL.rotation.z = -f; }
  }
  return { root, set, update, get id() { return st.id; }, get state() { return { ...st, visible: root.visible }; }, dispose() { clear(); scene.remove(root, shadow); shadowG.dispose(); mat.dispose(); sm.dispose(); } };
}
