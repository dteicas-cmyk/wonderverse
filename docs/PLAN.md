# Plan de la V1 (Fase 1)

Objetivo: isla de bloques en 3D (construir en primera persona, recolectar, encargos), carreras 3D por 3 planetas, 1 mascota que evoluciona,
robotito personalizable, 10-12 tipos de bloque, pausas a los 20/30 min, límite diario, pantalla de padres y guardado local.

Ritmo: 1 tarea por noche, 5 noches por semana (lunes a viernes, de madrugada en Madrid). ~3 % de cuota por noche.
Modelo: S = intermedio (programar), H = ligero (tareas simples), O = potente (revisiones).

## Reorientación aprobada (2026-12-03)
A Ian le encantan Minecraft, Astro Bot, Sonic y el espacio. Diego aprobó la propuesta "mundo de bloques" (Claude Doc) con estas decisiones:
- Construir en **primera persona** (3D), con controles táctiles: joystick a la izquierda, arrastrar a la derecha para mirar, botones grandes de saltar, poner y quitar.
- **Carreras en 3D** por planetas: el robotito corre solo hacia delante, se guía deslizando el dedo y se toca para saltar; muelles, turbos, estrellas.
- **Sí a un monstruo amable** (no hace daño: como mucho empuja al robotito a una burbuja, sin perder nada).
- Se empieza por los bloques. Motor 3D: Three.js (MIT) copiado en src/vendor/three, sin compilación.
Se quitan "Pinta el camino", "Ordena y cuenta" y la cueva. "Encuentra la pareja" queda como juego extra en la plaza.

| Noche | Tarea | Modelo |
|---|---|---|
| 1 | Estructura básica: isla, escenas, guardado, voz, pausas, padres, funciona sin conexión | O ✅ |
| 2 | Dirección web, guía del iPad y muestra de estilo Kenney | H ✅ |
| 3 | Mascota: huevo que eclosiona, 4 emociones, 3 formas | S ✅ |
| 4 | Minijuego "Encuentra la pareja" (queda como extra) | S ✅ |
| 5 | Motor 3D de bloques: mundo de bloques de la isla en primera persona, controles táctiles, buen rendimiento en iPad | S ✅ |
| 6 | Poner y quitar bloques (punto de mira, botones grandes), guardar el mundo y meterlo en las copias | S ✅ |
| 7 | Barra de bloques con iconos (10-12 tipos con texturas dibujadas por código) y deshacer | S ✅ |
| 8 | Recolectar en el jardín: árboles, rocas y mochila | S ✅ |
| 9 | Encargos de la mascota: plano transparente, 3 tamaños, recompensas | S ✅ |
| 10 | Revisión intermedia: errores, rapidez en el iPad y sensación de juego | O ✅ |
| 11 | Robotito de Ian (3D sencillo, colores a elegir) y motor de carreras 3D: correr solo, guiar, saltar, burbuja al caer | S ✅ |
| 12 | Primer planeta completo: muelles, turbos, estrellas, amiguito al final | S ✅ |
| 13 | Planetas 2 y 3 y el cohete en la isla | S ✅ |
| 14 | Monstruo amable y pulido de carreras (velocidad, sonidos, ayuda tras fallos) | S ✅ |
| 15 ✅ | Recompensas de estrellas: piezas para la isla y traje espacial para la mascota | S |
| 16 | Ayuda ante frustración y opción más fácil en todo el juego | S ✅ |
| 17 | Accesibilidad: daltonismo, volumen, contraste ✅ | H |
| 18 ✅ | Sonidos y voz | H |
| 19 ✅ | Pruebas completas en tamaño iPad y arreglos | S |
| 20 | Revisión final con el modelo potente | O ✅ |
| — | Diego prueba en su iPad y da (o no) el visto bueno para la V1.1 | — |

## Multijugador (pedido por Diego 2026-12-04) — EN ESPERA desde el 2026-12-04 por decisión de Diego
Diego quiere que puedan jugar hasta 4 niños a la vez, **cada uno en su iPad** (elegido frente a "por turnos" y "pantalla partida").
- Va después de la V1, como escalón propio. Necesita conexión entre iPads y algo de servidor: es una excepción a la regla "sin red", decidida por Diego.
- Antes de programarlo: propuesta sencilla a Diego (cómo se conectan los iPads, qué datos viajan, privacidad sin cuentas ni nombres, coste) y su visto bueno.
- Mientras tanto, la V1 no se programa pensando en red, pero conviene no cerrar puertas (estado del mundo y del robot separado del dibujo).

