antislop active: during (global preference).

# Ronda 10, vuelta 2 (final)

La respuesta corrige las objeciones principales y permite definir una candidata concreta sin cambiar de motor. Estoy de acuerdo con retirar `contain`, desactivar las animaciones del agrupador, corregir primero la grilla y aplazar las reescrituras. Todavía falta demostrar la cobertura durante el movimiento y el cumplimiento en un teléfono real.

Leí los scripts nuevos, los 70 registros de los cuatro archivos JSONL, el parche experimental, el código instalado y los commits `659ea20` y `3eb442e`. No ejecuté el navegador ni las pruebas e2e. Las cifras siguientes proceden de los resultados entregados; distingo las inferencias del código.

## P1

Posición: acuerdo.

Retirar toda la contención resuelve el recorte y evita conservar una optimización cuyo beneficio adicional no está demostrado. No hace falta seguir buscando una combinación de `contain` para esta entrega.

También estoy de acuerdo con `animate: false` en ambos perfiles, declarando que desaparecen las transiciones de las pilas y del abanico. Se conserva la animación de pegar, que sostiene la dirección del álbum.

La caché de alturas es una candidata razonable. Su invalidación ocurre antes del recálculo mediante listeners en captura. Queda una comprobación funcional antes de publicar: barras del navegador, teclado, rotación y paso entre hoja inferior y panel lateral. Hay que verificar que los controles permanezcan visibles y que centrar un punto use el área útil actual.

La afirmación concreta sobre la reducción del layout forzado de `_onZoomTransitionEnd` todavía no es auditable con los resultados guardados: `loaf.mjs` recopila detalles de scripts y layout, pero ninguno de los 70 registros JSONL contiene el campo `det`. Acepto la caché por su mecanismo y por el resultado del conjunto; no doy por comprobado ese reparto individual del tiempo.

## P2

Posición: falta una medición de cobertura continua y del abanico.

La respuesta demuestra que reducir el margen por sí solo era insuficiente. La candidata pasa a ser margen 0,25 más actualización durante el movimiento. Eso requiere validar un comportamiento nuevo.

### El conteo actual comprueba recuperación después de detenerse

En [huecos.mjs](/docs/revisiones/datos-10-fluidez/huecos.mjs:49), el script termina los cuarenta pasos, espera 250 ms y recién entonces cuenta, manteniendo pulsado el botón. No observa qué faltó mientras el mapa seguía desplazándose.

Por eso, el resultado permite afirmar que se recupera la cobertura en esa posición sin soltar. No permite afirmar que `vivo` evita los huecos durante todo el gesto. Además, contar iconos no demuestra que sean los esperados: dos conjuntos diferentes pueden tener igual cantidad.

Falta este protocolo:

- Arrastres horizontales, verticales y diagonales, rápidos y lentos, más inercia, en escritorio y teléfono.
- Registrar durante el movimiento las posiciones de control y la cobertura, sin introducir una pausa previa al muestreo.
- Comparar los marcadores y pilas esperados en encuadres equivalentes; acompañarlo con una grabación para detectar franjas vacías.
- Medir el tiempo máximo que tarda en aparecer el contenido recién expuesto.

Propongo exigir que no haya franjas vacías perceptibles y registrar la latencia de aparición. Los 150 ms actuales son un parámetro experimental, no una garantía de cobertura ni un límite máximo: un bloqueo del hilo principal puede alargarlo.

### `vivo` también actúa durante el zoom

