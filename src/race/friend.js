// Amiguito del planeta: una ratita lunar redonda (diseño propio), atrapada en una burbuja al final de la pista.
// Cara hacia +Z (hacia quien llega corriendo). Un solo dibujo en 3D (2 mallas + burbuja) y su versión en SVG para los botones.
import { mergeGeos } from './geo.js';

// Dibujo plano del mismo amiguito (para el garaje y la pantalla final).
export function friendSvg(size = 56) {
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" style="pointer-events:none;display:block"><circle cx="27" cy="30" r="17" fill="#c79cff"/><circle cx="27" cy="30" r="9.5" fill="#ff9fc0"/><circle cx="73" cy="30" r="17" fill="#c79cff"/><circle cx="73" cy="30" r="9.5" fill="#ff9fc0"/><ellipse cx="50" cy="60" rx="36" ry="33" fill="#d9b8ff"/><ellipse cx="50" cy="72" rx="21" ry="16" fill="#fff7d6"/><ellipse cx="37" cy="54" rx="6" ry="8" fill="#1d1b30"/><ellipse cx="63" cy="54" rx="6" ry="8" fill="#1d1b30"/><circle cx="39.5" cy="51" r="2.4" fill="#fff"/><circle cx="65.5" cy="51" r="2.4" fill="#fff"/><ellipse cx="50" cy="64" rx="4.5" ry="3.3" fill="#ff8fb0"/><path d="M43 70q7 7 14 0" fill="none" stroke="#7a5a8a" stroke-width="2.6" stroke-linecap="round"/><circle cx="27" cy="66" r="5" fill="#ff9fc0" opacity=".7"/><circle cx="73" cy="66" r="5" fill="#ff9fc0" opacity=".7"/></svg>`;
}

export function createFriend(THREE) {
  const root = new THREE.Group(), pivot = new THREE.Group(); root.add(pivot);
  const geos = [], mats = [];
  const S = (r, pos, scl, c) => ({ g: new THREE.SphereGeometry(r, 18, 12), pos, scl, c });
  const lam = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a3a66 }); mats.push(lam);
  const bas = new THREE.MeshBasicMaterial({ vertexColors: true }); mats.push(bas);
  const lilac = 0xd9b8ff, ear = 0xc79cff, pink = 0xff9fc0;
  const body = new THREE.Mesh(mergeGeos(THREE, [
    S(.6, [0, .6, 0], [1.05, .95, 1], lilac), S(.42, [0, .5, .34], [1, 1, .5], 0xfff7d6),
    S(.26, [-.38, 1.12, -.02], [1, 1, .4], ear), S(.26, [.38, 1.12, -.02], [1, 1, .4], ear),
    S(.15, [-.38, 1.12, .08], [1, 1, .4], pink), S(.15, [.38, 1.12, .08], [1, 1, .4], pink),
    S(.13, [-.22, .07, .22], [1, .6, 1.3], 0xb690f0), S(.13, [.22, .07, .22], [1, .6, 1.3], 0xb690f0),
    S(.07, [-.34, .56, .5], [1, 1, .4], pink), S(.07, [.34, .56, .5], [1, 1, .4], pink),
    { g: new THREE.TorusGeometry(.16, .04, 6, 14), pos: [0, .3, -.58], rot: [0, Math.PI / 2, 0], c: ear },
  ]), lam); pivot.add(body); geos.push(body.geometry);
  const face = new THREE.Mesh(mergeGeos(THREE, [
    S(.085, [-.2, .72, .54], [1, 1.3, .6], 0x1d1b30), S(.085, [.2, .72, .54], [1, 1.3, .6], 0x1d1b30),
    S(.03, [-.18, .76, .6], [1, 1, 1], 0xffffff), S(.03, [.22, .76, .6], [1, 1, 1], 0xffffff),
    S(.05, [0, .62, .6], [1, .75, .6], 0xff8fb0),
    { g: new THREE.TorusGeometry(.09, .018, 6, 12, Math.PI), pos: [0, .57, .58], rot: [0, 0, Math.PI], c: 0x7a5a8a },
  ]), bas); pivot.add(face); geos.push(face.geometry);
  // Burbuja
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.1, 22, 16), new THREE.MeshBasicMaterial({ color: 0xaee9ff, transparent: true, opacity: .32, depthWrite: false, fog: false }));
  const shine = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false, fog: false }));
  shine.position.set(-.55, .62, .6); bubble.add(shine); bubble.position.y = .75; bubble.renderOrder = 6; root.add(bubble);
  geos.push(bubble.geometry, shine.geometry, bubble.material, shine.material);
  const F = { root, free: false, t: 0, jt: 0 };
  F.reset = () => { F.free = false; F.jt = 0; bubble.visible = true; pivot.position.y = 0; pivot.rotation.set(0, 0, 0); pivot.scale.set(1, 1, 1); };
  // Al llegar la meta: la burbuja explota y salta de alegría.
  F.rescue = () => { if (F.free) return; F.free = true; F.jt = 0; bubble.visible = false; };
  F.update = (dt) => {
    F.t += dt; const t = F.t;
    if (!F.free) {
      pivot.position.y = Math.sin(t * 2.2) * .07; pivot.rotation.z = Math.sin(t * 1.7) * .06; pivot.rotation.y = Math.sin(t * .9) * .25;
      const k = 1.08 + Math.sin(t * 2.6) * .02; bubble.scale.setScalar(k);
    } else {
      F.jt += dt; const j = F.jt;
      if (j < 2.6) { // saltos de alegría con vuelta en el aire
        const s = Math.abs(Math.sin(j * 5.2)), land = 1 - s;
        pivot.position.y = s * 1.05; pivot.rotation.y = j < 1.2 ? j * 5.2 * 2 : 0; pivot.rotation.z = Math.sin(j * 10) * .08;
        pivot.scale.set(1 + land * .14, 1 - land * .18, 1 + land * .14);
      } else { pivot.position.y = Math.abs(Math.sin(t * 3)) * .1; pivot.rotation.set(0, Math.sin(t * 1.3) * .35, Math.sin(t * 6) * .05); pivot.scale.set(1, 1, 1); }
    }
  };
  F.dispose = () => { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); };
  F.reset();
  return F;
}
