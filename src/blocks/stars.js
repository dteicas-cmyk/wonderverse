// Ciudad viva V-6 (parte 1): 20 estrellas doradas escondidas por el mundo 'city'. Una sola malla instanciada que gira y brilla suave.
// Al pasar cerca (< 2,5 bloques, a pie o en vehículo): sonido, confeti, +1 ⭐ (life.give) y desaparece. Al coger las 20: fanfarria y monedas.
// Guardado: life.starIds = lista de ids cogidas (save.update; se lee con valores por defecto, así que un guardado antiguo no falla).
// Las estrellas sin coger NO salen en el mapa (son secretas); el mapa solo enseña ⭐ cogidas/20 (stars.count / stars.total).
import * as THREE from '../vendor/three/three.module.js';
import { B, H, CH, ckey } from './world.js';

// [id, x, z, dy extra]; la altura del suelo sale del generador (como los regalos de events.js).
export const STAR_SITES = [
  [0, 70, 33], [1, 124, 30], [2, 74, 138],        // tejados con helipuerto (tienda, bomberos, gasolinera)
  [3, 322, 150],                                  // mirador de la montaña
  [4, 196, -73],                                  // islita del lago
  [5, -90, 100],                                  // cabaña del bosque (sobre el tejado)
  [6, -112, -56],                                 // final del río
  [7, 100, 196],                                  // final del muelle del puerto
  [8, 125, 168],                                  // playa del puerto
  [9, 195, -44],                                  // muelle del lago
  [10, -76, 16],                                  // claro de los troncos
  [11, -70, 195],                                 // claro del bosque del sur
  [12, 318, 20],                                  // cumbre nevada
  [13, 342, 70],                                  // montaña del túnel (por encima, el túnel está tapado)
  [14, 244, 172],                                 // prado del sureste
  [15, 77, 84],                                   // parque
  [16, 30, 62],                                   // detrás de edificios (oeste)
  [17, 172, 106],                                 // detrás de edificios (este)
  [18, 56, 150],                                  // detrás de edificios (sur)
  [19, 150, 20],                                  // detrás de edificios (norte)
];
export const STAR_TOTAL = STAR_SITES.length; // 20 (ids 0..19)
const FLOAT = 2.4, R = 2.5, R2 = R * R;

function starGeo() {
  const sh = new THREE.Shape(), n = 5, ro = 1, ri = .45;
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : ro, x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: .35, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 1 });
  g.translate(0, 0, -.175); return g;
}

