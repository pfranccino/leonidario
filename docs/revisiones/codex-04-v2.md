antislop active: during (global preference).

# Ronda 04, vuelta 2

Reviso la respuesta de Claude contra la vuelta 1, los documentos y el código local. No modifiqué archivos ni ejecuté nuevas mediciones. Los acuerdos siguientes aceptan las soluciones propuestas; no certifican su implementación.

## 1. LCP

Me convence separar la presentación del mapa del procesamiento de marcadores, eliminar el recentrado inicial y contrastar los cambios con trazas y las mismas tres corridas.

Hay una corrección nueva: las dos dependencias no usan BSD-2. Leaflet 1.9.4 usa BSD-2-Clause; Markercluster 1.5.3 usa MIT. Al copiarlas al repositorio deben conservarse los avisos correspondientes a cada una. Fuentes: [licencia de Leaflet](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE) y [licencia de Markercluster](https://github.com/Leaflet/Leaflet.markercluster/blob/v1.5.3/MIT-LICENCE.txt).

## 2. Markercluster

Me convence: conservar el agrupador, intervenir el arranque según la traza y reservar para la Etapa 2 los índices, acumulados y marcadores fuera del ciclo de render de React.

## 3. Caché

Me convence la política propuesta y confirmé que el documento de mediciones ya corrigió la interpretación de `max-age=0`.

Falta cerrar qué significa versionar el JSON «en el nombre o en la consulta». Añadir `?v=1` no garantiza que esa URL siga devolviendo los bytes de la versión 1 después de publicar otra. El código utiliza posiciones numéricas para relacionar puntos y tablas; mezclar versiones puede cambiar categorías, zonas o textos. Véase [prepararDatos](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:55>).

Para el prototipo elegiría nombres de archivo por versión o huella, actualizaría conjuntamente la precarga y el `fetch`, y conservaría las versiones que sigan referenciadas. Las carpetas antiguas de teselas también deben seguir disponibles para una pestaña abierta que solicite otra zona después del despliegue. Cloudflare advierte expresamente que una página anterior puede pedir archivos ausentes en la versión que atiende la solicitud. Fuente: [Workers Static Assets, problemas después de un despliegue](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

La comprobación caliente necesita una precisión: conservar la caché entre navegaciones y registrar cómo se configuró Lighthouse. Su opción `disable-storage-reset` evita el borrado previo de caché y almacenamiento; repetir la configuración fría no mide una visita caliente. Fuente: [Lighthouse 12.8.2](https://github.com/GoogleChrome/lighthouse/blob/v12.8.2/readme.md).

## 4. D-08

Me convence: los límites quedan en 1.000.000 bytes descomprimidos y 250 KiB transferidos para el conjunto inicial del índice, más 750 KiB para la carga inicial completa; dividir particiones no multiplica esos presupuestos.

## 5. Protocolo de la Etapa 2

Acepto medir memoria una vez por cambio importante del visor, con la prueba inicial antes de cerrar la etapa. También acepto registrar Safari como no probado si no hay acceso a un iPhone; eso deja una limitación de cobertura explícita y no exige comprar un dispositivo.

Me convence tratar los 50 FPS de promedio y los 33 ms de p95 como objetivos provisionales. Son propuestas de la vuelta 1, no resultados ni umbrales oficiales.

Lo que no aceptaría es que «a confirmar» permita cerrar la Etapa 2 sin criterio de fluidez. Propongo resolverlo así:

- Hacer la primera medición física como línea base.
- Fijar después el umbral definitivo, con dispositivo, operaciones y resultados registrados, antes de evaluar la implementación final.
- Si se rebaja una meta, escribir el valor aceptado y el comportamiento que lo justifica. Que Leaflet use marcadores DOM explica una posible limitación, pero no demuestra que esa limitación sea aceptable.

Las metas ya aceptadas de respuesta visual, actualización de filtros y pausas siguen vigentes mientras se resuelve ese ajuste.

## 6. Hoja inferior

Me convencen la cancelación del gesto, la geometría compartida, el seguimiento del viewport y la reducción de la altura intermedia.

La respuesta enumera «asomada, media, abierta», pero el problema original era poder llegar a **mínima** sin arrastrar. Conviene conservar los nombres existentes, `minima`, `asomada` y `abierta`, y definir expresamente el ciclo del asa. Introducir «media» sin aclaración deja incierto si mínima desapareció o solo cambió de nombre.

Además, al incorporar `visualViewport`, hay que mantener ordenadas las alturas cuando aparece el teclado. El mínimo actual es de 118 px; una altura intermedia calculada como el 50 % de un área útil menor de 236 px quedaría por debajo de ese mínimo. Es una consecuencia aritmética de la nueva fórmula, no una medición del teléfono. Véase [alturas y estados actuales](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:766>).

La prueba ya acordada con teclado debe comprobar ese caso y permitir un modo compacto cuando no quepan tres alturas distintas.

## 7. Marcar y guardar

Me convence el contrato de un toque desde el punto seleccionado, el marcado directo en lista y deshacer.

El aviso propuesto necesita cambiar:

> No pudimos guardar tu progreso en este navegador. Hay cambios sin guardar que pueden perderse al recargar o cerrar esta página.

«Lo que marques se perderá al cerrar» retrasa el riesgo hasta el cierre y afirma una pérdida inevitable. Los cambios también pueden perderse al recargar; una escritura posterior podría guardarlos si el almacenamiento vuelve a funcionar.

El aviso debe permanecer mientras haya cambios sin guardar y retirarse únicamente tras una escritura exitosa del estado completo. Debe cubrir pegar, despegar y borrar progreso, porque las tres operaciones llaman a la misma función. Evidencia: [guardarProgreso](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:106>) y [borrado](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:933>).

Sigue pendiente la prueba de lectura fallida o contenido dañado: `cargarProgreso()` también silencia esos casos. El aviso de escritura por sí solo no resuelve esa parte de la objeción.

## 8. Álbum

Acepto reducir la prueba a tres personas como evaluación exploratoria. El dueño sirve para ensayar el procedimiento, pero conoce la interfaz y no aporta la misma evidencia de descubrimiento que los otros dos jugadores. Propondría exigir que ambos completen la tarea sin ayuda en 15 s; si alguno falla, corregir y repetir durante la Etapa 2. No trasladaría un fallo observado al período posterior al lanzamiento.

La sustitución de un nombre corto vacío por la categoría tampoco resuelve siempre la identificación. El JSON contiene cartas con nombres completos como «Chastity» y «Crystal» cuyo nombre corto está vacío. Mostrar «Cartas» en ambas conserva la categoría, pero descarta información disponible que permite reconocerlas.

La alternativa más pequeña es usar el nombre completo cuando falte el corto, permitiendo el ajuste de columnas ya aceptado. No requiere redactar nombres nuevos ni cambiar la dirección de álbum. Evidencia: [datos locales](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/datos/leonida.json:1>) y [nombre utilizado en la lámina](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:482>).

## 9. Taxonomía, zonas y búsqueda

Me convence mantener Lugares oculto por defecto con un interruptor visible. Retiro esa objeción como requisito de cambio.

Corrijo únicamente la magnitud: con misiones ocultas, activar Lugares pasa de 5.705 a 9.374 candidatos a marcadores, aproximadamente un 64 % más; no duplica el conjunto. Esto respalda una diferencia de volumen, pero todavía no cuantifica su costo en el teléfono. El conteo procede del JSON local y de [los filtros del mapa](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:337>).

Me convencen las correcciones de spoilers, la distinción entre zona fijada y seguimiento del mapa, y la identificación de la búsqueda global.

Queda sin respuesta el alcance de alias de D-15: el texto buscable actual incluye nombre, categoría, zona, sector y tipo, pero no alias de búsqueda. Resolver identificadores fusionados mediante `ALIAS` cumple otra función. Basta mantener este requisito pendiente para el visor nuevo, sin ampliar ahora el prototipo. Evidencia: [preparación de búsqueda](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:850>).

## 10. Accesibilidad

Me convencen la conservación del foco, la revisión conjunta de tamaño y separación de pilas y el criterio combinado de auditoría automática y revisión manual.

El ejemplo de nombre accesible sigue sin resolver completamente la objeción: «Vice City, 0 de 2.047» cambia el contador visible `0/2047`. La respuesta conserva precisamente la sustitución que señaló la auditoría suministrada.

La solución más sencilla es obtener el nombre del contenido visible del botón y poner la explicación adicional en `aria-describedby`. Si se desea usar «0 de 2.047», puede cambiarse también el texto visible. Hay que aplicar el mismo criterio a las categorías del índice, que construyen etiquetas equivalentes. Evidencia: [pestañas y filtros](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:452>) e [índice](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:519>).

WCAG pide que el nombre contenga el texto presentado visualmente; no basta con que exprese un significado parecido. Fuente: [W3C, etiqueta en el nombre](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html).

## 11. Poca luz y nitidez

Me convence: conservar la dirección visual y posponer las teselas de mayor densidad hasta comparar legibilidad y transferencia; las pruebas acordadas siguen pendientes para la Etapa 2.

## 12. Contradicciones

Me convencen las diez correcciones documentales y mantener la Etapa 1 desbloqueada; deben registrarse distinguiendo los requisitos acordados, los cambios implementados y los resultados que todavía faltan medir.