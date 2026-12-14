// Funciona sin conexión: guarda una copia de los archivos del juego en el iPad.
// Al cambiar archivos, sube VERSION para que el iPad descargue la nueva versión.
const VERSION = 'wv-c.22';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'src/style.css', 'src/main.js',
  'src/core/save.js', 'src/core/audio.js', 'src/core/access.js', 'src/core/session.js', 'src/core/adapt.js', 'src/core/router.js', 'src/core/ui.js', 'src/core/scenery.js', 'src/core/pet.js',
  'src/scenes/start.js', 'src/scenes/island.js', 'src/scenes/plaza.js', 'src/scenes/garden.js', 'src/scenes/build.js',
  'src/scenes/game.js', 'src/scenes/rest.js', 'src/scenes/goodbye.js', 'src/scenes/parents.js',
  'src/games/index.js', 'src/games/memory.js', 'src/games/path.js', 'src/games/count.js',
  'src/blocks/world.js', 'src/blocks/textures.js', 'src/blocks/mesher.js', 'src/blocks/gen.js', 'src/blocks/city.js', 'src/blocks/player.js', 'src/blocks/controls.js', 'src/blocks/edit.js', 'src/blocks/hotbar.js', 'src/blocks/collect.js', 'src/blocks/jobs.js', 'src/blocks/jobsui.js', 'src/blocks/bots.js', 'src/blocks/finds.js', 'src/blocks/noise.js', 'src/blocks/store.js', 'src/blocks/worlds.js', 'src/blocks/avatar.js', 'src/blocks/moto.js', 'src/blocks/vehicle.js', 'src/blocks/jeep.js', 'src/blocks/digger.js', 'src/blocks/heli.js', 'src/blocks/boat.js', 'src/blocks/avatarui.js', 'src/blocks/map.js', 'src/blocks/route.js', 'src/blocks/life.js', 'src/blocks/events.js', 'src/blocks/stars.js', 'src/blocks/builds.js',
  'src/scenes/race.js', 'src/race/geo.js', 'src/race/sky.js', 'src/race/fx.js', 'src/race/robot.js', 'src/race/stars.js', 'src/race/track.js', 'src/race/runner.js', 'src/race/rivals.js', 'src/race/input.js', 'src/race/themes.js', 'src/race/friend.js', 'src/race/monster.js', 'src/core/rewards.js',
  'src/vendor/three/three.module.js', 'src/vendor/three/three.core.js',
  'assets/tiles/tile5.png', 'assets/tiles/tile7.png', 'assets/tiles/tile10.png', 'assets/tiles/tile11.png', 'assets/tiles/tile12.png', 'assets/tiles/tile13.png', 'assets/tiles/tile14.png', 'assets/tiles/tile15.png', 'assets/tiles/tile49.png', 'assets/tiles/tile92.png', 'assets/tiles/tile125.png', 'assets/tiles/tile126.png', 'assets/tiles/tile127.png', 'assets/tiles/tile141.png', 'assets/tiles/tile157.png',
  'assets/icons/icon-180.png', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(VERSION).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
