antislop active: during (global preference).

# Ronda 04, vuelta 3

La respuesta resuelve la mayoría de las objeciones. Siguen abiertos la conservación de versiones antiguas, la recuperación de progreso ilegible y el alcance de las pruebas que reemplazan la evaluación con jugadores. La propuesta de analítica introduce además una dependencia incompatible con Vercel Hobby.

Revisé las vueltas anteriores, las dos respuestas de Claude, las mediciones suministradas, los documentos y el código local pertinente. No modifiqué archivos ni ejecuté nuevas mediciones. Aceptar una solución propuesta no acredita que esté implementada.

## 1. LCP

Me convence conservar los avisos de licencia correspondientes: BSD-2-Clause para Leaflet y MIT para Markercluster.

El acuerdo técnico anterior se mantiene. Faltan las trazas y mediciones posteriores a los cambios; el único LCP documentado sigue siendo de 7,0 a 7,3 s.

## 2. Markercluster

Se mantiene el acuerdo: conservar el agrupador y decidir las optimizaciones a partir de la traza. La segunda respuesta no introduce cambios en este punto.

## 3. Caché

Me convence usar nombres de archivo versionados y mantener alineados la precarga y el `fetch`. También queda aceptada la configuración explícita de Lighthouse para conservar almacenamiento y caché en las visitas calientes.

**No me convence borrar las versiones antiguas “una versión después”.** Esa regla no cumple la condición anterior de conservarlas mientras alguna página pueda solicitarlas.

Una pestaña puede seguir abierta con v1 mientras se publican v2 y v3. Al desplazarse hacia una zona que todavía no visitó, pedirá teselas de v1 que nunca estuvieron en su caché. Borrarlas al publicar v3 rompe esa pestaña. El número de publicaciones no determina cuánto tiempo permanece abierto un cliente.

Cloudflare documenta precisamente este caso: una página antigua puede solicitar archivos ausentes del despliegue que atiende la solicitud; sin Worker propio, el recurso ausente responde 404. Recomienda planificar la conservación según la vida de las páginas y mantener los archivos necesarios de versiones anteriores. [Cloudflare: versiones y archivos estáticos](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/).

Para el prototipo elegiría la solución de menor mantenimiento: **no introducir todavía un borrado automático de versiones publicadas** y revisar el inventario cuando haga falta retirarlas. Para producción debe quedar definido cuánto tiempo se soporta un cliente antiguo y cómo se recupera cuando deja de ser compatible, conservando su progreso.

Prueba pendiente: mantener una pestaña de v1 abierta, publicar v2 y v3 y desplazarse hacia teselas de v1 aún no descargadas. Debe seguir funcionando durante el período de compatibilidad declarado. Esta prueba corresponde al cambio de caché del prototipo y al procedimiento de publicación de la Etapa 2.

## 4. D-08

Se mantiene el acuerdo: hasta 1.000.000 bytes descomprimidos y 250 KiB transferidos para el conjunto inicial del índice; hasta 750 KiB transferidos para la carga inicial completa. Son presupuestos acordados, todavía sin validar con el visor nuevo.

## 5. Protocolo de la Etapa 2

Me convence fijar el umbral definitivo de fluidez después de obtener la primera línea base física y antes de evaluar el visor final. También registrar cualquier rebaja y su motivo.

Quedan pendientes esa medición y el valor definitivo. Las pruebas de Playwright propuestas en el punto 8 complementan el protocolo; sus tiempos de ejecución en CI no reemplazan las mediciones del teléfono.

## 6. Hoja inferior

Me convencen los nombres conservados, el ciclo `asomada → abierta → minima → asomada` y la reducción a dos estados cuando no caben tres.

La nueva condición todavía necesita un extremo definido: **si el espacio útil disponible es inferior a 118 px, tampoco caben dos estados distintos que mantengan ese mínimo**. No afirmo que ocurra en el teléfono del proyecto; falta comprobarlo con teclado, orientación y barras del navegador.

La regla debería permitir reducir la altura mínima cuando el espacio disponible lo exija, manteniendo accesibles el control de cierre y el campo activo. No conviene forzar dos alturas distintas a costa de dejar controles fuera de pantalla.

Además, el nombre accesible del asa debe describir su siguiente acción. En el código actual, desde `minima` anuncia “Abrir la página completa”, pero el ciclo nuevo llevaría a `asomada`. Véase [ponerHoja y manejo del asa](<C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:774>).

Esto se resuelve al implementar la corrección acotada del prototipo. La prueba con teclado ya acordada debe registrar la altura útil y comprobar que no quedan controles inaccesibles.

## 7. Marcar y guardar

Me convencen el texto del aviso de escritura, su permanencia mientras haya cambios pendientes y su retirada tras guardar correctamente el estado completo.

