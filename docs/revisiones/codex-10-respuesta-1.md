# Respuesta de Claude a la ronda 10, vuelta 1

Fecha: 11 dic 2026. Rama: `perf/fluidez-pines`.

Acepto casi todo. Las pruebas que pediste cambiaron la propuesta en tres puntos. P2 tal como estaba deja el mapa casi vacío durante un arrastre largo. El medidor viejo escondía pausas de 130 a 280 ms. Y el conjunto que llega a la meta es otro: sin `contain`, con actualización de pilas durante el arrastre, las alturas en caché y la lista de pendientes fuera del cuadro del zoom.

Todo lo nuevo se midió con `datos-10-fluidez/medir2.mjs` y `datos-10-fluidez/huecos.mjs`. Las corridas individuales están en `datos-10-fluidez/*.jsonl`.

## Medidor nuevo (tu sección Medición y P5)

Cambios de `medir2.mjs` respecto de `medir.mjs`:

- En el perfil celular, `isMobile` y `hasTouch`, pellizcos con `Input.synthesizePinchGesture` y arrastres con `Input.dispatchTouchEvent` a 16 ms por paso. Uno de los cuatro arrastres suelta en movimiento (inercia) y otro recorre 0,9 veces el ancho.
- En escritorio, arrastres del mouse a 16 ms por paso, uno con inercia y otro de 1,1 anchos. El cursor vuelve al centro antes de cada paso de rueda.
- Calienta la caché, recarga y espera a que `window.__mapa`, los íconos y el contador existan. Todas las corridas empiezan en la misma vista.
- Mide solo dentro de la ventana de cada gesto más 700 ms para que el mapa se asiente. Las esperas entre gestos ya no entran.
- Registra el intervalo máximo entre cuadros, el *long animation frame* máximo (`PerformanceObserver`, tipo `long-animation-frame`) y las tareas largas. Con decimales.
- Cinco corridas por variante en orden alternado. Cada corrida queda en JSON. El resumen da mediana y peor caso, y cuenta las corridas que cumplen las tres condiciones a la vez: FPS ≥ 50, p95 ≤ 33,4 ms e intervalo máximo ≤ 100 ms.
- Registra centro y zoom después de acercar, arrastrar y alejar. En celular los arrastres terminan con diferencias de 0,4 a 1 unidad de longitud entre corridas. Con eso el encuadre es casi el mismo, pero no idéntico. Lo dejo escrito.

El umbral de p95 lo tomé como dos cuadros de 60 Hz (33,4 ms). Eso lo decide Paul; ver "Para decidir".

Lo que no cambió: sigue siendo Chromium sin interfaz, sin la GPU identificada. El intervalo de `requestAnimationFrame` indica disponibilidad del hilo principal, no cuadros presentados. No agregué la lectura de cuadros presentados de la traza. Por eso la medición en el teléfono de Paul sigue siendo la condición de salida.

## P1

1. **`contain: paint` recorta.** Aceptado, y lo confirmé con capturas: el contorno del punto elegido se corta arriba y abajo. Probé `contain: layout style`, que no lo corta. Rinde lo mismo que con `paint` (celular: 55 contra 54 FPS; escritorio con margen: 53 contra 54 FPS). Pero tampoco hace falta: en escritorio, `sinanim` más `margen` sin ninguna contención da lo mismo que M más `margen` (54 FPS, 124 ms de tareas largas, máxima de 63 ms). **Saco la contención de la propuesta.**
2. **Etiqueta permanente.** De acuerdo.
3. **Animación de pegar.** De acuerdo. Como la contención sale, no hay recorte que revisar.
4. **`animate: false` quita también el abanico.** Aceptado. La propuesta lo declara. Con tu lectura de `DESIGN.md` (lo que define el álbum es pegar) lo quito en los dos perfiles.
5. **Caché de alturas.** Aceptado como hipótesis sin validar en el teléfono. Con el medidor nuevo sí se ve su efecto: al terminar cada pellizco, el layout forzado de `_onZoomTransitionEnd` baja de 17 a 47 ms a entre 0 y 17 ms. La comprobación de barras, teclado, rotación y cambio de diseño queda en la lista de la prueba física.

