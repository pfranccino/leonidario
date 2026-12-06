antislop active: during (global preference).

# Ronda 04, vuelta 1

La dirección de álbum se sostiene. El rendimiento y la operación con una mano todavía no están demostrados. No cambiaría de biblioteca ni rehacería el prototipo antes de la Etapa 1; sí corregiría sus fallos de interacción, accesibilidad y guardado, y fijaría el protocolo del visor nuevo antes de construirlo.

Esta revisión usa el código local y las tres corridas suministradas del commit `392c9dd`. No ejecuté nuevas mediciones ni comprobé gestos en un teléfono. Las cifras propuestas abajo son metas para acordar, no resultados obtenidos.

## 1. LCP: hay un problema medido, pero falta demostrar cuánto aporta cada causa

**Veredicto: cambiar.**

**Objeción.** El LCP de 7,0 a 7,3 s es incompatible con consultar el mapa durante unos segundos en medio de una partida. Sin embargo, atribuirlo principalmente al JSON de 1,2 MB sería una conclusión demasiado fuerte.

En la corrida 2, el elemento LCP es una tesela. Sus fases son:

| Fase | Tiempo |
|---|---:|
| TTFB | 656 ms |
| Demora hasta comenzar la carga | 2.772 ms |
| Descarga de la tesela | 724 ms |
| Demora de renderizado | 3.149 ms |

La descarga de esa imagen representa solo el 10 %. Hay que investigar especialmente cuándo se solicita y por qué tarda en aparecer después de descargarse.

El código respalda varios mecanismos posibles:

- Leaflet y Markercluster son scripts clásicos síncronos, en orden de dependencia, al final del HTML. Retrasan la ejecución de la aplicación que crea el mapa.
- Tres hojas externas, incluida Google Fonts, participan en la ruta de renderizado.
- El JSON ya tiene `preload`: no corresponde proponerlo como mejora pendiente.
- La aplicación establece una vista inicial y, después de preparar los datos, vuelve a centrar y desplazar el mapa. Esa secuencia puede cambiar las teselas necesarias durante el arranque.
- Existe una tarea larga de `app.js` de 273 ms. Eso acredita trabajo costoso, pero no explica por sí solo los 3.149 ms de demora de renderizado.

Los ahorros estimados de Lighthouse para recursos bloqueantes **no se pueden sumar como una reducción garantizada**.

**Alternativa.**

Para el **prototipo publicado**, conservar la estructura y corregir la carga de dependencias manteniendo su orden; evaluar servirlas desde el mismo origen y aplazar su ejecución. Mantener el pequeño script inicial de tema, que evita el parpadeo. Preparar el mapa visible sin esperar a construir todos los marcadores.

Para la **Etapa 2**, autoalojar las fuentes, como ya exige `DESIGN.md`, separar la carga del mapa del procesamiento de puntos y evitar recentrados de arranque que soliciten imágenes desechables. El componente cargado solo en el cliente debe mostrar una estructura útil mientras se descarga; pasar a Next.js no resuelve automáticamente esta espera.

