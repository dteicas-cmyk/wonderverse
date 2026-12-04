// Pista: plataformas de bloques (mallas fusionadas), muelles, turbos, estrellas (instanciadas), banderas y meta.
// Eje: se avanza hacia -Z; d = distancia recorrida (z = -d), x = lateral.
import { Builder, mergeGeos } from './geo.js';
import { createStarGeometry } from './stars.js';
import { THEMES, groundTexture } from './themes.js';
import { createMonsters } from './monster.js';

export const THICK = 2;
// Pista de prueba (~250 m). segs: [d0, d1, centroX, altura, ancho]
export const COURSES = {
  test: {
    id: 'test', theme: 'test', finish: 246,
    segs: [
      [0, 26, 0, 0, 6], [28.5, 56, 0, 0, 6], [59, 86, 2, .4, 6], [89.5, 116, -1.5, 0, 5], [119.5, 146, 0, .5, 4.5],
      [150, 163, 1, .5, 5.5], [163, 176, 1, 1, 5.5], [176, 186, 0, .5, 5], [192.5, 222, 0, 2, 6], [225.5, 258, -1, 1.5, 6],
    ],
    cps: [3, 33, 62, 93, 121, 152, 178, 196, 227],
    springs: [[184.3, 0]], turbos: [[68, 2], [205, 0]],
    // [d, x, y absoluta]
    stars: [
      ...[9, 12, 15].map(d => [d, 0, 1]), [19, -1.6, 1], [22, 1.6, 1], [27.2, 0, 2.2],
      [35, 0, 1], [38, 1.8, 1], [41, -1.8, 1], [44, 0, 1], [57.5, 1, 2.1],
      ...[72, 75, 78, 81, 84].map(d => [d, 2, 1.5]), [87.7, 1, 2.6],
      [95, -1.5, 1], [98, -3, 1], [101, -1.5, 1], [104, 0, 1], [107, -1.5, 1], [117.7, -1, 2.3],
      [126, 0, 1.5], [130, 1.4, 1.5], [134, -1.4, 1.5], [138, 0, 1.5], [148, .5, 2.4],
      [156, 1, 1.5], [168, 1, 2], [181, 0, 1.5],
      [188, 0, 3.9], [190.5, 0, 5], [193, 0, 4.4],
      ...[200, 203, 208, 212, 216].map(d => [d, 0, 3]), [223.7, -.5, 3.7],
      [232, -1, 2.5], [236, 0, 2.5], [240, -2, 2.5],
    ],
  },
};

// Ayudas para escribir estrellas: línea recta, zigzag y arco sobre un hueco.
const L = (d0, d1, step, x, y) => { const r = []; for (let d = d0; d <= d1 + 1e-6; d += step) r.push([d, x, y]); return r; };
const Z = (d0, d1, step, x, amp, y) => { const r = []; let k = 0; for (let d = d0; d <= d1 + 1e-6; d += step, k++) r.push([d, x + [0, 1, 0, -1][k % 4] * amp, y]); return r; };
const A = (d0, d1, n, x, yb, h) => { const r = []; for (let i = 0; i < n; i++) { const t = n === 1 ? .5 : i / (n - 1); r.push([d0 + (d1 - d0) * t, x, yb + h * Math.sin(Math.PI * t)]); } return r; };

