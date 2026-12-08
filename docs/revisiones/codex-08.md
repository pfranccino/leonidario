antislop active: during (global preference).

# Revisión adversarial del ensayo de la etapa B

Recomiendo **aprobar el protocolo con cambios antes de medir**. Las 48 teselas sirven como piloto para descubrir fallos; todavía no sostienen una aprobación general de B. Faltan una referencia independiente, reglas de emparejamiento y una medición de contorno que no premie edificios incompletos.

No modifiqué archivos. Revisé D-23, la respuesta anterior, el clasificador, el selector y el renderizador. Recalculé la fidelidad sobre los 1.674 WebP locales de A y su fuente `a361c4d`; no comprobé los archivos publicados en Cloudflare. Para B ejecuté únicamente una prueba sintética de continuidad, sin clasificar la muestra del ensayo.

## Bloquea

### 1. [P1] La muestra mezcla objetivos y no permite afirmar todavía que B funciona en toda Leonida

Ubicación: [D-23, conjunto de prueba](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:358>) y [elegir_ensayo.py:67](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/etapa-b/elegir_ensayo.py:67>).

Separar las teselas de ajuste y fijar la semilla está bien. Pero quedan cuatro problemas:

- Las 36 aleatorias y las 12 elegidas por dificultad tienen probabilidades de selección distintas. Mezclar sus resultados no produce una estimación representativa.
- Se eligen seis teselas por zona, aunque las zonas no tienen igual cantidad de teselas ni edificios. El porcentaje conjunto necesita ponderación si pretende describir toda Leonida.
- El selector exige al menos un 20 % de tierra mediante `azul − rojo < 60`, precisamente la separación de agua del clasificador. Así deja fuera sectores costeros pequeños y posibles errores de esa regla. También excluye teselas cuyo centro queda fuera de los polígonos.
- Dos ejemplos por tipo pueden descubrir un fallo, pero no acreditar una tasa baja de errores en ese tipo. Tampoco hay una selección explícita de edificios cortados por límites ni de sectores sin edificios donde detectar invenciones.

**Propongo:** conservar las 48 como piloto, con resultados separados para muestra aleatoria y casos difíciles. Añadir negativos y casos de costa, límites y construcciones pequeñas; seleccionar la población sin depender exclusivamente de la regla que se quiere evaluar. Guardar la lista definitiva, exclusiones, tamaños de población y criterio de cada caso antes de ejecutar B.

La suficiencia debe depender también del número de objetos y de su distribución. Como referencia optimista, con observaciones independientes y **cero errores**, hacen falta 299 objetos para que el límite superior unilateral del 95 % quede por debajo del 1 %: `1 − 0,05^(1/299) ≈ 0,997 %`. Edificios vecinos comparten condiciones y no equivalen a observaciones independientes. Este cálculo ilustra la exigencia; no prescribe 299 edificios contiguos. [Intervalos binomiales de NIST](https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm).

El protocolo necesita tres resultados posibles: aprobar, rechazar e **indeterminado por evidencia insuficiente**. Fijar antes cualquier ampliación evita seguir muestreando hasta obtener aprobación.

### 2. [P1] Claude anotando y Paul comparando cuentas en 12 teselas no valida la referencia

Ubicación: [D-23, anotación](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:360>).

El problema principal es la independencia, no que Claude participe. El protocolo permite que quien desarrolla el clasificador también prepare la referencia y juzgue su resultado. La revisión lado a lado puede dirigir la atención hacia lo que B encontró y dejar inadvertidas sus omisiones.

Comparar cantidades tampoco detecta errores compensados: ambos pueden contar veinte edificios y discrepar sobre cuáles son. Una diferencia admitida del 10 % resulta además demasiado amplia para decidir sobre un límite del 1 % de invenciones. Ese control no valida los contornos.

**Propongo:**

1. Definir qué representa un edificio, cómo separar construcciones contiguas y cómo tratar patios, sombras y objetos dudosos.
2. Preparar identificadores y polígonos sobre el original antes de mostrar B.
3. Hacer que Paul anote independientemente las 12 teselas de control, incluyendo casos difíciles, y comparar identidad, omisiones y contornos.
4. Resolver discrepancias dejando registro; conservar los casos irresolubles como inciertos.
5. Para aprobar B, exigir validación humana de la referencia final de las teselas utilizadas para decidir.

Claude puede preanotar. No hace falta contratar dos anotadores para toda Leonida. Pero **las 12 revisadas mediante cuentas son un control preliminar, no una referencia suficiente para aprobar**. Si validar la muestra excede el presupuesto disponible, eso pesa contra B.

### 3. [P1] Los porcentajes no son reproducibles sin definir correspondencias y denominadores

Ubicación: [D-23, objetos y umbrales](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:359>).

“Si aparece” admite desde una reproducción completa hasta una pequeña mancha sobre el techo. Una masa que cubra tres edificios podría contarse como tres detecciones y una fusión. Tampoco queda definido cómo contabilizar fragmentos, objetos cortados por teselas o predicciones menores de 4 m².

