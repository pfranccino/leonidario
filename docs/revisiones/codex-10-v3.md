antislop active: during (global preference).

# Ronda 10, vuelta 3

La candidata mejora la fluidez, pero todavía no permite cerrar la ronda. En el celular persisten huecos durante el arrastre y pausas al terminar el pellizco. Además, encontré una acumulación de listeners en el código nuevo y dos problemas de filtros que las pruebas actuales no cubren.

Revisé las vueltas anteriores, la respuesta 2, los commits `1fedc5a` y `cfc9f76`, las dependencias instaladas y los resultados de `medir3.mjs`. No ejecuté navegador ni pruebas. Las referencias de código siguientes corresponden a `perf/fluidez-candidata`, salvo indicación contraria; el árbol de trabajo contiene otro experimento y no lo confundí con esa rama.

## Abiertos de la vuelta anterior

### P1. Alturas de la hoja

Cerrado en cuanto a implementación: la candidata invalida la caché antes de recalcular mediante listeners en captura. La comprobación física pendiente queda incluida en P5.

El reparto individual del ahorro de layout sigue sin poder auditarse porque se perdió la corrida de comparación. No hace falta recuperarla para decidir sobre el conjunto.

### P2. Cobertura durante el movimiento

Sigue abierto en celular. Tampoco daría por cerrada todavía la cobertura de escritorio.

La respuesta reconoce correctamente que la candidata deja contenido sin representar durante unos 200 a 350 ms en celular. Añadir margen móvil elimina los huecos en el recorrido informado, pero empeora las pausas hasta 233,3 ms. Esa variante no resuelve conjuntamente los dos problemas.

El nuevo script mejora mucho al anterior, pero tiene errores concretos:

- En `cobertura.mjs:57` observa todos los `.leaflet-marker-icon`. Esto incluye los rótulos, que también son marcadores de Leaflet, incluso cuando están ocultos por CSS. No todos los elementos contados son pines o pilas.
- En `cobertura.mjs:92` calcula el centro sumando media anchura y media altura a la traslación. Leaflet ya aplica el ancla mediante márgenes negativos, como confirma `Icon.js`, en `_setIconStyles`. Para estos pines, el cálculo desplaza artificialmente el centro unos 22 px; en pilas depende del tamaño.
- En `cobertura.mjs:95` usa exclusivamente los iconos presentes y visibles al final como referencia. Omite los puntos que atravesaron la vista y salieron antes de terminar, y no puede detectar un elemento que falte también al final.
- Identifica elementos por coordenadas redondeadas. Dos elementos coincidentes pueden confundirse.
- Conserva la primera aparición de cada elemento. Si después desaparece y vuelve a aparecer, la latencia calculada puede seguir siendo cero.

Por tanto, los resultados de escritorio respaldan continuar con margen 0,25, pero no demuestran cobertura completa durante todo el gesto.

Prueba exacta pendiente:

1. Limitar el seguimiento a pines y pilas, con identidades estables.
2. Corregir el cálculo de sus cajas y contrastarlo con `getBoundingClientRect()` en posiciones conocidas.
3. Obtener los elementos esperados de una referencia independiente del DOM observado, para cada encuadre.
4. Registrar todos los intervalos de ausencia mientras un elemento debería estar visible, incluyendo desapariciones y reapariciones.
5. Repetir horizontales, verticales, diagonales e inercia en ambos sentidos, con movimiento continuo y grabación.

La salida sigue siendo cobertura correcta sin franjas vacías perceptibles. No sustituiría ese requisito por una tolerancia de 350 ms sin decisión expresa de Paul.

La guarda que impide ejecutar `_moveEnd()` durante el zoom sí queda cerrada por lectura del código: ahora se limita al arrastre y su inercia, fuera de `zoomstart`/`zoomend`. No encontré una necesidad actual de desmontaje del grupo.

### P2. Abanico

Cerrado parcialmente: hay evidencia informada de apertura, cierre y reapertura sobre una pila real.

Sigue pendiente el caso pedido de desplazar el mapa con el abanico abierto y comprobar selección, foco y limpieza posterior. La prueba nueva no lo ejecuta. Además, su comprobación del hijo elegido tiene una debilidad descrita en N4.

