antislop active: during (global preference).

# Ronda 04, vuelta 4

Se sostiene la dirección de álbum y la elección inicial de Leaflet con Markercluster. El rendimiento móvil sigue sin aprobarse: las únicas mediciones suministradas registran un LCP de 7,0 a 7,3 s en laboratorio.

Leí las tres vueltas, las tres respuestas de Claude, los documentos y el código pertinente. No modifiqué archivos ni ejecuté mediciones nuevas. Los acuerdos siguientes cierran propuestas; no acreditan que estén implementadas.

## 1. LCP

**Posición: falta una medición.**

Acepto autoalojar dependencias y fuentes, conservar sus licencias, mantener el orden de ejecución y solicitar la vista inicial definitiva antes de procesar los puntos. También acepto eliminar el recentrado del arranque.

Falta demostrar cuánto mejora cada cambio. La demora de renderizado de la tesela LCP no queda explicada por identificar un JSON grande o scripts bloqueantes.

**Protocolo y etapa:** al corregir el prototipo, registrar trazas antes y después con la misma vista, datos, progreso y perfil. Identificar la solicitud de la tesela LCP, sus cuatro fases, los cambios de vista y las tareas del hilo principal. Repetir las tres corridas originales y publicar todos los resultados, aunque alguna intervención no mejore el LCP. El visor nuevo pasa después por el protocolo del punto 5.

## 2. Markercluster

**Posición: acuerdo.**

Conservarlo es la opción de menor mantenimiento mientras ninguna medición justifique reemplazarlo. `chunkedLoading` no cubre la creación síncrona previa de marcadores en [sincronizarMarcadores](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:343>).

En el prototipo, fraccionar esa preparación únicamente si la traza identifica allí una demora relevante. En la Etapa 2, usar índices por identificador, actualizar los contadores por diferencia y mantener los marcadores fuera de los renderizados generales de React. Cambiar agrupador, introducir workers o carga espacial queda condicionado a los resultados.

## 3. Caché y conservación de versiones

**Posición: desacuerdo para que decida el dueño, limitado a la retirada futura.**

Acepto conservar las versiones publicadas y usar nombres o rutas inmutables. Esa conservación exige incluir los archivos antiguos en cada nuevo despliegue que deba atenderlos. Guardar un despliegue histórico en Cloudflare no incorpora automáticamente sus archivos al manifiesto actual. [Cloudflare: versiones y archivos estáticos](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/).

