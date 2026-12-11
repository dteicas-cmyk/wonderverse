## 2026-12-05 · Arreglo: pantalla de despedida sin salida (wv-1.1.5)
- La pantalla 🎉👋 (fin de sesión o límite diario de 30 min) no tenía botones y parecía colgada.
- Ahora: candado 🔒 a padres; con límite se ve 😴🌙; sin límite, ▶️ vuelve a empezar.
- Padres: límites 90, 120 y "Sin límite", botón "➕ 30 min más hoy"; "Volver al juego" vuelve a la pantalla inicial.

## Próxima tarea
Plan "Ciudad ampliada" (docs/PLAN.md). Hacer A-2: alrededores I = mundo más grande (~3 veces), bosque y lago con río, muelle y barca; comprobar rendimiento en iPad.
Pistas: el generador de la ciudad es src/blocks/city.js (createCityGen; ciudad x,z 0..200, suelo y=24, bosque y mar fuera; col(x,z) da altura y tipo de suelo; lista `items` con cajas para pintar solo lo que toca el trozo). Para agrandar hay que ampliar el "mar de bosque" más allá de 200 (hoy el terreno baja al mar a d>38) y ajustar worlds.js (`heliBounds` {x0,z0,x1,z1} = hasta dónde vuela el helicóptero, y `heliCeil` = 64; moto/jeep no tienen límite propio). El muelle y la barca de la playa ya existen (pier() en city.js); el lago con río nuevo debería ir en una zona con bloques de agua (B.WATER, y <= 23). Los vehículos se paran en la orilla (vehicle.js wet()); el helicóptero flota 1,5 bloques sobre el agua. Pruebas de C-4 en /tmp/c4 (puerto 9604, se pierden entre sesiones): entrar con import('/src/core/router.js').then(m=>m.go('build',{world:'city'})) y usar window.__wvDebug (heli, mountHeli(), heliBtn, upBtn, downBtn, heliIn, toPlot()).
Pendiente de C-4: el helicóptero puede quedar posado con un borde fuera del tejado (se posa en el bloque más alto bajo su huella); la caja de choque es cuadrada (cola y palas atraviesan paredes); si se deja en el aire (recargar volando) baja solo al acercarse el jugador; sin probar con dedos reales en iPad (botones probados con toques simulados); zumbido del rotor sin oír en el navegador de pruebas.
Pendiente de C-3: el jeep puede subirse a la valla de la parcela (escalón de 1); las rampas de la colina no se probaron a fondo; no se confirmó que el jeep se pare en el agua de la playa. Sin ruido de motor.
Pendiente de C-2: la moto se ve pequeña de lejos.
Pendiente de C-1: farolas muy grandes vistas desde fuera; la bahía de la playa es un rectángulo; dos calles acaban en arena junto a la playa; mascota, encargos, amigos y hallazgos solo en el mundo libre. Sin probar en iPad real.
Pendiente de noches anteriores (V1/V1.1): probar con Ian en el iPad real; deshacer no se guarda al recargar; fantasmas visibles a través de paredes.

## Historial
### 2026-12-11 · Ciudad Noche C-4 / A-1 · Helicóptero
- Helicóptero de diseño propio (src/blocks/heli.js): rojo y blanco, cabina de cristal translúcido con el personaje sentado, patines, rotor principal de 4 palas y rotor de cola que giran más rápido al volar (disco borroso a tope). 6 llamadas de dibujo. Física propia de vuelo con la misma interfaz que vehicle.js (place, hit, update, seat, canExit...).
- Controles: joystick adelante acelera (13 m/s, fácil 7,5), izquierda/derecha giran suave, atrás frena y marcha atrás lenta; sin tocar nada se queda flotando. Botones ⬆️ y ⬇️ de 120 px a la derecha (donde van poner/quitar, ocultos al montar), mantener = continuo; teclado Espacio/E sube, Mayús/Q baja. Baja frenando justo antes de posarse (suave), techo en y=64 (40 sobre la ciudad), límites del mundo (worlds.js heliBounds). Rebota suave en paredes. Sobre el agua flota 1,5 bloques encima y no se puede bajar; solo se baja posado en suelo/tejado (si no, botón apagado). Cámara a 10,2 y más alta.
- Helipuertos pintados con bloques (city.js HELIPADS): parcela de Ian (117,125, el helicóptero aparece aquí) y tejados de parque de bomberos, tienda y gasolinera. Botón 🚁 con ⬆️/⬇️ como la moto y el jeep; guardado save.build.heli {x,y,z,yaw,riding}; 🏠 lo devuelve al helipuerto de la parcela.
- Zumbido suave del rotor (audio.js rotorHum), más bajo con la distancia y casi mudo en modo calma.
- sw.js a wv-c.4 (+ heli.js).
- Pruebas (1180x820 y 820x1180, táctil): 0 errores de consola y 0 peticiones fallidas; subir con botón táctil (mantenido 2,5 s: +4,5 bloques en el arranque, 5,5 m/s), teclado, hover al soltar, 13 m/s; techo 64 y límite este 360; se posa en el tejado de bomberos (y=32), tienda (29), gasolinera (29) y en la calle (25); sobre el mar queda a 25,5 (agua en 24); rebota contra una casa (speed negativa y parado a 143,4 con pared en 141); bajar y volver a montar; tras recargar sigue en el tejado; 🏠 lo devuelve a (117,5; 25,01; 125,5); moto y jeep se montan y bajan. Joystick táctil real (CDP) mueve el helicóptero. 72-77 llamadas de dibujo en la ciudad (antes 59; 6 son del helicóptero), ~20-30 fps en el navegador de pruebas sin GPU. Capturas c4-heli-parcela, c4-heli-vuelo y c4-heli-tejado.

### 2026-12-11 · Ciudad Noche C-3 · Jeep
- Código común de vehículos (src/blocks/vehicle.js); la moto pasa a usarlo sin cambiar (15 asfalto / 7 césped, fácil 9 / 5).
- Jeep propio (src/blocks/jeep.js): verde oliva, barra antivuelco, rueda de repuesto, 4 ruedas grandes (las delanteras giran), 1,9 bloques de alto. 12 m/s en asfalto y 11 por el campo (fácil 8 / 7). Sube escalones, salta al acabar una rampa o en una cresta a velocidad (≈1 bloque de alto, ≈0,85 s en el aire) y aterriza con rebote de suspensión y sonido suave. Rebota suave en paredes.
- Pasajero: un amigo sentado al lado (avatar con otros colores); botón 🧒 de 96 px con ➕/➖, solo yendo en el jeep. No hay mascota 3D en la ciudad todavía.
- Tres rampas de madera (city.js RAMPS): dos en la colina y una en la pradera, con el camino despejado de árboles.
- Garaje: moto y jeep aparcados uno al lado del otro; los dos salen por la puerta. 🏠 devuelve ambos. Botón 🏍️/🚙 en el mismo sitio (se muestra el del vehículo cercano); arreglado el solape de botones de la derecha.
- Guardado save.build.jeep {x,y,z,yaw,riding,passenger}; tras recargar sigue igual.
- sw.js a wv-c.3 (+ vehicle.js, jeep.js). Pruebas 1180x820 táctil: 0 errores de consola, 0 peticiones fallidas, 59 llamadas de dibujo, 60 fps en el navegador de pruebas. Capturas c3-garaje y c3-jeep en los archivos del proyecto.