---

# Plan de la V1.1 — mundo de bloques mucho más completo (aprobado por Diego 2026-12-04)
> **SUSTITUIDO el 2026-12-08** por el plan "Pequeña ciudad" (al final de este archivo). Hechas 1.1-1 a 1.1-6; el resto NO se hace salvo que Diego lo pida.
Diego: "lo principal es mejorar [el juego de construcción], que sea muy completo: materiales, el pico, más submundos, más biomas. Prefiero que te centres en mejorar el juego de construcción que en ampliar a más juegos."
No se añaden juegos nuevos. Carreras y plaza se quedan como están (solo arreglos). Estilo y nombres propios: nada copiado de Minecraft (texturas dibujadas por código o CC0).
Reglas de siempre: iconos, dibujos y sonidos (sin voz por defecto, decisión de Diego 2026-12-05), botones ≥ 80 px, sin límites de tiempo, fallar no quita nada, sin red.
Ideas base (para un niño de 6 años): los bloques básicos siguen siendo infinitos; los materiales especiales se consiguen picando. El pico nunca se rompe. Nada da miedo (sin monstruos hostiles, la noche es suave).

| Noche | Tarea | Modelo |
|---|---|---|
| 1.1-1 ✅ | Diseño y estructura: mundo mucho más grande por trozos (cargar/descargar alrededor del jugador), guardado de cambios por trozo, varios mundos (id de mundo) | O ✅ |
| 1.1-2 ✅ | Más rápido (Diego 2026-12-05: Ian está acostumbrado a jugar): en construir, andar, girar la vista, picar y poner más ágiles (con botón de correr); en carreras, más velocidad desde el inicio (inicio ~7 m/s, máxima ~14) y aceleración más viva; el modo fácil sigue lento. Sin voz: la voz robótica se sustituye por bocadillos con iconos y dibujos (la mascota "habla" con dibujos), sonidos amables y animaciones; la voz queda apagada por defecto (se puede encender en la zona de padres). Guías visuales: flechas en el suelo y en el borde de la pantalla, brillos y una mano que señala qué tocar (p. ej. tocar la mascota → flecha hacia la plaza) | S |
| 1.1-3 ✅ | Cámara desde fuera (tercera persona, estilo personajes de videojuego): se ve al personaje propio (dibujado por código, con colores a elegir) andando, saltando y picando; botón grande para cambiar entre "desde fuera" y "en primera persona"; la cámara no atraviesa paredes | S |
| 1.1-4 ✅ | Biomas: pradera, bosque, desierto, nieve, bosque de setas, playa; montañas y ríos | S | ✅
| 1.1-5 ✅ | Bots amigos (Diego 2026-12-05): aldea con 3-4 personajes propios que construyen solos, saludan, piden ayuda con bocadillos de dibujos, regalan materiales, enseñan sitios y uno puede acompañar y ayudar a construir; en las carreras 2-3 robots rivales amistosos que van al ritmo de Ian (a veces gana él, a veces ellos, nunca quitan nada) y celebran juntos. Sin enemigos | S |
| 1.1-6 ✅ | Materiales nuevos: carbón, hierro, oro, gema azul, cristal rosa, arena roja, nieve, hielo, cactus, arcilla, lana de colores (texturas por código) | S |
| 1.1-7 | Cuevas secretas en cada bioma (Diego 2026-12-05): entradas escondidas, minerales, cofres y cosas propias de cada sitio (cristales en la nieve, fósiles en el desierto, setas que brillan, conchas y perlas en la playa); y pulido de gráficos: luz más suave, sombras suaves, agua más bonita, hojas que se mueven, cielo con más brillo | S |
| 1.1-8 | El pico: picar tarda según el material (con grietas y sonido); picos de madera, piedra, hierro y gema, cada uno más rápido; nunca se rompe | S |
| 1.1-9 | Mochila de materiales con cantidades: picar da el material; los especiales se gastan al ponerlos, los básicos son infinitos | S |
| 1.1-10 | Mesa de trabajo con iconos: recetas sencillas (pico, antorcha, puerta, cofre, cama, cristal…), se ve qué falta | S |
| 1.1-11 | Cavar para encontrar materiales: al picar hacia abajo aparecen capas con minerales escondidos (más valiosos cuanto más hondo); cuevas bajo tierra y antorchas que iluminan | S |
| 1.1-12 | Explorar el agua: nadar y bucear (sin ahogarse nunca, burbuja de aire que dura sin límite), fondo de lagos y mar con arena, algas, corales, conchas, perlas y cofres hundidos; se puede picar el fondo | S |
| 1.1-13 | Puertas que se abren al tocarlas (madera, hierro, de colores), ventanas con marco y contraventanas que se abren, cristal de colores, escaleras, cofres para guardar cosas y camas | S |
| 1.1-14 | Animales amables (ovejas, vaquitas, pollitos, peces) que pasean; dar de comer y que te sigan | S |
| 1.1-15 | Revisión intermedia (rendimiento en iPad con el mundo grande) | O |
| 1.1-16 | Día y noche suave (estrellas y luna; las antorchas lucen) y lluvia/nieve según el bioma | S |
| 1.1-17 | Portales y primer submundo: el mundo subterráneo (cuevas enormes, lava que no hace daño, setas que brillan) | S |
| 1.1-18 | Segundo submundo: islas en el cielo (nubes, cascadas, plumas para planear) | S |
| 1.1-19 | Tercer submundo: la luna de bloques (gravedad baja, cráteres, rocas espaciales, vistas de la Tierra) | S |
| 1.1-20 | La mascota acompaña en todos los mundos; encargos nuevos con los materiales nuevos | S |
| 1.1-21 | Mapa sencillo y "volver a casa" con un botón; ayuda para encontrar materiales | S |
| 1.1-22 | Sonidos, iconos, guías visuales y accesibilidad de todo lo nuevo | H |
| 1.1-23 | Pruebas completas en tamaño iPad y arreglos | S |
| 1.1-24 | Revisión final con el modelo potente | O |
| — | Diego prueba y da (o no) el visto bueno para la V1.2 | — |