// Luna de queso (~480 m). Suave: llano al principio, luego un muelle, un turbo, huecos de 2-4 m, escalones de medio metro,
// un muelle sobre un hueco de 9 m (con puente de ayuda si se cae 3 veces), curvas y un muelle de estrellas antes de la meta.
COURSES.cheese = {
  id: 'cheese', theme: 'cheese', finish: 458, friend: { d: 467, x: 0 },
  segs: [
    [0, 44, 0, 0, 7], [44, 92, 0, 0, 7], [92, 128, 1.2, 0, 6.5], [128, 160, -1.5, 0, 6],
    [162, 196, -1.5, 0, 6], [198.5, 226, 0, .5, 6], [226, 240, 0, 1, 6], [240, 254, 0, 1.5, 6],
    [254, 286, 0, 1.5, 6.5], [295, 335, 0, 1, 6.5], [335, 365, 2.5, 1.5, 5.5], [367.5, 395, -1, 1.5, 5.5],
    [399, 440, 1, 1, 6.5], [440, 480, 0, 1, 7],
  ],
  cps: [3, 32, 62, 92, 122, 150, 180, 210, 238, 262, 300, 330, 355, 382, 408, 436],
  monsters: [[76, 0, .8], [178, -1.5, .8], [430, 1, .8]], // [d, x, amplitud] sobre tramos anchos, lejos de los huecos
  springs: [[62, 0], [282, 0], [418, 1]],
  turbos: [[102, 1.2], [318, 0], [385, -1]],
  stars: [
    ...Z(10, 38, 4, 0, 1.8, 1), ...L(52, 58, 3, -2.2, 1), ...L(52, 58, 3, 2.2, 1), ...A(64, 78, 6, 0, 2.2, 2.6), ...L(81, 89, 4, 0, 1),
    ...L(96, 124, 3, 1.2, 1), ...Z(132, 156, 3.5, -1.5, 1.6, 1), ...A(157.5, 164.5, 3, -1.5, 1.6, .9), ...L(168, 192, 4, -1.5, 1), [197.2, -.7, 2.1],
    ...L(204, 222, 3, 0, 1.5), ...L(229, 237, 4, 0, 2), ...L(243, 251, 4, 0, 2.5),
    ...L(258, 274, 4, 0, 2.5), ...A(285, 298, 7, 0, 2.2, 3.2), ...L(304, 330, 3, 0, 2),
    ...Z(340, 362, 3.5, 2.5, 1.5, 2.5), [366.3, .8, 3.3], ...L(371, 392, 3, -1, 2.5), ...A(394, 400, 3, -.3, 2.6, 1.2),
    ...L(403, 413, 5, 1, 2), ...A(420, 432, 6, 1, 3.2, 3.4), ...L(443, 452, 3, 0, 2),
  ],
};

// Planeta de hielo (~470 m). Un pelín más difícil que el queso: tramos más estrechos, huecos de hasta 3,5 m, escalones de medio metro,
// curvas suaves, un muelle sobre un hueco de 9 m (con puente de ayuda) y un muelle de estrellas antes de la meta.
COURSES.ice = {
  id: 'ice', theme: 'ice', finish: 470, friend: { d: 479, x: 0 },
  segs: [
    [0, 40, 0, 0, 6.5], [40, 80, 0, 0, 6], [82.5, 110, -1, 0, 5.5], [110, 140, -2.5, 0, 5.5],
    [143, 170, 0, .5, 5.5], [170, 196, 1.5, .5, 5], [199.5, 226, 0, 0, 5], [226, 250, -1.5, 0, 5.5],
    [253, 275, 0, .5, 5.5], [275, 312, 1, 1, 5.5], [321, 350, 0, .5, 5.5], [350, 374, -2, 1, 5],
    [377, 402, 0, 1, 5], [405.5, 430, 1.5, .5, 5], [430, 456, 0, .5, 5.5], [456, 492, 0, .5, 7],
  ],
  cps: [3, 35, 65, 95, 125, 155, 185, 212, 238, 264, 292, 325, 360, 390, 418, 445],
  monsters: [[125, -2.5, .8], [235, -1.5, .8], [390, 0, .8]],
  springs: [[60, 0], [308, 1], [440, 0]],
  turbos: [[96, -1], [212, 0], [335, 0], [418, 1.5]],
  stars: [
    ...Z(10, 36, 4, 0, 1.8, 1), ...L(52, 56, 4, -2, 1), ...L(52, 56, 4, 2, 1), ...A(62, 76, 6, 0, 2.2, 2.6), ...L(86, 106, 4, -1, 1),
    ...L(114, 136, 4, -2.5, 1), ...A(140.5, 145.5, 3, -1, 1.5, .9), ...L(148, 166, 4, 0, 1.5), ...L(172, 194, 4, 1.5, 1.5), ...A(196.5, 202.5, 3, .8, 1.5, 1),
    ...L(206, 222, 4, 0, 1), ...L(230, 246, 4, -1.5, 1), ...A(250.5, 255.5, 3, -.7, 1.5, .9), ...L(260, 272, 4, 0, 1.5),
    ...A(310, 322, 7, 1, 1.5, 3.2), ...L(325, 348, 4, 0, 1.5), ...Z(353, 372, 3.5, -2, 1.5, 2), ...A(374.5, 379.5, 3, -1, 2, .9),
    ...L(381, 400, 4, 0, 2), ...A(402.5, 408.5, 3, .8, 2, 1), ...L(410, 428, 4, 1.5, 1.5), ...L(433, 437, 4, 0, 1.5), ...A(444, 456, 6, 0, 1.5, 3.2),
  ],
};

