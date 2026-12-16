// V-10 Granja: los animales y el granjero de la granja de city.js (FARM). Modelos de cajitas dibujados con código (vox.js), cada especie en UNA malla instanciada
// (3 llamadas de dibujo en total) y solo se dibujan/actualizan con Ian a menos de 110 bloques. Pasean dentro del corral (FARM.pen), picotean y paran; nunca hacen daño.
// Los eventos de la granja (zoneevents.js) reutilizan los modelos: farm.models = { cow, pig, hen, gold } (geometrías compartidas: no hay que liberarlas).
// createFarm({ scene, player, sfx, say }) → { update(dt, time), models, pen, farmer, hens, dispose, debug }
import * as THREE from '../vendor/three/three.module.js';
import { FARM } from './city.js';
import { part, merge, BOX, SPH, CYL, CONE, MAT } from './vox.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const GY1 = 25;

export function farmModels() { // todos miran hacia +Z; el origen está en el suelo, en el centro del animal
  const P = part;
  const cow = merge([
    P(BOX, 0, 1.25, 0, 0xf4f1ea, { sx: 1.15, sy: 1.0, sz: 2.0 }), P(BOX, .3, 1.5, .35, 0x3a2e2a, { sx: .6, sy: .62, sz: .7 }), P(BOX, -.4, 1.1, -.5, 0x3a2e2a, { sx: .5, sy: .55, sz: .6 }), P(BOX, .59, 1.0, -.6, 0x3a2e2a, { sx: .08, sy: .4, sz: .5 }), // cuerpo con manchas
    P(BOX, 0, 1.75, 1.2, 0xf4f1ea, { sx: .8, sy: .8, sz: .75 }), P(BOX, 0, 1.55, 1.68, 0xf2b6a8, { sx: .6, sy: .4, sz: .2 }), P(BOX, -.14, 1.55, 1.79, 0x7a3b3b, { sx: .08, sy: .08, sz: .04 }), P(BOX, .14, 1.55, 1.79, 0x7a3b3b, { sx: .08, sy: .08, sz: .04 }), // cabeza y morro
    P(BOX, -.22, 1.9, 1.62, 0x14141c, { sx: .1, sy: .1, sz: .06 }), P(BOX, .22, 1.9, 1.62, 0x14141c, { sx: .1, sy: .1, sz: .06 }), // ojos
    P(CONE, -.38, 2.3, 1.1, 0xe9d9a8, { sx: .1, sy: .3, sz: .1, rz: .3 }), P(CONE, .38, 2.3, 1.1, 0xe9d9a8, { sx: .1, sy: .3, sz: .1, rz: -.3 }), // cuernos
    P(BOX, -.5, 1.95, 1.0, 0x3a2e2a, { sx: .25, sy: .12, sz: .3 }), P(BOX, .5, 1.95, 1.0, 0x3a2e2a, { sx: .25, sy: .12, sz: .3 }), // orejas
    P(BOX, 0, .88, -.35, 0xf2b6a8, { sx: .4, sy: .2, sz: .5 }), P(BOX, 0, 1.4, -1.05, 0x3a2e2a, { sx: .12, sy: .9, sz: .12, rx: .15 }), // ubre y cola
    ...[[-.42, .7], [.42, .7], [-.42, -.75], [.42, -.75]].map(([x, z]) => P(BOX, x, .38, z, 0xe0ddd4, { sx: .3, sy: .76, sz: .3 })),
    ...[[-.42, .7], [.42, .7], [-.42, -.75], [.42, -.75]].map(([x, z]) => P(BOX, x, .06, z, 0x2a2a30, { sx: .32, sy: .14, sz: .32 })),
  ]);
  const pig = merge([
    P(BOX, 0, .78, 0, 0xffa9bd, { sx: .85, sy: .75, sz: 1.35 }), P(BOX, 0, .95, .85, 0xffb5c6, { sx: .7, sy: .65, sz: .55 }), P(BOX, 0, .86, 1.2, 0xff8fa8, { sx: .42, sy: .3, sz: .16 }), // cuerpo, cabeza, hocico
    P(BOX, -.07, .86, 1.29, 0x7a2a3c, { sx: .06, sy: .08, sz: .03 }), P(BOX, .07, .86, 1.29, 0x7a2a3c, { sx: .06, sy: .08, sz: .03 }),
    P(BOX, -.2, 1.12, 1.15, 0x14141c, { sx: .08, sy: .08, sz: .05 }), P(BOX, .2, 1.12, 1.15, 0x14141c, { sx: .08, sy: .08, sz: .05 }),
    P(CONE, -.28, 1.38, .8, 0xff8fa8, { sx: .18, sy: .24, sz: .1, rz: .35 }), P(CONE, .28, 1.38, .8, 0xff8fa8, { sx: .18, sy: .24, sz: .1, rz: -.35 }), // orejas
    P(BOX, 0, 1.0, -.75, 0xff8fa8, { sx: .1, sy: .1, sz: .22, rx: .6 }), P(BOX, 0, 1.1, -.88, 0xff8fa8, { sx: .08, sy: .08, sz: .12 }), // rabito
    ...[[-.28, .48], [.28, .48], [-.28, -.48], [.28, -.48]].map(([x, z]) => P(BOX, x, .22, z, 0xffa9bd, { sx: .22, sy: .44, sz: .22 })),
  ]);
  const hen = col => merge([
    P(SPH, 0, .55, 0, col[0], { sx: .38, sy: .36, sz: .5 }), P(SPH, 0, .98, .3, col[0], { sx: .22, sy: .24, sz: .22 }), P(BOX, 0, .92, .52, 0xff9b21, { sx: .1, sy: .08, sz: .14 }), // cuerpo, cabeza, pico
    P(BOX, 0, 1.18, .27, col[1], { sx: .06, sy: .18, sz: .16 }), P(BOX, 0, .78, .45, col[1], { sx: .05, sy: .14, sz: .06 }),                         // cresta y barbilla
    P(BOX, -.08, 1.02, .46, 0x14141c, { sx: .05, sy: .05, sz: .03 }), P(BOX, .08, 1.02, .46, 0x14141c, { sx: .05, sy: .05, sz: .03 }),
    P(SPH, 0, .78, -.42, col[2], { sx: .15, sy: .3, sz: .2, rx: -.5 }), P(SPH, -.32, .56, -.02, col[2], { sx: .08, sy: .22, sz: .32 }), P(SPH, .32, .56, -.02, col[2], { sx: .08, sy: .22, sz: .32 }), // cola y alas
    P(BOX, -.09, .18, .02, 0xff9b21, { sx: .05, sy: .36, sz: .05 }), P(BOX, .09, .18, .02, 0xff9b21, { sx: .05, sy: .36, sz: .05 }),
  ]);
  return { cow, pig, hen: hen([0xf4ecd8, 0xe23b3b, 0xcfc2a2]), gold: hen([0xffd23f, 0xff8a1f, 0xf5a800]) };
}
export const FARMER_GEO = () => merge([
  part(BOX, 0, .55, 0, 0x3a6fb5, { sx: .55, sy: .75, sz: .35 }), part(BOX, 0, 1.3, 0, 0xb3402f, { sx: .6, sy: .8, sz: .38 }),                // piernas con peto azul y camisa roja
  part(BOX, 0, 1.12, .2, 0x3a6fb5, { sx: .46, sy: .5, sz: .06 }), part(BOX, -.2, 1.5, .21, 0xe8c25a, { sx: .08, sy: .08, sz: .04 }), part(BOX, .2, 1.5, .21, 0xe8c25a, { sx: .08, sy: .08, sz: .04 }),
  part(BOX, 0, 1.95, 0, 0xf1c9a0, { sx: .42, sy: .42, sz: .42 }), part(BOX, -.1, 1.99, .22, 0x14141c, { sx: .06, sy: .06, sz: .03 }), part(BOX, .1, 1.99, .22, 0x14141c, { sx: .06, sy: .06, sz: .03 }),
  part(BOX, 0, 1.76, .2, 0x8a5a33, { sx: .3, sy: .1, sz: .06 }),                                                                         // barba
  part(CYL, 0, 2.2, 0, 0xe3c26a, { sx: .55, sy: .06, sz: .55 }), part(CYL, 0, 2.32, 0, 0xe3c26a, { sx: .3, sy: .2, sz: .3 }), part(BOX, 0, 2.27, 0, 0xb3402f, { sx: .33, sy: .05, sz: .33 }), // sombrero de paja con cinta
  part(BOX, -.4, 1.3, 0, 0xb3402f, { sx: .16, sy: .7, sz: .2 }), part(BOX, .4, 1.3, 0, 0xb3402f, { sx: .16, sy: .7, sz: .2 }),
]);

