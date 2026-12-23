# Carga de la página, 23 dic 2026

Mismo método que `datos-13-carga.md`: Pixel 7 simulado, "4G lento" (1,6 Mbps, 150 ms), CPU ×4, Brotli, teselas bloqueadas y cinco cargas por versión. Medianas:

| | 12 dic (11.184 puntos) | 23 dic, antes (13.165 puntos) | 23 dic, después |
|---|---:|---:|---:|
| Lista y primeros pines | 3,67 s | 4,86 s | 3,72 s |
| Tarea larga más larga | unos 480 ms | 569 ms | 202 ms |
| Bloqueo total | unos 720 ms | 865 ms | 438 ms |

Respuesta visual al tocar, con CPU ×4. Son dos a tres repeticiones por gesto, así que sirven para comparar y no como p95:

| | Antes | Después |
|---|---:|---:|
| Mostrar u ocultar un grupo | 200 a 328 ms | 56 a 88 ms |
| Primera letra en la búsqueda | 280 ms | 160 ms |

## Qué cambió

- Las notas en español (`textos-es.json`) se piden después de dibujar los puntos. Solo la ficha las muestra; si se abre antes de que lleguen, dice "Cargando la nota…" y se completa sola. Si fallan, muestra la nota en inglés.
- El trabajo al llegar los puntos se reparte: catálogo, página, creación de marcadores y pilas, con turnos para el navegador entre medio.
- El dibujo de cada pin se escribe al entrar al mapa, no al crear su marcador.
- La categoría se busca en una tabla y cada punto ya sabe si cuenta para el álbum. Antes se recorrían 57 categorías por punto.
- Al tocar un grupo, el interruptor cambia primero y el mapa lo sigue.

En esta primera vuelta `leonida.json` no se partió ni se recomprimió: pesaba 1,81 MB (424 KB transferidos).

## Notas en inglés fuera de `leonida.json`

El mismo día Paul aprobó separarlas en `textos-en.json`, que se pide después de dibujar los puntos, igual que las notas en español. Mismo método, `/vice-city`, cinco cargas por versión alternadas (medianas, y entre paréntesis el mínimo y el máximo):

| | Antes | Después |
|---|---:|---:|
| Lista y primeros pines | 3,76 s (3,73 a 3,81) | 3,11 s (3,09 a 3,12) |
| `leonida.json` descargado | 3,56 s | 2,94 s |
| `leonida.json` transferido | 424 KB | 298 KB |
| Tarea larga más larga | 212 ms | 212 ms |

- El total descargado casi no cambia; cambia el orden. En español llegan primero las notas en español y después las originales.
- La nota traducida se muestra sin esperar el original: "Ver el original en inglés" aparece cuando llega. Si no llega ninguna, la ficha lo dice y se reintenta al volver a abrir el punto.
- `leonida.json` pesa 1.337.852 bytes: sigue por encima del tope de D-08 (1.000.000 de bytes y 250 KiB transferidos).
