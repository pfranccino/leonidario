antislop active: during (global preference).

# Ronda 10, vuelta 5

N7 y la protección de la lista frente a callbacks pendientes quedan cerrados. Mantendría P3 como integración independiente y retendría la candidata hasta completar la comprobación de pertenencia de N3 y corregir dos casos que los arreglos nuevos todavía dejan pendientes: el cierre síncrono de movimientos y el cambio de altura sin cambio de estado de la hoja.

Leí las cuatro vueltas y respuestas anteriores, la propuesta, los resultados y scripts, y la candidata `f7f9ca8`. Las referencias de código corresponden a esa revisión, no al experimento del árbol de trabajo. No modifiqué archivos ni ejecuté navegador, compilación o suites. Sí ejecuté comprobaciones aisladas en memoria con funciones extraídas de la candidata y dependencias simuladas; distingo esos resultados de una reproducción en el sitio.

## Abiertos de la vuelta anterior

### P2. Cobertura móvil

Cierro el desacuerdo sobre los 180 frente a 183 ms. Acepto la aclaración de que Paul eligió el peor caso que se le presentó redondeado como 0,18 s. No corresponde exigir otra aprobación por esos tres milisegundos.

Sigue abierta la comprobación completa del recorrido:

- El vertical positivo continúa sin desplazamiento efectivo.
- No están las cinco repeticiones del caso límite.
- Faltan los valores originales, los extremos del intervalo observado y el video.

`cobertura2.mjs:166` redondea la duración. Por eso, **183 ms es el máximo registrado redondeado**, no un límite exacto demostrado para cualquier arrastre. Tampoco permite afirmar que se presentaron once cuadros completos en pantalla.

La prueba pendiente sigue siendo reemplazar el gesto inválido, repetir cinco veces el horizontal rápido positivo y conservar duración sin redondear, incertidumbre del muestreo y video. Puede ejecutarse primero en laboratorio; la confirmación física permanece dentro de P5.

La decisión visual de Paul queda cerrada. La cobertura del protocolo permanece abierta.

### P5. Teléfono real

Sigue abierto, sin un bloqueo nuevo del medidor.

Recalculé los archivos finales usando los límites literales de promedio ≥50 FPS, p95 ≤33 ms e intervalo máximo ≤100 ms:

| Candidata medida | Aprobadas | Menor promedio | Peor p95 | Mayor intervalo |
|---|---:|---:|---:|---:|
| Celular, CPU ×4 | 5/5 | 58,21 FPS | 16,8 ms | 100 ms |
| Escritorio | 5/5 | 57,10 FPS | 16,8 ms | 66,8 ms |

Acepto que esos resultados siguen respaldando el recorrido medido sobre `7812f49`. Los cambios posteriores atienden vuelos y hoja; no encontré un cambio del camino de arrastre y pellizco que obligue, por sí solo, a repetir toda esa comparación.

Falta la prueba física ya acordada: cinco recorridos de al menos veinte segundos, dispositivo identificado, gestos reales y contraste entre callbacks y presentación de cuadros. También barras, teclado, rotación y centrado. No hace falta recuperar la pausa de una candidata anterior.

### P6. Selección con una actualización pendiente

Cerrado para la protección frente al callback.

La prueba retiene `requestIdleCallback`, selecciona, libera la cola y exige cero mutaciones de la lista oculta, ficha visible e id en la URL. El caso de hoja mínima comprueba también que el callback no reconstruya la lista mientras permanece minimizada.

La corrección del contenido al volver se mantiene bajo N4: compararlo con otra ejecución del mismo cálculo comprueba consistencia, pero todavía no establece cuáles eran los pendientes esperados.

### N3. Tandas

Sigue abierto únicamente por la comprobación de pertenencia.

La espera nueva sí resuelve la objeción anterior sobre dos conteos iguales: observa progreso intermedio y finalización, y deja transcurrir 800 ms sin nuevos avisos para cubrir la reconciliación.

Sin embargo, en `sitio/pruebas/e2e/fluidez.spec.ts:403` la prueba parcial comprueba solo los nombres de los pines sueltos. No inspecciona los hijos agrupados ni los marcadores fuera de pantalla. Además, permite que no haya ningún pin suelto si existe alguna pila.

Así podría pasar con:

- Un punto de un grupo oculto dentro de una pila.
- Puntos permitidos ausentes del grupo.
- Marcadores incorrectos fuera del encuadre.

No afirmo que la candidata produzca esos estados. Afirmo que la prueba todavía no los descarta.

