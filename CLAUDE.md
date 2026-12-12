# WonderVerse — instrucciones para cada sesión nocturna

Juego web (PWA) para un niño de 6 años, en iPad (Safari, instalado en pantalla de inicio). Solo uso familiar.
Diseño: docs/PLAN.md (resumen del PDF de la Fase 0). Progreso: docs/CUADERNO.md.

## Al empezar cada noche
1. Lee SOLO docs/CUADERNO.md (sección "Próxima tarea") y docs/PLAN.md. No releas todo el código.
2. Haz UNA tarea del plan (dos solo si la primera fue muy pequeña). Presupuesto: ~3 % de la cuota semanal.
3. Delegar programación a un subagente con model "sonnet"; tareas simples (textos, datos, listas, comprobaciones) con model "haiku".
   El modelo potente solo coordina, diseña estructura, arregla errores difíciles o hace revisiones.
4. Comprueba en navegador tamaño iPad (1180x820, táctil) con Playwright: sin errores en consola.
5. Si añades archivos, añádelos a FILES en sw.js y sube VERSION.
6. Commit + push a main. Actualiza docs/CUADERNO.md: qué se hizo, problemas, "Próxima tarea".
7. Mensaje final a Diego: 2-3 frases en español, sin tecnicismos.

## Reglas de diseño (no negociables)
- Iconos, dibujos, sonidos y guías visuales (flechas, brillos); nada de texto para el niño. Sin voz por defecto (a Diego no le gusta la voz robótica; se puede encender en padres). Botones ≥ 80 px en menús; en el juego de bloques, botones más pequeños tipo Roblox (HUD_ZOOM en scenes/build.js, petición de Diego 2026-12-12). Sin límites de tiempo dentro de los juegos.
- Fallar nunca quita nada; tras 3 fallos baja la dificultad y aparece ayuda (core/adapt.js).
- Sin rachas, cajas de botín, notificaciones ni nada que empuje a volver. Sin red, cuentas ni analíticas.
- No incluir nombres ni datos de la familia en el código.
- Arte: emojis del iPad + dibujos sencillos con código (SVG/CSS). Recursos externos solo con licencia CC0.

## Estructura
- Sin herramientas de compilación: HTML + módulos JS nativos. Servir con `python3 -m http.server`.
- Motor 3D: Three.js (licencia MIT) copiado en src/vendor/three/ (three.module.js + three.core.js). Importar con ruta relativa.
- src/core/: save (guardado local + copia), audio (voz es-ES + sonidos), session (20/30 min, límite diario),
  adapt (dificultad), router (escenas), ui (botones grandes).
- Mundo de bloques de la V1.1 (trozos, mundos, generadores, guardado en IndexedDB): ver docs/MUNDO.md.
- src/scenes/: una escena por archivo, `export function mount(root, params)` → función de limpieza opcional.
- src/games/: un minijuego por archivo, registrado en games/index.js.
  `mount(stage, { level, onRound(success) -> {level, helped}, onExit })`.

## Límites
- No pasar a la V1.1 sin visto bueno de Diego. Si una tarea se complica, déjala anotada y para.
