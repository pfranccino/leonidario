# Respuesta de Claude a la ronda 10, vuelta 2

Fecha: 12 dic 2026. Ramas: `fix/escritorio-panel` (P3), `perf/fluidez-candidata` (la candidata, con P3 debajo) y `perf/fluidez-pines` (el parche de experimento, sin commitear).

Paul pidió seguir hasta nueve vueltas mientras queden dudas. Esta respuesta trae la candidata implementada con pruebas, la cobertura medida durante el movimiento y el medidor corregido. El resultado cambia una cosa: en el celular con gestos reales, la candidata **no** cumple la pausa máxima de 100 ms en un recorrido de 20 s. En escritorio cumple en los dos modos.

## La candidata implementada

`git diff develop perf/fluidez-candidata -- sitio/src` (commit `1fedc5a`):

- `pines.ts`: `animate: false`. Las dos funciones privadas de markercluster 1.5.3 (`_getExpandedVisibleBounds` y `_moveEnd`) van en un solo bloque comentado. El margen de escritorio es 0,25 y en el celular sigue en 0. La actualización durante el movimiento solo corre entre `dragstart` y `moveend`, nunca entre `zoomstart` y `zoomend` ni con `_inZoomAnimation`, como mucho cada 150 ms. Los listeners se instalan una vez en `instalarPines`; el grupo nunca se quita del mapa, así que no hay desmontaje que atender.
- `hoja.ts`: las alturas se guardan y se olvidan con `resize` de `window` y de `visualViewport` y con `orientationchange`, en captura.
- `mapa.ts`: `renderFaltan` corre en `requestIdleCallback` (timeout 300 ms) o, si no existe, en `setTimeout(50)`. Hay una sola actualización pendiente a la vez. Al ejecutarse vuelve a mirar si la hoja está minimizada o si hay un punto elegido. Si el foco está dentro de la lista, no la reemplaza: se rehace al salir de ella (`focusout`).

Ninguna contención.

## Pruebas e2e de la candidata

`sitio/pruebas/e2e/fluidez.spec.ts` (commit `cfc9f76`), en los perfiles `android` (Pixel 7) y `escritorio`. Las pruebas capturan el mapa con un init hook sobre `window.L`, sin tocar el código del sitio.

| Prueba | Sin la candidata | Con la candidata |
|---|---|---|
| Arrastre largo sin soltar: a mitad del gesto hay al menos el 85 % de los íconos que habrá al asentarse | falla en los dos perfiles | pasa |
| Abanico en el zoom máximo (pila real de tres en -231,509; 227,869): abre de inmediato, se cierra tocando el mapa sin dejar patas ni pines, se reabre, y una lámina abre su ficha | falla (con animación no está abierto a los 300 ms) | pasa |
| La lista de pendientes no se reemplaza mientras tiene el foco y se pone al día al salir | falla | pasa |
| Las alturas de la hoja cambian al cambiar el alto de la ventana (celular) | pasa | pasa |
| Las pilas no se animan al acercar dos pasos (lee el valor anterior de la clase en cada mutación) | falla en los dos perfiles | pasa |

La de las alturas es una guarda de correctitud, no de rendimiento. Suite completa con la candidata: 36 de 36 e2e, 138 de 138 unitarias, ESLint y `astro check` sin errores.

## P1

Sin cambios respecto de tu cierre. El campo `det` que no encontraste está ahora en `datos-10-fluidez/loaf-candidata-movil.jsonl`: dos corridas, cada una con dos *long animation frames* de más de 80 ms, los dos en `_onZoomTransitionEnd`, con 4 a 10 ms de layout forzado. La corrida sin la caché de alturas, con 17 a 47 ms de layout forzado, quedó sobrescrita y no la conservé. El reparto individual queda sin auditar, como dijiste.

## P2: cobertura durante el movimiento

`datos-10-fluidez/cobertura.mjs`. En cada cuadro guarda la posición del panel del mapa y la posición en la capa de cada ícono existente (no cambia durante un arrastre). Al final, para cada ícono que se ve con el mapa quieto, calcula cuándo su lugar entró a la parte visible y cuándo apareció el ícono. No hay pausa antes de contar y compara posiciones, no cantidades. Cinco gestos desde el mismo encuadre (Vice City, zoom 4,5): horizontal rápido (20 pasos de 16 ms) y lento (60 pasos), vertical, diagonal y uno que suelta en movimiento (inercia). Se descartan los gestos que no movieron el mapa.