### P3. Grilla

Cerrado en esta revisión: `659ea20` corrige las dos grillas y `3eb442e` comprueba desplazamiento real e intersección con el área visible. Se mantiene como arreglo independiente.

### P4. Radio

Cerrado como reserva. Los datos nuevos permiten evaluar mejor su costo, pero no autorizan activarlo automáticamente.

Encontré `mezcla.mjs` y `mezcla-radio.txt`, aunque la respuesta dice que esa medición estaba pendiente. Sus resultados muestran, para todo el mapa con la configuración usada:

| Nivel | Radio actual | Radio ×1,5 |
|---|---:|---:|
| Zoom 2: pilas que mezclan zonas | 13 % | 22 % |
| Zoom 2: puntos agrupados bajo el color de otra zona | 2 % | 4,4 % |
| Zoom 4: pines sueltos | 871 | 507 |
| Zoom 7: pines sueltos | 3.896 | 3.271 |

Estos datos confirman el intercambio: menos elementos individuales y más mezcla en algunos niveles. No muestran que la mezcla aumente uniformemente.

Las tres corridas de `exp-radio1.5` llegan a un máximo de 83,4 ms, pero pertenecen al experimento, no a una candidata definitiva con ese único cambio. Tampoco incluyen la prueba de cobertura móvil con el radio mayor.

Si se considera esa salida, falta medir en la implementación final:

- Cinco corridas alternadas.
- Cobertura durante el arrastre.
- Acceso a puntos en límites de zonas y dentro de pilas grandes.
- Comparación visual de los mismos encuadres con radio actual y ×1,5.

La elección visual corresponde a Paul una vez disponibles esas comparaciones. Todavía no la presentaría como una disyuntiva definitiva entre radio mayor y pausas.

### P5. Medidor y cumplimiento

Sigue abierto el cumplimiento. Quedan cerradas tres correcciones del medidor: aprobación sin redondear, separación de fases y recorridos que alcanzan al menos veinte segundos en la ventana denominada movimiento.

Recalculando los registros de cada archivo, sin mezclar la tanda posterior de radios:

| Perfil y modo de la candidata | Aprobadas con p95 ≤33,4 ms | Peor intervalo |
|---|---:|---:|
| Celular, gestos | 1/5 | 133,4 ms |
| Celular, control | 5/5 | 50 ms |
| Escritorio, gestos | 5/5 | 100 ms |
| Escritorio, control | 5/5 | 33,4 ms |

Esto confirma la corrección de la respuesta: el aprobado del modo controlado no sustituye el ensayo de pellizcos.

Quedan estas condiciones:

1. **Umbral escrito.** El medidor usa 33,4 ms y el documento conserva 33 ms. Hasta que Paul acepte el cambio, el escritorio con gestos no cumple literalmente el requisito vigente.
2. **Compilaciones identificables.** Los metadatos guardan nombres y URLs locales, pero no la revisión ni la huella de los artefactos servidos. La próxima medición debe conservarlas, especialmente al comparar variantes experimentales.
3. **Atribución de las pausas finales.** Los detalles de `loaf-candidata-movil.jsonl` corresponden al recorrido anterior y experimental. Respaldan investigar `_onZoomTransitionEnd`, pero falta una traza del incumplimiento de 133,4 ms de la candidata definitiva.
4. **Presentación real.** Sigue pendiente contrastar los callbacks de `requestAnimationFrame` con cuadros presentados en el dispositivo objetivo. Chrome distingue cuadros completos, parciales y perdidos; LoAF tampoco incluye el tiempo de presentación. [Referencia de rendimiento de Chrome](https://developer.chrome.com/docs/devtools/performance/reference), [documentación de LoAF](https://developer.chrome.com/docs/web-platform/long-animation-frames).

Hay además una limitación nueva en `medir3.mjs:235`: descartar LoAF cuyos extremos no caigan dentro de las ventanas puede eliminar trabajo que cruza sus límites. Para atribuir problemas conviene conservar esos eventos como solapados y guardar la cronología original. No invalida por sí solo el aprobado basado en intervalos, pero limita el diagnóstico.

La prueba física debe cubrir también barras, teclado, rotación y cambio entre hoja y panel lateral. Cambiar el viewport en Playwright comprueba una invalidación; no reproduce todos esos comportamientos del navegador.

### P6. Lista diferida y alternativas

Cerrado respecto de detección de `requestIdleCallback`, alternativa con temporizador, comprobación del estado al ejecutar y aplazamiento de reescrituras.

Sigue faltando la prueba de seleccionar un punto mientras hay una actualización pendiente. El código contiene la guarda correcta, pero el caso no está ejercitado. La acumulación de listeners encontrada ahora se trata en N1.

## Nuevos

### N1. Se acumulan listeners mientras la lista conserva el foco

Prioridad: corregir antes de integrar la candidata.

En `mapa.ts:96` se libera `faltanPendiente` antes de comprobar el foco. Si este permanece dentro de la lista, `mapa.ts:102` agrega un listener anónimo de `focusout`.

Cada movimiento posterior puede repetirlo. `{ once: true }` elimina cada listener cuando recibe el evento; no impide registrar cincuenta listeners diferentes antes del primer `focusout`.

Escenario: mantener enfocado un casillero y desplazar el mapa repetidamente mediante llamadas programadas o alguna interacción que conserve el foco. Al cambiar después de casillero o salir de la lista, todos los listeners acumulados programan temporizadores.

La prueba actual hace un solo movimiento y no detecta esta acumulación.

Corrección propuesta: mantener una única suscripción de salida del foco y un indicador de actualización pendiente. El paso entre botones de la propia lista debe conservar el aplazamiento sin registrar nuevas suscripciones.

Prueba exacta: mantener el mismo casillero enfocado durante cincuenta movimientos separados; comprobar que existe como máximo una espera de salida, que el foco se conserva al recorrer la lista y que al salir ocurre una sola actualización con el estado más reciente.

### N2. Los filtros no actualizan la lista de pendientes

Prioridad: corregir antes de certificar el flujo de filtros.

Es un fallo previo que la candidata conserva.

El manejador de grupos, en `pagina.ts:293`, actualiza marcadores, filtros e índice, pero no llama a `renderFaltan()`. `abrirSeccion()`, en `pagina.ts:250`, tampoco actualiza la lista.

Escenario: ocultar el grupo de un punto mostrado en «Te faltan cerca», o abrir una categoría distinta, sin mover el mapa. La tira conserva casilleros que contradicen los filtros. Como no se produce necesariamente un `moveend`, puede permanecer así indefinidamente.

Esto contradice el contrato escrito en el propio módulo: los pendientes respetan grupos, misiones y categoría.

Corrección propuesta: actualizar los pendientes también cuando cambia ese estado, mediante una vía compartida que conserve la protección del foco.

Prueba exacta: sin mover el mapa, ocultar el grupo de un casillero existente y abrir/cerrar una categoría. Comparar los ids de toda la lista con el conjunto permitido. Repetir con todos los grupos ocultos y al restaurarlos.

### N3. Los filtros pueden competir con una tanda de marcadores todavía pendiente

Prioridad: comprobar y corregir antes de aprobar cambios rápidos de filtros.

Es otro riesgo previo, independiente de la optimización nueva.

`pines.ts:165` incorpora inmediatamente los ids a `enPilas`; después entrega los marcadores a `addLayers()` con `chunkedLoading: true`.

Markercluster 1.5.3 procesa una parte y conserva el resto en una función que continúa mediante `setTimeout(process, chunkDelay)`. Si durante esa pausa se oculta un grupo:

1. La aplicación elimina sus ids de `enPilas`.
2. `removeLayers()` no encuentra todavía padre para los marcadores que siguen sin procesar.
3. La tanda anterior continúa y puede agregarlos después, aunque el filtro ya los excluya.

El recorrido de rendimiento espera al estado inicial y no reproduce esa carrera. Las pruebas nuevas tampoco.

Prueba exacta: forzar tandas pequeñas en el entorno de prueba, cambiar el filtro cuando `chunkProgress` indique `offset < total` y dejar terminar todas las tandas. Comparar los ids reales del grupo con el estado final, sin limitarse a contar iconos. Repetir ocultar, mostrar y seleccionar un punto durante la carga.

La corrección debe impedir que una tanda obsoleta determine el resultado final. Serializar y reconciliar las tandas, o controlar la cola desde la aplicación, son opciones; desactivar la fragmentación sin medir puede devolver el bloqueo al hilo principal.

### N4. Las e2e prueban menos de lo que anuncian

Prioridad: reforzar junto con P2 y N1.

La prueba de cobertura de `fluidez.spec.ts:138` espera 250 ms antes de contar. Sigue comprobando recuperación con el botón pulsado, no cobertura continua. Además, acepta hasta aproximadamente un 15 % de faltantes y compara cantidades. Puede mantenerse como prueba de recuperación, pero su nombre y su uso como evidencia deben reflejarlo.

La prueba del abanico también admite un falso positivo:

- En `fluidez.spec.ts:183` elige cualquier pin situado a entre 8 y 80 px de la pila.
- Puede ser un pin que ya existía cerca.
- Después comprueba cualquier ficha visible y cualquier URL con `?punto=`.

Por tanto, no demuestra que se haya elegido un hijo del abanico.

Hay que identificar los hijos de la pila y exigir el id concreto en la ficha y en la URL. Añadir desplazamiento con el abanico abierto, cierre, reapertura y ausencia de patas o hijos residuales.

Finalmente, la prueba del foco solo exige que la lista cambie al salir. Una lista vacía o incorrecta también satisfaría `not.toEqual(antes)`. Debe comprobar los pendientes esperados y conservar el foco en el control de destino.

Los resultados de 36 e2e aprobadas siguen siendo útiles, pero no cierran esos escenarios.

### N5. Accesibilidad, memoria y estados todavía sin evidencia

Sigue abierto como validación de la candidata. No encontré resultados que permitan declararlo correcto o defectuoso.

La comprobación pendiente debe cubrir:

| Área | Prueba concreta | Salida |
|---|---|---|
| Teclado | Abrir pila, recorrer hijos, elegir, cerrar ficha y cambiar filtros mientras hay actualizaciones pendientes | Foco visible y predecible; ningún control enfocado eliminado sin destino |
| Lector de pantalla | Recorrer pendientes, pila, hijo y ficha; mover el mapa mientras se lee la lista | Nombres correctos y conservación de la lectura durante actualizaciones |
| Movimiento reducido | Repetir selección, zoom, abanico, pegar y deshacer con la preferencia activa | Estado completo y comprensible; sin vuelos o animaciones de pegar |
| Memoria | Cincuenta ciclos sobre vistas calentadas: mover, zoom, abanico, buscar, filtrar, seleccionar y cerrar | Crecimiento retenido ≤10 MiB, sin tendencia continua; revisar también nodos y listeners |
| Tema oscuro | Mismo recorrido y encuadres, incluyendo teselas nuevas y zoom máximo | Metas de fluidez y legibilidad conservadas |
| Búsqueda y filtros | Veinte operaciones, incluida primera búsqueda y cambios rápidos durante tandas | Respuesta visual p95 ≤200 ms y actualización completa de filtro p95 ≤500 ms |
| Tamaño y datos | Escritorio 1920×1080; filtros iniciales y todo visible; progreso vacío y casi completo; 20.000 puntos sintéticos | Resultados separados e identificados, sin extrapolar del perfil actual |
| Safari | Hoja, teclado, barras, rotación, abanico y actualización diferida | Comprobación funcional registrada; si no hay dispositivo, «no probado» |

La caché de marcadores por id puede crecer al visitar puntos nuevos y luego estabilizarse. Ese crecimiento inicial no demuestra una fuga. La prueba de memoria debe empezar después del calentamiento y comparar la misma métrica y el mismo estado final.

La alternativa con `setTimeout(50)` cubre la ausencia de `requestIdleCallback`; no demuestra por sí sola que Safari conserve la fluidez.

### N6. Pedidos adicionales de Paul

Los revisaría en este orden respecto de la fluidez. Las tareas de publicación y contenido no deben convertirse en condiciones adicionales para cerrar el arreglo del mapa.

| Pedido | Revisión y orden |
|---|---|
| Caché de teselas | Se sostiene como realizado en configuración: `preparar_cloudflare.py` genera un año e `immutable` para rutas versionadas. Lo llamaría caché HTTP de un año. El `HIT` es una comprobación informada por Claude, no reproducida aquí. Sin cambio ahora. |
| Falla de una tesela | Se sostiene conservar una representación distinguible del terreno. Un aviso discreto es razonable, siempre que mantenga estado accesible y «Reintentar» operable. Después de los fallos funcionales de esta vuelta. |
| Falla de carga inicial | Falta un caso concreto. Mientras se recoge dispositivo, URL, red y error, comprobar por separado fallo del JSON, del JavaScript y de las teselas. Lighthouse cargando bien no descarta fallos intermitentes. Una falla real de arranque tendría prioridad sobre fluidez. |
| Totales desde HTML | Se sostiene corregir «0 de 0». Deben corresponder a la zona inicial y a la política de spoilers. El avance personal permanece desconocido hasta leerlo; no debe presentarse como cero confirmado. Arreglo independiente y pequeño. |
| URLs regionales | Revisión aparte, después del funcionamiento. Mantener enlaces existentes y conservar `cat`, `punto` y demás estado al migrarlos. Cada página necesita contenido y metadatos coherentes con su región. |
| Guardado agrupado | Se sostiene mantenerlo. Precisión: el primer envío se programa a los 3 s y los siguientes respetan 30 s como mínimo. No modificar ese intervalo por esta ronda. |
| SEO técnico | Mantener robots, sitemap y datos reales. Retiraría `FAQPage` de la lista de pendientes para obtener resultados enriquecidos: Google dejó de mostrar esa función desde el 7 de mayo de 2026 y retiró su documentación en junio. [Actualizaciones oficiales de Google Search](https://developers.google.com/search/updates). `WebApplication` no requiere adelantarse a los arreglos funcionales. |
| Quitar «Prototipo» | Decisión editorial de Paul. Si cambia, actualizar también las referencias del pie y conservar el acceso visible y accesible a fuentes y créditos. |
| Mapa y panel inferior | Se sostiene como implementado, con P3 para los diseños laterales. Quedan las comprobaciones físicas incluidas en P5. |
| Indicador de sincronización | Se sostiene, después de la fluidez. Debe distinguir confirmación del servidor, cambios pendientes y fallo; también contemplar conflictos. No anunciar «respaldado» solo por guardar localmente. |
| Imagen para compartir | Se sostiene como tarea posterior, con atribución y metadatos. No mejora el movimiento del mapa. |
| Traducciones repetidas | Se sostiene, conservando ids y nombre original. La búsqueda debe encontrar ambos nombres y las traducciones requieren revisión de contexto. |
| Descripción por categoría | Se sostiene con texto verificado o revisado por Paul. Después de corregir filtros y pendientes. |
| Search Console y redes | Search Console puede prepararse con las URLs actuales; no necesita esperar a las regionales. La promoción puede coordinarse con los arreglos funcionales. |

## Estado

La candidata está lista para continuar la validación y corregir los fallos identificados. Todavía no está demostrado el cumplimiento móvil.

El siguiente orden de trabajo es:

1. Mantener P3 separado.
2. Corregir N1 y N2; reproducir de forma determinista N3 y resolver la carrera.
3. Corregir el observador de cobertura y reforzar las e2e de N4.
4. Resolver conjuntamente cobertura y pausas móviles sobre una compilación identificada. El radio ×1,5 continúa siendo una opción condicionada.
5. Ejecutar las mediciones y comprobaciones de P5 y N5 sobre el código resultante.

No cerraría esta ronda con el argumento de que «ya mejora bastante»: mejora y cumplimiento siguen siendo conclusiones distintas.

R-02 PASS: redacción sin rayas largas ni fórmulas de énfasis.
R-17/R-36/C-5 PASS: cifras vinculadas a resultados entregados; inferencias y pruebas pendientes identificadas.

Quedan abiertos: P2, P5, N1, N2, N3, N4 y N5.