# Cuaderno de progreso

## Próxima tarea
Noche 6: poner y quitar bloques en el mundo 3D (src/scenes/build.js + src/blocks/). Punto de mira en el centro; botones grandes "poner" y "quitar" (iconos); resaltar el bloque apuntado (raycast por vóxeles); world.set() + WorldMesh.update() ya remallan solo el trozo afectado. Guardar los cambios del mundo en save (state.build) como diferencias respecto a la isla generada, y que entren en la copia de padres. No dejar quitar el suelo bajo el agua del borde ni la capa más baja.
Ver plan nuevo en docs/PLAN.md (reorientación a bloques + carreras 3D aprobada por Diego el 2026-12-03).
Pendiente menor: borde del mar se nota un poco desde la orilla; nubes enormes vistas desde muy alto. Diego lo probó en su iPad el 2026-12-03: "va bien" (fluido).

## Historial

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