// Planeta de setas (~480 m). Un pelín más difícil que el hielo: tramos estrechos, huecos de hasta 4 m, un muelle-seta sobre un hueco
// de 6 m y otro sobre uno de 9 m (con puente de ayuda), curvas, cuatro turbos y un muelle de estrellas antes de la meta.
COURSES.mush = {
  id: 'mush', theme: 'mush', finish: 480, friend: { d: 489, x: 0 },
  segs: [
    [0, 36, 0, 0, 6], [36, 70, 0, 0, 5.5], [72.5, 100, 1.5, 0, 5], [100, 126, -1, 0, 5],
    [129, 152, 0, .5, 5], [152, 176, 2, .5, 4.5], [180, 204, 0, 1, 4.5], [204, 224, -2, 1, 4.5],
    [227.5, 258, 0, .5, 5], [264, 290, 1, 1, 5], [290, 316, -1.5, 1.5, 4.5], [319.5, 344, 0, 1.5, 4.5],
    [344, 386, 2, 1, 5], [395, 420, 0, .5, 5], [423.5, 448, -1.5, .5, 4.5], [448, 470, 0, .5, 5], [470, 500, 0, .5, 7],
  ],
  cps: [3, 30, 55, 85, 112, 140, 165, 192, 215, 240, 272, 300, 332, 360, 405, 432, 460],
  monsters: [[112, -1, .7], [238, 0, .8], [358, 2, .7]],
  springs: [[58, 0], [254, 0], [382, 2], [455, 0]],
  turbos: [[85, 1.5], [210, -2], [330, 0], [408, 0]],
  stars: [
    ...Z(10, 32, 4, 0, 1.8, 1), ...A(60, 72, 6, 0, 2, 2.6), ...L(76, 98, 4, 1.5, 1), ...L(104, 124, 4, -1, 1), ...A(125.5, 130.5, 3, -.5, 1.2, .9),
    ...L(133, 150, 4, 0, 1.5), ...L(156, 174, 4, 2, 1.5), ...A(176.5, 180.5, 3, 1, 1.5, 1), ...L(184, 202, 4, 0, 2), ...L(208, 222, 4, -2, 2),
    ...A(224.5, 229, 3, -1, 2, .9), ...L(231, 250, 4, 0, 1.5), ...A(256, 266, 6, 0, 1.8, 3.2), ...L(268, 288, 4, 1, 2), ...L(293, 314, 4, -1.5, 2.5),
    ...A(316, 322, 3, -.7, 2.5, 1), ...L(324, 342, 4, 0, 2.5), ...L(347, 366, 4, 2, 2), ...A(384, 397, 6, 2, 2, 3.2), ...L(400, 418, 4, 0, 1.5),
    ...A(420.5, 426.5, 3, -.7, 1.5, 1), ...L(428, 446, 4, -1.5, 1.5), ...A(457, 469, 6, 0, 1.5, 3),
  ],
};