El nuevo dato **[verificar] queda confirmado**: Workers Free admite **20.000 archivos estáticos por versión del Worker**, de hasta **25 MiB por archivo**. Veinte juegos de 838 teselas ocuparían 16.760 archivos; la estimación de unas veinte versiones es razonable, sujeta al inventario completo de cada publicación. [Límites oficiales](https://developers.cloudflare.com/workers/platform/limits/#static-assets).

También queda confirmado para D-05 que las solicitudes atendidas como archivos estáticos son gratuitas e ilimitadas. Las que ejecutan un Worker tienen otro régimen. La configuración concreta del despliegue sigue siendo una comprobación pendiente, aunque Claude declare que no hay Worker propio. [Facturación de Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

Las dos posturas sobre una retirada futura son:

- **Claude:** permitir retirarla después de publicar la nueva, esperar al menos 30 días y comprobar que una pestaña antigua muestra el aviso.
- **Codex:** conservarla hasta definir un plazo de soporte y comprobar la recuperación de un cliente que regresa después de ese plazo; esperar 30 días y comprobar el aviso no demuestra esa recuperación.

Una pestaña suspendida puede volver después de la retirada. El manifiesto y el aviso ayudan, pero la persona puede posponer la recarga y seguir solicitando teselas antiguas. Recomiendo dejar **sin borrado automático** la política vigente; resolver la retirada cuando exista una necesidad concreta.

**Comprobación acordada:** mantener v1 abierta, publicar v2 y v3 y solicitar teselas de v1 nunca descargadas. Deben seguir disponibles. Antes de cualquier retirada habrá que probar además el regreso de ese cliente con cambios locales sin guardar. Corresponde al cambio de caché del prototipo y al procedimiento de publicación de la Etapa 2.

## 4. D-08 y presupuesto de datos

**Posición: acuerdo.**

Quedan aceptados estos límites para el **conjunto inicial completo del índice**, aunque se distribuya en varias respuestas:

- **1.000.000 bytes descomprimidos.**
- **250 KiB transferidos.**
- **750 KiB transferidos para la carga inicial completa**, incluyendo índice, JavaScript, estilos, fuentes y teselas iniciales.

Las descripciones e instrucciones se cargan al abrir la ficha. El resumen conserva lo necesario para el mapa y la búsqueda global acordada, incluidos sus alias. Las partes relacionadas deben pertenecer a una versión compatible.

Dividir archivos no multiplica el presupuesto. El tamaño de los documentos almacenados se controla aparte. Esta separación corresponde a la Etapa 2; no exige reconstruir ahora el formato del prototipo.

## 5. Protocolo de rendimiento de la Etapa 2

**Posición: falta una medición.**

Acepto los recortes de mantenimiento: memoria una vez por cambio importante y Safari condicionado a disponer de un iPhone. Si no se prueba Safari, se registra esa limitación.

El protocolo queda así:

1. Registrar revisión del despliegue, modelo y memoria del teléfono, sistema, navegador, dimensiones CSS y DPR. Identificar la gama del dispositivo.
2. Mantener como referencia de laboratorio Lighthouse 12.8.2, RTT de 150 ms, bajada de 1,6 Mbps y CPU ×4, registrando Chrome y equipo anfitrión. Separar esos resultados de los del teléfono físico.
3. Ejecutar **cinco navegaciones frías y cinco calientes**, conservando el mismo progreso de prueba. En las calientes, mantener caché y almacenamiento. Publicar cada resultado, mediana y peor caso.
4. Probar **9.471 puntos** con filtros iniciales y con todo visible, una zona densa y **20.000 puntos sintéticos**, identificados como tales. Incluir progreso vacío y casi completo.
5. Repetir **20 veces por operación** filtros, selección, primera búsqueda, marcado y deshacer. Medir la primera respuesta visual y, por separado, la finalización del trabajo.
6. Registrar desplazamiento y zoom durante **20 s**, cambios rápidos de filtros y **50 ciclos** para comprobar memoria después de calentar las mismas vistas.

La primera medición física debe producirse al comienzo de la Etapa 2. Después se fija el umbral definitivo de fluidez, antes de evaluar el visor final. Si se rebajan los objetivos provisionales, deben constar el valor, la evidencia y el motivo.

Las metas numéricas aparecen en la lista final. Son criterios del proyecto. Los umbrales oficiales de Core Web Vitals se evalúan en campo al percentil 75; las cinco corridas y los tiempos por operación no equivalen a esa evaluación. Lighthouse de navegación tampoco mide INP. [Google: Web Vitals](https://web.dev/articles/vitals).

## 6. Hoja inferior y espacio reducido

**Posición: falta una medición.**

Acepto el ciclo `asomada → abierta → minima → asomada`, la cancelación del arrastre, la geometría compartida y la adaptación al viewport visible. El nombre accesible del asa debe anunciar la siguiente acción disponible.

La última fórmula todavía necesita comprobarse: **44 px de asa más una barra de tarea también pueden superar el espacio disponible**. Por debajo de ese espacio no se pueden prometer simultáneamente dos alturas distintas y todos esos controles visibles. No debe resolverse recortando el campo activo ni reduciendo los objetivos táctiles.

**Protocolo y etapa:** al corregir el prototipo, comprobar **320 × 568, 360 × 640 y 390 × 844**, vertical y horizontal, barras del navegador expandidas y contraídas, teclado abierto y texto ampliado. Registrar altura realmente disponible, alturas de la hoja, foco y controles accesibles. Cuando solo quepa una presentación operable, permitir un único estado compacto y una salida para cerrar el teclado.

La comprobación física con cada mano por separado pertenece también al cierre de la Etapa 2. Una captura con viewport pequeño no demuestra alcance del pulgar.

## 7. Marcar y guardar progreso

**Posición: acuerdo.**

El flujo propuesto distingue correctamente ausencia de progreso, contenido inválido, acceso rechazado y fallo del respaldo. Acepto conservar el original y permitir continuar en memoria cuando no pueda guardarse.

El acuerdo incluye estas condiciones:

- Anunciar una copia únicamente después de que su escritura tenga éxito.
- Conservar el original sin sobrescribirlo cuando falle la copia.
- Validar una lista de identificadores sin descartar identificadores históricos válidos.
- Mantener el aviso mientras haya cambios sin guardar y retirarlo solo después de guardar correctamente el estado completo.
- Confirmar «Empezar de cero» y conservar el aviso si también falla esa escritura.

Si «Volver a intentar» recarga, debe advertir que perderá las marcas hechas en memoria. Lo mismo debe respetar el nuevo botón «Recargar» del aviso de actualización. Es preferible reintentar el almacenamiento sin descartar esos cambios.

La posibilidad de que `setItem()` falle está especificada; poder leer no garantiza poder escribir. [WHATWG: almacenamiento web](https://html.spec.whatwg.org/multipage/webstorage.html).

Antes de dar la corrección por terminada, probar lectura rechazada, JSON roto, estructura inválida, copia rechazada y recuperación posterior. Comprobar los mensajes y los valores guardados después de recargar.

Se mantiene el contrato de la Etapa 2: **con el punto seleccionado, marcar requiere un toque, sin confirmación**, con marcado directo desde la lista y deshacer.

## 8. Álbum y pruebas sin reclutamiento

**Posición: acuerdo.**

Conservar el álbum, añadir una lista de pendientes del área visible, adaptar las columnas y usar el nombre completo cuando falte el corto resuelve las objeciones de diseño.

Acepto retirar el reclutamiento como criterio obligatorio. Queda expresamente pendiente comprobar si alguien nuevo entiende el álbum antes del lanzamiento.

Playwright comprueba recorridos, estados, dimensiones y superposiciones. El emulador ayuda con teclado y gestos. El dueño comprueba la operación física con una mano. El recorrido cognitivo registra objetivo, señal visible, respuesta y dudas de cada paso. Ninguna de esas pruebas acredita descubrimiento por usuarios nuevos, y el script queda sin meta humana de 15 s.

La analítica de uso pasa a ser opcional en la Etapa 5. Los eventos personalizados de Vercel Web Analytics requieren Pro o Enterprise, por lo que no deben incorporarse como dependencia de Hobby. [Documentación oficial](https://vercel.com/docs/analytics/custom-events).

## 9. Taxonomía, zonas y búsqueda

**Posición: acuerdo sobre los requisitos y sobre el bloqueo pendiente de producto.**

Se mantienen los cinco grupos, las seis zonas editoriales aproximadas y Lugares oculto inicialmente, con su interruptor visible. También quedan aceptados los alias de búsqueda, el alcance global explícito, los filtros activos visibles y la distinción entre zona fijada y seguimiento del mapa.

La definición de «encontrado» para Vehículos destacados y Eventos aleatorios **sigue pendiente del dueño antes de cerrar las definiciones de la Etapa 2**. Ambos revisores reconocen ese bloqueo; el debate no lo resuelve mediante una elección técnica.

La política de spoilers comprende mapa, búsqueda, conteos, enlaces directos y selección. Ocultar misiones debe retirar también una selección incompatible. Las correcciones del prototipo siguen pendientes de implementación y comprobación.

## 10. Accesibilidad

**Posición: falta una medición.**

Acepto obtener el nombre accesible del texto visible, trasladar explicaciones a `aria-describedby`, conservar el foco y revisar conjuntamente tamaño y separación de las pilas.

**Protocolo y etapa:** repetir la auditoría automática después de corregir el prototipo. En la Etapa 2, auditar además los estados de mapa, lista, búsqueda, ficha, errores y hoja compacta; recorrerlos con teclado y lector de pantalla y comprobar los controles frecuentes con voz.

El cierre exige **cero fallas automáticas aplicables** y una comprobación manual registrada. Medir objetivos efectivos de **44 × 44 px CSS**, incluyendo superposiciones que impidan activarlos. Ese es el compromiso del producto; WCAG 2.2 AA establece un mínimo de 24 × 24 con excepciones. [W3C: tamaño mínimo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

El 96 suministrado no acredita la accesibilidad del flujo completo.

## 11. Poca luz y nitidez

**Posición: falta una medición.**

Se sostiene la paleta y el modo grafito. Aumentar la densidad de las teselas sigue condicionado a una comparación.

**Protocolo y etapa:** durante la Etapa 2, comprobar ambos temas con brillo bajo registrado, texto al **200 %**, DPR **2 y 3**, y zoom máximo. Revisar nombres, glifos, estados y controles. Comparar las mismas vistas con teselas actuales y de mayor densidad, registrando transferencia y legibilidad.

La interfaz debe conservar contenido y funciones al ampliar el texto. [W3C: ampliación de texto](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html). Los contrastes se comprueban sobre las combinaciones renderizadas: **4,5:1 para texto normal**, **3:1 para texto grande** y **3:1 para información gráfica necesaria**. [Contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [contraste no textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

Mantener la animación de pegar si cumple los tiempos; el estado debe entenderse también con movimiento reducido. El favicon puede corregirse ya con la marca de texto acordada.

## 12. Contradicciones y cierre documental

**Posición: acuerdo.**

Claude debe actualizar `PLAN.md`, `DESIGN.md`, `docs/decisiones.md` y `docs/tareas.md` distinguiendo requisitos acordados, implementación y resultados medidos.

Siguen pendientes las diez correcciones de la vuelta 1: existencia del prototipo y sus datos; sincronización en Etapa 3; color por zona; uso real de `--zt`; objetivos táctiles pendientes; alcance del acento regional; fallos de guardado; spoilers; Workers Static Assets frente a Pages; y presupuesto de D-08.

Además deben quedar registrados el reclutamiento opcional, la analítica opcional, la conservación de versiones, el protocolo físico y el carácter provisional de las metas de fluidez.

Esta ronda no bloquea la Etapa 1. Las definiciones pendientes condicionan el inicio de la Etapa 2; las mediciones y comprobaciones condicionan su cierre.

Control de entrega: PASS para redacción y trazabilidad. Las cifras proceden del material o están identificadas como metas. No se certifica funcionamiento físico ni implementación de los acuerdos.

## Cambios al prototipo publicado

1. Corregir el guardado silencioso y la recuperación de contenido inválido. Comprobar los cinco casos del punto 7; conservar el original y advertir antes de recargar con cambios sin guardar.
2. Proteger spoilers en enlaces, selección, búsqueda y conteos. Comprobar que ocultarlos no deje una ficha o un pin seleccionado visibles.
3. Corregir nombres accesibles, foco y pilas. Objetivos efectivos de **44 × 44 px CSS** y nueva auditoría sin las fallas aplicables detectadas.
4. Completar el ciclo del asa, cancelación del gesto y geometría adaptable. Comprobar las **tres dimensiones** acordadas, ambas orientaciones y teclado; en exploración vertical normal, dejar al mapa al menos **50 % del área útil**.
5. Aplicar las mejoras acotadas de carga, con dependencias y fuentes locales y sus licencias. Registrar trazas antes/después y repetir las **tres corridas** originales, sin atribuir mejoras no medidas.
6. Publicar datos y teselas con nombres o rutas versionados y `max-age=31536000, immutable`. Mantener HTML y manifiesto revalidables, incluir recursos antiguos en cada despliegue y comprobar continuidad de **v1 tras publicar v2 y v3**.
7. Usar el nombre completo cuando falte el corto, permitir reducir columnas al ampliar texto y resolver el favicon 404 con la marca existente.

## Requisitos de rendimiento y diseño del visor de la Etapa 2

1. Fijar y ejecutar el protocolo del punto 5: **cinco cargas frías, cinco calientes, 20 repeticiones por operación**, datos actuales y **20.000 puntos sintéticos**. Registrar dispositivo, condiciones, resultados individuales, mediana y peor caso.
2. Cumplir los presupuestos iniciales: índice completo de **≤1.000.000 bytes descomprimidos y ≤250 KiB transferidos**; carga inicial completa de **≤750 KiB transferidos**. Detalles bajo demanda y versiones compatibles.
3. Alcanzar LCP frío de **mediana ≤2,5 s y ninguna corrida >3 s**; caliente de **mediana ≤1,5 s y ninguna >2 s**. Mapa útil en **≤3,5 s frío y ≤2 s caliente**, con vista prevista, teselas necesarias, puntos y acción de marcado disponibles.
4. Alcanzar TBT de laboratorio de **mediana ≤200 ms** y CLS de **≤0,1 por navegación**. El umbral de TBT coincide con el intervalo móvil rápido de Lighthouse. [Documentación oficial](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time).
5. Alcanzar respuesta visual de **p95 ≤200 ms** en filtros, selección y marcado; actualización completa tras filtro de **p95 ≤500 ms**, excluyendo nuevas descargas. No presentar estos tiempos como INP de campo.
6. Medir desplazamiento y zoom durante **20 s**. Objetivos provisionales: promedio **≥50 FPS** y tiempo por cuadro **p95 ≤33 ms**. Fijar los valores definitivos después de la primera línea base física y antes de evaluar el visor final; conservar el límite acordado de ninguna pausa estable **>100 ms atribuible a la aplicación**.
7. Comprobar memoria tras **50 ciclos** sobre vistas ya calentadas: crecimiento retenido **≤10 MiB y sin crecimiento continuo**. Registrar por separado heap e imágenes/proceso cuando la herramienta lo permita. Ejecutar al menos una vez antes del cierre y repetir tras cambios importantes.
8. Conservar el álbum, añadir lista operativa de pendientes del área visible, marcado en **un toque desde el punto seleccionado** y deshacer. Buscar, filtrar y marcar deben disponer de acceso desde abajo en su estado correspondiente.
9. Comprobar **320 × 568, 360 × 640 y 390 × 844**, horizontal, teclado y áreas seguras. En exploración vertical normal, mapa visible **≥50 % del área útil**. Permitir menos estados de hoja cuando falte espacio y mantener accesibles cierre y campo activo.
10. Exigir objetivos efectivos de **44 × 44 px CSS**, **cero fallas automáticas aplicables**, recorrido manual de teclado y lector, texto al **200 %**, ambos temas y contrastes de **4,5:1 o 3:1 según corresponda**. Comprobar movimiento reducido y nitidez en DPR **2 y 3**.
11. Cerrar antes de implementar los contadores definitivos qué significa completar vehículos y eventos. Mantener zonas e identificadores estables, alias de búsqueda, alcance de filtros visible y protección de spoilers en todas las entradas.
12. Registrar pruebas automáticas, recorrido cognitivo y comprobación física del dueño. Mantener explícita la comprensión inicial sin validar; dejar reclutamiento y analítica como opcionales. Cambiar agrupador, introducir workers o aumentar densidad de teselas solo con evidencia que justifique su costo.