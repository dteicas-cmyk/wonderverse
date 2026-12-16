// Piezas de modelos de bloques/low-poly dibujados con código (compartido por events.js, zoneevents.js y farm.js).
// part(geo, x, y, z, color, {sx,sy,sz,rx,ry,rz}) = pieza con color y sombreado "cocinado" en los vértices; merge([...]) las junta en UNA malla (sin luces, 1 llamada de dibujo).
import * as THREE from '../vendor/three/three.module.js';

// ---- geometría con color y sombreado "cocinado" en los vértices (sin luces; una sola malla por modelo) ----
export const LIGHT = new THREE.Vector3(.4, .8, .45).normalize();
export function part(geo, x, y, z, color, { sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const g = geo.clone(); g.scale(sx, sy, sz);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z); g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.attributes.normal, col = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const k = .68 + .32 * Math.max(0, n.getX(i) * LIGHT.x + n.getY(i) * LIGHT.y + n.getZ(i) * LIGHT.z); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('normal'); return g;
}
export function merge(list) {
  const pos = [], col = [], idx = []; let off = 0;
  for (const g of list) {
    pos.push(...g.attributes.position.array); col.push(...g.attributes.color.array);
    if (g.index) for (const i of g.index.array) idx.push(i + off); else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + off);
    off += g.attributes.position.count; g.dispose();
  }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); m.setIndex(idx); return m;
}
export const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 12, 9), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), CONE = new THREE.ConeGeometry(1, 1, 12);
export const HALF = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
export const MAT = new THREE.MeshBasicMaterial({ vertexColors: true });