export function createStars({ scene, world, camera, player, host, life, save, sfx, parts, getRide, onTake }) { // onTake(n, id): se llama al coger cada estrella (n = cuántas lleva, id = cuál); build.js lo usa para la guía y el álbum
  const hcache = new Map();
  function chunkTop(cx, cz) {
    const k = ckey(cx, cz); let h = hcache.get(k); if (h) return h;
    const tmp = new Uint8Array(CH); world.gen.fill(tmp, cx, cz); h = new Int16Array(256);
    for (let i = 0; i < 256; i++) { h[i] = -1; for (let y = H - 1; y > 0; y--) { const id = tmp[i | (y << 8)]; if (id !== 0 && id !== B.FLOWER && id !== B.FLOWER2) { h[i] = y + 1; break; } } }
    hcache.set(k, h); return h;
  }
  const ground = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z); return chunkTop(ix >> 4, iz >> 4)[(ix & 15) | ((iz & 15) << 4)]; };
  const readIds = () => { const l = save.get().life; return Array.isArray(l?.starIds) ? l.starIds.filter(i => Number.isInteger(i) && i >= 0 && i < STAR_TOTAL) : []; };
  const got = new Set(readIds());
  const sites = STAR_SITES.map(([id, x, z]) => { const g = ground(x, z); return { id, x: x + .5, z: z + .5, y: (g > 0 ? g : 24) + FLOAT, ph: id * .9 }; });
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd23f }), geo = starGeo();
  const im = new THREE.InstancedMesh(geo, mat, STAR_TOTAL); im.frustumCulled = false; scene.add(im);
  const D = new THREE.Object3D(), c1 = new THREE.Color(0xffb300), c2 = new THREE.Color(0xffd84a), cc = new THREE.Color();
  let t = 0, dead = false;
  const hide = i => { D.position.set(0, -50, 0); D.scale.set(0, 0, 0); D.rotation.set(0, 0, 0); D.updateMatrix(); im.setMatrixAt(i, D.matrix); };

  const v3 = new THREE.Vector3(), COLS = ['#ffd23f', '#ff7fb5', '#3d8bff', '#4cc65a', '#fff'];
  function puff(s) { // confeti pequeño en pantalla y estrellita que sube
    v3.set(s.x, s.y, s.z).project(camera); if (v3.z > 1) return;
    const w = host.clientWidth, h = host.clientHeight, X = (v3.x * .5 + .5) * w, Y = (1 - (v3.y * .5 + .5)) * h;
    const mk = (css, html = '') => { const n = document.createElement('div'); n.style.cssText = css + ';position:absolute;pointer-events:none;z-index:9'; n.innerHTML = html; host.append(n); return n; };
    const go = (n, kf, o) => n.animate(kf, { fill: 'forwards', ...o }).finished.then(() => n.remove(), () => n.remove());
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = 60 + Math.random() * 90; go(mk(`left:${X}px;top:${Y}px;width:12px;height:18px;border-radius:3px;background:${COLS[i % 5]}`), [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${Math.random() * 600 - 300}deg)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'ease-out' }); }
    go(mk(`left:${X}px;top:${Y}px;font-size:90px;line-height:1`, '⭐'), [{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 1 }, { transform: 'translate(-50%,-170%) scale(1.3)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-230%) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' });
  }
  function take(s) {
    if (got.has(s.id)) return; got.add(s.id); s.pop = 0;
    save.update(st => { const l = st.life && typeof st.life === 'object' ? st.life : (st.life = { v: 1 }); const a = Array.isArray(l.starIds) ? l.starIds : (l.starIds = []); if (!a.includes(s.id)) a.push(s.id); });
    sfx('star'); sfx('coin'); parts?.burst(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z), 0xffd23f); puff(s);
    life.give(0, 1);
    try { onTake?.(got.size, s.id); } catch {}
    if (got.size >= STAR_TOTAL) { life.give(50, 0); life.celebrate(50, 1); sfx('fanfare'); }
  }
  const sc = t => 1.15 + Math.sin(t * 2) * .08;
  function update(dt) {
    if (dead) return; t += dt;
    cc.copy(c1).lerp(c2, .5 + .5 * Math.sin(t * 2.4)); mat.color.copy(cc);
    const ride = !!getRide?.(), py = player.y + 1;
    for (const s of sites) {
      if (got.has(s.id)) {
        if (s.pop == null || s.pop >= 1) { if (s.pop !== 2) { hide(s.id); s.pop = 2; } continue; }
        s.pop = Math.min(1, s.pop + dt * 2.2); D.position.set(s.x, s.y + s.pop * 2, s.z); D.rotation.set(0, t * 6, 0); D.scale.setScalar(1.6 * (1 - s.pop)); D.updateMatrix(); im.setMatrixAt(s.id, D.matrix); continue;
      }
      const dx = s.x - player.x, dz = s.z - player.z;
      D.position.set(s.x, s.y + Math.sin(t * 1.6 + s.ph) * .35, s.z); D.rotation.set(0, Math.sin(t * 1.1 + s.ph) * .8, Math.sin(t * .7 + s.ph) * .08); D.scale.setScalar(2.2 * sc(t + s.ph)); D.updateMatrix(); im.setMatrixAt(s.id, D.matrix);
      if (dx * dx + dz * dz < R2 && Math.abs(py - s.y) < (ride ? 4 : R)) take(s);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  return {
    update, total: STAR_TOTAL, sites,
    get count() { return got.size; }, has: id => got.has(id),
    debug: { take: i => take(sites[i]), got },
    dispose() { dead = true; scene.remove(im); im.dispose(); geo.dispose(); mat.dispose(); },
  };
}