### 2026-12-10 · Ciudad Noche C-2 · Moto y garaje
- Garaje en la parcela (city.js garage(), como bloques del generador; los cambios del jugador ganan): ladrillo, ventana al fondo, tejado rojo, luz, entrada abierta al sur de 6 de ancho.
- Moto de diseño propio (src/blocks/moto.js): cajas con color por vértice, naranja con franja crema, ruedas que giran, se inclina al girar; 4 llamadas de dibujo. El personaje va sentado (avatar.js pose sit).
- Botón 🏍️ de 112 px con ⬆️/⬇️ (sale a < 3 bloques o montado); tocar la moto también sube. Joystick adelante acelera solo; izquierda/derecha giran; atrás frena y marcha atrás lenta. Asfalto/acera 15 m/s, césped/tierra/arena 7 (modo fácil 9 y 5). Sube escalones de 1, rebota suave contra paredes, se para en la orilla del agua. Cámara detrás a 6,2 y más alta, vuelve sola tras arrastrar. Montado se ocultan poner/quitar, barra, deshacer, mira y salto. Solo en la ciudad.
- Guardado: save.build.moto {x,y,z,yaw,riding}; tras recargar sigue donde estaba (y montado si lo iba). 🏠 baja y devuelve la moto al garaje.
- sw.js a wv-c.2 (+ moto.js). Pruebas 1180x820 táctil: 0 errores de consola (solo avisos del navegador de pruebas al hacer capturas), 0 peticiones fallidas; velocidades medidas 15 / 7 / 9 (fácil); choque contra casa sin entrar en sólido; bajar junto a pared libre; recarga OK; mundo libre sin moto; 57 llamadas de dibujo. Capturas c2-moto y c2-garaje en los archivos del proyecto.

### 2026-12-09 · Ciudad Noche C-1 · Ciudad y parcela
- Mundo nuevo 'city' (src/blocks/city.js, createCityGen; entrada en worlds.js con resume:false). Ciudad llana de ~200x200 bloques (suelo y=24) con calles de asfalto cada 48 bloques, línea blanca discontinua, pasos de cebra, aceras y farolas. Manzanas con casas de vecinos de varios colores, tienda con toldo de rayas, parque de bomberos con torre y camión, parque con estanque y columpio, plaza con fuente, gasolinera, almacén del puerto. Al sur: playa con casetas, palmeras, muelle de madera con barca y faro. Al este: colina con camino de tierra y bandera en la cima. Alrededor: bosque y mar.
- Parcela de Ian: x 107..130, z 107..130, césped con valla (entrada de 4 al oeste), buzón y sitio para el garaje (piedra con borde amarillo).
- Bloques nuevos: 53 asfalto, 54 línea blanca, 55 acera (tiles 60-62; el atlas queda lleno).
- Construir entra ahora en la ciudad, siempre en la parcela mirando a la calle. Botones nuevos a la izquierda (92 px): 🏠 vuelve a la parcela; 🌲 va al mundo libre (biomas, todo lo de antes intacto) y allí se convierte en 🏙️ para volver. Flecha 🏠 en el borde si la parcela está a más de 12 bloques. El mundo elegido se guarda (save.build.world).
- sw.js a wv-c.1 (+ city.js). Pruebas 1180x820 táctil: 0 errores de consola, 0 peticiones fallidas; bloque puesto en la ciudad persiste tras recargar; lo construido en el mundo libre sigue al volver; trozo de ciudad 0,03 ms de media (máx. 0,32); 48 llamadas de dibujo en la ciudad. Capturas c1-parcela, c1-calle, c1-puerto, c1-arriba en los archivos del proyecto.

### 2026-12-08 · V1.1 Noche 1.1-6 · Materiales nuevos
- 14 bloques nuevos (ids 39-52, tiles 46-59; el atlas pasa a 4x16): carbón, hierro, oro, gema azul, cristal rosa, arcilla y lana de 8 colores (roja, naranja, amarilla, verde, azul, morada, rosa, blanca). Texturas por código: minerales = piedra con motas grandes y vivas; lana con tejido suave.
- Generación (gen.js, ores()/clump()): vetas de 7 o 19 bloques bajo tierra según profundidad (carbón cerca de la superficie, hierro medio, oro más hondo, gema lo más hondo y raro); vetas a la vista en caras de montaña (también cristal rosa en zonas altas nevadas) y en lechos de río; arcilla en manchas bajo el agua poco honda a más de 70 bloques de la isla. Isla idéntica (0 bloques distintos en columnas 0..47); fuera de ella solo cambian minerales/arcilla. Por 100 trozos: carbón 6505, hierro 4196, oro 1154, gema 302, rosa 93, arcilla 240. Trozo: 0,25 ms (antes 0,18).
- Picar por primera vez un mineral, cristal rosa o arcilla lo desbloquea: icono grande que salta, brillitos y sonido de fiesta, y entra en la barra (src/blocks/finds.js, solo mundo de casa).
- Lana: los amigos de la aldea la regalan, intercalada con los regalos de antes (nieve, lana roja, arenisca, lana azul…).
- sw.js a wv-1.1.6 (+ finds.js). Pruebas 1180x820 táctil: 0 errores de consola, 0 peticiones fallidas; desbloqueo persiste tras recargar.
- Problemas/pendiente: las vetas a la vista más vistosas están en montañas lejanas (200+ bloques); cerca de casa hay que cavar unos bloques para dar con carbón. El cristal rosa es opaco (no translúcido). Sin comprobar en iPad real.

### 2026-12-05 · V1.1 Noche 5 · Bots amigos
- Aldea ("aldea" en gen.js, village()): claro llano de pradera a ~30-45 bloques de la isla (con la semilla 1, centro en x=77, z=65, al este-sureste de la isla). Casitas de ladrillo/madera con puerta y ventanas, plaza de piedra con pozo, caminos de tierra, farolillos, flores y un solar para construir. El terreno se aplana en column() y la aldea se pone en fill(); los cambios del jugador siempre ganan.
- Cuatro amigos (src/blocks/bots.js) con el cuerpo de avatar.js (pelo, piel, camiseta y gorro propios; avatar.js ahora acepta hairC/skinC/pants y los gestos wave/face). Pasean, saludan al acercarse (3,4 bloques, bocadillo 👋😊) y piden N bloques (bocadillo con dibujo del bloque, número y ❓) con bloques fantasma; al cumplirlo regalan un bloque nuevo (save.unlocked, barra de bloques). Tocar a un amigo hace lo mismo. Botón grande 👣/🏠 (100 px) para que uno acompañe al niño o vuelva a casa. Si se atascan, vuelven a casa sin ruido. Solo se mueven cerca (< 48 bloques) o si acompañan. Flecha 🏘️ en el borde hasta conocer a alguien.
- El constructor pone un bloque cada 2,4 s en su solar (4 construcciones pequeñas, 50 bloques en total, guardados como cambios normales; progreso en villagers.bp).
- Carreras: 3 robots rivales (src/race/rivals.js) con piloto automático (carril, salto antes de huecos y escalones, muelles), velocidad pegada a la del niño con goma elástica: se cruzan de puesto; en modo fácil van un poco detrás. Al final, medallas 🥇🥈🥉🏅 para todos (solo celebración) y los rivales celebran en la meta.
- Pruebas: carreras de queso, hielo y setas con simulación: 0 caídas, 0 rescates, minY = 0; aldea, petición, regalo, seguir y constructor persisten tras recargar; 0 errores de consola. sw.js a wv-1.1.4.
- Problemas: la prueba antigua "walk + auto-step" de v11.js camina desde (80,60) hacia el este y ahora choca con la casa de la aldea (no es un fallo del juego; mover ese punto). Los amigos no ayudan a construir (opcional, no hecho). Sin comprobar en iPad real.

