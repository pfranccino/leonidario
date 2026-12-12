# Propuesta para la revisión Codex 10: fluidez del mapa

Fecha: 11 dic 2026. Rama: `perf/fluidez-pines`, desde `develop` (`99026d8`). Los datos están en `docs/revisiones/datos-10-fluidez.md`. Los scripts y el parche de experimento, en `docs/revisiones/datos-10-fluidez/`.

Paul pidió un plan para que el mapa se mueva con fluidez sin cambiar de motor. Las mediciones dicen tres cosas. El costo está en la cantidad de pilas y pines en el DOM, no en las teselas ni en el estilo de cada pila. En el celular estamos casi en la meta de `docs/etapa2-visor.md`. En escritorio estamos lejos, porque markercluster dibuja una pantalla de margen hacia cada lado y porque un bug de la grilla hacía el mapa 3,5 veces más alto que la ventana.

Hay seis propuestas. Cada una termina con preguntas para refutarla.

## P1. Tres arreglos sin cambio visual en el mapa quieto

Juntos (la variante M) bajan las tareas largas del recorrido de 7,2 s a 4,2 s con la ventana de celular y user agent de escritorio, y en el perfil celular dejan p95 de 17 ms y la pausa máxima en 93 ms (tablas 2 y 3).

1. **Alturas de la hoja en caché.** `alturasHoja()` guarda su resultado y lo olvida con `resize` de `window` y de `visualViewport`. Así `pintarIrZona` deja de forzar un layout en cada `moveend`. Medido solo, cambia poco el total (el layout ocurre igual en el cuadro siguiente), pero baja la pausa máxima de 494 a 417 ms y saca a `alturasHoja` del primer lugar del perfil.
2. **Pilas sin animación.** `animate: false` en `markerClusterGroup`. Quita `_forceLayout` (1 s en el perfil) y las transiciones de cada pila al separarse y juntarse. Es el único de los tres que se ve: las pilas dejan de deslizarse hacia sus hijos al acercar. Hoy ya pasa con movimiento reducido.
3. **Contención por pin.** `contain: layout style paint` en `.pin` y `.pila-pin`. Ninguno dibuja fuera de su caja de 44 px, salvo el contorno de foco (`outline-offset: 3px`), que habría que revisar.

**Para refutar.**
- ¿`contain: paint` recorta el contorno de foco, la etiqueta permanente del punto elegido (`bindTooltip`) o la animación `pegando`? El tooltip de Leaflet va en otro panel, pero el brillo de `pegando` usa `::after` en la lámina.
- ¿Olvidar la caché solo con `resize` alcanza? La barra superior y el área segura no cambian sin un `resize`, pero no lo comprobé en Safari de iPhone, donde la barra del navegador aparece y desaparece al desplazar.
- ¿Quitar la animación de las pilas es aceptable para la dirección "Álbum de láminas" de `DESIGN.md`, o conviene quitarla solo en escritorio, donde pesa más?

## P2. Menos margen fuera de la pantalla en escritorio

Sobrescribir `_getExpandedVisibleBounds` en la instancia de `markerClusterGroup` para usar `pad(0.25)` en vez de `pad(1)` cuando `L.Browser.mobile` es falso. En el celular sigue sin margen. Con la CPU a velocidad normal, en escritorio, pasa de 43 a 54 FPS y la pausa máxima de 151 a 64 ms (tabla 3, M contra M + `margen`). Es el cambio que más mueve en escritorio.

Es una función privada de markercluster. La dependencia ya está fijada en `1.5.3` exacta en `package.json`.

**Para refutar.**
- ¿Con un cuarto de pantalla se ven pilas apareciendo en el borde durante un arrastre rápido o una inercia larga? Markercluster agrega lo que falta en `moveend`, no durante el arrastre.
- ¿Hay una opción pública que logre lo mismo? `removeOutsideVisibleBounds: false` hace lo contrario (dibuja todo).
- ¿El margen de una pantalla existe por algo que no estoy viendo? El visor usa `spiderfy()` al tocar una pila en el zoom máximo (`pines.ts:161`).

