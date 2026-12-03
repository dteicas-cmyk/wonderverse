# Cuaderno de progreso

## Próxima tarea
**Esperando a Diego:** que mire la muestra de estilo (inicio, isla y plaza) en el iPad. Si le gusta el estilo Kenney, seguir con la Noche 3 (mascota) usando ese mismo estilo. Si prefiere un pack de pago, anotar cuál y cambiar los dibujos antes de la mascota. Si no ha dicho nada, seguir con la Noche 3 con este estilo (se puede cambiar después).
Pendiente menor: jardín, construcción, minijuegos, descanso, despedida y padres aún tienen el estilo antiguo; se irán adaptando en sus noches.

## Historial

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