### 2026-12-05 · V1.1 Noche 4 · Biomas
- El mundo tiene ahora paisajes distintos: pradera y bosque (con abedules y arbustos) alrededor de casa; desierto (arena, arenisca, arena roja, cactus, matorrales, dunas), nieve (colinas nevadas, pinos, lagos helados), bosque de setas (musgo turquesa y morado, setas gigantes de dos colores, setitas que brillan), playas con palmeras y conchas, montañas altas de piedra con la cima nevada, y ríos que serpentean con orillas de arena.
- Dónde está cada uno (z positivo = sur, la salida de la isla mira al sur): bosque a ~100 bloques al norte; ríos a ~70 al oeste-suroeste; nieve a ~120 al este; setas a ~120 al norte y noreste; desierto a ~125 al suroeste; montañas a ~190 al noreste (y otras al oeste/suroeste). Alrededor de la isla (hasta ~80 bloques) solo pradera, bosque y playas: arranque amable. Reparto aprox. del mapa: pradera 15 %, bosque 18 %, nieve 16 %, montaña 12 %, playa 11 %, desierto 8 %, setas 6 %, río 4,5 %, mar 10 %.
- Cómo: clima con dos ruidos anchos (temperatura/humedad) en createHomeGen; cada bioma suma su relieve con pesos suaves (sin paredes entre biomas; salto máximo entre columnas vecinas 5 bloques, solo en orillas de río y montañas). Montañas: máscara ancha + ruido en cresta, tope y=58. Ríos: cinta alrededor de una curva del ruido, se apagan en terreno alto. Todo es función pura de (x, z) y los árboles usan la misma rejilla de candidatos (alcance 3), así que cada trozo sigue generándose solo. La isla (columnas 0..47) y sus cambios no se tocan; el paisaje pradera cercano conserva la misma fórmula.
- 15 bloques nuevos (ids 24-38: nieve, arena roja, arenisca, cactus, abedul, agujas, musgo, musgo morado, tallo, tapa turquesa, setita, matorral, palmera, palmas, concha) con tiles 26-45; el atlas pasa a 4x12 tiles. El hielo del lago reutiliza HIELO (translúcido). No se añadió nada a la barra de bloques.
- Rendimiento: 0,26 ms por trozo en node (objetivo < 8 ms); llamadas de dibujo similares (35-58 en navegador de pruebas con SwiftShader).
- sw.js: VERSION wv-1.1.3 (sin archivos nuevos). Archivos: src/blocks/gen.js, world.js, textures.js, src/scenes/build.js (nombres), docs.
- Pruebas (scratchpad v14/stats.mjs, v14/shots.js, v11/v11-9404.js, n3-9404.js, puerto 9404, 1180x820 y 820x1180 táctil): regresión V1.1 completa OK (isla igual, cambios guardados, poner/guardar, copias), 0 errores de consola y 0 peticiones fallidas. Capturas b-desierto, b-nieve, b-setas, b-bosque, b-montana en el scratchpad.
- Pendiente: en n3 un par de pruebas de animación/visibilidad fallan a ratos por lentitud de SwiftShader (distintas cada vez; pasan en otra pasada); la captura de montaña no es muy lucida; los bordes de bioma pueden mezclar árboles (p. ej. palmera junto a seta); probar en el iPad real.

### 2026-12-05 · V1.1 Noche 3 · Cámara desde fuera
- Vista en tercera persona por defecto (también en partidas antiguas, una vez): cámara a 4 m detrás y ~2 m arriba, algo hacia el hombro derecho para que el punto de mira no tape al personaje. Arrastrar a la derecha gira la cámara alrededor (inclinación -1,2..+0,55 desde fuera). El personaje mira hacia donde anda; al poner/quitar mira hacia donde mira la cámara.
- Cámara sin atravesar paredes: rayo desde la cabeza hacia la cámara (6 puntos por paso de 12 cm); se acerca justo antes del primer bloque (se pega al instante, se aleja suave). Si queda a menos de ~1,7 m el personaje se desvanece y a <0,8 m desaparece.
- Apuntado: rayo desde la cámara por el centro de la pantalla, solo vale si el bloque está a ≤ 6,4 m de la cabeza del personaje. Contorno, cara fantasma, poner/quitar, encargos de la mascota, jardín, agua, subida automática, correr y deshacer siguen igual.
- Personaje propio (src/blocks/avatar.js, diseño propio de cajas): cabeza grande con cara dibujada en canvas, mochila, brazos y piernas que se balancean según la velocidad real, pose de salto, balanceo al estar quieto, brazo que golpea al poner/quitar, sombra en el suelo. 7 llamadas de dibujo (comprobado: +7). Geometría con colores por vértice, sin luces.
- Botones grandes en la columna izquierda (92 px, solo iconos): muñequito = elegir aspecto (panel con 8 colores de camiseta y 5 gorros: ninguno, gorra, corona, gorro de lana, sombrero; src/blocks/avatarui.js); ojo/muñequito con marco = cambiar de vista. Se guarda en save.avatar {shirt, hat} y save.settings.view ('third' | 'first'). Abrir el panel pasa a vista desde fuera.
- sw.js: VERSION wv-1.1.2 y los dos archivos nuevos.
- Probado (scratchpad n3.js, n3b.js; 1180x820 y 820x1180 táctil): vista por defecto, cambio y persistencia tras recargar, poner/quitar donde apunta, cámara contra un muro (nunca dentro de un bloque girando 360°), colores y gorro persisten, encargo de la mascota, agua, jardín; 0 errores de consola, 0 peticiones fallidas.
- Pendiente: probar en el iPad real; dentro del agua el personaje solo hace una pose de nadar sencilla; la cámara puede quedar pegada a la cabeza en rincones estrechos (a propósito).

### 2026-12-05 · V1.1 Noche 2 · Más rápido, sin voz y con flechas
- Pedido de Diego (Ian está acostumbrado a jugar): más ágil, sin la voz robótica y con guías visuales.
- Construir: andar +40 % (5,9 m/s), mirar +30 % (sensibilidad .0065), salto más seco (misma altura, gravedad 32). Correr x1,6: empujar el joystick hasta el borde (se enciende un aro amarillo) o Shift en ordenador; sin botón nuevo. Poner/quitar ya era inmediato (actúa al tocar, sin retardos). Modo fácil: velocidades de antes y sin correr (Player(world, easy), Controls(host, easy)).
- Carreras: salida 7 m/s, aceleración .6 (antes 5 y .3), máxima 12,5/13,5/14 según nivel (antes 9,5-11); modo fácil igual que antes (5, .3, máx. 8). adapt.raceTune da v0, acc y vmax. Comprobado con el robot de pruebas (n14b): muelles de las 3 pistas aterrizan a 7, 14 y 18,5 m/s (turbo) a 60 y 20 fps; las 3 pistas terminan sin caídas ni burbujas.
- Voz apagada por defecto (settings.voice=false) y migración única (save.voiceOff1): las partidas antiguas pasan a sin voz una sola vez; en padres "Voz" vuelve a encenderla (Bajo/Normal). Prueba: nada se habla por defecto; al encenderla vuelve a hablar.
- Bocadillos (ui.js showBubble): globo redondo con 1-3 dibujos, rebotito, sonido "pop" y desvanecer; con ancla sale sobre la mascota (en construir sigue su posición 3D). say(texto, { icons, anchor }) lo muestra siempre (con o sin voz). Cada frase tiene dibujos: encargo 🏠❓ (🗼❓, 🌉❓), "ese no" ❌+bloque, conseguido 🎉⭐, nuevo bloque/regalo 🎁✨, mira allí 👀👉, nuevo planeta 🪐✨, pronto 🔒⏳, rescate carita del amigo+❤️, frases de la mascota ❤️😄🎈🤗, huevo 🥚🏠👆, descanso 😴💤, despedida 👋 y otros.
- Flechas: pointArrow (flecha que rebota o manita que toca), edgeArrow (flecha en el borde para algo fuera de vista), pointIdle (manita tras rato sin tocar). Isla: botón de la mascota (esquina inferior izquierda, 80 px) -> bocadillo 🏠👉 y flecha sobre La plaza; manita sobre La plaza a los ~2,5 s la primera vez (sin mascota) y sobre una zona tras 8 s sin tocar después. Construir: con encargo y sitio fuera de pantalla, flecha en el borde con el dibujo del encargo (se oculta si se mira o se está a <4 bloques); la baliza del jardín sigue. Garaje: manita sobre jugar tras 6 s. Modo calma (html.calm): sin rebotes ni pulsos, solo aparecen.
- Archivos: src/core/ui.js, audio.js, save.js, adapt.js; src/blocks/player.js, controls.js, jobsui.js, collect.js; src/scenes/build.js, island.js, plaza.js, race.js, start.js, rest.js, goodbye.js, parents.js; src/games/memory.js; src/race/runner.js; src/style.css; sw.js (VERSION wv-1.1.1, sin archivos nuevos).
- Pruebas (scratchpad n2.js, puerto 9202, 1180x820 y 820x1180 táctil): 0 errores de consola, 0 peticiones fallidas; bocadillos de encargo, ese no, final, regalo, pronto; flecha de la isla sobre La plaza; flecha de borde; manitas; correr con el joystick. Capturas: scratchpad n2-bocadillo.png y n2-flecha.png.
- Notas: en 1180x820 la medida de velocidad a pie dio 4,1 (chocó con el plano del encargo), en 820x1180 dio 5,9 a pie y 9,6 corriendo. Los bocadillos usan emojis del iPad. Falta probar en el iPad real el tacto del joystick al correr y la velocidad de las carreras con Ian.

