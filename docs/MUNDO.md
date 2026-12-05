# El mundo de bloques (V1.1)

Nota de diseño corta: cómo está hecho el mundo grande y cómo crecerá en las próximas noches.

## Trozos
- El mundo se parte en **trozos** de 16 x 16 columnas y 64 bloques de alto (`src/blocks/world.js`: `CS`, `H`).
- El mar del mundo de casa está en `SEA = 22` (el agua llega hasta y = 21). Debajo hay 22 bloques de roca para cuevas; arriba, 42 para montañas.
- Cada trozo se **genera al momento** desde la semilla del mundo (`fill(data, cx, cz)`), y encima se ponen los cambios del jugador.
  La generación es una función pura de (x, z): un trozo no necesita a sus vecinos (los árboles miran una rejilla de candidatos alrededor).
- Solo hay trozos en memoria cerca del jugador. `ChunkView` (`src/blocks/mesher.js`) genera y dibuja los que faltan,
  primero los cercanos, con un presupuesto de ~4 ms por fotograma (sin tirones); rehace al momento los trozos cambiados
  y libera los lejanos (geometría y datos). Radio de dibujo: 5 trozos (80 bloques); la niebla esconde el borde.
  Si un iPad va muy lento (menos de 24 fps durante 4 s), baja solo a 4 y luego a 3.

## La isla de casa
- La isla hecha a mano de la V1 (`genIsland` en `src/blocks/gen.js`) se genera **igual, bloque a bloque**, en las columnas 0..47,
  pero **16 bloques más arriba** (antes el mar estaba en 6, ahora en 22). Debajo, roca.
- Alrededor hay un lago poco hondo y cuatro **barras de arena** que llevan a tierra firme: colinas suaves con hierba, arena junto al agua,
  algún bosquecillo y flores. A unos 220 bloques del centro el terreno baja hasta mar abierto (el mundo mide unos 500 x 500).
- Partidas de la V1: `save.js` sube 16 bloques los cambios, el encargo y la posición; `worlds.js` pasa los cambios a los trozos guardados.

## Varios mundos
- `src/blocks/worlds.js` tiene la lista `WORLDS`: id, semilla, generador, colores del cielo y radio. Hoy solo `home`.
- Cada mundo guarda aparte sus cambios (por id) y la posición del jugador (`save.worlds[id].pos`).
- El jardín usa el mundo de casa. Los encargos de la mascota (`save.build`) son del mundo de casa.

## Guardado
- Cambios del mundo: `src/blocks/store.js`. Un registro por trozo cambiado en **IndexedDB** (`wonderverse-mundo`):
  lista de pares (bloque dentro del trozo, id). Se escribe 400 ms después del último cambio, y al momento al ocultar o cerrar la app.
- **Diario** en localStorage: cada cambio se apunta al instante (síncrono) hasta que IndexedDB lo confirma. Una recarga o un cierre
  brusco no pierden nada.
- Si IndexedDB falla, los trozos van a localStorage (copia de emergencia) y pasan a IndexedDB cuando vuelve a ir.
- La partida (mascota, carreras, premios, ajustes, posiciones) sigue en localStorage como siempre.
- La copia de la pantalla de padres lleva la partida y, en el campo `mundo`, los cambios de todos los mundos. Recuperar una copia
  sustituye todo. Las copias de la V1 también sirven.
- Tras cada guardado del mundo aparece un momento un disquete pequeñito junto al botón de volver (sin texto).

## La aldea y los amigos (1.1-5)
- `village()` en `createHomeGen` elige (una vez, a partir de la semilla) un claro llano de pradera a unos 30-45 bloques de la isla. `column()` aplana el terreno (25x25 más 8 de rampa), `treeAt` y las plantas lo respetan y `fill()` pone casas, caminos, pozo, farolillos y flores. Los cambios del jugador se aplican después, así que ganan siempre.
- `src/blocks/bots.js`: 4 amigos (avatar.js), máquina simple (pasear/quieto/saludar/construir/seguir), peticiones con bloques fantasma y regalo. Estado en `save.villagers` { met, follower, done, bp, bots:{id:{done,req}} }. El constructor edita con `world.set` solo dentro de la aldea.

## Cómo se añaden las cosas de la V1.1
- **Biomas (hecho en 1.1-4)**: `biome(x, z)` en `createHomeGen` (gen.js) es pura. El clima son dos ruidos muy anchos (temperatura y humedad, ~100-200 bloques)
  que cerca de la isla (< ~80 bloques) se acercan a lo templado: allí solo hay pradera/bosque. Pradera, bosque, desierto (arena, arenisca, arena roja, cactus, matorral,
  dunas), nieve (nieve, colinas, pinos, lagos helados con HIELO), setas (musgo turquesa/morado, setas gigantes, setitas brillantes), playa (orilla de arena, palmeras, conchas),
  montaña (cordilleras en cresta, piedra y cima nevada, tope y = 58) y río (cinta alrededor de una curva de nivel del ruido, lecho a SEA-3, orillas de arena, se apaga en lo alto).
  `land()` suma el relieve de cada bioma con pesos suaves (sin escalones). Árboles y plantas por bioma en `treeAt`/`fill` (alcance máximo 3 bloques: las celdas vecinas se miran igual).
  Los bloques nuevos (ids 24-38) están en world.js y sus tiles (26-45) en textures.js (atlas de 4x12).
- **Materiales (1.1-3)**: nuevos ids en `BLOCKS` (world.js) y tiles en textures.js. Los ids caben en un byte (hasta 255).
- **Cuevas y minerales (1.1-7)**: en `fill`, después de las columnas, vaciar con ruido 3D bajo tierra (añadir `noise3` a noise.js)
  y sembrar minerales por altura. Todo dentro del trozo, sin mirar a los vecinos.
- **Submundos (1.1-12/13/14)**: un generador nuevo por mundo (`{ sea, spawn, fill }`) y una entrada en `WORLDS`
  ('under', 'sky', 'moon') con su semilla y su cielo. La escena se abre con `go('build', { world: 'sky' })`.
  Gravedad baja de la luna: parámetro del mundo que lea `player.js`.
- **Luz de antorchas (1.1-7/1.1-11)**: el mallado ya tiene el brillo por vértice; se puede añadir un nivel de luz por bloque al mallar.