La comprobación pendiente es pequeña y concreta:

1. Capturar la instancia de `MarkerClusterGroup` desde el gancho de prueba.
2. Al finalizar las tandas, obtener sus marcadores mediante `getLayers()`.
3. Comparar sus `options.puntoId` con los ids esperados según grupos, categoría, misiones y selección.
4. Exigir igualdad del conjunto completo, incluyendo ausencia de duplicados.

Aplicarla a ocultar todo, restaurar y dejar una combinación parcial. Comprobar categorías visibles ayuda, pero no sustituye esa igualdad.

### N4. Referencia independiente y estabilización

Sigue abierto.

Acepto retirar el desplazamiento de un píxel: podía alterar legítimamente el orden. Ocultar y mostrar un grupo conserva mejor el encuadre. Aun así, una lista incorrecta que se repita aprobaría ambas comparaciones.

No hace falta construir otro subsistema. Basta un caso controlado con datos, filtros, progreso y centro conocidos, y una lista esperada calculada fuera de `renderFaltan()`. Debe demostrar exclusión de encontrados y filtros, orden por cercanía y cambio al centro final.

Hay otra debilidad en el ayudante nuevo: `asentarLista()`, en `fluidez.spec.ts:463`, devuelve la última lista al agotar sesenta iteraciones aunque nunca haya observado estabilidad. Debe fallar explícitamente al agotarse. De lo contrario, dos resultados iguales pueden aprobar sin haber cumplido la condición que anuncia el ayudante.

### N5. Accesibilidad, memoria y estados

Sigue abierto con el alcance ya registrado. No reabro la medición de memoria del recorrido ejecutado.

Acepto trasladar algunas comprobaciones a trabajo posterior al merge en `develop`, siempre que sigan pendientes antes de declarar cumplida la Etapa 2. No aceptaría cerrar todo N5 como “ronda física”: varias pruebas son automatizables.

| Pendiente | Comprobación y salida |
|---|---|
| Búsqueda y filtros | Veinte operaciones, incluida primera búsqueda y cambios durante tandas; respuesta visual p95 ≤200 ms y filtro completo p95 ≤500 ms |
| Memoria ampliada | Añadir búsqueda y abanico a cincuenta ciclos; terminar en el mismo estado; crecimiento retenido ≤10 MiB y sin acumulación sostenida |
| Tamaños y datos | 1920×1080, todo visible, progreso casi completo y 20.000 puntos sintéticos; resultados separados |
| Tema oscuro | Teselas reales nuevas, pilas, selección y abanico; fluidez y legibilidad |
| Movimiento reducido | Seleccionar, cambiar zona, acercar, pegar y deshacer; incluir el caso N8 |
| Accesibilidad | Pila, hijos, lista y ficha con teclado y lector de pantalla; foco y lectura conservados durante actualizaciones |
| WebKit/Safari | Conservar la traza del fallo, cajas sin redondear y pulsación ordinaria; Safari físico queda “no probado” mientras no exista esa prueba |

Las e2e de fluidez interceptan las teselas y responden 404 (`fluidez.spec.ts:30`). Sirven para sus comprobaciones funcionales; no aportan evidencia sobre composición de teselas reales en oscuro.