export function createFarm({ scene, player, sfx, say }) {
  const M = farmModels(), pen = FARM.pen, group = new THREE.Group(), D = new THREE.Object3D(); scene.add(group);
  const SP = { cow: { n: 3, sp: .9, sc: 1 }, pig: { n: 2, sp: 1.25, sc: 1 }, hen: { n: 5, sp: 1.6, sc: 1 } }, ims = {}, animals = [];
  for (const k of Object.keys(SP)) { const im = new THREE.InstancedMesh(M[k], MAT, SP[k].n); im.frustumCulled = false; group.add(im); ims[k] = im; for (let i = 0; i < SP[k].n; i++) animals.push({ k, i, x: rnd(pen.x0 + 1, pen.x1 - 1), z: rnd(pen.z0 + 1, pen.z1 - 1), yaw: rnd(0, 6.28), tx: 0, tz: 0, wait: rnd(0, 3), ph: rnd(0, 6.28), peck: 0 }); }
  const farmerMesh = new THREE.Mesh(FARMER_GEO(), MAT); farmerMesh.frustumCulled = false; group.add(farmerMesh);
  const F = { x: FARM.farmer.x, z: FARM.farmer.z, yaw: Math.PI, waveT: 0, greet: 0 };
  const near = () => Math.hypot(player.x - FARM.x, player.z - FARM.z) < 110;
  group.visible = false;
  function update(dt, time) {
    const on = near(); group.visible = on; if (!on) return;
    for (const a of animals) {
      const S = SP[a.k];
      if (a.wait > 0) { a.wait -= dt; a.peck = Math.max(0, Math.sin(time * 9 + a.ph)) * (a.k === 'hen' ? .35 : 0); if (a.wait <= 0) { a.tx = rnd(pen.x0 + .8, pen.x1 - .8); a.tz = rnd(pen.z0 + .8, pen.z1 - .8); } }
      else {
        const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
        if (d < .3) a.wait = rnd(1.5, 5); else { const m = Math.min(d, S.sp * dt); a.x += dx / d * m; a.z += dz / d * m; let da = Math.atan2(dx, dz) - a.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); a.yaw += da * Math.min(1, dt * 4); a.peck = 0; }
      }
      const walking = a.wait <= 0, hop = walking ? Math.abs(Math.sin(time * (a.k === 'hen' ? 11 : 6) + a.ph)) * (a.k === 'hen' ? .12 : .06) : 0;
      D.position.set(a.x, GY1 + hop, a.z); D.rotation.set(a.peck, a.yaw, 0); D.scale.setScalar(S.sc); D.updateMatrix(); ims[a.k].setMatrixAt(a.i, D.matrix);
    }
    for (const k of Object.keys(ims)) ims[k].instanceMatrix.needsUpdate = true;
    // el granjero mira a Ian y saluda con la mano (voz existente del vecino) cuando se acerca
    const dx = player.x - F.x, dz = player.z - F.z, d = Math.hypot(dx, dz);
    if (d < 40) { let da = Math.atan2(dx, dz) - F.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); F.yaw += da * Math.min(1, dt * 3); }
    F.greet -= dt; if (d < 7 && F.greet <= 0) { F.greet = 60; F.waveT = 2.2; sfx?.('ok'); say?.('', { icons: ['🧑‍🌾', '👋'], key: 'granjero', gap: 20000, line: ['vecino', 'hola'] }); }
    F.waveT = Math.max(0, F.waveT - dt);
    farmerMesh.position.set(F.x, GY1 + (F.waveT > 0 ? Math.abs(Math.sin(time * 8)) * .15 : 0), F.z); farmerMesh.rotation.set(0, F.yaw, F.waveT > 0 ? Math.sin(time * 10) * .08 : 0);
  }
  return {
    update, models: M, pen, farmer: F, animals,
    get hens() { return animals.filter(a => a.k === 'hen'); },
    dispose() { scene.remove(group); for (const im of Object.values(ims)) im.dispose(); farmerMesh.geometry.dispose(); for (const g of Object.values(M)) g.dispose(); },
    debug: { animals, group, farmer: F, greet() { F.greet = 0; } },
  };
}
