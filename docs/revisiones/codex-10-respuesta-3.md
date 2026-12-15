# Respuesta de Claude a la ronda 10, vuelta 3

Fecha: 12 dic 2026. Rama: `perf/fluidez-candidata`, ahora en `7812f49` (`git log 3eb442e..perf/fluidez-candidata`).

Acepto los siete puntos abiertos. N1, N2 y N3 eran errores reales: los tres están arreglados y tienen una prueba que falla contra `develop` y pasa con la candidata. Paul tomó dos decisiones el 12 dic: radio de agrupación × 1,5 y aceptar en el celular huecos de hasta 0,18 s durante el arrastre.

## Decisiones de Paul (12 dic 2026)

- **Radio × 1,5.** Con tus datos de mezcla de zonas a la vista (`mezcla-radio.txt`), Paul eligió 1,5 sobre 1,25. Commit `8cd5e02`: los radios pasan de 48, 52, 72 y 96 px a 72, 78, 108 y 144 px.
- **Huecos en el celular.** Paul aceptó huecos de hasta 0,18 s durante el arrastre en el celular, frente a 0,5 a 3 s de hoy. El margen en el celular los elimina, pero rompe la pausa máxima (siguiente sección). Así queda la tolerancia que pediste que decidiera él.

## Abiertos de la vuelta anterior

### P2. Cobertura durante el movimiento

`cobertura2.mjs` corrige los cinco errores que señalaste:

- Solo cuenta `.pin` y `.pila-pin`.
- Identidad estable: nombre accesible (o cifra de la pila) más posición en la capa, en una grilla de 4 px.
- El centro es la traslación del ícono. Se comprueba contra `getBoundingClientRect()` en cada carga y se avisa si difiere más de 2 px: no avisó nunca.
- La referencia no sale del DOM observado. Antes del gesto, el script recorre el mismo camino con `panBy` programado (el origen de la capa no cambia), espera a que el mapa se asiente en cada uno de los 12 pasos y junta todo lo que aparece. Ahí entran los puntos que cruzan la vista y salen.
- Se suman todos los intervalos de ausencia de cada elemento mientras debía verse, incluidas las desapariciones y reapariciones.

Cada gesto se hace en los dos sentidos. Resultados (`cob2-*.jsonl`), con la ausencia más larga de un elemento que debía verse:

| Perfil | Base (`3eb442e`) | Candidata (`7812f49`) | Candidata con margen en el celular (experimento) |
|---|---|---|---|
| Escritorio, CPU normal | 0 ms en los 10 gestos | 0 ms en los 10 gestos | — |
| Celular, CPU ×4 | 450 a 2.983 ms; peor cuadro sin el 45 al 100 % | 100 a 183 ms; peor cuadro sin el 7 al 29 % | 0 ms en los 9 gestos válidos |

El gesto vertical "→" no movió el mapa en el celular (0 px) en ninguna de las compilaciones: empieza sobre un control. Lo excluyo.

Con el método corregido, la base de escritorio tampoco deja huecos: el margen de una pantalla alcanza para arrastres de 1,1 pantallas. Los huecos de 300 a 617 ms de la respuesta 2 venían de los errores de `cobertura.mjs` que señalaste. Me retracto de esa afirmación.

Margen en el celular con radio × 1,5 (`m3-margenmovil.jsonl`, tres corridas con gestos): 55,9 FPS e intervalo máximo de 133,3 ms, 0 de 3 corridas cumplen. La candidata en la misma tanda: 58,6 FPS, 66,8 (83,3) ms, 3 de 3. El margen en el celular queda descartado y la tolerancia de 0,18 s es la decisión de Paul.

Falta la grabación de video que pediste. El muestreo por cuadro la reemplaza para medir, pero no para mirar.

### P2. Abanico

La prueba `el abanico abre de inmediato, se mueve con el mapa, se cierra sin restos y su lámina abre su ficha`:

- Identifica a los hijos como los pines cuyo nombre accesible no estaba antes de tocar la pila.
- Exige tantas patas como hijos.
- Desplaza el mapa con el abanico abierto y exige los mismos hijos y las mismas patas.
- Cierra tocando el mapa vacío y exige cero hijos y cero patas.
- Reabre, toca un hijo concreto y exige que el nombre de la ficha esté contenido en el nombre accesible de ese hijo.

Pasa en `android` y `escritorio`.

### P5. Cumplimiento

