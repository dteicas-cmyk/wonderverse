// Amiguito del planeta: una ratita lunar redonda (diseño propio), atrapada en una burbuja al final de la pista.
// Cara hacia +Z (hacia quien llega corriendo). Un solo dibujo en 3D (2 mallas + burbuja) y su versión en SVG para los botones.
import { mergeGeos } from './geo.js';

// Dibujo plano del mismo amiguito (para el garaje y la pantalla final).
export function friendSvg(size = 56, kind = 'cheese') {
  const w = `<svg viewBox="0 0 100 100" width="${size}" height="${size}" style="pointer-events:none;display:block">`;
  if (kind === 'ice') return w + '<ellipse cx="50" cy="62" rx="35" ry="33" fill="#5b8fd6"/><ellipse cx="14" cy="64" rx="9" ry="16" fill="#4a7cc4" transform="rotate(18 14 64)"/><ellipse cx="86" cy="64" rx="9" ry="16" fill="#4a7cc4" transform="rotate(-18 86 64)"/><ellipse cx="50" cy="70" rx="23" ry="22" fill="#f4fbff"/><path d="M20 40a30 26 0 0 1 60 0Z" fill="#ff6f91"/><rect x="19" y="36" width="62" height="9" rx="4.5" fill="#ff9fb4"/><circle cx="50" cy="12" r="8" fill="#fff"/><ellipse cx="39" cy="56" rx="5.5" ry="7.5" fill="#1d1b30"/><ellipse cx="61" cy="56" rx="5.5" ry="7.5" fill="#1d1b30"/><circle cx="41" cy="53" r="2.2" fill="#fff"/><circle cx="63" cy="53" r="2.2" fill="#fff"/><path d="M43 63 57 63 50 73Z" fill="#ffa52e"/><circle cx="29" cy="66" r="5" fill="#ff9fc0" opacity=".7"/><circle cx="71" cy="66" r="5" fill="#ff9fc0" opacity=".7"/><ellipse cx="38" cy="95" rx="10" ry="4" fill="#ffa52e"/><ellipse cx="62" cy="95" rx="10" ry="4" fill="#ffa52e"/></svg>';
  if (kind === 'mush') return w + '<ellipse cx="50" cy="68" rx="25" ry="27" fill="#fff0d6"/><ellipse cx="38" cy="95" rx="9" ry="4" fill="#f0d9b0"/><ellipse cx="62" cy="95" rx="9" ry="4" fill="#f0d9b0"/><path d="M6 50a44 40 0 0 1 88 0Q50 60 6 50Z" fill="#b06cff"/><circle cx="50" cy="22" r="7" fill="#fff"/><circle cx="26" cy="36" r="6" fill="#fff"/><circle cx="74" cy="34" r="5.5" fill="#fff"/><circle cx="50" cy="46" r="4.5" fill="#fff"/><ellipse cx="41" cy="67" rx="4.8" ry="6.5" fill="#1d1b30"/><ellipse cx="59" cy="67" rx="4.8" ry="6.5" fill="#1d1b30"/><circle cx="42.6" cy="64.6" r="2" fill="#fff"/><circle cx="60.6" cy="64.6" r="2" fill="#fff"/><path d="M45 76q5 5 10 0" fill="none" stroke="#7a5a8a" stroke-width="2.6" stroke-linecap="round"/><circle cx="33" cy="76" r="4.5" fill="#ff9fc0" opacity=".75"/><circle cx="67" cy="76" r="4.5" fill="#ff9fc0" opacity=".75"/></svg>';
  return w + '<circle cx="27" cy="30" r="17" fill="#c79cff"/><circle cx="27" cy="30" r="9.5" fill="#ff9fc0"/><circle cx="73" cy="30" r="17" fill="#c79cff"/><circle cx="73" cy="30" r="9.5" fill="#ff9fc0"/><ellipse cx="50" cy="60" rx="36" ry="33" fill="#d9b8ff"/><ellipse cx="50" cy="72" rx="21" ry="16" fill="#fff7d6"/><ellipse cx="37" cy="54" rx="6" ry="8" fill="#1d1b30"/><ellipse cx="63" cy="54" rx="6" ry="8" fill="#1d1b30"/><circle cx="39.5" cy="51" r="2.4" fill="#fff"/><circle cx="65.5" cy="51" r="2.4" fill="#fff"/><ellipse cx="50" cy="64" rx="4.5" ry="3.3" fill="#ff8fb0"/><path d="M43 70q7 7 14 0" fill="none" stroke="#7a5a8a" stroke-width="2.6" stroke-linecap="round"/><circle cx="27" cy="66" r="5" fill="#ff9fc0" opacity=".7"/><circle cx="73" cy="66" r="5" fill="#ff9fc0" opacity=".7"/></svg>';
}