---

# Plan "Pequeña ciudad" (aprobado por Diego 2026-12-08)
Diego: "El juego es bastante aburrido, vamos a reconvertir los biomas a forma pequeña ciudad. Ian tendrá un terreno donde podrá construir su casa. Habrá carreteras, él tendrá una moto, un jeep y un helicóptero. Se le pueden asignar pequeñas misiones."
Ritmo: una noche cada madrugada (Diego quiere que vaya rápido; Ian juega mucho y tiene soltura). Estilo y vehículos de diseño propio (bloques/low-poly por código), nada copiado.
Se mantiene: personaje y cámara desde fuera, bloques y edición, bocadillos sin voz, flechas guía, amigos (bots.js), guardado por trozos, cohete y carreras a los planetas.
Lo construido por Ian en el mundo de biomas NO se borra: ese mundo ('home') pasa a ser el "mundo libre", al que se llega con un botón.
Nada hace daño: los coches y vehículos rebotan, no hay choques que quiten nada, sin límites de tiempo en misiones.

| Noche | Tarea | Modelo |
|---|---|---|
| C-1 ✅ | Ciudad y parcela: mundo nuevo 'city' en worlds.js con su generador (llano, ~192x192 bloques, rodeado de bosque/agua como límite). Cuadrícula de calles de asfalto (bloque nuevo) con líneas y pasos de cebra, aceras, manzanas con edificios sencillos de bloques (casas de vecinos, tienda, gasolinera, parque de bomberos, plaza con fuente, parque con árboles), playa con puerto en un borde y una colina con caminos de tierra en otro. Parcela de Ian cerca del centro (unos 24x24, césped, valla, buzón, sitio para garaje) vacía para construir. Al entrar a construir se aparece en la parcela; botón 🏠 vuelve a la parcela; botón 🌲 lleva al "mundo libre" (biomas, lo de antes intacto). Flecha guía a la parcela. Comprobar rendimiento en tamaño iPad | S |
| C-2 ✅ | Moto y garaje: moto de diseño propio por código; botón grande para subir/bajar; conducir con el joystick (acelera sola al empujar), cámara detrás, rápida y ágil en asfalto, más lenta en césped; no atraviesa edificios (rebota suave). Garaje en la parcela donde aparece la moto | S |
| C-3 ✅ | Jeep: más alto, salta en la colina y por el campo, rampas; puede llevar a un amigo o a la mascota. Aparece en el garaje | S |
| C-4 ✅ | Helicóptero: helipuerto en la parcela y en algunos tejados; botones grandes subir/bajar, el joystick lo mueve; aterriza en cualquier tejado o suelo plano; nunca se estrella (si suelta todo, baja despacio) | S |
| C-5 ⛔ | (sustituida por "Ciudad ampliada") Misiones I: tablero con dibujos (en el buzón de la parcela); misiones cortas (llevar un paquete 📦 en moto, recoger troncos con el jeep, construir algo con fantasmas); flecha y anillo brillante en el destino; premios: piezas para la casa y colores de vehículos. Sin límite de tiempo | S |
| C-6 | Vecinos y tráfico: los amigos de la aldea viven en la ciudad (cada uno en su casa) y piden misiones con bocadillos; coches sencillos que circulan por las calles y paran si estás delante; peatones que pasean. Nada hace daño | S |
| C-7 | La casa: muebles como bloques especiales (cama, mesa, silla, sofá, tele, nevera, lámpara, estantería), puertas que se abren, ventanas con cristal, tejados en pendiente; plantillas de "casa rápida" con fantasmas para rellenar | S |
| C-8 | Misiones II: rescatar un gatito de un tejado con el helicóptero, llevar a un vecino a la playa en jeep, carrera por las calles de la ciudad con los rivales amistosos (medallas para todos) | S |
| C-9 | Revisión final con el modelo potente: rendimiento en iPad, pruebas completas, arreglos | O |

