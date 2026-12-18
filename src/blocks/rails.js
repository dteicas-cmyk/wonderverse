// Vías y vagoneta de la mina (dibujadas con cajas de color, no son bloques): la entrada de la ciudad, el viaje y la estación usan lo mismo.
// Luz "horneada" como el resto del mundo (colores por vértice, sin luces): arriba claro, abajo oscuro.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';

const SH = { top: 1, bot: .45, f: .8, b: .68, l: .6, r: .74 }; // brillo por cara de una caja orientada
// Caja orientada: centro c, ejes unitarios (f = a lo largo, s = a lo ancho, u = arriba) y medias medidas (hf, hs, hu).
export function obox(b, c, f, s, u, hf, hs, hu, hex) {
  const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, bl = (hex & 255) / 255, k = m => [r * m, g * m, bl * m];
  const P = (a, bb, cc) => [c[0] + f[0] * hf * a + s[0] * hs * bb + u[0] * hu * cc, c[1] + f[1] * hf * a + s[1] * hs * bb + u[1] * hu * cc, c[2] + f[2] * hf * a + s[2] * hs * bb + u[2] * hu * cc];
  b.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), k(SH.top));
  b.quad(P(-1, 1, -1), P(1, 1, -1), P(1, -1, -1), P(-1, -1, -1), k(SH.bot));
  b.quad(P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), k(SH.f));
  b.quad(P(-1, 1, -1), P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), k(SH.b));
  b.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), k(SH.l));
  b.quad(P(1, 1, -1), P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), k(SH.r));
}
export const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const RAIL = 0xaab3be, SLEEP = 0x7a4e22; const BED = 0x453d38;

// Vía: dos raíles de acero, traviesas de madera y (opcional) un lomo oscuro debajo que tapa los escalones del suelo. points = [[x, y, z], ...]
// (y = altura de los raíles). opts: gauge (separación de raíles), every (traviesa cada tantos bloques), bed (lomo).
export function createTrack(points, opts = {}) {
  const gauge = opts.gauge ?? 1.1, every = opts.every ?? 1, bed = !!opts.bed, UP = [0, 1, 0];
  const b = new Builder(), n = points.length; let acc = every * .5;
  for (let i = 0; i < n - 1; i++) {
    const a = points[i], c = points[i + 1], len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); if (len < 1e-4) continue;
    const f = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), s = norm(cross(f, UP)), u = cross(s, f), mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
    for (const side of [-1, 1]) obox(b, [mid[0] + s[0] * gauge / 2 * side, mid[1] + .11 + s[1] * 0, mid[2] + s[2] * gauge / 2 * side], f, s, u, len / 2 + .01, .05, .06, RAIL); // raíl
    if (bed) obox(b, [mid[0], mid[1] - .56, mid[2]], f, s, u, len / 2 + .01, 1.15, .5, BED); // lomo: grueso para tapar el hueco bajo la vía
    acc += len;
    while (acc >= every) { acc -= every; const k = len > 0 ? 1 - acc / len : 1, p = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]; obox(b, [p[0], p[1] + .02, p[2]], f, s, u, .13, gauge / 2 + .34, .05, SLEEP); }
  }
  const geo = b.build(THREE), mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(geo, mat), g = new THREE.Group();
  mesh.frustumCulled = false; g.add(mesh); g.userData.dispose = () => { geo.dispose(); mat.dispose(); }; g.dispose = g.userData.dispose;
  return g;
}

// Vagoneta: caja de metal oscuro con borde, 4 ruedas y un montoncito de minerales. Mira hacia -Z (como el muñeco); el origen está sobre los raíles, en el centro.
// Devuelve el grupo con .wheels (las 4 ruedas, para girarlas) y .dispose().
export function createCart({ ore = true } = {}) {
  const b = new Builder(), g = new THREE.Group();
  const W = .56, L = .8, Y0 = .2;
  b.box(-W, W, Y0, Y0 + .1, -L, L, 0x2c3037);                 // fondo
  b.box(-W, -W + .09, Y0, .72, -L, L, 0x3b414b); b.box(W - .09, W, Y0, .72, -L, L, 0x3b414b); // lados
  b.box(-W, W, Y0, .72, -L, -L + .09, 0x434a55); b.box(-W, W, Y0, .72, L - .09, L, 0x434a55); // delante y detrás
  b.box(-W - .03, W + .03, .64, .76, -L - .03, -L + .12, 0x7d8794); b.box(-W - .03, W + .03, .64, .76, L - .12, L + .03, 0x7d8794); // borde de arriba (delante y detrás)
  b.box(-W - .03, -W + .1, .64, .76, -L, L, 0x7d8794); b.box(W - .1, W + .03, .64, .76, -L, L, 0x7d8794);
  b.box(-.16, .16, .1, .3, -.34, .34, 0x2c3037); // eje central bajo el fondo
  for (const z of [-.42, .42]) b.box(-W + .05, W - .05, Y0 - .06, Y0, z - .035, z + .035, 0x6b7280); // refuerzos
  if (ore) { // minerales dentro: carbón, hierro, cobre y una esmeralda
    const lump = (x, y, z, w, h, d, c) => b.box(x - w, x + w, y, y + h, z - d, z + d, c);
    lump(-.18, .3, -.28, .2, .2, .18, 0x23252b); lump(.2, .3, -.25, .18, .16, .2, 0x2f3239); lump(-.2, .3, .25, .18, .22, .18, 0xe6b894); lump(.22, .3, .28, .17, .14, .17, 0xe8863a);
    lump(0, .3, 0, .22, .2, .2, 0x23252b); lump(-.05, .5, .05, .1, .1, .1, 0xe6b894); lump(.16, .48, -.1, .08, .1, .08, 0x1fd25a);
  }
  const body = new THREE.Mesh(b.build(THREE), new THREE.MeshBasicMaterial({ vertexColors: true })); body.frustumCulled = false; g.add(body);
  const wg = new THREE.CylinderGeometry(.2, .2, .09, 12), wm = new THREE.MeshBasicMaterial({ color: 0x20232a }), hg = new THREE.CylinderGeometry(.08, .08, .1, 8), hm = new THREE.MeshBasicMaterial({ color: 0x9aa3ae }), wheels = [];
  for (const x of [-.6, .6]) for (const z of [-.46, .46]) {
    const w = new THREE.Group(), r = new THREE.Mesh(wg, wm), h = new THREE.Mesh(hg, hm); w.add(r, h); w.rotation.z = Math.PI / 2; const pivot = new THREE.Group(); pivot.position.set(x, .2, z); pivot.add(w); g.add(pivot); wheels.push(pivot);
    r.frustumCulled = h.frustumCulled = false;
  }
  g.wheels = wheels; g.spin = a => { for (const p of wheels) p.children[0].rotation.x = a; }; // gira las ruedas (a en radianes)
  g.dispose = () => { body.geometry.dispose(); body.material.dispose(); wg.dispose(); wm.dispose(); hg.dispose(); hm.dispose(); };
  return g;
}
