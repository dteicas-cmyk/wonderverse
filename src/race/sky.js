// Fondo de espacio: cúpula con nebulosas pintadas en los vértices, campo de estrellas, planeta con anillo y lunita.
// Todo sigue a la cámara (infinitamente lejos). 5 llamadas de dibujo.
const hexC = (THREE, c) => new THREE.Color(c);

export function createSky(THREE, o = {}) {
  const group = new THREE.Group(), disp = [];
  const R = 600;
  // Cúpula con degradado y manchas de nebulosa
  const dg = new THREE.SphereGeometry(R, 48, 24), pa = dg.attributes.position, cols = [], tmp = new THREE.Color();
  const lo = hexC(THREE, o.lo ?? 0x3a2470), hi = hexC(THREE, o.hi ?? 0x070a26);
  const blobs = o.blobs || [[-.55, .15, -.8, 0xff4fa3, .55, .5], [.6, .3, -.75, 0x2fd6e0, .45, .45], [.1, .55, -.8, 0x8a5cff, .5, .55], [-.8, .0, .4, 0x4a7bff, .5, .4], [.7, .1, .6, 0xff8a5c, .4, .3]];
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i) / R, y = pa.getY(i) / R, z = pa.getZ(i) / R;
    tmp.lerpColors(lo, hi, Math.pow(Math.min(1, Math.abs(y) * 1.4), .7));
    for (const [bx, by, bz, c, k, s] of blobs) {
      const n = Math.hypot(bx, by, bz), d = Math.max(0, bx / n * x + by / n * y + bz / n * z); // coseno al centro de la mancha
      const w = Math.pow(d, 1 / s * 6) * k; tmp.lerp(hexC(THREE, c), Math.min(.8, w)); // (alguna asignación al crear: una sola vez)
    }
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  dg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const dm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const dome = new THREE.Mesh(dg, dm); dome.renderOrder = -3; dome.frustumCulled = false; group.add(dome);
  // Estrellas: puntos de tamaño fijo en píxeles
  const N = 700, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3);
  let s = 7; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < N; i++) {
    const u = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - u * u), k = .55 + rnd() * .45, w = rnd();
    sp.set([r * Math.cos(a) * R * .95, u * R * .95, r * Math.sin(a) * R * .95], i * 3);
    sc.set(w < .2 ? [k, k * .85, .6] : w < .4 ? [.7 * k, .85 * k, k] : [k, k, k], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sm = new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false });
  const stars = new THREE.Points(sg, sm); stars.frustumCulled = false; stars.renderOrder = -2; group.add(stars);
  // Planeta con bandas y luz horneada
  const pg = new THREE.SphereGeometry(80, 40, 24), pp = pg.attributes.position, pc = [], L = new THREE.Vector3(-.5, .6, .6).normalize();
  const earth = o.planet === 'earth', earthC = [0x2b6fd6, 0x4cb86a, 0xd9c98a, 0xf4f8ff].map(c => hexC(THREE, c));
  const PAL = { ice: [0xe4f6ff, 0x9fd4f5, 0xf8fcff, 0x7fb8e8, 0xc2e4fa], mush: [0xd69cff, 0xff8fd0, 0x9a6cf0, 0xf0b8ff, 0x7fd68a] };
  const bands = (PAL[o.planet] || [0xf3b27a, 0xe58a5c, 0xf7d3a1, 0xd9704e, 0xf0c08a]).map(c => hexC(THREE, c));
  for (let i = 0; i < pp.count; i++) {
    const nx = pp.getX(i) / 80, ny = pp.getY(i) / 80, nz = pp.getZ(i) / 80;
    const lit = .32 + .78 * Math.max(0, nx * L.x + ny * L.y + nz * L.z);
    let b;
    if (earth) { // la Tierra: mar azul, tierra verde y nubes blancas (ruido con senos, dibujado en los vértices)
      const n = Math.sin(nx * 5 + 1) * Math.sin(ny * 4 + nz * 3) + Math.sin(nz * 6 - nx * 2) * .6 + Math.sin(ny * 9 + nx * 3) * .25, cl = Math.sin(nx * 7 + ny * 3) * Math.sin(nz * 6 + ny * 5);
      b = cl > .5 ? earthC[3] : n > .45 ? earthC[1] : n > .38 ? earthC[2] : earthC[0];
    } else b = bands[Math.floor((ny * 3.2 + Math.sin(nx * 4 + ny * 6) * .25 + 5) % 5)];
    pc.push(b.r * lit, b.g * lit, b.b * lit);
  }
  pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
  const pm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const planet = new THREE.Mesh(pg, pm); planet.position.set(-210, 110, -560); group.add(planet);
  const rg = new THREE.RingGeometry(105, 150, 48, 1), rc = [], rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) { const k = (Math.hypot(rp.getX(i), rp.getY(i)) - 105) / 45, v = .55 + .4 * Math.abs(Math.sin(k * 9)); rc.push(.95 * v, .8 * v, .6 * v); }
  rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  const rm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: true, opacity: .75, depthWrite: false });
  const ring = new THREE.Mesh(rg, rm); ring.position.copy(planet.position); ring.rotation.set(-1.25, .25, .25); ring.visible = !earth && !PAL[o.planet]; group.add(ring);
  const mg = new THREE.SphereGeometry(18, 20, 12), mp = mg.attributes.position, mc = [];
  for (let i = 0; i < mp.count; i++) { const nx = mp.getX(i) / 18, ny = mp.getY(i) / 18, nz = mp.getZ(i) / 18, l = .3 + .8 * Math.max(0, nx * -.5 + ny * .5 + nz * .7), crater = Math.sin(nx * 9) * Math.sin(ny * 8 + nz * 5) > .55 ? .82 : 1; mc.push(.86 * l * crater, .9 * l * crater, 1 * l * crater); }
  mg.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3));
  const mm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const moon = new THREE.Mesh(mg, mm); moon.position.set(190, 70, -380); group.add(moon);
  disp.push(dg, dm, sg, sm, pg, pm, rg, rm, mg, mm);
  return {
    group,
    update(cam, t) { group.position.copy(cam.position); planet.rotation.y = t * .01; },
    dispose() { disp.forEach(o => o.dispose()); },
  };
}
