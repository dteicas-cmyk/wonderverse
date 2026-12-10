// Personaje propio del niño para la vista "desde fuera": explorador de cajas, dibujado con código (diseño propio).
// Pocas mallas (cuerpo+cabeza+mochila en una, cara, 2 brazos, 2 piernas, sombra) = 7 llamadas de dibujo. Mira hacia -Z.
import * as THREE from '../vendor/three/three.module.js';
import { Builder } from '../race/geo.js';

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

function bodyGeo(shirt, hat, HAIR = HAIR0, SKIN = SKIN0) {
  const b = new Builder(), sh2 = light(shirt, 1.18);
  b.box(-.25, .25, .55, 1.1, -.14, .14, shirt);          // torso
  b.box(-.255, .255, .78, .88, -.145, .145, sh2);         // franja clara
  b.box(-.17, .17, .62, 1.0, .14, .29, PACK);             // mochila
  b.box(-.17, .17, .86, 1.0, .14, .3, light(PACK, .78));  // solapa
  b.box(-.27, .27, 1.1, 1.62, -.27, .27, SKIN);           // cabeza
  b.box(-.28, .28, 1.2, 1.5, .2, .28, HAIR);              // pelo de atrás
  b.box(-.285, -.265, 1.35, 1.55, -.28, .28, HAIR); b.box(.265, .285, 1.35, 1.55, -.28, .28, HAIR); // patillas
  if (hat === 0) { b.box(-.28, .28, 1.5, 1.66, -.28, .28, HAIR); b.box(-.28, .1, 1.5, 1.6, -.29, -.2, HAIR); } // pelo y flequillo
  else if (hat === 1) { b.box(-.29, .29, 1.56, 1.76, -.29, .29, 0xe94b4b); b.box(-.27, .27, 1.56, 1.6, -.44, -.29, 0xb92f2f); }
  else if (hat === 2) { b.box(-.25, .25, 1.62, 1.74, -.25, .25, 0xffc83d); for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) b.box(x - .05, x + .05, 1.74, 1.9, z - .05, z + .05, 0xffd85e); b.box(-.05, .05, 1.74, 1.95, -.05, .05, 0xff6b6b); }
  else if (hat === 3) { b.box(-.3, .3, 1.56, 1.78, -.3, .3, 0x5aa9e6); b.box(-.31, .31, 1.56, 1.64, -.31, .31, 0xe8f3ff); b.box(-.08, .08, 1.78, 1.92, -.08, .08, 0xffffff); }
  else { b.box(-.52, .52, 1.6, 1.65, -.52, .52, 0xd9b26f); b.box(-.28, .28, 1.65, 1.84, -.28, .28, 0xcfa35f); b.box(-.285, .285, 1.65, 1.71, -.285, .285, 0x7a4a2a); }
  return b.build(THREE);
}
function armGeo(shirt, SKIN = SKIN0) { const b = new Builder(); b.box(-.08, .08, -.2, .05, -.09, .09, shirt); b.box(-.075, .075, -.5, -.2, -.085, .085, SKIN); return b.build(THREE); }
function legGeo(PANTS_ = PANTS) { const b = new Builder(); b.box(-.1, .1, -.42, 0, -.1, .1, PANTS_); b.box(-.105, .105, -.55, -.42, -.13, .11, SHOE); return b.build(THREE); }

export function createAvatar(look = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mats = [], vm = new THREE.MeshBasicMaterial({ vertexColors: true }), tex = faceTexture();
  const fm = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .5 }), sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false });
  mats.push(vm, fm);
  const geos = { body: null, arm: null }, legG = legGeo(look.pants);
  const E = () => new THREE.BufferGeometry(), bodyM = new THREE.Mesh(E(), vm), armL = new THREE.Mesh(E(), vm), armR = new THREE.Mesh(E(), vm), legL = new THREE.Mesh(legG, vm), legR = new THREE.Mesh(legG, vm);
  const faceG = new THREE.PlaneGeometry(.46, .46), face = new THREE.Mesh(faceG, fm); face.position.set(0, 1.36, -.2725); face.rotation.y = Math.PI;
  const blobG = new THREE.CircleGeometry(.42, 16), blob = new THREE.Mesh(blobG, sm); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1;
  armL.position.set(-.33, 1.06, 0); armR.position.set(.33, 1.06, 0); legL.position.set(-.12, .55, 0); legR.position.set(.12, .55, 0);
  body.add(bodyM, face, armL, armR, legL, legR); root.add(blob);
  for (const m of [bodyM, armL, armR, legL, legR, face]) m.frustumCulled = false;
  const cur = { shirt: -1, hat: -1, hair: -1, skin: -1 };
  function setLook(l) {
    const shirt = Math.max(0, Math.min(SHIRTS.length - 1, l.shirt | 0)), hat = Math.max(0, Math.min(HATS.length - 1, l.hat | 0));
    const hair = l.hairC ?? HAIR0, skin = l.skinC ?? SKIN0; // personajes de la aldea: pelo y piel propios (el niño usa los de siempre)
    if (shirt === cur.shirt && hat === cur.hat && hair === cur.hair && skin === cur.skin) return;
    if (shirt !== cur.shirt || skin !== cur.skin) { geos.arm?.dispose(); geos.arm = armGeo(SHIRTS[shirt], skin); armL.geometry = armR.geometry = geos.arm; }
    geos.body?.dispose(); geos.body = bodyGeo(SHIRTS[shirt], hat, hair, skin); bodyM.geometry = geos.body;
    cur.shirt = shirt; cur.hat = hat; cur.hair = hair; cur.skin = skin;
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
      blob.position.y = Math.min(0, s.groundY - s.y) + .03; blob.scale.setScalar(Math.max(.4, 1 - Math.max(0, s.y - s.groundY) * .12));
    },
    // 1 = normal; menos = se desvanece cuando la cámara está muy cerca; 0 = oculto.
    setOpacity(o) {
      if (o === opacity) return; opacity = o; root.visible = o > .02;
      for (const m of mats) { const t = o < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = o; m.depthWrite = !t; }
      blob.visible = o > .5;
    },
    dispose() { geos.body?.dispose(); geos.arm?.dispose(); legG.dispose(); faceG.dispose(); blobG.dispose(); tex.dispose(); vm.dispose(); fm.dispose(); sm.dispose(); },
  };
  return api;
}
