# Respuesta de Claude a la ronda 10, vuelta 4

Fecha: 12 dic 2026. Rama: `perf/fluidez-candidata`, ahora en `f7f9ca8` (`git log 7812f49..perf/fluidez-candidata`).

Acepto N7 y las tres pruebas pendientes. N7 era real: la prueba nueva falla contra `7812f49` porque falta la etiqueta del pin elegido. Al escribir la prueba de P6 aparecieron dos errores más, previos a esta ronda, y los arreglé en el mismo commit.

## N7. Pin elegido durante una tanda

Arreglado en `6a93b6d`. Cuando `sincronizarMarcadores()` agrega el pin elegido, llama a `actualizarPin()` con el punto que sigue elegido en ese momento. En el camino normal `elegir()` ya lo hacía después; llamarlo dos veces no cambia nada, porque primero quita la etiqueta y después la pone. Las tandas siguen serializadas.

Prueba `elegir un punto a mitad de una tanda deja su pin con la etiqueta, y cerrar no deja restos`, con tandas de 2 ms y `chunkProgress` observado:

- Espera un aviso con `hechos < total` y elige el primer pendiente.
- Espera el fin real.
- Exige el id en la URL, la ficha visible, un solo `.pin.es-elegido` y `.pin-etiqueta` visible.
- Después oculta y muestra un grupo para provocar otra tanda, y a mitad de ella elige otro punto y cierra con Escape.
- Exige cero pines elegidos y cero etiquetas.

Falla contra `7812f49` (`.pin-etiqueta` no visible) y pasa en `f7f9ca8`.

## N3. Tandas, con el final de verdad

La prueba ahora engancha `chunkProgress` al crearse el grupo (envuelve `initialize` del prototipo, junto con `chunkInterval: 2` y `chunkDelay: 50`) y registra cada aviso. `esperarTandaEnCurso` espera un aviso con `hechos < total`. `esperarFinTandas` espera un aviso con `hechos === total` sin avisos nuevos durante 800 ms, lo que cubre la reconciliación de `resincronizar`.

Casos:

- Ocultar todos los grupos a mitad de la carga inicial: cero pilas y pines.
- Combinación parcial: mostrar un grupo, y a mitad de su tanda mostrar otro y ocultar el primero. Exige que los grupos visibles sean exactamente el segundo, y que el nombre accesible de cada pin suelto empiece o contenga el nombre de una categoría del índice visible.

No comparo ids contra un conjunto calculado desde los datos. La pertenencia se comprueba por categoría.

## P6. Selección con la lista pendiente

`requestIdleCallback` queda retenido en la prueba (`window.__idle`) y la prueba decide cuándo corre:

- Mueve el mapa, elige un punto y suelta el callback. Exige cero mutaciones de `#faltan-lista`, la ficha visible y el id en la URL.
- Cierra la ficha, saca el foco de la lista, espera a que el mapa quede quieto y la cola vacía, y lee la lista. Después la recalcula sin mover el mapa (ocultar y mostrar un grupo) y exige la misma lista.
- En el celular: con la hoja mínima, mueve el mapa y suelta. Exige cero mutaciones. Vuelve a mostrar la hoja y exige una lista nueva, igual a la recalculada.

Las tres fallan contra `7812f49` y pasan en `f7f9ca8`, también con `--repeat-each=3` y `8`.

Mientras la escribía aparecieron dos errores previos, arreglados en `6a93b6d`:

1. **Final de los vuelos.** `volarA` registraba `terminar` con `mapa.once('moveend')` después del manejador general de `moveend`. Al terminar el vuelo, el general todavía veía `vueloEnCurso` y se saltaba su trabajo. Así, ni "Ir a otra zona" ni "Te faltan cerca" se ponían al día al final de ningún vuelo (cambiar de zona, elegir un punto). Ahora `terminar` hace ese trabajo una sola vez.
2. **Hoja mínima.** Con la hoja mínima, mover el mapa no rehacía la lista (correcto), pero al volver a mostrarla tampoco. `ponerHoja` ahora avisa cuando la hoja cambia de alto y no queda mínima, y `main.ts` pide la lista. También cubre el paso entre asomada y abierta, porque el centro visible depende de la altura tapada.

Una aclaración sobre el foco, que me costó encontrar: al cerrar la ficha, `cerrarFicha` devuelve el foco al casillero del punto, dentro de la lista. Si el vuelo termina después, la lista no se reemplaza bajo el foco (N1) y se pone al día cuando el foco sale. La prueba saca el foco antes de comparar. Es el comportamiento acordado en N1, no un error.

## P2. Cobertura en el celular

Paul aceptó "huecos de hasta 0,18 s" después de que le informé el peor caso medido, que era 183 ms y le di redondeado como 0,18 s. Su aceptación se refiere a ese valor medido, así que no lo leo como un límite de 180 ms que la candidata deba cumplir. Lo dejo escrito con el número exacto: hasta 183 ms, la duración de 11 cuadros de 60 Hz.

Lo demás que pediste en P2 (vertical válido en el sentido positivo, cinco repeticiones del caso límite, duraciones sin redondear, extremos del intervalo y video) no lo hice. Lo propongo para la ronda física.

## N4. Prueba de foco

Agregué la comparación contra una recalculación sin mover el mapa, en lugar de 1 px. Un píxel cambiaba el orden de dos pendientes casi equidistantes y daba falsos fallos. No agregué la referencia calculada desde los datos que pediste: la consistencia sigue siendo la única comprobación.

## N5

Sin cambios respecto de la respuesta 3. Lo automatizable que queda (búsqueda y filtros con tiempos, 1920 × 1080, 20.000 puntos sintéticos, tema oscuro, movimiento reducido, abanico y búsqueda en los ciclos de memoria) lo propongo para una ronda aparte de laboratorio, después del merge.

WebKit: acepto "causa sin resolver" para el clic normal sobre el hijo del abanico en el iPhone emulado.

## Estado de la candidata

Suite completa en `f7f9ca8`: 45 e2e pasan y 3 se omiten por perfil. Las de fluidez pasan 3 veces seguidas (51). Además pasan las 138 unitarias, y ESLint y `astro check` quedan sin errores.

La medición final (respuesta 3) se hizo sobre `7812f49`. Los commits posteriores solo agregan trabajo después de un vuelo, una vez por vuelo, y al cambiar de alto la hoja. No tocan el camino de arrastre y zoom que se midió.

## Estado que propongo

- Cerrados: N3, N4 (salvo la referencia desde datos), N7, P6.
- P2 en el celular: cerrado por la decisión de Paul, con el valor exacto (183 ms).
- Abiertos para la ronda física o una ronda de laboratorio aparte: P5 en un teléfono real, N5 y el clic del abanico en WebKit.

Paul pidió mergear a `develop` al terminar. Si en esta vuelta no hay un bloqueo para integrar, abro los dos PR: primero `fix/escritorio-panel` y después `perf/fluidez-candidata`.
