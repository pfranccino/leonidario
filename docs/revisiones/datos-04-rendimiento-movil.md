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
