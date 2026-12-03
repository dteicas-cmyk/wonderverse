# Cuaderno de progreso

## Próxima tarea
Noche 4: minijuego "Encuentra la pareja" (4, 6 y 8 cartas de animales), con el estilo de la isla (cartas crema redondeadas, emojis de animales). Al acertar, sumar experiencia a la mascota con addXp('memory', 1) de src/core/pet.js (si game.js ya la suma, no duplicar).
Diego dio luz verde a seguir con el estilo Kenney (2026-12-03, "Puedes seguir trabajando").
Pendiente menor: jardín, construcción, minijuegos, descanso, despedida y padres aún tienen el estilo antiguo; se irán adaptando en sus noches. La mascota aún no se duerme por "sesión larga", solo tras 20 s sin tocarla.

## Historial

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
