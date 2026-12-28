// Zona de construcción: mundo de bloques en primera persona, grande y por trozos (ver docs/MUNDO.md).
// El mundo se genera y se dibuja poco a poco alrededor del jugador; cada cambio se guarda solo (blocks/store.js).
import * as THREE from '../vendor/three/three.module.js';
import { el, backBtn, saveBadge, edgeArrow } from '../core/ui.js';
import { go, watchGL } from '../core/router.js';
import { say, sfx, rotorHum } from '../core/audio.js';
import * as save from '../core/save.js';
import * as store from '../blocks/store.js';
import { H, B, LIMIT, CS } from '../blocks/world.js';
import { openWorld, WORLDS } from '../blocks/worlds.js';
import { createAtlas } from '../blocks/textures.js';
import { ChunkView } from '../blocks/mesher.js';
import { Player } from '../blocks/player.js';
import { Controls } from '../blocks/controls.js';
import { Edits, Particles, raycast, REACH, BLOCK_COLOR } from '../blocks/edit.js';
import { createHotbar, createUndo, icon as blockIcon } from '../blocks/hotbar.js';
import { createCollect } from '../blocks/collect.js';
import { createJobs } from '../blocks/jobsui.js';
import { createBots } from '../blocks/bots.js';
import { createFinds } from '../blocks/finds.js';
import { surface } from '../blocks/jobs.js';
import { createAvatar } from '../blocks/avatar.js';
import { createAvatarUI } from '../blocks/avatarui.js';
import { createMoto } from '../blocks/moto.js';
import { createJeep } from '../blocks/jeep.js';
import { createKart } from '../blocks/kart.js';
import { createBike } from '../blocks/bike.js';
import { createDigger } from '../blocks/digger.js';
import { createBus } from '../blocks/bus.js';
import { createTrain } from '../blocks/train.js';
import { createHeli } from '../blocks/heli.js';
import { createBoat } from '../blocks/boat.js';
import { createMap } from '../blocks/map.js';
import { createLife, PLACES } from '../blocks/life.js';
import { createRouteView } from '../blocks/route.js';
import { BOAT, CABIN, LOGPILE, MIRADOR, BRIDGE, FAIR, FARM, BIKEPARK, PLOT, MINE_DOOR, PARQUE } from '../blocks/city.js';
import { FREE as HOGAR_FREE, BY_SHOP as HOGAR_SHOP, NAME as HOGAR_NAME, baseOf, ITEM_OF, doorInfo } from '../blocks/hogar.js'; // la casa (V-12): puertas, cristales y muebles
import { createEvents } from '../blocks/events.js';
import { createFarm } from '../blocks/farm.js';
import { createStars } from '../blocks/stars.js';
import { createSecrets } from '../blocks/secrets.js';
import { createExplore } from '../blocks/explore.js';
import { createAlbum } from '../blocks/album.js';
import { createShop } from '../blocks/shop.js';
import { createRanks } from '../blocks/ranks.js';
import { createCompanion } from '../blocks/pets.js';
import { createGuide } from '../blocks/guide.js';
import { createMine, FOG_FAR, FOG_NEAR } from '../blocks/mine.js';
import { createMineDoor } from '../blocks/minedoor.js';
import { createRailNet } from '../blocks/railnet.js';
import { createRailRide } from '../blocks/railride.js';
import { createRailItems } from '../blocks/railitems.js';
import { MINE as MINEGEN } from '../blocks/minegen.js';
import { createPrizes } from '../blocks/prizes.js';
import { createBuilds } from '../blocks/builds.js';
import { createFair } from '../blocks/fair.js';
import { createOficios, SITES as OFI } from '../blocks/oficios.js';
import { createPlan } from '../blocks/plan.js';

// Bloque elegido para poner; la barra de bloques lo cambia con setSelected. Orden de la barra y nombre que dice la voz.
const BASE_BAR = [B.GRASS, B.DIRT, B.STONE, B.LOG, B.PLANK, B.BRICK, B.HUECO, B.GLASS, B.SAND, B.LEAVES, B.FLOWER, B.LIGHT, B.WATER];
let BAR = BASE_BAR; // se le suman los bloques especiales desbloqueados en el jardín
const VOICE = { [B.GRASS]: 'hierba', [B.DIRT]: 'tierra', [B.STONE]: 'piedra', [B.LOG]: 'tronco', [B.PLANK]: 'madera', [B.BRICK]: 'ladrillo', [B.GLASS]: 'cristal', [B.SAND]: 'arena', [B.LEAVES]: 'hojas', [B.FLOWER]: 'flores', [B.LIGHT]: 'luz', [B.WATER]: 'agua', [B.CANDY]: 'caramelo', [B.MUSH]: 'hongo', [B.PEARL]: 'nácar', [B.CRYSTAL]: 'cristal mágico', [B.TEJADO]: 'tejado', [B.BALDOSA]: 'baldosa', [B.FAROL]: 'farol', [B.QUESO]: 'queso', [B.HIELO]: 'hielo', [B.SETA]: 'seta', [B.NIEVE]: 'nieve', [B.ARENAROJA]: 'arena roja', [B.ARENISCA]: 'arenisca', [B.CACTUS]: 'cactus', [B.ABEDUL]: 'abedul', [B.AGUJAS]: 'agujas', [B.MUSGO]: 'musgo', [B.MUSGO2]: 'musgo morado', [B.TALLO]: 'tallo', [B.TAPA]: 'tapa', [B.PALMA]: 'palmera', [B.PALMAS]: 'palmas', [B.CONCHA]: 'concha', [B.CARBON]: 'carbón', [B.HIERRO]: 'hierro', [B.ORO]: 'oro', [B.GEMA]: 'gema azul', [B.ROSA]: 'cristal rosa', [B.ARCILLA]: 'arcilla', [B.LANA_ROJA]: 'lana roja', [B.LANA_NARANJA]: 'lana naranja', [B.LANA_AMARILLA]: 'lana amarilla', [B.LANA_VERDE]: 'lana verde', [B.LANA_AZUL]: 'lana azul', [B.LANA_MORADA]: 'lana morada', [B.LANA_ROSA]: 'lana rosa', [B.LANA_BLANCA]: 'lana blanca', [B.ASFALTO]: 'asfalto', [B.LINEA]: 'línea blanca', [B.ACERA]: 'acera', [B.OBSIDIANA]: 'obsidiana', [B.NEON]: 'neón', [B.MAGMA]: 'magma', [B.METAL]: 'metal', [B.PIEDRA_LADRILLO]: 'ladrillo de piedra', [B.COBRE]: 'cobre', [B.ESMERALDA]: 'esmeralda', [B.RAIL]: 'raíl', [B.RAIL_BOOST]: 'acelerador', [B.CART_ITEM]: 'vagoneta', [B.AMATISTA]: 'amatista', [B.RUBI]: 'rubí', [B.CRISTAL_MORADO]: 'cristal morado', [B.DIAMANTE]: 'diamante', [B.PIEDRA_LUNA]: 'piedra de luna', [B.SUELO_DIAMANTE]: 'suelo de diamante', [B.LAMPARA_LUNAR]: 'lámpara lunar', [B.RUBI_PULIDO]: 'rubí pulido', [B.BASALTO]: 'basalto', [B.GEODA]: 'geoda' };
let selected = B.PLANK, onSelected = null;
export const getSelected = () => selected;
export function setSelected(id) { if (id === B.FLOWER2) id = B.FLOWER; if (BAR.includes(id)) { selected = id; onSelected?.(); } }

