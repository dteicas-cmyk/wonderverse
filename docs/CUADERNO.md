# Cuaderno de progreso

## Próxima tarea
**EN PAUSA (2026-12-03): no hacer nada en las tareas nocturnas hasta nueva indicación de Diego.**
Diego cree que con minijuegos de este tipo (pareja, camino, contar) el niño se va a aburrir. Se van a replantear los juegos
según lo que le guste al niño. No pulir ni empezar minijuegos hasta que Diego diga qué tipo de juegos quiere.
Si una tarea nocturna arranca sin indicaciones nuevas: dejar una nota aquí y terminar sin tocar el código.
Lo ya hecho (isla, estilo Kenney, mascota, "Encuentra la pareja" básico) sigue válido y publicado.
El pulido de "pareja" (Noche 5) se empezó y se descartó sin guardar.

## Historial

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