### 2026-12-04 · V1.1 Noche 1 · Mundo grande y guardado
- Mundo por trozos de 16x16 columnas y 64 de alto, mar en y=22, unos 500x500 bloques (luego mar abierto). Se genera al momento desde una semilla (ruido propio en src/blocks/noise.js) y se carga/dibuja alrededor del jugador poco a poco (radio 5 trozos, niebla en el borde); los trozos lejanos se liberan. Si un iPad va muy lento, el radio baja solo a 4 o 3.
- La isla de la V1 sigue en el centro, igual bloque a bloque, 16 bloques más arriba; alrededor, lago poco hondo con 4 barras de arena hacia un paisaje de colinas suaves con árboles y flores. Gancho biome(x, z) listo para la próxima noche.
- Varios mundos: src/blocks/worlds.js (hoy solo 'home'); cada mundo con su semilla, generador, cambios y posición (save.worlds[id].pos). El jardín sigue usando el de casa.
- Guardado desde el primer momento (src/blocks/store.js): cambios por trozo en IndexedDB (400 ms tras el último cambio y al momento al ocultar/cerrar), diario síncrono en localStorage por si se recarga o se cierra de golpe, y copia de emergencia en localStorage si IndexedDB falla. Disquete pequeñito junto al botón de volver tras cada guardado (sin texto).
- Partidas de la V1: cambios, encargo y posición suben 16 bloques y pasan a los trozos (se apuntan en el diario antes de quitarlos de la partida). Copias de padres: ahora llevan los cambios de todos los mundos (campo "mundo"); las copias viejas también se recuperan. "Borrar partida" borra también los mundos.
- Mallado más rápido (copia con borde de los vecinos, sin caras del fondo del mundo). sw.js VERSION wv-1.1.0 con noise.js, store.js y worlds.js.
- Archivos: src/blocks/world.js, gen.js, mesher.js, edit.js, jobs.js, collect.js, player.js, noise.js (nuevo), store.js (nuevo), worlds.js (nuevo); src/scenes/build.js, parents.js; src/core/save.js, ui.js; src/style.css; sw.js; docs/MUNDO.md (nuevo).
- Pruebas (scratchpad v11/v11.js, puerto 9101, 1180x820 y 820x1180 táctil): partida V1 con cambios -> aparecen en la isla; poner y recargar al instante; poner, ocultar y recargar; bloque a 200+ bloques, volver (trozo liberado), recargar e ir: sigue; copia -> borrar todo -> recuperar: todo vuelve (también otro mundo de prueba y una copia V1); sin IndexedDB va a localStorage y luego pasa a IndexedDB; jardín, encargos, agua, subir escalones, deshacer, partidas raras: bien. 0 errores de consola, 0 peticiones fallidas.
- Rendimiento (swiftshader, no es el iPad): antes 10-31 llamadas de dibujo, 8-14 mil triángulos, 48-60 fps; ahora 42-84 llamadas, 28-65 mil triángulos, 34-60 fps (se ve mucho más lejos). Paseo y viaje rápido de 300 bloques: sin tirones largos (peor fotograma ~33-50 ms), memoria estable (~145-156 trozos, 21 MB).
- Capturas: scratchpad v11-mundo.png y v11-guardado.png.
- Pendiente/notas: comprobar en el iPad real fluidez y que IndexedDB guarda tras cerrar la app desde el selector; deshacer sigue sin guardarse al recargar; en el jardín las cosas solo salen en la isla.

### 2026-12-04 · Noche 20 · Revisión final
- Revisado (modelo potente): guardado y migración (save.js), premios (rewards.js) y carrera (race.js), audio/voz en iOS, pérdida del contexto 3D, toques/zoom/zonas seguras (style.css, index.html, main.js), service worker (sw.js) y reglas de diseño (sin texto para el niño fuera de padres, botones ≥ 80 px, sin límites de tiempo, sin rachas/notificaciones, sin red: no hay fetch/XMLHttpRequest/WebSocket fuera de sw.js, sin nombres de la familia en src/). Premios: hitos fijos, se dan una vez, sin azar: correcto.
- Arreglado (cambios pequeños):
  - save.js: la migración ya no se rompe con partidas raras (pet sin xp, games/playLog/rewards/unlocked/garden a null o de otro tipo): cada campo mal formado se cambia por el de una partida nueva sin perder lo demás. Probado con node y con las 4 partidas antiguas de n19.
  - audio.js: el audio se despierta en cualquier toque si está dormido (antes solo el primer toque; iOS lo "interrumpe" al volver de segundo plano y se quedaba mudo). La voz se calla al pasar a segundo plano.
  - Contexto 3D: router.js tiene watchGL(canvas); construir/jardín y cohete lo usan. Si se pierde el contexto WebGL, la escena se vuelve a montar sola (enseguida si la app está visible, o al volver a primer plano). Una carrera a medias vuelve al garaje (no se pierde nada guardado). Probado con WEBGL_lose_context: 0 errores.
  - sw.js: la instalación descarga los archivos sin la caché HTTP (cache: 'reload'), para que una VERSION nueva no guarde archivos viejos. VERSION wv-0.20.0. Las cachés viejas ya se borraban al activar.
- Pruebas: n19 (puerto 8920) a 1180x820 y 820x1180 táctil + 4 partidas antiguas: 0 errores/avisos, 0 peticiones fallidas.
- Riesgos para mirar en el iPad real: (1) que suenen voz y sonidos tras el primer toque, también después de salir a la pantalla de inicio y volver (con el interruptor de silencio del iPad activado los sonidos no suenan; la voz sí puede); (2) salir de la app en mitad de construir o de una carrera y volver: el 3D debe verse (si se queda negro, tocar la flecha de volver y entrar otra vez); (3) al publicar cambios, la app se actualiza al abrirla dos veces (la primera descarga, la segunda usa lo nuevo); "Guardar copia" en padres abre el menú de compartir de iOS.

### 2026-12-04 · Noche 19 · Pruebas completas
- Probado con Playwright (scratchpad n19.js, puerto 8819) a 1180x820 y 820x1180 táctil, partida NUEVA: inicio, plaza (romper el huevo con 3 toques, 3 juegos visibles), volver a la isla, A construir (poner y quitar bloque, deshacer, pedir y dejar encargo), jardín (recoger un objeto), garaje (elegir color, carrera del queso hasta la meta con el robot por los ganchos, estrellas y amiguito guardados), regalo (queso con 45 estrellas), pantalla de padres (pregunta, ajustes activados, "Guardar copia" descarga un JSON válido) y recarga: todo se conserva (mascota, color, estrellas, premio, ajustes).
- Partidas antiguas ({version:1} con solo mascota, sin race/settings/rewards, y con build/garden/race/settings/robot a null): cargan sin errores y entran en plaza, jardín, construir, cohete y padres.
- Consola: 0 errores/avisos, 0 peticiones fallidas en las 3 tandas. Rendimiento (swiftshader, sin GPU): construir 32-34 llamadas de dibujo, jardín 20-22, carrera 23-27; fps 20-58 según la máquina de pruebas (no es el iPad).
- sw.js: los 70 archivos de FILES existen y todo .js de src/ (y sus import relativos) está en FILES. Nada que arreglar, no se ha tocado código ni VERSION (sigue wv-0.18.0).
- Fallos encontrados: ninguno real. Solo detalles de mi script (el premio se concede unos segundos después de entrar al garaje, no al instante; la plaza no tiene canvas).
- Capturas: scratchpad n19-isla.png (isla) y n19-vertical.png (garaje en vertical).

