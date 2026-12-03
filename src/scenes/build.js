// Zona de construcción: mundo de bloques en primera persona (esta noche: mundo + movimiento; poner/quitar bloques, la siguiente).
import * as THREE from '../vendor/three/three.module.js';
import { el, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { say } from '../core/audio.js';
import { World, W, D, SEA } from '../blocks/world.js';
import { genIsland } from '../blocks/gen.js';
import { createAtlas } from '../blocks/textures.js';
import { WorldMesh } from '../blocks/mesher.js';
import { Player } from '../blocks/player.js';
import { Controls } from '../blocks/controls.js';

const HORIZON = 0xcfeaf6, ZENITH = 0x4d9fe3;

export function mount(root) {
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 12, 72);
  const camera = new THREE.PerspectiveCamera(70, 1, .1, 400);
  camera.rotation.order = 'YXZ';

  // Mundo
  const world = new World(); genIsland(world);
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
  const controls = new Controls(host);
  const mv = { x: 0, y: 0 }, lk = { x: 0, y: 0 };
  window.__wvDebug = { player, world, controls };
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
    if (player.lost && !fading) { // se cae al agua: vuelve suavemente a la salida
      fading = true; fade.style.opacity = 1;
      timer = setTimeout(() => { player.respawn(); fade.style.opacity = 0; timer = setTimeout(() => { fading = false; }, 300); }, 450);
    }
    camera.position.set(player.x, player.eyeY, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    dome.position.copy(camera.position);
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i], x = ((p.cx + time * (1.2 + p.i * .15) + 80) % 220) - 100 + p.dx;
      dummy.position.set(x, p.y, p.cz + p.dz); dummy.scale.set(p.sx, 1.6, p.sz); dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    wm.update(2);
    renderer.render(scene, camera);
    acc += dt; frames++;
    if (acc >= .5) { stats.fps = Math.round(frames / acc); stats.drawCalls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; acc = 0; frames = 0; }
  }
  raf = requestAnimationFrame(frame);
  say('¡A explorar!');

  return () => {
    dead = true; cancelAnimationFrame(raf); clearTimeout(timer);
    ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize);
    controls.dispose(); wm.dispose();
    for (const o of [seaGeo, domeGeo, clouds.geometry, matO, matT, seaMat, domeMat, cloudMat, atlas]) o.dispose();
    clouds.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    THREE.ColorManagement.enabled = oldCM; delete window.__wvDebug;
  };
}