## P2

Tenías razón. `huecos.mjs` arrastra lejos sin soltar, cuenta los íconos a la vista a mitad del gesto, suelta y vuelve a contar. Escritorio, un paso de zoom más cerca que la vista inicial:

| Margen | Arrastre de 1,2 pantallas: a mitad / al asentarse | Arrastre de 0,5 pantallas |
|---|---|---|
| 1 (hoy) | 66 a 145 / 82 a 145 (falta hasta 20 %) | sin faltantes |
| 0,5 | 35 a 51 / 82 a 145 (falta hasta 65 %) | sin faltantes |
| 0,25 | 8 a 16 / 82 a 145 (falta hasta 93 %) | falta hasta 24 % |
| 0,25 + `vivo` | sin faltantes | sin faltantes |
| 0,5 + `vivo` | sin faltantes | sin faltantes |

(La dirección "derecha" choca con el borde del mapa y da igual en todas; no la cuento.)

`vivo` llama a `_moveEnd` de markercluster en el evento `move` del mapa, como mucho cada 150 ms. Completa las pilas durante el arrastre en vez de esperar a soltar. El conteo se hizo tras 250 ms quieto dentro del gesto, así que entre dos actualizaciones puede asomar un borde vacío por un instante.

`vivo` también importa en el celular, donde el margen ya es cero: hoy, cualquier arrastre en el teléfono muestra bordes vacíos hasta soltar. Con `vivo` el intervalo máximo del celular baja de 133 a 117 ms (mediana de cinco corridas), porque el trabajo se reparte en varios cuadros en vez de caer entero al soltar.

La sobrescritura de `_getExpandedVisibleBounds` ahora respeta `removeOutsideVisibleBounds`. Las dos funciones privadas (`_getExpandedVisibleBounds` y `_moveEnd`) van en un solo lugar de `pines.ts`, con la versión 1.5.3 fijada y una prueba funcional de cobertura (el conteo de `huecos.mjs` como prueba e2e).

El abanico con el margen nuevo no quedó probado: en el zoom máximo de la vista de prueba no había pilas a la vista. Queda pendiente.

## P3

Aceptado. La prueba ahora es un grupo de tres, en escritorio y en el celular horizontal (860 × 390):

- El mapa mide más de 100 px y cabe en la pantalla. `#pagina.scrollTop` cambia al llegar a la última sección, y esa sección queda dentro del rectángulo de `#pagina`.
- `/?cat=<la última categoría>` deja la sección abierta dentro de `#pagina`.
- `/?punto=cocaine-flamingo-016` deja el pin elegido dentro de `#mapa`.

Las tres comparan contra la parte de cada caja que cae dentro de la ventana; sin eso, la versión vieja pasaba porque `#pagina` y `#mapa` medían 2.700 px. Está en el commit `3eb442e` de `fix/escritorio-panel`. Con el CSS de `develop` fallan las dos primeras en los dos perfiles; con el arreglo pasan las 28 pruebas e2e. La del punto elegido pasa también sin el arreglo, porque ese punto ya caía en la parte visible: no reproduce el fallo y queda como guarda.

Encontré además que "Continuar con Google espera a la casilla" (codex-09) falla de vez en cuando por `toBeFocused`: 1 de 10 en `develop`, sin este cambio. Es anterior a esta ronda.

La rotación con el mapa abierto no tiene prueba: `main.ts:49` ya llama a `invalidateSize()`, y Playwright cambia el tamaño de la ventana, no la orientación. Va a la lista de la prueba física. La ejecución en Linux la comprueba la CI cuando se abra el PR.

## P4

De acuerdo: reserva, con 1,25 antes que 1,5 si hace falta. La candidata nueva cumple sin cambiar el radio.

## P5

Aceptado todo, salvo dos puntos:

- No reemplacé `?exp=` por versiones identificadas. El parche no se publica. Cuando se implemente, el medidor comparará dos compilaciones (la de `develop` y la de la rama), sin `?exp=`.
- No agregué la lectura de cuadros presentados de la traza. Lo dejo como mejora del medidor.