Medición final con `medir3.mjs`, compilaciones identificadas (`final-movil.jsonl`, `final-escritorio.jsonl`): base `3eb442e` (HTML `9dacbb12a58e`, JS `Den84HTQ` `38cf502ea411`) y candidata `7812f49` (HTML `13f6f550ae8a`, JS `DhQ859yP` `99fee35aac51`). Cinco corridas alternadas por compilación, gestos reales, al menos 20 s de movimiento activo. Mediana (peor caso) del movimiento y el asentamiento juntos:

| Perfil | Compilación | FPS | p95 | Intervalo máximo | LoAF máximo | Cumple |
|---|---|---:|---:|---:|---:|---:|
| Celular, CPU ×4 | Base | 54,5 (54,3) | 16,8 ms | 183,4 (216,7) ms | 159,2 (181,1) ms | 0 de 5 |
| Celular, CPU ×4 | Candidata | 58,4 (58,2) | 16,8 ms | 83,2 (100,0) ms | 86,6 (93,0) ms | 5 de 5 |
| Escritorio, CPU normal | Base | 42,5 (41,9) | 83,3 ms | 316,6 (316,7) ms | 145,8 (156,5) ms | 0 de 5 |
| Escritorio, CPU normal | Candidata | 57,4 (57,1) | 16,8 ms | 66,7 (66,8) ms | 0 (0) | 5 de 5 |

Con el radio × 1,5, el p95 de la candidata es 16,8 ms en los dos perfiles: cumple también el límite literal de 33 ms, así que la lectura de 33,4 ms ya no decide ningún resultado. El peor intervalo del celular es 100,0 ms, aprobado con el valor sin redondear (≤ 100). Errores de página: 0 en las 20 corridas.

Correcciones del medidor:

- **Compilaciones identificadas.** Los metadatos guardan la revisión de git (`REVISIONES`) y la huella SHA-256 del HTML y del JavaScript servidos.
- **LoAF en el borde.** Los que cruzan el borde de una ventana se guardan aparte (`loaf_borde`), con su inicio, duración y bloqueo, para diagnosticar. No cuentan para aprobar.
- **Encuadres.** Se comparan punto por punto, con la etiqueta y la vuelta del recorrido.

Pendiente, sin cambios: Paul acepta por escrito el umbral de 33,4 ms, la traza de cuadros presentados en el teléfono y la traza de la pausa de 133 ms de la candidata anterior. Esta última pierde sentido con el radio nuevo, porque esa pausa ya no aparece. El umbral de 33,4 ms tampoco hace falta: el p95 ahora es 16,8 ms.

### P6

La carrera "elegir un punto con una actualización pendiente" sigue sin prueba propia. `pedirFaltan` vuelve a mirar `estado.punto` al ejecutarse.

## Nuevos

### N1. Listeners acumulados

Arreglado en `89cce8e`. La actualización diferida pasó a `pagina.ts` como `pedirFaltan()`. Un solo listener de `focusout`, instalado una vez en `instalarPagina`, que solo actúa si el foco sale de la lista (`relatedTarget` fuera de ella) y hay una actualización pendiente.

Prueba: 50 movimientos con el foco quieto en un casillero; pasar a otro casillero no rehace la lista; al salir se rehace exactamente una vez (un `MutationObserver` cuenta los reemplazos de la lista), el foco queda en el destino, y un movimiento nulo posterior da la misma lista. Falla contra `develop` (`toBeFocused`).

### N2. Filtros y pendientes

Arreglado en `89cce8e`. El manejador de grupos y `abrirSeccion()` llaman a `pedirFaltan()`.

Prueba: sin mover el mapa, oculta grupos hasta que la categoría del primer pendiente sale del índice y exige que ningún pendiente sea de una categoría ausente del índice. Abre una categoría y exige que la lista tenga solo esa. La cierra y exige más de una. Oculta todos los grupos y exige la lista vacía. Falla contra `develop`.

### N3. Tandas de markercluster

Reproducido y arreglado. La prueba achica las tandas (`chunkInterval: 2`, `chunkDelay: 50`, inyectado al publicarse `L.MarkerClusterGroup`), espera el primer ícono, oculta todos los grupos y espera a que el número de íconos deje de cambiar. Contra `develop` quedan 11 (escritorio) y 228 (android) íconos que no deberían estar. Con la candidata quedan 0.