Además, los signos `=` deben expresar las direcciones de aceptación: detección **≥97 %**, invenciones **≤1 %**, fusiones **≤3 %** y particiones **≤2 %**.

**Propongo:** congelar un emparejamiento uno a uno entre polígonos de referencia y predicciones, con una regla geométrica explícita. Un punto de partida sería una intersección sobre unión mínima de 0,5, comprobada primero en ejemplos de ajuste y fijada antes del ensayo.

Definir por separado:

- Detección correcta: objetos con correspondencia uno a uno / objetos de referencia.
- Invenciones: predicciones sin correspondencia / predicciones totales.
- Fusiones y particiones: objetos de referencia afectados / objetos de referencia.

Mostrar también los recuentos absolutos. Fijar conectividad, tratamiento de fragmentos y una regla de propiedad para contar una sola vez cada edificio que atraviesa teselas, usando contexto exterior.

Los límites actuales pueden mantenerse como **techos provisionales del proyecto**. No hay evidencia todavía de que sean los adecuados para distinguir la casa correcta. Tampoco “ninguna superficie de más de 100 m²” puede extenderse de la muestra a toda Leonida: debe decir “ninguna observada en el ensayo” y definir cómo se anota esa superficie.

### 4. [P1] La distancia propuesta al borde oscuro puede aprobar edificios incompletos

Ubicación: [D-23, error de borde](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:361>).

Medir solamente desde el borde dibujado hacia el original es insuficiente. Un fragmento correctamente colocado puede quedar enteramente cerca del contorno original aunque falte buena parte del edificio.

El contorno oscuro tampoco es una línea geométrica inequívoca: tiene grosor, antialias y posibles sombras. Elegir su borde interior, exterior o centro cambia la medición. Y agrupar toda la longitud favorece a edificios grandes frente a casas pequeñas.

**Propongo:** usar el original como referencia de **fidelidad gráfica**, con una convención de trazado documentada. No presentarlo como la huella real del edificio en el juego.