const hex = c => '#' + c.toString(16).padStart(6, '0');
const shade = (c, k) => hex(((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k));
const HUD_ZOOM = .72; // tamaño de los botones del juego (1 = el tamaño original, grande)
const BTN = 'position:absolute;right:50px;width:108px;height:108px;border-radius:50%;border:5px solid rgba(255,255,255,.88);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s';
// Vista desde fuera: la cámara va detrás y un poco por encima del personaje, algo hacia un hombro (así la mira no tapa al personaje).
const CAM_DIST = 4, CAM_FAR = 12, FAR_VEH = 1.6, FINGER_REACH = 8, CAM_MOTO = 6.2, CAM_JEEP = 7.4, CAM_HELI = 10.2, CAM_BOAT = 7.2, CAM_DIGGER = 8.6, CAM_DIGGER_MINE = 5.6, CAM_BUS = 10.4, CAM_TREN = 11, CAM_KART = 6.6, CAM_BIKE = 5.6, SHOULDER = .5, CAM_PAD = .25; // en moto la cámara va más lejos y más alta
const GY_PLOT = 28; // altura (y) del punto al que apunta la flecha de la parcela
const CUBE = 'M32 8 54 20 54 44 32 56 10 44 10 20Z';

export function mount(root, params = {}) {
  const garden = params.mode === 'garden'; // jardín: mismo mundo de casa, pero se recoge en vez de construir
  // Mundo: el jardín usa el de casa; si no, el pedido, o el último en el que se estuvo (save.build.world); por defecto la ciudad.
  const worldId = garden ? 'home' : WORLDS[params.world] ? params.world : WORLDS[save.get().build?.world] ? save.get().build.world : 'city', def = WORLDS[worldId];
  if (!garden && worldId !== 'mine' && save.get().build?.world !== worldId) save.update(s => { s.build.world = worldId; });
  const HORIZON = def.sky.horizon, ZENITH = def.sky.zenith, R = def.radius;
  const ownedHome = () => { const o = save.get().life?.owned; return Array.isArray(o) ? o.filter(x => HOGAR_SHOP[x]).map(x => HOGAR_SHOP[x].base) : []; }; // muebles y cristales de color comprados en la tienda 🛋️
  BAR = [...BASE_BAR, ...(save.get().unlocked || []).filter(id => VOICE[id] && !BASE_BAR.includes(id)), ...HOGAR_FREE, ...ownedHome()];
  root.style.cssText = `position:absolute;inset:0;overflow:hidden;background:${hex(HORIZON)};touch-action:none`;
  const host = el('div', { style: 'position:absolute;inset:0;touch-action:none' });
  // Cortina: tapa la pantalla mientras se cargan los trozos cercanos y al volver del agua.
  const fade = el('div', { style: `position:absolute;inset:0;background:${hex(HORIZON)};opacity:1;transition:opacity .4s;pointer-events:none;z-index:8` });
  // Botones más pequeños (Diego, 2026-12-12: Ian está acostumbrado a juegos tipo Roblox). zoom encoge cada botón hacia su esquina,
  // con su tamaño y su distancia al borde, así que la colocación relativa se mantiene.
  host.className = 'wv-hud';
  const hudCss = el('style', { textContent: '.wv-hud>button,.wv-hud>.wv-bar,.wv-hud>.wv-undo{zoom:' + HUD_ZOOM + '}.wv-root-b>.corner{zoom:' + HUD_ZOOM + '}' });
  root.classList.add('wv-root-b');
  root.append(hudCss, host, fade, backBtn(() => go('island')));
  const badge = saveBadge(root); // disquete pequeñito al guardar (sin texto)
  const offSaved = store.onSaved(() => badge.flash());

  const oldCM = THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled = false; // colores "tal cual": más rápido y luz horneada predecible
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
  catch { THREE.ColorManagement.enabled = oldCM; offSaved(); host.append(el('div', { className: 'start', textContent: '🧱' })); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
  host.prepend(renderer.domElement);
  const stopGL = watchGL(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, def.dark ? FOG_NEAR : 20, def.dark ? FOG_FAR : R * CS - 4); // la niebla esconde el borde de lo cargado
  const camera = new THREE.PerspectiveCamera(70, 1, .1, 400);
  camera.rotation.order = 'YXZ';
  const atlas = createAtlas();
  const matO = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: .5 });
  const matT = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, depthWrite: false });

  // Cielo: cúpula con degradado (sigue a la cámara, sin niebla).
  const domeGeo = new THREE.SphereGeometry(300, 16, 10), dp = domeGeo.attributes.position, dc = [], c0 = new THREE.Color(HORIZON), c1 = new THREE.Color(ZENITH), tmp = new THREE.Color();
  for (let i = 0; i < dp.count; i++) { const t = Math.max(0, dp.getY(i) / 300); tmp.lerpColors(c0, c1, Math.pow(t, .6)); dc.push(tmp.r, tmp.g, tmp.b); }
  domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const dome = new THREE.Mesh(domeGeo, domeMat); dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);

  // Nubes: cajas blancas planas en una sola malla instanciada; dan la vuelta alrededor del jugador.
  const puffs = [];
  for (let i = 0; i < 9; i++) { const cx = (i * 97) % 240, cz = (i * 61) % 240; for (let k = 0; k < 3; k++) puffs.push({ i, cx, cz, dx: (k - 1) * 5, dz: (k % 2) * 3, sx: 7 + k * 2, sz: 5 + (k % 2) * 3, y: 52 + (i % 3) * 3 }); }
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cloudMat, puffs.length); clouds.frustumCulled = false; clouds.visible = !def.dark; scene.add(clouds);
  const dummy = new THREE.Object3D();

  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize); resize();

  // El mundo se abre de forma asíncrona (los cambios guardados están en IndexedDB); mientras, la cortina tapa.
  let alive = true, stopGame = null;
  openWorld(worldId).then(world => { if (alive) stopGame = start(world); }).catch(e => { console.warn('mundo', e); });

  function start(world) {
    const edits = new Edits(world);
    const view = new ChunkView(world, scene, matO, matT, R);
    // Dónde empieza: donde lo dejó (si el sitio es válido) o en la salida de la isla.
    const pos = def.resume === false ? null : save.get().worlds?.[worldId]?.pos; // la ciudad siempre empieza en la parcela
    const posOk = pos && [pos.x, pos.y, pos.z, pos.yaw, pos.pitch].every(Number.isFinite) && Math.abs(pos.x) < LIMIT - 64 && Math.abs(pos.z) < LIMIT - 64 && pos.y > 0 && pos.y < H - 2;
    world.ensureAround(world.spawn.x, world.spawn.z, 1);
    if (garden) for (let cz = 0; cz < 3; cz++) for (let cx = 0; cx < 3; cx++) world.ensure(cx, cz); // la isla entera (cosas del jardín)
    const city0 = worldId === 'city', easy = !!save.get().settings.easy, player = new Player(world, easy);
    if (posOk) {
      world.ensureAround(pos.x, pos.z, 1);
      if (!player.hit(pos.x, pos.y, pos.z)) { player.x = pos.x; player.y = pos.y; player.z = pos.z; player.yaw = pos.yaw; player.pitch = Math.max(-1.35, Math.min(1.35, pos.pitch)); }
    }
    const controls = new Controls(host, easy);
    const avatar = createAvatar(save.get().avatar); scene.add(avatar.root);
    if (city0 && params.at === 'mine') { const b = MINE_DOOR.back; world.ensureAround(b.x, b.z, 1); Object.assign(player, { x: b.x, y: MINE_DOOR.y + .01, z: b.z, vy: 0, yaw: b.yaw, pitch: -.12, stepOff: 0 }); } // vuelta de la mina: delante de la boca, mirándola
    avatar.snap(player.yaw);
    // Vistas: 'third' (detrás del personaje), 'far' (mucho más lejos y alta) y 'first'. view3 vale para las dos de fuera.
    let viewMode = ['third', 'far', 'first'].includes(save.get().settings.view) ? save.get().settings.view : 'third', view3 = viewMode !== 'first', camF = 1, camDist = CAM_DIST;
    const setView = v => { const was = view3; viewMode = ['third', 'far', 'first'].includes(v) ? v : 'third'; view3 = viewMode !== 'first'; save.update(s => { s.settings.view = viewMode; }); if (viewMode === 'far') player.pitch = Math.min(player.pitch, -.6); // desde lejos se mira algo desde arriba, como una vista de pájaro
      if (view3 && !was) { avatar.snap(player.yaw); camF = 0; } };
    const mv = { x: 0, y: 0 }, lk = { x: 0, y: 0 };
    let riding = false, camLen = CAM_DIST, camIdle = 9, hopHeld = false;

    // Vehículos (solo en la ciudad): moto (Noche C-2) y jeep (Noche C-3). Aparcados en el garaje; si se dejaron en otro sitio, ahí siguen
    // (save.build.moto / save.build.jeep). Solo se conduce uno a la vez (cur); riding = hay uno montado.
    const seatP = { x: 0, y: 0, z: 0 }, seatQ = { x: 0, y: 0, z: 0 };
    const vehicles = [], vSpot = { moto: def.garage, jeep: def.garageJeep, heli: def.helipad, boat: def.boat, digger: def.garage, bus: def.garage, tren: def.garage, kart: def.garageKart, bike: def.garageBike }; // la excavadora (V-5) no tiene sitio fijo: la saca el evento del camión de piedras y se esconde sola
    let cur = null;
    const addVehicle = (id, v, icon, grad, shadow) => {
      const o = { id, v, icon, grad, shadow, btn: null, badge: null, shown: false, passenger: false };
      scene.add(v.root); vehicles.push(o);
      // Al entrar (cargar la escena, recargar o volver de otra zona) los vehículos siempre empiezan en su sitio y Ian a pie (A-9c).
      // Dentro de la visita se quedan donde los deje; la posición guardada (save.build) solo sirve para el mapa y para el acompañante del jeep.
      const g = vSpot[id], sv = save.get().build?.[id];
      world.ensureAround(g.x, g.z, 1); v.place(g.x, g.y, g.z, g.yaw);
      if (id === 'jeep') o.passenger = !!sv?.passenger;
      return o;
    };
    let moto = null, jeep = null, kart = null, bike = null, heli = null, boat = null, motoO = null, jeepO = null, heliO = null, boatO = null, diggerO = null, busO = null, trenO = null, kartO = null, bikeO = null, pax = null;
    const guest = o => !!o && (o === diggerO || o === busO || o === trenO); // vehículos invitados: escondidos, solo los saca un evento u oficio (sin sitio fijo, no cuentan para piloto)
    const heliIn = { up: false, down: false, kUp: false, kDown: false }; // botones y teclas de subir / bajar (⬆️ ⬇️)
    if (city0) {
      motoO = addVehicle('moto', moto = createMoto(world, { easy }), '🏍️', 'linear-gradient(#ffe2b8,#ffb066)', '#d98030');
      jeepO = addVehicle('jeep', jeep = createJeep(world, { easy }), '🚙', 'linear-gradient(#e3f5b8,#9cc95a)', '#5f8a2a');
      heliO = addVehicle('heli', heli = createHeli(world, { easy, ceil: def.heliCeil, bounds: def.heliBounds }), '🚁', 'linear-gradient(#ffd9d6,#ff8f86)', '#c9524a'); // helicóptero (Noche C-4): aparcado en el helipuerto de la parcela
      boatO = addVehicle('boat', boat = createBoat(world, { easy, bounds: def.heliBounds }), '⛵', 'linear-gradient(#d4ecff,#79b8f2)', '#3b7fc0'); // barca (Noche A-2): amarrada al muelle del lago, solo navega sobre agua
      // Excavadora (V-5): se crea una vez, escondida e inactiva; solo el evento del camión la enseña (diggerApi.show) y la esconde al acabar.
      diggerO = addVehicle('digger', createDigger(world, { easy }), '🚜', 'linear-gradient(#fff0b0,#ffc61a)', '#c9961a'); diggerO.hidden = true; diggerO.v.root.visible = false;
      // Autobús y tren turístico (V-11 parte 2): igual que la excavadora, escondidos hasta que el oficio los saca.
      busO = addVehicle('bus', createBus(world, { easy }), '🚌', 'linear-gradient(#ffe9a8,#e0a41a)', '#8a6410'); busO.hidden = true; busO.v.root.visible = false;
      trenO = addVehicle('tren', createTrain(world, { easy }), '🚂', 'linear-gradient(#e3d9ff,#8a6ad0)', '#4a3a80'); trenO.hidden = true; trenO.v.root.visible = false;
      // Kart y bici (V-11 parte 3): vehículos normales con su sitio en el segundo garaje (junto al de la moto y el jeep); cuentan para la medalla de piloto.
      kartO = addVehicle('kart', kart = createKart(world, { easy }), '🏎️', 'linear-gradient(#3a3550,#14131f)', '#e0a41a');
      bikeO = addVehicle('bike', bike = createBike(world, { easy }), '🚲', 'linear-gradient(#1f3a44,#0f1a20)', '#38e8ff');
      // Acompañante del jeep: un amiguito dibujado con el mismo muñeco (otros colores), sentado a la derecha.
      pax = createAvatar({ shirt: 4, hat: 3, hairC: 0x2b2b2b, skinC: 0xd9a273 }); scene.add(pax.root); pax.root.visible = jeepO.passenger;
    } else if (worldId === 'mine') {
      // Mini excavadora de la mina (tanda 5, sorpresa del derrumbe): más pequeña para caber por los pasillos; escondida hasta que la saca la sorpresa (minesorp1.js)
      vSpot.digger = { ...MINEGEN.station.spawn };
      diggerO = addVehicle('digger', createDigger(world, { easy, scale: .72 }), '🚜', 'linear-gradient(#fff0b0,#ffc61a)', '#c9961a'); diggerO.hidden = true; diggerO.v.root.visible = false;
    }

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

    // Botón de coger (solo jardín). Poner y quitar ya no son botones: se elige en la barra de abajo (bloque o pico) y se toca el mundo.
    const grabBtn = el('button', { ariaLabel: 'Coger', innerHTML: '<span style="font-size:76px;line-height:1;pointer-events:none">🧺</span>' });
    grabBtn.style.cssText = BTN + ';bottom:196px;width:128px;height:128px;background:rgba(255,226,120,.95);box-shadow:0 8px 0 rgba(214,160,40,.95),0 12px 20px rgba(0,0,0,.25)';
    if (garden) host.append(grabBtn); // poner y quitar: se tocan en el mundo con el dedo (barra de abajo = herramienta)
    let shop = null, ranks = null; // tienda 🛒 y rangos/insignias (V-7), se crean más abajo en la ciudad
    const companion = city0 ? createCompanion({ scene, world }) : null; companion?.set(save.get().avatar.pet || '');
    const avUI = createAvatarUI({ host, save, avatar, getView: () => viewMode, setView, sfx, say, owned: () => shop?.owned() ?? [] });
    // Un toque = una acción; en el mundo no hace nada (solo los botones actúan).
    const press = (b, fn) => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.style.transform = 'translateY(6px)'; fn(); });
      const up = () => { b.style.transform = ''; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    };
    // Botones de mundo (solo iconos, segunda columna arriba a la izquierda, lejos del joystick): 🏠 a la parcela, 🌲 al mundo libre o 🏙️ de vuelta a la ciudad.
    const city = worldId === 'city', worldBtns = [];
    const toPlot = () => { // vuelve a la parcela (en el mundo libre, abre la ciudad)
      if (!city) { sfx('tap'); go('build', { world: 'city' }); return; }
      if (vehicles.length) { riding = false; cur = null; for (const o of vehicles) { if (guest(o)) continue; const g = vSpot[o.id]; world.ensureAround(g.x, g.z, 1); o.v.place(g.x, g.y, g.z, g.yaw); } applyRide(); } // la moto y el jeep vuelven al garaje
      const s = world.spawn; world.ensureAround(s.x, s.z, 1); Object.assign(player, { x: s.x, y: s.y + .01, z: s.z, vy: 0, yaw: s.yaw ?? 0, pitch: -.12, stepOff: 0 }); avatar.snap(player.yaw); camF = 0; sfx('tap');
    };
    if (!garden) {
      const wb = (icon, label, top) => { const b = el('button', { ariaLabel: label, innerHTML: `<span style="font-size:52px;line-height:1;pointer-events:none">${icon}</span>` }); b.style.cssText = `position:absolute;left:116px;top:${top}px;width:88px;height:88px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#fff8dc,#ffe29a);box-shadow:0 7px 0 #d9b560,0 12px 18px rgba(0,0,0,.25)`; host.append(b); worldBtns.push(b); return b; };
      let leaving = false;
      const leave = w => { if (leaving) return; leaving = true; sfx('tap'); go('build', { world: w }); };
      press(wb('🏠', 'Ir a mi parcela', 112), toPlot);
      if (worldId !== 'mine') press(wb(city ? '🌲' : '🏙️', city ? 'Mundo libre' : 'Volver a la ciudad', 208), () => leave(city ? 'home' : 'city')); // en la mina se vuelve en la vagoneta (o con 🏠)
    }
    // Botones de vehículo (🏍️ / 🚙): sale el del más cercano (a menos de 3 bloques) o el que llevas. También vale tocar el vehículo.
    let paxBtn = null, paxBadge = null;
    const NORIDE = '.wv-bar,.wv-undo';
    function applyRide() { // muestra/oculta lo que no se usa conduciendo (poner/quitar bloques, barra, mira, salto)
      for (const e of [cross, controls.jb]) e.style.display = e === controls.jb && riding && cur === bikeO ? '' : riding || (e === cross && view3) ? 'none' : ''; // el botón de saltar sirve de bote y truco en la bici
      controls.jb.textContent = riding && cur === bikeO ? '🤸' : '⬆️'; // la mira solo en primera persona
      if (!garden) for (const e of host.querySelectorAll(NORIDE)) e.style.visibility = riding ? 'hidden' : '';
      for (const o of vehicles) if (o.badge) o.badge.textContent = cur === o ? '⬇️' : '⬆️';
      for (const b of liftBtns) b.style.display = cur === heliO && riding ? 'flex' : 'none';
      heliIn.up = heliIn.down = heliIn.kUp = heliIn.kDown = false;
      if (riding) camIdle = 9;
      paintPax();
    }
    function paintPax() {
      if (!paxBtn) return;
      const on = jeepO.passenger; paxBtn.style.display = cur === jeepO ? 'flex' : 'none'; paxBtn.style.opacity = on ? 1 : .8; paxBtn.firstChild.style.filter = on ? '' : 'grayscale(1)'; paxBadge.textContent = on ? '➖' : '➕';
      pax.root.visible = on;
    }
    function mountV(o) {
      if (!o || riding || curtain || carRiding()) return;
      const v = o.v; cur = o; riding = true; v.speed = 0; Object.assign(player, { x: v.x, y: v.y, z: v.z, vy: 0, stepOff: 0 }); avatar.snap(v.yaw); camF = Math.min(camF, .4); sfx('ok'); applyRide(); persist(true); if (o !== busO && o !== trenO) ranks?.noteRide(o.id);
    }
    function dismountV() {
      if (!cur || !riding) return;
      const v = cur.v, big = cur === jeepO || cur === heliO || cur === boatO || guest(cur);
      if (v.canExit === false) { sfx('try'); return; } // solo se baja del helicóptero posado, o de la barca junto a tierra o muelle
      riding = false; cur = null; v.speed = 0;
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), my = v.y, rx = c, rz = -s, fx = -s, fz = -c, k = big ? 1.5 : 1;
      let spot = null;
      for (const [a, b] of [[-1.35, 0], [1.35, 0], [0, -1.7], [0, 1.7], [-1.35, -1.3], [1.35, -1.3], [-2.2, 0], [2.2, 0]]) {
        const px = v.x + rx * a * k + fx * b * k, pz = v.z + rz * a * k + fz * b * k;
        world.ensure(Math.floor(px) >> 4, Math.floor(pz) >> 4);
        for (const dy of [0, 1]) { const py = my + dy; if (!player.hit(px, py, pz) && world.solidAt(Math.floor(px), Math.floor(py - .2), Math.floor(pz))) { spot = [px, py, pz]; break; } }
        if (spot) break;
      }
      if (!spot) spot = [v.x, my + 2.1, v.z]; // todo ocupado: baja encima y cae
      Object.assign(player, { x: spot[0], y: spot[1] + .01, z: spot[2], vy: 0, stepOff: 0, pitch: Math.max(-.5, Math.min(.2, player.pitch)) }); avatar.snap(v.yaw);
      camF = Math.min(camF, .4); sfx('tap'); applyRide(); persist(true);
    }
    const mountMoto = () => mountV(motoO), dismountMoto = dismountV, mountJeep = () => mountV(jeepO);
    for (const o of vehicles) {
      o.btn = el('button', { ariaLabel: o.id === 'moto' ? 'Moto' : o.id === 'heli' ? 'Helicóptero' : o.id === 'boat' ? 'Barca' : o.id === 'digger' ? 'Excavadora' : o.id === 'bus' ? 'Autobús' : o.id === 'tren' ? 'Tren' : o.id === 'kart' ? 'Kart' : o.id === 'bike' ? 'Bici' : 'Jeep', innerHTML: `<span style="font-size:68px;line-height:1;pointer-events:none">${o.icon}</span><span class="mb" style="position:absolute;right:2px;bottom:0;font-size:34px;line-height:1;pointer-events:none">⬆️</span>` });
      o.btn.style.cssText = BTN + `;bottom:448px;width:112px;height:112px;display:none;background:${o.grad};box-shadow:0 8px 0 ${o.shadow},0 12px 20px rgba(0,0,0,.25)`;
      o.badge = o.btn.querySelector('.mb'); host.append(o.btn);
      press(o.btn, () => (cur === o ? dismountV() : mountV(o)));
    }
    if (jeepO) { // pasajero: 🧒 con ➕ / ➖ (solo montado en el jeep), debajo del botón del jeep para que no se pisen
      paxBtn = el('button', { ariaLabel: 'Acompañante', innerHTML: '<span style="font-size:60px;line-height:1;pointer-events:none;display:block">🧒</span><span class="pb" style="position:absolute;right:0;bottom:-2px;font-size:30px;line-height:1;pointer-events:none">➕</span>' });
      paxBtn.style.cssText = BTN + ';bottom:326px;right:58px;width:96px;height:96px;display:none;background:linear-gradient(#e3f0ff,#9cc4f5);box-shadow:0 8px 0 #5a86c2,0 12px 20px rgba(0,0,0,.25)';
      paxBadge = paxBtn.querySelector('.pb'); host.append(paxBtn);
      press(paxBtn, () => { jeepO.passenger = !jeepO.passenger; sfx(jeepO.passenger ? 'ok' : 'tap'); paintPax(); persist(true); });
    }
    // Botones de altura del helicóptero (solo montado en él): ⬆️ subir y ⬇️ bajar, grandes, a la derecha (donde van poner/quitar, que se ocultan); mantener pulsado = continuo.
    const liftBtns = [];
    const holdBtn = (icon, label, bottom, grad, shadow, key) => {
      const b = el('button', { ariaLabel: label, innerHTML: `<span style="font-size:70px;line-height:1;pointer-events:none">${icon}</span>` });
      b.style.cssText = BTN + `;bottom:${bottom}px;right:50px;width:120px;height:120px;display:none;background:${grad};box-shadow:0 8px 0 ${shadow},0 12px 20px rgba(0,0,0,.25)`;
      const on = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); heliIn[key] = true; b.style.transform = 'translateY(6px)'; };
      const off = () => { heliIn[key] = false; b.style.transform = ''; };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      host.append(b); liftBtns.push(b); return b;
    };
    let upBtn = null, downBtn = null;
    if (heliO) {
      upBtn = holdBtn('⬆️', 'Subir', 196, 'linear-gradient(#d9f1ff,#8fd0ff)', '#4a95c9', 'up'); downBtn = holdBtn('⬇️', 'Bajar', 48, 'linear-gradient(#ffe6c8,#ffb877)', '#c98640', 'down');
      const KEYS = { ' ': 'kUp', e: 'kUp', shift: 'kDown', q: 'kDown' };
      controls.on(window, 'keydown', e => { const k = KEYS[e.key.toLowerCase()]; if (k) heliIn[k] = true; });
      controls.on(window, 'keyup', e => { const k = KEYS[e.key.toLowerCase()]; if (k) heliIn[k] = false; });
      controls.on(window, 'blur', () => { heliIn.kUp = heliIn.kDown = heliIn.up = heliIn.down = false; });
    }
    if (vehicles.length) {
      // Tocar el vehículo (cerca) también sube: un toque corto sin arrastrar, sobre el vehículo en pantalla.
      let tap0 = null;
      controls.on(host, 'pointerdown', e => { tap0 = e.target.closest('button') ? null : [e.clientX, e.clientY, performance.now(), e.pointerId]; });
      controls.on(host, 'pointerup', e => {
        const t = tap0; tap0 = null;
        if (!t || riding || carRiding() || t[3] !== e.pointerId || Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 14 || performance.now() - t[2] > 450) return;
        const r = host.getBoundingClientRect();
        for (const o of vehicles) {
          const v = o.v, big = o === jeepO || o === heliO || o === boatO || guest(o);
          if (o.hidden) continue;
          if (Math.hypot(player.x - v.x, player.z - v.z) > (big ? 4 : 3.5) || Math.abs(player.y - v.y) > 2.5) continue;
          v3.set(v.x, v.y + (big ? .9 : .6), v.z).project(camera);
          if (v3.z < 1 && Math.hypot(r.left + (v3.x + 1) / 2 * r.width - e.clientX, r.top + (1 - v3.y) / 2 * r.height - e.clientY) < (big ? 130 : 95)) { mountV(o); break; }
        }
      });
    }
    const plotEdge = city ? edgeArrow(host, { icon: '🏠' }) : null, v3 = new THREE.Vector3();
    // Ciudad viva (V-1): vecinos, micromisiones y monedas (solo en la ciudad). Qué misión toca lo decide el plan (blocks/plan.js).
    const life = city0 ? createLife({ scene, world, camera, player, host, save, say, sfx, parts, easy, getRide: () => (riding ? cur?.id : null), firstPerson: () => !view3 }) : null;
    // Eventos de ciudad (V-3): globos, patitos, regalos y camión de helados; el rebote del camión empuja a Ian (o a su vehículo) suavemente.
    const nudge = (dx, dz) => { if (riding && cur) { cur.v.x += dx; cur.v.z += dz; } player.x += dx; player.z += dz; };
    // La excavadora del evento: el evento la enseña en un sitio (show), la esconde (hide; si Ian va montado, lo baja a su lado) y la puede montar.
    const diggerApi = diggerO ? {
      v: diggerO.v, get visible() { return !diggerO.hidden; }, get riding() { return riding && cur === diggerO; },
      show(x, y, z, yaw) { diggerO.hidden = false; diggerO.v.root.visible = true; world.ensureAround(x, z, 1); diggerO.v.place(x, y, z, yaw); },
      hide() { if (riding && cur === diggerO) dismountV(); diggerO.hidden = true; diggerO.v.root.visible = false; diggerO.shown = false; diggerO.btn.style.display = 'none'; },
      mount() { mountV(diggerO); },
    } : null;
    const guestApi = o => o ? { // el oficio saca / esconde / monta un vehículo invitado
      v: o.v, get visible() { return !o.hidden; }, get riding() { return riding && cur === o; },
      show(x, y, z, yaw) { o.hidden = false; o.v.root.visible = true; world.ensureAround(x, z, 1); o.v.place(x, y, z, yaw); },
      hide() { if (riding && cur === o) dismountV(); o.hidden = true; o.v.root.visible = false; o.shown = false; o.btn.style.display = 'none'; },
      mount() { if (riding && cur !== o) dismountV(); mountV(o); },
    } : null;
    const farm = life ? createFarm({ scene, player, sfx, say }) : null; // V-10: animales y granjero de la granja (city.js FARM)
    const boatApi = boatO ? { // V-10 (delfín): saca la barca a la bahía y, al acabar, la devuelve al lago (si Ian no va en ella)
      summon(x, y, z, yaw) { if (riding && cur === boatO) return false; world.ensureAround(x, z, 1); boatO.v.place(x, y, z, yaw); return true; },
      restore() { if (riding && cur === boatO) return; const g = vSpot.boat; world.ensureAround(g.x, g.z, 1); boatO.v.place(g.x, g.y, g.z, g.yaw); },
    } : null;
    const events = life ? createEvents({ scene, world, camera, player, host, life, save, sfx, parts, nudge, easy, digger: diggerApi, getRide: () => (riding ? cur?.id : null), farm, boat: boatApi, tp: (x, z, yaw) => window.__wvDebug?.teleport(x, z, yaw), prize: (k, key) => prizes?.give(k, key) }) : null;
    // Estrellas escondidas (V-6): 20 por la ciudad; solo cuentan, no salen en el mapa.
    let guide = null, secrets = null, album = null, prizes = null, explore = null; // prizes: bloques nuevos de regalo por cada coleccionable (blocks/prizes.js)
     // la guía (Menta), los secretos (patitos, pegatinas, huevos, tesoros) y el álbum: se crean más abajo, pero las estrellas ya los llaman
    const stars = life ? createStars({ scene, world, camera, player, host, life, save, sfx, parts, getRide: () => (riding ? cur?.id : null),
      onTake: (n, sid) => { if (n % 2 === 0) prizes?.give('stars', 'star:' + sid); if (!guide?.first('star', 'primera-estrella', ['⭐', '🔍', '20️⃣']) && n < 20 && Math.random() < .2) guide?.tell('estrella', ['⭐', '😄']); album?.check(); } }) : null;
    // Guía amiga (V-6): tarjeta con la cara de Menta y dibujos; consejos al empezar y "primeras veces". Secretos (V-6 parte 2) y álbum 📒.
    guide = life || worldId === 'mine' ? createGuide({ host, save, say, sfx, busy: () => curtain }) : null;
    secrets = life ? createSecrets({ scene, world, camera, player, host, life, save, sfx, parts, getRide: () => (riding ? cur?.id : null), guide, albumBtn: () => album?.btn, prize: (k, key) => prizes?.give(k, key) }) : null;
    explore = life ? createExplore({ scene, world, camera, player, host, life, save, sfx, parts, getRide: () => (riding ? cur?.id : null), guide, prize: (k, key) => prizes?.give(k, key), tp: (x, z) => window.__wvDebug?.teleport(x, z) }) : null; // V-8: lugares por descubrir (túnel, huellas, cascada, cueva, isla)
    if (explore) explore.onChange = () => album?.check();
    ranks = life ? createRanks({ host, save, life, secrets, sfx, guide, busy: () => curtain }) : null;
    album = life ? createAlbum({ host, save, secrets, stars, explore, sfx, guide, life, atlas, prizeOf: key => prizes?.prizeOf(key), ranks }) : null;
    if (ranks) ranks.onChange = () => { if (album?.isOpen) album.paint(); };
    shop = life ? createShop({ host, save, life, avatar, avUI, companion, sfx, guide, atlas, makeIcon: blockIcon, onBuy: it => { if (!it.base) return; hotbarRef?.add(it.base); keepTool = true; setSelected(it.base); keepTool = false; } }) : null;
    if (secrets) secrets.onChange = () => album?.check();
    if (guide && life) guide.setProgress(() => { const c = secrets.counts, sn = save.get().life?.seen || {}; return { stars: stars.count >= stars.total, ducks: c.ducks >= secrets.total.ducks, stickers: c.stickers >= secrets.total.stickers, eggs: c.eggs >= secrets.total.eggs, treasures: c.treasures >= secrets.total.treasures, album: !!sn.album }; });
    let coins0 = life ? life.coins : 0; // primeras monedas de la vida de la partida: la guía lo celebra una vez (si ya había monedas, no)
    if (guide && coins0 > 0) guide.mark('coins');
    let railItems = null, mine = null, mineDoor = null, darkFar = FOG_FAR; // mina (Mundo subterráneo): el viaje y la estación; mineDoor: la vagoneta de la entrada (ciudad)
    const fogEnd = () => (def.dark ? darkFar : view.r * CS - 4); // hasta dónde llega la niebla (en la mina es corta y la manda el casco)
    // Misiones de construir (V-2): fantasmas, troncos del bosque y regalo (bloque nuevo para la barra).
    let hotbarRef = null;
    if (life) prizes = createPrizes({ host, atlas, save, sfx, guide, voice: VOICE, base: BASE_BAR, hotbar: { add: id => hotbarRef?.add(id), slot: id => hotbarRef?.slot?.(id) }, select: id => { keepTool = true; setSelected(id); keepTool = false; } }); // premios: bloque nuevo por cada estrella/patito/pegatina/huevo/tesoro
    const builds = life ? createBuilds({ scene, world, camera, player, host, atlas, save, say, sfx, parts, easy, life, edits, hotbar: { glow: id => hotbarRef?.glow(id), add: id => hotbarRef?.add(id) }, select: id => { setSelected(id); }, inBar: id => BAR.includes(id), getRide: () => (riding ? cur?.id : null) }) : null;
    // V-9 parte 2 (solo pruebas y juegos de vehículo): pone el vehículo en un sitio y sube a él
    const rideTo = (id, x, y, z, yaw = 0) => { const o = vehicles.find(q => q.id === id); if (!o || curtain) return false; if (riding && cur !== o) { riding = false; cur = null; applyRide(); } world.ensureAround(x, z, 1); o.v.place(x, y, z, yaw); if (!riding) mountV(o); else Object.assign(player, { x: o.v.x, y: o.v.y, z: o.v.z }); return true; };
    const fair = life ? createFair({ scene, world, camera, player, host, life, save, sfx, parts, getRide: () => (riding ? cur?.id : null), events, guide, nudge, vehicle: () => (riding && cur ? cur.v : null), rideTo, tp: (x, z, yaw) => window.__wvDebug?.teleport(x, z, yaw), view: { get: () => viewMode, set: v => setView(v) }, easy }) : null; // V-9: feria (tiro al blanco, bolos, pesca); mientras se juega, life/builds/events esperan
    const oficios = life ? createOficios({ scene, world, camera, player, host, life, save, sfx, parts, getRide: () => (riding ? cur?.id : null), events, guide, tp: (x, z, yaw) => window.__wvDebug?.teleport(x, z, yaw), route: () => route, easy, veh: { bus: guestApi(busO), tren: guestApi(trenO), kart: guestApi(kartO), bike: guestApi(bikeO) }, prize: (k, key) => prizes?.give(k, key), onFish: () => album?.check() }) : null; // V-11: oficios (🍕 pizzas, 🛟 socorrista, 🌻 jardinero); mismo patrón que la feria
    // Plan de misiones: una cada vez, por llamada 📞; panel 📋 (solo en la ciudad).
    const plan = life ? createPlan({ host, save, life, builds, events, sfx, guide, busy: () => curtain || fading || !!fair?.active || !!oficios?.active }) : null;
    // Mapa (A-9c): botón 🗺️ arriba a la izquierda (junto al de la isla), lejos del joystick. Tocar un sitio, un vehículo o el terreno en el mapa marca un destino:
    // la ruta sale en el mapa y en la calle (flechas amarillas en el suelo + flecha en el borde con el icono). Una sola guía a la vez.
    const places = city ? [{ id: 'home', icon: '🏠', x: def.plot.x, z: def.plot.z }, ...Object.entries(PLACES).map(([id, p]) => ({ id, icon: p.icon, x: p.x, z: p.z })),
      { id: 'pier', icon: '🏞️', x: BOAT.x, z: BOAT.z, tx: 196, tz: -32 }, { id: 'cabin', icon: '🛖', x: (CABIN.x0 + CABIN.x1 + 1) / 2, z: (CABIN.z0 + CABIN.z1 + 1) / 2, tx: CABIN.x1 + 3, tz: (CABIN.z0 + CABIN.z1 + 1) / 2 },
      { id: 'farm', icon: '🚜', x: FARM.x, z: FARM.z, tx: FARM.gate.x, tz: FARM.gate.z - 3 }, { id: 'fair', icon: '🎡', x: FAIR.x, z: FAIR.z, tx: FAIR.gate.x, tz: FAIR.gate.z + 3 }, { id: 'globos', icon: '🎈', x: 190, z: -58, tx: 196, tz: -32 }, { id: 'estrellas', icon: '⭐', x: 76, z: 76, tx: 76, tz: 76 }, { id: 'kart', icon: '🏎️', x: OFI.kart.x, z: OFI.kart.z }, { id: 'bicipark', icon: '🚲', x: OFI.bici.x, z: OFI.bici.z, tx: BIKEPARK.gate.x, tz: BIKEPARK.gate.z }, { id: 'pizza', icon: '🍕', x: OFI.pizza.x, z: OFI.pizza.z }, { id: 'socorrista', icon: '🛟', x: OFI.socorrista.x, z: OFI.socorrista.z }, { id: 'jardinero', icon: '🌻', x: OFI.jardinero.x, z: OFI.jardinero.z }, { id: 'bus', icon: '🚌', x: OFI.bus.x, z: OFI.bus.z }, { id: 'tren', icon: '🚂', x: OFI.tren.x, z: OFI.tren.z }, { id: 'pesca', icon: '🎣', x: OFI.pesca.x, z: OFI.pesca.z }, { id: 'pesca2', icon: '🎣', x: OFI.pesca2.x, z: OFI.pesca2.z }, { id: 'logs', icon: '🪵', x: LOGPILE.x, z: LOGPILE.z }, { id: 'mirador', icon: '⛰️', x: MIRADOR.x, z: MIRADOR.z }, { id: 'bridge', icon: '🌉', x: BRIDGE.x, z: BRIDGE.z, tx: BRIDGE.x, tz: BRIDGE.z + 7 }, { id: 'mine', icon: '⛏️', x: MINE_DOOR.cx, z: MINE_DOOR.cart.z - 3, tx: MINE_DOOR.cx, tz: MINE_DOOR.back.z }, { id: 'parque', icon: '🛤️', x: (PARQUE.x0 + PARQUE.x1 + 1) / 2, z: (PARQUE.z0 + PARQUE.z1 + 1) / 2, tx: PARQUE.x0 - 2, tz: 80.5 }] : [];
    let mapUI = null;
    const route = city ? createRouteView({ scene, world, camera, host, player, getGrid: () => mapUI.grid(), getRide: () => (riding ? cur?.id : null),
      onArrive: (d, p) => { sfx('ok'); sfx('coin'); const y = (p.y ?? player.y) + 1.5; for (const c of [0xffd23f, 0xff7fb5, 0x4cc65a, 0x3d8bff]) parts.burst(p.x + (Math.random() - .5) * 2, y, p.z + (Math.random() - .5) * 2, c); } }) : null;
    mapUI = city ? createMap({ host, world, bounds: def.heliBounds, plot: def.plot, sfx,
      getState: () => ({ player: { x: player.x, z: player.z, yaw: player.yaw }, places, vehicles: vehicles.filter(o => !o.hidden).map(o => ({ id: o.id, icon: o.icon, x: o.v.x, z: o.v.z })), stars: stars ? { n: stars.count, total: stars.total } : null, marks: [...(life?.marks() || []), ...(events?.marks() || []), ...(builds?.marks() || []), ...(explore?.marks() || [])] }),
      getRoute: () => (route?.dest ? { dest: route.dest, points: route.line() } : null),
      onClear: () => route.clear(),
      onPick: d => {
        const o = d.vehicle ? vehicles.find(v => v.id === d.id) : null;
        route.set(o ? { id: d.id, icon: d.icon, x: o.v.x, z: o.v.z, pos: () => o.v, r: 8, reached: () => cur === o } : { id: d.id, icon: d.icon, x: d.x, z: d.z, r: 6 });
      } }) : null;
    let mapBtn = null;
    if (mapUI) {
      mapBtn = el('button', { ariaLabel: 'Mapa', innerHTML: '<span style="font-size:54px;line-height:1;pointer-events:none">🗺️</span>' });
      mapBtn.style.cssText = 'position:absolute;left:116px;top:16px;width:88px;height:88px;border-radius:50%;border:5px solid rgba(255,255,255,.9);padding:0;cursor:pointer;z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:transform .08s;background:linear-gradient(#e6f6d8,#a9dc8a);box-shadow:0 7px 0 #6aa84f,0 12px 18px rgba(0,0,0,.25)';
      host.append(mapBtn); press(mapBtn, () => mapUI.toggle());
    }
    let tool = 'put', keepTool = false; // herramienta de la barra: 'put' (poner el bloque elegido) o 'pick' (pico: quitar)
    const setTool = t => { tool = t === 'pick' ? 'pick' : 'put'; if (tool === 'pick') { sfx('tap'); hotbar.selectTool(); } else hotbar.select(selected); };
    const hotbar = garden ? { select() {}, selectTool() {}, glowTool() {}, dispose() {} } : createHotbar(host, atlas, BAR, id => { setSelected(id); sfx('tap'); say(VOICE[id] ?? HOGAR_NAME[id], { key: 'hot', gap: 900, soft: true }); const k = railItems?.ITEM_OF[id]; if (k && railItems.count(k) < 1) railItems.hint(id); }, () => setTool('pick')); // casilla de vía vacía: se sacude y sale ⛏️🛠️🛤️
    hotbar.setPick?.(save.get().mine?.pick); // pico de diamante fabricado en la mina (mine.pick): su icono también en la ciudad
    hotbarRef = hotbar;
    // Vías y vagonetas de Ian (Mundo subterráneo, tanda 2): solo en la ciudad (parcela y parque de vagonetas) y en la mina. net = red de vías dibujada; rr = vagonetas; railItems = lo fabricado en la mesa
    const railOn = worldId === 'city' || worldId === 'mine';
    const net = railOn ? createRailNet({ scene, world, fixed: worldId === 'mine' ? MINEGEN.track.fixed : [] }) : null;
    railItems = railOn ? createRailItems({ save, hotbar, worldId, net, sfx, guide, world }) : null;
    const rideUI = on => { for (const e of host.querySelectorAll(NORIDE)) e.style.visibility = on ? 'hidden' : ''; controls.jb.style.display = on ? 'none' : ''; cross.style.display = on ? 'none' : (view3 || riding ? 'none' : ''); mine?.bag.show(!on); };
    const rr = railOn ? createRailRide({ scene, world, camera, player, host, avatar, atlas, save, sfx, parts, net, items: railItems, worldId, btnCss: BTN, ui: { ride: rideUI }, blocked: () => riding || curtain || !!mine?.riding || fading, onEnter: c => mine?.onCartCell(c) }) : null;
    const carRiding = () => !!rr?.riding; // en la vagoneta de Ian (vías): la escena le deja la cámara, el muñeco y los toques
    if (worldId === 'mine') { // el viaje en vagoneta, la estación y el minero (blocks/mine.js); ui = lo que mine.js necesita de esta escena
      const hud = () => [...host.querySelectorAll('.wv-bar,.wv-undo'), ...worldBtns, controls.jb];
      mine = createMine({ scene, world, camera, player, host, avatar, save, sfx, parts, atlas, hotbar, guide, zoom: HUD_ZOOM, digger: diggerApi, canvas: renderer.domElement, net, rr, items: railItems, placeRail: (x, y, z, b) => placeRailCell(x, y, z, b),
        ui: { ride: on => { for (const e of hud()) e.style.visibility = on ? 'hidden' : ''; }, fog: far => { darkFar = far; scene.fog.far = far; }, after: () => { avatar.snap(player.yaw); camF = 0; } } });
    } else if (city0) mineDoor = createMineDoor({ scene, camera, player, host, save, sfx });
    const undoUI = garden ? { refresh() {}, nope() {}, dispose() {} } : createUndo(host, () => history(false), () => history(true));
    const refreshUndo = () => undoUI.refresh(edits.undos.length > 0, edits.redos.length > 0);
    function history(redo) {
      const d = { rail: 0, boost: 0 }, act = railItems && edits[redo ? 'redos' : 'undos'].at(-1); // vías: deshacer una puesta las devuelve y deshacer un picado las vuelve a gastar (nada se pierde ni sale gratis)
      if (act) for (const [, , , b, a] of act) { const from = redo ? b : a, to = redo ? a : b; if (from === B.RAIL) d.rail--; else if (from === B.RAIL_BOOST) d.boost--; if (to === B.RAIL) d.rail++; else if (to === B.RAIL_BOOST) d.boost++; }
      if (d.rail > railItems?.count('rail') || d.boost > railItems?.count('boost')) { sfx('try'); undoUI.nope(redo); return; }
      if (edits[redo ? 'redo' : 'undo'](player)) {
        sfx('place'); jobs.onRemove(); builds?.onPlace();
        for (const k of ['rail', 'boost']) { if (d[k] > 0) for (let i = 0; i < d[k]; i++) railItems.use(k); else if (d[k] < 0) railItems.add(k, -d[k]); }
      } else { if (edits[redo ? 'redos' : 'undos'].length) sfx('try'); undoUI.nope(redo); }
      refreshUndo();
    }
    // Encargos de la mascota (solo al construir en el mundo de casa): sprite, botones, plano fantasma y ayuda.
    const jobs = garden || worldId !== 'home' ? { update() {}, dispose() {}, sync() {}, onPlace() {}, onRemove() {}, onSelect() {}, job: null } : createJobs({ scene, world, camera, player, host, atlas, save, say, sfx, parts, hotbar, getSelected, setSelected, voice: VOICE });
    // Amigos de la aldea (Noche 1.1-5): solo en el mundo de casa al construir
    const bots = garden || worldId !== 'home' ? null : createBots({ scene, world, camera, player, host, atlas, save, say, sfx, parts, hotbar, easy });
    const finds = garden || worldId !== 'home' ? null : createFinds({ host, atlas, save, sfx, hotbar }); // primer mineral picado: se desbloquea
    onSelected = () => { if (!keepTool) tool = 'put'; if (tool === 'pick') hotbar.selectTool(); else hotbar.select(selected); jobs.onSelect(); }; onSelected(); refreshUndo(); if (riding) applyRide(); else paintPax();

    // h / ok: el bloque apuntado (por defecto, el de la mira; con el dedo, el del toque).
    function doRemove(h = hit, ok = has) {
      if (garden || riding || mine?.riding || carRiding()) return false;
      if (!ok || !edits.canRemove(h.x, h.y, h.z) || world.get(h.x, h.y, h.z) === B.LAVA) return false; // la lava no se pica (ni hay cubos para ella)
      edits.begin(); const id = edits.remove(h.x, h.y, h.z); edits.commit(); refreshUndo();
      if (id === B.RAIL || id === B.RAIL_BOOST) railItems?.add(railItems.ITEM_OF[id], 1); // la vía picada vuelve a la barra
      parts.burst(h.x, h.y, h.z, BLOCK_COLOR[id] ?? 0xcccccc); sfx('break'); avatar.swing();
      keepTool = true; setSelected(baseOf(id)); keepTool = false; // lo quitado es lo próximo que se pone (si está en la barra), pero no cambia de herramienta
      jobs.onRemove(); finds?.onRemove(id); builds?.onPlace(); mine?.onRemove(h.x, h.y, h.z, id); secrets?.onRemove(h.x, h.y, h.z); explore?.onRemove(h.x, h.y, h.z); return true;
    }
    // Rechazo de una vía o vagoneta: el contorno se pone rojo un momento (no se pone nada; el sonido suave lo da quien llama)
    let flashRed = false;
    const refuse = (x, y, z) => { flashX = x; flashY = y; flashZ = z; flashT = .5; flashRed = true; };
    function placeRailCell(x, y, z, boost = false) { // para pruebas: las mismas reglas que al tocar (zona, tope, casilla con unidades)
      const kind = boost ? 'boost' : 'rail'; if (!railItems) return 'mundo'; ensureAt(x, z);
      const al = railItems.railAllowed(x, y, z); if (!al.ok) return al.why; if (world.get(x, y, z) !== B.AIR) return 'ocupada';
      if (!railItems.use(kind)) return 'sin';
      edits.begin(); edits.put(x, y, z, boost ? B.RAIL_BOOST : B.RAIL, 0); edits.commit(); refreshUndo(); return 'ok';
    }
    function railPlace(kind, h, ok, finger) { // la casilla elegida es vía (rail, acelerador) o vagoneta
      if (!ok) return false;
      if (kind === 'cart') { // sobre una vía: la tocada o la celda de encima del suelo tocado
        for (const c of [[h.x, h.y, h.z], [h.x + h.nx, h.y + h.ny, h.z + h.nz]]) if (net.has(c[0], c[1], c[2])) { const r = rr.placeAt(c[0], c[1], c[2]); if (r) avatar.swing(); else refuse(c[0], c[1], c[2]); return r; }
        refuse(h.x + h.nx, h.y + h.ny, h.z + h.nz); return false;
      }
      const c = edits.placeCell(h, ok, player, selected); if (!c) return false;
      if (finger && Math.abs(c[0] - h.x) + Math.abs(c[1] - h.y) + Math.abs(c[2] - h.z) > 2) return false;
      if (!railItems.railAllowed(c[0], c[1], c[2]).ok) { refuse(c[0], c[1], c[2]); return false; }
      if (railItems.count(kind) < 1) { railItems.hint(selected); return false; }
      edits.begin(); edits.put(c[0], c[1], c[2], selected, 0); edits.commit(); railItems.use(kind); refreshUndo(); sfx('place'); avatar.swing(); return true;
    }
    function doPlace(h = hit, ok = has, finger = false) {
      if (garden || riding || mine?.riding || carRiding()) return false;
      const rk = railItems?.ITEM_OF[selected]; if (rk) return railPlace(rk, h, ok, finger);
      if (ok && doorInfo(world.get(h.x, h.y, h.z))) return toggleDoorAt(h.x, h.y, h.z); // tocar una puerta la abre o la cierra (no se pone nada)
      const oc = ok ? edits.openCell(h, selected) : undefined; // hueco: abre la pared tocada
      if (oc === null) { sfx('try'); return false; }
      if (oc && world.get(oc[0], oc[1], oc[2]) !== B.AIR) return openWall(oc, h);
      const c = oc || edits.placeCell(h, ok, player, selected);
      if (!c) return false;
      if (finger && Math.abs(c[0] - h.x) + Math.abs(c[1] - h.y) + Math.abs(c[2] - h.z) > 2) return false; // con el dedo solo junto al bloque tocado
      edits.begin(); edits.put(c[0], c[1], c[2], selected, player.yaw); edits.commit(); refreshUndo(); sfx('place'); avatar.swing(); jobs.onPlace(c, selected); builds?.onPlace(); if (ITEM_OF(selected)) checkHouse(); return true;
    }
    // Hueco sobre un bloque de la pared: lo quita (con los mismos avisos que el pico) y deja el marco, en un solo paso de deshacer.
    function openWall([x, y, z], h) {
      const rot = edits.huecoRot(x, y, z, h, player.yaw);
      edits.begin(); const id = edits.remove(x, y, z); edits.put(x, y, z, selected, rot, true); edits.commit(); refreshUndo();
      parts.burst(x, y, z, BLOCK_COLOR[id] ?? 0xcccccc); sfx('break'); avatar.swing();
      jobs.onRemove(); finds?.onRemove(id); builds?.onPlace(); mine?.onRemove(x, y, z, id); secrets?.onRemove(x, y, z); explore?.onRemove(x, y, z); return true;
    }
    // Puertas (V-12): abrir/cerrar sin pasar por el historial (deshacer sigue deshaciendo lo que se puso o quitó); cerrar sobre Ian no se puede.
    function toggleDoorAt(x, y, z) {
      const open = edits.toggleDoor(x, y, z, player);
      if (open == null) { sfx('try'); return false; }
      sfx(open ? 'dooropen' : 'doorclose'); avatar.swing(); return true;
    }
    // Casa terminada (V-12): cama + puerta + ventana o lámpara dentro de la parcela, una vez en la vida: insignia 🏡 y fiesta de rangos.
    function checkHouse() {
      if (!city || save.get().life?.casaHecha) return false;
      let bed = false, door = false, light = false;
      for (let y = 24; y < 40 && !(bed && door && light); y++) for (let z = PLOT.z0; z <= PLOT.z1; z++) for (let x = PLOT.x0; x <= PLOT.x1; x++) {
        const it = ITEM_OF(world.get(x, y, z)); if (!it) continue;
        if (it.k === 'cama') bed = true; else if (it.kind === 'door') door = true; else if (it.kind === 'pane' || it.k === 'lampara') light = true;
      }
      if (!(bed && door && light)) return false;
      save.update(s => { const l = s.life && typeof s.life === 'object' ? s.life : (s.life = { v: 1 }); l.casaHecha = 1; }); save.saveNow?.();
      life?.give(15, 0); life?.celebrate(); ranks?.check(); return true;
    }
    const doGrab = () => { if (col.grab()) return true; grabBtn.classList.remove('wv-nope'); void grabBtn.offsetWidth; grabBtn.classList.add('wv-nope'); sfx('try'); return false; };
    press(grabBtn, doGrab);
    // Construir con el dedo: un toque corto en el mundo actúa sobre el bloque tocado (poner o picar, según la herramienta de la barra).
    const fhit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }, fv = new THREE.Vector3(); let flashT = 0, flashX = 0, flashY = 0, flashZ = 0, oRed = false;
    function tapAt(cx, cy) {
      if (garden || riding || mine?.riding || carRiding() || curtain || fading) return false;
      const r = host.getBoundingClientRect(), lx = cx - r.left, ly = cy - r.top;
      if (lx < 0 || ly < 0 || lx > r.width || ly > r.height || (lx < r.width * .35 && ly > r.height * .45)) return false; // el joystick vive abajo a la izquierda
      if (rr?.tap(cx, cy, tool) || mine?.mesa.tapTable(cx, cy) || mine?.tap(cx, cy, tool)) return true; // una vagoneta aparcada (se sube o, con el pico, se coge) o la mesa de fabricar
      const reach = viewMode === 'far' ? 12 : FINGER_REACH, tp = view3;
      camera.updateMatrixWorld(); fv.set(lx / r.width * 2 - 1, 1 - ly / r.height * 2, .5).unproject(camera).sub(camera.position).normalize();
      const eyeY = player.eyeY + .03;
      let ok = raycast(world, camera.position.x, camera.position.y, camera.position.z, fv.x, fv.y, fv.z, (tp ? camDist : 0) + reach + .5, fhit, tool === 'pick', !(tool === 'put' && railItems?.ITEM_OF[selected] && selected !== B.CART_ITEM));
      if (ok && Math.hypot(fhit.x + .5 - player.x, fhit.y + .5 - eyeY, fhit.z + .5 - player.z) > reach) ok = false;
      if (ok) { flashX = fhit.x; flashY = fhit.y; flashZ = fhit.z; flashT = .3; }
      const done = ok && (tool === 'pick' ? doRemove(fhit, true) : doPlace(fhit, true, true));
      if (!done) sfx('try'); // fallar no quita nada
      return done;
    }
    {
      let t0 = null;
      controls.on(host, 'pointerdown', e => { t0 = e.pointerType === 'mouse' || e.target !== renderer.domElement ? null : [e.clientX, e.clientY, performance.now(), e.pointerId]; });
      controls.on(host, 'pointerup', e => {
        const t = t0; t0 = null;
        if (!t || riding || t[3] !== e.pointerId || Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 14 || performance.now() - t[2] > 450) return; // (si el toque subió a un vehículo, riding ya es true)
        tapAt(e.clientX, e.clientY);
      });
    }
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

    // Posición del jugador en este mundo: cada 1,5 s si cambió, al salir y al ocultar la app. (Los bloques los guarda store.js.)
    let lastPos = '', posT = 0;
    function persist(force) {
      const p = { x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(2), pitch: +player.pitch.toFixed(2) };
      const vs = vehicles.map(o => guest(o) ? null : ({ x: +o.v.x.toFixed(2), y: +o.v.y.toFixed(2), z: +o.v.z.toFixed(2), yaw: +o.v.yaw.toFixed(2), riding: cur === o, ...(o === jeepO ? { passenger: o.passenger } : {}) }));
      const key = JSON.stringify([p, vs]);
      if (!force && key === lastPos) return;
      lastPos = key; save.update(s => { s.worlds[worldId] = { ...s.worlds[worldId], pos: p }; vehicles.forEach((o, i) => { if (vs[i]) s.build[o.id] = vs[i]; }); });
    }
    const onHide = () => { persist(true); save.saveNow(); };
    const onVis = () => { if (document.hidden) { persist(true); save.saveNow(); store.flush(); } };
    controls.on(document, 'visibilitychange', onVis); controls.on(window, 'pagehide', onHide);

    const ensureAt = (x, z) => world.ensure(Math.floor(x) >> 4, Math.floor(z) >> 4);
    const sc = (x, y, z) => { v3.set(x, y, z).project(camera); const r = host.getBoundingClientRect(); return { x: Math.round(r.left + (v3.x + 1) / 2 * r.width), y: Math.round(r.top + (1 - v3.y) / 2 * r.height), front: v3.z < 1 }; };
    const railDebug = net && { net, rr: rr.debug, items: railItems, place: placeRailCell, get count() { return net.count; }, get stats() { return net.stats(); }, get all() { return railItems.all; }, screen: sc,
      give: (k, n = 1) => railItems.add(k, n), select: k => { hotbar.add(railItems.ITEM_ID[k], true); keepTool = true; setSelected(railItems.ITEM_ID[k]); keepTool = false; tool = 'put'; onSelected?.(); }, pick: () => setTool('pick'),
      fill(n, boost = false) { let k = 0; for (let z = PLOT.z0; z <= PLOT.z1 && k < n; z++) for (let x = PLOT.x0; x <= PLOT.x1 && k < n; x++) { ensureAt(x, z); if (!net.has(x, 25, z) && world.get(x, 25, z) === B.AIR && world.set(x, 25, z, boost ? B.RAIL_BOOST : B.RAIL)) k++; } return k; },
      undo: () => history(false), redo: () => history(true), mountCart: i => rr.debug.ride(i), get selected() { return selected; }, get tool() { return tool; }, get hotbarIds() { return BAR.slice(); } };
    window.__wvDebug = { worldId, rail: railDebug, mine: mine ? mine.debug : mineDoor && mineDoor.debug, farm: farm && { ...farm.debug, point: { x: FARM.gate.x, z: FARM.gate.z + 8 }, go() { window.__wvDebug.teleport(FARM.gate.x, FARM.gate.z + 8, Math.PI); } }, fair: fair && fair.debug, oficios: oficios && oficios.debug, explore: explore && explore.debug, shop: shop && { open: () => shop.open(), close: () => shop.close(), buy: id => shop.buy(id), equip: id => shop.equip(id), tap: id => shop.tap(id), giveCoins: n => life.give(n, 0), get coins() { return life.coins; }, get owned() { return shop.owned(); }, get worn() { return shop.worn(); }, get isOpen() { return shop.isOpen; }, set tab(k) { shop.tab = k; }, btn: shop.btn }, ranks: ranks && { get points() { return ranks.points; }, get rank() { return ranks.rank; }, award: id => ranks.award(id), check: () => ranks.check(), get earned() { return ranks.earned; }, get counts() { return ranks.counts; }, get queued() { return ranks.queued; } }, companion, digger: diggerApi, openMap: () => mapUI?.open(), closeMap: () => mapUI?.close(), get mapOpen() { return !!mapUI?.isOpen; }, mapStats: mapUI?.stats, map: mapUI, mapBtn, route: route && { get dest() { return route.dest; }, get points() { return route.points; }, get samples() { return route.samples; }, info: route.info, set: (x, z, icon = '📍') => route.set({ id: 'pin', icon, x, z }), clear: () => route.clear() }, vehicleObjs: vehicles, player, toPlot, moto, jeep, kart, bike, mountKart: () => mountV(kartO), mountBike: () => mountV(bikeO), kartBtn: kartO?.btn, bikeBtn: bikeO?.btn, heli, pax, mountMoto, dismountMoto, mountJeep, mountHeli: () => mountV(heliO), boat, mountBoat: () => mountV(boatO), boatBtn: boatO?.btn, heliBtn: heliO?.btn, upBtn, downBtn, heliIn, get cur() { return cur?.id; }, get passenger() { return jeepO?.passenger; }, motoBtn: motoO?.btn, jeepBtn: jeepO?.btn, paxBtn, get riding() { return riding; }, player, avatar, setView, get view3() { return view3; }, get viewMode() { return viewMode; }, get tool() { return tool; }, setTool, tapAt, get flashing() { return flashT > 0; }, get cam() { return camera; }, get camDist() { return camDist; }, avUI, world, view, controls, edits, hit, store, get target() { return has ? hit : null; }, get selected() { return selected; }, collect: garden ? col : null, jobs, bots, life, events, plan, stars, builds, secrets, guide, album, prizes, BAR, setSelected, doPlace, doRemove, history,
      placeAt(x, y, z, id, rot) { ensureAt(x, z); edits.begin(); if (rot == null) edits.setCell(x, y, z, id); else edits.put(x, y, z, id, rot, true); edits.commit(); jobs.onPlace([x, y, z], id); }, // rot 0..3: pieza de la casa con su giro (frente: 0 sur, 1 este, 2 norte, 3 oeste)
      toggleDoor(x, y, z) { ensureAt(x, z); return edits.toggleDoor(x, y, z, player); }, checkHouse, hotbar: () => hotbarRef, bar: () => BAR.slice(),
      removeAt(x, y, z) { ensureAt(x, z); edits.begin(); const id = edits.remove(x, y, z); edits.commit(); jobs.onRemove(); finds?.onRemove(id); mine?.onRemove(x, y, z, id); secrets?.onRemove(x, y, z); explore?.onRemove(x, y, z); },
      setRadius(r, keep) { view.setRadius(r); scene.fog.far = fogEnd(); if (keep) slow.off = true; },
      teleport(x, z, yaw) { world.ensureAround(x, z, 1); const y = surface(world, Math.floor(x), Math.floor(z)); player.x = Math.floor(x) + .5; player.z = Math.floor(z) + .5; player.y = (y < 0 ? world.sea : y + 1) + .01; player.vy = 0; if (yaw != null) player.yaw = yaw; persist(true); } };
    const stats = window.__wvStats = { fps: 0, drawCalls: 0, triangles: 0, chunks: 0, meshes: 0, geometries: 0, worstFrameMs: 0, longFrames: 0, streamMs: 0 };

    let raf = 0, last = performance.now(), acc = 0, frames = 0, time = 0, fading = false, timer = 0, dead = false, curtain = true, worst = 0;
    const slow = { t: 0, n: 0 }; // iPads antiguos: si va muy lento, se carga menos mundo alrededor (nunca menos de 3 trozos)
    let underW = false;
    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; time += dt;
      if (!curtain) { if (raw > worst) worst = raw; if (raw > 70) stats.longFrames++; }
      if (curtain || raw > 500 || document.hidden || slow.off) slow.t = slow.n = 0; // tras segundo plano no cuenta
      else {
        slow.t += raw / 1000; slow.n++;
        if (slow.t >= 4) { if (slow.n / slow.t < 24 && view.r > 3) { view.setRadius(view.r - 1); scene.fog.far = fogEnd(); } slow.t = slow.n = 0; }
      }
      controls.consumeLook(lk);
      const sens = easy ? .005 : .0065; // más ágil para quien ya juega
      const tp = view3 || riding; // en moto siempre se ve desde fuera
      player.yaw -= lk.x * sens;
      player.pitch = Math.max(tp ? -1.2 : -1.35, Math.min(tp ? .55 : 1.35, player.pitch - lk.y * sens));
      if (riding) { // la cámara se coloca sola detrás de la moto; si el niño arrastra, manda él y vuelve sola al soltar
        if (lk.x || lk.y || controls.look.id !== null || controls.mouse) camIdle = 0; else camIdle += dt;
        if (camIdle > .9) {
          const calm = document.documentElement.classList.contains('calm'), d = Math.atan2(Math.sin(cur.v.yaw - player.yaw), Math.cos(cur.v.yaw - player.yaw));
          player.yaw += d * (1 - Math.exp(-(calm ? 1.6 : 3.5) * dt)); player.pitch += ((cur === heliO ? -.5 : -.3) - player.pitch) * (1 - Math.exp(-1.5 * dt));
        }
      }
      camLen += (((riding ? (cur === heliO ? CAM_HELI : cur === boatO ? CAM_BOAT : cur === jeepO ? CAM_JEEP : cur === diggerO ? (worldId === 'mine' ? CAM_DIGGER_MINE : CAM_DIGGER) : cur === busO ? CAM_BUS : cur === trenO ? CAM_TREN : cur === kartO ? CAM_KART : cur === bikeO ? CAM_BIKE : CAM_MOTO) : CAM_DIST) * (viewMode === 'far' ? (riding ? FAR_VEH : CAM_FAR / CAM_DIST) : 1)) - camLen) * Math.min(1, dt * 3);
      const jump = controls.read(mv);
      if (fading || curtain) { mv.x = mv.y = 0; }
      mine?.update(dt, time, curtain || carRiding()); net?.update(dt); rr?.update(dt, curtain || fading || fair?.active || oficios?.active); const mr = !!mine?.riding || carRiding(); // la mina (viaje) y la vagoneta de Ian mandan al jugador, la cámara y el muñeco
      world.ensureAround(player.x, player.z, 1); // el suelo alrededor siempre existe (aunque aún no se vea)
      const ox = player.x, oz = player.z;
      if (cur && riding && !curtain && !fading) { // conduce: el vehículo manda y el jugador va pegado a él
        const v = cur.v;
        v.active = true; v.lift = (heliIn.up || heliIn.kUp ? 1 : 0) - (heliIn.down || heliIn.kDown ? 1 : 0);
        if (cur === bikeO) { if (jump && !hopHeld) { const r = v.act(); if (r) sfx(r === 1 ? 'jump' : 'spring'); } hopHeld = jump; } // bici: botón de saltar = bote en el suelo, giro en el aire
        v.update(dt, mv, controls.turn);
        if (v.trickEv) { v.trickEv = 0; life?.give(2, 0); sfx('star'); sfx('coin'); for (const c2 of [0xffd23f, 0x38e8ff, 0xff4a5a]) parts.burst(v.x, v.y + 1.2, v.z, c2); } // truco completado: chispas y unas monedas
        if (v.ev) sfx(v.ev === 1 ? 'try' : v.ev === 3 ? 'place' : 'tap');
        Object.assign(player, { x: v.x, y: v.y, z: v.z, vy: 0, onGround: true, stepOff: v.stepOff, waterT: 0 });
        if (v.y < -6) { riding = false; cur = null; for (const o of vehicles) { if (guest(o)) continue; const g = vSpot[o.id]; world.ensureAround(g.x, g.z, 1); o.v.place(g.x, g.y, g.z, g.yaw); } const s = world.spawn; Object.assign(player, { x: s.x, y: s.y + .01, z: s.z, vy: 0, stepOff: 0 }); applyRide(); }
      } else if (!curtain && !riding && !mr) player.update(dt, mv, jump && !fading, controls.turn * 1.8, controls.running);
      if (!(cur && riding && !curtain && !fading) && !curtain) for (const o of vehicles) if (o !== cur && !o.hidden && Math.hypot(player.x - o.v.x, player.z - o.v.z) < 40) { o.v.active = false; o.v.lift = 0; o.v.update(dt, { x: 0, y: 0 }, 0); } // aparcados: solo se asientan (el helicóptero en el aire baja solo)
      if (player.lost && !fading && !riding) { // se cae al agua: vuelve suavemente al último sitio seco cercano
        fading = true; fade.style.opacity = 1;
        timer = setTimeout(() => { player.respawn(true); fade.style.opacity = 0; timer = setTimeout(() => { fading = false; }, 300); }, 450);
      }
      // Cámara y rayo de apuntado. dir = hacia donde mira (el punto de mira está en el centro de la pantalla).
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw), cp = Math.cos(player.pitch), sp = Math.sin(player.pitch), dx = -sy * cp, dz = -cy * cp;
      const px = player.x, py = player.eyeY + .03 + (riding && cur === trenO && tp ? 3.4 : 0), pz = player.z; // en el tren la cámara va más alta: si no, los techos de los vagones tapan la vista
      if (mr) { /* la cámara del viaje la coloca mine.js */ } else if (tp) {
        const vx = -dx * camLen + cy * SHOULDER, vy = -sp * camLen, vz = -dz * camLen - sy * SHOULDER, L = Math.hypot(vx, vy, vz), n = Math.ceil(L / .12);
        let f = 1; // la cámara nunca entra en bloques: se acerca hasta justo antes del primero que toque
        for (let i = 1; i <= n && f === 1; i++) {
          const t = i / n, qx = px + vx * t, qy = py + vy * t, qz = pz + vz * t;
          if (world.solidAt(Math.floor(qx), Math.floor(qy), Math.floor(qz)) || world.solidAt(Math.floor(qx + .18), Math.floor(qy), Math.floor(qz)) || world.solidAt(Math.floor(qx - .18), Math.floor(qy), Math.floor(qz)) ||
              world.solidAt(Math.floor(qx), Math.floor(qy), Math.floor(qz + .18)) || world.solidAt(Math.floor(qx), Math.floor(qy), Math.floor(qz - .18)) || world.solidAt(Math.floor(qx), Math.floor(qy + .18), Math.floor(qz))) f = Math.max(0, (i - 1) / n - CAM_PAD / L);
        }
        camF = f < camF ? f : camF + (f - camF) * Math.min(1, dt * 3);
        camera.position.set(px + vx * camF, py + vy * camF, pz + vz * camF); camDist = camF * L;
      } else camera.position.set(player.x, player.eyeY, player.z);
      if (!mr) camera.rotation.set(player.pitch, player.yaw, 0);
      dome.position.copy(camera.position);
      { // buceando: todo se ve azul y cerca (la niebla se tiñe mientras la cámara está dentro del agua)
        const uw = !riding && world.get(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z)) === B.WATER;
        if (uw !== underW) { underW = uw; if (uw) { scene.fog.color.setHex(def.dark ? 0x0c3358 : 0x2a7fc4); scene.fog.near = 1; scene.fog.far = def.dark ? 17 : 22; } else { scene.fog.color.setHex(HORIZON); scene.fog.near = def.dark ? FOG_NEAR : 20; scene.fog.far = fogEnd(); } }
      }
      if (!def.dark) for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i], wrap = v => ((v % 240) + 240) % 240 - 120;
        const x = camera.position.x + wrap(p.cx + time * (1.2 + p.i * .15) - camera.position.x) + p.dx, z = camera.position.z + wrap(p.cz - camera.position.z) + p.dz;
        dummy.position.set(x, p.y, z); dummy.scale.set(p.sx, 1.6, p.sz); dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix);
      }
      if (!def.dark) clouds.instanceMatrix.needsUpdate = true;
      // El personaje: se ve desde fuera, se desvanece si la cámara se le acerca mucho y no se ve en primera persona.
      if (mr) { /* el muñeco sentado lo pone mine.js */ } else if (tp) {
        let gy = player.y - 8; for (let k = 0; k < 9; k++) if (world.solidAt(Math.floor(px), Math.floor(player.y - .01) - k, Math.floor(pz))) { gy = Math.floor(player.y - .01) - k + 1; break; }
        const wx = mv.x * cy - mv.y * sy, wz = -mv.x * sy - mv.y * cy;
        avatar.update(dt, riding ? { ...cur.v.seat(seatP, cur === jeepO ? -1 : 0), speed: 0, mx: 0, mz: 0, camYaw: player.yaw, onGround: true, vy: 0, wet: false, groundY: cur.v.y, sit: true, face: cur.v.yaw + (cur.v.slip || 0) + (cur.v.spinV || 0) } : { x: px, y: player.y + player.stepOff, z: pz, speed: dt > 0 && !curtain ? Math.hypot(px - ox, pz - oz) / dt : 0, mx: wx, mz: wz, camYaw: player.yaw, onGround: player.onGround, vy: player.vy, wet: player.waterT > 0, groundY: gy });
        avatar.setOpacity(Math.max(0, Math.min(1, (camDist - .8) / .9)));
      } else avatar.setOpacity(0);
      companion?.update(dt, { x: player.x, y: player.y, z: player.z, yaw: player.yaw, riding, hide: curtain });
      // Apuntado (sin crear objetos): rayo desde la cámara hacia donde mira; desde fuera solo vale lo que está al alcance del personaje.
      has = !fading && !curtain && !riding && !mr && !fair?.active && !oficios?.active && raycast(world, camera.position.x, camera.position.y, camera.position.z, dx, sp, dz, tp ? camDist + REACH + .5 : REACH, hit, false, !(tool === 'put' && railItems?.ITEM_OF[selected] && selected !== B.CART_ITEM));
      if (has && tp && Math.hypot(hit.x + .5 - px, hit.y + .5 - py, hit.z + .5 - pz) > REACH + 1.4) has = false;
      const crossOn = !view3 && !riding && !mr; if (cross.style.display !== (crossOn ? '' : 'none')) cross.style.display = crossOn ? '' : 'none'; // mira solo en primera persona
      const tgt = has && !garden && !view3; // contorno del bloque apuntado: solo con la mira
      let red = false; // contorno rojo: acaba de rechazarse una vía, o la vía elegida no cabe donde apunta la mira
      if (flashT > 0) { flashT -= dt; outline.visible = !garden; face.visible = false; outline.position.set(flashX + .5, flashY + .5, flashZ + .5); red = flashRed; if (flashT <= 0) flashRed = false; }
      else { outline.visible = tgt; const rk = tgt && tool === 'put' && railItems?.ITEM_OF[selected]; if (rk && rk !== 'cart') { const c = edits.placeCell(hit, true, player, selected); red = !c || !railItems.railAllowed(c[0], c[1], c[2]).ok || railItems.count(rk) < 1; } }
      if (red !== oRed) { oRed = red; oMat.color.setHex(red ? 0xff3b30 : 0x1b2430); oMat.opacity = red ? .95 : .6; }
      face.visible = flashT > 0 ? false : tgt && !!(hit.nx || hit.ny || hit.nz);
      if (tgt && flashT <= 0) {
        outline.position.set(hit.x + .5, hit.y + .5, hit.z + .5);
        face.position.set(hit.x + .5 + hit.nx * .502, hit.y + .5 + hit.ny * .502, hit.z + .5 + hit.nz * .502);
        face.lookAt(face.position.x + hit.nx, face.position.y + hit.ny, face.position.z + hit.nz);
      }
      if (plotEdge) { // flecha con 🏠 hacia la parcela si está lejos (más de 12 bloques) o fuera de la pantalla
        const q = def.plot;
        if (curtain || fair?.active || oficios?.active || Math.hypot(q.x - player.x, q.z - player.z) < 12) plotEdge.hide(); // en un oficio o la feria, solo las flechas del juego else { v3.set(q.x, GY_PLOT, q.z).project(camera); plotEdge.update(v3.x, v3.y, v3.z > 1); }
      }
      route?.update(dt, time, curtain); mineDoor?.update(dt, curtain || fading || riding || carRiding() || fair?.active || oficios?.active);
      for (const o of vehicles) { const v = o.v, show = !o.hidden && (cur === o || (!cur && !curtain && !carRiding() && Math.hypot(player.x - v.x, player.z - v.z) < (o === jeepO || o === heliO || o === boatO || guest(o) ? 4.3 : 3) && Math.abs(player.y - v.y) < 2.5)); if (show !== o.shown) { o.shown = show; o.btn.style.display = show ? 'flex' : 'none'; } }
      if (boatO) boatO.btn.style.opacity = cur === boatO && !boat.canExit ? .5 : 1; // la barca solo deja bajar junto a tierra
      if (heliO) { // el botón de bajar del helicóptero se apaga mientras vuela (solo se baja posado); zumbido suave del rotor, más bajo cuanto más lejos
        heliO.btn.style.opacity = cur === heliO && !heli.canExit ? .5 : 1;
        rotorHum(curtain ? 0 : heli.level * Math.max(0, 1 - Math.hypot(player.x - heli.x, player.z - heli.z) / 45));
      }
      if (pax) { // el acompañante va sentado a la derecha del jeep (también aparcado, mientras esté cerca)
        const near = jeepO.passenger && Math.hypot(player.x - jeep.x, player.z - jeep.z) < 60; pax.root.visible = near;
        if (near) pax.update(dt, { ...jeep.seat(seatQ, 1), speed: 0, mx: 0, mz: 0, camYaw: jeep.yaw, onGround: true, vy: 0, wet: false, groundY: jeep.y, sit: true, face: jeep.yaw });
      }
      parts.update(dt); col.update(dt, time); jobs.update(dt, time); bots?.update(dt, time); life?.update(dt, time, curtain || fading || fair?.active || oficios?.active); builds?.update(dt, time, curtain || fading || fair?.active || oficios?.active); farm?.update(dt, time); events?.update(dt, time, curtain || fading || fair?.active || oficios?.active); fair?.update(dt, time, curtain || fading || oficios?.active); oficios?.update(dt, time, curtain || fading || fair?.active); plan?.update(dt, curtain || fading || !!fair?.active || !!oficios?.active); stars?.update(dt); if (!curtain) { secrets?.update(dt); explore?.update(dt); if (guide && life && life.coins > coins0) { coins0 = life.coins; guide.first('coins', 'primeras-monedas', ['🪙', '🤝']); } }
      posT += dt; if (posT > 1.5) { posT = 0; if (!curtain) persist(false); }
      view.update(player.x, player.z, curtain ? 40 : 4); // tras la cortina, carga deprisa; luego, poco a poco
      if (curtain && view.readyNear(1)) { curtain = false; fade.style.opacity = 0; last = performance.now(); }
      renderer.render(scene, camera);
      acc += dt; frames++;
      if (acc >= .5) {
        Object.assign(stats, { radius: view.r, fps: Math.round(frames / acc), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, chunks: world.chunks.size, meshes: view.meshes.size, geometries: renderer.info.memory.geometries, worstFrameMs: Math.round(worst), streamMs: +view.stats.maxMs.toFixed(1) });
        acc = 0; frames = 0; worst = 0; view.stats.maxMs = 0;
      }
    }
    raf = requestAnimationFrame(frame);
    if (worldId === 'mine') { /* el viaje en vagoneta ya es la bienvenida */ } else if (guide && life) guide.intro(); else say(garden ? '¡A recoger!' : '¡A explorar!', { icons: garden ? ['🧺', '✨'] : ['🧭', '✨'], duration: 1800, line: ['menta', garden ? 'recoger' : 'explorar'] }); // ciudad: la guía da un consejo (jardín y mundo libre, como antes)

    return () => {
      dead = true; rotorHum(-1); cancelAnimationFrame(raf); clearTimeout(timer); persist(true); save.saveNow(); store.flush(); onSelected = null;
      plan?.dispose(); for (const b of liftBtns) b.remove(); for (const o of vehicles) { o.btn.remove(); scene.remove(o.v.root); o.v.dispose(); } paxBtn?.remove(); mapUI?.dispose(); route?.dispose(); builds?.dispose(); fair?.dispose(); oficios?.dispose(); events?.dispose(); farm?.dispose(); stars?.dispose(); prizes?.dispose(); secrets?.dispose(); explore?.dispose(); album?.dispose(); shop?.dispose(); ranks?.dispose(); companion?.dispose(); guide?.dispose(); mine?.dispose(); mineDoor?.dispose(); rr?.dispose(); net?.dispose(); life?.dispose(); mapBtn?.remove(); if (pax) { scene.remove(pax.root); pax.dispose(); } avUI.dispose(); worldBtns.forEach(b => b.remove()); plotEdge?.remove(); scene.remove(avatar.root); avatar.dispose(); hotbar.dispose(); undoUI.dispose(); col.dispose(); jobs.dispose(); bots?.dispose(); finds?.dispose(); controls.dispose(); view.dispose(); parts.dispose(scene);
      oGeos.forEach(g => g.dispose()); oMat.dispose(); face.geometry.dispose(); faceMat.dispose(); scene.remove(outline, face);
      delete window.__wvDebug;
    };
  }

  return () => {
    alive = false; stopGL(); stopGame?.(); offSaved(); badge.remove();
    ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize);
    for (const o of [domeGeo, clouds.geometry, matO, matT, domeMat, cloudMat, atlas]) o.dispose();
    clouds.dispose(); renderer.dispose(); if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); renderer.domElement.remove();
    THREE.ColorManagement.enabled = oldCM;
  };
}
