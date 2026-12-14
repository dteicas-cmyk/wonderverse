// El cohete: garaje del robotito (elegir color) y carrera 3D por el espacio.
import * as THREE from '../vendor/three/three.module.js';
import { el, backBtn, pointIdle } from '../core/ui.js';
import { go, watchGL } from '../core/router.js';
import { say, sfx } from '../core/audio.js';
import * as save from '../core/save.js';
import * as adapt from '../core/adapt.js';
import { MILESTONES, totalStars, has as hasReward, pending as pendingRewards, grant } from '../core/rewards.js';
import { createAtlas } from '../blocks/textures.js';
import { createSky } from '../race/sky.js';
import { THEMES, PLANETS, friendSvg } from '../race/themes.js';
import { createFriend } from '../race/friend.js';
import { createRobot, COLORS, colorCss } from '../race/robot.js';
import { buildTrack, COURSES } from '../race/track.js';
import { createRunner } from '../race/runner.js';
import { createRivals } from '../race/rivals.js';
import { RaceInput } from '../race/input.js';
import { Particles, SpeedLines } from '../race/fx.js';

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
  const stopGL = watchGL(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a26);
  scene.fog = new THREE.Fog(FOG, 48, 150);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 1600); scene.add(camera);
  scene.add(new THREE.AmbientLight(0xffffff, 1.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(-3, 6, 4); scene.add(sun);
  let sky = createSky(THREE); scene.add(sky.group);
  const applyTheme = (id) => { // fondo, niebla y cielo del planeta (o del garaje con id = 'test')
    const th = THEMES[id] || THEMES.test; scene.background.setHex(th.bg); scene.fog.color.setHex(th.fog[0]); scene.fog.near = th.fog[1]; scene.fog.far = th.fog[2];
    scene.remove(sky.group); sky.dispose(); sky = createSky(THREE, th.sky); scene.add(sky.group);
  };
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
  let mode = 'garage', COURSE = 'cheese', sel = PLANETS[0], friend = null, track = null, runner = null, rivals = null, input = null, dead = false, raf = 0, last = performance.now(), time = 0, spinT = 0, garageYaw = Math.PI, aspect = 1.4, timer = 0;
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
  play.addEventListener('pointerup', () => { sfx('ok'); say('¡Vamos!', { icons: ['🚀'], duration: 1200, line: ['robotito', 'vamos'] }); startRun(); });
  const css = el('style', { textContent: '@keyframes wvpulse{50%{transform:scale(1.08)}}.wv-play{right:7vw;top:50%;margin-top:-66px}@media (orientation:portrait){.wv-play{left:50%;margin-left:-66px;top:auto;margin-top:0;bottom:160px}}' });
  play.className = 'wv-play';
  // Planetas: botones redondos con icono (sin texto). Bloqueados = silueta gris con candado. Amiguito rescatado y mejor marca junto al botón.
  const planetBtns = PLANETS.map(p => {
    const b = el('button', { ariaLabel: p.id }); b.className = 'wv-pl';
    b.style.cssText = `width:104px;height:104px;border-radius:50%;border:6px solid #fff;padding:0;cursor:pointer;background:${p.bg};font-size:58px;box-shadow:0 7px 0 rgba(0,0,0,.35),0 10px 18px rgba(0,0,0,.35);position:relative;pointer-events:auto;touch-action:manipulation;transition:transform .15s;font-family:inherit;${p.need ? 'filter:grayscale(1) brightness(.5);' : ''}`;
    b.textContent = p.icon;
    const lock = el('span', { textContent: '🔒', style: 'position:absolute;right:-6px;bottom:-6px;font-size:34px;filter:none;display:none' }); b.append(lock);
    const badge = el('div', { style: 'position:absolute;right:-16px;top:-16px;width:62px;height:62px;border-radius:50%;background:#fff;display:none;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,.35)', innerHTML: friendSvg(52, p.friend) });
    const pill = el('div', { style: 'height:34px;font:900 28px/34px system-ui,sans-serif;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.6);visibility:hidden' });
    b.append(badge);
    b.addEventListener('pointerup', () => pickPlanet(p, b));
    return { p, b, badge, pill, lock, wrap: el('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none' }, b, pill) };
  });
  const plCol = el('div', { className: 'wv-plcol', style: 'position:absolute;display:flex;gap:18px;pointer-events:none;z-index:7' }, ...planetBtns.map(o => o.wrap));
  css.textContent += '.wv-plcol{left:max(30px,4vw);top:50%;transform:translateY(-50%);flex-direction:column}@media (orientation:portrait){.wv-plcol{left:auto;right:24px;top:20px;transform:none;flex-direction:row}}';
  // Un planeta se abre al rescatar al amiguito del anterior. Los cerrados se ven grises ("¡Pronto!"), sin ningún aviso más.
  const isLocked = (p) => !!p.need && !save.get().race?.friends?.[p.need];
  function paintPlanets() {
    const r = save.get().race || {};
    planetBtns.forEach(({ p, b, badge, pill, lock }) => {
      const lk = isLocked(p); b.style.filter = lk ? 'grayscale(1) brightness(.5)' : ''; lock.style.display = lk ? '' : 'none';
      const on = p === sel; b.style.transform = on ? 'scale(1.14)' : ''; b.style.borderColor = on ? '#45e6ff' : '#fff'; b.style.zIndex = on ? 2 : 1;
      badge.style.display = r.friends?.[p.course] ? 'flex' : 'none';
      const n = r.stars?.[p.course] || 0; pill.textContent = n ? `⭐${n}` : ''; pill.style.visibility = n ? 'visible' : 'hidden';
    });
  }
  function pickPlanet(p, b) {
    if (mode !== 'garage') return;
    if (isLocked(p)) { sfx('try'); say('¡Pronto!', { icons: ['🔒', '⏳'], line: ['menta', 'pronto'] }); b.animate?.([{ transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0)' }], 260); return; }
    sel = p; COURSE = p.course; sfx('pop'); say(p.voice, { icons: [p.icon], duration: 1400 }); paintPlanets();
  }
  // Planeta recién abierto: salta contento con brillitos y la voz dice "¡Nuevo planeta!" (una sola vez por planeta)
  function announceNew() {
    const r = save.get().race || {}, p = PLANETS.find(q => q.need && !isLocked(q) && !r.seen?.[q.id]); if (mode !== 'garage') return;
    if (!p) return announceReward();
    timer = setTimeout(announceReward, 3800);
    save.update(s => { s.race = { ...(s.race || {}), seen: { ...(s.race?.seen || {}), [p.id]: true } }; });
    const o = planetBtns.find(q => q.p === p); sfx('ok'); say('¡Nuevo planeta!', { icons: ['🪐', '✨'], line: ['menta', 'nuevo-planeta'] });
    o.b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)', offset: .25 }, { transform: 'scale(.95) rotate(7deg)', offset: .5 }, { transform: 'scale(1.25) rotate(-4deg)', offset: .75 }, { transform: 'scale(1)' }], { duration: 1100, iterations: 2 });
    const rc = o.b.getBoundingClientRect(), root0 = root.getBoundingClientRect();
    for (let i = 0; i < 10; i++) { const sp = el('div', { textContent: ['✨', '⭐', '💫'][i % 3], style: `position:absolute;left:${rc.left - root0.left + rc.width / 2}px;top:${rc.top - root0.top + rc.height / 2}px;font-size:34px;pointer-events:none;z-index:9` }); root.append(sp); const a = i / 10 * 6.283; sp.animate?.([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * 110}px),calc(-50% + ${Math.sin(a) * 110}px)) scale(1.2)`, opacity: 0 }], { duration: 1200, easing: 'ease-out' }); setTimeout(() => sp.remove(), 1250); }
  }
  // Camino de premios: ⭐ y cuatro regalos con su número de estrellas; la barra se llena con el total. Sin texto.
  const pathBar = el('div', { style: 'position:absolute;left:40px;right:40px;top:40px;height:16px;border-radius:8px;background:rgba(255,255,255,.28)' });
  const pathFill = el('div', { style: 'height:100%;width:0;border-radius:8px;background:linear-gradient(90deg,#ffe27a,#ffb02e);transition:width .6s' }); pathBar.append(pathFill);
  const nodes = [{ at: 0, icon: '⭐' }, ...MILESTONES].map((m, i) => {
    const ic = el('div', { textContent: m.icon, style: 'width:80px;height:80px;border-radius:50%;border:5px solid #fff;background:#46508f;display:flex;align-items:center;justify-content:center;font-size:44px;box-shadow:0 5px 0 rgba(0,0,0,.35);position:relative;z-index:1' });
    const num = el('div', { style: 'font:900 26px/1 system-ui,sans-serif;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.6);height:28px' });
    return { m, ic, num, wrap: el('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:6px;position:relative;z-index:1' }, ic, num) };
  });
  const pathRow = el('div', { style: 'position:relative;display:flex;justify-content:space-between;width:100%' }, ...nodes.map(n => n.wrap));
  const pathBox = el('div', { className: 'wv-path', style: 'position:absolute;pointer-events:none;z-index:5;display:flex;flex-direction:column;align-items:center' }, el('div', { style: 'position:relative;width:100%' }, pathBar, pathRow));
  css.textContent += '.wv-path{left:50%;top:14px;width:min(540px,52vw);transform:translateX(-50%)}@media (orientation:portrait){.wv-path{top:200px;width:min(560px,80vw)}}';
  function paintPath() {
    const t = totalStars(); let k = 0; for (const m of MILESTONES) if (t >= m.at) k++;
    const prev = k ? MILESTONES[k - 1].at : 0, frac = k >= MILESTONES.length ? 1 : (t - prev) / (MILESTONES[k].at - prev);
    pathFill.style.width = Math.min(100, ((k + Math.max(0, frac)) / MILESTONES.length) * 100) + '%';
    nodes.forEach(({ m, ic, num }, i) => {
      const got = i === 0 || hasReward(m.id), reached = i === 0 || t >= m.at;
      ic.style.background = got ? 'linear-gradient(#fff3b0,#ffc93f)' : '#46508f'; ic.style.borderColor = got ? '#fff' : 'rgba(255,255,255,.6)';
      ic.style.filter = reached ? '' : 'grayscale(1) brightness(.75)'; ic.style.opacity = reached ? 1 : .8;
      num.textContent = i === 0 ? String(t) : String(m.at);
    });
  }
  // Regalo nuevo: icono grande con brillitos, "¡Un regalo!" y luego el nombre. Se da una sola vez; sin azar.
  function announceReward() {
    const m = pendingRewards()[0]; if (!m || mode !== 'garage') return;
    grant(m); paintPath(); sfx('party'); say('¡Un regalo!', { icons: ['🎁'], line: ['menta', 'regalo'] });
    const big = el('div', { textContent: m.icon, style: 'position:absolute;left:50%;top:46%;width:200px;height:200px;margin:-100px 0 0 -100px;border-radius:50%;border:8px solid #fff;background:linear-gradient(#fff3b0,#ffc93f);display:flex;align-items:center;justify-content:center;font-size:110px;z-index:15;pointer-events:none;box-shadow:0 12px 30px rgba(0,0,0,.45)' });
    big.animate?.([{ transform: 'scale(.2) rotate(-20deg)', opacity: 0 }, { transform: 'scale(1.25) rotate(8deg)', opacity: 1, offset: .35 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 700, easing: 'ease-out', fill: 'forwards' });
    root.append(big);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, sp = el('div', { textContent: ['✨', '⭐', '💫'][i % 3], style: 'position:absolute;left:50%;top:46%;font-size:38px;z-index:16;pointer-events:none' }); sp.animate?.([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 240 - 20}px,${Math.sin(a) * 200 - 20}px) scale(1.2)`, opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' }); root.append(sp); setTimeout(() => sp.remove(), 1400); }
    setTimeout(() => { if (!dead) say(m.voice, { icons: [m.icon, '✨'] }); }, 1500);
    setTimeout(() => { big.animate?.([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 400, fill: 'forwards' }); setTimeout(() => big.remove(), 450); }, 3300);
    timer = setTimeout(announceReward, 4200);
  }
  ui.append(pathBox);
  ui.append(css, row, play, plCol);
  root.append(ui);
  const SHAPES = ['●', '▲', '■', '★', '◆', '♥'];
  function paintSel() { const cb = document.documentElement.classList.contains('cb'); COLORS.forEach((c, i) => { const on = c.hex === robot.color; swatches[i].style.transform = on ? 'scale(1.2)' : ''; swatches[i].textContent = (cb ? SHAPES[i] : '') + (on ? '✓' : ''); swatches[i].style.zIndex = on ? 2 : 1; }); }
  function pick(c) {
    robot.setColor(c.hex); save.update(s => { s.robot = { color: c.hex }; }); paintSel(); sfx('pop'); say(c.id, { line: ['robotito', 'color'] }); spinT = .9;
  }
  paintSel(); paintPlanets(); paintPath();

  // ---- HUD y pantalla final ----
  const hud = el('div', { style: 'position:absolute;top:18px;left:50%;transform:translateX(-50%);padding:6px 26px;border-radius:44px;background:rgba(20,16,60,.55);border:4px solid rgba(255,255,255,.85);color:#fff;font:900 52px/1.1 system-ui,sans-serif;display:none;align-items:center;gap:12px;z-index:6;pointer-events:none;text-shadow:0 3px 0 rgba(0,0,0,.35)' });
  const hudN = el('span', { textContent: '0' }); hud.append(el('span', { textContent: '⭐', style: 'font-size:56px' }), hudN); root.append(hud);
  const end = el('div', { style: 'position:absolute;inset:0;display:none;justify-content:center;z-index:12;align-items:flex-end;padding-bottom:max(30px,env(safe-area-inset-bottom))' });
  const card = el('div', { style: 'padding:28px 40px;border-radius:48px;background:rgba(255,255,255,.93);box-shadow:0 14px 40px rgba(0,0,0,.45);display:flex;flex-direction:column;align-items:center;gap:20px;animation:wvpop .5s cubic-bezier(.3,1.6,.5,1)' });
  const endStar = el('div', { style: 'display:flex;align-items:center;gap:14px;font:900 80px/1 system-ui,sans-serif;color:#1b2145' });
  const endBtns = el('div', { style: 'display:flex;gap:40px' });
  const mkBtn = (icon, label, fn, bg) => { const b = el('button', { ariaLabel: label, textContent: icon }); b.style.cssText = `width:120px;height:120px;border-radius:50%;border:6px solid #fff;font-size:62px;padding:0;cursor:pointer;background:${bg};box-shadow:0 8px 0 rgba(0,0,0,.25),0 12px 20px rgba(0,0,0,.3);font-family:inherit;touch-action:manipulation`; b.addEventListener('pointerup', () => { sfx('tap'); fn(); }); return b; };
  endBtns.append(mkBtn('🔄', 'Otra vez', () => replay(), 'linear-gradient(#ffe27a,#ffbf3f)'), mkBtn('🔧', 'Garaje', () => toGarage(), 'linear-gradient(#9ad7ff,#58a8f0)'));
  const podium = el('div', { style: 'display:flex;gap:26px;align-items:flex-end;justify-content:center;min-height:96px' });
  card.append(endStar, podium, endBtns); end.append(el('style', { textContent: '@keyframes wvpop{from{transform:scale(.3);opacity:0}}' }), card); root.append(end);

  // ---- Cambios de modo (con fundido corto) ----
  const swap = (fn) => { fade.style.opacity = 1; timer = setTimeout(() => { fn(); fade.style.opacity = 0; }, 330); };
  function startRun() {
    if (mode !== 'garage') return; mode = 'switching';
    swap(() => {
      applyTheme(COURSES[COURSE].theme || 'test');
      track = buildTrack(THREE, COURSES[COURSE], atlas, scene, { easy: !!save.get().settings.easy });
      if (track.friend) { friend = createFriend(THREE, sel.friend); friend.root.position.set(track.friend.x, track.friend.y, -track.friend.d); friend.root.scale.setScalar(1.15); scene.add(friend.root); }
      track.group.visible = true; garage.visible = false; ui.style.display = 'none'; root.querySelector('.corner.tl').style.display = '';
      robot.root.rotation.y = 0; robot.root.scale.setScalar(.9);
      input = new RaceInput(host);
      runner = createRunner(THREE, { tune: adapt.raceTune, camera, robot, track, fx, lines, input, shadow, bubble, sfx, say, on: { onState: st => { if (st === 'ready') friend?.reset(); else if (st === 'finish' && friend) rescue(); }, onStar: n => { hudN.textContent = n; hud.animate?.([{ transform: 'translateX(-50%) scale(1.25)' }, { transform: 'translateX(-50%) scale(1)' }], 220); }, onFinish: showEnd } });
      runner.setAspect(aspect); rivals = createRivals(THREE, { scene, track, runner, fx, easy: !!save.get().settings.easy, playerColor: robot.color }); hudN.textContent = '0'; hud.style.display = 'flex'; end.style.display = 'none'; mode = 'run';
    });
  }
  function rescue() { // la meta explota la burbuja: el amiguito salta y da las gracias
    const first = !save.get().race?.friends?.[COURSE];
    friend.rescue(); sfx('pop'); const f = track.friend;
    fx.burst(f.x, f.y + .9, -f.d, 34, [0xbfeaff, 0xffffff, 0xff9ad0, 0xffe27a], 5, 1, 2);
    save.update(s => { s.race = { ...(s.race || {}), friends: { ...(s.race?.friends || {}), [COURSE]: true } }; });
    say(first ? '¡Me has rescatado! ¡Gracias!' : '¡Gracias!', { icons: [friendSvg(84, COURSE), '❤️'], duration: 3200, line: ['nina', 'gracias'] });
  }
  function showEnd(n) {
    const tot = track.stars.length, best = save.get().race?.stars?.[COURSE] || 0, rec = n > best;
    adapt.record('race', (runner?.S.fallsTotal || 0) <= 2); // la carrera adapta la dificultad (nunca quita estrellas)
    save.update(s => { s.race = { ...(s.race || {}), stars: { ...(s.race?.stars || {}), [COURSE]: Math.max(best, n) } }; });
    endStar.replaceChildren(el('span', { textContent: '⭐' }), el('span', { textContent: `${n}/${tot}` }), ...(rec && n > 0 ? [el('span', { textContent: '🏆', style: 'font-size:70px' })] : []), ...(friend ? [el('span', { innerHTML: friendSvg(84, COURSE), style: 'display:flex' })] : []));
    // Medallas para todos (solo celebración): el robotito de cada color con la suya; el del niño, un poco más grande y con borde dorado
    const medals = ['🥇', '🥈', '🥉', '🏅'];
    podium.replaceChildren(...(rivals ? rivals.rank() : []).map((e, k) => el('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:4px' },
      el('span', { textContent: medals[k] || '🏅', style: `font-size:${e.kind === 'me' ? 64 : 52}px;line-height:1` }),
      el('div', { style: `width:${e.kind === 'me' ? 64 : 48}px;height:${e.kind === 'me' ? 64 : 48}px;border-radius:50%;background:${colorCss(e.hex)};border:${e.kind === 'me' ? '6px solid #ffd23f' : '5px solid #fff'};box-shadow:0 4px 8px rgba(0,0,0,.3)` }))));
    if (friend) say('¡Lo has conseguido!', { icons: ['🎉', '⭐'], line: ['menta', 'conseguido'] });
    hud.style.display = 'none'; end.style.display = 'flex'; mode = 'end';
  }
  function replay() { if (mode !== 'end') return; mode = 'switching'; swap(() => { end.style.display = 'none'; hud.style.display = 'flex'; hudN.textContent = '0'; runner.reset(); rivals?.reset(); mode = 'run'; }); }
  function toGarage() {
    if (mode !== 'end') return; mode = 'switching';
    swap(() => {
      input.dispose(); input = null; runner = null; rivals?.dispose(); rivals = null; track.dispose(); track = null; if (friend) { scene.remove(friend.root); friend.dispose(); friend = null; } applyTheme('test'); paintPlanets(); paintPath(); end.style.display = 'none'; hud.style.display = 'none'; shadow.visible = false; bubble.visible = false;
      garage.visible = true; ui.style.display = ''; robot.root.position.set(0, 0, 0); robot.root.scale.setScalar(1.25); mode = 'garage'; layout(); timer = setTimeout(announceNew, 700);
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
    start: (id) => { if (id) { COURSE = id; sel = PLANETS.find(p => p.course === id) || sel; } startRun(); }, get friend() { return friend; }, get rivals() { return rivals; }, get input() { return input; }, teleport: (d, x, y) => runner?.teleport(d, x, y), jump: () => input?.press(), pick: i => pick(COLORS[i]),
  };

  let acc = 0, frames = 0;
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    if (mode === 'run' || mode === 'end') { runner.update(dt); rivals?.update(dt); friend?.update(dt); }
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
  const idleHand = pointIdle(() => (mode === 'garage' && play.isConnected ? play : null), { after: 6000, hand: true }); // sin voz: una manita pulsa el botón de jugar
  setTimeout(() => { if (!dead && mode === 'garage') say('¡Elige tu color!', { icons: ['🎨', '👇'], line: ['menta', 'elige-color'] }); }, 500);
  timer = setTimeout(announceNew, 1800);

  return () => {
    stopGL(); dead = true; idleHand.cancel(); cancelAnimationFrame(raf); clearTimeout(timer); save.saveNow(); try { speechSynthesis?.cancel(); } catch {}
    ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize);
    input?.dispose(); rivals?.dispose(); track?.dispose(); friend?.dispose(); robot.dispose(); sky.dispose(); fx.dispose(); lines.dispose();
    for (const o of [shadow, bubble, shine]) { o.geometry.dispose(); o.material.dispose(); }
    [...gg, ...gm, atlas].forEach(o => o.dispose());
    renderer.dispose(); if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); renderer.domElement.remove();
    THREE.ColorManagement.enabled = oldCM; delete window.__wvRace; delete window.__wvStats;
  };
}