## P3. Arreglar la grilla de escritorio y del celular horizontal

Unir `fix/escritorio-panel` (commit `659ea20`): `grid-template-rows: minmax(0, 1fr)` en `.escenario` en los dos diseños con la página al lado. Hoy en producción el panel no se desplaza y Leaflet centra zonas y puntos fuera de la pantalla (hallazgo 4). Lleva una prueba e2e que falla sin el cambio en los dos perfiles.

Va primero y por separado: es un bug de funcionamiento, no de rendimiento.

**Para refutar.**
- ¿Algo dependía de que el álbum midiera todo su contenido? Por ejemplo, el desplazamiento hasta `.seccion.es-abierta` al abrir un enlace con `cat` (`main.ts:119`), que antes no podía desplazar nada en escritorio.
- ¿La prueba e2e se sostiene en la CI de Linux, donde las fuentes y el alto del contenido cambian?

## P4. Radio de agrupación mayor, en reserva

Multiplicar `maxClusterRadius` por 1,5. Con M y `margen`, lleva el escritorio a 57 FPS sin tareas largas, y el celular a 57 FPS. Es un cambio de diseño: pilas más grandes y menos pines sueltos en cada zoom. Las mediciones dicen que no hace falta para cumplir la meta, así que lo dejo en reserva para que Paul decida si la medición en su teléfono lo pide.

**Para refutar.**
- ¿Con radios de 72 a 144 px las pilas de zonas distintas se mezclan más, y el color de la pila (la zona con más votos) engaña más seguido?
- ¿Hay un radio intermedio que dé casi lo mismo sin cambiar tanto el mapa?

## P5. La medición entra al repositorio

`docs/revisiones/datos-10-fluidez/medir.mjs` pasa a `sitio/scripts/medir-fluidez.mjs`, con un script de npm, y se corre a mano antes de cambios que toquen el mapa. No va a la CI: tres corridas en un PC compartido varían mucho (la línea base local fue de 7.210 a 9.269 ms de tareas largas entre tandas). El parámetro `?exp=` no se publica: sale con el resto del parche.

Después de P1 a P3, se corre el protocolo de `docs/etapa2-visor.md` en el teléfono de Paul y se registra junto al requisito.

**Para refutar.**
- ¿Los intervalos de `requestAnimationFrame` en Chromium sin interfaz son una medida válida de fluidez, o hace falta leer los cuadros presentados de la traza (`PipelineReporter`, `DroppedFrame`)?
- ¿Tres corridas alcanzan para afirmar las diferencias de la tabla 3, o algunas están dentro del ruido?

## P6. Lo que no propongo ahora

- **Cambiar a MapLibre GL o dibujar en canvas.** Lo más que se puede ganar es "sin pines" de la tabla 3 (58 a 59 FPS), y P1 y P2 ya llegan a la meta en las dos configuraciones medidas. El costo sería reescribir `mapa.ts`, `pines.ts` y `teselas.ts`, y rehacer el foco con teclado y los nombres accesibles de cada pin.
- **Supercluster (D-04).** D-04 lo deja en reserva "si la medición lo pide". La medición no lo pide: el JavaScript de agrupación pesa poco frente al costo del DOM.
- **Reutilizar el DOM de los íconos.** Leaflet rehace cada ícono con `innerHTML` al agregarlo y lo descarta al quitarlo (`createIcon` 0,5 s y `removeChild` 0,2 s en el perfil). Se puede guardar el elemento por punto, pero toca funciones privadas de `L.Marker` y la ganancia es menor que P2.
- **La carga inicial.** Sigue la decisión del 10 dic: no partir `leonida.json` ni recomprimir teselas hasta un benchmark de carga. Esta ronda mide la fluidez, no la carga.

**Para refutar.**
- ¿Descarto el canvas demasiado pronto? Las mediciones son de un i5-10400 y de Chromium, no de un teléfono de gama media ni de Safari.
- ¿Hay otro costo del DOM que estas variantes no tocan y que en un teléfono real pese más, como la decodificación de las teselas de 1024 px?
