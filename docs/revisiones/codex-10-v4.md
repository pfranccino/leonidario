antislop active: during (global preference).

# Ronda 10, vuelta 4

La candidata mejora la fluidez y aprueba las cinco corridas finales de cada perfil de laboratorio. Todavía no cerraría la ronda ni integraría la candidata: encontré una regresión al seleccionar puntos durante una tanda y quedan dos comprobaciones incompletas, la tolerancia móvil de cobertura y la finalización de las tandas en las pruebas.

Revisé las tres vueltas anteriores y sus respuestas, la candidata `7812f49`, sus pruebas, los scripts y los resultados disponibles. Las referencias de código corresponden a esa revisión, leída con `git show`; el árbol de trabajo contiene otro experimento. No modifiqué archivos ni ejecuté navegador, compilación o pruebas e2e.

## Abiertos de la vuelta anterior

### P2. Cobertura durante el movimiento

Sigue abierto en celular. Acepto la decisión informada de Paul de permitir huecos de hasta 180 ms y el radio ×1,5. No hace falta volver a discutir esas elecciones.

Sin embargo, [cob2-movil.jsonl](</docs/revisiones/datos-10-fluidez/cob2-movil.jsonl>) registra **183 ms** para la candidata en el horizontal rápido de sentido positivo. Ese resultado supera los 180 ms aceptados. Es una diferencia pequeña, pero no permite declarar cumplido el límite.

Además:

- El vertical de sentido positivo sigue sin mover el mapa. Excluirlo es correcto; falta reemplazarlo por un gesto válido.
- `cobertura2.mjs:166` guarda la duración redondeada. Para resolver un límite tan cercano necesita conservar el valor original.
- El muestreo por cuadro localiza la aparición entre observaciones. Conviene guardar los extremos de ese intervalo para distinguir precisión de medición y tolerancia aceptada.

Prueba pendiente: repetir los gestos móviles sobre la compilación identificada, con ambos verticales válidos, cinco repeticiones del caso cercano al límite y duraciones sin redondear. Registrar también video del recorrido. La salida es cumplir los 180 ms con una incertidumbre explícita; no cambiar silenciosamente el criterio a 183 o 200 ms.

La cobertura de escritorio queda cerrada para el recorrido medido: los diez gestos de la candidata tienen desplazamiento efectivo, cero ausencia registrada y cero errores. Acepto también la retractación sobre los huecos de la base de escritorio.

### P2. Abanico

Cerrado para el comportamiento funcional comprobado en Chromium: la prueba ahora distingue los hijos aparecidos, comprueba patas, desplaza el mapa, cierra, reabre y relaciona el hijo elegido con la ficha.

El recorrido usa clics de mouse incluso en el perfil móvil. Su validación táctil, con teclado y lector de pantalla permanece dentro de N5; no invalida lo que esta prueba sí comprueba.

### P5. Cumplimiento

Cerrado en laboratorio para la candidata y el recorrido registrados. Recalculé los valores individuales de `final-movil.jsonl` y `final-escritorio.jsonl`:

| Perfil de la candidata | Corridas aprobadas | Menor promedio | Peor p95 | Mayor intervalo |
|---|---:|---:|---:|---:|
| Celular, CPU ×4 | 5/5 | 58,21 FPS | 16,8 ms | 100 ms |
| Escritorio, CPU normal | 5/5 | 57,10 FPS | 16,8 ms | 66,8 ms |

Los veinte registros de ambas compilaciones contienen cero errores de página. Los metadatos identifican revisiones y huellas del HTML y JavaScript.

Quedan cerradas dos discusiones anteriores:

- El p95 cumple el límite literal de 33 ms. Ya no hace falta aprobar 33,4 ms para aceptar estos resultados.
- No pediría recuperar la traza de 133 ms de la candidata anterior. Solo sería útil si reaparece ese fallo.

Sigue abierta la comprobación en un teléfono real. El protocolo pendiente es:

1. Identificar dispositivo, memoria, sistema, navegador, dimensiones, DPR y frecuencia de pantalla.
2. Ejecutar cinco recorridos de al menos veinte segundos, con arrastre, inercia y pellizco.
3. Contrastar los intervalos de callbacks con una traza de cuadros presentados, parciales y perdidos.
4. Comprobar barras, teclado, rotación y centrado de puntos con la altura útil actual.

