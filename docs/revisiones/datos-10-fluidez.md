# Datos para la ronda 10: fluidez del mapa

Medido por Claude entre el 10 y el 11 de diciembre de 2026, en la rama `perf/fluidez-pines` (desde `develop` en `99026d8`). Son mediciones de laboratorio en un PC. La medición en el celular de Paul sigue pendiente (`docs/tareas.md`, Etapa 2).

## Por qué

Paul comparó el mapa con gta6map.city y lo encontró menos fluido. Lighthouse móvil (una corrida por sitio, 10 dic) dice que la carga de gta6map.city es más lenta que la nuestra: FCP 10,9 s contra 2,4 s, LCP 12,0 s contra 7,2 s, TBT 1.460 ms contra 760 ms. La diferencia está al mover el mapa. gta6map.city usa MapLibre GL: sus 4.362 puntos son una sola capa WebGL, sin un elemento del DOM por punto. Nosotros dibujamos cada pila y cada pin como un `L.marker` con `divIcon`, dentro de Leaflet.markercluster.

La meta es la de `docs/etapa2-visor.md`: desplazamiento y zoom con un promedio de 50 FPS o más, p95 de 33 ms o menos por cuadro y ninguna pausa de más de 100 ms atribuible a la aplicación.

## Cómo se midió

- `datos-10-fluidez/medir.mjs`, con Playwright 1.65 y Chromium 159 sin interfaz, en un Intel Core i5-10400 con Windows 10.
- Recorrido fijo: cuatro pasos de zoom con la rueda, cuatro arrastres y cuatro pasos de alejamiento. Antes se hace un recorrido igual sin medir, así que las teselas ya están en caché y se mide el dibujo.
- Durante el recorrido medido: intervalos de `requestAnimationFrame` (FPS promedio, p50 y p95, porcentaje de cuadros de más de 50 ms) y la suma y el máximo de las tareas largas (`PerformanceObserver`, tipo `longtask`).
- Tres corridas por variante, con un navegador nuevo cada vez. Se informa la mediana de cada medida.
- Perfil celular: 412 × 860, DPR 2,625, user agent de Android, CPU 4 veces más lenta. Perfil escritorio: 1366 × 768, DPR 1, user agent de escritorio, con la CPU 4 veces más lenta y también a velocidad normal.
- Compilación local servida con Brotli (`datos-10-fluidez/servir.mjs`). Las variantes se activan con `?exp=` mediante `datos-10-fluidez/experimento.patch`, que no se publica.
- `perfil.mjs` toma un perfil de CPU y una traza de Chrome durante el recorrido. `simbolos.mjs` traduce el perfil al código fuente con los source maps. `contar.mjs` cuenta pilas y pines en el DOM en cada paso.

Límites:

- Chromium sin interfaz puede rasterizar por software. No pude comprobar si usó la GPU (`chrome://gpu` no abre en ese modo). Las comparaciones entre variantes sirven; los FPS absolutos hay que confirmarlos en un teléfono.
- El intervalo de `requestAnimationFrame` sale en múltiplos de 16,7 ms, así que el p95 aparece como 17, 33, 50, 67 ms.
- La rueda del mouse no es un pellizco.
- La primera tanda (tablas 1 y 2) usó el user agent de escritorio con una ventana de celular. Eso exagera el costo en el celular (ver hallazgo 3). Se conserva porque sirvió para encontrar los costos.

## Hallazgos

### 1. Los pines son casi todo el costo

Tabla 1. Producción, ventana de 412 × 860 con user agent de escritorio, CPU ×4. Se ocultó cada capa con CSS.

| Variante | FPS | p95 | Cuadros >50 ms | Tareas largas | Máxima |
|---|---:|---:|---:|---:|---:|
| Sin cambios | 30 | 117 ms | 12,5 % | 8.451 ms | 447 ms |
| Sin animación de pilas | | 83 ms | 7,5 % | 5.663 ms | 361 ms |
| Sin sombras | | 100 ms | 8,8 % | 7.075 ms | 375 ms |
| Pilas sin láminas de fondo | | 100 ms | 8,7 % | 5.823 ms | 367 ms |
| Sin pines | | 17 ms | 1,0 % | 697 ms | 163 ms |
| Sin teselas | | 100 ms | 9,4 % | 6.475 ms | 377 ms |
| Tema oscuro (filtro sobre las teselas) | | 117 ms | 12,8 % | 8.214 ms | 395 ms |

