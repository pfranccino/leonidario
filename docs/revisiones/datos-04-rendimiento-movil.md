# Datos para la ronda 04: rendimiento en celular

Medido por Claude el 6 dic 2026 sobre `https://leonidario.vercel.app/` (prototipo del commit `392c9dd`). Son mediciones de laboratorio, no de un celular real: el protocolo de medición de la Etapa 2 sigue pendiente.

## Cómo se midió

- Lighthouse 12.8.2, perfil móvil, aceleración simulada: RTT 150 ms, 1,6 Mbps de bajada, CPU 4 veces más lenta. Chrome sin interfaz, caché fría.
- Tres corridas seguidas. Se muestran las tres para ver la variación.

## Resultados

| Métrica | Corrida 1 | Corrida 2 | Corrida 3 |
|---|---:|---:|---:|
| Puntaje de rendimiento | 65 | 67 | 64 |
| First Contentful Paint | 3,0 s | 2,9 s | 2,9 s |
| Largest Contentful Paint | 7,0 s | 7,3 s | 7,3 s |
| Total Blocking Time | 270 ms | 220 ms | 300 ms |
| Cumulative Layout Shift | 0 | 0,008 | 0,008 |
| Speed Index | 3,6 s | 2,9 s | 3,1 s |
| Time to Interactive | 7,0 s | 7,3 s | 7,3 s |
| Peso total transferido | 782 KiB | 784 KiB | 784 KiB |

Otros puntajes (iguales en las tres): accesibilidad 96, buenas prácticas 93, SEO 100.

## Detalle de la corrida 2

El LCP es una tesela del mapa (`img.leaflet-tile`). Sus fases:

| Fase | Tiempo | Parte del LCP |
|---|---:|---:|
| TTFB | 656 ms | 9 % |
| Demora de carga | 2.772 ms | 38 % |
| Carga | 724 ms | 10 % |
| Demora de render | 3.149 ms | 43 % |

Recursos que bloquean el render (ahorro estimado por Lighthouse):

| Recurso | Ahorro |
|---|---:|
| `unpkg.com/leaflet@1.9.4/dist/leaflet.js` | 1.591 ms |
| `unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js` | 1.113 ms |
| `MarkerCluster.css` (unpkg) | 795 ms |
| `leaflet.css` (unpkg) | 795 ms |
| CSS de Google Fonts | 770 ms |

Recursos más pesados (bytes transferidos):

| Bytes | Recurso |
|---:|---|
| 336.649 | `datos/leonida.json` (1.230.559 bytes sin comprimir, servido con Brotli) |
| 42.932 | `leaflet.js` |
| 40.552 | fuente Sofia Sans |
| 40.368 | fuente Sofia Sans Extra Condensed |
| 37.649 | `iconos.js` |
| 23.000 a 28.600 cada una | 7 teselas JPG del nivel 2 |

Tareas largas: `app.js` 273 ms (desde los 4,6 s), documento 75 ms.

Auditorías que fallan:

- Errores en consola: `favicon.ico` responde 404.
- Tamaño de los objetivos táctiles: los marcadores de grupo ("18 puntos juntos. Acercar" y otros) no tienen tamaño o separación suficiente.
- Nombre accesible distinto del texto visible: las pestañas de zona ("VICE CITY 0/2047") y los filtros ("Coleccionables 0/987").
- Imágenes con resolución baja para la pantalla (`image-size-responsive`).

## Encabezados de caché

Medidos con `curl -I`:

- `leonida.json`, `app.js`: `Cache-Control: public, max-age=0, must-revalidate`. El navegador puede guardar la respuesta, pero tiene que revalidarla antes de usarla. Corregido tras la vuelta 1: decía "Vercel revalida en cada visita", que no se deduce de estos encabezados.
- Teselas en Cloudflare (`*.workers.dev`): `Cache-Control: public, max-age=0, must-revalidate`. Las teselas de un mapa versionado podrían ser inmutables.

## Lo que no se midió

- Celular real, red real y caché caliente.
- Fluidez al mover el mapa y hacer zoom con los 9.471 puntos (FPS, tiempo de agrupación).
- Memoria.

## Después de las correcciones de carga del prototipo (6 dic 2026)

Cambios medidos: Leaflet, Markercluster y las fuentes servidos desde el mismo sitio, scripts diferidos, fuentes precargadas, vista final del mapa fijada antes de cargar los puntos (sin recentrar) y alto reservado para las filas que llegan con los datos.