> **2026-12-11:** C-5 a C-9 quedan SUSTITUIDAS por el plan "Ciudad ampliada" (abajo). C-4 (helicóptero) se mantiene como A-1.

---

# Plan "Ciudad ampliada" (aprobado por Diego 2026-12-11)
Diego: ciudad pequeña tipo Roblox con alrededores variados (bosques, lago, montañas), misiones de construir cosas (p. ej. un puente) y minijuegos dentro (disparar bolas...), para que sea más dinámico.
Se aprovecha todo: ciudad, parcela, moto, jeep, personaje, amigos, bloques, carreras al espacio. Nada de lo construido se borra. Estilo y personajes propios.

**Estilo de misiones (Diego 2026-12-11):** misioncillas cortas tipo serie de dibujos de rescates o ciudad para niños: "lleva este paquete aquí", "ayuda a tal vecino", rescates; variadas y rápidas.

**Cómo llegan las misiones (Diego 2026-12-11):** cada cierto tiempo, cuando Ian vuelve a su casa (parcela), alguien le está esperando en la puerta (un vecino/amigo) y le pide ayuda con un bocadillo de dibujos (sin voz): p. ej. "¡ayúdame a construir un puente para cruzar el río!". Al aceptar, flechas en el suelo y en el borde de pantalla le llevan al sitio; allí hay piezas fantasma para rellenar (y a veces hay que traer material, p. ej. troncos en el jeep). Al acabar, el vecino lo celebra y le da un regalo: un bloque nuevo, una herramienta, un color de vehículo o algo para la casa. Sin tiempo límite, sin rachas ni avisos; si no quiere, puede decir que no y el vecino vuelve otro día. Una misión a la vez.

Alrededores (mundo ~3 veces más grande, ciudad en el centro, carreteras y carteles con dibujos): 🌲 bosque (caminos de tierra, cabaña), 🏞️ lago (muelle, barca, islita) con un río, ⛰️ montañas (nieve arriba, rampas, mirador, túnel).
Minijuegos: casetas en la ciudad, partidas de 1-2 min, nunca se pierde nada.

