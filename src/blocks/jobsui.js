// Encargos en el mundo 3D: mascota como sprite, botones (pedir / dejar), plano en bloques fantasma, ayuda y celebración.
import * as THREE from '../vendor/three/three.module.js';
import { BLOCKS } from './world.js';
import { BLOCK_COLOR } from './edit.js';
import { icon } from './hotbar.js';
import { petSVG, eggSVG, formFor, addXp } from '../core/pet.js';
import * as adapt from '../core/adapt.js';
import { edgeArrow } from '../core/ui.js';
import { KINDS, EMOJI, NAME, REWARD, planSite, surface } from './jobs.js';

const BTN = 'position:absolute;top:136px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s,opacity .2s;-webkit-tap-highlight-color:transparent';
const CSS = '.wv-wob{animation:wvnope .35s}';
const svgURL = el => { const c = el.cloneNode(true); c.setAttribute('width', 256); c.setAttribute('height', 256); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); };
const isolate = n => { for (const ev of ['touchstart', 'mousedown']) n.addEventListener(ev, e => e.stopPropagation(), { passive: true }); };

export function createJobs({ scene, world, camera, player, host, atlas, save, say, sfx, parts, hotbar, getSelected, setSelected, voice, getBar }) {
  const timers = new Set(), anims = new Set(), nodes = [], st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const anim = (node, kf, opt) => { const a = node.animate(kf, { fill: 'forwards', ...opt }); anims.add(a); a.finished.then(() => anims.delete(a), () => anims.delete(a)); return a; };
  const bs = () => save.get().build, hatched = () => !!save.get().pet?.hatched, form = () => formFor(save.get().pet);

  // ---- Mascota: sprite que mira a la cámara; la textura sale de dibujar el SVG en un canvas (una por forma+emoción) ----
  const texes = new Map(), pet = { x: 0, y: 0, z: 0, tx: 0, tz: 0, emo: 'happy', emoT: 0, jumpT: 0, shown: '' };
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, fog: false, alphaTest: .03 }));
  sprite.scale.set(1.8, 1.8, 1); sprite.center.set(.5, .045); sprite.visible = false; sprite.renderOrder = 4; scene.add(sprite);
  function petKey() { return hatched() ? `p${form()}${pet.emo}` : 'egg'; }
  function petURL(key) { return svgURL(key === 'egg' ? eggSVG(0) : petSVG(form(), pet.emo)); }
  function refreshPet() {
    const key = petKey(); if (key === pet.shown) return; pet.shown = key;
    if (texes.has(key)) { sprite.material.map = texes.get(key); sprite.material.needsUpdate = true; sprite.visible = true; return; }
    const im = new Image(); im.onload = () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; cv.getContext('2d').drawImage(im, 0, 0, 256, 256);
      const tx = new THREE.CanvasTexture(cv); texes.set(key, tx);
      if (pet.shown === key) { sprite.material.map = tx; sprite.material.needsUpdate = true; sprite.visible = true; }
    };
    im.src = petURL(key);
  }
  // Bocadillos de la mascota: salen sobre su cabeza (posición de pantalla del sprite).
  const v3 = new THREE.Vector3();
  const petAnchor = () => { v3.set(pet.x, pet.y + 1.85, pet.z).project(camera); if (v3.z > 1) return null; const r = host.getBoundingClientRect(); return { x: r.left + (v3.x * .5 + .5) * r.width, y: r.top + (1 - (v3.y * .5 + .5)) * r.height }; };
  const talk = (text, icons, extra = {}) => { const { k, ...o } = extra; return say(text, { icons, anchor: petAnchor, line: k ? ['menta', k] : undefined, ...o }); };
  const emote = (emo, secs) => { pet.emo = emo; pet.emoT = secs; refreshPet(); };
  const groundY = (x, z) => { const s = surface(world, Math.floor(x), Math.floor(z)); return (s < 0 ? world.spawn.y - 1 : s) + 1; };
  const placePet = (x, z, snap) => { pet.tx = x; pet.tz = z; if (snap) { pet.x = x; pet.z = z; pet.y = groundY(x, z); } };
  const homeSpot = () => { const h = bs().petHome, s = world.spawn; return h ? [h.x, h.z] : [s.x + 2, s.z - 3.5]; };
  { const [hx, hz] = homeSpot(); placePet(hx, hz, true); refreshPet(); }

  // ---- Botones: pedir encargo (cara de la mascota) y dejarlo (equis) ----
  const jobBtn = document.createElement('button'); jobBtn.setAttribute('aria-label', 'Pedir encargo');
  jobBtn.style.cssText = BTN + ';right:20px;width:108px;height:108px;background:linear-gradient(#e9fff6,#aeeedb);box-shadow:0 7px 0 #6cc3ab,0 12px 18px rgba(0,0,0,.25)';
  const face = new Image(); face.style.cssText = 'width:84px;height:84px;pointer-events:none'; face.draggable = false; jobBtn.append(face);
  const faceKey = () => hatched() ? `f${form()}` : 'egg'; let faceShown = '';
  const refreshFace = () => { const k = faceKey(); if (k !== faceShown) { faceShown = k; face.src = svgURL(hatched() ? petSVG(form(), 'happy') : eggSVG(0)); } };
  const badge = document.createElement('span'); badge.style.cssText = 'position:absolute;right:-8px;top:-10px;font-size:40px;line-height:1;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));display:none'; jobBtn.append(badge);
  const X = '<svg viewBox="0 0 64 64" width="52" height="52" style="pointer-events:none"><path d="M18 18 46 46M46 18 18 46" stroke="#fff" stroke-width="11" stroke-linecap="round"/><path d="M18 18 46 46M46 18 18 46" stroke="#c0505a" stroke-width="5" stroke-linecap="round"/></svg>';
  const cancelBtn = document.createElement('button'); cancelBtn.setAttribute('aria-label', 'Dejar encargo'); cancelBtn.innerHTML = X;
  cancelBtn.style.cssText = BTN + ';right:146px;top:148px;width:84px;height:84px;background:linear-gradient(#ffd9d6,#ff9f9a);box-shadow:0 6px 0 #d4605f,0 10px 16px rgba(0,0,0,.25);display:none';
  for (const [b, fn] of [[jobBtn, () => ask()], [cancelBtn, () => cancel()]]) {
    isolate(b); host.append(b); nodes.push(b);
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = 'translateY(5px)'; fn(); });
    const up = () => { b.style.transform = ''; }; for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up);
  }
  const wob = n => { n.classList.remove('wv-wob'); void n.offsetWidth; n.classList.add('wv-wob'); };

  // ---- Fantasmas: una malla instanciada por tipo de bloque, con la textura del bloque en transparente y un borde claro ----
  const geo = new THREE.BoxGeometry(1, 1, 1), ghosts = new Map(), wrong = [], dummy = new THREE.Object3D();
  function ghostFor(id) {
    if (ghosts.has(id)) return ghosts.get(id);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), t = BLOCKS[id].tiles[1], N = 4, T = 16, im = atlas.image;
    c.imageSmoothingEnabled = false; c.globalAlpha = .62; c.drawImage(im, (t % N) * T, ((t / N) | 0) * T, T, T, 0, 0, 64, 64); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(0, 0, 64, 64);
    c.lineWidth = 7; c.strokeStyle = 'rgba(25,40,70,.85)'; c.strokeRect(3.5, 3.5, 57, 57); c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeRect(5, 5, 54, 54);
    const tex = new THREE.CanvasTexture(cv), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    const m = new THREE.InstancedMesh(geo, mat, 80); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    const g = { m, mat, tex }; ghosts.set(id, g); return g;
  }
  const used = new Map();
  function sync() { // recoloca los fantasmas: solo huecos vacíos o con un bloque equivocado; si no falta nada, ¡terminado!
    for (const g of ghosts.values()) g.m.count = 0;
    wrong.length = 0; used.clear();
    if (!job) return;
    let missing = 0;
    for (const [x, y, z, id] of job.cells) {
      const cur = world.get(x, y, z); if (cur === id) continue;
      missing++; const g = ghostFor(id), k = used.get(g) || 0; used.set(g, k + 1);
      dummy.position.set(x + .5, y + .5, z + .5); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1.04); dummy.updateMatrix(); g.m.setMatrixAt(k, dummy.matrix); g.m.count = k + 1; g.m.instanceMatrix.needsUpdate = true;
      if (BLOCKS[cur].solid) wrong.push({ g, k, x, y, z });
    }
    if (!missing) finish();
  }
  const nearestNeeded = () => { // próximo hueco: primero las capas de abajo, luego el más cercano
    let b = null, bd = 1e9;
    for (const c of job.cells) { if (BLOCKS[world.get(c[0], c[1], c[2])].solid) continue; const dx = c[0] + .5 - player.x, dz = c[2] + .5 - player.z, d = c[1] * 1000 + dx * dx + dz * dz; if (d < bd) { bd = d; b = c; } }
    return b;
  };

  // ---- Encargo ----
  let job = null, glowId = null;
  const keep = () => save.update(s => { s.build.job = job; });
  const glow = id => { glowId = id; hotbar.glow(id); };
  function load() {
    const j = bs().job;
    if (j && KINDS.includes(j.kind) && Array.isArray(j.cells) && j.cells.length && j.cells.every(c => Array.isArray(c) && c.length === 4 && c.every(Number.isInteger) && world.inside(c[0], c[1], c[2]) && BLOCKS[c[3]]?.solid)) { job = j; job.wrong |= 0; }
    else if (j) { job = null; keep(); }
  }
  function picto(kind) { // dibujo grande del encargo en el centro, un momento
    const n = document.createElement('div'); n.textContent = EMOJI[kind]; n.style.cssText = 'position:absolute;left:50%;top:34%;font-size:150px;line-height:1;pointer-events:none;z-index:9;filter:drop-shadow(0 8px 14px rgba(0,0,0,.35))'; host.append(n);
    anim(n, [{ transform: 'translate(-50%,-50%) scale(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-70%) scale(.9)', opacity: 0 }], { duration: 2000, easing: 'ease-out' }).finished.then(() => n.remove(), () => n.remove());
    later(() => n.remove(), 2400);
  }
  const setUI = () => { cancelBtn.style.display = job ? 'flex' : 'none'; badge.style.display = job ? 'block' : 'none'; if (job) badge.textContent = EMOJI[job.kind]; };
  function request() { talk('¿Me haces ' + NAME[job.kind] + '?', [EMOJI[job.kind], '❓'], { duration: 3200, k: 'me-haces' }); emote('excited', 2.6); pet.jumpT = 1; picto(job.kind); }
  function ask() {
    refreshFace();
    if (!hatched()) { wob(jobBtn); say('¡Toca el huevo en la plaza!', { icons: ['🥚', '🏠', '👆'], line: ['menta', 'huevo'] }); return; }
    if (job) { request(); return; } // ya hay uno: se repite la petición
    const b = bs(), lvl = adapt.level('jobs'), size = save.get().settings.easy ? 1 : Math.max(1, Math.min(3, lvl - (b.easy ? 1 : 0))), seq = b.jobSeq | 0;
    let site = null, kind = KINDS[seq % 3];
    for (const k of [kind, 'casita', 'torre']) { site = planSite(world, k, size, player); if (site) { kind = k; break; } }
    if (!site) { wob(jobBtn); sfx('try'); return; }
    job = { kind, size, origin: site.origin, cells: site.cells, wrong: 0, pet: site.pet, near: site.near }; // pet/near: [x,z]
    save.update(s => { s.build.job = job; s.build.jobSeq = seq + 1; });
    placePet(job.near[0], job.near[1]); setUI(); sync(); request();
  }
  function cancel() {
    if (!job) return;
    job = null; keep(); glow(null); sync(); setUI(); placePet(...homeSpot());
    emote('excited', 2); talk('¡Otro día!', ['👋', '😊'], { duration: 1600, k: 'otro-dia' }); sfx('tap');
  }
  function help() { const c = nearestNeeded(); if (c) { setSelected(c[3]); glow(c[3]); } } // tras 3 fallos: ya sale el bloque correcto
  // Llamar tras poner un bloque en la celda c con el tipo id.
  function onPlace(c, id) {
    if (!job) return;
    const cell = job.cells.find(q => q[0] === c[0] && q[1] === c[1] && q[2] === c[2]);
    if (cell) {
      if (cell[3] === id) { parts.burst(c[0], c[1], c[2], 0xfff3a0); sfx('ok'); emote('happy', 1.2); if (glowId === id) glow(null); }
      else {
        job.wrong++; keep(); sfx('try'); emote('surprised', 2.2); glow(cell[3]); talk('¡Ese no! Prueba con ' + voice[cell[3]], ['❌', icon(atlas.image, cell[3])], { duration: 2800, k: 'ese-no' });
      }
    }
    sync(); if (job && job.wrong >= 3) help();
  }
  const onRemove = () => { sync(); if (job && job.wrong >= 3) help(); };
  const onSelect = () => {}; // el brillo se apaga al poner bien ese bloque

  function burst(cx, cy, n, dist, size) { // brillos de colores en pantalla
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * .4, d = dist * (.6 + Math.random() * .5), s = document.createElement('div');
      s.textContent = ['✨', '⭐', '💖', '✨'][i % 4]; s.style.cssText = `position:absolute;left:${cx}px;top:${cy}px;font-size:${size}px;line-height:1;pointer-events:none;z-index:9`; host.append(s);
      anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1.2)`, opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove());
    }
  }
  function finish() {
    const j = job, w = host.clientWidth, h = host.clientHeight, block = REWARD[j.kind];
    job = null; glow(null); setUI();
    adapt.record('jobs', j.wrong <= 2); addXp('jobs', 3);
    const first = !save.get().unlocked.includes(block);
    save.update(s => { s.build.job = null; s.build.easy = j.wrong > 2; if (first) s.unlocked.push(block); if (j.kind === 'casita') s.build.petHome = { x: j.pet[0], z: j.pet[1] }; });
    sync(); refreshFace(); refreshPet();
    burst(w / 2, h / 2, 24, Math.min(w, h) * .45, 48); sfx('party'); talk('¡Lo has conseguido! ¡Me encanta!', ['🎉', '⭐'], { duration: 3000, k: 'conseguido' }); emote('excited', 4); pet.jumpT = 2.4;
    placePet(...(j.kind === 'casita' ? j.pet : homeSpot()));
    later(() => burst(w / 2, h / 2, 16, Math.min(w, h) * .32, 38), 900);
    if (first) later(() => { // bloque nuevo: sale en la barra y sube al centro
      hotbar.add(block); sfx('party'); talk('¡Nuevo bloque!', ['🎁', '✨'], { k: 'nuevo-bloque' });
      const big = icon(atlas.image, block); big.style.cssText = 'width:200px;height:200px;image-rendering:pixelated;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) drop-shadow(0 0 22px rgba(255,255,255,.8))';
      const n = document.createElement('div'); n.style.cssText = `position:absolute;left:${w / 2}px;top:${h / 2}px;pointer-events:none;z-index:9`; n.append(big); host.append(n);
      burst(w / 2, h / 2, 16, Math.min(w, h) * .35, 40);
      anim(n, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(6deg)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-10%) scale(.3)', opacity: 0 }], { duration: 2200, easing: 'ease-out' }).finished.then(() => n.remove(), () => n.remove());
    }, 2800);
  }

  // Flecha en el borde de la pantalla hacia el sitio del encargo cuando no se ve.
  const edge = edgeArrow(host, { icon: '🏠' }); nodes.push(edge.el);
  let siteJob = null, site = null;
  load(); setUI(); refreshFace(); sync();
  if (job) placePet(job.near[0], job.near[1], true);
  return {
    get job() { return job; }, get pet() { return pet; }, ask, cancel, onPlace, onRemove, onSelect, sync,
    update(dt, time) {
      // mascota: camina hacia su sitio dando saltitos, respira, salta de alegría
      // sin encargo, acompaña al jugador: si se aleja más de 5 bloques, va a ponerse a 2,5 de él (solo sobre tierra seca)
      if (!job && hatched()) {
        const fx = pet.x - player.x, fz = pet.z - player.z, fd = Math.hypot(fx, fz);
        if (fd > 5) { const tx = player.x + fx / fd * 2.5, tz = player.z + fz / fd * 2.5; if (surface(world, Math.floor(tx), Math.floor(tz)) >= 0) { pet.tx = tx; pet.tz = tz; } }
      }
      const dx = pet.tx - pet.x, dz = pet.tz - pet.z, dist = Math.hypot(dx, dz);
      if (dist > .05) { const s = Math.min(dist, (dist > 14 ? 14 : dist > 3 ? 5.2 : 3.2) * dt); pet.x += dx / dist * s; pet.z += dz / dist * s; }
      pet.y += (groundY(pet.x, pet.z) - pet.y) * Math.min(1, 10 * dt);
      if (pet.emoT > 0 && (pet.emoT -= dt) <= 0) { pet.emo = 'happy'; refreshPet(); }
      let hop = dist > .1 ? Math.abs(Math.sin(time * 11)) * .22 : (Math.sin(time * 2.4) * .5 + .5) * .06;
      if (pet.jumpT > 0) { hop += Math.abs(Math.sin(pet.jumpT * 7)) * .55 * Math.min(1, pet.jumpT); pet.jumpT -= dt; }
      sprite.position.set(pet.x, pet.y + hop, pet.z);
      if (job && job.cells.length) {
        if (job !== siteJob) { siteJob = job; let sx = 0, sz = 0, sy = 1e9, sY = -1e9; for (const c of job.cells) { sx += c[0] + .5; sz += c[2] + .5; sy = Math.min(sy, c[1]); sY = Math.max(sY, c[1]); } site = { x: sx / job.cells.length, y: (sy + sY) / 2 + .5, z: sz / job.cells.length }; edge.el.querySelector('.wv-edge-i').textContent = EMOJI[job.kind]; }
        if (Math.hypot(site.x - player.x, site.z - player.z) < 4) edge.hide();
        else { v3.set(site.x, site.y, site.z).project(camera); edge.update(v3.x, v3.y, v3.z > 1); }
      } else { siteJob = null; edge.hide(); }
      // fantasmas: pulso suave; los equivocados se mecen
      for (const g of ghosts.values()) g.mat.opacity = .8 + .2 * Math.sin(time * 3.2);
      for (let i = 0; i < wrong.length; i++) {
        const q = wrong[i]; dummy.position.set(q.x + .5, q.y + .5, q.z + .5); dummy.rotation.set(0, 0, Math.sin(time * 8 + i) * .07); dummy.scale.setScalar(1.1 + Math.sin(time * 8 + i) * .03);
        dummy.updateMatrix(); q.g.m.setMatrixAt(q.k, dummy.matrix); q.g.m.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); nodes.forEach(n => n.remove()); st.remove();
      scene.remove(sprite); sprite.material.dispose(); texes.forEach(t => t.dispose());
      for (const g of ghosts.values()) { scene.remove(g.m); g.m.dispose(); g.mat.dispose(); g.tex.dispose(); } geo.dispose();
    },
  };
}
