// Geometría de estrella de cinco puntas con volumen y colores por vértice (cara clara, lados más oscuros).
export function createStarGeometry(THREE) {
  const sh = new THREE.Shape(), R = .5, r = .22;
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; i ? sh.lineTo(Math.cos(a) * k, Math.sin(a) * k) : sh.moveTo(Math.cos(a) * k, Math.sin(a) * k); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: true, bevelThickness: .05, bevelSize: .04, bevelSegments: 1 });
  g.translate(0, 0, -.07);
  const n = g.attributes.normal, c = [];
  for (let i = 0; i < n.count; i++) { const k = Math.abs(n.getZ(i)); c.push(1, .78 + .17 * k, .15 + .45 * k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
