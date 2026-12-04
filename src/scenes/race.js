// El cohete: garaje del robotito (elegir color) y carrera 3D por el espacio.
import * as THREE from '../vendor/three/three.module.js';
import { el, backBtn } from '../core/ui.js';
import { go } from '../core/router.js';
import { say, sfx } from '../core/audio.js';
import * as save from '../core/save.js';
import { createAtlas } from '../blocks/textures.js';
import { createSky } from '../race/sky.js';
import { createRobot, COLORS, colorCss } from '../race/robot.js';
import { buildTrack, COURSES } from '../race/track.js';
import { createRunner } from '../race/runner.js';
import { RaceInput } from '../race/input.js';
import { Particles, SpeedLines } from '../race/fx.js';

const COURSE = 'test';
const FOG = 0x1a1445;
const PLAY_SVG = '<svg viewBox="0 0 64 64" width="72" height="72" style="pointer-events:none"><path d="M22 12 54 32 22 52Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>';

export function mount(root) {
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#070a26;touch-action:none';
  const host = el('div', { style: 'position:absolute;inset:0;touch-action:none' });
  const fade = el('div', { style: 'position:absolute;inset:0;background:#070a26;opacity:0;transition:opacity .3s;pointer-events:none;z-index:20' });
  root.append(host, fade, backBtn(() => go('island')));

  const oldCM = THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled = false;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
  catch { THREE.ColorManagement.enabled = oldCM; host.append(el('div', { className: 'start', textContent: '🚀' })); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a26);
  scene.fog = new THREE.Fog(FOG, 48, 150);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 1600); scene.add(camera);
  scene.add(new THREE.AmbientLight(0xffffff, 1.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(-3, 6, 4); scene.add(sun);
  const sky = createSky(THREE); scene.add(sky.group);
  const atlas = createAtlas();
  const fx = new Particles(THREE, scene), lines = new SpeedLines(THREE, camera);

  const rs = save.get(); if (!rs.robot || typeof rs.robot.color !== 'number') rs.robot = { color: COLORS[1].hex };
  const robot = createRobot(THREE, rs.robot.color); scene.add(robot.root);

  // Sombra bajo el robot y burbuja
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.62, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .4, depthWrite: false, fog: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 2; shadow.visible = false; scene.add(shadow);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), new THREE.MeshBasicMaterial({ color: 0xaee9ff, transparent: true, opacity: .3, depthWrite: false, fog: false }));
  const shine = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, fog: false }));
  shine.position.set(-.5, .55, -.55); bubble.add(shine); bubble.visible = false; bubble.renderOrder = 6; scene.add(bubble);

  // Plataforma del garaje
  const garage = new THREE.Group(); scene.add(garage);
  const gm = [new THREE.MeshLambertMaterial({ color: 0x2c3a78 }), new THREE.MeshBasicMaterial({ color: 0x45e6ff }), new THREE.MeshLambertMaterial({ color: 0x4558a8 })];
  const gg = [new THREE.CylinderGeometry(1.9, 1.7, .35, 40), new THREE.TorusGeometry(1.88, .07, 8, 48), new THREE.CylinderGeometry(1.55, 1.55, .04, 40)];
  const plat = new THREE.Mesh(gg[0], gm[0]); plat.position.y = -.18;
  const ringM = new THREE.Mesh(gg[1], gm[1]); ringM.rotation.x = Math.PI / 2; ringM.position.y = -.02;
  const disc = new THREE.Mesh(gg[2], gm[2]); disc.position.y = .005;
  garage.add(plat, ringM, disc);

  // ---- Estado ----
  let mode = 'garage', track = null, runner = null, input = null, dead = false, raf = 0, last = performance.now(), time = 0, spinT = 0, garageYaw = Math.PI, aspect = 1.4, timer = 0;
  const stats = window.__wvStats = { fps: 0, drawCalls: 0, triangles: 0 };

  // ---- Interfaz del garaje ----
  const ui = el('div', { style: 'position:absolute;inset:0;pointer-events:none;z-index:6' });
  const swatches = COLORS.map(c => {
    const b = el('button', { ariaLabel: c.id });
    b.style.cssText = `width:96px;height:96px;min-width:96px;border-radius:50%;border:6px solid #fff;padding:0;cursor:pointer;background:${colorCss(c.hex)};box-shadow:0 7px 0 rgba(0,0,0,.35),0 10px 18px rgba(0,0,0,.35);font-size:52px;color:#fff;text-shadow:0 2px 4px rgba(0,0,0,.5);font-family:inherit;transition:transform .15s;pointer-events:auto;touch-action:manipulation`;
    b.addEventListener('pointerup', () => pick(c, b));
    return b;
  });
  const row = el('div', { style: 'position:absolute;left:0;right:0;bottom:max(28px,env(safe-area-inset-bottom));display:flex;gap:20px;justify-content:center;pointer-events:none' }, ...swatches);
  const play = el('button', { ariaLabel: 'Jugar', innerHTML: PLAY_SVG });
  play.style.cssText = 'position:absolute;width:132px;height:132px;border-radius:50%;border:7px solid #fff;padding:0;cursor:pointer;background:linear-gradient(#5be07a,#2fb457);box-shadow:0 9px 0 #1f8a40,0 14px 24px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:manipulation;animation:wvpulse 1.6s ease-in-out infinite';
  play.addEventListener('pointerup', () => { sfx('ok'); say('¡Vamos!'); startRun(); });
  const css = el('style', { textContent: '@keyframes wvpulse{50%{transform:scale(1.08)}}.wv-play{right:7vw;top:50%;margin-top:-66px}@media (orientation:portrait){.wv-play{left:50%;margin-left:-66px;top:auto;margin-top:0;bottom:160px}}' });
  play.className = 'wv-play'; ui.append(css, row, play);
  root.append(ui);
  function paintSel() { COLORS.forEach((c, i) => { const on = c.hex === robot.color; swatches[i].style.transform = on ? 'scale(1.2)' : ''; swatches[i].textContent = on ? '✓' : ''; swatches[i].style.zIndex = on ? 2 : 1; }); }
  function pick(c) {
    robot.setColor(c.hex); save.update(s => { s.robot = { color: c.hex }; }); paintSel(); sfx('pop'); say(c.id); spinT = .9;
  }
  paintSel();

  // ---- HUD y pantalla final ----
  const hud = el('div', { style: 'position:absolute;top:18px;left:50%;transform:translateX(-50%);padding:6px 26px;border-radius:44px;background:rgba(20,16,60,.55);border:4px solid rgba(255,255,255,.85);color:#fff;font:900 52px/1.1 system-ui,sans-serif;display:none;align-items:center;gap:12px;z-index:6;pointer-events:none;text-shadow:0 3px 0 rgba(0,0,0,.35)' });
  const hudN = el('span', { textContent: '0' }); hud.append(el('span', { textContent: '⭐', style: 'font-size:56px' }), hudN); root.append(hud);
  const end = el('div', { style: 'position:absolute;inset:0;display:none;justify-content:center;z-index:12;align-items:flex-end;padding-bottom:max(30px,env(safe-area-inset-bottom))' });
  const card = el('div', { style: 'padding:28px 40px;border-radius:48px;background:rgba(255,255,255,.93);box-shadow:0 14px 40px rgba(0,0,0,.45);display:flex;flex-direction:column;align-items:center;gap:20px;animation:wvpop .5s cubic-bezier(.3,1.6,.5,1)' });
  const endStar = el('div', { style: 'display:flex;align-items:center;gap:14px;font:900 80px/1 system-ui,sans-serif;color:#1b2145' });
  const endBtns = el('div', { style: 'display:flex;gap:40px' });
  const mkBtn = (icon, label, fn, bg) => { const b = el('button', { ariaLabel: label, textContent: icon }); b.style.cssText = `width:120px;height:120px;border-radius:50%;border:6px solid #fff;font-size:62px;padding:0;cursor:pointer;background:${bg};box-shadow:0 8px 0 rgba(0,0,0,.25),0 12px 20px rgba(0,0,0,.3);font-family:inherit;touch-action:manipulation`; b.addEventListener('pointerup', () => { sfx('tap'); fn(); }); return b; };
  endBtns.append(mkBtn('🔄', 'Otra vez', () => replay(), 'linear-gradient(#ffe27a,#ffbf3f)'), mkBtn('🔧', 'Garaje', () => toGarage(), 'linear-gradient(#9ad7ff,#58a8f0)'));
  card.append(endStar, endBtns); end.append(el('style', { textContent: '@keyframes wvpop{from{transform:scale(.3);opacity:0}}' }), card); root.append(end);

  // ---- Cambios de modo (con fundido corto) ----
  const swap = (fn) => { fade.style.opacity = 1; timer = setTimeout(() => { fn(); fade.style.opacity = 0; }, 330); };
  function startRun() {
    if (mode !== 'garage') return; mode = 'switching';
    swap(() => {
      if (!track) track = buildTrack(THREE, COURSES[COURSE], atlas, scene);
      track.group.visible = true; garage.visible = false; ui.style.display = 'none'; root.querySelector('.corner.tl').style.display = '';
      robot.root.rotation.y = 0; robot.root.scale.setScalar(.9);
      input = new RaceInput(host);
      runner = createRunner(THREE, { camera, robot, track, fx, lines, input, shadow, bubble, sfx, say, on: { onStar: n => { hudN.textContent = n; hud.animate?.([{ transform: 'translateX(-50%) scale(1.25)' }, { transform: 'translateX(-50%) scale(1)' }], 220); }, onFinish: showEnd } });
      runner.setAspect(aspect); hudN.textContent = '0'; hud.style.display = 'flex'; end.style.display = 'none'; mode = 'run';
    });
  }
  function showEnd(n) {
    const tot = track.stars.length, best = save.get().race?.stars?.[COURSE] || 0, rec = n > best;
    save.update(s => { s.race = { ...(s.race || {}), stars: { ...(s.race?.stars || {}), [COURSE]: Math.max(best, n) } }; });
    endStar.replaceChildren(el('span', { textContent: '⭐' }), el('span', { textContent: `${n}/${tot}` }), ...(rec && n > 0 ? [el('span', { textContent: '🏆', style: 'font-size:70px' })] : []));
    hud.style.display = 'none'; end.style.display = 'flex'; mode = 'end';
  }
  function replay() { if (mode !== 'end') return; mode = 'switching'; swap(() => { end.style.display = 'none'; hud.style.display = 'flex'; hudN.textContent = '0'; runner.reset(); mode = 'run'; }); }
  function toGarage() {
    if (mode !== 'end') return; mode = 'switching';
    swap(() => {
      input.dispose(); input = null; runner = null; track.group.visible = false; end.style.display = 'none'; hud.style.display = 'none'; shadow.visible = false; bubble.visible = false;
      garage.visible = true; ui.style.display = ''; robot.root.position.set(0, 0, 0); robot.root.scale.setScalar(1.25); mode = 'garage'; layout();
    });
  }

  // ---- Tamaño y cámara del garaje ----
  function layout() { // en vertical el robot queda más pequeño y alejado
    camera.fov = aspect < 1 ? 52 : 40; camera.updateProjectionMatrix();
  }
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false); aspect = w / h; camera.aspect = aspect; layout(); runner?.setAspect(aspect);
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize);
  robot.root.scale.setScalar(1.25); resize();

  window.__wvRace = {
    get mode() { return mode; }, get state() { return mode === 'run' || mode === 'end' ? runner?.S.state : mode; }, get runner() { return runner; }, get track() { return track; }, robot,
    get pos() { return { x: robot.root.position.x, y: robot.root.position.y, z: robot.root.position.z }; },
    get d() { return runner?.S.d; }, get speed() { return runner?.S.speed; }, get stars() { return runner?.S.stars; }, get falls() { return runner?.S.fallsTotal; }, get bridges() { return runner?.S.bridges; },
    get grounded() { return runner?.S.grounded; }, get cp() { return runner?.S.cp; },
    start: () => startRun(), teleport: (d, x, y) => runner?.teleport(d, x, y), jump: () => input?.press(), pick: i => pick(COLORS[i]),
  };

  let acc = 0, frames = 0;
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    if (mode === 'run' || mode === 'end') runner.update(dt);
    else {
      // Garaje: el robot gira despacio sobre la plataforma; al elegir un color da una vuelta contento
      if (spinT > 0) { spinT -= dt; robot.update(dt, 'spin', 0, 0); robot.root.rotation.y += garageYaw; }
      else { garageYaw += dt * .6; robot.update(dt, 'idle'); robot.root.rotation.y = garageYaw; }
      robot.root.position.set(0, 0, 0);
      const far = aspect < 1 ? 9.4 : 7.4;
      camera.position.set(Math.sin(time * .3) * .35, 2.3, far); camera.lookAt(0, aspect < 1 ? .2 : 1.3, 0);
      shadow.visible = false;
    }
    sky.update(camera, time);
    renderer.render(scene, camera);
    acc += dt; frames++;
    if (acc >= .5) { stats.fps = Math.round(frames / acc); stats.drawCalls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; acc = 0; frames = 0; }
  }
  raf = requestAnimationFrame(frame);
  setTimeout(() => { if (!dead && mode === 'garage') say('Elige tu color'); }, 500);

  return () => {
    dead = true; cancelAnimationFrame(raf); clearTimeout(timer); save.saveNow(); try { speechSynthesis?.cancel(); } catch {}
    ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize);
    input?.dispose(); track?.dispose(); robot.dispose(); sky.dispose(); fx.dispose(); lines.dispose();
    for (const o of [shadow, bubble, shine]) { o.geometry.dispose(); o.material.dispose(); }
    [...gg, ...gm, atlas].forEach(o => o.dispose());
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    THREE.ColorManagement.enabled = oldCM; delete window.__wvRace; delete window.__wvStats;
  };
}
