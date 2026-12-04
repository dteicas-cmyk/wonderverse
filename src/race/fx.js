// Efectos: partículas (una sola malla de puntos) y rayas de viento (una sola malla, hija de la cámara).
function dotTex(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Particles {
  constructor(THREE, scene, n = 260) {
    this.n = n; this.p = new Float32Array(n * 3).fill(-9999); this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    this.l = new Float32Array(n); this.m = new Float32Array(n); this.r = new Float32Array(n * 3); this.next = 0; this.grav = 6;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.tex = dotTex(THREE);
    this.mat = new THREE.PointsMaterial({ size: .5, map: this.tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.mesh = new THREE.Points(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.scene = scene;
  }
  // Explosión de `count` puntos; cols = lista de colores hex.
  burst(x, y, z, count, cols, speed = 5, life = .9, up = 2) {
    for (let k = 0; k < count; k++) {
      const i = this.next, c = cols[k % cols.length]; this.next = (this.next + 1) % this.n;
      const a = Math.random() * 6.2832, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), s = speed * (.4 + Math.random() * .6);
      this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
      this.v[i * 3] = r * Math.cos(a) * s; this.v[i * 3 + 1] = e * s + up; this.v[i * 3 + 2] = r * Math.sin(a) * s;
      this.r[i * 3] = (c >> 16 & 255) / 255; this.r[i * 3 + 1] = (c >> 8 & 255) / 255; this.r[i * 3 + 2] = (c & 255) / 255;
      this.l[i] = this.m[i] = life * (.7 + Math.random() * .5);
    }
  }
  update(dt) {
    const { p, v, l, m, c, r } = this;
    for (let i = 0; i < this.n; i++) {
      if (l[i] <= 0) continue;
      l[i] -= dt; const j = i * 3;
      if (l[i] <= 0) { p[j + 1] = -9999; c[j] = c[j + 1] = c[j + 2] = 0; continue; }
      v[j + 1] -= this.grav * dt; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      const k = l[i] / m[i]; c[j] = r[j] * k; c[j + 1] = r[j + 1] * k; c[j + 2] = r[j + 2] * k;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

// Rayas de viento alrededor del centro de la pantalla; se ven más cuanto más rápido va.
export class SpeedLines {
  constructor(THREE, cam, n = 34) {
    this.n = n; this.cam = cam;
    this.pos = new Float32Array(n * 12); this.a = new Float32Array(n); this.r = new Float32Array(n); this.z = new Float32Array(n); this.len = new Float32Array(n);
    const idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setIndex(idx);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; cam.add(this.mesh);
    for (let i = 0; i < n; i++) this._reset(i, true);
  }
  _reset(i, first) { this.a[i] = Math.random() * 6.2832; this.r[i] = 1.6 + Math.random() * 3.4; this.z[i] = first ? -2 - Math.random() * 26 : -26 - Math.random() * 6; this.len[i] = 1.8 + Math.random() * 3; }
  update(dt, speed, amount) {
    this.mat.opacity = amount * .5; this.mesh.visible = amount > .02;
    if (!this.mesh.visible) return;
    const P = this.pos;
    for (let i = 0; i < this.n; i++) {
      this.z[i] += speed * dt * 1.5; if (this.z[i] > -2) this._reset(i, false);
      const ca = Math.cos(this.a[i]), sa = Math.sin(this.a[i]), x = ca * this.r[i], y = sa * this.r[i] * .75, z = this.z[i], w = .035, L = this.len[i], j = i * 12;
      // cuadrilátero fino: del punto (x,y,z) hasta (x,y,z-L), ancho w en la tangente
      P[j] = x - sa * w; P[j + 1] = y + ca * w; P[j + 2] = z;
      P[j + 3] = x + sa * w; P[j + 4] = y - ca * w; P[j + 5] = z;
      P[j + 6] = x + sa * w; P[j + 7] = y - ca * w; P[j + 8] = z - L;
      P[j + 9] = x - sa * w; P[j + 10] = y + ca * w; P[j + 11] = z - L;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
  dispose() { this.cam.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}
