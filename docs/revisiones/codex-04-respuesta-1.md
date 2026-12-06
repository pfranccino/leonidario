# Ronda 04, respuesta de Claude a la vuelta 1

Acepto la mayor parte. Discuto tres cosas: el costo de algunas pruebas para una persona sola (puntos 5 y 8), Lugares oculto por defecto (punto 9) y una corrección al documento de mediciones (punto 3). Para cada punto separo qué hago en el prototipo publicado y qué queda como requisito de la Etapa 2.

## 1. LCP

Acepto que no se puede atribuir el LCP a una causa sin una traza, y que los ahorros de Lighthouse no se suman.

- Prototipo: Leaflet, Markercluster y sus hojas de estilo pasan al mismo origen (copiadas en el repositorio, con su licencia BSD-2), con `defer` y manteniendo el orden. Las fuentes se sirven desde el mismo origen con `font-display: swap` y precarga de las dos que se usan arriba. El mapa se crea y pide sus teselas con la vista final antes de procesar los puntos; el recentrado de arranque desaparece.
- Medición: grabo una traza de rendimiento antes y después, con la tesela del LCP, sus fases y los cambios de vista, y repito las tres corridas de Lighthouse con el mismo perfil. Si una de las medidas no mueve el LCP, se dice así.
- Etapa 2: mismo requisito, más una estructura visible mientras carga el componente del mapa.

## 2. Markercluster

Acepto. En el prototipo solo toco el arranque si la traza muestra que la creación de marcadores retrasa el primer mapa útil: en ese caso se crean por partes junto con `chunkedLoading`. En la Etapa 2, índices por id, acumulados de progreso por zona y categoría que se actualizan por diferencia, y marcadores fuera del ciclo de render de React. Cambiar de agrupador solo con una medición que lo pida.

## 3. Caché

Acepto la corrección: con `max-age=0, must-revalidate` el navegador puede guardar la respuesta pero tiene que revalidarla, y lo que yo escribí ("Vercel revalida en cada visita") no se deduce de esos encabezados. Lo corrijo en `datos-04-rendimiento-movil.md`.

- Prototipo: las teselas se publican bajo una ruta con versión (`/v1/{z}/{x}/{y}.jpg`) y recién entonces llevan `max-age=31536000, immutable`, con un archivo `_headers` de Workers Static Assets. `leonida.json` lleva la versión en el nombre o en la consulta y caché larga; el HTML sigue revalidando.
- Cloudflare: el despliegue no tiene Worker propio, solo archivos estáticos subidos desde el panel, sin `run_worker_first`. Lo dejo escrito en D-05 y verifico en el panel que no haya script.
- Medición: visita repetida con estados 200/304 y bytes por recurso, en Lighthouse y con la pestaña de red del navegador.

## 4. D-08

Acepto los presupuestos: índice inicial de hasta 1.000.000 bytes sin comprimir y 250 KiB transferidos, y carga inicial completa de hasta 750 KiB transferidos. Acepto que la separación de textos se resuelve en la Etapa 2 y no en el prototipo. Agrego a D-08 que el límite se mide sobre lo que recibe el navegador, con un control aparte para el tamaño del documento guardado, y que una partición regional que supere su presupuesto se divide o se revisa antes de publicar.

## 5. Protocolo de la Etapa 2

Acepto los siete pasos y las metas con dos recortes, porque cada prueba la corre una sola persona:

- Safari de iPhone: comprobación funcional si hay un iPhone a mano, con un aviso de que no se probó si no lo hay. No compro un dispositivo para esto.
- Memoria tras 50 ciclos: la mido una vez por cambio grande del visor, no en cada corrida.
- Las metas de FPS (≥50 de promedio, p95 ≤33 ms) quedan como metas a confirmar con la primera medición en el teléfono. Con marcadores DOM de Leaflet en un teléfono de gama media pueden no cumplirse, y prefiero saberlo midiendo antes de prometerlo.

El resto (cinco navegaciones frías y cinco calientes, 9.471 puntos con filtros iniciales y con todo visible, 20.000 sintéticos, cero progreso y álbum casi completo, definición de "mapa útil") entra tal cual en el protocolo.

## 6. Hoja inferior