export function buildTrack(THREE, course, atlas, scene, opts = {}) {
  const T = { course, segs: [], bridges: [], stars: [], springs: [], turbos: [], cps: [], finish: course.finish, disposables: [] };
  const group = new THREE.Group(); scene.add(group); T.group = group;
  const tb = new Builder(), db = new Builder();
  const theme = THEMES[course.theme || 'test'], rim = theme.rim, gt = theme.ground;
  const cb = gt ? new Builder() : null; // suelo con textura propia del planeta (si el tema la tiene)
  course.segs.forEach(([d0, d1, cx, top, w], i) => {
    T.segs.push({ d0, d1, x0: cx - w / 2, x1: cx + w / 2, top, cx, i });
    const x0 = cx - w / 2, x1 = cx + w / 2;
    if (cb) cb.texslab(x0, x1, top - THICK, top, -d1, -d0, gt.cell); else tb.slab(x0, x1, top - THICK, top, -d1, -d0, 21, 3, 2);
    // Borde luminoso a los lados y raya en el frente
    db.box(x0, x0 + .16, top, top + .1, -d1, -d0, rim[i % 2]); db.box(x1 - .16, x1, top, top + .1, -d1, -d0, rim[i % 2]);
    db.box(x0, x1, top, top + .1, -d0 - .16, -d0, rim[(i + 1) % 2]);
  });
  // Adornos flotantes junto a la pista: rocas (prueba) o trozos y ruedas de queso con agujeros (luna de queso)
  let s = 11; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const n = Math.round(course.finish / 9.5), put = (d, side, ky) => ({ d, x: side * (7 + rnd() * 11), y: -2 + rnd() * 8, sz: 1.2 + rnd() * 2.4 * ky });
  if (theme.decor === 'cheese') {
    const rounds = [];
    for (let i = 0; i < n; i++) {
      const o = put(10 + i * 9.5 + rnd() * 5, i % 2 ? 1 : -1, 1);
      if (i % 3 === 2) { // rueda de queso redonda con agujeros oscuros (cráter) y borde
        const r = o.sz * .9 + .5, h = .8 + rnd() * .5;
        rounds.push({ g: new THREE.CylinderGeometry(r, r * .92, h, 18), pos: [o.x, o.y, -o.d], c: 0xffd447 });
        rounds.push({ g: new THREE.CylinderGeometry(r * 1.02, r * 1.02, .12, 18), pos: [o.x, o.y + h / 2 - .02, -o.d], c: 0xe8891f });
        for (let k = 0; k < 3; k++) { const a = rnd() * 6.28, rr = r * (.15 + rnd() * .45), hr = r * (.14 + rnd() * .12);
          rounds.push({ g: new THREE.CylinderGeometry(hr, hr * .8, .06, 12), pos: [o.x + Math.cos(a) * rr, o.y + h / 2 + .03, -o.d + Math.sin(a) * rr], c: 0xb9780f }); }
      } else cb.texslab(o.x - o.sz, o.x + o.sz, o.y - o.sz * 1.1, o.y, -o.d - o.sz, -o.d + o.sz, gt.cell);
    }
    const dg2 = mergeGeos(THREE, rounds), dm2 = new THREE.MeshLambertMaterial({ vertexColors: true });
    group.add(new THREE.Mesh(dg2, dm2)); T.disposables.push(dg2, dm2);
  } else if (theme.decor === 'ice') { // cristales de hielo, bolas de nieve y trozos de hielo flotando
    const items = [], snow = [0xffffff, 0xe4f4ff];
    for (let i = 0; i < n; i++) {
      const o = put(10 + i * 9.5 + rnd() * 5, i % 2 ? 1 : -1, 1);
      if (i % 3 === 0) for (let k = 0; k < 4; k++) { // racimo de cristales (conos de 5 caras)
        const h = o.sz * (1.2 + rnd() * 1.4), r = .35 + rnd() * .3 * o.sz, a = k * 1.7 + rnd();
        items.push({ g: new THREE.ConeGeometry(r, h, 5), pos: [o.x + Math.cos(a) * o.sz * .5, o.y + h / 2, -o.d + Math.sin(a) * o.sz * .5], rot: [Math.sin(a) * .35, 0, -Math.cos(a) * .35], c: k % 2 ? 0x9fdcff : 0xcff0ff });
      } else if (i % 3 === 1) { // muñeco de nieve sin cara: bolas apiladas
        const r = o.sz * .8 + .4;
        items.push({ g: new THREE.SphereGeometry(r, 14, 10), pos: [o.x, o.y + r, -o.d], c: snow[0] }, { g: new THREE.SphereGeometry(r * .66, 14, 10), pos: [o.x, o.y + r * 2 + r * .45, -o.d], c: snow[1] });
        items.push({ g: new THREE.ConeGeometry(r * .1, r * .45, 5), pos: [o.x, o.y + r * 2 + r * .45, -o.d + r * .66], rot: [Math.PI / 2, 0, 0], c: 0xffa52e });
      } else cb.texslab(o.x - o.sz, o.x + o.sz, o.y - o.sz * 1.1, o.y, -o.d - o.sz, -o.d + o.sz, gt.cell);
    }
    const dg2 = mergeGeos(THREE, items), dm2 = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a4a70 });
    group.add(new THREE.Mesh(dg2, dm2)); T.disposables.push(dg2, dm2);
  } else if (theme.decor === 'mush') { // setas gigantes flotando (sombreros morados, rojos y rosas con lunares)
    const items = [], caps = [0xb06cff, 0xff6f91, 0xff9ad0];
    for (let i = 0; i < n; i++) {
      const o = put(10 + i * 9.5 + rnd() * 5, i % 2 ? 1 : -1, 1);
      if (i % 4 === 3) { cb.texslab(o.x - o.sz, o.x + o.sz, o.y - o.sz * 1.1, o.y, -o.d - o.sz, -o.d + o.sz, gt.cell); continue; }
      const r = o.sz * .9 + .7, h = r * (1.3 + rnd() * .8), cc = caps[i % 3];
      items.push({ g: new THREE.CylinderGeometry(r * .38, r * .5, h, 10), pos: [o.x, o.y + h / 2, -o.d], c: 0xfff0d6 });
      items.push({ g: new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), pos: [o.x, o.y + h, -o.d], scl: [1, .72, 1], c: cc });
      for (let k = 0; k < 4; k++) { const a = rnd() * 6.28, f = .25 + rnd() * .5, rr = r * f, yy = Math.sqrt(Math.max(0, 1 - f * f)) * r * .72; // lunares sobre el sombrero
        items.push({ g: new THREE.SphereGeometry(r * .14, 8, 6), pos: [o.x + Math.cos(a) * rr, o.y + h + yy, -o.d + Math.sin(a) * rr], scl: [1, .45, 1], c: 0xffffff }); }
    }
    const dg2 = mergeGeos(THREE, items), dm2 = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2060 });
    group.add(new THREE.Mesh(dg2, dm2)); T.disposables.push(dg2, dm2);
  } else for (let i = 0; i < 26; i++) {
    const d = 10 + i * 10 + rnd() * 6, side = i % 2 ? 1 : -1, x = side * (7 + rnd() * 11), y = -2 + rnd() * 8, sz = 1.2 + rnd() * 2.4;
    tb.slab(x - sz, x + sz, y - sz * 1.2, y, -d - sz, -d + sz, 3, 3, 2);
  }
  // Amiguito del final: peana de queso donde espera en su burbuja
  if (course.friend) { const f = course.friend, seg = segAt(T, f.d), y = seg.top; (cb || tb).texslab(f.x - 1.5, f.x + 1.5, y, y + .5, -f.d - 1.5, -f.d + 1.5, gt ? gt.cell : 2); T.friend = { d: f.d, x: f.x, y: y + .5 }; }
  // Muelles: base roja, resorte amarillo, plato azul (hielo: azul y blanco; setas: tronco crema con sombrero de lunares)
  for (const [d, x] of course.springs) {
    const seg = segAt(T, d), y = seg.top, sc = theme.spring;
    if (theme.decor === 'mush') {
      db.box(x - .32, x + .32, y, y + .7, -d - .32, -d + .32, sc[0]);
      db.box(x - .8, x + .8, y + .7, y + .9, -d - .8, -d + .8, sc[1]); db.box(x - .62, x + .62, y + .9, y + 1.06, -d - .62, -d + .62, sc[1]); db.box(x - .38, x + .38, y + 1.06, y + 1.16, -d - .38, -d + .38, sc[1]);
      for (const [px, pz] of [[-.4, -.3], [.4, .25], [0, .1]]) db.box(x + px - .13, x + px + .13, y + .92, y + 1.1, -d + pz - .13, -d + pz + .13, sc[2]);
      db.box(x - .2, x + .2, y + 1.16, y + 1.22, -d - .2, -d + .2, sc[3]);
    } else if (sc) {
      db.box(x - .7, x + .7, y, y + .18, -d - .7, -d + .7, sc[0]);
      db.box(x - .38, x + .38, y + .18, y + .5, -d - .38, -d + .38, sc[1]); db.box(x - .28, x + .28, y + .5, y + .62, -d - .28, -d + .28, sc[2]);
      db.box(x - .62, x + .62, y + .62, y + .8, -d - .62, -d + .62, sc[3]);
    } else {
      db.box(x - .7, x + .7, y, y + .18, -d - .7, -d + .7, 0xe84a4a);
      db.box(x - .38, x + .38, y + .18, y + .5, -d - .38, -d + .38, 0xffd23f); db.box(x - .28, x + .28, y + .5, y + .62, -d - .28, -d + .28, 0xb8860b);
      db.box(x - .62, x + .62, y + .62, y + .8, -d - .62, -d + .62, 0x3d8bff);
    }
    T.springs.push({ d, x, y });
  }
  // Turbos: placa amarilla con tres flechas
  for (const [d, x] of course.turbos) {
    const y = segAt(T, d).top + .04;
    db.box(x - 1.3, x + 1.3, y - .04, y + .06, -d - 1.6, -d + 1.6, 0xff9a1f);
    for (let k = -1; k <= 1; k++) { // tres chevrones apuntando hacia delante
      const z = -d - k * 1.0, yy = y + .075;
      for (const m of [-1, 1]) {
        const A = [x, yy, z - .5], B = [x + m * .8, yy, z + .2], C = [x + m * .8, yy, z + .55], D = [x, yy, z - .15];
        db.tri(A, B, C, 0xfff2a0); db.tri(A, C, D, 0xfff2a0);
      }
    }
    T.turbos.push({ d, x, y });
  }
  // Banderas de punto de control (una a cada lado) y recorrido de reaparición
  for (const d of course.cps) {
    const seg = segAt(T, d), y = seg.top, xs = [seg.x0 + .5, seg.x1 - .5];
    for (const x of xs) {
      db.box(x - .07, x + .07, y, y + 2.1, -d - .07, -d + .07, 0xf4f6fb);
      db.tri([x, y + 2.1, -d], [x, y + 1.45, -d], [x + (x > seg.cx ? -1 : 1) * .95, y + 1.78, -d], 0xff5fa0);
      db.tri([x, y + 2.1, -d], [x + (x > seg.cx ? -1 : 1) * .95, y + 1.78, -d], [x, y + 1.45, -d], 0xff5fa0);
    }
    T.cps.push({ d, x: seg.cx, y, seg: seg.i });
  }
  // Meta: arco de colores y raya a cuadros
  { const f = course.finish, seg = segAt(T, f), y = seg.top, xa = seg.x0 + .1, xb = seg.x1 - .1;
    db.box(xa, xa + .6, y, y + 4.6, -f - .3, -f + .3, 0xff5fa0); db.box(xb - .6, xb, y, y + 4.6, -f - .3, -f + .3, 0x45e6ff);
    for (let k = 0; k < 10; k++) db.box(xa + k * (xb - xa) / 10, xa + (k + 1) * (xb - xa) / 10, y + 4.6, y + 5.2, -f - .3, -f + .3, k % 2 ? 0xffffff : 0x1b2145);
    for (let k = 0; k < 12; k++) for (let r = 0; r < 2; r++) { const z0 = -f - .5 + r * .5; db.box(seg.cx - 3 + k * .5, seg.cx - 2.5 + k * .5, y, y + .06, z0, z0 + .5, (k + r) % 2 ? 0xffffff : 0x1b2145); }
    T.arch = { d: f, y, x: seg.cx };
  }
  // Mallas fusionadas: pista (con atlas) y decoración (color liso)
  const tg = tb.n ? tb.build(THREE) : null, dg = db.build(THREE);
  const tm = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true }), dm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const dMesh = new THREE.Mesh(dg, dm); group.add(dMesh); if (tg) group.add(new THREE.Mesh(tg, tm));
  T.disposables.push(...[tg, dg, tm, dm].filter(Boolean));
  if (cb) { const cg = cb.build(THREE), tex = groundTexture(THREE, gt), cm = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }); group.add(new THREE.Mesh(cg, cm)); T.disposables.push(cg, tex, cm); }
  // Estrellas: una malla instanciada
  const sg = createStarGeometry(THREE), sm = new THREE.MeshBasicMaterial({ vertexColors: true });
  const N = course.stars.length, inst = new THREE.InstancedMesh(sg, sm, N); inst.frustumCulled = false; group.add(inst);
  course.stars.forEach(([d, x, y], i) => T.stars.push({ d, x, y, got: false, i }));
  T.inst = inst; T.starGeo = sg; T.disposables.push(sg, sm, inst);
  // Puente de ayuda (se crea al hacer falta): tablón brillante sobre un hueco
  T.trackMat = tm;
  T.resetStars = () => { for (const st of T.stars) st.got = false; };
  T.addBridge = (i) => { // hueco entre el tramo i y el i+1
    if (T.bridges[i]) return null;
    const a = T.segs[i], b = T.segs[i + 1]; if (!b) return null;
    const d0 = a.d1 - .6, d1 = b.d0 + .6, x0 = Math.min(a.x0, b.x0) + .4, x1 = Math.max(a.x1, b.x1) - .4, top = Math.min(a.top, b.top);
    const br = { d0, d1, x0, x1, top, cx: (x0 + x1) / 2, i: -1, bridge: true, age: 0 };
    T.segs.push(br); T.bridges[i] = br;
    const bb = new Builder(); bb.slab(x0, x1, -.6, 0, -d1, -d0, 18, 18, 1.5); const g = bb.build(THREE); T.disposables.push(g);
    const m = new THREE.Mesh(g, tm); m.position.y = top; m.scale.y = .01; group.add(m); br.mesh = m; return br;
  };
  T.monsters = createMonsters(THREE, course, T, group, opts);
  T.dispose = () => { T.monsters.dispose(); scene.remove(group); T.disposables.forEach(o => o.dispose?.()); };
  return T;
}

// Tramo que contiene la distancia d (el más cercano si cae en un hueco).
export function segAt(T, d) {
  let best = T.segs[0], bd = 1e9;
  for (const s of T.segs) { const k = d < s.d0 ? s.d0 - d : d > s.d1 ? d - s.d1 : 0; if (k < bd) { bd = k; best = s; } }
  return best;
}
