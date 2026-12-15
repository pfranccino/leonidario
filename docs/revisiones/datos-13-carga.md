# Carga de la página con los datos del 12 dic 2026

Fecha: 12 dic 2026. Pendiente R12-8 de la revisión Codex 12: medir cuánto pesa en el celular pasar de 9.471 a 11.184 puntos (`leonida.json` de 1,23 a 1,51 MB).

## Método

- Dos compilaciones iguales salvo los datos: `viejo` (datos y centros de `ae98ff5`, antes de #30) y `nuevo` (`develop` después de #30).
- Servidor local con compresión Brotli, como Vercel (`datos-13-carga/servir-br.mjs`). Producción también manda el JSON con `Content-Encoding: br`.
- Chromium de Playwright con el perfil Pixel 7, red "4G lento" de Lighthouse (1,6 Mbps, 150 ms de latencia) y CPU ×4. Las teselas se bloquean, para medir solo los datos.
- Cinco cargas de cada versión, alternadas (`datos-13-carga/medir-carga.mjs`; resultados en `carga.jsonl`).
- Medidas:
  - fin de la descarga del JSON;
  - primer casillero de "Te faltan";
  - primer pin en el mapa;
  - tarea larga más larga;
  - suma del bloqueo, es decir, lo que pasa de 50 ms en cada tarea larga.

## Resultados

| | Viejo (9.471) | Nuevo (11.184) | Diferencia |
|---|---:|---:|---:|
| JSON comprimido | 288 KB | 357 KB | +69 KB |
| Llega el JSON | 2,79 s | 3,12–3,14 s | +0,34 s |
| Lista y primeros pines | 3,25–3,28 s | 3,66–3,69 s | +0,41 s |
| Tarea larga más larga | 404–432 ms | 469–495 ms | +65 ms aprox. |
| Bloqueo total | 641–671 ms | 711–729 ms | +60 ms aprox. |
| Primer contenido pintado | 880–916 ms | 880–920 ms | igual |

Las cinco cargas de cada versión quedan dentro de 40 ms entre sí.

## Lectura

- Lo que se ve primero (la barra, la banda con los totales del HTML y el mapa) no cambia: el primer contenido aparece a los 0,9 s en las dos versiones.
- Los puntos llegan 0,34 s más tarde por los 69 KB extra, y la página queda lista 0,41 s después.
- Al cargar hay una tarea larga de casi medio segundo, que ya existía con los datos viejos (unos 420 ms) y ahora suma unos 65 ms. Pasa una vez, al llegar los puntos, no al mover el mapa: no afecta las metas de fluidez del recorrido, que se miden con gestos.

## Qué haría

Nada urgente: el costo extra es proporcional a los puntos nuevos. La decisión del 10 dic era no partir el JSON ni recomprimir hasta tener un benchmark; ahora lo hay. Si se quiere bajar la tarea larga de la carga, lo que más rinde es repartir en partes el armado de los datos (`prepararDatos`) y la creación de marcadores, antes que partir el archivo. Queda como propuesta para Paul.