**Evidencia.** [Mediciones suministradas](</C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/datos-04-rendimiento-movil.md>); [HTML y precarga](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/index.html:19>); [secuencia de inicio](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:974>). Google distingue estas fases y las causas de demora de renderizado en [Optimize LCP](https://web.dev/articles/optimize-lcp).

**Medición que falta.** Una traza con solicitudes, prioridades, tareas principales y capturas temporales. Debe identificar la tesela LCP, los cambios de vista y el trabajo entre su descarga y su presentación. Sin eso no prometería una ganancia concreta por cambiar scripts, fuentes o formato de imagen.

## 2. D-04: Markercluster sigue siendo razonable, pero `chunkedLoading` no basta

**Veredicto: se sostiene, condicionado a la medición de la Etapa 2.**

**Objeción.** No hay evidencia suficiente para reemplazar Markercluster, pero tampoco para afirmar que ya maneja bien el volumen en un celular.

Hay una distinción necesaria: el archivo contiene 9.471 puntos; con Lugares y Misiones ocultos, el arranque selecciona **5.705 candidatos a marcadores**. Activando ambos se alcanza el conjunto completo. Agruparlos tampoco significa mantener 9.471 elementos visibles en el DOM.

Los costos comprobables en el código son:

- `sincronizarMarcadores()` recorre todos los puntos y crea los marcadores faltantes antes de llamar a `addLayers()`. Esa creación queda fuera del fraccionamiento del agrupador.
- `iconoPila()` obtiene todos los descendientes para calcular zona dominante y progreso cada vez que genera el icono.
- Cambiar filtros añade o retira conjuntos grandes.
- Marcar un punto vuelve a construir banda, pestañas, filtros y ficha; los contadores recorren conjuntos repetidamente.
- El primer uso de búsqueda prepara el texto de todos los puntos de forma síncrona; después filtra y ordena en cada entrada.

Markercluster 1.5.3 trabaja por defecto durante unos 200 ms antes de ceder, con pausas de 50 ms. Activar su opción de carga por partes no establece un presupuesto adecuado para cada interacción.

**Alternativa.**

En el **prototipo**, evitar una migración de motor. Si se interviene el arranque, fraccionar también la creación previa de marcadores y comprobar los cambios rápidos de filtros mientras una incorporación sigue pendiente.

En la **Etapa 2**, conservar Leaflet y Markercluster como primera implementación; preparar accesos por identificador y acumulados de progreso para actualizar lo necesario. Evitar representar cada punto como un componente React que se vuelve a renderizar con cada cambio.

Supercluster, un worker o un renderizador diferente deben responder a un cuello de botella registrado. Añadirlos ahora aumentaría el mantenimiento sin una comparación que lo justifique.

**Evidencia.** [Agrupación y sincronización](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:239>), especialmente las líneas 255, 343 y 357; búsqueda desde la línea 843. Los conteos anteriores salen de inspeccionar [los datos locales](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/datos/leonida.json:1>). Véanse las [opciones de la versión 1.5.3](https://github.com/Leaflet/Leaflet.markercluster/blob/v1.5.3/README.md#chunked-addlayers-options) y su [implementación](https://github.com/Leaflet/Leaflet.markercluster/blob/v1.5.3/src/MarkerClusterGroup.js).

**Medición que falta.** Tiempo de preparación, creación de marcadores, agrupación, actualización de contadores, primera búsqueda y memoria retenida. El TBT de navegación no demuestra fluidez posterior.

## 3. Caché: corregir la política y también la interpretación de los encabezados

**Veredicto: cambiar.**

**Objeción.** `public, max-age=0, must-revalidate` permite almacenar una respuesta, pero obliga a comprobar su vigencia antes de reutilizarla. No significa que siempre se descargue completa ni demuestra que cada solicitud llegue al origen.

El documento de mediciones dice que «Vercel revalida en cada visita». Con esos encabezados solo puede afirmarse la necesidad de revalidación del navegador. En Vercel, las directivas destinadas a su CDN pueden consumirse antes de entregar la respuesta al cliente.

Para sesiones cortas y repetidas, incluso una respuesta 304 mantiene una dependencia de red evitable cuando el contenido es inmutable.

**Alternativa.**

Para el **prototipo**, versionar realmente las URLs de teselas y datos antes de darles caché larga. La URL pública actual de teselas no incorpora una versión; cambiar el contenido bajo ella y declarar un año de caché dejaría teléfonos con imágenes antiguas.

Para la **Etapa 2**, distinguir:

| Recurso | Política propuesta |
|---|---|
| Teselas, fuentes y recursos con huella o versión inmutable | `max-age=31536000, immutable` |
| Índice público mutable | Vigencia corta explícita y política de CDN de D-08 |
| HTML o manifiesto que referencia versiones | Revalidación o vigencia corta |
| Progreso privado | Fuera de la caché pública |

La publicación debe mantener compatibles el índice, sus tablas y los detalles. Cambiar la numeración de categorías mientras un teléfono conserva otra parte del conjunto sería un fallo funcional.

**Evidencia.** [Encabezados registrados](</C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/datos-04-rendimiento-movil.md>); [URL actual de teselas](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:202>). Véanse [Cache-Control en MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control), [encabezados de Vercel](https://vercel.com/docs/caching/cache-control-headers) y [encabezados de Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/headers/).

**Dato [verificar] de D-05.** Confirmado con condición: las solicitudes servidas como archivos estáticos de Workers son gratuitas e ilimitadas; las que ejecutan el Worker quedan sujetas a sus límites. Usar `run_worker_first` puede hacer que solicitudes de archivos consuman ejecución. Falta comprobar la configuración del despliegue de Leonidario; el dominio `workers.dev` no basta para deducirla. Fuente: [Cloudflare, facturación y limitaciones](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

**Medición que falta.** Visita repetida normal, con bytes transferidos, respuestas 200/304, validadores y estado de caché de cada CDN. Un `curl -I` aislado no mide la experiencia caliente.

## 4. D-08: separar textos ayuda; el presupuesto de 1 MB no garantiza rapidez

**Veredicto: cambiar.**

**Objeción.** El archivo tiene 1.230.559 bytes sin comprimir y transfirió 336.649 bytes con Brotli. Son presupuestos diferentes: la transferencia afecta a la red; la estructura descomprimida también exige parseo, creación de objetos y memoria.

La respuesta usa tuplas y tablas compartidas, lo cual ya evita parte de la repetición. Sin embargo, descarga por adelantado 3.963 textos y campos de detalle que no hacen falta para empezar a explorar.

Partir el mismo volumen en varios archivos solicitados inmediatamente no reduce ese trabajo. Dividir por regiones tampoco puede dejar una búsqueda aparentemente global con resultados incompletos.

**Alternativa.**

Para la **Etapa 2**, aplicar primero el contrato ya previsto: resumen global compacto para mapa y búsqueda; descripciones, instrucciones y metadatos secundarios al abrir la ficha. Mantener una versión de esquema que vincule las partes.

Aclararía el presupuesto así:

- Índice inicial: máximo **1.000.000 de bytes sin comprimir** y **250 KiB transferidos**.
- Carga inicial completa: máximo **750 KiB transferidos**, incluyendo mapa inicial, fuentes, estilos y JavaScript.
- Estos límites no sustituyen los de tiempos e interacción del punto 5.
- Si el resumen global cumple los presupuestos, conservarlo completo puede ser más mantenible que introducir carga espacial.

No trasladaría la separación completa al prototipo como requisito previo a la Etapa 1. Sí debe quedar resuelta antes de cerrar la Etapa 2.

**Evidencia.** [Contrato y presupuesto de D-08](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:123>); [desempaquetado de todos los campos](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:55>); [formato real](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/datos/leonida.json:1>). Los pesos transferidos proceden de las mediciones suministradas.

**Hueco.** D-08 no define qué tamaño mide ni qué pasa cuando una partición regional crece mucho más que las demás. El tamaño enviado al navegador y el del documento de almacenamiento necesitan controles separados.

## 5. Etapa 2: falta un protocolo que pueda rechazar una implementación

**Veredicto: falta información.**

**Objeción.** «Medir en tu celular» deja abiertas las condiciones y los límites. Un resultado bueno con caché caliente y pocos puntos no puede cerrar la etapa.

El CLS actual, entre 0 y 0,008, está bien. El TBT de 220 a 300 ms necesita mejorar. Los puntajes agregados no reemplazan las operaciones de producto.

**Alternativa.** Fijar antes de implementar este protocolo:

1. Registrar modelo y memoria del teléfono, sistema, navegador, dimensiones CSS, DPR y revisión del despliegue. Si el teléfono disponible es de gama alta, no presentarlo como prueba de gama media.
2. Conservar Lighthouse 12.8.2 y su perfil actual como referencia reproducible: RTT de 150 ms, bajada de 1,6 Mbps y CPU ×4. Registrar también equipo anfitrión y Chrome.
3. Separar esa simulación de las pruebas físicas. En el teléfono, registrar las condiciones de red y no aplicar CPU ×4 como si fuera equivalente.
4. Hacer cinco navegaciones frías y cinco calientes normales. Publicar todas, mediana y peor resultado. La prueba fría debe conservar el mismo progreso inicial; no borrar accidentalmente el estado que se pretende comparar.
5. Probar los 9.471 puntos, con los filtros iniciales y con todos visibles; la zona urbana más densa; y un conjunto sintético de 20.000 puntos para conocer el margen de crecimiento. Identificarlo como sintético.
6. Ejecutar desplazamiento, zoom, apertura de pilas, filtros rápidos, primera búsqueda, selección, pegar/despegar y cambio de zona. Incluir cero progreso y un álbum casi completo.
7. Repetir una comprobación funcional en Safari de iPhone. La batería completa de trazas puede concentrarse en el dispositivo base para que sea sostenible.

Metas iniciales propuestas:

| Medida | Meta |
|---|---:|
| LCP frío, mediana | ≤2,5 s; ninguna corrida >3 s |
| LCP caliente, mediana | ≤1,5 s; ninguna corrida >2 s |
| Mapa útil con puntos y acción disponibles | ≤3,5 s frío; ≤2 s caliente |
| TBT de Lighthouse, mediana | ≤200 ms |
| CLS por navegación | ≤0,1 |
| Respuesta visual a filtros, selección y marcado | p95 ≤200 ms en 20 repeticiones por operación |
| Actualización completa tras filtro, excluyendo nuevas descargas | p95 ≤500 ms |
| Desplazamiento y zoom durante 20 s | Promedio ≥50 FPS; p95 de tiempo por cuadro ≤33 ms |
| Pausas durante interacción estable | Ninguna >100 ms atribuible a la aplicación |
| Memoria tras 50 ciclos, después de calentar las mismas vistas | Crecimiento retenido ≤10 MiB y sin crecimiento continuo |

La memoria debe incluir, cuando la herramienta lo permita, imágenes y proceso además del heap JavaScript. El límite relativo propuesto no autoriza un consumo inicial desmedido.

Definiría «mapa útil» como la vista prevista con las teselas necesarias y los puntos filtrados disponibles, con posibilidad de abrir una ficha y marcar. Ocultar el aviso tras cargar una sola tesela no satisface esa definición.

**Evidencia.** [Criterio actual de salida](</C:/Users/Paul Ayala/Desktop/gtamap/PLAN.md:101>); [ocultación del aviso tras la primera tesela](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:218>). Los umbrales oficiales de Core Web Vitals son LCP ≤2,5 s, INP ≤200 ms y CLS ≤0,1, evaluados en campo en el percentil 75. Lighthouse de navegación no mide INP: las respuestas de laboratorio anteriores deben nombrarse como tales. Fuente: [Web Vitals](https://web.dev/articles/vitals). El umbral móvil de TBT rápido es hasta 200 ms: [documentación de Lighthouse](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time).

## 6. Hoja inferior: la arquitectura sirve, pero sus estados están incompletos

**Veredicto: cambiar.**

**Objeción.** La hoja inferior es apropiada para el contexto. La implementación no demuestra todavía que todas sus funciones sean cómodas con una mano:

- El asa alterna entre abierta y asomada. Llegar a mínima exige arrastrar.
- El arrastre no tiene limpieza para `pointercancel` ni pérdida de captura.
- CSS calcula la altura abierta descontando `safe-area-inset-top`; JavaScript no lo descuenta.
- No hay actualización equivalente del cálculo guardado ante todos los cambios de altura del viewport.
- Buscar y hacer zoom requieren alcanzar la parte superior.
- En horizontal, la columna fija de 320 px puede dejar poco ancho de mapa en teléfonos pequeños.

Además, la hoja inicial ocupa `max(320px, 46dvh)`. En una pantalla de 640 px de alto, los 320 px ya son la mitad del alto total, antes de descontar la barra. La comprobación en 390 × 844 no cubre ese caso.

**Alternativa.**

En el **prototipo**, permitir minimizar sin arrastre, completar la cancelación del gesto y unificar el cálculo de geometría. Son correcciones acotadas que sobrevivirán como requisitos.

Para la **Etapa 2**, conservar tres estados y exigir que buscar, filtrar y marcar tengan un acceso alcanzable desde abajo. No hace falta mover el cambio de tema, mucho menos frecuente.

Comprobar 320 × 568, 360 × 640 y 390 × 844, horizontal y teclado abierto. Como meta inicial, la vista de exploración debería dejar al mapa al menos el 50 % del área útil bajo la barra; la ficha puede ocupar más mientras se actúa sobre un punto.

**Evidencia.** [Alturas y eventos del asa](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:764>); [geometría CSS](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/estilos.css:187>). La exigencia de alternativa sin arrastre está en [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html); véase también [cancelación de punteros](https://developer.mozilla.org/en-US/docs/Web/API/Element/pointercancel_event).

**Medición que falta.** Prueba física con ambas manos por separado, barras del navegador expandidas y contraídas, y áreas seguras. La revisión de CSS no certifica alcance del pulgar.

## 7. Marcar con un toque: aclarar el contrato y dejar de ocultar fallos de guardado

**Veredicto: cambiar.**

**Objeción.** Desde una ficha abierta, «La encontré» ya requiere un toque. Desde un punto del mapa o una lámina, primero se abre la ficha y después se marca. El plan no precisa desde dónde cuenta ese toque.

Hay un problema más grave que el número de pasos: `guardarProgreso()` ignora cualquier excepción. Después, la interfaz muestra la lámina pegada y el mensaje de éxito. Una persona puede creer que guardó su avance y perderlo al recargar.

**Alternativa.**

En el **prototipo**, mostrar un aviso persistente cuando falle el almacenamiento y distinguir el estado de la sesión del progreso guardado. El aviso de que vive en ese navegador debe estar cerca del uso del progreso, no depender de abrir créditos.

Para la **Etapa 2**, escribir el criterio como «con el punto seleccionado, marcar requiere un toque, sin confirmación». Añadir una acción de marcado directa en la alternativa de lista; abrir detalles debe seguir siendo una acción distinguible. Permitir deshacer sin obligar a reconstruir la búsqueda anterior.

No convertiría todo toque de pin en un marcado: aumentaría los errores al explorar puntos próximos.

**Evidencia.** [Carga y guardado local](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:89>); marcado y mensajes desde la línea 652. [El plan exige avisar de fallos de almacenamiento](</C:/Users/Paul Ayala/Desktop/gtamap/PLAN.md:97>).

**Prueba que falta.** Almacenamiento rechazado, datos dañados, recarga después de marcar y fallo después de despegar. No hace falta implementar ahora la sincronización de D-22 para corregir estos mensajes.

## 8. Álbum de láminas: conservar la dirección sin imponer su densidad a todas las tareas

**Veredicto: se sostiene.**

**Objeción.** El álbum aporta identidad y comunica avance. Su riesgo funcional es dar prioridad al número y al casillero cuando el jugador necesita reconocer un lugar cercano.

La cuadrícula fija tiene nombres de 12,5 px, truncados a dos líneas. En los datos hay **745 puntos marcables con nombre corto vacío**. Algunos pueden reconocerse por número, pero ese reconocimiento exige haber aprendido previamente una numeración editorial.

El paginado de 48 elementos reduce el trabajo inicial; sucesivos «Ver más» acumulan elementos. Tampoco hay una vista ordenada por cercanía al área consultada.

**Alternativa.**

Mantener colores regionales, casillero vacío, lámina pegada y animación breve. Para la **Etapa 2**, ofrecer una lista compacta de los puntos del área visible con nombre, estado y marcado directo. Puede compartir filtros y datos con el álbum.

Permitir reducir columnas cuando el ancho o el tamaño de texto lo requiera. No fijaría cuatro como condición de identidad. La información necesaria para distinguir puntos debe aparecer aunque el nombre corto esté vacío.

Probaría la dirección con cinco personas jugando en consola: al menos cuatro deberían localizar un pendiente dado y marcarlo, sin explicación, en 15 s. Es una prueba inicial de usabilidad, no una demostración estadística.

**Evidencia.** [Dirección y densidad del álbum](</C:/Users/Paul Ayala/Desktop/gtamap/DESIGN.md:199>); [cuadrícula y truncado](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/estilos.css:374>); [paginado](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:494>); nombres vacíos en el JSON local.

## 9. Taxonomía, zonas y búsqueda: falta precisar qué se completa y qué se está mostrando

**Veredicto: cambiar.**

**Objeción.** Los cinco grupos y las seis zonas son una organización mantenible. El problema está en sus significados y en cómo se combinan los filtros:

- Vehículos destacados y Eventos aleatorios suman 1.251 puntos. No son excepciones pequeñas: falta definir qué significa conseguirlos y bajo qué condiciones.
- Lugares empieza oculto aunque sirve para reconocer dónde está el personaje.
- Abrir una categoría filtra el mapa entero; la página sigue mostrando la zona actual. Cambiar de zona conserva la categoría. Es defendible, pero necesita un estado visible claro.
- La búsqueda es global e independiente de los grupos ocultos. No ofrece búsqueda limitada al área consultada ni cumple todo el alcance de alias indicado en D-15.
- La zona sigue al centro visible del mapa y puede cambiar al cruzar un borde durante la exploración. No distingue una zona elegida explícitamente de una inferida por desplazamiento.

También hay un incumplimiento concreto de spoilers. `elegir()` no pide permiso antes de abrir un punto de misión recibido por URL. El punto seleccionado se añade fuera de las pilas aunque no pase el filtro. La búsqueda informa cuántos resultados de misiones quedaron ocultos, y el interruptor muestra ese conteo: el plan dice que los spoilers ocultos tampoco aparecen en los conteos.

**Alternativa.**

En el **prototipo**, bloquear la apertura directa de fichas de misión hasta el consentimiento y retirar una selección si deja de ser visible al cambiar ese permiso.

Antes de cerrar las definiciones de la **Etapa 2**:

- Especificar estados de progreso por tipo de actividad: visto, completado u otro criterio explícito.
- Mantener las zonas como división editorial aproximada y sus identidades estables.
- Distinguir «seguir el mapa» de una zona fijada manualmente.
- Mostrar claramente categoría, grupos y alcance territorial activos.
- Conservar búsqueda global, identificándola como tal, y permitir consultar pendientes del área visible.
- Aplicar la política de spoilers también a enlaces, selección y conteos.

**Evidencia.** [D-06](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:96>), [D-15](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:189>) y [D-21](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:261>); [selección de puntos](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:622>); búsqueda desde la línea 843 e inicio por URL desde la 997. [Contrato de spoilers de la Etapa 2](</C:/Users/Paul Ayala/Desktop/gtamap/PLAN.md:95>).

## 10. Accesibilidad: 96 no acredita que el flujo completo sea accesible

**Veredicto: cambiar.**

**Objeción.** Las fallas detectadas afectan controles frecuentes:

1. Las pestañas y filtros sustituyen sus textos visibles por nombres accesibles diferentes. Por ejemplo, `0/987` pasa a «0 de 987», y algunos nombres regionales cortos se reemplazan por otros completos.
2. Las pilas tienen problemas de tamaño o separación según Lighthouse.
3. Faltan pruebas de foco al sustituir controles mediante `innerHTML`, volver de una ficha y minimizar la hoja.
4. La alternativa al mapa sigue organizada por categorías y cuadrícula; no proporciona todavía una lista operativa de pendientes.

No señalaría como fallo el dibujo de pin de 26 × 32 px por sí solo: su contenedor declarado mide 44 × 44. En las pilas, las pequeñas declaran 42 × 42, pero una de 18 puntos declara 48 × 48 y aun así aparece en el informe. Por tanto, aumentar tamaños no resolverá necesariamente la separación.

**Alternativa.**

En el **prototipo**, conservar el texto visible como parte del nombre accesible y mover las explicaciones adicionales a descripciones. Revisar conjuntamente tamaño, separación y selección de pilas.

Para la **Etapa 2**, exigir objetivos efectivos de 44 × 44 px según el compromiso del producto, navegación completa por teclado y alternativa de lista. Comprobar lectores de pantalla y control por voz en los flujos principales.

El mínimo AA de WCAG 2.2 es 24 × 24 px, con excepciones; los 44 px son aquí una exigencia propia más fuerte. No deben confundirse.

**Evidencia.** [Construcción de etiquetas](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:452>), pilas desde la línea 255 y pines desde la 298; auditorías suministradas. Fuentes: [WCAG, etiqueta en el nombre](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name) y [tamaño mínimo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

**Criterio propuesto.** Cero fallas automáticas aplicables en los flujos auditados, más comprobación manual de foco, teclado y lector. Un puntaje 100 tampoco sustituiría esa comprobación.

## 11. Poca luz y nitidez: la paleta tiene fundamento; la legibilidad sigue pendiente

**Veredicto: falta información.**

**Objeción.** El modo grafito y la atenuación del mapa son decisiones coherentes con jugar a oscuras. Los contrastes declarados no prueban que se distingan bien nombres, glifos, estados y carreteras en una pantalla pequeña.

La combinación más exigente es texto pequeño truncado, glifos detallados y mapa rasterizado con muchas etiquetas. Lighthouse ya detectó imágenes con resolución insuficiente para la pantalla.

Tampoco aprobaría automáticamente eliminar fuentes o animaciones: forman parte de la identidad. Su costo debe compararse con la mejora que aportan al uso.

**Alternativa.**

Para la **Etapa 2**, probar ambos temas con brillo bajo, texto al 200 %, DPR 2 y 3, y zoom máximo. La información de interfaz debe seguir disponible sin recortes que impidan operar; la excepción de representación espacial del mapa no cubre sus controles.

En teselas, identificar primero qué imágenes fallan y a qué escala. Comparar una variante de mayor densidad con la actual, contando bytes y nitidez. No activaría `detectRetina` como solución automática: Leaflet puede solicitar cuatro teselas de un nivel superior y la fuente tiene resolución finita.

Conservaría las animaciones de marcado si cumplen los presupuestos, y comprobaría que el estado se entiende también con movimiento reducido.

**Evidencia.** [Modo oscuro documentado](</C:/Users/Paul Ayala/Desktop/gtamap/DESIGN.md:246>); [atenuación aplicada](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/estilos.css:580>); [límite nativo del mapa](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:206>). Fuentes: [WCAG, ampliación de texto](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) y [opciones de teselas de Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#tilelayer-detectretina).

**Prototipo.** Corregir el 404 del favicon es una tarea pequeña. No inventaría un logo para resolverlo. Regenerar todas las teselas puede esperar a la comparación de nitidez y transferencia.

## 12. Contradicciones documentales y alcance antes de la Etapa 1

**Veredicto: cambiar.**

**Objeción.** Los documentos mezclan estados históricos, decisiones vigentes y descripciones que ya contradicen el prototipo. Eso puede hacer que el visor nuevo reproduzca una limitación creyendo que es un requisito.

| Contradicción | Corrección propuesta |
|---|---|
| `PRODUCT.md` dice que no hay código ni puntos; existe un prototipo publicado con 9.471 puntos | Registrar lo que existe y distinguir prototipo de aplicación definitiva |
| `PRODUCT.md` sitúa la sincronización en la Etapa 4; PLAN y D-22 la sitúan en la 3 | Unificar en Etapa 3 |
| D-03 asigna color por grupo; DESIGN y prototipo usan color por zona | Confirmar el color regional y actualizar D-03 |
| DESIGN dice que ningún componente usa `--zt`; las categorías abiertas y completas sí lo usan | Corregir la descripción |
| DESIGN afirma objetivos táctiles de al menos 44 px; las pilas pequeñas declaran 42 px y Lighthouse encuentra fallas | Describir el objetivo pendiente de cumplir |
| DESIGN presenta un solo acento activo; pestañas inactivas y pines de otras regiones muestran otros colores | Precisar que la página usa un acento y el mapa codifica pertenencia regional |
| Etapa 2 exige fallos de almacenamiento visibles; el prototipo los silencia | Tratarlo como incumplimiento actual |
| El plan excluye spoilers de conteos y protege enlaces; el prototipo revela conteos y abre fichas directas | Corregir el comportamiento y comprobarlo |
| Arquitectura y Etapa 2 hablan de Cloudflare Pages; el prototipo usa Workers Static Assets | Elegir y documentar el alojamiento de producción |
| D-08 establece 1 MB; el prototipo lo supera | Aclarar unidad, excepción del prototipo y presupuesto del visor nuevo |

**Alternativa.** Mantener la Etapa 1 desbloqueada conforme a su criterio actual. No depende de aprobar una migración de agrupador ni de completar un rediseño.

Separaría el trabajo así:

- **Prototipo publicado:** avisos de guardado, protección de spoilers, nombres accesibles, objetivos de pilas, minimizar sin arrastre, cancelación del gesto, geometría consistente y favicon. Mejoras de carga y caché acotadas, con comprobación posterior.
- **Antes de construir el visor de la Etapa 2:** protocolo numérico, significado de progreso por categoría, alcance de filtros y búsqueda, contrato de datos iniciales y política de versiones.
- **Durante la Etapa 2:** demostrar rendimiento físico, lista alternativa, operación con una mano, ampliación de texto y ambos temas.
- **Condicionado a resultados:** cambiar agrupador, introducir workers, carga espacial o teselas de mayor densidad.

**Evidencia.** [Contexto de producto](</C:/Users/Paul Ayala/Desktop/gtamap/PRODUCT.md>), [sistema de diseño](</C:/Users/Paul Ayala/Desktop/gtamap/DESIGN.md>), [plan de etapas](</C:/Users/Paul Ayala/Desktop/gtamap/PLAN.md:68>) y las ubicaciones de código citadas en los puntos anteriores.

La salida pendiente de esta vuelta es acordar esos contratos y metas. No hay evidencia para declarar aprobado el rendimiento móvil ni para descartar todavía la dirección de álbum.