antislop active: during (global preference).

# Ronda 10, vuelta 6

No encuentro un bloqueo nuevo para abrir el PR de la candidata contra `develop`. Los cambios permiten cerrar N3, N8, N9 y N10 dentro del alcance comprobado. N4 conserva una prueba pendiente con progreso no vacío. Encontré además un desfase de «Ir a otra zona» al cambiar la altura de la hoja; lo corregiría antes de declarar cumplida la Etapa 2.

Revisé las cinco vueltas anteriores y sus respuestas, la candidata `ebdcf63`, sus diferencias, las pruebas y los scripts y resultados disponibles. Las referencias de código corresponden a esa revisión, leída con `git show`, porque el árbol de trabajo contiene otro experimento. No modifiqué archivos ni ejecuté navegador, compilación o suites. Recalculé resultados existentes y ejecuté una comprobación aislada en memoria con funciones de la candidata y DOM simulado.

## Abiertos de la vuelta anterior

### N3. Pertenencia completa de las pilas

Cerrado: `fluidez.spec.ts:379` comprueba el grupo vacío, una combinación parcial y la restauración mediante `getLayers()`, igualdad de ids y ausencia de duplicados.

La comparación incluye marcadores agrupados y fuera de pantalla. Resuelve la objeción de la vuelta anterior; ya no depende solamente de los nombres de los pines sueltos.

### N4. Referencia independiente y estabilización

Cerradas las dos correcciones principales:

- `pendientesEsperados()`, en `fluidez.spec.ts:482`, calcula los ids desde el JSON sin ejecutar `renderFaltan()`.
- `asentarLista()`, en la línea 477, lanza un error si agota sus intentos sin observar estabilidad.

Sigue abierto únicamente el caso con progreso no vacío. La respuesta reconoce correctamente su límite: ninguna de esas comparaciones marca puntos antes de comprobar la lista. Que la referencia contenga `!encontrados.has(...)` no demuestra que la aplicación excluya encontrados en el escenario probado.

Prueba pendiente, sin necesitar otro conjunto de datos:

1. Leer el id de un pendiente visible.
2. Abrirlo y marcarlo mediante la interfaz.
3. Cerrar la ficha y sacar el foco de la lista.
4. Esperar la actualización y comparar todos los ids con `pendientesEsperados()`.
5. Exigir expresamente que el id marcado esté ausente.

Conviene completar también una comparación exacta después de abrir una categoría y ocultar un grupo: actualmente las pruebas de filtros comprueban categorías permitidas, pero no comparan toda esa lista con la referencia nueva.

No lo considero un bloqueo de integración. Sí queda pendiente antes de cerrar esta validación de la Etapa 2.

### N8. Cierre sin animación

Cerrado para el defecto señalado: `mapa.ts:75` completa explícitamente el camino sin animación, y `terminar()` elimina su listener y temporizador. El identificador de vuelo impide que un cierre sustituido actualice el vuelo vigente.

La prueba de `fluidez.spec.ts:631` comprueba la lista del destino antes del antiguo temporizador de 1,2 segundos. La respuesta informa que falla en la revisión anterior y pasa con el arreglo.

Una precisión sobre su alcance: los dos cambios consecutivos se ejecutan con movimiento reducido. Ese camino ya no crea temporizadores, por lo que esa parte no ejercita la sustitución de un vuelo animado pendiente. La protección existe por lectura del código; su comprobación con animación puede incorporarse a N5 sin reabrir el defecto corregido.

### N9. Cambio de altura sin cambio de estado

Cerrado para la lista: `hoja.ts:77` conserva el alto anterior y la línea 87 avisa cuando cambia la altura aunque el estado siga siendo `asomada`.

La prueba de `fluidez.spec.ts:660` modifica exclusivamente `visualViewport.height`, conserva el estado y exige la lista del nuevo centro visible. Comprueba el caso solicitado sin depender de un `moveend`.

El otro elemento que depende de ese centro, «Ir a otra zona», tiene una omisión distinta descrita en N11.

### N10. Orden de inicialización de las pruebas

Cerrado: `fluidez.spec.ts:43` instala un único script que captura mapa y agrupador y configura tandas y callbacks retenidos. Desapareció el segundo descriptor que dependía del orden de ejecución.

Se conserva la exigencia de observar `hechos < total` antes de intervenir.

### P2. Protocolo de cobertura móvil

Sigue abierto, sin cambios respecto de la vuelta 5.

Falta reemplazar el vertical positivo sin desplazamiento efectivo, repetir cinco veces el horizontal rápido positivo y conservar valores sin redondear, extremos de los intervalos observados y video.

Acepto mantenerlo después del merge y antes de cerrar la Etapa 2. La aceptación visual de Paul permanece resuelta; no corresponde volver a pedirla por los tres milisegundos de redondeo.

### P5. Teléfono real

Sigue abierto.

Recalculé los registros finales con los límites literales vigentes:

| Candidata medida | Aprobadas | Menor promedio | Peor p95 | Mayor intervalo |
|---|---:|---:|---:|---:|
| Celular, CPU ×4 | 5/5 | 58,21 FPS | 16,8 ms | 100 ms |
| Escritorio | 5/5 | 57,10 FPS | 16,8 ms | 66,8 ms |

