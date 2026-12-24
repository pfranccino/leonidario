# Teselas de 512 px, 24 dic 2026

Paul pidió mejorar las teselas en el celular y el uso de recursos en celular y escritorio. Este es el benchmark que faltaba desde el 10 de diciembre. No se cambió la compresión.

## El problema

Cada imagen de `/v4/` mide 1024 px y la pantalla de un celular muestra unos 412 px de mapa a lo ancho. La mayor parte de cada imagen se descargaba y se decodificaba sin verse. Además, la precarga bajaba el nivel siguiente de toda la vista, aunque al acercarse solo se ve la parte central.

## Qué cambia

- **Teselas `/v5/`:** 512 px, desde las mismas teselas de gtadb, con la misma escala y la misma calidad (WebP 90). Son 4.528 imágenes y 43,4 MB.
- **Mar liso:** no se escribe una imagen si todos sus píxeles están a 2 niveles o menos (de 255) del color del mar. La página ya tiene ese fondo.
- **Precarga:** solo la parte central de la vista, sin el 20 % de cada lado.
- **Copia sin conexión:** guarda hasta 960 imágenes, la misma superficie que las 240 de antes. Las viejas se borran una vez por ráfaga; antes se listaban todas después de cada imagen. Las de `/v4/` se borran cuando la copia nueva está completa.

## Cómo se midió

Compilaciones locales servidas por HTTP/2 con Brotli, Chromium de Playwright, caché vacía y service worker bloqueado, en `/vice-city`. Celular: Pixel 7 simulado con CPU ×4. Escritorio: 1920 × 1080 con 40 Mbps. 4G lento: 1,6 Mbps y 150 ms; 4G: 9 Mbps y 60 ms. El recorrido son ocho pasos programados de zoom y desplazamiento. Cuatro corridas por versión (`tiles-final.jsonl`). La memoria es ancho × alto × 4 de las imágenes en el DOM, no la memoria total del navegador.

Medianas, y entre paréntesis el mínimo y el máximo:

| | v4 | v5 |
|---|---:|---:|
| Celular: teselas de la primera vista | 490 KB | 315 KB |
| Celular: pico de memoria de teselas | 32 MB | 14 MB |
| Celular, 4G lento: mapa nítido al abrir | 5,86 s (5,69 a 6,06) | 4,69 s (4,42 a 4,88) |
| Celular, 4G lento: espera sumada tras los ocho pasos | 6,84 s (6,39 a 7,05) | 1,77 s (1,23 a 2,42) |
| Celular, 4G lento: teselas del recorrido | 2.880 KB | 1.511 KB |
| Celular, 4G: mapa nítido al abrir | 2,06 s (1,71 a 2,21) | 2,09 s (1,82 a 2,35) |
| Celular, 4G: espera sumada tras los ocho pasos | 0,70 s (0,40 a 0,99) | 0,66 s (0,45 a 1,01) |
| Celular, 4G: teselas del recorrido | 2.853 KB | 1.541 KB |
| Escritorio: teselas de la primera vista | 509 KB | 518 KB |
| Escritorio: teselas del recorrido | 9.899 KB | 6.568 KB |
| Escritorio: pico de memoria de teselas | 56 MB | 44 MB |
| Escritorio: espera sumada tras los ocho pasos | 1,03 s (0,79 a 1,24) | 1,04 s (0,89 a 1,08) |

## Fluidez

Gestos reales con `datos-10-fluidez/medir3.mjs`, con unos 13 a 15 s de movimiento por corrida (`smoothness.jsonl`). Medianas y peor caso:

| | FPS | p95 | Pausa máxima |
|---|---:|---:|---:|
| Celular v4 (8 corridas) | 58,1 | 16,8 ms | 67 ms (117) |
| Celular v5 (8 corridas) | 58,0 | 16,8 ms | 83 ms (117) |
| Escritorio v4 (3 corridas) | 55,8 | 33,3 ms | 67 ms (67) |
| Escritorio v5 (3 corridas) | 55,9 | 33,3 ms | 67 ms (67) |

En el celular la pausa posterior al gesto crece un cuadro. Se probaron dos arreglos, cuatro corridas cada uno (`smoothness-trials.jsonl`): `decoding="async"` en las teselas y quitar el fundido de Leaflet. Los dos quedaron en 83 ms y se descartaron. La causa no está identificada.

## Calidad

En 301 zonas de 1024 px (todas las de zoom 0 a 3 y 260 al azar de zoom 4 a 6), contra el mosaico de las teselas originales (`compare-quality.py`): diferencia media de 1,21 niveles en v4 y 0,88 en v5; el 99 % de los píxeles queda a 6 niveles o menos en las dos. Seis capturas de celular, en claro y oscuro, difieren entre versiones en 1,1 niveles de media como máximo.

## Lo que no se midió

- Un teléfono real, Safari y Firefox.
- El efecto de guardar 960 imágenes en un teléfono con poco espacio.
