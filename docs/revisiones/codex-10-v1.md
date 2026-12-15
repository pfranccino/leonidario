antislop active: during (global preference).

# Ronda 10, vuelta 1

La propuesta justifica corregir la grilla y seguir optimizando Leaflet. Todavía no justifica afirmar que P1 y P2 cumplen la meta en el celular. Cambiaría la contención de P1, condicionaría el margen de P2 a una prueba de cobertura durante el gesto y corregiría el medidor antes de usarlo como criterio de salida.

Revisé los documentos, los scripts, el parche, el código instalado de Leaflet 1.9.4 y markercluster 1.5.3, y el commit `659ea20`. No ejecuté el navegador ni reproduje las mediciones o las pruebas e2e. Las cifras siguientes corresponden al informe entregado; las inferencias del código están identificadas como tales.

## P1

Veredicto: cambiar.

Objeción: el paquete M combina tres cambios, pero uno modifica el dibujo incluso con el mapa quieto y otro afecta más animaciones de las que describe la propuesta. Las mediciones individuales tampoco permiten atribuir a cada cambio la mejora del conjunto.

1. `contain: paint` puede recortar contenido que actualmente sobresale.

   La premisa de que todo cabe en 44 px es incorrecta. En `pines.ts:39`, las pilas tienen cajas de hasta 60 px. Para una pila grande, `.pila` mide 59 px de alto dentro de esa caja de 60; su foco añade 3 px de contorno y 3 px de separación por lado (`visor.css:1395`, `1454`). Ese foco sobresale.

   El punto seleccionado también sobresale: su lámina de 32 px de alto se amplía por 1,35 y lleva un contorno adicional (`visor.css:1369`). Las láminas de fondo giradas y las sombras aportan más desbordamiento. Esto se deduce del código; falta comprobar los recortes renderizados.

   La especificación exige recortar el contenido desbordado al aplicar contención de pintura. Por tanto, no lo aceptaría como cambio sin efecto visual. [CSS Containment, sección 3.3](https://www.w3.org/TR/css-contain-1/#paint-containment).

2. La etiqueta permanente queda fuera de ese recorte.

   `actualizarPin()` usa el panel de tooltips predeterminado. Es un panel separado del icono, así que la contención del pin no debería recortar la etiqueta. [Paneles de Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#map-pane).

3. El brillo y la animación de pegar requieren respuestas distintas.

   El brillo `::after` ocupa el interior de la lámina (`visor.css:974`); por sí mismo no necesita sobresalir. La transformación y la sombra de `@keyframes pegar` sí pueden hacerlo (`visor.css:1041`). No basta con revisar el brillo para aprobar la animación completa.

4. `animate: false` también elimina la animación del abanico.

   Markercluster selecciona `MarkerClusterNonAnimated` al construir el grupo (`leaflet.markercluster-src.js:90`). Cambia tanto separación y unión de pilas como `spiderfy()`. La propuesta debe declarar ese efecto. [Opciones oficiales de markercluster 1.5.3](https://raw.githubusercontent.com/Leaflet/Leaflet.markercluster/v1.5.3/README.md).

   Quitar estas animaciones en ambos perfiles me parece compatible con `DESIGN.md:203` y `212`: la interacción que define el álbum es pegar. No introduciría una bifurcación por escritorio sin una necesidad comprobada.

5. Invalidar la caché con `resize` es razonable, pero aún no está validado.

   `medirAlturas()` depende de `visualViewport.height` y del borde superior de `.escenario` (`hoja.ts:37`). Los eventos cubren cambios de dimensiones, pero la caché también presupone que ese borde no cambia por otra causa.

   No encontré un fallo demostrado de esa hipótesis en el código actual. Falta comprobar barras del navegador, teclado, rotación y cambio al diseño lateral en el teléfono real. Mantendría la invalidación antes de recalcular alturas, como hace el parche con los listeners en captura.

Alternativa: separar los cambios. Adoptar la desactivación de animaciones y validar la caché; ensayar `contain: layout style` como candidata independiente. La contención de pintura queda condicionada a conservar foco, selección, láminas de fondo y animación de pegar. Después hay que medir la combinación que realmente se publicaría.

Evidencia: tabla 2. La caché aislada deja 9.147 ms de tareas largas, dentro de la dispersión de la base, de 7.210 a 9.269 ms. La contención aislada deja 7.967 ms. M mejora mucho, pero faltan combinaciones que permitan saber qué parte conservar al retirar `paint`. Los resultados de M no se pueden trasladar automáticamente a esa variante corregida.

## P2

Veredicto: cambiar.

Objeción: reducir el margen mejora el rendimiento a cambio de disminuir el área preparada para un arrastre. El riesgo tiene respaldo explícito en el código de la dependencia.

`_getExpandedVisibleBounds`, en `leaflet.markercluster-src.js:1108`, explica que amplía los límites para evitar que un solo desplazamiento muestre un área sin cubrir. `_moveEnd`, en la línea 948, agrega los nuevos elementos cuando termina el movimiento.

Respuestas a las preguntas para refutar:

- Sí existe un escenario que puede mostrar huecos: arrastrar hacia una zona con puntos más allá del margen preparado y mantener el botón pulsado. Con `pad(0.25)`, el margen es un cuarto del ancho y del alto del mapa por lado. Superarlo puede introducir contenido que todavía no tiene marcadores dibujados. Falta reproducirlo y registrar cuándo aparecen.
- No encontré una opción pública de markercluster 1.5.3 que permita ajustar ese margen. `removeOutsideVisibleBounds` es un interruptor; desactivarlo conserva todos los elementos. [Opciones de markercluster 1.5.3](https://raw.githubusercontent.com/Leaflet/Leaflet.markercluster/v1.5.3/README.md).
- El margen original protege la continuidad durante el desplazamiento. El abanico es otro caso que hay que comprobar: sus hijos se colocan en posiciones temporales alrededor de la pila (`leaflet.markercluster-src.js:2139`, `2260`). Que se pueda abrir el abanico no demuestra que moverlo y cerrarlo funcione correctamente con el nuevo margen.

El área geométrica pasa de nueve vistas a 2,25 vistas con `pad(0.25)`. Eso explica una reducción importante, aunque la cantidad de pines depende de la distribución de los datos.

Alternativa: conservar P2 como candidata y aprobarla con dos condiciones:

1. Comparar márgenes 0,25 y 0,5 mediante arrastres largos, diagonales, inercia y navegación con teclado, incluyendo el abanico abierto.
2. Encapsular la modificación privada en un único lugar, mantener las versiones exactas y agregar una comprobación funcional de cobertura.

Si 0,25 deja huecos visibles, probaría 0,5 antes de implementar actualizaciones durante cada `move`: estas pueden recuperar parte del costo que se intenta quitar. La implementación también debería conservar la semántica de `removeOutsideVisibleBounds`, que el reemplazo experimental omite.

Evidencia: tabla 3, escritorio con CPU normal. M pasa de 43 a 54 FPS al reducir el margen, y las tareas largas bajan de 2.673 a 127 ms. Es una señal suficientemente grande para continuar el ensayo. No alcanza para aprobar su comportamiento durante gestos que el recorrido no comprueba.

## P3

Veredicto: se sostiene.

Objeción: la corrección es adecuada, pero su prueba no demuestra todavía que sea `.pagina` la que se desplaza ni que el contenido y los destinos de Leaflet queden completamente dentro del área útil.

El commit `659ea20` limita correctamente la fila en los dos diseños laterales. No encontré una función que necesite conservar el álbum de unos 2.700 px dentro de un contenedor fijo. El enlace con `cat` necesita un área desplazable; la corrección permite ese comportamiento.

Respuestas a las preguntas para refutar:

- `main.ts:119` conserva `scrollIntoView()`. Después del cambio debería desplazar el panel para mostrar la sección abierta. La prueba existente solo exige `toBeVisible()`, que no demuestra que la sección esté dentro del área visible del panel.
- La prueba nueva evita alturas rígidas del contenido y debería tolerar diferencias de fuentes. Su ejecución en Linux sigue sin verificar aquí. Además, comprobar únicamente `ultima.y < alto` permite pasar aunque el elemento esté por encima del panel o parcialmente cortado.

Alternativa: integrar la corrección primero y reforzar esa prueba con comprobaciones del comportamiento esperado:

- El mapa conserva una altura positiva y cabe en su marco.
- `#pagina.scrollTop` cambia al alcanzar una sección baja.
- La sección queda dentro del rectángulo visible de `#pagina`.
- Un enlace a una categoría baja y la selección de un punto dejan sus destinos a la vista.
- La rotación actualiza el tamaño de Leaflet.

Evidencia: el diff modifica exclusivamente las dos filas de grilla y agrega la prueba. `main.ts:49` ya solicita `mapa.invalidateSize()` cuando cambia el diseño.

Se sostiene también la advertencia del informe: las filas con y sin corrección recorren áreas distintas. La caída de 43 a 37 FPS no mide una regresión causada por limitar la fila. Todas las comparaciones posteriores deben partir de P3 aplicada.

## P4

Veredicto: se sostiene como reserva.

Objeción: aumentar el radio puede mejorar la fluidez reduciendo la información disponible en cada nivel. Las cifras no permiten evaluar todavía ese costo de uso.

Respuestas a las preguntas para refutar:

- El agrupador no respeta fronteras de zonas. `iconoPila()` cuenta los hijos por zona y elige el color de la mayoría (`pines.ts:25`). Aumentar el radio permite agrupar puntos más separados y puede aumentar las mezclas. No está medido cuánto ocurre ni si aumenta de forma uniforme.
- No hay evidencia para elegir un radio intermedio. Solo se comparó el original con 1,5 veces su valor.

El color mayoritario ya simplifica la composición de la pila. No diría que siempre engaña, pero una pila con mayoría estrecha merece comprobarse en los límites de zona. También falta verificar si el radio mayor obliga a abrir abanicos más grandes para alcanzar un punto.

Alternativa: mantener el radio actual mientras se valida P1 corregida y P2. Si esas variantes fallan en el dispositivo objetivo, comparar primero un factor 1,25 y después 1,5. Evaluar fluidez, cantidad de pines individuales, mezcla de zonas y acceso a puntos en el zoom máximo.

Evidencia: tabla 3. En escritorio normal, el factor 1,5 mejora M más margen de 54 a 57 FPS; en el perfil celular, M pasa de 55 a 57 FPS. Sin resultados individuales no se puede afirmar cuánto de esas diferencias pequeñas supera el ruido. La desaparición de tareas largas informada en escritorio también necesita revisarse por corrida.

## P5

Veredicto: cambiar.

Objeción: conservar el medidor es útil; trasladarlo tal cual convertiría sus limitaciones actuales en un procedimiento permanente.

Respuestas a las preguntas para refutar:

- Los intervalos de `requestAnimationFrame` sirven como indicador de disponibilidad del hilo principal. No certifican cuántos cuadros completos llegaron a pantalla. Para validar fluidez hace falta contrastarlos con cuadros presentados, parciales y perdidos en una traza del entorno objetivo. Chrome distingue esos estados y permite observar la rasterización GPU. [Herramientas de rendimiento de renderizado](https://developer.chrome.com/docs/devtools/rendering/performance).
- Tres corridas sirven para explorar mejoras grandes, como P2 en este PC. No bastan para afirmar que 53 frente a 55 FPS, o 55 frente a 57, representan mejoras reproducibles. Tampoco permiten asegurar que no hubo ninguna pausa superior a 100 ms cuando solo se publican medianas.

Hay un problema concreto en `medir.mjs:113`: calcula por separado la mediana de cada columna. La “máxima” publicada es la mediana de tres máximos. Una corrida puede superar 100 ms y desaparecer del resumen. La fila tampoco corresponde necesariamente a una corrida que haya satisfecho todas las metas simultáneamente.

Alternativa:

- Mantener la ejecución manual de rendimiento; dejar las comprobaciones funcionales en CI.
- Guardar resultados individuales y metadatos en formato estructurado. Publicar mediana, peor caso, duración y muestra de cada corrida.
- Comparar base y candidata en orden alternado, con al menos cinco corridas por configuración final. Ampliar solo si la dispersión impide decidir.
- Exigir que cada corrida cumpla simultáneamente los criterios. El requisito de ninguna pausa superior a 100 ms se evalúa con el peor caso.
- Reemplazar las variantes `?exp=` por una comparación explícita entre versiones identificadas cuando se retire el parche. El script no debe seguir aceptando etiquetas experimentales que ya no producen cambios.
- Comprobar que los puntos terminaron de instalarse y que el estado inicial es el previsto antes de comenzar.

Evidencia: `medir.mjs:66` usa `networkidle` y una espera fija; no verifica el estado del visor. En las líneas 74 a 104 recopila intervalos y tareas largas, pero omite el máximo intervalo entre callbacks y la información necesaria para atribuir las pausas.

La prueba física debe ocurrir antes de cerrar el plan. Si obliga a modificar contención, margen o radio, hay que volver a medir la variante resultante.

## P6

Veredicto: cambiar la justificación; se sostiene aplazar las reescrituras.

Objeción: la propuesta acierta al evitar una reescritura inmediata, pero presenta como descartadas alternativas que este experimento no evaluó.

1. “Sin pines” no establece el máximo beneficio posible de canvas.

   La variante aplica `display: none` al panel. Conserva agrupación y parte del trabajo de creación y actualización, mientras elimina la representación visual. Además, una medición cercana al límite de refresco oculta diferencias de margen de rendimiento. Los 58 o 59 FPS no permiten calcular cuánto mejoraría otra implementación en un teléfono.

2. Canvas dentro de Leaflet no exige necesariamente reemplazar mapa y teselas.

   Una capa de pines dibujada puede conservar Leaflet, su CRS y las teselas. Sí exige resolver selección, interacción y accesibilidad, y por eso tiene un costo considerable. `preferCanvas` solo afecta a capas `Path`; no convierte estos `divIcon` en dibujo sobre canvas. [Referencia de Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#map-prefercanvas).

3. La reutilización de DOM tiene vías públicas.

   Leaflet documenta `createIcon(oldIcon)` y permite un `HTMLElement` en `DivIcon.html`. No es obligatorio modificar funciones privadas de `L.Marker` para explorar la reutilización del contenido. El código instalado confirma ambos mecanismos en `DivIcon.js:45`. Guardar elementos también retiene memoria, así que esta alternativa requiere medirla antes de adoptarla. [Iconos de Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#divicon).

4. Supercluster puede seguir en reserva.

   El perfil disponible no identifica la agrupación como primer costo que resolver. Eso justifica aplazarlo. La conclusión queda limitada al recorrido y al estado medidos; faltan los cambios rápidos de filtros y las concentraciones exigidas por D-04.

Respuestas a las preguntas para refutar:

- Es razonable aplazar canvas. Es prematuro descartarlo por considerar cumplida la meta física, que sigue pendiente.
- Hay costos sin aislar: el DOM del álbum, los rótulos, los iconos recreados, el abanico, las teselas decodificadas y su composición en tema oscuro.

Alternativa: conservar Leaflet y el agrupador actual. Si la variante corregida falla en el teléfono, perfilar ese fallo y elegir la intervención correspondiente. Una capa dibujada dentro de Leaflet queda como reserva posterior, sin comprometer ahora una reescritura.

La carga inicial permanece fuera de esta ronda. Sin embargo, decodificar imágenes nuevas durante un desplazamiento sí pertenece a la fluidez.

## Medición

Veredicto: falta información para certificar las metas; los datos sirven para localizar candidatos de optimización.

Los principales sesgos y huecos son estos:

1. El perfil celular activa decisiones móviles de Leaflet, pero sigue siendo un recorrido de mouse.

   `medir.mjs:60` configura viewport, DPR y user agent, pero omite `isMobile` y `hasTouch`. Playwright los trata como opciones separadas. El user agent basta para que Leaflet active `L.Browser.mobile` (`Browser.js:81`), lo que explica el menor margen; no reproduce pellizcos ni eventos táctiles. [Emulación de Playwright](https://playwright.dev/docs/emulation).

2. El recorrido incluye 7,6 segundos de esperas programadas.

   Hay ocho esperas de 700 ms y cuatro de 500 ms. Parte cubre animaciones y parte puede transcurrir con el mapa quieto. El promedio y el p95 global mezclan esos períodos con los movimientos, diluyendo los problemas durante los gestos.

   Faltan ventanas separadas para movimiento, inercia y actualización al terminar. El protocolo pide 20 segundos de desplazamiento y zoom; el script no fija esa duración de actividad.

3. El recorrido no garantiza encuadres idénticos.

   Los arrastres usan veinte pasos sin duración explícita. Leaflet calcula la inercia según posiciones y tiempos (`Map.Drag.js:186`). Si cambia el tiempo de procesamiento, puede cambiar el destino y la densidad recorrida. Deben registrarse centro, zoom y dimensiones en los puntos de control.

   Tampoco se restablece explícitamente el encuadre inicial después del calentamiento.

4. `requestAnimationFrame` mide callbacks, no presentación completa.

   La API programa callbacks dentro del proceso de actualización del renderizado. No confirma que cada imagen haya llegado completa a pantalla. [HTML Standard: animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames).

   El porcentaje actual de intervalos superiores a 50 ms tampoco equivale al porcentaje de cuadros perdidos: un bloqueo largo produce un solo intervalo registrado.

5. La pausa máxima informada es una tarea larga, no el máximo intervalo visual.

   Varias tareas menores pueden retrasar una actualización sin producir una tarea individual superior a 100 ms. Un problema de presentación puede quedar fuera del indicador. La API Long Tasks informa ocupaciones prolongadas del hilo de interfaz; no sustituye la medición de cuadros. [Long Tasks API](https://www.w3.org/TR/longtasks-1/).

   Hay que registrar ambos máximos y revisar la traza de cualquier incumplimiento para atribuirlo.

6. El redondeo impide decidir algunos límites.

   `toFixed(0)` convierte 33,33 ms en 33 ms. Una tabla con ese valor no demuestra cumplir literalmente p95 ≤33 ms. Hay que conservar decimales y precisar si el requisito pretende admitir dos períodos de una pantalla de 60 Hz antes de evaluar el resultado final.

7. CPU ×4 no reproduce un teléfono ni define el escritorio objetivo.

   El perfil de escritorio frenado sigue fallando ampliamente con M más margen: 30 FPS, p95 de 117 ms y tarea máxima resumida de 341 ms. No respalda una afirmación general de cumplimiento en escritorio.

   Tampoco representa automáticamente un equipo real de gama baja. Chrome advierte que el freno es relativo al anfitrión y no reproduce la arquitectura móvil; además, no ralentiza el proceso GPU. [Limitaciones de la emulación](https://developer.chrome.com/docs/devtools/performance/reference#throttle-the-cpu-while-recording), [límites del freno de CPU](https://developer.chrome.com/blog/devtools-grounded-real-world).

8. Ocultar capas con CSS no aísla todos sus costos.

   “Sin teselas” conserva solicitudes y lógica de la capa; “sin pines” conserva agrupación y trabajo de aplicación. Son ensayos de visibilidad útiles, pero no equivalen a quitar subsistemas completos ni a medir otra arquitectura.

   Calentar la caché tampoco garantiza conservar las imágenes decodificadas en memoria durante una sesión larga.

9. El perfil publicado no constituye un reparto exclusivo del tiempo.

   `perfil.mjs:63` filtra por proceso cuando encuentra su identificador, pero no por hilo. Luego suma eventos completos, incluidos eventos que pueden contener otros eventos contabilizados. No se deben sumar esas categorías como partes independientes de un presupuesto.

   Además, ese perfil usa viewport estrecho con user agent de escritorio y DPR 2. Falta un perfil de la candidata final con la configuración que se pretende validar.

10. Queda trabajo de DOM fuera de las variantes.

    `mapa.ts:173` llama a `renderFaltan()` en cada `moveend`. Esa función ordena pendientes y reemplaza hasta 24 casilleros mediante `innerHTML` (`pagina.ts:179`). P1 y P2 no eliminan ese trabajo.

    También quedan los rótulos de otro panel, los marcadores bajo la hoja y el abanico con sus líneas e hijos. `contar.mjs:15` considera visible lo que intersecta la ventana: no descuenta la hoja superpuesta. Su observador cuenta inserciones, que pueden incluir reinserciones, y su recorrido omite los arrastres. Conviene corregir esas etiquetas antes de interpretar los conteos como visibilidad efectiva o elementos recién creados.

11. Las teselas requieren una prueba de recorrido prolongado.

    `teselas.ts:53` usa imágenes de 1024 px y anticipa el siguiente nivel desde la línea 120. Una imagen RGBA de ese tamaño requiere aproximadamente 4 MiB de píxeles, antes de otros costos. El ensayo caliente y corto no descarta presión de memoria, nuevas decodificaciones o costos de composición en oscuro.

Para cerrar la medición propongo:

- Aplicar P3 y comparar la base con la combinación corregida de P1 y la candidata de P2, identificando exactamente código y configuración.
- Hacer cinco corridas alternadas por variante, con los mismos datos, progreso, filtros y encuadres comprobados; publicar resultados individuales y peor caso.
- Separar 20 segundos de interacción activa de las esperas. Incluir arrastres largos, inercia, zoom continuo y pellizco en el teléfono.
- Cubrir la zona más densa, todos los filtros visibles, progreso vacío y casi completo; añadir el ensayo sintético de 20.000 puntos y memoria tras 50 ciclos ya exigidos.
- Confirmar en el teléfono de Paul y en escritorio con interfaz y GPU identificada. Registrar Safari como no probado si no se dispone de él.
- Mantener provisionalmente ≥50 FPS, p95 ≤33 ms con precisión explícita y ninguna pausa atribuible a la aplicación >100 ms. Evaluar las tres condiciones juntas por corrida, junto con ausencia de huecos y conservación del foco y la selección.

La evidencia actual permite priorizar P3 y continuar con P1 corregida y P2 condicionada. La afirmación de que el problema ya queda resuelto debe esperar esas comprobaciones.