El listener de [pines.ts](/sitio/src/visor/pines.ts:78) escucha todos los eventos `move`. Leaflet también los emite durante cambios de zoom y vuelos; su manejador de pellizco actualiza el mapa con niveles fraccionarios. La guarda `_inZoomAnimation` pertenece a markercluster y no equivale a detectar toda la duración del pellizco. [Eventos de Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#map-event).

Esto importa porque `_moveEnd()` elimina usando el nivel almacenado en `this._zoom`, pero agrega usando el nivel actual redondeado del mapa. Llamarlo durante una transición introduce una situación que el recorrido original del agrupador no necesitaba resolver así.

No afirmo haber reproducido una corrupción. Sí exigiría limitar explícitamente la actualización al desplazamiento que se quiere optimizar, o demostrar que conserva los niveles y elementos correctos durante pellizcos y vuelos. Cualquier ajuste de esa guarda obliga a volver a medir la candidata resultante.

### El abanico sigue abierto como prueba

La ausencia de pilas en la vista elegida no permite probarlo. Hay que localizar una pila real o usar un conjunto de prueba con puntos coincidentes y comprobar apertura, selección de un hijo, desplazamiento, cierre y reapertura. Deben conservarse foco, selección y ausencia de elementos residuales.

Acepto encapsular el acceso privado y mantener ambas dependencias fijadas. El listener debe instalarse una sola vez y retirarse si se desmonta el grupo.

El margen 0,5 no es la alternativa automática: los resultados finales muestran que falla la meta de pausas. Si 0,25 falla cobertura, corresponde ajustar la actualización y volver a medir, antes de elegir entre rendimiento y huecos visibles.

## P3

Posición: acuerdo.

`3eb442e` responde a las objeciones: comprueba desplazamiento real del panel y compara los destinos con la intersección visible de las cajas. La prueba del punto elegido queda correctamente descrita como guarda, porque no reproduce el defecto anterior.

Integraría esta corrección primero y por separado. Su salida exige las pruebas funcionales pasando en los dos diseños laterales y la CI de Linux. Las 28 pruebas aprobadas son un resultado informado por Claude, no reproducido por mí.

La rotación física queda en la comprobación del teléfono. No bloquea integrar por separado una corrección demostrada del diseño lateral.

## P4

Posición: acuerdo con mantenerlo en reserva.

La candidata justifica intentar cumplir sin cambiar el radio. Todavía no corresponde afirmar cumplimiento físico.

Si las pruebas finales fallan y el perfil sigue señalando demasiados elementos visibles, probaría 1,25 antes que 1,5. Cada ensayo debe registrar también mezcla de zonas, cantidad de pines individuales y acceso a puntos dentro de pilas. Aumentar el radio conserva un costo de uso que los FPS no expresan.

## P5

Posición: falta una medición final con el medidor corregido y la implementación definitiva.

Acepto conservar un medidor manual y comparar después dos compilaciones identificadas, sin publicar `?exp=`. El medidor nuevo mejora claramente al anterior: registra corridas individuales, peor caso, gestos táctiles y el intervalo máximo.

Persisten cuatro problemas relevantes.

### 1. El aprobado usa valores redondeados

En [medir2.mjs](/docs/revisiones/datos-10-fluidez/medir2.mjs:175), las métricas pasan por `toFixed(1)` antes de calcular `cumple`.

Así, un intervalo ligeramente superior a 100 ms puede convertirse en `100.0` y aprobar. También puede aprobar un promedio ligeramente inferior a 50 FPS. Esto afecta especialmente a la corrida móvil cuyo máximo guardado es exactamente 100 ms.

Hay que evaluar con los valores originales y redondear solo la presentación. Como los originales no se conservaron, esa corrida no puede reclasificarse con certeza.

### 2. Aún no hay veinte segundos de interacción activa

Las candidatas registran aproximadamente 14,6–14,8 segundos de ventana medida. Dentro de ella se incluyen diez o doce esperas de 700 ms: siete segundos en móvil y 8,4 en escritorio.

Es correcto incluir el trabajo posterior al gesto, pero agruparlo con tiempo ya quieto puede mejorar el promedio y el p95. El protocolo debe registrar por separado movimiento, inercia y asentamiento, y completar los veinte segundos de interacción exigidos.

### 3. El recorrido móvil cambia entre base y candidata

En `medir2-candidata-movil.jsonl`, después del arrastre:

- La base termina en longitud `245.20`.
- La candidata termina entre `240.88` y `242.06`.

Con el CRS actual y zoom 4,5, esa separación equivale aproximadamente a **99–136 px CSS**, entre una cuarta parte y un tercio del ancho del viewport. La diferencia entre variantes es mayor que la variación entre corridas descrita en la respuesta.

Eso no invalida la mejora observada, pero impide atribuir toda su magnitud al mismo trabajo sobre los mismos puntos.

Separaría dos pruebas: una comparación de rendimiento con encuadres controlados y otra de gestos e inercia reales. Ambas son necesarias; la segunda admite destinos variables, pero no sustituye la primera.

### 4. Falta cerrar la medición de presentación

Estoy de acuerdo en que no hace falta construir ahora un analizador automático completo de trazas. Sí hace falta contrastar el indicador de `requestAnimationFrame` con una traza de presentación en el dispositivo objetivo antes de declarar cumplida una meta visual. Chrome distingue cuadros presentados, parciales y perdidos. [Herramientas de renderizado de Chrome](https://developer.chrome.com/docs/devtools/rendering/performance).

El medidor debe conservar metadatos, configuración exacta, resultados sin redondear y detalles necesarios para investigar las pausas. La falta de soporte de LoAF debe registrarse como tal, sin confundirse con cero eventos.

Los resultados finales respaldan esta prioridad, con los límites anteriores:

| Candidata | Menor FPS registrado | Peor p95 | Mayor intervalo | Aprobadas según el medidor actual |
|---|---:|---:|---:|---:|
| Móvil, CPU ×4 | 56,3 | 16,8 ms | 100 ms | 5/5 |
| Escritorio, margen 0,25 | 54,1 | 33,3 ms | 83,4 ms | 5/5 |
| Escritorio, margen 0,5 | 50,7 | 49,9 ms | 133,4 ms | 0/5 |

Sobre el umbral: estoy de acuerdo con proponer **p95 ≤33,4 ms** como tolerancia operativa para dos períodos de una pantalla de 60 Hz. Debe quedar aceptado y escrito antes de la evaluación final. Mientras siga vigente el límite literal de 33 ms, los resultados de escritorio de 33,3 ms no lo cumplen.

## P6

Posición: acuerdo con aplazar las reescrituras y conservar las alternativas.

La respuesta corrige la justificación de canvas y reconoce la reutilización de DOM por vías públicas. Mantendría Leaflet, las teselas y el agrupador actual durante esta implementación. Supercluster, una capa de pines dibujada y la reutilización de iconos quedan sujetas al perfil de un fallo concreto.

El nuevo aplazamiento de `renderFaltan()` merece entrar en la candidata, pero necesita estas condiciones antes de publicarse:

- Detectar `requestIdleCallback` y ofrecer una alternativa cuando no exista. La llamada experimental directa introduce un fallo en esos navegadores. [Recomendación de detección y alternativa de Chrome](https://developer.chrome.com/blog/using-requestidlecallback#checking-for-requestidlecallback).
- Mantener como máximo una actualización pendiente y agrupar solicitudes repetidas.
- Volver a comprobar el estado cuando se ejecute, porque la hoja puede haberse minimizado o puede haberse seleccionado un punto.
- Evitar reemplazar innecesariamente botones que la persona acaba de enfocar o está usando.

`timeout: 300` tampoco garantiza trabajo inocuo: al vencer puede encolarse la ejecución aunque perjudique la respuesta. Mover la función no elimina su costo. [Especificación de `requestIdleCallback`](https://w3c.github.io/requestidlecallback/).

La prueba debe encadenar movimientos sin las pausas del medidor, cambiar de estado mientras hay una actualización pendiente y comprobar que la lista termina mostrando los pendientes correctos sin perder el foco.

## Plan en orden

1. **Integrar P3 por separado.**  
   Criterio de salida: mapa dentro del marco, panel desplazable y destinos visibles en escritorio y móvil horizontal; pruebas funcionales y CI aprobadas.

2. **Cerrar el protocolo antes de evaluar la candidata.**  
   Corregir la comparación con valores sin redondear, conservar resultados originales y metadatos, separar fases y completar veinte segundos de actividad. Identificar las dos compilaciones y comprobar encuadres equivalentes. Dejar explícito el umbral aceptado de p95.

3. **Implementar P1 y la actualización diferida de pendientes.**  
   Sin contención; animaciones del agrupador desactivadas; alturas en caché con invalidación; actualización pendiente única, compatible y condicionada al estado actual. Criterio de salida: conservar selección, foco y animación de pegar; controles visibles tras teclado, barras y cambios de diseño; lista correcta tras movimientos consecutivos.

4. **Validar P2 antes de aceptar el margen 0,25.**  
   Encapsular las funciones privadas y acotar la actualización durante el movimiento. Ejecutar cobertura continua y abanico con un caso garantizado. Criterio de salida: cobertura correcta durante y después de los gestos, sin franjas vacías perceptibles, sin pérdida de selección ni elementos residuales. Registrar la latencia máxima de aparición. Repetir rendimiento sobre el código que supere estas pruebas.

5. **Medir la implementación definitiva en laboratorio y en el teléfono.**  
   Cinco corridas por configuración final, con resultados individuales y peor caso. Cada corrida debe cumplir simultáneamente promedio ≥50 FPS, el p95 acordado y ninguna pausa atribuible a la aplicación >100 ms. Contrastar con presentación real y registrar modelo, memoria, sistema, navegador y pantalla. Un teléfono de gama alta no certifica gama media.

   Cubrir los estados ya exigidos: zona densa, filtros iniciales y todo visible, progreso vacío y casi completo, cambios rápidos de filtros y conjunto sintético de 20.000 puntos identificado por separado. Añadir recorrido prolongado con teselas nuevas y tema oscuro. Tras 50 ciclos, crecimiento retenido ≤10 MiB y sin crecimiento continuo. Comprobar también escritorio de 1920 ×1080; Safari queda explícitamente no probado si no hay dispositivo.

6. **Activar reservas solo según el fallo observado.**  
   Radio 1,25 si domina la cantidad de elementos; reutilización de DOM si domina recrearlos; Supercluster si domina agrupar; capa dibujada dentro de Leaflet si persiste el costo de pintar y componer pines. Cualquier cambio exige volver a validar uso y rendimiento.

La candidata queda aprobada para implementación y validación con estas condiciones. El cumplimiento de la meta permanece pendiente de cobertura continua, medidor corregido y prueba física.