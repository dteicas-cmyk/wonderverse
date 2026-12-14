// Personaje propio del niño para la vista "desde fuera": explorador de cajas, dibujado con código (diseño propio).
// Pocas mallas (cuerpo+cabeza+mochila en una, cara, 2 brazos, 2 piernas, sombra) = 7 llamadas de dibujo. Mira hacia -Z.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';
import { SUITS } from './shopdata.js';

// Colores de camiseta y gorros que elige el niño (se guardan como posición en la lista).
export const SHIRTS = [0xe8453c, 0xff9a2e, 0xffd23f, 0x4cc65a, 0x2fbfb0, 0x3d8bff, 0x9a5cf0, 0xff7fb5];
export const HATS = [
  { id: 'none', icon: '🚫' }, { id: 'cap', icon: '🧢' }, { id: 'crown', icon: '👑' }, { id: 'beanie', icon: '🧶' }, { id: 'explorer', icon: '🤠' },
];
const SKIN0 = 0xf2c6a0, HAIR0 = 0x5a3a24, PANTS = 0x35508f, SHOE = 0x3b2e2a, PACK = 0xc98a4b;
const light = (c, k) => { const f = v => Math.min(255, Math.round(v * k)); return (f(c >> 16 & 255) << 16) | (f(c >> 8 & 255) << 8) | f(c & 255); };

function faceTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ff8fa3'; g.globalAlpha = .55; for (const x of [11, 53]) { g.beginPath(); g.ellipse(x, 40, 6, 4, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = '#2a1f1a'; for (const x of [21, 43]) { g.beginPath(); g.ellipse(x, 29, 4.6, 7, 0, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; for (const x of [22.8, 44.8]) { g.beginPath(); g.arc(x, 26, 1.9, 0, 7); g.fill(); }
  g.strokeStyle = '#2a1f1a'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(32, 40, 9, .25, Math.PI - .25); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; return t;
}

// Capas de la tienda: [color de fuera, color de forro, detalle]. Cuelgan de los hombros y se mecen con el paso.
const CAPES = { 'c-red': [0xd8302a, 0x8a1c18], 'c-black': [0x1a1a24, 0xb52420], 'c-blue': [0x1f6bff, 0x0c2a80], 'c-gold': [0xffc933, 0xb8860b] };
const HATX = ['h-hard', 'h-fire', 'h-shades', 'h-space', 'h-ninja', 'h-crown'];
function capeGeo(id) {
  const [c, lin] = CAPES[id], b = new Builder();
  b.box(-.3, .3, -.74, 0, 0, .02, lin); b.box(-.3, .3, -.74, 0, .02, .045, c);   // forro + tela
  b.box(-.34, .34, -.08, .02, -.02, .07, light(c, 1.12));                         // cuello
  if (id === 'c-blue') for (const [x0, x1, y0, y1] of [[.02, .12, -.26, -.1], [-.08, .06, -.4, -.24], [-.04, .06, -.54, -.38], [-.14, .0, -.68, -.52]]) b.box(x0, x1, y0, y1, .045, .06, 0xffe34a); // rayo
  if (id === 'c-red') { b.box(-.1, .1, -.4, -.22, .045, .06, 0xffd23f); b.box(-.04, .04, -.46, -.16, .045, .062, 0xffe27a); }                     // emblema
  if (id === 'c-gold') { b.box(-.3, .3, -.74, -.68, .045, .06, 0xfff0a0); b.box(-.3, -.26, -.74, 0, .045, .06, 0xfff0a0); b.box(.26, .3, -.74, 0, .045, .06, 0xfff0a0); }
  if (id === 'c-black') { b.box(-.3, -.26, -.74, 0, .045, .055, 0xb52420); b.box(.26, .3, -.74, 0, .045, .055, 0xb52420); }
  return b.build(THREE);
}