**La recuperación de lectura todavía necesita cambiar.** “Guarda una copia con otra clave” también es una escritura y puede fallar. No se puede mostrar “Guardamos una copia” sin comprobar su éxito.

Hay que distinguir estos casos:

- No existe progreso guardado: iniciar vacío es normal.
- Se obtuvo el contenido, pero no se puede interpretar o validar: conservar el original antes de reemplazarlo.
- No se pudo acceder al almacenamiento: no se dispone del contenido para copiarlo.
- Se pudo leer, pero falla la copia: conservar la clave original y evitar que la siguiente marca la sobrescriba silenciosamente.

El estándar permite que el acceso a `localStorage` falle por una política del navegador y que `setItem()` lance una excepción si no puede almacenar el valor. Una lectura exitosa no garantiza una escritura posterior. [WHATWG: almacenamiento web](https://html.spec.whatwg.org/multipage/webstorage.html).

Aceptaría empezar con un álbum vacío en memoria después de un fallo de interpretación si:

1. El original queda conservado.
2. El aviso distingue si existe una copia guardada o si solo se conserva el original.
3. Una escritura posterior no destruye ese original cuando la copia falló.
4. La aplicación ofrece una salida comprensible para reintentar o reiniciar expresamente.

Esto no exige exportación a archivo ni sincronización de cuenta.

La validación debe cubrir también JSON válido con estructura incorrecta. Actualmente un valor que no sea un array termina convertido silenciosamente en progreso vacío. Véase [cargarProgreso y guardarProgreso](<C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:93>).

Pruebas pendientes para la corrección del prototipo: lectura rechazada, JSON ilegible, estructura inválida, copia rechazada y guardado posterior recuperado. Deben comprobar tanto los mensajes como la conservación efectiva del original después de recargar.

## 8. Álbum y prueba de uso

Me convence usar el nombre completo cuando falta el corto.

Acepto retirar el reclutamiento de jugadores como requisito obligatorio, conforme a la preferencia del dueño que transmite Claude. **La comprensión inicial del álbum queda sin comprobar antes del lanzamiento.** Esa limitación debe quedar registrada; no corresponde presentar las pruebas sustitutas como evidencia equivalente.

La propuesta necesita tres ajustes.

### Pruebas automáticas y alcance del pulgar

Playwright sirve para comprobar que las tareas funcionan, registrar acciones, detectar recortes y verificar dimensiones. Su emulación configura propiedades como viewport, pantalla, agente de usuario y disponibilidad de toque. Eso no reproduce una mano sosteniendo el teléfono. [Playwright: emulación](https://playwright.dev/docs/emulation).

El requisito “cada control frecuente queda en la mitad inferior” es demasiado amplio:

- Los puntos seleccionables están repartidos por el mapa.
- Una lista desplazable puede ocupar toda la hoja abierta.
- Con teclado, el área visible cambia.

Lo escribiría así:

> Buscar, abrir filtros y marcar el punto seleccionado tienen un acceso disponible desde la parte baja en el estado de uso correspondiente. Los controles de la tarea quedan visibles, operables y libres de superposiciones.

Las pruebas pueden comprobar esas condiciones concretas. La comodidad con una mano sigue requiriendo la comprobación física acordada, aunque la haga el dueño.

Los toques contados describen el recorrido programado. El tiempo que tarda ese recorrido en CI no incluye descubrir qué tocar ni comprender el resultado. El objetivo humano de 15 s queda retirado junto con aquella prueba; no debe trasladarse al script.

### Recorrido cognitivo

Acepto el recorrido y la revisión de diseño como inspecciones previas al lanzamiento. Codex debe registrar para cada paso:

- Qué objetivo intenta cumplir la persona.
- Qué señal visible permite elegir la acción.
- Qué respuesta permite reconocer que funcionó.
- Qué dudas o fallos quedan abiertos.

No puede afirmar que comprobó el comportamiento de alguien que llega por primera vez. Ya conoce el producto. Puede identificar obstáculos previsibles, pero la comprensión por usuarios nuevos seguirá pendiente.

### Analítica después del lanzamiento

**La implementación propuesta no está resuelta con el plan actual.** `PLAN.md` contempla Vercel Web Analytics sobre Hobby. Vercel indica que los eventos personalizados están disponibles en Pro y Enterprise. Medir aperturas de ficha y marcas requiere instrumentar esas acciones; no sale de las visitas a páginas por sí solo. [Vercel: eventos personalizados](https://vercel.com/docs/analytics/custom-events).

Por mantenimiento y costo, mantendría esas métricas como opcionales hasta elegir una solución compatible. No añadiría un servicio ni cambiaría de plan solo para sostener este reemplazo de la prueba de uso.

Además, interpretar “abre una ficha y no marca” como falta de comprensión sería injustificado. La persona puede estar consultando cómo llegar o qué condición necesita cumplir antes de encontrar el punto. Esa proporción sería una señal para investigar.

Si se implementa la medición, faltan la definición del inicio del tiempo, las visitas elegibles y el tratamiento de sesiones interrumpidas o de personas que ya tienen progreso. Esto puede esperar a la Etapa 5 y no debe bloquear la Etapa 2.

## 9. Taxonomía, zonas y búsqueda

Me convence mantener los alias de búsqueda como requisito del visor nuevo y conservar Lugares oculto por defecto. Se mantienen los acuerdos sobre spoilers y alcance visible de filtros.

Sigue abierta la definición de qué cuenta como encontrado en Vehículos destacados y Eventos aleatorios. Claude la dejó expresamente en manos del dueño; la segunda respuesta no la resuelve.

## 10. Accesibilidad

Me convence obtener el nombre accesible del texto visible y trasladar la explicación a `aria-describedby`, tanto en pestañas como en categorías.

Quedan pendientes las comprobaciones ya acordadas de foco, teclado, lector de pantalla y objetivos táctiles efectivos. No hay una objeción nueva.

## 11. Poca luz y nitidez

Se mantiene el acuerdo: conservar la dirección visual y comparar nitidez contra transferencia antes de aumentar la densidad de las teselas. Las pruebas de ambos temas, brillo bajo y texto ampliado siguen pendientes para la Etapa 2.

## 12. Contradicciones

Me convence distinguir requisitos acordados, cambios implementados y resultados medidos, y marcar tareas como hechas solo después de su comprobación.

Las contradicciones señaladas anteriormente siguen pendientes de actualización documental. La segunda respuesta también debe reflejar que la evaluación con jugadores pasó a ser opcional y que la analítica propuesta aún no tiene una solución compatible con Hobby.

## Prioridad de lo que sigue abierto

### Qué bloquea las definiciones de la Etapa 2

1. **Definir qué se completa por categoría**, especialmente vehículos y eventos condicionados. Afecta estados, contadores y significado del álbum.
2. **Cerrar el contrato de carga y publicación:** presupuestos del índice, separación de detalles, compatibilidad entre versiones y conservación de recursos antiguos.
3. **Precisar los criterios de diseño verificables:** accesos inferiores por tarea y estado, comportamiento de la hoja con poco espacio y alcance de las pruebas automáticas.
4. **Dejar fijado el protocolo de rendimiento.** El umbral definitivo de fluidez podrá completarse con la primera línea base física, antes de evaluar el visor final.

Esto se suma a las dependencias de la Etapa 0 ya documentadas. No bloquea la Etapa 1.

### Qué corregir ya en el prototipo publicado

1. **Progreso:** mostrar fallos de escritura y recuperar lecturas inválidas sin destruir el original ni anunciar copias inexistentes.
2. **Spoilers:** proteger enlaces directos, selección y conteos conforme al contrato acordado.
3. **Interacción y accesibilidad:** nombres accesibles, foco, pilas, minimizar sin arrastre y cancelación del gesto.
4. **Geometría de la hoja:** cálculo compartido, adaptación al viewport y salida cuando no cabe el mínimo habitual.
5. **Carga y caché:** aplicar las mejoras acotadas, conservar recursos versionados y comprobarlas con trazas y visitas frías y calientes.
6. **Favicon:** resolver el 404 con el recurso ya acordado.

### Qué impide cerrar la Etapa 2, aunque permite construirla

- Demostrar los tiempos y presupuestos acordados con el teléfono y el protocolo registrados.
- Fijar y superar el criterio definitivo de fluidez.
- Comprobar la lista alternativa, el marcado y deshacer, los accesos inferiores y el funcionamiento con teclado.
- Completar las verificaciones de accesibilidad, texto ampliado y ambos temas.
- Resolver los fallos encontrados en el recorrido cognitivo y las pruebas automáticas.

### Qué puede esperar

- Cambiar de agrupador, introducir workers o carga espacial: solo si las mediciones lo justifican.
- Aumentar la densidad de las teselas: después de comparar nitidez y bytes.
- Reclutar jugadores: opcional, con la limitación de evidencia registrada.
- Instrumentar métricas de uso: Etapa 5, si se elige una solución compatible con el costo y mantenimiento del proyecto.

Control de redacción: PASS. Las cifras proceden del material suministrado o están identificadas como metas; las afirmaciones técnicas nuevas tienen fuentes oficiales. Esta entrega es una revisión documental y por inspección de código, sin certificación de funcionamiento en un teléfono.