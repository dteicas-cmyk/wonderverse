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
Diego: "lo principal es mejorar [el juego de construcción], que sea muy completo: materiales, el pico, más submundos, más biomas. Prefiero que te centres en mejorar el juego de construcción que en ampliar a más juegos."
No se añaden juegos nuevos. Carreras y plaza se quedan como están (solo arreglos). Estilo y nombres propios: nada copiado de Minecraft (texturas dibujadas por código o CC0).
Reglas de siempre: iconos y voz, botones ≥ 80 px, sin límites de tiempo, fallar no quita nada, sin red.
Ideas base (para un niño de 6 años): los bloques básicos siguen siendo infinitos; los materiales especiales se consiguen picando. El pico nunca se rompe. Nada da miedo (sin monstruos hostiles, la noche es suave).

| Noche | Tarea | Modelo |
|---|---|---|
| 1.1-1 | Diseño y estructura: mundo mucho más grande por trozos (cargar/descargar alrededor del jugador), guardado de cambios por trozo, varios mundos (id de mundo) | O ✅ |
| 1.1-2 | Biomas: pradera, bosque, desierto, nieve, bosque de setas, playa; montañas y ríos | S |
| 1.1-3 | Materiales nuevos: carbón, hierro, oro, gema azul, cristal rosa, arena roja, nieve, hielo, cactus, arcilla, lana de colores (texturas por código) | S |
| 1.1-4 | El pico: picar tarda según el material (con grietas y sonido); picos de madera, piedra, hierro y gema, cada uno más rápido; nunca se rompe | S |
| 1.1-5 | Mochila de materiales con cantidades: picar da el material; los especiales se gastan al ponerlos, los básicos son infinitos | S |
| 1.1-6 | Mesa de trabajo con iconos: recetas sencillas (pico, antorcha, puerta, cofre, cama, cristal…), se ve qué falta | S |
| 1.1-7 | Cavar para encontrar materiales: al picar hacia abajo aparecen capas con minerales escondidos (más valiosos cuanto más hondo); cuevas bajo tierra y antorchas que iluminan | S |
| 1.1-8 | Explorar el agua: nadar y bucear (sin ahogarse nunca, burbuja de aire que dura sin límite), fondo de lagos y mar con arena, algas, corales, conchas, perlas y cofres hundidos; se puede picar el fondo | S |
| 1.1-9 | Puertas que se abren al tocarlas (madera, hierro, de colores), ventanas con marco y contraventanas que se abren, cristal de colores, escaleras, cofres para guardar cosas y camas | S |
| 1.1-10 | Animales amables (ovejas, vaquitas, pollitos, peces) que pasean; dar de comer y que te sigan | S |
| 1.1-11 | Revisión intermedia (rendimiento en iPad con el mundo grande) | O |
| 1.1-12 | Día y noche suave (estrellas y luna; las antorchas lucen) y lluvia/nieve según el bioma | S |
| 1.1-13 | Portales y primer submundo: el mundo subterráneo (cuevas enormes, lava que no hace daño, setas que brillan) | S |
| 1.1-14 | Segundo submundo: islas en el cielo (nubes, cascadas, plumas para planear) | S |
| 1.1-15 | Tercer submundo: la luna de bloques (gravedad baja, cráteres, rocas espaciales, vistas de la Tierra) | S |
| 1.1-16 | La mascota acompaña en todos los mundos; encargos nuevos con los materiales nuevos | S |
| 1.1-17 | Mapa sencillo y "volver a casa" con un botón; ayuda para encontrar materiales | S |
| 1.1-18 | Textos de voz, sonidos y accesibilidad de todo lo nuevo | H |
| 1.1-19 | Pruebas completas en tamaño iPad y arreglos | S |
| 1.1-20 | Revisión final con el modelo potente | O |
| — | Diego prueba y da (o no) el visto bueno para la V1.2 | — |