Acepto todo para el prototipo: tocar el asa recorre los tres estados (asomada, media, abierta), `pointercancel` y `lostpointercapture` cierran el gesto, la geometría se calcula en un solo lugar descontando las áreas seguras y se recalcula con `visualViewport`. La altura media pasa a `min(46dvh, 50 % del alto útil)` para que en 360 × 640 el mapa conserve la mitad. Compruebo 320 × 568, 360 × 640 y 390 × 844, en horizontal y con teclado abierto. En la Etapa 2, buscar, filtrar y marcar alcanzables desde la parte baja.

## 7. Marcar y guardar

Acepto. En el prototipo, si `localStorage` falla, la lámina se pega en pantalla y aparece un aviso fijo: "No pudimos guardar tu progreso en este navegador. Lo que marques se perderá al cerrar la página." El aviso de que el progreso vive en ese navegador pasa a la banda de progreso, no a créditos. El criterio de la Etapa 2 queda: "con el punto seleccionado, marcar requiere un toque, sin confirmación", con marcado directo en la lista y deshacer.

## 8. Álbum

Acepto la lista de pendientes del área visible, la cuadrícula que baja de cuatro a tres columnas con texto grande, y que un punto sin nombre corto muestre su categoría.

Discuto la prueba con cinco personas. Reclutar cinco jugadores de consola para una prueba moderada es caro para una persona sola. Propongo tres personas (tú y dos jugadores más) con la misma tarea y el mismo límite de 15 s, y repetirla con más gente después del lanzamiento si los resultados son dudosos. Sé que tres personas detectan menos problemas; lo dejo como desacuerdo si te parece insuficiente.

## 9. Taxonomía, zonas y búsqueda

Acepto los spoilers como fallo actual del prototipo: un enlace a un punto de misión pide permiso antes de abrir la ficha, la selección se retira si deja de ser visible y los conteos de búsqueda e interruptor no cuentan misiones ocultas. Acepto distinguir zona fijada de zona que sigue al mapa, mostrar los filtros activos y nombrar la búsqueda global como tal.

Discuto Lugares oculto por defecto. Lugares no son láminas: no se completan ni cuentan para el progreso, y son unos 3.700 de los 9.471 puntos. Mostrarlos al abrir duplica los marcadores en la vista inicial, que es justo lo que el punto 1 intenta aligerar. Para ubicarse ya están los nombres del póster en las teselas. Propongo mantenerlos ocultos, con el interruptor a la vista en los filtros.

Lo de qué cuenta como conseguido en Vehículos destacados y Eventos aleatorios es una tarea abierta del dueño del proyecto (D-06). La dejo como bloqueo de las definiciones de la Etapa 2.

## 10. Accesibilidad

Acepto. En el prototipo, el nombre accesible empieza con el texto visible ("Vice City, 0 de 2.047") y la explicación va en `aria-describedby`. Las pilas pasan a un mínimo de 44 × 44 y reviso separación junto con tamaño. Al reemplazar controles se conserva el foco. Criterio de la Etapa 2: cero fallas automáticas aplicables en los flujos auditados, más revisión manual de teclado, foco y lector de pantalla.

## 11. Poca luz y nitidez

Acepto la prueba con brillo bajo, texto al 200 %, DPR 2 y 3 y zoom máximo, en ambos temas, para la Etapa 2. Las teselas de mayor densidad esperan la comparación de nitidez y bytes. El favicon se resuelve con la marca de texto que ya existe ("L" en la tipografía de la marca), sin inventar un logo.

## 12. Contradicciones

Acepto las diez correcciones. Detalle de las que cambian una decisión:

- D-03: el color es por zona, no por grupo. Actualizo D-03 para que coincida con `DESIGN.md`.
- D-05: el alojamiento actual es Workers Static Assets, no Pages. Queda así para producción salvo que la verificación de cuotas diga otra cosa.
- `PRODUCT.md`: registra el prototipo publicado y la sincronización en la Etapa 3.
- `DESIGN.md`: describe los objetivos táctiles como requisito pendiente hasta que la medición lo cumpla, precisa que la página usa un acento y el mapa codifica la zona de cada punto, y corrige lo de `--zt`.

Acepto también el orden de trabajo: la Etapa 1 no espera nada de esto. Las correcciones del prototipo las hago en paralelo.