function bodyGeo(shirt, hat, HAIR = HAIR0, SKIN = SKIN0, suit = null, hx = '') {
  const b = new Builder(), sh = suit ? suit.shirt : shirt, sh2 = light(sh, 1.18), pack = suit?.pack ?? PACK;
  b.box(-.25, .25, .55, 1.1, -.14, .14, suit?.tee ?? sh);  // torso
  b.box(-.255, .255, .78, .88, -.145, .145, suit ? (suit.tee ?? sh) : sh2); // franja clara
  if (suit) suitDetail(b, suit);
  b.box(-.17, .17, .62, 1.0, .14, .29, pack);             // mochila
  b.box(-.17, .17, .86, 1.0, .14, .3, light(pack, .78));  // solapa
  if (suit === SUITS['s-astro']) { b.box(-.2, .2, .6, 1.04, .29, .36, 0xf6f8fb); b.box(-.1, .1, .66, .74, .36, .39, 0x3d8bff); }
  b.box(-.27, .27, 1.1, 1.62, -.27, .27, SKIN);           // cabeza
  b.box(-.28, .28, 1.2, 1.5, .2, .28, HAIR);              // pelo de atrás
  b.box(-.285, -.265, 1.35, 1.55, -.28, .28, HAIR); b.box(.265, .285, 1.35, 1.55, -.28, .28, HAIR); // patillas
  const hairTop = () => { b.box(-.28, .28, 1.5, 1.66, -.28, .28, HAIR); b.box(-.28, .1, 1.5, 1.6, -.29, -.2, HAIR); };
  if (hx) hatX(b, hx, hairTop);
  else if (hat === 0) hairTop(); // pelo y flequillo
  else if (hat === 1) { b.box(-.29, .29, 1.56, 1.76, -.29, .29, 0xe94b4b); b.box(-.27, .27, 1.56, 1.6, -.44, -.29, 0xb92f2f); }
  else if (hat === 2) { b.box(-.25, .25, 1.62, 1.74, -.25, .25, 0xffc83d); for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) b.box(x - .05, x + .05, 1.74, 1.9, z - .05, z + .05, 0xffd85e); b.box(-.05, .05, 1.74, 1.95, -.05, .05, 0xff6b6b); }
  else if (hat === 3) { b.box(-.3, .3, 1.56, 1.78, -.3, .3, 0x5aa9e6); b.box(-.31, .31, 1.56, 1.64, -.31, .31, 0xe8f3ff); b.box(-.08, .08, 1.78, 1.92, -.08, .08, 0xffffff); }
  else { b.box(-.52, .52, 1.6, 1.65, -.52, .52, 0xd9b26f); b.box(-.28, .28, 1.65, 1.84, -.28, .28, 0xcfa35f); b.box(-.285, .285, 1.65, 1.71, -.285, .285, 0x7a4a2a); }
  return b.build(THREE);
}
// Detalles de cada traje sobre el torso (delante y detrás).
function suitDetail(b, s) {
  if (s === SUITS['s-fire']) for (const [y0, y1] of [[.64, .72], [.9, .98]]) b.box(-.26, .26, y0, y1, -.15, .15, s.stripe);
  else if (s === SUITS['s-astro']) { b.box(-.14, .14, .74, 1.0, -.16, -.14, 0x9aa4b6); b.box(-.1, -.04, .9, .96, -.17, -.16, 0xe8453c); b.box(.04, .1, .9, .96, -.17, -.16, 0x3d8bff); b.box(-.1, .1, .78, .82, -.17, -.16, 0x3dd16a); b.box(-.26, .26, .56, .6, -.15, .15, 0x9aa4b6); }
  else if (s === SUITS['s-ninja']) { b.box(-.26, .26, .6, .7, -.15, .15, s.stripe); b.box(-.26, .26, .96, 1.08, -.15, .15, 0x2a2a38); b.box(-.05, .05, .6, .7, -.17, -.15, 0xb8b8c8); }
  else if (s === SUITS['s-builder']) { for (const x of [[-.26, -.09], [.09, .26]]) b.box(x[0], x[1], .55, 1.1, -.155, .155, s.shirt); b.box(-.26, .26, .66, .74, -.16, .16, s.stripe); }
  else if (s === SUITS['s-racer']) { for (const x of [-.12, .06]) b.box(x, x + .06, .55, 1.1, -.15, .15, s.stripe); b.box(-.26, .26, .56, .6, -.15, .15, s.stripe); }
}
// Sombreros de la tienda. Todos van sobre la cabeza (y 1.5..1.9).
function hatX(b, id, hairTop) {
  if (id === 'h-hard') { b.box(-.31, .31, 1.54, 1.78, -.31, .31, 0xffc21a); b.box(-.06, .06, 1.78, 1.86, -.28, .28, 0xe5a400); b.box(-.34, .34, 1.52, 1.58, -.5, -.3, 0xe5a400); b.box(-.1, .1, 1.6, 1.7, -.32, -.31, 0xfff3b0); }
  else if (id === 'h-fire') { b.box(-.31, .31, 1.54, 1.8, -.31, .31, 0xd8302a); b.box(-.4, .4, 1.5, 1.56, .2, .52, 0xb52420); b.box(-.34, .34, 1.52, 1.58, -.5, -.3, 0xb52420); b.box(-.1, .1, 1.62, 1.76, -.32, -.3, 0xffd23f); b.box(-.05, .05, 1.8, 1.9, -.2, .2, 0xb52420); }
  else if (id === 'h-shades') { hairTop(); b.box(.02, .17, 1.31, 1.45, -.31, -.28, 0x101018); b.box(-.17, -.02, 1.31, 1.45, -.31, -.28, 0x101018); b.box(-.02, .02, 1.38, 1.42, -.31, -.28, 0x101018); b.box(.045, .09, 1.39, 1.43, -.315, -.31, 0x9be8ff); b.box(-.09, -.045, 1.39, 1.43, -.315, -.31, 0x9be8ff); b.box(.17, .29, 1.38, 1.42, -.3, -.2, 0x101018); b.box(-.29, -.17, 1.38, 1.42, -.3, -.2, 0x101018); }
  else if (id === 'h-space') { b.box(-.33, .33, 1.06, 1.14, -.33, .33, 0xdfe4ec); b.box(-.33, .33, 1.06, 1.18, -.34, -.3, 0xaab3c2); b.box(-.3, .3, 1.7, 1.78, -.3, .3, 0xf2f4f8); b.box(-.34, -.3, 1.14, 1.72, -.34, .34, 0xe6eaf1); b.box(.3, .34, 1.14, 1.72, -.34, .34, 0xe6eaf1); b.box(-.3, .3, 1.14, 1.72, .3, .34, 0xe6eaf1); b.box(-.34, .34, 1.68, 1.74, -.34, .34, 0xdfe4ec); b.box(.2, .32, 1.78, 1.9, -.05, .05, 0xe8453c); b.box(.3, .38, 1.35, 1.5, -.1, .1, 0x3d8bff); }
  else if (id === 'h-ninja') { hairTop(); b.box(-.295, .295, 1.42, 1.54, -.295, .295, 0x1b1f3a); b.box(-.1, .1, 1.43, 1.53, -.31, -.29, 0xc8ccd8); b.box(-.06, .06, 1.45, 1.51, -.32, -.31, 0x8a93b0); b.box(.05, .2, 1.44, 1.52, .29, .42, 0x1b1f3a); b.box(.1, .26, 1.3, 1.4, .36, .46, 0x1b1f3a); b.box(-.2, -.05, 1.3, 1.4, .36, .46, 0x2a3060); }
  else if (id === 'h-crown') { b.box(-.28, .28, 1.58, 1.74, -.28, .28, 0xffcf2e); b.box(-.285, .285, 1.58, 1.63, -.285, .285, 0xb8860b); for (const [x, z] of [[-.2, -.2], [0, -.2], [.2, -.2], [-.2, .2], [0, .2], [.2, .2], [-.2, 0], [.2, 0]]) b.box(x - .05, x + .05, 1.74, 1.96, z - .05, z + .05, 0xffd84a); for (const [x, c] of [[-.2, 0xe8453c], [0, 0x38e8ff], [.2, 0x3dd16a]]) b.box(x - .04, x + .04, 1.64, 1.7, -.295, -.28, c); b.box(-.05, .05, 1.96, 2.04, -.05, .05, 0xff4d6d); }
}
function armGeo(shirt, SKIN = SKIN0, suit = null) {
  const b = new Builder(); b.box(-.08, .08, -.2, .05, -.09, .09, suit ? (suit.arm ?? suit.shirt) : shirt); b.box(-.075, .075, -.5, -.2, -.085, .085, suit?.glove ?? SKIN);
  if (suit === SUITS['s-fire']) b.box(-.085, .085, -.14, -.08, -.095, .095, suit.stripe);
  if (suit === SUITS['s-astro']) b.box(-.085, .085, -.24, -.18, -.095, .095, 0x3d8bff);
  return b.build(THREE);
}
function legGeo(PANTS_ = PANTS, suit = null) {
  const b = new Builder(); b.box(-.1, .1, -.42, 0, -.1, .1, suit?.pants ?? PANTS_); b.box(-.105, .105, -.55, -.42, -.13, .11, suit?.shoe ?? SHOE);
  if (suit && suit.stripe && suit !== SUITS['s-racer'] && suit !== SUITS['s-ninja']) b.box(-.105, .105, -.3, -.24, -.105, .105, suit.stripe);
  if (suit === SUITS['s-racer']) { b.box(.1, .108, -.42, 0, -.06, .06, suit.stripe); b.box(-.108, -.1, -.42, 0, -.06, .06, suit.stripe); }
  return b.build(THREE);
}