Medir por objeto las distancias en ambos sentidos, incluyendo los contornos de patios. Mantendría provisionalmente 1 m como tolerancia gráfica y exigiría que el percentil 95 de cada dirección la cumpla; conservaría además la cobertura de superficie y los controles de fusiones y particiones. Las métricas simétricas de contorno evitan parte de estos problemas, aunque necesitan acompañarse de una métrica de superficie. [Cheng et al., CVPR 2021](https://arxiv.org/abs/2103.16562).

A zoom 6, 1 m son dos píxeles de fuente; en el renderizado a cuatro veces son ocho antes de reducir. Debe fijarse la escala de medición. Primero comprobaría si Paul y la preanotación pueden acordar el contorno con una incertidumbre menor que esa tolerancia.

## Importante

### 5. [P2] Hay fallos conocidos en la cadena de B que conviene resolver antes de consumir la muestra

Ubicación: [clasificar.py:35](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/etapa-b/clasificar.py:35>) y [render_prueba.py:13](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/etapa-b/render_prueba.py:13>).

La exigencia de igualdad entre procesamiento entero y dividido es buena. El prototipo demuestra por qué hace falta: en una matriz sintética con una franja de clase edificio de 6 × 40 píxeles, procesarla entera produce 228 píxeles de vía; dividirla por la mitad produce 228 píxeles de edificio. La decisión depende del área del componente.

Un margen para filtros locales no garantiza resolver operaciones que dependen del componente completo. Además, el comentario sobre grosor confunde distancia al exterior con anchura: el código compara un radio con cuatro píxeles.

El renderizador usa siete clases con identificadores distintos de las diez del clasificador. Si se conectan directamente, interpretará urbano como edificio e ignorará la clase edificio real. Su detalle también depende de una media de luminosidad calculada sobre el recorte, que puede cambiar entre bloques.

**Propongo:** resolver estas cuestiones sobre datos sintéticos y de ajuste antes de congelar la versión evaluada. Compartir la definición de clases y fijar el tratamiento de componentes entre bloques.

Evaluar después la cadena completa: clasificación, dibujo, reducción, agrupación y WebP de ambos temas. Añadir continuidad visual entre bloques y niveles; la igualdad de clases no garantiza igualdad del dibujo final. No interpreto estos prototipos como un resultado medido de B.

### 6. [P2] Superar fidelidad no demuestra que B compense mantenerla

Ubicación: [D-23, condición para reemplazar A](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:356>).

El ensayo comprueba principalmente cuánto deteriora B el dibujo original. No establece qué mejora frente a A. Usar parámetros globales elimina excepciones por barrio, pero quedan clasificación, componentes, dos estilos, pirámide y regresiones cuando cambie la fuente.

**Propongo:** añadir una puerta de utilidad y otra de mantenimiento:

- Comparar A y B en tareas equivalentes de localizar el edificio correcto, en teléfono, con pin y ficha abiertos, ambos temas y zooms de uso. Registrar equivocaciones, tiempo y casos donde B ayuda. Alternar el orden para reducir aprendizaje.
- Medir una reconstrucción completa: tiempo, memoria máxima, almacenamiento e intervención manual.
- Exigir una ejecución reproducible con fuente, parámetros y dependencias fijados, más una muestra de regresión conservada.

Como presupuesto inicial propuesto para una persona: una jornada para el piloto y un máximo de dos horas de intervención por actualización de fuente, excluyendo cómputo desatendido. Si ese presupuesto no resulta razonable para Paul, debe cambiarse antes del ensayo.

Paul puede valorar el estilo propio como objetivo. Para justificar reemplazar A, conviene dejar explícito qué mejora merece ese costo.

### 7. [P2] Las cifras de fidelidad de A son coherentes, pero su definición y conclusión necesitan corregirse

Ubicación: [D-23, fidelidad](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:354>) y [agrupar_teselas_gtadb.py:67](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/agrupar_teselas_gtadb.py:67>).

Rearmé los mosaicos y comparé los 1.674 WebP locales. Las cifras documentadas coinciden por redondeo si la diferencia por píxel es:

`d = máximo(|ΔR|, |ΔG|, |ΔB|)`

| Medida | Resultado reproducido |
|---|---:|
| Media de `d` | 1,163 |
| Percentil 99 de `d` | 6 |
| Píxeles con `d > 10` | 0,0286 % |
| Píxeles con `d > 20` | 0,000196 % |

La media absoluta sobre los tres canales es **0,559**, otra métrica. Hay que indicar cuál se utilizó.

La conclusión “ningún edificio, calle ni borde se mueve, se agrega ni se quita” excede la prueba. El agrupado conserva posiciones y escala, pero WebP 90 modifica píxeles. La compresión con pérdida puede cambiar contraste y apariencia de detalles finos. [Documentación de WebP](https://developers.google.com/speed/webp/docs/compression).

**Propongo esta redacción:**

> El agrupado conserva la escala y la posición de las teselas originales. La exportación añade recompresión WebP con pérdida. La diferencia global de color es pequeña según las métricas indicadas; esta medición no certifica la conservación perceptual de cada edificio o borde.

Añadiría revisión de recortes con casas pequeñas, separaciones estrechas y poco contraste, también en oscuro y ampliados. Conservaría el medidor y su fórmula para poder repetirlo. La comparación con las teselas de gtadb, sin afirmar identidad con el original de Rockstar, está bien delimitada.

### 8. [P2] Los 24 puntos de A no permiten atribuir las dos dudas exclusivamente al dato

Ubicación: [D-23, prueba de puntos](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:353>).

La importación y el visor aplican transformaciones inversas coherentes. Eso respalda que no introducen una transformación distinta entre puntos y teselas.

La muestra visual sostiene algo más limitado: no se observó un desfase sistemático evidente. Los tres nombres de zona o río no validan localización de edificios. Los dos casos dudosos tampoco permiten concluir que el error sea necesariamente del punto.

**Propongo:** describirlos como 19 correspondencias compatibles, tres objetos de área y dos casos sin resolver. Mantener separados el control algebraico, la precisión del dato y la correspondencia con el juego. La tabla independiente de D-07 sigue siendo necesaria para esa última afirmación.

## Menor

### 9. [P3] Dos cifras y una descripción heredada necesitan precisar su alcance

Ubicación: [D-23, resultado de A](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:351>) y [alternativa A](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:371>).

Los 1.674 archivos suman **43.917.004 bytes**, una media de **26,2 KB decimales**, no 63 KB. Esa última cifra puede corresponder a una muestra previa, pero debe identificarla.

También hay dos denominadores distintos: las 26.621 teselas originales contienen 1.744.633.856 píxeles; los mosaicos completos contienen 1.755.316.224 incluyendo rellenos. Debe aclararse qué población entra en cada estadística.

**Propongo:** corregir el promedio, identificar el denominador del medidor y sustituir “sin tocar los píxeles” por la descripción del agrupado y la recompresión. Actualizar también la alternativa A: su máximo nativo es 6, pero el visor permite acercarse a 7.

Control de texto: PASS; las mediciones reproducidas, las pruebas sintéticas y los criterios propuestos están diferenciados.

**Recomendación concreta: aprobar con cambios únicamente el ensayo acotado y mantener A como mapa vigente.** Antes de medir B: separar muestra representativa y casos difíciles, validar la referencia independientemente, fijar correspondencias y contornos bidireccionales, resolver la continuidad y unificar la cadena de renderizado. La adopción exige además una mejora observable frente a A y mantenimiento dentro del presupuesto fijado. Si obtener esa evidencia ya excede el tiempo disponible para una persona, recomiendo no hacer la etapa B.