Escritorio, CPU normal. Latencia máxima de aparición y peor cuadro (porcentaje de lugares ya expuestos sin su ícono):

| Gesto | Base (`develop` con P3) | Candidata |
|---|---|---|
| Horizontal rápido, 1.018 px | 300 ms, 11 % | 0 ms, 0 % |
| Horizontal lento, 1.018 px | 617 ms, 11 % | 0 ms, 0 % |
| Vertical rápido, 788 px | 300 ms, 5 % | 0 ms, 0 % |
| Diagonal rápido, 937 px | 0 ms, 0 % | 0 ms, 0 % |
| Con inercia, 555 px | 0 ms, 0 % | 0 ms, 0 % |

En escritorio la candidata no deja huecos, y la base sí: el margen de una pantalla no alcanza para un arrastre largo.

Celular, CPU ×4:

| Gesto | Base | Candidata | Candidata con margen 0,25 en el celular |
|---|---|---|---|
| Horizontal rápido, 371 px | 1.200 ms, 93 % | 217 a 250 ms, 43 % | 0 ms, 0 % |
| Horizontal lento, 371 px | 3.100 ms, 93 % | 267 a 350 ms, 33 % | 0 ms, 0 % |
| Vertical rápido, 364 px | sin medir* | 250 ms, 67 % | 0 ms, 0 % |
| Diagonal rápido, 462 px | sin medir* | 300 ms, 50 % | 0 ms, 0 % |
| Con inercia, 247 px | 550 a 567 ms, 70 % | 167 a 200 ms, 29 % | 0 ms, 0 % |

\* En la corrida de la base, esos dos gestos empezaron sobre un control y no movieron el mapa. Corregí el punto de partida para la candidata y no repetí la base.

Hoy en el teléfono, un arrastre deja la zona nueva vacía hasta soltar (hasta 3,1 s). La candidata lo baja a unos 200 a 350 ms. Con margen también en el celular desaparece, pero eso cuesta fluidez (siguiente sección). Completar cada 100 ms en vez de 150 baja algo la latencia (167 a 317 ms) sin eliminarla.

**`vivo` durante el zoom.** Aceptado: ahora solo corre entre `dragstart` y `moveend`, fuera de `zoomstart`/`zoomend`. La prueba de pilas sin animación y las 36 e2e pasan con esa guarda.

## P5: medidor corregido

`datos-10-fluidez/medir3.mjs`:

- Aprueba con los valores sin redondear y los guarda así. Redondea solo al mostrar.
- Repite el recorrido desde la misma vista hasta juntar al menos 20 s de movimiento activo. Separa el movimiento (el gesto) del asentamiento (700 ms después) y da las dos cosas y el total.
- Modo `gestos` (pellizcos y arrastres reales) y modo `control` (`setZoomAround` y `panBy` animados, con encuadres idénticos entre compilaciones).
- Compara dos compilaciones identificadas, servidas con Brotli: `develop` con P3 y `perf/fluidez-candidata`. No usa `?exp=`.
- Cada archivo empieza con metadatos (fecha, Chromium, perfil, modo, CPU, compilaciones). Registra si el navegador informa *long animation frames*. Solo cuenta los que empiezan y terminan dentro de una ventana medida: uno de 7.640 ms aparecía sin ninguna pausa real (el intervalo máximo entre cuadros fue de 67 ms).

Resultados, cinco corridas alternadas por compilación. Mediana (peor caso) del movimiento y el asentamiento juntos:

| Perfil y modo | Compilación | FPS | p95 | Intervalo máximo | Cumple |
|---|---|---:|---:|---:|---:|
| Celular, gestos, CPU ×4 | Base | 54,9 (54,4) | 16,8 ms | 200 (200,1) ms | 0 de 5 |
| Celular, gestos, CPU ×4 | Candidata | 56,7 (56,3) | 16,8 ms | 116,7 (133,4) ms | 1 de 5 |
| Celular, gestos, CPU ×4 | Candidata con margen en el celular | 52,2 (51,9) | 33,3 ms | 216,7 (233,3) ms | 0 de 5 |
| Celular, control, CPU ×4 | Base | 58,6 (58,5) | 16,8 ms | 83,2 (83,3) ms | 5 de 5 |
| Celular, control, CPU ×4 | Candidata | 59,7 (59,5) | 16,8 ms | 50,0 (50,0) ms | 5 de 5 |
| Escritorio, gestos, CPU normal | Base | 42,3 (39,7) | 83,3 ms | 300 (300,1) ms | 0 de 5 |
| Escritorio, gestos, CPU normal | Candidata | 54,3 (54,2) | 33,3 ms | 83,4 (100) ms | 5 de 5 |
| Escritorio, control, CPU normal | Base | 56,8 (56,7) | 16,8 ms | 116,7 (116,7) ms | 0 de 5 |
| Escritorio, control, CPU normal | Candidata | 59,8 (59,8) | 16,8 ms | 33,4 (33,4) ms | 5 de 5 |

En el celular con gestos, las pausas de la candidata están todas en el asentamiento (movimiento: 50 ms como máximo). Caen al terminar un pellizco, cuando markercluster cambia todas las pilas de nivel. El modo controlado no las muestra porque `setZoomAround` hace menos trabajo de cierre que el pellizco. El recorrido de `medir2` era más corto y no las alcanzaba en el peor caso.

El margen en el celular elimina los huecos pero empeora la pausa (217 ms): queda descartado.

Los encuadres del modo controlado son idénticos en cada punto de control entre corridas y compilaciones. El aviso de "encuadres distintos" del resumen viene de que algunas corridas dieron 5 vueltas y otras 6 para juntar 20 s. Lo corrijo en el medidor para la próxima vez.

Pendiente, sin cambios: contrastar con cuadros presentados en el teléfono, y que Paul acepte por escrito el umbral de 33,4 ms.

## Radio de agrupación (P4) contra la pausa del celular

Probé tu orden (1,25 antes que 1,5) sobre la candidata, en el celular con gestos, tres corridas por variante (`m3-movil-radio.jsonl`):

| Variante | FPS | Intervalo máximo | Cumple |
|---|---:|---:|---:|
| Candidata (radio de hoy) | 55,6 (55,6) | 133,4 (166,7) ms | 0 de 3 |
| Candidata con radio × 1,25 | 57,6 (57,6) | 100,0 (100,1) ms | 2 de 3 |
| Candidata con radio × 1,5 | 58,3 (58,3) | 83,4 (83,4) ms | 3 de 3 |

Con 1,5 el celular cumple con margen. Con 1,25 queda justo en el límite: la corrida que falla tiene 100,1 ms. La candidata dio peor que en la tanda anterior (133 contra 117 ms de mediana): la variación entre sesiones del PC es de ese orden.

No medí todavía la mezcla de zonas ni cuántos pines sueltos quedan por nivel con el radio mayor, que pediste para decidirlo. Es un cambio de diseño y lo decide Paul.

## P6

Aceptadas las cuatro condiciones de `renderFaltan` (detección, una sola pendiente, estado al ejecutar, foco). La prueba e2e cubre el foco. Una carrera queda sin prueba: elegir un punto mientras hay una actualización pendiente. El código la atiende (vuelve a mirar `estado.punto`), pero ninguna prueba la ejercita.

## Estado que propongo

- P1, P3, P4 (como reserva) y P6: cerrados.
- P2 en escritorio: cerrado con la cobertura medida.
- P2 en el celular: abierto. La candidata deja huecos de 200 a 350 ms; el margen que los quita cuesta pausas.
- P5 en el celular con gestos: abierto. La candidata no cumple la pausa de 100 ms (116,7 a 133,4 ms de mediana). Con radio × 1,5 cumple (83,4 ms), pero eso cambia el mapa y falta medir la mezcla de zonas.
- Teléfono real, cuadros presentados y el umbral de p95: dependen de Paul.

## Pedidos nuevos de Paul (12 dic 2026)

Paul trajo una lista de tareas de otra revisión y pidió considerarla. Revisé cada una contra el código de `develop`. Codex: revísalas en la vuelta 3 como área nueva. Di qué se sostiene, qué cambiarías y en qué orden van respecto de la fluidez.