export function createAvatar(look = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mats = [], vm = new THREE.MeshBasicMaterial({ vertexColors: true }), tex = faceTexture();
  const fm = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .5 }), sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false });
  mats.push(vm, fm);
  const geos = { body: null, arm: null }; let legG = legGeo(look.pants);
  const E = () => new THREE.BufferGeometry(), bodyM = new THREE.Mesh(E(), vm), armL = new THREE.Mesh(E(), vm), armR = new THREE.Mesh(E(), vm), legL = new THREE.Mesh(legG, vm), legR = new THREE.Mesh(legG, vm);
  const faceG = new THREE.PlaneGeometry(.46, .46), face = new THREE.Mesh(faceG, fm); face.position.set(0, 1.36, -.2725); face.rotation.y = Math.PI;
  const blobG = new THREE.CircleGeometry(.42, 16), blob = new THREE.Mesh(blobG, sm); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1;
  armL.position.set(-.33, 1.06, 0); armR.position.set(.33, 1.06, 0); legL.position.set(-.12, .55, 0); legR.position.set(.12, .55, 0);
  // Capa de la tienda (cuelga de un pivote en los hombros) y cúpula de cristal del casco espacial (transparente, solo si se lleva)
  const capeP = new THREE.Group(), capeM = new THREE.Mesh(E(), vm); capeP.position.set(0, 1.08, .3); capeP.add(capeM); capeM.frustumCulled = false; capeP.visible = false;
  const glassG = new THREE.BoxGeometry(.74, .76, .74), glassM = new THREE.Mesh(glassG, new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: .26, depthWrite: false })); glassM.position.y = 1.4; glassM.visible = false; glassM.renderOrder = 2; glassM.frustumCulled = false;
  body.add(bodyM, face, armL, armR, legL, legR, capeP, glassM); root.add(blob);
  for (const m of [bodyM, armL, armR, legL, legR, face]) m.frustumCulled = false;
  const cur = { shirt: -1, hat: -1, hair: -1, skin: -1, suit: '', hx: '', cape: '' };
  function setLook(l) {
    const shirt = Math.max(0, Math.min(SHIRTS.length - 1, l.shirt | 0)), hat = Math.max(0, Math.min(HATS.length - 1, l.hat | 0));
    const hair = l.hairC ?? HAIR0, skin = l.skinC ?? SKIN0; // personajes de la aldea: pelo y piel propios (el niño usa los de siempre)
    const suitId = SUITS[l.suit] ? l.suit : '', hx = HATX.includes(l.hatX) ? l.hatX : '', cp = CAPES[l.cape] ? l.cape : ''; // tienda (V-7): se leen con cuidado, un guardado raro no rompe nada
    if (shirt === cur.shirt && hat === cur.hat && hair === cur.hair && skin === cur.skin && suitId === cur.suit && hx === cur.hx && cp === cur.cape) return;
    const suit = SUITS[suitId] || null;
    if (shirt !== cur.shirt || skin !== cur.skin || suitId !== cur.suit) { geos.arm?.dispose(); geos.arm = armGeo(SHIRTS[shirt], skin, suit); armL.geometry = armR.geometry = geos.arm; }
    if (suitId !== cur.suit) { legG.dispose(); legG = legGeo(look.pants, suit); legL.geometry = legR.geometry = legG; }
    if (cp !== cur.cape) { capeM.geometry.dispose(); capeM.geometry = cp ? capeGeo(cp) : E(); capeP.visible = !!cp; }
    glassM.visible = hx === 'h-space';
    geos.body?.dispose(); geos.body = bodyGeo(SHIRTS[shirt], hat, hair, skin, suit, hx); bodyM.geometry = geos.body;
    Object.assign(cur, { shirt, hat, hair, skin, suit: suitId, hx, cape: cp });
  }
  setLook(look);

  let bodyYaw = 0, phase = 0, time = 0, act = 0, faceT = 0, speedS = 0, opacity = 1;
  const ease = (v, t, k) => v + (t - v) * k;
  const api = {
    root, setLook, get bodyYaw() { return bodyYaw; },
    snap(yaw) { bodyYaw = yaw; },
    swing() { act = .38; faceT = 1.2; },
    // Hay que llamarlo cada fotograma. s: { x,y,z, speed (m/s), mx,mz (dirección de marcha en el mundo), camYaw, onGround, vy, wet, groundY, run, sit, face (hacia dónde mira) }
    update(dt, s) {
      time += dt; act = Math.max(0, act - dt); faceT = Math.max(0, faceT - dt);
      root.position.set(s.x, s.y, s.z);
      speedS = ease(speedS, s.speed, Math.min(1, dt * 12));
      const moving = speedS > .6;
      // Hacia dónde mira: hacia donde anda; al picar o poner, hacia donde mira la cámara.
      let target = bodyYaw;
      if (s.face != null) target = s.face; else if (faceT > 0) target = s.camYaw; else if (moving && Math.hypot(s.mx, s.mz) > .1) target = Math.atan2(-s.mx, -s.mz);
      let d = target - bodyYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); bodyYaw += d * Math.min(1, dt * 14);
      body.rotation.y = bodyYaw;
      const air = !s.onGround && !s.wet, k = Math.min(1, dt * 18);
      let aL = 0, aR = 0, lL = 0, lR = 0, bob = 0, lean = 0;
      if (air) { aL = aR = 2.6; lL = .55; lR = -.4; if (s.vy < -2) { aL = aR = 2.9; lL = lR = .25; } }
      else if (moving) {
        phase += dt * (3 + speedS * 1.55); const amp = Math.min(1.05, .35 + speedS / 7), w = Math.sin(phase) * amp;
        lL = w; lR = -w; aL = -w * .95; aR = w * .95; bob = Math.abs(Math.cos(phase)) * .04; lean = -Math.min(.14, speedS * .02);
      } else { bob = Math.sin(time * 2.3) * .016; aL = Math.sin(time * 1.7) * .06; aR = -aL; phase = 0; }
      if (s.sit) { aL = aR = 1.15; lL = lR = .95; bob = 0; lean = -.12; phase = 0; } // sentado en la moto: manos al manillar, piernas hacia delante
      if (s.wet) { bob = Math.sin(time * 3) * .05; aL = aR = 1.2 + Math.sin(time * 5) * .5; }
      if (s.wave) aR = 2.7 + Math.sin(time * 9) * .45; // saludo con la mano
      if (act > 0) aR = 2.5 * Math.sin((1 - act / .38) * Math.PI) - .3; // golpe: sube y baja
      armL.rotation.x = ease(armL.rotation.x, aL, k); armR.rotation.x = act > 0 ? aR : ease(armR.rotation.x, aR, k);
      legL.rotation.x = ease(legL.rotation.x, lL, k); legR.rotation.x = ease(legR.rotation.x, lR, k);
      body.position.y = bob; body.rotation.x = ease(body.rotation.x, lean, k);
      if (capeP.visible) { // la capa se echa hacia atrás con la velocidad y ondea; en el aire vuela
        const sw = air ? .55 + Math.sin(time * 9) * .06 : s.sit ? .45 : .07 + Math.min(.55, speedS * .055) + (moving ? Math.sin(phase * 1.6) * .07 : Math.sin(time * 1.6) * .025);
        capeP.rotation.x = ease(capeP.rotation.x, -sw, k); capeP.rotation.z = Math.sin(time * 5.3) * (moving ? .05 : .01);
      }
      blob.position.y = Math.min(0, s.groundY - s.y) + .03; blob.scale.setScalar(Math.max(.4, 1 - Math.max(0, s.y - s.groundY) * .12));
    },
    // 1 = normal; menos = se desvanece cuando la cámara está muy cerca; 0 = oculto.
    setOpacity(o) {
      if (o === opacity) return; opacity = o; root.visible = o > .02;
      glassM.material.opacity = .26 * o;
      for (const m of mats) { const t = o < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = o; m.depthWrite = !t; }
      blob.visible = o > .5;
    },
    dispose() { geos.body?.dispose(); geos.arm?.dispose(); faceG.dispose(); blobG.dispose(); capeM.geometry.dispose(); glassG.dispose(); glassM.material.dispose(); legG.dispose(); tex.dispose(); vm.dispose(); fm.dispose(); sm.dispose(); },
  };
  return api;
}