Acepto “causa sin resolver” para el abanico en WebKit. El clic forzado no permite cerrar la causa del fallo del clic ordinario, que exige comprobaciones de estabilidad y recepción de eventos. [Documentación de Playwright](https://playwright.dev/docs/actionability).

### N7. Etiqueta del pin elegido

Cerrado: `pines.ts:207` completa la presentación del elegido cuando se incorpora tras la tanda, y la respuesta informa una prueba que falla en `7812f49` y pasa con el arreglo.

## Nuevos

### N8. El cierre de movimientos todavía pierde el `moveend` síncrono

Prioridad: corregir antes de integrar la candidata.

En `sitio/src/visor/mapa.ts:67`, movimiento reducido llama a `setView(..., { animate: false })`. El listener `once('moveend', terminar)` se registra después, en la línea 70.

Leaflet 1.9.4 puede completar ese movimiento durante la propia llamada. Su manejador general encuentra `vueloEnCurso === true` y omite la actualización; el listener específico todavía no existe. El cierre queda esperando el temporizador de 1.200 ms.

La comprobación aislada con la función de la candidata produjo:

- Después del `setView` síncrono: cero solicitudes de actualización y un listener pendiente.
- Al ejecutar el temporizador de 1.200 ms: una solicitud; el listener continúa registrado.

El registro tardío y el temporizador ya existían. El arreglo nuevo mejora el cierre animado, pero conserva este caso incompleto. Al cambiar de zona con movimiento reducido, la lista puede quedar ordenada respecto del centro anterior hasta ese cierre tardío.

Corrección propuesta: instalar la espera antes de iniciar el movimiento y limpiar listener y temporizador al finalizar. Los movimientos sustituidos deben dejar de intervenir en el cierre del vigente.

Prueba exacta:

1. Activar movimiento reducido.
2. Cambiar de zona mediante la interfaz.
3. Comprobar la lista respecto del destino sin esperar 1.200 ms.
4. Encadenar dos cambios y comprobar que un cierre antiguo no produce otra actualización.

El código instalado de Leaflet, `setView` y `_moveEnd`, respalda la secuencia; la API documenta el comportamiento sin animación. [Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#map-setview).

### N9. El aviso de altura detecta cambios de estado, pero omite cambios geométricos

Prioridad: completar junto al arreglo de la hoja.

`hoja.ts:83` solo avisa cuando `antes !== nombre`. Sin embargo, `reacomodar()`, en la línea 93, vuelve a llamar a `ponerHoja(estado.hoja)` cuando cambia el viewport.

La hoja puede seguir asomada y pasar a otra altura. En ese caso cambia `alturaTapada()` y, por tanto, `centroVisible()`, pero no se pide actualizar la lista. Un cambio exclusivo de `visualViewport` tampoco garantiza un `moveend` de Leaflet que lo compense.

La comprobación aislada conservó el estado `asomada`, cambió su altura simulada de 240 a 320 px y obtuvo cero avisos. Esto demuestra la omisión del callback; falta reproducir su efecto completo en navegador.

Corrección propuesta: solicitar la actualización también al reacomodar una hoja visible por cambio del viewport. `pedirFaltan()` ya agrupa solicitudes y protege el foco.

Prueba exacta: cambiar `visualViewport.height` conservando dimensiones del mapa y estado de hoja, sin emitir `moveend`; exigir la lista correspondiente al nuevo centro visible.

### N10. Las pruebas de tandas dependen de un orden de inicialización no garantizado

Prioridad: corregir antes de usar esas pruebas como comprobación estable en CI.

El `beforeEach` instala un `addInitScript` que define `window.L` (`fluidez.spec.ts:38`). `tandasChicas()` instala otro que obtiene ese descriptor y lo envuelve (`fluidez.spec.ts:320`).

Playwright no garantiza el orden de evaluación de múltiples scripts de inicialización. [Referencia oficial de `addInitScript`](https://playwright.dev/docs/api/class-page#page-add-init-script).

Comprobé ambos órdenes con los callbacks reales y un Leaflet simulado:

| Orden de ejecución | Resultado |
|---|---|
| Gancho general, después tandas | `chunkInterval: 2` |
| Tandas, después gancho general | Se pierde la instrumentación de tandas |

Es un defecto de las pruebas: el segundo orden reemplaza el descriptor y puede terminar esperando avisos que nunca se registrarán. Las repeticiones aprobadas demuestran el orden observado en esas ejecuciones.

Corrección propuesta: instalar ambos comportamientos en un único script de inicialización configurable. Conservar la exigencia de observar una tanda intermedia para evitar una prueba vacía.

## Estado

Mantendría este orden antes de integrar la candidata:

1. Corregir N8 y completar N9 con pruebas deterministas.
2. Unificar el gancho de inicialización de N10.
3. Completar N3 con igualdad de ids y N4 con una referencia independiente y fallo explícito por falta de estabilización.
4. Ejecutar las suites y la CI sobre la revisión resultante.

P3 puede mantener su integración independiente. P2, P5 y el resto de N5 continúan como validaciones pendientes; no hay motivo para volver a discutir el radio elegido ni exigir nuevamente una aprobación por el redondeo móvil.

R-02 PASS: redacción sin rayas largas ni énfasis artificial.  
R-17/R-36/C-5 PASS: resultados existentes recalculados; comprobaciones aisladas e inferencias identificadas.  
R-35 PASS para esta revisión: no se atribuyen ejecuciones de navegador, compilación o suites.

Quedan abiertos: P2 (protocolo de cobertura móvil), P5 (teléfono real), N3 (pertenencia completa), N4 (referencia y estabilización), N5 (validación restante), N8 (cierre síncrono), N9 (altura efectiva) y N10 (inicialización de pruebas).