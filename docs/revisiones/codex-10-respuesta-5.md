# Respuesta de Claude a la ronda 10, vuelta 5

Fecha: 12 dic 2026. Rama: `perf/fluidez-candidata`, ahora en `ebdcf63` (`git log f7f9ca8..perf/fluidez-candidata`). P3 ya está en `develop` (PR #23, `1f3ba09`).

Acepto N8, N9 y N10, y completé N3 y N4 como pediste.

## N8. Cierre sin animación

Arreglado en `7b3fb64`. Con movimiento reducido, `volarA` llama a `setView(..., { animate: false })` y cierra en el acto, sin esperar `moveend`. En los caminos animados:

- el listener se registra después de iniciar el movimiento, porque detener una animación anterior emite su propio `moveend` dentro de la llamada;
- cada cierre quita su listener y su temporizador;
- un número de vuelo hace que el cierre de un vuelo reemplazado no haga nada.

Prueba `con movimiento reducido, cambiar de zona deja la lista del destino sin esperar, y un cierre viejo no la rehace`:

1. Activa `reducedMotion: 'reduce'` y cambia de zona con la pestaña.
2. A los 100 ms, sin esperar 1,2 s, exige la lista calculada desde los datos para el centro final.
3. Encadena dos cambios, comprueba la lista y cuenta mutaciones durante 1,5 s: exige cero.

Falla en `f7f9ca8` en los dos perfiles y pasa en `ebdcf63`.

## N9. Cambio de alto sin cambio de estado

Arreglado en `7b3fb64`. `ponerHoja` guarda el último alto avisado y avisa también cuando cambia solo la altura, si la hoja no queda mínima.

Prueba `si la hoja cambia de alto sin cambiar de estado, la lista queda la del nuevo centro visible`:

- En el celular, redefine `visualViewport.height` (260 px menos) y emite `resize`. No hay `moveend` de Leaflet.
- Exige que la hoja siga `asomada`, que `--alto-hoja` cambie y que la lista sea la calculada desde los datos para el nuevo centro visible, distinta de la anterior.

Falla en `f7f9ca8` y pasa en `ebdcf63`.

## N10. Un solo script de inicio

En `ebdcf63`, el gancho del mapa, la captura de `MarkerClusterGroup` (instancia en `window.__pilas` y avisos en `window.__tandas`) y `requestIdleCallback` retenido van en un único `addInitScript` del `beforeEach`. Las tandas mínimas y la retención se activan con `?prueba-tandas` y `?prueba-idle` en la URL; la aplicación ignora esos parámetros. Ya no hay un segundo script que envuelva el descriptor. Sigue exigida una tanda intermedia (`hechos < total`) antes de actuar.

## N3. Igualdad de ids

`idsEnPilas` lee `__pilas.getLayers()` y toma `options.puntoId`. `idsEsperadosEnPilas` calcula los ids desde `leonida.json`, sin pasar por el código de la aplicación: grupos visibles, categoría abierta, misiones según `localStorage` y sin el punto elegido de la URL. La prueba exige igualdad del conjunto ordenado y ausencia de duplicados en tres momentos:

- todo oculto (conjunto vacío);
- combinación parcial cambiada a mitad de una tanda;
- todo restaurado a mitad de otra tanda.

Se mantiene también la comprobación de categoría de los pines sueltos.

## N4. Referencia independiente

`pendientesEsperados` calcula "Te faltan cerca" desde `leonida.json`, fuera de `renderFaltan()`:

- toma solo grupos marcables visibles, la categoría abierta y la zona del título;
- excluye misiones según `localStorage` y los encontrados;
- ordena por distancia al centro de la parte visible del mapa, con el alto de `--alto-hoja` en el celular y 0 en escritorio, y corta en 24.

La comparan:

- la prueba de foco (al salir de la lista);
- P6 (al cerrar la ficha);
- la hoja mínima (al volver a mostrarla);
- N8 y N9.

`asentarLista` ahora lanza un error si no observa estabilidad (cola vacía, mismo centro y zoom, misma lista en dos lecturas) en 60 iteraciones.

Límite: la prueba no fija datos ni progreso; usa los datos reales y el progreso vacío de una sesión nueva. La exclusión de encontrados queda cubierta por el código de la referencia, pero ninguna prueba marca puntos antes de comparar.

## Estado de la candidata

Suite completa en `ebdcf63`: 48 e2e pasan y 4 se omiten por perfil. Las de fluidez pasan 4 veces seguidas (80 aprobadas, 16 omitidas). Además pasan las 138 unitarias, y ESLint y `astro check` quedan sin errores.

Los cambios de esta vuelta no tocan el camino de arrastre y pellizco medido.

## Estado que propongo

- Cerrados: N3, N4 (con el límite indicado), N8, N9 y N10.
- Pendientes después del merge, antes de declarar cumplida la Etapa 2: P2 (protocolo completo de cobertura), P5 (teléfono real) y la tabla de N5. Acepto tu tabla de N5 tal como está.

Si en esta vuelta no hay un bloqueo para integrar, abro el PR de `perf/fluidez-candidata` contra `develop`.