Esa tanda todavía no medía FPS. El 30 de la primera fila viene de la tanda siguiente, con el mismo perfil sobre la compilación local.

En la traza del recorrido, sin cambios: recálculo de estilos 3,4 s, capas (*Layerize*) 2,9 s, *hit-test* 2,3 s, pintura 2,3 s y layout 1,1 s. En el JavaScript, el tiempo propio más alto es de `alturasHoja` (`src/visor/hoja.ts:22`, 1,2 s), seguida por `_forceLayout` de markercluster (1,0 s) y `createIcon` de Leaflet (0,5 s).

`alturasHoja` lee `escenario.getBoundingClientRect()`. La llama `pintarIrZona` en cada `moveend` (por `centroVisible` y `alturaTapada`), justo después de que markercluster cambió el DOM, así que obliga a un layout en ese momento. `_forceLayout` es la animación de markercluster al separar y juntar pilas.

### 2. Arreglos medidos uno por uno

Tabla 2. Compilación local, mismo perfil que la tabla 1.

| Variante | FPS | p95 | Cuadros >50 ms | Tareas largas | Máxima |
|---|---:|---:|---:|---:|---:|
| Sin cambios | 30 | 117 a 133 ms | 11 a 14 % | 7.210 a 9.269 ms | 376 a 494 ms |
| `alturas`: las alturas de la hoja en caché, se olvidan al redimensionar | | 133 ms | 14,3 % | 9.147 ms | 417 ms |
| `sinanim`: markercluster con `animate: false` | | 100 ms | 9,8 % | 7.069 ms | 396 ms |
| `contain`: `contain: layout style paint` en cada pin y pila | | 133 ms | 11,3 % | 7.967 ms | 489 ms |
| `nohit`: pines sin `pointer-events` durante el arrastre | | 150 ms | 13,7 % | 9.202 ms | 462 ms |
| `2d`: pines ubicados con `translate` 2D en vez de `translate3d` | | 467 ms | 39,6 % | 44.113 ms | 574 ms |
| M = `alturas` + `sinanim` + `contain` | 37 | 67 ms | 6,0 % | 4.216 ms | 264 ms |
| M + sin sombras y sin giros | 37 | 67 ms | 6,0 % | 4.064 ms | 264 ms |
| M + pila mínima (sin texto oculto, sin franja, sin láminas de fondo) | 41 | 50 ms | 5,5 % | 3.403 ms | 192 ms |
| M + sin pines sueltos | 41 | 50 ms | 4,4 % | 3.150 ms | 237 ms |
| M + sin pilas | 50 | 33 ms | 2,3 % | 1.541 ms | 155 ms |
| M + `radio`: radio de agrupación × 1,5 | 47 | 34 ms | 3,4 % | 2.141 ms | 168 ms |

`2d` queda descartado. `nohit` no cambia nada. Con M aplicado, las sombras y los giros dejan de pesar, así que se pueden conservar. El costo está en la cantidad de pilas en el DOM, no en cómo se dibuja cada una.

### 3. En escritorio, markercluster dibuja nueve pantallas

`_getExpandedVisibleBounds` de markercluster (`leaflet.markercluster-src.js:1109`) agrega una pantalla de margen hacia cada lado cuando `L.Browser.mobile` es falso, y ninguno en el celular. En el recorrido con la ventana de celular y user agent de escritorio, solo entre un cuarto y un tercio de las pilas del DOM estaban a la vista (196 en el DOM, 63 a la vista, al empezar). Se crearon 1.314 pilas en un recorrido. Con user agent de Android hay unas cuatro veces menos (59, todas a la vista, y 349 creadas). La variante `margen` deja un cuarto de pantalla en escritorio y no toca el celular.