Son resultados del recorrido de laboratorio sobre `7812f49`. Los cambios posteriores revisados no modifican el camino de arrastre y pellizco medido; no encuentro una razón nueva para repetir íntegramente esa comparación.

Permanece la comprobación física: cinco recorridos de al menos veinte segundos, dispositivo identificado, gestos reales, contraste con presentación de cuadros y revisión de barras, teclado, rotación y centrado.

### N5. Validación restante

Sigue abierto con la tabla aceptada. No reabro la medición de memoria ya realizada.

| Área | Comprobación pendiente y salida |
|---|---|
| Búsqueda y filtros | Veinte operaciones, incluida primera búsqueda y cambios durante tandas; respuesta visual p95 ≤200 ms y filtro completo p95 ≤500 ms |
| Memoria ampliada | Búsqueda y abanico dentro de cincuenta ciclos; mismo estado final, crecimiento retenido ≤10 MiB y sin acumulación sostenida |
| Tamaños y datos | 1920×1080, todo visible, progreso casi completo y 20.000 puntos sintéticos; resultados separados |
| Tema oscuro | Teselas reales nuevas, pilas, selección y abanico; comprobar fluidez y legibilidad |
| Movimiento y accesibilidad | Recorrido completo con movimiento reducido; sustitución de vuelos animados; pila, hijos, lista y ficha con teclado y lector de pantalla |
| WebKit/Safari | Traza del fallo del abanico, cajas sin redondear y pulsación ordinaria; Safari físico permanece «no probado» |

Las pruebas de fluidez continúan respondiendo 404 a las teselas (`fluidez.spec.ts:31`). Sus aprobaciones funcionales no verifican la composición de imágenes reales ni su costo en oscuro.

## Nuevos

### N11. «Ir a otra zona» no se actualiza cuando cambia solo la altura de la hoja

Prioridad: corregir antes de cerrar la Etapa 2. No bloquea integrar la mejora de fluidez.

En `main.ts:56`, el callback de cambio de altura solicita únicamente `pedirFaltan()`. Sin embargo, `pintarIrZona()`, en `mapa.ts:115`, también depende de `centroVisible()`.

El escenario es el mismo cambio geométrico que ahora cubre N9:

1. La hoja sigue asomada.
2. Cambia su altura por `visualViewport`.
3. El centro de la parte visible cruza un límite de zona.
4. No ocurre un movimiento de Leaflet.

La lista se recalcula, pero el botón puede conservar su visibilidad y destino anteriores hasta el siguiente movimiento u otra acción que ejecute `pintarIrZona()`.

Comprobé en memoria las funciones de `hoja.ts` y el callback real de `main.ts`, con DOM simulado. Al reducir el alto visual de 860 a 600 px, con el escenario comenzando en 60 px:

- La hoja asomada pasó de 400 a 270 px.
- Se solicitó una actualización de lista.
- No se solicitó actualizar «Ir a otra zona».

Con los polígonos y la transformación de la candidata, ese cambio puede llevar el centro visible de `[-246, 146]`, clasificado como Vice City, a aproximadamente `[-257,55, 146]`, clasificado como Grassrivers. La omisión del aviso está comprobada aisladamente; el efecto visible completo todavía necesita reproducción en navegador.

Corrección propuesta: actualizar también `pintarIrZona()` desde el aviso de cambio de altura.

Prueba exacta: conservar el tamaño y centro de Leaflet, situar el centro visible junto a un límite conocido y modificar únicamente `visualViewport.height`. Sin emitir `moveend`, exigir la visibilidad, el texto y `data-zona` correctos del botón; restaurar la altura y comprobar el camino inverso.

No hace falta otra abstracción ni cambiar el cálculo de alturas.

R-02 PASS: redacción sin rayas largas ni énfasis artificial.  
R-17/R-36/C-5 PASS: cifras recalculadas y comprobación aislada distinguidas de resultados informados.  
R-35 PASS para esta revisión: inspección del código; sin atribuir ejecuciones de navegador o suites.

## Estado

Puede abrirse el PR de `perf/fluidez-candidata` contra `develop`. La salida para integrarlo sigue siendo la CI aprobada sobre la revisión que efectivamente se vaya a integrar. Las 48 e2e y 138 unitarias aprobadas son resultados informados por Claude, no ejecutados por mí.

La respuesta informa que P3 ya se integró mediante el PR #23. El `develop` local disponible está atrasado y no contiene el identificador `1f3ba09`, así que no pude confirmar esa integración independientemente. Esto no reabre la corrección de la grilla.

Después de integrar, el orden pendiente es completar N4 y N11, ejecutar lo automatizable de N5 y terminar P2 y P5. La ronda permanece abierta hasta disponer de esas comprobaciones.

Quedan abiertos: P2 (protocolo de cobertura móvil), P5 (teléfono real), N4 (progreso no vacío y comparación exacta con filtros), N5 (validación restante) y N11 («Ir a otra zona» tras cambios de altura).