### 2026-12-04 · Noche 18 · Sonidos y voz
- Revisión de todas las frases (grep say( en src/): arreglados signos de exclamación y frases cortas. Cambios: "¡Hi hi!" -> "¡Ji, ji!"; "¡Hola! Soy tu amigo" -> "¡Hola! ¡Soy tu amigo!"; "¡Hola! Vamos a la isla" -> "¡Hola! ¡Vamos a la isla!"; "Estoy un poco cansado. ¿Descansamos?" -> "¡Estoy un poco cansado! ¿Descansamos?"; "Elige tu color" -> "¡Elige tu color!"; "Mira, he crecido!" -> "¡Mira, he crecido!"; contador del jardín "Una, Dos..." -> "¡Una!, ¡Dos!...". Ninguna frase contiene nombres ni datos de la familia.
- Frases que se repiten sin parar con límite de tiempo: audio.js say(texto, { key, gap, soft }) guarda la última vez por clave. Estrella (5 s), frases de la mascota (2,5 s), nombre de bloque en la barra de construir (0,9 s), contador del jardín (1,5 s). "soft" no corta una frase que ya suena. Una frase nueva sustituye a la anterior (speechSynthesis.cancel).
- Voz: se elige es-ES al cargar y al llegar voiceschanged, y si aún no hay voz se busca al hablar; voiceVol 0 = silencio (probado). Audio: el AudioContext se despierta con el primer toque en cualquier sitio (pointerdown una vez) además del botón del huevo.
- Sonidos: todas las llamadas sfx('...') existen en audio.js (probado: ninguna lanza error).
- Archivos: src/core/audio.js, src/race/runner.js, src/scenes/start.js, rest.js, race.js, plaza.js, build.js, src/blocks/collect.js; sw.js VERSION wv-0.18.0 (sin archivos nuevos).
- Probado (Playwright 1180x820 táctil): frase de inicio y de plaza; tres toques seguidos en la barra solo habla una vez; say con clave y gap repetido solo habla una; voiceVol 0 no habla; carrera de queso: "¡Elige tu color!", "¡Estrella!" con espacio; 0 errores de consola, 0 peticiones fallidas. Captura: scratchpad/n18-race.png.
- Problemas/notas: en pruebas automáticas no se oye la voz real (solo se comprueba lo que se pide a speechSynthesis).

### 2026-12-04 · Noche 17 · Accesibilidad
- Zona de padres: "Sonido y voz" con botones de 3 pasos (sonidos: sin sonido / bajo / normal = save.settings.volume 0 / 0,4 / 0,8; voz: sin voz / bajo / normal = settings.voiceVol 0 / 0,45 / 1; voz en 0 no habla). Casillas de accesibilidad: alto contraste (settings.contrast), ayuda para daltonismo (settings.colorblind, ya existía) y movimiento reducido (settings.calm).
- Clases en <html> aplicadas al arrancar y al cambiar (src/core/access.js, nuevo en FILES; main.js lo llama al inicio): hc, cb, calm. Alto contraste: contornos oscuros y gruesos en botones redondos, sombras más marcadas en textos. Movimiento reducido: sin animaciones CSS (html.calm).
- Garaje de carreras: con ayuda para daltonismo, cada color lleva una forma (● rojo, ▲ azul, ■ verde, ★ amarillo, ◆ naranja, ♥ morado).
- Ajustes antiguos siguen cargando (save.migrate rellena los campos nuevos; settings.easy se conserva).
- Archivos: src/core/access.js (nuevo), save.js, audio.js, main.js, parents.js, race.js, style.css; sw.js VERSION wv-0.17.0.
- Probado (Playwright 1180x820 y 820x1180 táctil): cada casilla guarda, aplica su clase y persiste tras recargar; los niveles de sonido y voz se guardan; con las tres activas el arranque las aplica; con ellas apagadas no quedan clases; formas en el garaje visibles con ayuda activa; 0 errores de consola, 0 peticiones fallidas. Captura: scratchpad/padres-accesibilidad.png.


### 2026-12-04 · Noche 16 · Ayuda ante frustración y modo fácil
- Arreglo tras revisión: en la barra horizontal la flecha ▶ salía junto a ◀; ahora va al final (hotbar.js, comprobado con captura).
- Zona de padres: casilla "Modo fácil" (save.settings.easy). Efectos: carreras con velocidad máxima 8 m/s (en vez de 11), puente de ayuda tras 1 caída (en vez de 3), monstruos 35 % más pequeños y a mitad de velocidad, encargos de la mascota siempre del tamaño más pequeño y objetos del jardín siempre señalados.
- Carreras: adapt.raceTune() da vmax según el nivel (1: 9,5 / 2: 10,5 / 3: 11) o 8 en modo fácil; al terminar, adapt.record('race', caídas <= 2). 2 caídas en 40 s: la voz dice "¡Tú puedes!" y aparece el puente en ese hueco (calma). Caer nunca quita estrellas.
- Jardín: tras 20 s sin coger nada (o siempre en modo fácil) columna de luz y flechita saltarina sobre lo más cercano y la voz dice "¡Mira, allí!" (cada 25 s como mucho). Coger algo reinicia el contador.
- Encargo de puente: solo si hay estanque a menos de 22 bloques; si no, casita o torre (ya existía el cambio, se ha acortado la distancia).
- Barra de bloques en horizontal: con más de 6 bloques pasa a una sola fila con flechas de 80 px (◀ ▶, avanzan 5 bloques); en vertical sigue en rejilla.
- Archivos: adapt.js, save.js, parents.js, runner.js, track.js, monster.js, race.js, collect.js, jobs.js, jobsui.js, hotbar.js; sw.js VERSION wv-0.16.0 (sin archivos nuevos).
- Probado (Playwright 1180x820 y 820x1180 táctil): modo fácil se guarda desde padres; vmax 8 y puente tras 1 caída; normal vmax 9,5, puente en la 2.ª caída con calma, estrellas intactas; la meta registra games.race; baliza del jardín falsa al principio y activa tras 21 s, se reinicia al coger; barra con 22 bloques en una fila (720 px, flechas 80x80) y desplazamiento; puente lejos del estanque devuelve null; 0 errores de consola, 0 peticiones fallidas. Captura: scratchpad/ayuda-jardin.png. La captura de la barra salió en blanco (render lento); medidas por DOM correctas, sin revisar a ojo.

### 2026-12-04 · Noche 15 · Recompensas de estrellas
- Camino de premios en el garaje (arriba, solo iconos y números): ⭐ con el total y 4 regalos con barra que se llena: 40 🧀 bloque de queso, 100 🧊 bloque de hielo, 170 🧑‍🚀 traje espacial, 240 🍄 bloque de seta. Fijo y sin azar; se da una sola vez.
- Al volver al garaje (o entrar con estrellas ya ganadas) sale el regalo grande con brillitos y la voz dice "¡Un regalo!" y luego su nombre; si hay varios, uno tras otro (después del aviso de planeta nuevo, si lo hay). Guardado en save.rewards (ids) y los bloques en save.unlocked.
- Bloques nuevos (ids 21-23, tiles 23-25 del atlas): queso (amarillo con agujeros), hielo (translúcido, azulado con vetas) y seta (morado con lunares). Aparecen en la barra de "A construir" y se pueden poner.
- Traje: petSVG(form, emo, {suit}) dibuja burbuja de cristal con brillo, collar naranja y antenita; por defecto lo lleva si está ganado y save.pet.suit !== false. Se ve en la plaza y en el encargo de la mascota de "A construir". En la plaza, botón de casco 96 px (arriba a la derecha) lo pone o quita.
- Archivos: src/core/rewards.js (nuevo, en FILES), pet.js, plaza.js, race.js, world.js, textures.js, build.js; sw.js VERSION wv-0.15.0.
- Probado (Playwright 1180x820 y 820x1180 táctil): con 175 estrellas se dan queso, hielo y traje; subiendo a 265 la seta; persisten tras recargar; bloques en la barra y colocados con doPlace; traje en plaza y quitar/poner; 0 errores de consola, 0 peticiones fallidas. Capturas: scratchpad premios-garaje.png, mascota-traje.png.

### 2026-12-04 · Noche 14 · Monstruo amable y pulido de carreras
- Monstruo amable (src/race/monster.js): bola esponjosa de diseño propio (cuerpo redondo, pelusa clara, orejitas, ojazos, sonrisa, bracitos), una malla por monstruo, tinte por planeta (naranja queso, azul hielo, lila setas). 3 por planeta, se mece de lado a lado y rebota suave.
- Si el robotito lo toca: "boing" + risita, empujón de lado, saltito y un poco más despacio; nunca pierde estrellas ni cae. Si lo salta por encima: saluda, se ríe y salen chispitas. Tras 3 toques se aparta y se encoge (ayuda adaptativa).
- Muelles más tolerantes: velocidad mínima 13 m/s mientras dura el muelle, el robot se centra en el muelle al activarse y la física va con paso fijo (1/60 s). El arreglo real: antes se activaba hasta 0,9 m antes y a 12 m/s no llegaba al hueco de 6 m de setas.
- Sonidos nuevos en audio.js: boing y giggle (los demás eventos ya tenían: salto, muelle, turbo, estrella, burbuja...).
- sw.js VERSION wv-0.14.0 y monster.js en FILES.
- Probado (Playwright 1180x820 y 820x1180 táctil): todos los muelles de los 3 planetas aterrizan a 5 y 11 m/s a 60 y 20 fps; carreras completas de los 3 planetas con piloto automático (0 caídas, monstruos tocados sin perder estrellas); 3 caídas -> burbuja y puente en los 3 planetas; 0 errores de consola, 0 peticiones fallidas, 25-29 llamadas de dibujo. Captura: scratchpad/monstruo.png.

### 2026-12-04 · Noche 13 · Planetas de hielo y de setas, cohete en la isla
- Planeta de hielo (COURSES.ice, ~470 m, 85 estrellas): tramos más estrechos (5-6,5 m), huecos de hasta 3,5 m, escalones de medio metro, curvas, muelle sobre hueco de 9 m, 4 turbos, muelle de estrellas final. Suelo de hielo con textura dibujada por código (manchas, grietas, destellos), borde azul, cielo azul con planeta helado, decoración flotante: cristales, muñecos de nieve sin cara y trozos de hielo. Muelles azules y blancos.
- Planeta de setas (COURSES.mush, ~480 m, 94 estrellas): tramos de 4,5-5 m, huecos de hasta 4 m, un muelle sobre hueco de 6 m y otro de 9 m, curvas, 4 turbos. Suelo verde con lunares morados, cielo morado con planeta rosa, setas gigantes flotando; los muelles son setas (tronco crema, sombrero morado con lunares).
- Amiguitos (friend.js ahora por tipo, createFriend(THREE, tipo) y friendSvg(tam, tipo)): pingüinito de nieve azul con gorro rosa y pompón (hielo) y setita de sombrero morado con lunares (setas); diseños propios. Se guardan en save.race.friends.<id>.
- Desbloqueo: hielo se abre al rescatar al amiguito del queso; setas al del hielo. Cerrados = silueta gris con candado y la voz dice "¡Pronto!". Al abrirse uno, la próxima vez en el garaje salta con brillitos y dice "¡Nuevo planeta!" (una vez; save.race.seen). Voces: "¡El planeta de hielo!", "¡El planeta de setas!".
- Isla: el cohete es ahora un dibujo SVG propio sobre su zona (cuerpo crema, nariz roja, ventana, aletas, llama que parpadea). Al tocarlo tiembla (0,4 s) y despega hacia arriba (0,65 s) y entra al garaje (~1,1 s). Los amiguitos rescatados aparecen como caritas junto al cohete. Sin texto, zona de toque de todo el hexágono.
- sw.js VERSION wv-0.13.0 (no hay archivos nuevos). themes.js, sky.js (paletas de planeta), track.js, friend.js, race.js, island.js, style.css.
- Probado (Playwright, 1180x820 y 820x1180 táctil): carrera completa de hielo y setas con piloto automático hasta la meta, rescate y guardado; desbloqueo queso->hielo->setas; cohete a garaje; sin errores de consola ni peticiones fallidas; 23-25 llamadas de dibujo. Capturas en el scratchpad (hielo.png, setas.png, cohete-isla.png).
- Problemas/notas: la voz no se oye en pruebas automáticas; tramos resbaladizos no hechos.

### 2026-12-04 · Noche 12 · Primer planeta: luna de queso
- Pista nueva COURSES.cheese (~480 m, 16 banderas, 117 estrellas): llano y ancho al principio; muelle con arco de estrellas (d 62); primer turbo (102); curva; huecos de 2 y 2,5 m; escalones de medio metro; muelle sobre un hueco de 9 m (con puente de ayuda tras 3 caídas); curvas con subida, turbo y hueco de 4 m; muelle de estrellas altas antes de la meta (458). Estrellas en zigzag, líneas y arcos que premian saltar y los muelles.
- Temas por planeta (src/race/themes.js): colores, niebla, cielo y suelo por pista; la pista de prueba sigue con el tema antiguo. Suelo de queso con textura dibujada por código (agujeros), una malla; adornos: trozos de queso flotantes y ruedas con agujeros (una malla). Cielo con la Tierra (vértices con mar, tierra y nubes) y lunita; sky.js acepta opciones.
- Amiguito (src/race/friend.js): ratita lunar redonda de diseño propio (orejas, ojos grandes, barriguita, cola), en burbuja sobre una peana de queso tras la meta. Al cruzar la meta la burbuja explota, salta con vuelta, voz "¡Me has rescatado! ¡Gracias!" (luego "¡Gracias!") y la cámara se pone de lado para ver a los dos; después "¡Lo has conseguido!" y la tarjeta final con su carita. Se guarda en save.race.friends = {cheese:true}; mejores estrellas en save.race.stars[id].
- Garaje: tras elegir color, tres botones de planeta de 104 px (🧀 abierto; 🧊 y 🍄 en silueta gris con candado, sin presión: dicen "¡Pronto!"). La voz dice "¡La luna de queso!". Junto al botón: carita del amiguito rescatado y ⭐ mejor marca. La pista de prueba ya no sale en el garaje (sigue en el código; __wvRace.start('test')).
- Runner: cámara lateral con amiguito, retraso de la tarjeta final a 3,6 s, estrellas que quedan atrás se encogen (no tapan la cámara). track.js: Builder.texslab (geo.js), pista sin textura de atlas si el tema trae suelo propio; el puente de ayuda sigue con el atlas.
- sw.js VERSION wv-0.12.0 (themes.js, friend.js). save.js: race con stars y friends por defecto y mezcla en migrate (guardados viejos valen).
- Probado con piloto automático (Playwright, 1180x820 y 820x1180, táctil): carrera completa hasta la meta, rescate, guardado tras recargar, sin errores de consola ni peticiones fallidas. Llamadas de dibujo 23-25, ~27 mil triángulos; fps en swiftshader (software) 44 a escala 1 y ~20 a escala 2 (solo emulación).
- Problemas/notas: la voz no se oye en pruebas automáticas; en iPad real hay que ver si los 117 estrellas y el muelle de 9 m son justos para Ian.

### 2026-12-04 · Noche 11 · Robotito y motor de carreras
- Isla: cuarta zona "El cohete" (🚀, casilla de arena arriba a la derecha) -> escena 'race' (src/scenes/race.js).
- Garaje: robotito girando despacio en una plataforma, cielo de espacio con planeta con anillo, 6 círculos de color (96 px; la voz dice rojo, azul, verde, amarillo, naranja, morado; da una vuelta contento) y botón redondo de jugar (132 px). Color guardado en save.robot = {color}.
- Robotito propio (robot.js): cuerpo redondo, visor ancho con dos ojos brillantes, antena con bolita y hélice, mochila, brazos y piernas cortos. Animaciones: correr, salto (estirar/aplastar), giro de contento, flotar en burbuja, reposo con parpadeo.
- Carrera (runner.js, track.js, input.js): velocidad 5 -> 11 m/s suave, rayas de viento y campo de visión que se abre al ir rápido; guiar arrastrando en los 2/3 de abajo (relativo, suave; nunca se cae por los lados), toque corto = salto, botón de saltar de 124 px (mantener = algo más alto), teclado; coyote y buffer. Muelles, turbos, 43 estrellas (una malla instanciada, voz "¡Estrella!" de vez en cuando), banderas cada ~30 m. Caída = burbuja que flota hasta la última bandera, velocidad lenta, sin perder nada; 3 caídas en el mismo hueco = aparece un puente de ayuda. Pista de prueba ~250 m flotando en el espacio, meta con arco, confeti, "¡Lo has conseguido!", cámara que pasa delante, estrellas/total y botones 🔄 y 🔧. Mejor resultado en save.race = {stars:{test:n}}.
- Sonidos por código (audio.js): boing, aterrizaje, ding, muelle, turbo, burbuja, pop, bandera, ayuda, fanfarria.
- Rendimiento (swiftshader): 21-24 llamadas de dibujo, ~9-15 mil triángulos, 58-60 fps horizontal. Ganchos de prueba: window.__wvStats y window.__wvRace.
- sw.js VERSION wv-0.11.0 con los archivos nuevos. save.js: robot y race por defecto.
- Probado en 1180x820 y 820x1180 con toque (CDP) y teclado: guiado, saltos, estrellas, caída con burbuja, puente tras 3 caídas, meta, repetir, volver; color y mejor marca persisten tras recargar; sin errores de consola ni peticiones fallidas.
- Problemas/notas: el parpadeo de pantalla/voz no se prueba en automático; la sensación del salto y la velocidad hay que validarla en el iPad real. Con swiftshader el vertical bajó a ~43 fps (solo emulación).

### 2026-12-04 · Noche 10 · Revisión intermedia (modelo potente)
- Revisado: mundo de bloques, jugador, controles, edición, encargos, guardado y tiempo de juego. Rendimiento en tamaño iPad: 60 fps, 6-31 llamadas de dibujo; volver a mallar un trozo ~1,6 ms en ordenador (sin problema).
- Arreglos:
  - Caer al agua (estanque o mar) ya no lleva a la salida: vuelve al último sitio seco donde estuvo (sin agua alrededor), mirando hacia el mismo lado. Si ese sitio ya no vale, a la salida (player.js, build.js).
  - La mascota acompaña: sin encargo, si el jugador se aleja más de 5 bloques, va a ponerse a 2,5 de él (solo sobre tierra seca; el huevo no se mueve). Con encargo sigue esperando junto a la obra; tras la casita espera en la puerta hasta que el jugador se aleja (jobsui.js).
  - El tiempo de juego diario contaba por día UTC; ahora por día local (session.js).
  - Mallado sin crear arrays por vértice (menos trabajo para el recolector de basura en Safari); mismo resultado comprobado (mesher.js).
  - sw.js VERSION wv-0.10.0.
- Probado en tamaño iPad (horizontal y vertical): la mascota sigue, caer al estanque devuelve cerca, jardín y vuelta a la isla; sin errores de consola ni peticiones fallidas.
- Visto y aceptado sin cambiar: deshacer no se guarda al recargar; fantasmas visibles a través de paredes; el contorno del bloque apuntado usa 12 mallas (barato). Si iOS pierde el contexto 3D al volver de segundo plano, salir y entrar en la zona lo arregla (no comprobado en iPad real).

### 2026-12-04 · Noche 9 · Encargos de la mascota
- Hecho (en "A construir"): la mascota aparece como dibujo plano que mira siempre a la cámara (huevo si aún no ha nacido), de pie cerca de la salida, con saltitos y caras (contenta, emocionada, sorprendida). Botón redondo grande con su cara (arriba a la derecha, bajo deshacer) = pedir encargo; al lado una equis roja (aparece solo con encargo) = dejarlo ("¡Otro día!", sin castigo).
  Encargos (src/blocks/jobs.js): casita (3x3, 5x3, 5x5 con puerta, ventanas y tejado de tablones), torre (2x2 de 3/5/7 con bloque de luz arriba), puente (1x4, 2x6, 2x8 de tablones con postes de tronco, junto al estanque). Tamaño = adapt.level('jobs'); van en orden casita, torre, puente. La puerta mira al jugador y el sitio se busca libre y llano a 4-10 bloques delante.
  Al pedir: voz "¿Me haces una casita?", dibujo grande 🏠🗼🌉 y bloques fantasma (una malla instanciada por tipo, con la textura del bloque, borde claro y pulso suave) solo en los huecos por rellenar.
  Bien puesto: el fantasma desaparece, brillitos y sonido. Mal puesto: el bloque se queda igualmente, el fantasma se mece sobre él, la mascota dice "¡Ese no! Prueba con ladrillo" y brilla ese bloque en la barra. A los 3 fallos se elige sola la pieza correcta (siguiente hueco, capas de abajo primero). Quitar piezas del plano trae el fantasma de vuelta.
  Final: explosión de brillos, "¡Lo has conseguido! ¡Me encanta!", la mascota salta, +3 de experiencia (addXp 'jobs'), adapt.record('jobs', fallos <= 2) y, si fallos > 2, el siguiente encargo es un tamaño menor. La primera vez de cada tipo da un bloque nuevo en la barra: casita = tejado rojo, torre = farol (brilla), puente = baldosa. Tras una casita la mascota se queda en su puerta (save.build.petHome).
  Guardado: save.build.job {kind,size,origin,cells,wrong,pet,near}, jobSeq, easy, petHome. persist() ya no pisa esos campos. 3 bloques nuevos en el atlas (tiles 20-22) y en world/edit/voz. Barra: add() y glow(); más columnas con muchos bloques.
  Archivos: src/blocks/jobs.js, src/blocks/jobsui.js (nuevos); build.js, hotbar.js, textures.js, world.js, edit.js, sw.js (VERSION wv-0.9.0).
- Probado en tamaño iPad (horizontal y vertical): casita completa, torre con 3 fallos (ayuda y brillo), cancelar, salir y volver con el encargo a medias, recarga; sin errores de consola ni peticiones fallidas.
- Problemas/notas: la voz no se oye en pruebas automáticas. Los fantasmas son translúcidos y se ven también a través de paredes. En vertical la barra con muchos bloques ocupa 4 filas. La mascota no sigue al jugador.

### 2026-12-03 · Noche 8 · Recolectar (jardín)
- Hecho: la zona "El jardín" abre el mismo mundo 3D que "A construir" (build.js con modo 'garden'; garden.js solo delega). Sin barra ni poner/quitar: un botón grande de cesta 🧺 (también se coge solo al pasar cerca).
  Cosas (6 de cada, 4 de gemas si hay poco sitio): frutas 🍎 bajo los árboles, setas 🍄 cerca de los árboles, conchas 🐚 en la playa, gemas 💎 en la colina de piedra; mallas pequeñas dibujadas con código, flotan, giran y brillan (una malla instanciada por tipo).
  Sitios deterministas por día (semilla = fecha) sobre superficies libres del mundo actual; al día siguiente reaparecen. Guardado: save.garden = {day, taken, bag} (bag acumulado para siempre) y save.unlocked (ids de bloque).
  Mochila arriba a la derecha: 4 huecos con 5 puntitos y estrella al llegar a 5. Al coger: vuela a su hueco, "pop" y la voz cuenta "una, dos, tres, cuatro, cinco".
  Cada 5 de un tipo: bloque especial (caramelo, hongo, nácar, cristal mágico, este último brilla) con explosión de brillos, "¡Nuevo bloque!" y el icono sube al centro y baja. Aparece en la barra de "A construir" (cuadrícula de 8 columnas si hay más de 12).
  Atlas de texturas ahora 4x8 (N columnas, NR filas). Nuevo src/blocks/collect.js. sw.js VERSION wv-0.8.0.
- Problemas/notas: la voz no se oye en pruebas automáticas. Si no hay nada al alcance (4,5 bloques) el botón se menea. Lo construido se ve también en el jardín (puede tapar cosas, pero no se entierran: se colocan al abrir).

### 2026-12-03 · Noche 7 · Barra de bloques y deshacer
- Hecho (a petición de Diego, "DALE YA"): barra abajo con 12 bloques (hierba, tierra, piedra, tronco, madera, ladrillo, cristal, arena, hojas, flores, luz, agua) dibujados con sus texturas; al tocar dice el nombre.
  Botón deshacer arriba a la derecha (y rehacer cuando hace falta), últimas 50 acciones. Torres: saltar y pulsar poner pone el bloque bajo los pies. Contorno del bloque apuntado más grueso.
  sw.js VERSION wv-0.7.0. Probado en tamaño iPad (horizontal y vertical) sin errores.

### 2026-12-03 · Noche 6 · Poner y quitar bloques
- Hecho (de día, a petición de Diego): punto de mira, bloque apuntado resaltado (alcance 5), botones grandes de quitar (pico) y poner (cubito con +).
  Al quitar un bloque, ese tipo pasa a ser el que se pone (por defecto tablones). No se puede poner dentro del jugador ni quitar las 2 capas de abajo; bajo el nivel del mar, el hueco junto al agua se llena de agua.
  Guardado: solo las diferencias con la isla generada (build = {v:1, edits, pos}); se recuerda dónde estaba. Entra en las copias de padres. Sonidos nuevos de poner y quitar, con trocitos que saltan.
  sw.js VERSION wv-0.6.0. Probado en tamaño iPad (horizontal y vertical) sin errores. Diego probó la Noche 5 en su iPad: va bien.

### 2026-12-03 · Reorientación y Noche 5 · Motor 3D de bloques
- Diego: a Ian le gustan Minecraft, Astro Bot, Sonic y el espacio; con minijuegos tipo pareja se aburriría. Propuesta aprobada
  (Claude Doc "WonderVerse V1 · Propuesta: mundo de bloques"): primera persona 3D, carreras 3D, monstruo amable, empezar por bloques.
  Plan reescrito en docs/PLAN.md. Pulido de "pareja" descartado; "pareja" queda como extra.
- Three.js r187 (MIT) copiado en src/vendor/three (sin compilación).
- Noche 5: la zona "A construir" es ahora un mundo 3D de bloques en primera persona (src/blocks/: world, textures, mesher, gen, player, controls).
  Isla generada siempre igual (colinas suaves, playa, árboles, flores, colina de piedra, estanque) de 48x48x24; texturas propias dibujadas por código;
  joystick que aparece bajo el pulgar izquierdo, arrastrar a la derecha para mirar, botón de saltar; sube solo escalones de 1 bloque; si cae al agua vuelve a la salida.
  16 llamadas de dibujo y ~14 mil triángulos; sin errores en tamaño iPad. sw.js VERSION wv-0.5.0.

### 2026-12-03 · Noche 4 · Encuentra la pareja
- Hecho (Diego pidió seguir de día): src/games/memory.js. Nivel 1 = 4 cartas, 2 = 6, 3 = 8; animales al azar.
  Cartas crema con reverso menta y estrella, volteo 3D, dice el nombre del animal; al acertar rebotan y dice "¡Muy bien!";
  al fallar se mecen y se dan la vuelta, sin nada negativo. Al terminar, confeti, "¡Lo has conseguido!" y botón 🔄 para otra.
  Un tablero cuenta como acierto si hubo pocos fallos (fallos <= parejas). Con ayuda: se enseñan todas las cartas 2 s al empezar
  y brilla la pareja tras 2 fallos seguidos. sw.js VERSION wv-0.4.0.
- Probado en tamaño iPad (horizontal y vertical) sin errores. No se puede oír la voz en las pruebas automáticas.

### 2026-12-03 · Noche 3 · Mascota
- Hecho: mascota dibujada con código (src/core/pet.js), redonda color menta con barriga crema, en el estilo de los dibujos Kenney.
  3 formas (bebé, mediana con cuernitos y cola, mayor con alas y cresta) y 4 emociones (feliz, emocionada, dormida, sorprendida).
  En la plaza: el huevo se agrieta con cada toque y al tercero se rompe y sale la mascota ("¡Hola! Soy tu amigo").
  Al tocarla salta y dice una frase; tras 20 s sin tocarla se duerme. Crece con la experiencia de los minijuegos (forma 1 con 10, forma 2 con 30) con celebración "¡Mira, he crecido!".
  Funciones para los minijuegos: addXp(juego, n), formFor(pet). sw.js VERSION wv-0.3.0.
- Probado en tamaño iPad: eclosión, guardado tras recargar, evolución, sin errores.

### 2026-12-03 · Noche 2 · Dirección web, guía del iPad y muestra de estilo
- La dirección https://dteicas-cmyk.github.io/wonderverse/ carga bien (comprobado desde fuera).
- Nueva guía docs/INSTALAR-IPAD.md: Safari, añadir a pantalla de inicio, sonido y voz, actualizaciones, copias, tiempo de juego.
- Muestra de estilo visual: inicio, isla y plaza con el pack "Hexagon Pack" de Kenney (licencia CC0, en assets/tiles/ con su licencia).
  Isla de casillas hexagonales sobre un mar animado, cielo con nubes, sol y gaviotas; zonas que flotan y rebotan al tocarlas;
  plaza con fuente y casitas, huevo encima de la fuente; botones redondos color crema; sonidos más suaves (nuevo sonido "pop").
  Código nuevo: src/core/scenery.js (fondo de cielo y mar, colocar casillas). sw.js VERSION wv-0.2.0.
- Problemas: kenney.nl no es accesible desde las sesiones; el pack se sacó de npm (paquete "kenney-hexagon-pack", CC0). El pack no trae casillas de agua: el mar está dibujado con código.
- Probado en tamaño iPad (horizontal y vertical): recorrido inicio → isla → zonas → minijuego sin errores.

### 2026-12-02 · Noche 1 · Estructura básica
- Hecho: esqueleto del juego sin herramientas de compilación. Pantalla de inicio (huevo), isla con 3 zonas,
  plaza con acceso a los 3 minijuegos (aún en obras 🚧), jardín y construcción vacíos, aviso de descanso (20 min),
  despedida (30 min o límite diario), pantalla de padres (multiplicación, límite diario, tiempo jugado,
  guardar/recuperar/borrar copia), voz en español del iPad, sonidos por código, funciona sin conexión, iconos.
- Probado en navegador tamaño iPad: recorrido completo sin errores.
- Decisiones: arte con emojis del iPad + dibujos con código; guardado en el almacenamiento local del navegador
  con copia a archivo; dificultad adaptativa común en core/adapt.js.
- Código en https://github.com/dteicas-cmyk/wonderverse (público, elegido por Diego). Tarea nocturna programada L-V a las 01:17 (Madrid); cada noche abre un hilo nuevo en el proyecto.