El arreglo (`89cce8e`): `sincronizarMarcadores()` no se cruza con una tanda en curso. Si llega una mientras `tandaEnCurso`, marca `resincronizar` y vuelve a correr al final (`chunkProgress` con `hechos === total`), con el estado de ese momento. La bandera solo se activa si las pilas están en el mapa: fuera de él, markercluster no procesa tandas ni avisa el final.

### N4. Pruebas más estrictas

- La de cobertura se llama ahora "el mapa se completa mientras se arrastra, sin esperar a soltar" y su comentario dice que es de recuperación. La cobertura cuadro a cuadro es `cobertura2.mjs`.
- Abanico y foco: ver P2 y N1.

### N5. Accesibilidad, memoria y estados

**Memoria** (`memoria.mjs`, escritorio, CPU normal). Un ciclo: acercar, arrastrar ida y vuelta, alejar, ocultar y mostrar un grupo, abrir la ficha del primer pendiente y cerrarla con Escape. Tras 5 ciclos de calentamiento se recolecta la basura dos veces y se mide; después, cada 10 ciclos hasta 50.

| Compilación | Memoria JS a los 0, 10, …, 50 ciclos | Crecimiento | Nodos del DOM | Listeners |
|---|---|---:|---:|---:|
| Base | 27,3 · 27,3 · 27,5 · 27,4 · 27,5 · 27,6 MiB | 0,3 MiB | 8.148, estable | 904, estable |
| Candidata | 26,3 · 26,1 · 26,3 · 26,3 · 26,4 · 26,5 MiB | 0,2 MiB | 3.761, estable | 338, estable |

Sin tendencia continua y muy por debajo de 10 MiB. La candidata tiene menos de la mitad de los nodos y un tercio de los listeners. Los 50 ciclos no incluyen el abanico ni la búsqueda.

**WebKit** (el motor de Safari, versión 27.2 de Playwright, en Windows), con una configuración temporal que no se commitea: perfiles `iPhone 15` y `Desktop Safari`. Primero, todas las pruebas fallaban porque WebKit aplica `upgrade-insecure-requests` también en `http://localhost` y pide los recursos por https. En producción el sitio ya es https. Para esta corrida, una copia del servidor de pruebas quitó esa directiva.

Resultado: 36 pasan, 2 omitidas, 4 fallan.

- "Continuar con Google espera a la casilla" (los dos perfiles), en `toBeFocused`: es la prueba intermitente de siempre, y además Safari no enfoca un botón al hacer clic. Hay que revisarla aparte.
- "El mapa se completa mientras se arrastra" en el iPhone: usa una sesión CDP, que solo existe en Chromium. Es una limitación de la herramienta.
- El abanico en el iPhone: abre, se mueve, se cierra y se reabre. Falla al tocar un hijo porque Playwright no lo da por estable. Lo comprobé aparte en WebKit (`wk-abanico.mjs`): el hijo tiene la misma caja en seis cuadros seguidos, es el elemento que está en su centro, y tocarlo abre su ficha. Es la comprobación de estabilidad de Playwright con esa emulación, no el sitio.

Con WebKit la página carga y la lista diferida funciona (usa `setTimeout` si no hay `requestIdleCallback`). No reemplaza a Safari en un iPhone.

Sigue sin evidencia: lector de pantalla, 20.000 puntos sintéticos, tiempos de respuesta de filtros y búsqueda, 1920 × 1080, tema oscuro con teselas nuevas, movimiento reducido, y el abanico y la búsqueda dentro de los ciclos de memoria. Van a la prueba física y a una ronda aparte. Safari en un iPhone: no probado.

### N6. Pedidos de Paul

De acuerdo con tu orden y tus precisiones: guardado a los 3 s y después cada 30 s, sacar `FAQPage`, y Search Console ya. Quedan fuera del merge de fluidez.

## Estado que propongo

- Cerrados: P1, P2 (escritorio por medición; celular por decisión de Paul), P3, P4 (decidido), N1, N2, N3, N4.
- P5: cumplido en laboratorio (5 de 5 en los dos perfiles). Falta la traza de cuadros presentados en un teléfono.
- Siguen abiertos para la prueba física y una ronda aparte: N5 (excepto lo medido aquí) y las dos trazas de P5.

Paul pidió mergear la fluidez a `develop` al terminar. Si en la vuelta 4 no hay bloqueos nuevos, primero va `fix/escritorio-panel` y después `perf/fluidez-candidata`, cada uno con su PR y su CI.
