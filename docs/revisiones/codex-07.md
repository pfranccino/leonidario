antislop active: during (global preference).

# Revisión adversarial de D-23

Recomiendo **no aceptar D-23 como implementación completa**. Primero probaría la alternativa A: conservar el dibujo existente, alojarlo nosotros y comprobar que permite distinguir el edificio correcto. La clasificación propuesta añade mantenimiento y puede eliminar precisamente el detalle que se busca.

No modifiqué archivos. Revisé las decisiones, las herramientas, el visor y varias teselas originales. Conté archivos de la copia local de gtadb, revisión `a361c4dc5552a7946f305715b2bea71b09895929`. No ejecuté un clasificador nuevo ni medí rendimiento en teléfonos.

## Bloquea

### 1. [P1] La clasificación puede producir edificios convincentes y equivocados

Ubicación: [D-23, clasificación y dibujo](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:350>). Responde a la pregunta **2**.

El problema excede el ruido JPEG. La imagen mezcla superficies, techos, bordes, sombras y elementos superpuestos. Clasificarla en diez clases descarta información; suavizarla después puede ocultar ese descarte.

Inspeccioné, entre otras:

- `6,98,128.jpg`: numerosas construcciones largas y estrechas. Una limpieza morfológica puede borrarlas, ensancharlas o fusionarlas.
- `6,69,101.jpg`: carreteras que se cruzan a distinta altura. Separarlas por color y forma no recupera automáticamente su orden de superposición.
- `6,98,125.jpg`: un recinto con jardines, agua y estructuras pequeñas cuya representación no encaja limpiamente en diez superficies.

Las vías largas y finas tampoco son una regla suficiente: existen edificios estrechos, vías interrumpidas y autopistas sin marcas visibles en una tesela.

**Propongo:** un ensayo pequeño, anotado a mano y separado de las muestras utilizadas para ajustar parámetros. Debe cubrir las seis zonas, casas pequeñas, edificios contiguos, patios, instalaciones industriales, muelles, cruces elevados y bordes de tesela. Medir detección y falsos edificios por objeto, separación entre construcciones y error de contorno. La exactitud global por píxel puede parecer excelente clasificando bien enormes superficies de agua.

Fijaría los umbrales antes del ensayo. La salida WebP y los dos estilos deben evaluarse también: aprobar la máscara intermedia no basta. Si exige excepciones manuales por barrio, descartaría esta vía.

### 2. [P1] El alojamiento propuesto no está resuelto y el inventario subestima la salida

Ubicación: [D-23, costo](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:359>) y [preparar_cloudflare.py:53](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/preparar_cloudflare.py:53>). Responde a la pregunta **5**.

El recuento local da:

| Alcance de `day` | Archivos JPEG |
|---|---:|
| Pirámide completa, niveles 0–6 | 31.022 |
| Solo nivel 6 completo | 23.182 |
| Pirámide que intersecta los límites actuales del visor | 24.479 |
| Solo nivel 6 dentro de esos límites | 18.170 |

Para ese último ámbito, cuatro hijas por tesela y dos estilos darían aproximadamente:

`2 × (24.479 + 4 × 18.170) = 194.318 archivos`

Es una estimación geométrica, no una salida generada. Aun así, contradice el presupuesto de unos 100.000 y faltaría conservar las versiones anteriores.

