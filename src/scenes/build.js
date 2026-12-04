// Zona de construcción: mundo de bloques en primera persona (esta noche: mundo + movimiento; poner/quitar bloques, la siguiente).
import * as THREE from '../vendor/three/three.module.js';
import { el, backBtn } from '../core/ui.js';
import { go, watchGL } from '../core/router.js';
import { say, sfx } from '../core/audio.js';
import * as save from '../core/save.js';
import { World, W, D, H, B, BLOCKS, SEA } from '../blocks/world.js';
import { genIsland } from '../blocks/gen.js';
import { createAtlas } from '../blocks/textures.js';
import { WorldMesh } from '../blocks/mesher.js';
import { Player } from '../blocks/player.js';
import { Controls } from '../blocks/controls.js';
import { Edits, Particles, raycast, REACH, BLOCK_COLOR } from '../blocks/edit.js';
import { createHotbar, createUndo } from '../blocks/hotbar.js';
import { createCollect } from '../blocks/collect.js';
import { createJobs } from '../blocks/jobsui.js';


const HORIZON = 0xcfeaf6, ZENITH = 0x4d9fe3;

// Bloque elegido para poner; la barra de bloques lo cambia con setSelected. Orden de la barra y nombre que dice la voz.
const BASE_BAR = [B.GRASS, B.DIRT, B.STONE, B.LOG, B.PLANK, B.BRICK, B.GLASS, B.SAND, B.LEAVES, B.FLOWER, B.LIGHT, B.WATER];
let BAR = BASE_BAR; // se le suman los bloques especiales desbloqueados en el jardín
const VOICE = { [B.GRASS]: 'hierba', [B.DIRT]: 'tierra', [B.STONE]: 'piedra', [B.LOG]: 'tronco', [B.PLANK]: 'madera', [B.BRICK]: 'ladrillo', [B.GLASS]: 'cristal', [B.SAND]: 'arena', [B.LEAVES]: 'hojas', [B.FLOWER]: 'flores', [B.LIGHT]: 'luz', [B.WATER]: 'agua', [B.CANDY]: 'caramelo', [B.MUSH]: 'hongo', [B.PEARL]: 'nácar', [B.CRYSTAL]: 'cristal mágico', [B.TEJADO]: 'tejado', [B.BALDOSA]: 'baldosa', [B.FAROL]: 'farol', [B.QUESO]: 'queso', [B.HIELO]: 'hielo', [B.SETA]: 'seta' };
let selected = B.PLANK, onSelected = null;
export const getSelected = () => selected;
export function setSelected(id) { if (id === B.FLOWER2) id = B.FLOWER; if (BAR.includes(id)) { selected = id; onSelected?.(); } }