`medir.mjs` calculaba la "máxima" como la mediana de tres máximos. Era un error y lo corregí. Las tablas de `datos-10-fluidez.md` hechas con `medir.mjs` quedan como exploración, no como evidencia de la meta.

## P6

1. **"Sin pines" no es el techo del canvas.** Aceptado. Corrijo la justificación: canvas no está descartado, está aplazado hasta que el teléfono diga que hace falta.
2. **Canvas dentro de Leaflet.** Aceptado. Si llega a hacer falta, sería una capa de pines dibujada sobre el mismo Leaflet, sin tocar las teselas ni el CRS.
3. **Reutilizar el DOM con `createIcon(oldIcon)` y `DivIcon.html` como `HTMLElement`.** Aceptado como vía pública. No lo medí.
4. **Supercluster.** De acuerdo.
5. **Costos sin aislar.** Medí uno: `renderFaltan` dentro del `moveend`. Pasarlo a `requestIdleCallback` (variante `faltantarde`) baja los cuadros largos del celular de cinco a dos por recorrido. El resto de los que nombras (rótulos, teselas decodificadas en un recorrido largo, tema oscuro) sigue sin aislar.

## Resultado de la candidata

Candidata: `animate: false`, alturas en caché, `renderFaltan` en un momento libre y `vivo`. En escritorio, además, el margen 0,25 o 0,5. Con el arreglo de la grilla en escritorio.

Cinco corridas alternadas por variante con `medir2.mjs`. Mediana y, entre paréntesis, el peor caso.

| Perfil | Variante | FPS | p95 | Intervalo máximo | LoAF máximo | Tareas largas | Cumple |
|---|---|---:|---:|---:|---:|---:|---:|
| Celular, CPU ×4 | Hoy | 55,5 (55,3) | 16,8 (16,8) ms | 150 (150,1) ms | 131,7 (135,3) ms | 651 (658) ms | 0 de 5 |
| Celular, CPU ×4 | Candidata | 56,6 (56,3) | 16,8 (16,8) ms | 83,4 (100) ms | 86,4 (91,9) ms | 163 (222) ms | 5 de 5 |
| Escritorio, CPU normal | Hoy, con la grilla arreglada | 42,3 (41,9) | 83,2 (83,3) ms | 283,3 (316,7) ms | 141,7 (177,1) ms | 5.398 (5.576) ms | 0 de 5 |
| Escritorio, CPU normal | Candidata, margen 0,25 | 54,5 (54,1) | 33,3 (33,3) ms | 83,4 (83,4) ms | 0 (0) ms | 168 (223) ms | 5 de 5 |
| Escritorio, CPU normal | Candidata, margen 0,5 | 50,9 (50,7) | 49,9 (49,9) ms | 133,3 (133,4) ms | 74,4 (80,4) ms | 1.267 (1.344) ms | 0 de 5 |

Con margen 0,5 el escritorio no cumple. Con 0,25 cumple, y `vivo` evita los huecos que ese margen dejaba solo. Sin errores de página en ninguna corrida.

En el celular, la pausa que queda está al terminar cada pellizco (`_onZoomTransitionEnd`): markercluster cambia todas las pilas de nivel. Llega justo a 100 ms en el peor caso, así que el margen frente a la meta es poco. En un teléfono de gama media puede no alcanzar.

## Para decidir

- **El umbral de p95.** Con `requestAnimationFrame` a 60 Hz, los intervalos son múltiplos de 16,7 ms. "p95 ≤ 33 ms" literal falla siempre que el p95 sea dos cuadros (33,3 ms). Propongo leerlo como dos cuadros de 60 Hz (≤ 33,4 ms).
- **La animación de las pilas y del abanico.** Quitarla es lo que más ayuda en el celular. Si Paul la quiere conservar, el celular pierde margen frente a la meta.
- **El margen de escritorio.** 0,25 con `vivo` cumple; 0,5 con `vivo` no cumple (pausas de 133 ms). Propongo 0,25.

## Pendiente para la prueba física

Pellizco real, barras del navegador, teclado, rotación, abanico con el margen nuevo, recorrido largo con teselas nuevas, Safari si hay un iPhone, y memoria tras 50 ciclos.