| Noche | Tarea | Modelo |
|---|---|---|
| A-1 ✅ | Helicóptero (= C-4, ver arriba) | S |
| A-2 ✅ | Alrededores I: mundo más grande, bosque y lago con río, muelle y barca. Rendimiento en iPad | S |
| A-3 ✅ | Alrededores II: montañas con nieve, rampas, mirador y túnel tapado; carreteras y carteles con dibujos que unen todo | S |
| A-4 | Misiones I: vecino que espera en la puerta de casa y pide ayuda con bocadillo; flechas al sitio; fantasmas; regalo al acabar (bloque, herramienta, color). Misiones: puente del río (troncos del bosque en jeep) y repartir paquetes en moto | S |
| A-5 | Minijuego 🎯 cañón de bolas: derribar torres de bloques y dianas. El mismo cañón de pelotas sirve para "¡Defiende la ciudad!" (A-5b) | S |
| A-5b ✅ | ¡Defiende la ciudad! (Diego 2026-12-11): de vez en cuando llegan "virus" de diseño propio (bolitas pegajosas de colores, graciosas, nada de miedo) que ensucian calles y casas; Ian los revienta con su cañón de pelotas y salen confeti y estrellas; al acabar, los vecinos lo celebran y hay regalo. Nunca quitan nada ni hacen daño; si no se juega, se van solos | S |
| A-6 | Misiones II: gatito en un árbol (helicóptero), abrir el túnel de la montaña picando, construir un faro en el lago | S |
| A-7 | Minijuego 🎈 globos en el lago: lanzar bolas de agua desde la barca | S |
| A-8 | Minijuegos 🎳 bolos gigantes en la plaza y ⭐ atrapa estrellas en helicóptero | S |
| A-9 | Vecinos y coches que circulan por la ciudad (paran si estás delante), peatones; nada hace daño | S |
| A-9b | Sorpresas divertidas en la ciudad (Diego 2026-12-11): cada pocos minutos pasa algo gracioso con aviso de dibujo y flecha: un abuelito despistado conduce en zigzag y hay que guiarle a casa; el camión de las piedras ha volcado y hay que ir a por la excavadora (vehículo nuevo, en el garaje de obras) y recoger las piedras; un perrito se ha escapado; los globos de la fiesta se han soltado (helicóptero). Nada hace daño, nadie se hace daño en los accidentes (todo de risa), sin tiempo límite | S |
| A-9c | Mapa grande y vehículos (Diego 2026-12-11): botón 🗺️ con el mapa de la ciudad y alrededores, dónde está Ian, dónde ha dejado cada vehículo y las misiones; al salir y volver a entrar al juego los vehículos aparecen siempre en su garaje (se hace YA el 2026-12-11) | S | ✅ 2026-12-11
| A-10 | La casa: muebles, puertas que se abren, ventanas | S |
| A-11 | Repaso final con el modelo potente: rendimiento en iPad, pruebas, arreglos | O |

> **2026-12-11 (tarde):** Diego pide que la ciudad tenga "vida" (ver docs/CIUDAD-VIVA.md, regla principal y catálogo). Las filas A-4..A-11 que quedan se REORDENAN en el plan "Ciudad viva" (V-1..V-13). Hechas: A-1 (helicóptero), A-2 (bosque, lago, barca), A-3 (montañas, túnel tapado, carteles), A-9c (mapa y vehículos al garaje).

# Plan "Ciudad viva" (Diego 2026-12-11)
| Noche | Tarea | Modelo |
|---|---|---|
| V-1 ✅ | Motor de ciudad viva: vecinos por la ciudad (bots) con ❗ que piden ayuda con bocadillo de dibujos; micromisiones (llevar, buscar, recoger N cosas) con flecha y anillo; recompensa (⭐/🪙 + confeti) y contador visible; vigilante anti-aburrimiento (al acabar, otra cerca; 2 min sin nada → alguien pide ayuda); misiones en el mapa. 8+ micromisiones | S |
| V-2 ✅ | Misiones de construir con fantasmas: vecino que espera en la puerta de casa; puente del río (troncos del bosque en jeep), caseta del perro, parada de autobús, zona de picnic. Regalos: bloques nuevos, herramientas | S |
| V-3 ✅ | Eventos de ciudad I: festival de globos, invasión de patitos, lluvia de regalos, camión de helados; tráfico sencillo que para si estás delante; en el mapa | S |
| V-4 ✅ | ¡Defiende la ciudad!: virus graciosos + cañón de pelotas (también minijuego de derribar torres) | S |
| V-5 | Rescates: gatito en tejado (helicóptero), globo enganchado, abuelito despistado conduciendo, camión de piedras volcado + excavadora (vehículo nuevo) | S |
| V-6 | Coleccionables y álbum: estrellas escondidas, pegatinas, patitos, huevos sorpresa; tesoros enterrados | S |
| V-7 | Progresión: insignias y rangos con dibujos; tienda con 🪙: sombreros, capas, trajes, colores; mascota que acompaña | S |
| V-8 | Exploración: abrir el túnel picando, cueva secreta, cascada escondida, isla misteriosa, huellas de dinosaurio | S |
| V-9 | Feria con minijuegos: tiro al blanco, globos desde la barca, bolos, pesca de premios, atrapa estrellas en helicóptero | S |
| V-10 | Eventos por zonas (barrio, parque, playa, hospital, bomberos) comunes / poco comunes / raros; granja nueva | S |
| V-11 | Oficios: repartidor de pizzas, autobús, tren turístico, jardinero, pescador, socorrista; kart y bici | S |
| V-12 | La casa: muebles, puertas, ventanas | S |
| V-13 ✅ | Repaso con el modelo potente | O |