const hex = c => '#' + c.toString(16).padStart(6, '0');
const shade = (c, k) => hex(((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k));
const BTN = 'position:absolute;right:50px;width:108px;height:108px;border-radius:50%;border:5px solid rgba(255,255,255,.88);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s';
const CUBE = 'M32 8 54 20 54 44 32 56 10 44 10 20Z';

export function mount(root, params = {}) {
  const garden = params.mode === 'garden'; // jardín: mismo mundo, pero se recoge en vez de construir
  BAR = [...BASE_BAR, ...(save.get().unlocked || []).filter(id => VOICE[id] && !BASE_BAR.includes(id))];
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#cfeaf6;touch-action:none';
  const host = el('div', { style: 'position:absolute;inset:0;touch-action:none' });
  const fade = el('div', { style: 'position:absolute;inset:0;background:#cfeaf6;opacity:0;transition:opacity .4s;pointer-events:none;z-index:8' });
  root.append(host, fade, backBtn(() => go('island')));

  const oldCM = THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled = false; // colores "tal cual": más rápido y luz horneada predecible
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
  catch { THREE.ColorManagement.enabled = oldCM; host.append(el('div', { className: 'start', textContent: '🧱' })); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
  host.prepend(renderer.domElement);
  const stopGL = watchGL(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 12, 72);
  const camera = new THREE.PerspectiveCamera(70, 1, .1, 400);
  camera.rotation.order = 'YXZ';

  // Mundo
  const world = new World(); genIsland(world);
  const edits = new Edits(world); edits.load(save.get().build); // diferencias guardadas encima de la isla generada
  const atlas = createAtlas();
  const matO = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: .5 });
  const matT = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, depthWrite: false });
  const wm = new WorldMesh(world, scene, matO, matT); wm.update();

  // Mar infinito: cuatro rectángulos alrededor del mundo a la altura del agua.
  const seaMat = new THREE.MeshBasicMaterial({ color: 0x57a9df });
  const seaGeo = new THREE.BufferGeometry(), L = 600, y = SEA - .12, sp = [];
  for (const [x0, z0, x1, z1] of [[-L, -L, W + L, 0], [-L, D, W + L, D + L], [-L, 0, 0, D], [W, 0, W + L, D]]) sp.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  seaGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.frustumCulled = false; scene.add(sea);

  // Cielo: cúpula con degradado (sigue a la cámara, sin niebla).
  const domeGeo = new THREE.SphereGeometry(300, 16, 10), dp = domeGeo.attributes.position, dc = [], c0 = new THREE.Color(HORIZON), c1 = new THREE.Color(ZENITH), tmp = new THREE.Color();
  for (let i = 0; i < dp.count; i++) { const t = Math.max(0, dp.getY(i) / 300); tmp.lerpColors(c0, c1, Math.pow(t, .6)); dc.push(tmp.r, tmp.g, tmp.b); }
  domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const dome = new THREE.Mesh(domeGeo, domeMat); dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);

  // Nubes: cajas blancas planas en una sola malla instanciada.
  const puffs = []; // [nube, dx, dz, sx, sz]
  for (let i = 0; i < 6; i++) { const cx = (i * 97) % 160 - 40, cz = (i * 53) % 130 - 40; for (let k = 0; k < 3; k++) puffs.push({ i, cx, cz, dx: (k - 1) * 5, dz: (k % 2) * 3, sx: 7 + k * 2, sz: 5 + (k % 2) * 3, y: 34 + (i % 3) * 3 }); }
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cloudMat, puffs.length); clouds.frustumCulled = false; scene.add(clouds);
  const dummy = new THREE.Object3D();

  const player = new Player(world);
  const pos = save.get().build.pos; // continuar donde estaba, si el sitio es válido (no dentro de un bloque)
  if (pos && [pos.x, pos.y, pos.z, pos.yaw, pos.pitch].every(Number.isFinite) && pos.x > 0 && pos.x < W && pos.z > 0 && pos.z < D && pos.y > 0 && pos.y < H - 2 && !player.hit(pos.x, pos.y, pos.z)) {
    player.x = pos.x; player.y = pos.y; player.z = pos.z; player.yaw = pos.yaw; player.pitch = Math.max(-1.35, Math.min(1.35, pos.pitch));
  }
  const controls = new Controls(host);
  const mv = { x: 0, y: 0 }, lk = { x: 0, y: 0 };

  // Punto de mira
  const bar = 'position:absolute;background:rgba(255,255,255,.85);border-radius:2px;box-shadow:0 0 4px rgba(0,0,0,.45)';
  const cross = el('div', { style: 'position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:4' });
  cross.append(el('div', { style: bar + ';left:-11px;top:-1.5px;width:22px;height:3px' }), el('div', { style: bar + ';left:-1.5px;top:-11px;width:3px;height:22px' }));
  if (!garden) host.append(cross); // en el jardín no hace falta apuntar

  // Resaltado del bloque apuntado: contorno oscuro fino + cara donde se pondrá el bloque.
  const oMat = new THREE.MeshBasicMaterial({ color: 0x1b2430, transparent: true, opacity: .6, depthWrite: false, fog: false }), T = .05, oGeos = [[1 + T, T, T], [T, 1 + T, T], [T, T, 1 + T]].map(d => new THREE.BoxGeometry(...d));
  const outline = new THREE.Group(); // 12 aristas gruesas
  for (let a = 0; a < 3; a++) for (const u of [-.5, .5]) for (const v of [-.5, .5]) { const m = new THREE.Mesh(oGeos[a], oMat); m.position.set(...[0, 1, 2].map(k => k === a ? 0 : (k === (a + 1) % 3 ? u : v))); m.frustumCulled = false; m.renderOrder = 2; outline.add(m); }
  const faceMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), faceMat);
  outline.visible = face.visible = false; face.frustumCulled = false; face.renderOrder = 2; scene.add(outline, face);
  const hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }; let has = false;
  const parts = new Particles(scene);
  const col = garden ? createCollect({ scene, world, camera, player, host, atlas, save, say, sfx }) : { update() {}, grab() { return false; }, dispose() {} };

  // Botones grandes (solo iconos): poner (cubo del color elegido con +) y quitar (pico).
  const svg = (inner) => `<svg viewBox="0 0 64 64" width="72" height="72" style="pointer-events:none;display:block">${inner}</svg>`;
  const putBtn = el('button', { ariaLabel: 'Poner', innerHTML: svg(`<path id="cT" d="M32 8 54 20 32 32 10 20Z"/><path id="cL" d="M10 20 32 32 32 56 10 44Z"/><path id="cR" d="M54 20 32 32 32 56 54 44Z"/><path d="${CUBE}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="48" r="13" fill="#fff" stroke="#3a8f3a" stroke-width="3"/><path d="M50 41v14M43 48h14" stroke="#3a8f3a" stroke-width="5" stroke-linecap="round"/>`) });
  putBtn.style.cssText = BTN + ';bottom:196px;background:rgba(150,220,140,.92);box-shadow:0 8px 0 rgba(60,140,60,.9),0 12px 20px rgba(0,0,0,.25)';
  const delBtn = el('button', { ariaLabel: 'Quitar', innerHTML: svg(`<path d="M14 54 40 28" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/><path d="M12 26C20 10 44 8 56 20 46 16 38 18 32 24 28 28 24 24 12 26Z" fill="#aab4c0" stroke="#5d6772" stroke-width="3" stroke-linejoin="round"/><path d="M20 21C28 15 40 14 48 19" stroke="#e8eef4" stroke-width="3" stroke-linecap="round" fill="none"/>`) });
  delBtn.style.cssText = BTN + ';bottom:322px;background:rgba(255,170,120,.92);box-shadow:0 8px 0 rgba(200,100,50,.9),0 12px 20px rgba(0,0,0,.25)';
  const grabBtn = el('button', { ariaLabel: 'Coger', innerHTML: '<span style="font-size:76px;line-height:1;pointer-events:none">🧺</span>' });
  grabBtn.style.cssText = BTN + ';bottom:196px;width:128px;height:128px;background:rgba(255,226,120,.95);box-shadow:0 8px 0 rgba(214,160,40,.95),0 12px 20px rgba(0,0,0,.25)';
  if (garden) host.append(grabBtn); else host.append(delBtn, putBtn);
  const paintSel = () => {
    const c = BLOCK_COLOR[selected] ?? 0xc8934f;
    putBtn.querySelector('#cT').setAttribute('fill', shade(c, 1)); putBtn.querySelector('#cL').setAttribute('fill', shade(c, .78)); putBtn.querySelector('#cR').setAttribute('fill', shade(c, .6));
  };
  const hotbar = garden ? { select() {}, dispose() {} } : createHotbar(host, atlas, BAR, id => { setSelected(id); sfx('tap'); say(VOICE[id], { key: 'hot', gap: 900, soft: true }); });
  const undoUI = garden ? { refresh() {}, nope() {}, dispose() {} } : createUndo(host, () => history(false), () => history(true));
  const refreshUndo = () => undoUI.refresh(edits.undos.length > 0, edits.redos.length > 0);
  function history(redo) {
    if (edits[redo ? 'redo' : 'undo'](player)) { sfx('place'); persist(true); jobs.onRemove(); } else { if (edits[redo ? 'redos' : 'undos'].length) sfx('try'); undoUI.nope(redo); }
    refreshUndo();
  }
  // Encargos de la mascota (solo al construir): sprite, botones, plano fantasma y ayuda.
  const jobs = garden ? { update() {}, dispose() {}, sync() {}, onPlace() {}, onRemove() {}, onSelect() {}, job: null } : createJobs({ scene, world, camera, player, host, atlas, save, say, sfx, parts, hotbar, getSelected, setSelected, voice: VOICE });
  onSelected = () => { paintSel(); hotbar.select(selected); jobs.onSelect(); }; onSelected(); refreshUndo();

  function doRemove() {
    if (garden) return false;
    if (!has || !edits.canRemove(hit.x, hit.y, hit.z)) return false;
    edits.begin(); const id = edits.remove(hit.x, hit.y, hit.z); edits.commit(); refreshUndo();
    parts.burst(hit.x, hit.y, hit.z, BLOCK_COLOR[id] ?? 0xcccccc); sfx('break');
    setSelected(id); // lo quitado es lo próximo que se pone (si está en la barra)
    persist(true); jobs.onRemove(); return true;
  }
  function doPlace() {
    if (garden) return false;
    const c = edits.placeCell(hit, has, player, selected);
    if (!c) return false;
    edits.begin(); edits.setCell(c[0], c[1], c[2], selected); edits.commit(); refreshUndo(); sfx('place'); persist(true); jobs.onPlace(c, selected); return true;
  }
  // Un toque = una acción; en el mundo no hace nada (solo los botones actúan).
  const press = (b, fn) => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = 'translateY(6px)'; fn(); });
    const up = () => { b.style.transform = ''; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  };
  const doGrab = () => { if (col.grab()) return true; grabBtn.classList.remove('wv-nope'); void grabBtn.offsetWidth; grabBtn.classList.add('wv-nope'); sfx('try'); return false; };
  press(delBtn, doRemove); press(putBtn, doPlace); press(grabBtn, doGrab);
  // Ordenador: clic izquierdo = quitar (sin arrastrar), derecho = poner, teclas Q / E.
  let md = null;
  controls.on(host, 'contextmenu', e => e.preventDefault());
  controls.on(host, 'mousedown', e => {
    if (e.target.closest('button') || e.sourceCapabilities?.firesTouchEvents) return;
    if (garden) doGrab(); else if (e.button === 2) doPlace(); else if (e.button === 0) md = [e.clientX, e.clientY, performance.now()];
  });
  controls.on(window, 'mouseup', e => {
    if (e.button === 0 && md && Math.hypot(e.clientX - md[0], e.clientY - md[1]) < 6 && performance.now() - md[2] < 400) doRemove();
    md = null;
  });
  controls.on(window, 'keydown', e => { if (e.repeat) return; const k = e.key.toLowerCase(); if (garden) { if (k === 'q' || k === 'e') doGrab(); } else if (k === 'q') doRemove(); else if (k === 'e') doPlace(); });

  // Guardado: diferencias + posición (el guardado ya espera 400 ms antes de escribir).
  let lastPos = '', posT = 0;
  function persist(force) {
    const p = { x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(2), pitch: +player.pitch.toFixed(2) };
    const key = JSON.stringify(p);
    if (!force && key === lastPos) return;
    lastPos = key; save.update(s => { s.build = { ...s.build, ...edits.toJSON(), pos: p }; }); // conserva encargo y casita de la mascota
  }

  window.__wvDebug = { player, world, controls, edits, hit, get target() { return has ? hit : null; }, get selected() { return selected; }, collect: garden ? col : null, jobs, BAR, setSelected, doPlace, doRemove, history,
    placeAt(x, y, z, id) { edits.begin(); edits.setCell(x, y, z, id); edits.commit(); persist(true); jobs.onPlace([x, y, z], id); }, removeAt(x, y, z) { edits.begin(); edits.remove(x, y, z); edits.commit(); persist(true); jobs.onRemove(); } };
  const stats = window.__wvStats = { fps: 0, drawCalls: 0, triangles: 0 };

  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize); resize();

  let raf = 0, last = performance.now(), acc = 0, frames = 0, time = 0, fading = false, timer = 0, dead = false;
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    controls.consumeLook(lk);
    player.yaw -= lk.x * .005;
    player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - lk.y * .005));
    const jump = controls.read(mv);
    if (fading) { mv.x = mv.y = 0; }
    player.update(dt, mv, jump && !fading, controls.turn * 1.8);
    if (player.lost && !fading) { // se cae al agua: vuelve suavemente al último sitio seco cercano
      fading = true; fade.style.opacity = 1;
      timer = setTimeout(() => { player.respawn(true); fade.style.opacity = 0; timer = setTimeout(() => { fading = false; }, 300); }, 450);
    }
    camera.position.set(player.x, player.eyeY, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    dome.position.copy(camera.position);
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i], x = ((p.cx + time * (1.2 + p.i * .15) + 80) % 220) - 100 + p.dx;
      dummy.position.set(x, p.y, p.cz + p.dz); dummy.scale.set(p.sx, 1.6, p.sz); dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    // Apuntado (sin crear objetos): rayo desde el ojo hacia donde mira.
    const cp = Math.cos(player.pitch);
    has = !fading && raycast(world, camera.position.x, camera.position.y, camera.position.z, -Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp, REACH, hit);
    outline.visible = has && !garden;
    face.visible = has && !garden && !!(hit.nx || hit.ny || hit.nz);
    if (has) {
      outline.position.set(hit.x + .5, hit.y + .5, hit.z + .5);
      face.position.set(hit.x + .5 + hit.nx * .502, hit.y + .5 + hit.ny * .502, hit.z + .5 + hit.nz * .502);
      face.lookAt(face.position.x + hit.nx, face.position.y + hit.ny, face.position.z + hit.nz);
    }
    parts.update(dt); col.update(dt, time); jobs.update(dt, time);
    posT += dt; if (posT > 1.5) { posT = 0; persist(false); }
    wm.update(2);
    renderer.render(scene, camera);
    acc += dt; frames++;
    if (acc >= .5) { stats.fps = Math.round(frames / acc); stats.drawCalls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; acc = 0; frames = 0; }
  }
  raf = requestAnimationFrame(frame);
  say(garden ? '¡A recoger!' : '¡A explorar!');

  return () => {
    stopGL(); dead = true; cancelAnimationFrame(raf); clearTimeout(timer); persist(true); save.saveNow(); onSelected = null; hotbar.dispose(); undoUI.dispose(); col.dispose(); jobs.dispose();
    ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize);
    controls.dispose(); wm.dispose(); parts.dispose(scene); oGeos.forEach(g => g.dispose()); oMat.dispose(); face.geometry.dispose(); faceMat.dispose();
    for (const o of [seaGeo, domeGeo, clouds.geometry, matO, matT, seaMat, domeMat, cloudMat, atlas]) o.dispose();
    clouds.dispose(); renderer.dispose(); if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); renderer.domElement.remove();
    THREE.ColorManagement.enabled = oldCM; delete window.__wvDebug;
  };
}