// kind: 'cheese' (ratita lunar), 'ice' (pingüinito de nieve con gorro), 'mush' (setita)
export function createFriend(THREE, kind = 'cheese') {
  const root = new THREE.Group(), pivot = new THREE.Group(); root.add(pivot);
  const geos = [], mats = [];
  const S = (r, pos, scl, c) => ({ g: new THREE.SphereGeometry(r, 18, 12), pos, scl, c });
  let bodyParts, faceParts, emissive = 0x4a3a66;
  const eyes = (y, z, dx, sx) => [S(.085, [-dx, y, z], [1, 1.3, .6], 0x1d1b30), S(.085, [dx, y, z], [1, 1.3, .6], 0x1d1b30), S(.03, [-dx + .02, y + .04, z + .06], [1, 1, 1], 0xffffff), S(.03, [dx + .02, y + .04, z + .06], [1, 1, 1], 0xffffff)];
  const smile = (y, z) => ({ g: new THREE.TorusGeometry(.09, .018, 6, 12, Math.PI), pos: [0, y, z], rot: [0, 0, Math.PI], c: 0x7a5a8a });
  if (kind === 'ice') { // pingüinito de nieve: cuerpo azul, barriga blanca, gorro rosa con pompón
    emissive = 0x2a3a66;
    bodyParts = [
      S(.6, [0, .6, 0], [1.05, .98, 1], 0x5b8fd6), S(.46, [0, .5, .3], [1, 1, .55], 0xf4fbff),
      S(.17, [-.62, .55, 0], [.5, 1.3, .8], 0x4a7cc4), S(.17, [.62, .55, 0], [.5, 1.3, .8], 0x4a7cc4),
      S(.4, [0, 1.02, 0], [1.2, .85, 1.1], 0xff6f91), S(.07, [0, 1.38, 0], [1, 1, 1], 0xffffff),
      S(.12, [-.22, .05, .25], [1.1, .5, 1.5], 0xffa52e), S(.12, [.22, .05, .25], [1.1, .5, 1.5], 0xffa52e),
    ];
    faceParts = [...eyes(.68, .53, .2), S(.09, [0, .6, .62], [1, .6, 1.2], 0xffa52e), S(.07, [-.36, .56, .5], [1, 1, .4], 0xff9fc0), S(.07, [.36, .56, .5], [1, 1, .4], 0xff9fc0)];
  } else if (kind === 'mush') { // setita: tronco crema, sombrero morado con lunares
    emissive = 0x3a2a55;
    const cap = new THREE.SphereGeometry(.8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    bodyParts = [
      S(.55, [0, .5, 0], [.85, 1, .85], 0xfff0d6), { g: cap, pos: [0, .78, 0], scl: [1, .8, 1], c: 0xb06cff },
      S(.1, [0, 1.41, 0], [1, .4, 1], 0xffffff), S(.1, [.4, 1.29, .25], [1, .4, 1], 0xffffff), S(.1, [-.42, 1.27, .2], [1, .4, 1], 0xffffff),
      S(.09, [0, 1.24, .55], [1, .4, 1], 0xffffff), S(.09, [.45, 1.25, -.3], [1, .4, 1], 0xffffff), S(.09, [-.4, 1.25, -.4], [1, .4, 1], 0xffffff),
      S(.12, [-.2, .05, .15], [1.1, .5, 1.4], 0xf0d9b0), S(.12, [.2, .05, .15], [1.1, .5, 1.4], 0xf0d9b0),
    ];
    faceParts = [...eyes(.6, .46, .17), smile(.5, .5), S(.065, [-.3, .5, .4], [1, 1, .4], 0xff9fc0), S(.065, [.3, .5, .4], [1, 1, .4], 0xff9fc0)];
  } else {
    const lilac = 0xd9b8ff, ear = 0xc79cff, pink = 0xff9fc0;
    bodyParts = [
      S(.6, [0, .6, 0], [1.05, .95, 1], lilac), S(.42, [0, .5, .34], [1, 1, .5], 0xfff7d6),
      S(.26, [-.38, 1.12, -.02], [1, 1, .4], ear), S(.26, [.38, 1.12, -.02], [1, 1, .4], ear),
      S(.15, [-.38, 1.12, .08], [1, 1, .4], pink), S(.15, [.38, 1.12, .08], [1, 1, .4], pink),
      S(.13, [-.22, .07, .22], [1, .6, 1.3], 0xb690f0), S(.13, [.22, .07, .22], [1, .6, 1.3], 0xb690f0),
      S(.07, [-.34, .56, .5], [1, 1, .4], pink), S(.07, [.34, .56, .5], [1, 1, .4], pink),
      { g: new THREE.TorusGeometry(.16, .04, 6, 14), pos: [0, .3, -.58], rot: [0, Math.PI / 2, 0], c: ear },
    ];
    faceParts = [...eyes(.72, .54, .2), S(.05, [0, .62, .6], [1, .75, .6], 0xff8fb0), smile(.57, .58)];
  }
  const lam = new THREE.MeshLambertMaterial({ vertexColors: true, emissive }); mats.push(lam);
  const bas = new THREE.MeshBasicMaterial({ vertexColors: true }); mats.push(bas);
  const body = new THREE.Mesh(mergeGeos(THREE, bodyParts), lam); pivot.add(body); geos.push(body.geometry);
  const face = new THREE.Mesh(mergeGeos(THREE, faceParts), bas); pivot.add(face); geos.push(face.geometry);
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