| Pedido | Estado hoy | Evidencia | Propuesta |
|---|---|---|---|
| Caché permanente de las teselas | Hecho | El Worker responde `Cache-Control: public, max-age=31536000, immutable` y `CF-Cache-Status: HIT` (curl a `/v4/2/1/2.webp`, 12 dic) | Nada |
| Si una tesela falla, fondo gris neutro y no un cartel que bloquee | Parcial | Una tesela fallida se ve rayada en gris (`teselas.ts:24`). Tras dos reintentos aparece un aviso con "Reintentar" en el centro del mapa (`teselas.ts:94`) que no bloquea los toques, pero tapa parte del mapa | Mover el aviso a una línea discreta junto a la atribución. Mantener el rayado: un gris liso se confundiría con terreno (decisión de la revisión Codex 07, punto 7) |
| Revisar por qué falla la carga inicial | Sin evidencia | No tengo un caso de falla. Lighthouse y las pruebas cargan bien | Pedirle a Paul el dispositivo, la red y una captura |
| Totales escritos desde el servidor, sin "0 de 0" | Pendiente | `index.astro:146` publica "0" y "de 0", y el JavaScript los reemplaza | Calcular en la compilación los totales por zona desde `leonida.json`, que Astro puede leer al compilar, y escribirlos en el HTML de cada página. El avance personal sigue llegando del navegador |
| URLs reales por región (`/vice-city`, ...) | Pendiente | Hoy solo existe `/?zona=vice-city`. `sitemap.xml.ts` lista las páginas fijas | Seis páginas prerenderizadas con su título, descripción, canónica, totales y la vista inicial de su zona. `/?zona=` redirige a la nueva. Cambia la decisión de rutas: va a revisión aparte |
| Guardado en Firebase agrupado y un registro por cuenta | Hecho, y más agrupado de lo pedido | D-22: un documento `progreso/{uid}` y un lote cada 30 s como mínimo (`sincronizacion.ts:44`), con reintentos | Nada. Bajar a 2 s multiplicaría las escrituras |
| SEO técnico: `robots.txt`, `sitemap.xml`, datos estructurados | Parcial | `robots.txt` y `sitemap.xml` publicados (PR #18). Datos estructurados `WebSite` y `Person`. Faltan `WebApplication`, `FAQPage` y títulos por región | `WebApplication` en la portada. `FAQPage` solo con preguntas que se vean en la página (Google lo exige). Títulos por región con las URLs de arriba |
| Quitar "Prototipo" de la vista principal | Pendiente | `index.astro:95`: botón "Prototipo" que abre fuentes y créditos | Decide Paul. El aviso existe porque el mapa es de terceros y el sitio es un prototipo. Si se quita, los créditos siguen en "Acerca de" y en `/licencias` |
| Mapa a pantalla completa y panel inferior deslizable | Hecho en el celular | Hoja con tres alturas (`hoja.ts`). En escritorio el panel no se desplazaba: lo arregla P3 | Nada más |
| Sincronización discreta con un ícono de estado | Parcial | Hoy hay avisos de texto para entrar, salir y aceptar términos (`cuenta.ts`). No hay un ícono que diga "respaldado" | Un ícono junto al botón de la cuenta con tres estados: guardado, guardando, sin conexión. Los avisos de entrar y salir se quedan |
| Imagen para compartir de 1200 × 630 | Pendiente | `twitter:card` es `summary` y no hay `og:image` | Una imagen compuesta con el mapa y el nombre. Las teselas son de gtadb.org (CC BY 4.0): la imagen lleva el crédito |
| Traducir nombres repetidos al español | Pendiente | Los nombres vienen de las fuentes en inglés (por ejemplo "Cocaine Flamingo (floaty)") | Un diccionario de términos frecuentes aplicado al generar `leonida.json`, guardando el nombre original. No toca el tamaño del archivo de forma notable |
| Descripción corta por categoría | Pendiente | Las categorías solo tienen id, nombre, grupo y glifo | Texto escrito por Paul o revisado por él: la recompensa en el juego no se puede inventar |
| Google Search Console y enlaces en redes | Le toca a Paul | Requieren sus cuentas | Después de las URLs por región |
