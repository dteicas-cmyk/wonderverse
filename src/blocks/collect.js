// Jardín: cosas para recoger repartidas por la isla (fruta, seta, concha, gema), mochila con puntitos, bloques especiales cada 5.
// Las posiciones salen de una semilla por día (reaparecen al día siguiente) y siempre sobre una superficie libre del mundo actual.
import * as THREE from '../vendor/three/three.module.js';
import { B, BLOCKS, H } from './world.js';
import { icon } from './hotbar.js';

export const KINDS = ['fruta', 'seta', 'concha', 'gema'];
export const EMOJI = { fruta: '🍎', seta: '🍄', concha: '🐚', gema: '💎' };
export const UNLOCK = { fruta: B.CANDY, seta: B.MUSH, concha: B.PEARL, gema: B.CRYSTAL };
const NUM = ['¡Una!', '¡Dos!', '¡Tres!', '¡Cuatro!', '¡Cinco!'], PER = 6, PIPS = 5;
const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hash = (x, z, s) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Superficie de una columna: de arriba abajo, salta aire/plantas/hojas; agua = no vale. Devuelve { gy, id, leaves } o null.
function column(world, x, z) {
  let leaves = false;
  for (let y = H - 1; y >= 0; y--) {
    const id = world.get(x, y, z);
    if (id === B.AIR || BLOCKS[id].kind === 'cross') continue;
    if (id === B.LEAVES) { leaves = true; continue; }
    if (id === B.WATER) return null;
    if (world.get(x, y + 1, z) !== B.AIR || world.get(x, y + 2, z) !== B.AIR) return null; // libre arriba (sin flores, hojas ni techos pegados)
    return { gy: y, id, leaves };
  }
  return null;
}

// Reparte PER objetos de cada tipo con la semilla del día, solo en la isla de casa (columnas 0..47). Devuelve [{ id, kind, k, x, y, z, ph }].
export function placeItems(world, seed) {
  const logs = [], cand = [[], [], [], []];
  for (let z = 0; z < 48; z++) for (let x = 0; x < 48; x++) {
    for (let y = H - 1; y >= 0; y--) { const id = world.get(x, y, z); if (id === B.LOG) { logs.push([x, z]); break; } if (id !== B.AIR && id !== B.LEAVES) break; }
  }
  const nearLog = (x, z) => { let m = 99; for (const [a, b] of logs) m = Math.min(m, Math.hypot(a - x, b - z)); return m; };
  for (let z = 1; z < 47; z++) for (let x = 1; x < 47; x++) {
    const c = column(world, x, z); if (!c) continue;
    const { gy, id, leaves } = c;
    if (id === B.GRASS && leaves) cand[0].push([x, z, gy]);                                  // fruta: bajo las hojas
    else if (id === B.GRASS && (m => m > 2 && m < 6.5)(nearLog(x, z))) cand[1].push([x, z, gy]); // seta: cerca de los árboles
    else if (id === B.SAND && gy >= world.sea - 1) cand[2].push([x, z, gy]);                 // concha: playa
    else if (id === B.STONE && gy >= world.sea + 3) cand[3].push([x, z, gy]);                // gema: colina de piedra
  }
  const out = [];
  for (let k = 0; k < 4; k++) {
    const list = cand[k].map(c => [hash(c[0], c[1], seed + k * 7), c]).sort((a, b) => a[0] - b[0]);
    let n = 0;
    for (const [, [x, z, gy]] of list) {
      if (n >= PER) break;
      if (out.some(o => Math.hypot(o.x - x - .5, o.z - z - .5) < (o.k === k ? 3 : 1.8))) continue;
      out.push({ id: k * PER + n, kind: KINDS[k], k, x: x + .5, y: gy + 1.38, z: z + .5, ph: hash(x, z, 5) * 6.28 }); n++;
    }
  }
  return out;
}