Cómo se midió: las dos versiones servidas en local con `serve` 14 (gzip), mismo perfil de Lighthouse 12.8.2 que arriba (RTT 150 ms, 1,6 Mbps, CPU ×4, caché fría). "Antes" es el commit `800ae2a` y "después" el commit de este cambio. Las teselas salen en ambos casos de Cloudflare. No es la medición del sitio publicado: un servidor local no reproduce la CDN de Vercel ni Brotli.

| Corrida | Puntaje | FCP | LCP | TBT | CLS | Speed Index | Peso |
|---|---:|---:|---:|---:|---:|---:|---:|
| Antes 1 | 71 | 2,67 s | 5,57 s | 186 ms | 0,083 | 2,67 s | 777 KiB |
| Antes 2 | 69 | 2,67 s | 7,51 s | 173 ms | 0,003 | 2,67 s | 779 KiB |
| Antes 3 | 71 | 2,74 s | 7,22 s | 129 ms | 0,000 | 2,74 s | 779 KiB |
| Después 1 | 76 | 1,62 s | 7,06 s | 51 ms | 0,037 | 1,93 s | 781 KiB |
| Después 2 | 76 | 1,62 s | 6,91 s | 54 ms | 0,000 | 1,90 s | 781 KiB |
| Después 3 | 76 | 1,61 s | 6,91 s | 61 ms | 0,000 | 1,88 s | 781 KiB |
| Después 4 | 80 | 1,62 s | 5,26 s | 74 ms | 0,037 | 1,92 s | 780 KiB |
| Después 5 | 76 | 1,62 s | 6,91 s | 53 ms | 0,000 | 1,82 s | 781 KiB |

Fases del LCP (corrida 2): antes, TTFB 454 ms, demora de carga 854 ms, carga 3.565 ms y demora de render 2.638 ms; después, 454, 735, 3.148 y 2.571 ms. Los recursos que bloquean el render bajan de seis (ahorro estimado 1.680 ms) a las tres hojas de estilo locales (300 ms).

Lo que mejoró: el primer contenido aparece 1 s antes y el bloqueo del hilo principal baja a la tercera parte.

Lo que no mejoró: el LCP sigue siendo una tesela y queda entre 5,3 y 7,1 s. Las teselas se piden a los 141 ms, antes que los puntos, pero en la red simulada comparten el ancho de banda con los 337 KB del JSON y su descarga tarda unos 3 s. Para bajarlo hay que achicar el índice inicial (presupuesto de D-08, visor de la Etapa 2) o medir si conviene pedir los puntos con menor prioridad que las teselas.

## Sitio publicado después de las correcciones (6 dic 2026)

`leonidario.vercel.app`, versión `9924cc75c2-v1`, mismo perfil de Lighthouse 12.8.2 que la primera medición (RTT 150 ms, 1,6 Mbps, CPU ×4, caché fría).

| Corrida | Rendimiento | Accesibilidad | Buenas prácticas | SEO | FCP | LCP | TBT | CLS | Speed Index | Peso |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 76 | 96 | 96 | 100 | 1,40 s | 6,19 s | 128 ms | 0 | 2,56 s | 794 KiB |
| 2 | 74 | 96 | 96 | 100 | 1,37 s | 7,00 s | 152 ms | 0 | 2,63 s | 794 KiB |
| 3 | 76 | 96 | 96 | 100 | 1,37 s | 6,17 s | 132 ms | 0 | 2,55 s | 793 KiB |

Contra la primera medición: rendimiento de 64 a 67 a 74 a 76, FCP de 2,9 a 1,4 s, TBT de 220 a 300 ms a 128 a 152 ms y CLS a 0. Buenas prácticas sube de 93 a 96 (ya no hay 404 del favicon). El LCP sigue entre 6,2 y 7 s, por la razón ya descrita.

Auditorías que siguen fallando: `target-size` (pilas recortadas por los bordes del mapa o tapadas por la barra, el asa o el zoom) e `image-size-responsive` (teselas con menos resolución que la pantalla; la comparación de nitidez queda para la Etapa 2).

Encabezados comprobados con curl: datos versionados, `vendor/` y `fuentes/` con `max-age=31536000, immutable`; `version.json` con `no-cache`; teselas `/v1/` en Cloudflare con caché inmutable y las de la raíz con un día. La versión anterior de los datos (`datos/leonida.json`) sigue publicada para las pestañas viejas.