Cloudflare permite **20.000 archivos por versión en Free y 100.000 en Paid**, con **25 MiB por archivo**. Pagar tampoco resolvería automáticamente esta estimación. [Límites oficiales](https://developers.cloudflare.com/workers/platform/limits/).

Además, **PMTiles no funciona directamente sobre Workers Static Assets**: necesita peticiones HTTP por rango y este alojamiento devuelve el archivo completo con `200`, en lugar de `206`. Añadir código para servir rangos introduce ejecución de Workers y sus cuotas. [Cloudflare](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [requisitos de PMTiles](https://docs.protomaps.com/pmtiles/cloud-storage).

**Propongo:** probar primero una alternativa omitida: agrupar imágenes contiguas conservando sus píxeles y escala geográfica. Para un estilo, conté:

| Agrupación | Imágenes resultantes | Sumadas a los 14.089 archivos actuales |
|---|---:|---:|
| 2 × 2, imágenes de 512 px | 6.313 | 20.402 |
| 4 × 4, imágenes de 1024 px | 1.674 | 15.763 |

La segunda cabe por recuento y conserva el alojamiento estático existente. Requiere adaptar `tileSize` e índices y comprobar memoria; no significa mostrar esos 1024 píxeles en el hueco actual de 256.

### 3. [P1] Conservar las coordenadas no demuestra precisión suficiente para identificar una casa

Ubicación: [calibración](</C:/Users/Paul Ayala/Desktop/gtamap/mapa/calibracion_ogm.json>), [FUENTES.md:44](</C:/Users/Paul Ayala/Desktop/gtamap/mapa/FUENTES.md:44>) y [app.js:338](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:338>).

D-07 sigue sin la tabla de controles independientes. La calibración registra una superposición de tierra con IoU `0,7843`; esa métrica no demuestra precisión en edificios.

Compartir marco y extensión hace plausible reutilizar la transformación. No demuestra que la imagen, los puntos importados y el juego coincidan localmente. Un desplazamiento pequeño puede colocar el marcador en la casa vecina. Un mapa más nítido hace ese error más visible.

**Propongo:** validar controles independientes distribuidos por las seis zonas, incluidos extremos e islas. Registrar error mediano, percentil 95 y máximo en unidades del juego y píxeles del zoom final. Separar error de calibración y error del propio punto.

La prueba de producto debe pedir a una persona localizar un punto y distinguir **qué edificio**, con el marcador y la ficha abiertos en un teléfono. También debe comprobarse si el pin tapa la construcción. La fuente, incluso bien reproducida, no garantiza entradas, interiores ni plantas.

## Importante

### 4. [P2] La alternativa A gana por mantenimiento mientras la clasificación no pruebe una mejora

Ubicación: [alternativas de D-23](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:354>). Responde a la pregunta **3**.

La ventaja demostrada de la propuesta es controlar el estilo. Su costo incluye mantener clasificación, morfología, tratamiento de bordes, pirámide, dos estilos y regresiones ante cada cambio de fuente.

A conserva el detalle original y elimina buena parte de ese trabajo. Alojarla nosotros ya resuelve la dependencia del servidor ajeno. El hecho de que su dibujo no sea nuestro no impide controlar su distribución.

D-23 reconoce correctamente que redibujar no elimina la derivación de Rockstar. Eso tampoco permite afirmar que ambas opciones tengan una exposición jurídica exactamente idéntica.

**Propongo:** usar A como referencia obligatoria. La clasificación solo debería continuar si mejora la tarea de localizar edificios y existe un presupuesto acotado para mantenerla. Para una persona sola, una preferencia estética no justifica por sí misma esa cadena de procesamiento.

### 5. [P2] El zoom 7 añade ampliación, no información nueva, y cambiar `maxNativeZoom` no lo habilita

Ubicación: [D-23, pirámide y visor](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:352>), [app.js:352](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:352>) y [app.js:398](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:398>). Responde a la pregunta **4**.

Partiendo de una fuente a 2 px/m, dibujar a mayor resolución suaviza bordes e introduce decisiones del algoritmo. No recupera geometría ausente.

A también puede ampliarse al nivel 7 usando el nivel 6 como fuente. Su límite nativo no impide acercarse más. Crear miles de archivos adicionales debe demostrar una ventaja frente a esa ampliación.

Además, el mapa y la capa actuales tienen `maxZoom: 6`. Cambiar únicamente `maxNativeZoom` deja inaccesible el nivel propuesto.

**Propongo:** mantener inicialmente el máximo nativo en 6 y comparar la ampliación a 7. Documentar por separado tamaño del archivo, tamaño mostrado, densidad de pantalla y resolución original. Generar otro nivel únicamente si mejora visiblemente el uso y compensa su costo.

### 6. [P2] Consultar las vecinas no garantiza empalmes ni continuidad entre niveles

Ubicación: [D-23, dibujo](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:351>) y [dibujar_mapa.py:132](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/dibujar_mapa.py:132>).

Falta definir cuánto contexto necesita cada operación. Una morfología local puede usar un margen fijo; reconocer una vía larga o un edificio cortado puede necesitar mucho más contexto.

El script existente consulta geometrías vecinas, pero dibuja sobre un lienzo limitado a la tesela. Eso no demuestra que un futuro filtro raster, una sombra o un suavizado tenga las muestras exteriores necesarias.

**Propongo:** procesar bloques con un margen calculado según los filtros, aplicar las operaciones antes de recortar y usar coordenadas globales para texturas. Comparar un mismo sector procesado entero y dividido: las salidas deben coincidir dentro de una tolerancia declarada.

Al reducir niveles, comprobar también que edificios y calles no desaparezcan prematuramente. Reducir correctamente una imagen no garantiza una buena representación cartográfica a todas las escalas.

### 7. [P2] La memoria y los fallos parciales pueden impedir saber si hay un edificio

Ubicación: [app.js:403](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:403>), [app.js:410](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:410>) y [app.js:450](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:450>).

Una imagen de 1024 × 1024 requiere aproximadamente **4 MiB decodificada en RGBA**, aunque su WebP pese pocos kilobytes. Cincuenta imágenes equivalen a unos 200 MiB, antes de otras estructuras y posibles copias gráficas. Es un cálculo de memoria, no una medición del visor.

Hay además un fallo de producto concreto: cualquier tesela fallida se sustituye por transparencia sobre el mar. Tras cargar una sola imagen, `revisarCarga()` deja de avisar. Un fallo parcial sobre tierra puede parecer ausencia de terreno o edificios.

**Propongo:** medir desplazamiento prolongado, zoom y cambio de tema en teléfonos reales, con y sin caché. Ajustar precarga y `keepBuffer` según resultados. Distinguir mediante inventario las teselas deliberadamente vacías de las que fallaron: estas últimas deben mostrar error y permitir reintento.

### 8. [P2] La atribución y el alcance de la licencia deben acompañar al resultado

Ubicación: [D-23, riesgo](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:358>) y [créditos actuales](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/index.html:166>).

La licencia de gtadb cubre sus derechos y contribuciones; no sustituye una autorización de Rockstar. Recolorear, extraer geometría o conservar el relieve como textura mantiene la dependencia del material original. No monetizar tampoco concede permiso.

D-23 acierta al reconocer esa derivación, pero no especifica el crédito público de la nueva fuente. Los créditos actuales describen Open GTA 6 Map e imágenes sin modificar.

**Propongo:** conservar autoría y avisos suministrados, enlazar gtadb y CC BY 4.0 e indicar las modificaciones realizadas. Diferenciar las contribuciones propias del material de Rockstar. Mantener las condiciones de retirada ya aceptadas en D-02. [Licencia de gtadb](https://raw.githubusercontent.com/rolux/gtadb.org/main/LICENSE-DATA), [condiciones CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.es).

### 9. [P2] Las huellas permiten verificar una copia, pero no reemplazan un respaldo ni una política de versiones

Ubicación: [D-23, copia](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:349>), [copiar_teselas_ogm.py:50](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/copiar_teselas_ogm.py:50>) y [preparar_cloudflare.py:35](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/herramientas/preparar_cloudflare.py:35>). Responde a la pregunta **6**.

Una huella no reconstruye un archivo desaparecido. El copiador existente salta archivos presentes sin comprobar si pertenecen a la misma revisión; reutilizar ese patrón sobre una fuente cambiante puede mezclar versiones.

El preparador tampoco comprueba que una URL publicada conserve su contenido: vuelve a copiar las carpetas recibidas bajo el mismo nombre de versión.

La caché de un año permite reutilización; no garantiza permanencia en el teléfono ni disponibilidad futura en el origen. Tampoco permite borrar instantáneamente copias ya descargadas ante un reclamo.

**Propongo:** conservar fuera del repositorio de la aplicación una instantánea completa, commit, licencias, inventario y huellas, con respaldo separado. Procesar siempre una instantánea cerrada. Cada cambio de fuente, algoritmo o estilo debe producir otra URL.

Si gtadb desaparece, la copia conserva la capacidad técnica de servirlo. Si cambian los derechos o llega un reclamo, corresponde otro procedimiento. Una licencia CC válidamente concedida no se revoca simplemente retirando la descarga. [CC BY 4.0, sección 2](https://creativecommons.org/licenses/by/4.0/legalcode.es).

## Menor

### 10. [P3] No encontré la fuente alternativa pedida, pero dos afirmaciones documentales deben corregirse

Ubicación: [D-23, fuentes](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:345>). Responde a la pregunta **1**.

No encontré un conjunto completo, con detalle suficiente y licencia verificable, independiente del material de Rockstar. Eso sostiene la decisión práctica de trabajar con una fuente derivada; no demuestra que ninguna alternativa pueda existir.

Además:

- Leonida Online Map sí publica una licencia para sus datos: **CC BY-NC-SA 4.0**, limitada a las contribuciones que describe y con reserva expresa sobre Rockstar. `NOASSERTION` no reemplaza la lectura de esa licencia. [Licencia de datos](https://github.com/enkerewpo/leonida-online-map/blob/main/data/LICENSE).
- State of Leonida GIS documenta un SVG fuente con 2.152 edificios y capas derivadas, aunque eso no demuestra disponibilidad actual, calidad suficiente ni permiso para reutilizarlos. [Procedencia documentada](https://raw.githubusercontent.com/wpenistone/leonida_gis/master/DATA_SOURCES.md).

**Propongo:** escribir «no encontramos una fuente que cumpla» y registrar revisión, licencia efectiva y cobertura de cada candidata. No dedicaría más investigación a estas opciones sin una señal concreta de mejora.

### 11. [P3] Vectorizar no habilita automáticamente la búsqueda de edificios ni reduce el mantenimiento

Ubicación: [alternativa C](</C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:357>).

Un polígono extraído de una máscara no trae nombre, dirección, entrada ni identidad estable. Puede dibujarse y seleccionarse, pero buscar edificios requiere datos adicionales. La vectorización también hereda errores y fusiones del clasificador.

**Propongo:** retirar la afirmación de que C es necesariamente lo mejor a largo plazo. Reabrirla cuando exista una función concreta que necesite esos polígonos y compense mantenerlos.

Es correcto conservar los puntos en un marco independiente de la imagen, copiar desde el repositorio como solicita gtadb y reconocer expresamente la derivación de Rockstar. Los dos estilos desde una misma clasificación también evitarían divergencias geométricas entre temas, si esa clasificación resulta fiable.

Control de texto: PASS; los recuentos observados, las estimaciones y las pruebas pendientes están diferenciados.

**Recomendación y orden de trabajo:**

1. Congelar y respaldar la revisión de gtadb; completar procedencia y atribuciones.
2. Validar cobertura y precisión de A con controles independientes y tareas reales de localización.
3. Probar su empaquetado en imágenes de 1024 px, manteniendo escala, coordenadas y versiones anteriores.
4. Medir memoria, carga, caché y errores parciales en teléfonos; comparar ampliación al zoom 7.
5. Adoptar A si satisface la necesidad. Posponer el redibujado y la vectorización.
6. Si sigue siendo necesario un estilo propio, hacer únicamente el ensayo acotado de clasificación. Ampliarlo después de demostrar calidad y mantenimiento asumible.