// Pista: plataformas de bloques (mallas fusionadas), muelles, turbos, estrellas (instanciadas), banderas y meta.
// Eje: se avanza hacia -Z; d = distancia recorrida (z = -d), x = lateral.
import { Builder } from './geo.js';
import { createStarGeometry } from './stars.js';

export const THICK = 2;
// Pista de prueba (~250 m). segs: [d0, d1, centroX, altura, ancho]
export const COURSES = {
  test: {
    id: 'test', finish: 246,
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

export function buildTrack(THREE, course, atlas, scene) {
  const T = { course, segs: [], bridges: [], stars: [], springs: [], turbos: [], cps: [], finish: course.finish, disposables: [] };
  const group = new THREE.Group(); scene.add(group); T.group = group;
  const tb = new Builder(), db = new Builder();
  const rim = [0x45e6ff, 0xff6fb5];
  course.segs.forEach(([d0, d1, cx, top, w], i) => {
    T.segs.push({ d0, d1, x0: cx - w / 2, x1: cx + w / 2, top, cx, i });
    const x0 = cx - w / 2, x1 = cx + w / 2;
    tb.slab(x0, x1, top - THICK, top, -d1, -d0, 21, 3, 2);
    // Borde luminoso a los lados y raya en el frente
    db.box(x0, x0 + .16, top, top + .1, -d1, -d0, rim[i % 2]); db.box(x1 - .16, x1, top, top + .1, -d1, -d0, rim[i % 2]);
    db.box(x0, x1, top, top + .1, -d0 - .16, -d0, rim[(i + 1) % 2]);
  });
  // Rocas flotantes de adorno junto a la pista
  let s = 11; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 26; i++) {
    const d = 10 + i * 10 + rnd() * 6, side = i % 2 ? 1 : -1, x = side * (7 + rnd() * 11), y = -2 + rnd() * 8, sz = 1.2 + rnd() * 2.4;
    tb.slab(x - sz, x + sz, y - sz * 1.2, y, -d - sz, -d + sz, 3, 3, 2);
  }
  // Muelles: base roja, resorte amarillo, plato azul
  for (const [d, x] of course.springs) {
    const seg = segAt(T, d), y = seg.top;
    db.box(x - .7, x + .7, y, y + .18, -d - .7, -d + .7, 0xe84a4a);
    db.box(x - .38, x + .38, y + .18, y + .5, -d - .38, -d + .38, 0xffd23f); db.box(x - .28, x + .28, y + .5, y + .62, -d - .28, -d + .28, 0xb8860b);
    db.box(x - .62, x + .62, y + .62, y + .8, -d - .62, -d + .62, 0x3d8bff);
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
  const tg = tb.build(THREE), dg = db.build(THREE);
  const tm = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true }), dm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const tMesh = new THREE.Mesh(tg, tm), dMesh = new THREE.Mesh(dg, dm); group.add(tMesh, dMesh);
  T.disposables.push(tg, dg, tm, dm);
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
  T.dispose = () => { scene.remove(group); T.disposables.forEach(o => o.dispose?.()); };
  return T;
}

// Tramo que contiene la distancia d (el más cercano si cae en un hueco).
export function segAt(T, d) {
  let best = T.segs[0], bd = 1e9;
  for (const s of T.segs) { const k = d < s.d0 ? s.d0 - d : d > s.d1 ? d - s.d1 : 0; if (k < bd) { bd = k; best = s; } }
  return best;
}