### 4. Bug de diseño en escritorio y en el celular horizontal

En escritorio y en el celular horizontal, `.escenario` es una grilla de una fila automática. Esa fila crecía con todo el contenido del álbum: en producción `#mapa` mide 926 × 2726 px en una ventana de 1366 × 768, y lo mismo con 1920 × 1080 y 1024 × 700. Consecuencias comprobadas en producción:

- `.pagina` no se desplaza. La última sección del índice queda en y = 2704 y la rueda no la mueve.
- El centro de Leaflet queda en y = 1415, fuera de la pantalla. Centrar una zona o un punto elegido lo deja abajo, donde no se ve.

El CSS viene del prototipo (`diseno/prototipo/estilos.css:837`). El arreglo, `grid-template-rows: minmax(0, 1fr)`, está en la rama `fix/escritorio-panel` (commit `659ea20`, sin publicar), con una prueba e2e que falla sin él en los dos perfiles y pasa con él (24 de 24).

### 5. Con los perfiles correctos

Tabla 3. Compilación local. En escritorio todas las variantes llevan `filas`, el arreglo del hallazgo 4, porque cambia el tamaño real del mapa.

| Perfil | Variante | FPS | p95 | Cuadros >50 ms | Tareas largas | Máxima |
|---|---|---:|---:|---:|---:|---:|
| Celular, CPU ×4 | Sin cambios | 53 | 33 ms | 1,5 % | 785 ms | 102 ms |
| Celular, CPU ×4 | M | 55 | 17 ms | 1,5 % | 508 ms | 93 ms |
| Celular, CPU ×4 | M + `radio` | 57 | 17 ms | 0,7 % | 228 ms | 60 ms |
| Celular, CPU ×4 | M + sin pilas | 58 | 17 ms | 0,4 % | 110 ms | 59 ms |
| Celular, CPU ×4 | Sin pines | 58 | 17 ms | 0,4 % | 136 ms | 68 ms |
| Escritorio, CPU ×4 | `filas` | 16 | 200 ms | 24,7 % | 19.074 ms | 891 ms |
| Escritorio, CPU ×4 | M | 16 | 233 ms | 23,8 % | 17.020 ms | 859 ms |
| Escritorio, CPU ×4 | M + `margen` | 30 | 117 ms | 9,6 % | 5.793 ms | 341 ms |
| Escritorio, CPU ×4 | M + `margen` + `radio` | 35 | 83 ms | 9,5 % | 4.171 ms | 199 ms |
| Escritorio, CPU ×4 | Sin pines | 48 | 33 ms | 1,7 % | 1.287 ms | 260 ms |
| Escritorio, CPU normal | Sin `filas` (como producción) | 43 | 67 ms | 6,3 % | 2.314 ms | 135 ms |
| Escritorio, CPU normal | `filas` | 37 | 100 ms | 8,2 % | 3.990 ms | 214 ms |
| Escritorio, CPU normal | M | 43 | 83 ms | 6,6 % | 2.673 ms | 151 ms |
| Escritorio, CPU normal | M + `margen` | 54 | 33 ms | 1,0 % | 127 ms | 64 ms |
| Escritorio, CPU normal | M + `margen` + `radio` | 57 | 17 ms | 0,2 % | 0 ms | 0 ms |
| Escritorio, CPU normal | Sin pines | 59 | 17 ms | 0,0 % | 50 ms | 50 ms |

Las filas "sin `filas`" y "`filas`" no recorren el mismo mapa. Sin el arreglo, la vista visible es la parte de arriba de un mapa de 2.726 px. Con el arreglo, la vista queda centrada en Vice City, la zona más densa. La diferencia entre las dos no mide el costo del arreglo.

## Lo que no se midió

- Un teléfono real, Safari y Firefox.
- Pantallas de escritorio más grandes que 1366 × 768. Con 1920 × 1080 hay más pilas en la vista.
- La carga inicial. La decisión del 10 dic de no partir `leonida.json` ni recomprimir teselas hasta un benchmark sigue en pie: esta ronda no la toca.
- Memoria tras 50 ciclos, filtros y selección.