// ---- Dibujos de las cosas: mallas pequeñas de pocas caras, con la luz horneada en el color de los vértices ----
const LDIR = new THREE.Vector3(.4, .8, .45).normalize(), tv = new THREE.Vector3();
function part(geo, color, o = {}, floor = .6) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]), o.eo || 'XYZ')), new THREE.Vector3(...(o.s || [1, 1, 1]))));
  g.computeVertexNormals(); // sin índices: caras planas
  const pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3), c = new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) { const k = floor + (1 - floor) * Math.max(0, tv.fromBufferAttribute(nor, i).dot(LDIR)); col.set([c.r * k, c.g * k, c.b * k], i * 3); }
  const r = { pos: pos.array.slice(), col }; g.dispose(); return r;
}
function merge(parts) {
  const n = parts.reduce((a, p) => a + p.pos.length, 0), pos = new Float32Array(n), col = new Float32Array(n); let o = 0;
  for (const p of parts) { pos.set(p.pos, o); col.set(p.col, o); o += p.pos.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
function makeGeos() {
  const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h), oct = r => new THREE.OctahedronGeometry(r);
  const dots = []; for (let i = 0; i < 4; i++) { const a = i * 1.57 + .5; dots.push(part(box(.07, .03, .07), 0xfff6e8, { p: [Math.cos(a) * .13, .17, Math.sin(a) * .13], r: [0, -a, 0] }, .9)); }
  const ridges = [0, 1, 2, 3, 4, 5].map(i => { const f = i * 1.0472 + .2; return part(box(.03, .03, .2), 0xe0809f, { p: [Math.sin(f) * .1, .1, Math.cos(f) * .1 * .85], r: [.5, f, 0], eo: 'YXZ' }, .8); });
  return [
    merge([part(sph(.2), 0xe8322f, { s: [1, .92, 1] }), part(box(.035, .1, .035), 0x6b4423, { p: [0, .22, 0] }), part(box(.13, .02, .07), 0x4ec04a, { p: [.08, .23, 0], r: [0, 0, .4] }), part(box(.05, .04, .05), 0xff8f86, { p: [-.09, .07, .14] }, .9)]),
    merge([part(new THREE.CylinderGeometry(.065, .085, .22, 6), 0xf3e6c8, { p: [0, -.1, 0] }, .75), part(new THREE.SphereGeometry(.23, 8, 5, 0, 6.2832, 0, 1.5708), 0xd8312f, { p: [0, 0, 0] }), part(new THREE.CircleGeometry(.23, 8), 0xe8d6b0, { r: [1.5708, 0, 0] }, .7), part(box(.06, .03, .06), 0xfff6e8, { p: [0, .225, 0] }, .9), ...dots]),
    merge([part(new THREE.SphereGeometry(.26, 8, 5, 0, 6.2832, 0, 1.5708), 0xffb3c8, { s: [1, .6, .85], p: [0, -.04, 0] }), part(new THREE.CylinderGeometry(.27, .26, .05, 8), 0xfff0e0, { p: [0, -.05, 0], s: [1, 1, .85] }, .8), ...ridges, part(sph(.065, 6, 4), 0xffffff, { p: [.0, .13, 0] }, .9)]),
    merge([part(oct(.17), 0x8a5cff, { s: [.85, 1.6, .85], p: [0, .02, 0] }, .8), part(oct(.11), 0x4fb4ff, { s: [.7, 1.4, .7], p: [.17, -.08, .05], r: [0, 0, -.3] }, .8), part(oct(.09), 0xc99aff, { s: [.7, 1.3, .7], p: [-.15, -.1, -.04], r: [0, 0, .3] }, .8)]),
  ];
}

const CSS = `.wv-bag{position:absolute;top:16px;right:16px;z-index:7;display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:34px;background:rgba(30,50,80,.38);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);pointer-events:none}
.wv-bag>i{font-style:normal;font-size:50px;line-height:1;margin-right:2px}
.wv-bs{position:relative;width:78px;height:92px;border-radius:22px;background:rgba(40,62,98,.62);border:4px solid rgba(255,255,255,.3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}
.wv-bs b{font-weight:400;font-size:42px;line-height:1}
.wv-bs s{display:flex;gap:4px;text-decoration:none}.wv-bs s u{width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.3);text-decoration:none}.wv-bs s u.on{background:#ffd23f;box-shadow:0 0 6px #ffd23f}
.wv-bs em{position:absolute;right:-12px;top:-14px;font-style:normal;font-size:30px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));display:none}.wv-bs.star em{display:block}
.wv-bs.pop{animation:wvbpop .45s}@keyframes wvbpop{35%{transform:scale(1.25)}}
.wv-grab{animation:none}`;

// Crea el jardín dentro del mundo ya montado. Devuelve { update(dt, time), grab(), dispose(), items, bag }.
export function createCollect({ scene, world, camera, player, host, atlas, save, say, sfx }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const today = dayKey(), g0 = save.get().garden;
  if (!g0 || g0.day !== today || !Array.isArray(g0.taken)) save.update(s => { s.garden = { day: today, taken: [], bag: { fruta: 0, seta: 0, concha: 0, gema: 0, ...(s.garden?.bag || {}) } }; });
  const gs = () => save.get().garden;
  const items = placeItems(world, +today.replaceAll('-', ''));
  const geos = makeGeos(), mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const meshes = KINDS.map((_, k) => { const n = items.filter(i => i.k === k).length, m = new THREE.InstancedMesh(geos[k], mat, Math.max(1, n)); m.frustumCulled = false; m.count = n; scene.add(m); return m; });
  const cnt = [0, 0, 0, 0], slot = items.map(it => cnt[it.k]++); // índice de cada objeto dentro de su malla
  const spGeo = new THREE.OctahedronGeometry(.055), spMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0 });
  const sparks = new THREE.InstancedMesh(spGeo, spMat, Math.max(1, items.length * 2)); sparks.frustumCulled = false; scene.add(sparks);
  const dummy = new THREE.Object3D(), v3 = new THREE.Vector3(), timers = new Set(), anims = new Set(), nodes = [];
  const taken = i => gs().taken.includes(items[i].id);

  // Mochila: icono + 4 huecos con 5 puntitos (los de la vuelta actual) y una estrella al llegar a 5.
  const bag = document.createElement('div'); bag.className = 'wv-bag'; bag.innerHTML = '<i>🎒</i>'; nodes.push(bag);
  const slots = KINDS.map(k => { const d = document.createElement('div'); d.className = 'wv-bs'; d.innerHTML = `<b>${EMOJI[k]}</b><s>${'<u></u>'.repeat(PIPS)}</s><em>⭐</em>`; bag.append(d); return d; });
  const refresh = (pop = -1) => slots.forEach((d, k) => {
    const n = gs().bag[KINDS[k]] || 0;
    d.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', i < n % PIPS));
    d.classList.toggle('star', n >= PIPS);
    if (k === pop) { d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); }
  });
  host.append(bag); refresh();
  const slotPos = k => { const r = slots[k].getBoundingClientRect(), h = host.getBoundingClientRect(); return [r.left - h.left + r.width / 2, r.top - h.top + r.height / 2]; };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const anim = (node, kf, opt) => { const a = node.animate(kf, { fill: 'forwards', ...opt }); anims.add(a); a.finished.then(() => anims.delete(a), () => anims.delete(a)); return a; };
  const overlay = (css, html) => { const n = document.createElement('div'); n.style.cssText = 'position:absolute;pointer-events:none;z-index:9;transform:translate(-50%,-50%);' + css; if (html) n.innerHTML = html; host.append(n); return n; };

  // Brillos que saltan en el sitio (DOM, pocos y de vida corta).
  function burst(cx, cy, n, dist, size) {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * .4, d = dist * (.6 + Math.random() * .5), s = overlay(`left:${cx}px;top:${cy}px;font-size:${size}px;line-height:1`, ['✨', '⭐', '💖', '✨'][i % 4]);
      anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
  }
  function celebrate(id) {
    const w = host.clientWidth, h = host.clientHeight;
    const big = icon(atlas.image, id); big.style.cssText = 'width:230px;height:230px;image-rendering:pixelated;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) drop-shadow(0 0 22px rgba(255,255,255,.8))';
    const n = overlay(`left:${w / 2}px;top:${h / 2}px;`); n.append(big);
    burst(w / 2, h / 2, 22, Math.min(w, h) * .45, 46); sfx('party'); say('¡Nuevo bloque!', { icons: ['🎁', '✨'], line: ['menta', 'nuevo-bloque'] });
    anim(n, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)' }, { transform: 'translate(-50%,-50%) scale(1.35) rotate(6deg)', offset: .6 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)' }], { duration: 700, easing: 'ease-out' });
    later(() => { burst(w / 2, h / 2, 14, Math.min(w, h) * .3, 36); anim(n, [{ transform: 'translate(-50%,-50%) scale(1)', top: h / 2 + 'px', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(.3)', top: h - 60 + 'px', opacity: .1 }], { duration: 700, easing: 'ease-in' }).finished.then(() => n.remove(), () => n.remove()); }, 1900);
  }

  function collect(i) {
    const it = items[i], k = it.k, kind = it.kind;
    help.idle = 0;
    save.update(s => { s.garden.taken.push(it.id); s.garden.bag[kind] = (s.garden.bag[kind] || 0) + 1; });
    const n = gs().bag[kind], block = UNLOCK[kind];
    sfx('pop'); say(NUM[(n - 1) % PIPS], { key: 'count', gap: 1500, soft: true });
    // El objeto vuela hacia su hueco de la mochila.
    v3.set(it.x, it.y, it.z).project(camera);
    const w = host.clientWidth, h = host.clientHeight, [tx, ty] = slotPos(k), sx = v3.z < 1 ? (v3.x * .5 + .5) * w : w / 2, sy = v3.z < 1 ? (1 - (v3.y * .5 + .5)) * h : h - 60;
    const f = overlay(`left:${sx}px;top:${sy}px;font-size:64px;line-height:1`, EMOJI[kind]);
    burst(sx, sy, 6, 70, 26);
    anim(f, [{ left: sx + 'px', top: sy + 'px', transform: 'translate(-50%,-50%) scale(1.3)' }, { left: sx + 'px', top: sy - 40 + 'px', transform: 'translate(-50%,-50%) scale(1.6)', offset: .25 }, { left: tx + 'px', top: ty + 'px', transform: 'translate(-50%,-50%) scale(.6)' }], { duration: 750, easing: 'ease-in-out' }).finished.then(() => { f.remove(); refresh(k); }, () => f.remove());
    if (n >= PIPS && !save.get().unlocked.includes(block)) { save.update(s => { if (!s.unlocked.includes(block)) s.unlocked.push(block); }); later(() => celebrate(block), 1300); }
  }

  // Ayuda: tras ~20 s sin coger nada (o siempre en modo fácil) una columna de luz y una flechita señalan lo más cercano.
  const bGeo = new THREE.CylinderGeometry(.22, .22, 7, 10, 1, true), bMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(bGeo, bMat), aGeo = new THREE.ConeGeometry(.28, .5, 4), aMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  const arrow = new THREE.Mesh(aGeo, aMat); arrow.rotation.x = Math.PI; beam.frustumCulled = arrow.frustumCulled = false; beam.visible = arrow.visible = false; scene.add(beam, arrow);
  const help = { idle: 0, on: false, target: -1, said: -99 };
  const nearest = () => { let b = -1, bd = 1e9; for (let i = 0; i < items.length; i++) { if (taken(i)) continue; const it = items[i], d = (it.x - player.x) ** 2 + (it.z - player.z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const REACH2 = 4.5 * 4.5;
  return {
    help, items, get bag() { return gs().bag; }, get taken() { return gs().taken; }, collectAt: collect, day: today,
    // Un toque en el botón: coge lo más cercano al alcance; si no hay nada, el botón se menea (devuelve false).
    grab() {
      let b = -1, bd = REACH2;
      for (let i = 0; i < items.length; i++) { if (taken(i)) continue; const it = items[i], dx = it.x - player.x, dy = it.y - player.eyeY, dz = it.z - player.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; b = i; } }
      if (b < 0) return false; collect(b); return true;
    },
    update(dt, time) {
      help.idle += dt;
      const easy = !!save.get().settings.easy, want = easy || help.idle > 20, tgt = want ? nearest() : -1;
      help.on = tgt >= 0; help.target = tgt; beam.visible = arrow.visible = help.on;
      if (help.on) {
        const it = items[tgt]; beam.position.set(it.x, it.y + 2.6, it.z); beam.scale.x = beam.scale.z = .8 + .25 * Math.sin(time * 4);
        arrow.position.set(it.x, it.y + .95 + Math.abs(Math.sin(time * 3)) * .3, it.z); arrow.rotation.y = time * 2;
        if (time - help.said > 25) { help.said = time; say('¡Mira, allí!', { icons: ['👀', '👉'], line: ['menta', 'mira'] }); }
      }
      for (let i = 0; i < items.length; i++) {
        const it = items[i], tk = taken(i), m = meshes[it.k];
        if (!tk) { // caminar cerca basta para cogerlo
          const dx = it.x - player.x, dz = it.z - player.z;
          if (dx * dx + dz * dz < 1.7 && Math.abs(it.y - (player.y + .9)) < 1.8) collect(i);
        }
        const tkn = taken(i); dummy.position.set(it.x, it.y + Math.sin(time * 2.2 + it.ph) * .08, it.z);
        dummy.rotation.set(0, time * .9 + it.ph, 0); dummy.scale.setScalar(tkn ? 1e-4 : 1.4); dummy.updateMatrix(); m.setMatrixAt(slot[i], dummy.matrix);
        for (let s = 0; s < 2; s++) { // brillitos que giran alrededor
          const a = time * 1.6 + it.ph + s * 3.14, p = Math.max(.01, .5 + .5 * Math.sin(time * 4 + it.ph * 3 + s * 2.4));
          dummy.position.set(it.x + Math.cos(a) * .38, it.y + .1 + Math.sin(time * 2 + s * 2 + it.ph) * .22, it.z + Math.sin(a) * .38);
          dummy.rotation.set(time * 3, time * 2, 0); dummy.scale.setScalar(tkn ? 1e-4 : p * 1.3); dummy.updateMatrix(); sparks.setMatrixAt(i * 2 + s, dummy.matrix);
        }
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true; sparks.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); document.querySelectorAll('.wv-bag').forEach(n => n.remove()); nodes.forEach(n => n.remove()); st.remove();
      for (const m of [...meshes, sparks]) { scene.remove(m); m.dispose(); }
      scene.remove(beam, arrow); bGeo.dispose(); bMat.dispose(); aGeo.dispose(); aMat.dispose();
      geos.forEach(g => g.dispose()); mat.dispose(); spGeo.dispose(); spMat.dispose();
    },
  };
}
