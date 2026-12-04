// Ayudas de geometría: fusionar mallas pequeñas en una sola (menos llamadas de dibujo).
import { tileUV } from '../blocks/textures.js';

// Constructor de mallas con caras sueltas (posición, uv opcional, color por vértice).
export class Builder {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; this.n = 0; }
  quad(a, b, c, d, col, uv) { // a,b,c,d en sentido antihorario visto desde fuera; col = [r,g,b] o hex; uv = [u0,v0,u1,v1]
    const k = typeof col === 'number' ? [(col >> 16 & 255) / 255, (col >> 8 & 255) / 255, (col & 255) / 255] : col;
    for (const v of [a, b, c, d]) { this.p.push(v[0], v[1], v[2]); this.c.push(k[0], k[1], k[2]); }
    const [u0, v0, u1, v1] = uv || [0, 0, 1, 1];
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.i.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3); this.n += 4;
  }
  tri(a, b, c, col) { // triángulo plano de color
    const k = typeof col === 'number' ? [(col >> 16 & 255) / 255, (col >> 8 & 255) / 255, (col & 255) / 255] : col;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.c.push(k[0], k[1], k[2]); this.u.push(0, 0); }
    this.i.push(this.n, this.n + 1, this.n + 2); this.n += 3;
  }
  // Caja de color liso con sombreado horneado por cara.
  box(x0, x1, y0, y1, z0, z1, hex) {
    const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255, s = k => [r * k, g * k, b * k];
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], s(1));
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s(.5));
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s(.82));
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s(.7));
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s(.62));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s(.74));
  }
  // Losa con texturas del atlas de bloques, repetidas cada `cell` metros.
  slab(x0, x1, y0, y1, z0, z1, topT, sideT, cell = 2) {
    const cut = (a, b) => { const r = []; for (let v = a; v < b - 1e-6; v += cell) r.push([v, Math.min(b, v + cell)]); return r; };
    const uvT = (f, g, t) => { const A = tileUV(t, 0, 0), B = tileUV(t, f, g); return [A[0], A[1], B[0], B[1]]; };
    const sh = (k) => [k, k, k];
    for (const [xa, xb] of cut(x0, x1)) for (const [za, zb] of cut(z0, z1)) {
      this.quad([xa, y1, zb], [xb, y1, zb], [xb, y1, za], [xa, y1, za], sh(1), uvT((xb - xa) / cell, (zb - za) / cell, topT));
    }
    for (const [ya, yb] of cut(y0, y1)) {
      const fy = (yb - ya) / cell;
      for (const [xa, xb] of cut(x0, x1)) {
        this.quad([xa, ya, z1], [xb, ya, z1], [xb, yb, z1], [xa, yb, z1], sh(.8), uvT((xb - xa) / cell, fy, sideT));
        this.quad([xb, ya, z0], [xa, ya, z0], [xa, yb, z0], [xb, yb, z0], sh(.68), uvT((xb - xa) / cell, fy, sideT));
      }
      for (const [za, zb] of cut(z0, z1)) {
        this.quad([x1, ya, zb], [x1, ya, za], [x1, yb, za], [x1, yb, zb], sh(.6), uvT((zb - za) / cell, fy, sideT));
        this.quad([x0, ya, za], [x0, ya, zb], [x0, yb, zb], [x0, yb, za], sh(.72), uvT((zb - za) / cell, fy, sideT));
      }
    }
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], sh(.4), uvT(1, 1, sideT));
  }
  // Losa con una textura repetible (UV en metros / cell) y sombreado horneado por cara. Pocas caras: una por lado.
  texslab(x0, x1, y0, y1, z0, z1, cell = 4) {
    const k = 1 / cell, sh = v => [v, v, v];
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], sh(1), [x0 * k, z1 * k, x1 * k, z0 * k]);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sh(.82), [x0 * k, y0 * k, x1 * k, y1 * k]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], sh(.68), [x1 * k, y0 * k, x0 * k, y1 * k]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sh(.6), [z1 * k, y0 * k, z0 * k, y1 * k]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sh(.74), [z0 * k, y0 * k, z1 * k, y1 * k]);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], sh(.4), [0, 0, 1, 1]);
  }
  build(THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// Fusiona geometrías de Three (con matriz y color propios) en una sola con colores por vértice y normales.
export function mergeGeos(THREE, items) {
  const P = [], N = [], C = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), nm = new THREE.Matrix3();
  for (const it of items) {
    const g = it.g.index ? it.g.toNonIndexed() : it.g.clone();
    m.compose(new THREE.Vector3(...(it.pos || [0, 0, 0])), q.setFromEuler(e.set(...(it.rot || [0, 0, 0]))), new THREE.Vector3(...(it.scl || [1, 1, 1])));
    g.applyMatrix4(m);
    const pa = g.attributes.position.array, na = g.attributes.normal.array;
    nm.getNormalMatrix(m);
    const r = (it.c >> 16 & 255) / 255, gg = (it.c >> 8 & 255) / 255, b = (it.c & 255) / 255;
    for (let i = 0; i < pa.length; i++) P.push(pa[i]);
    for (let i = 0; i < na.length; i += 3) { N.push(na[i], na[i + 1], na[i + 2]); C.push(r, gg, b); }
    g.dispose(); it.g.dispose?.();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return out;
}