Chrome documenta esos estados de presentación por separado en su [referencia de rendimiento](https://developer.chrome.com/docs/devtools/performance/reference). El aprobado de laboratorio sigue siendo evidencia de laboratorio.

### P6. Selección con una actualización de pendientes programada

Sigue abierto. La respuesta reconoce que falta la prueba y el código conserva la guarda correcta.

No requiere un teléfono: se puede retener el callback de `requestIdleCallback` desde la prueba, provocar un movimiento, seleccionar un punto y liberar después el callback.

La salida debe comprobar que:

- La ficha, su foco y el punto elegido permanecen intactos.
- El callback no reconstruye la lista oculta.
- Al cerrar la ficha aparecen los pendientes correctos del estado actual.

Repetir minimizando la hoja antes de liberar el callback. Es una prueba corta y determinista; no la trasladaría a una ronda física.

### N1. Listeners acumulados

Cerrado: `pagina.ts` instala un único listener de `focusout`; los movimientos ya no agregan suscripciones. La prueba de cincuenta movimientos y una sola reconstrucción al salir respalda la corrección.

### N2. Filtros y pendientes

Cerrado: los cambios de grupo y categoría llaman a `pedirFaltan()`, y la prueba comprueba actualización sin mover el mapa, restricción por categoría y lista vacía al ocultar todos los grupos.

### N3. Tandas de markercluster

La corrección se sostiene por lectura: serializa las sincronizaciones y vuelve a reconciliar con el estado vigente. La excepción para el grupo fuera del mapa también corresponde al comportamiento de la dependencia.

Sigue abierta su validación completa. La prueba no espera realmente a que terminen las tandas: espera a que dos conteos de iconos separados por 500 ms sean iguales (`fluidez.spec.ts:347`).

Markercluster puede seguir procesando marcadores fuera de pantalla sin alterar ese conteo. En su `addLayers()`, el progreso de la tanda y la actualización final del mapa son operaciones distintas. Dos conteos iguales no prueban que haya terminado.

La prueba exacta pendiente debe observar `chunkProgress` mediante el gancho existente:

1. Confirmar que ocurrió una tanda con `hechos < total`.
2. Cambiar los filtros en ese momento.
3. Esperar el final de la tanda y de cualquier reconciliación posterior.
4. Comparar los ids del grupo con el conjunto esperado.

Cubrir ocultar todo, restaurar y dejar una combinación parcial. El resultado informado de cero iconos es útil, pero no sustituye esa comprobación de finalización y pertenencia.

### N4. Alcance de las e2e

Cerradas las objeciones sobre identificación del hijo del abanico y reconstrucción única tras salir del foco. La prueba de recuperación también queda correctamente descrita como tal.

Sigue pendiente la espera de tandas descrita en N3.

Hay una precisión adicional en la prueba de foco: recalcular con un desplazamiento de un píxel y obtener los mismos ids comprueba consistencia. No constituye una referencia independiente de los pendientes esperados. La conservaría y añadiría una comparación con los primeros 24 pendientes calculados desde datos, filtros, progreso y centro conocidos.

### N5. Accesibilidad, memoria y estados

Cerrada la medición de memoria para el recorrido ejecutado: el informe conserva cincuenta ciclos, crecimiento de 0,2 MiB en la candidata y cantidades estables de nodos y listeners. No hay evidencia de una fuga en ese escenario.

Sigue abierto el resto. No todo debe esperar a una prueba física:

| Área | Comprobación pendiente | Dónde resolverla |
|---|---|---|
| Memoria | Añadir búsqueda y abanico al ciclo; volver al mismo estado antes de medir. Crecimiento retenido ≤10 MiB, sin acumulación sostenida de nodos o listeners | Laboratorio |
| Búsqueda y filtros | Veinte operaciones, incluida primera búsqueda y cambios durante tandas. Respuesta visual p95 ≤200 ms; filtro completo p95 ≤500 ms | Laboratorio |
| Tamaños y datos | 1920×1080, todo visible, progreso casi completo y 20.000 puntos sintéticos identificados por separado | Laboratorio |
| Tema oscuro | Recorrido con teselas nuevas, selección, pilas y abanico; comprobar fluidez y legibilidad | Laboratorio y teléfono |
| Movimiento reducido | Seleccionar, acercar, abrir abanico, pegar y deshacer; comprobar estado completo sin animaciones no esenciales | Automatización y revisión manual |
| Accesibilidad | Recorrer pila, hijos, pendientes y ficha; conservar foco y lectura durante actualizaciones | Teclado y lector de pantalla |
| Safari | Gestos táctiles, barras, teclado, rotación y selección del hijo del abanico | iPhone, si está disponible; en caso contrario, «no probado» |

La corrida de WebKit aporta evidencia parcial, pero no permite atribuir todavía el fallo del abanico exclusivamente a Playwright.

En `wk-abanico.mjs:20` las cajas se redondean a píxeles enteros. En la línea 24 el clic usa `force: true`. Eso demuestra que la acción puede llegar al hijo; no demuestra por qué falla la comprobación normal. Playwright exige estabilidad y recepción de eventos para el clic ordinario, y el clic forzado omite comprobaciones. Véase su [documentación de acciones](https://playwright.dev/docs/actionability).

Prueba pendiente: conservar cajas sin redondear y la traza del fallo completo, incluyendo desplazamiento, cierre y reapertura; intentar una pulsación táctil ordinaria. Hasta entonces corresponde escribir «causa sin resolver». WebKit en Windows tampoco certifica Safari en iPhone.

## Nuevos

### N7. La selección durante una tanda puede quedar sin etiqueta permanente

Prioridad: corregir antes de integrar la candidata.

Es una regresión deducida del código nuevo; no la reproduje en navegador.

El escenario es seleccionar un punto cuyo marcador todavía no está individualmente en el mapa mientras se procesa una tanda:

1. `elegir()` llama a `sincronizarMarcadores()` (`ficha.ts:107`).
2. La nueva guarda retorna inmediatamente porque `tandaEnCurso` está activa (`pines.ts:171`).
3. `elegir()` llama después a `actualizarPin()` (`ficha.ts:111`).
4. Esta función solo crea la etiqueta permanente si `mapa.hasLayer(m)` ya es verdadero (`pines.ts:145`).
5. Al terminar la tanda, la reconciliación añade el marcador elegido (`pines.ts:202`), pero no vuelve a ejecutar `actualizarPin()`. Su listener de `add` únicamente establece el nombre accesible.

Por tanto, la ficha puede abrir correctamente y el pin aparecer después sin la etiqueta permanente que tendría una selección normal. También puede ocurrir al abrir un enlace directo durante una carga fragmentada.

Corrección propuesta: completar la presentación del punto elegido cuando termina su incorporación diferida, usando el punto que siga seleccionado en ese momento. Mantener la serialización de las tandas.

Prueba exacta:

- Forzar tandas pequeñas y esperar `hechos < total`.
- Elegir un punto todavía agrupado o sin incorporar.
- Esperar la reconciliación completa.
- Exigir el id concreto en ficha y URL, un único pin elegido fuera de las pilas y su etiqueta permanente visible.
- Repetir eligiendo otro punto y cerrando la ficha antes de terminar la tanda: no deben quedar pin ni etiqueta de una selección anterior.

Esta prueba es distinta de P6: allí se aplaza la lista de pendientes; aquí se aplaza la sincronización de marcadores.

## Estado

Mantendría la integración independiente de P3. Retendría la candidata hasta corregir N7 y completar las pruebas deterministas de tandas y callbacks pendientes.

La mejora de laboratorio está demostrada. El cumplimiento de los 180 ms móviles y la validación física siguen pendientes. Las comprobaciones automatizables de N5 deben ejecutarse en laboratorio; no hace falta convertirlas en trabajo manual de Paul.

R-02 PASS: redacción sin rayas largas ni énfasis artificial.  
R-17/R-36/C-5 PASS: cifras contrastadas con los registros; inferencias y límites identificados.  
R-35 PASS para esta revisión: inspección del código y resultados existentes, sin atribuirme ejecuciones de navegador o pruebas.

Quedan abiertos: P2 (cobertura móvil), P5 (teléfono real), P6, N3 y N4 (validación de pruebas), N5 (cobertura restante) y N7.