antislop active: during (global preference).

# Revisión Codex 02

Revisión del 5 de diciembre de 2026, limitada a D-02, D-06, D-07, D-18 y D-21, con las comprobaciones de licencias solicitadas. No modifiqué archivos.

Recalculé en memoria la calibración y la importación, omitiendo sus operaciones de escritura. Ambos resultados coinciden con los archivos existentes: IoU de 0,7843 y 9.471 puntos. No probé el visor en un navegador ni comprobé ubicaciones dentro del juego.

## D-02. Fuente del mapa base

Veredicto: cambiar.

Objeción: el póster sirve como base del prototipo, pero todavía no justifica cerrar la elección para producción. La resolución está comprobada; el permiso de redistribución y la precisión necesaria para encontrar objetos siguen abiertos.

El original imprimible local mide 5.775 × 7.900 píxeles y viene en CMYK a 300 dpi. La versión sRGB existe y las teselas actuales llegan al zoom 4. Eso confirma dimensiones y procesamiento, pero no demuestra que el detalle cartográfico alcance para distinguir puntos cercanos.

Publicar el póster completo dividido en teselas sigue reproduciendo su contenido. Los términos de Take-Two reservan los derechos sobre el arte y restringen su copia y distribución sin autorización adicional. La política de Rockstar tolera determinados usos de fans no comerciales, pero permite exigir su retirada y delimita su alcance al uso ocasional de contenido del juego. No encontré una autorización específica para redistribuir permanentemente el póster mediante un visor. [Términos de Take-Two, sección 2](https://www.take2games.com/legal/en-US/), [política de Rockstar](https://support.rockstargames.com/articles/7bNaeoMFTV0iUDGhStTXvz/policy-on-posting-copyrighted-rockstar-games-material).

El riesgo concreto para este proyecto es tener que retirar las teselas y sustituir el mapa base con poco aviso. El contacto para reclamos ayuda a responder; el aviso de fans no concede permiso. Tampoco hay evidencia para afirmar que todas las alternativas tienen exactamente el mismo riesgo.

Alternativa: en la Etapa 0, evaluaría primero una versión fijada de las teselas de Open GTA 6 Map cuya generación desde vectores esté comprobada. Si no se identifica esa versión, probaría un render sencillo desde sus vectores abiertos. Mantendría el póster como referencia de calibración y como base provisional.

Hay una corrección importante al supuesto de esta ronda: **las teselas actuales de Open GTA 6 Map no pueden describirse sin reservas como generadas desde vectores**. Su README principal todavía lo afirma, pero el documento de carreteras dice que la base actual procede del mapa del juego. La implementación `ingame.ts` reúne imágenes raster y recolorea sus píxeles. No comprobé la procedencia de cada archivo publicado. [Documentación de carreteras](https://raw.githubusercontent.com/fbritoferreira/gta6/main/scripts/roads/README.md), [implementación de teselas](https://raw.githubusercontent.com/fbritoferreira/gta6/main/scripts/tiles/ingame.ts).

| Alternativa | Calidad y trabajo para una persona | Licencia y riesgo |
|---|---|---|
| Póster oficial | Imagen uniforme, rotulada y ya procesada. Las letras y escudos forman parte del fondo y pueden ocultar detalles. Su utilidad para localizar objetos necesita una prueba concreta. | No se verificó permiso abierto para republicar el raster completo. |
| Teselas OGM realmente vectoriales | Primera prueba recomendada: aprovecha estilos y generación existentes. Hay que fijar una versión y verificar su procedencia. | CC BY 4.0 para el material que el proyecto puede licenciar. Persisten posibles derechos sobre la cartografía trazada. |
| Render propio desde `land`, `surface`, `roads` y `rails` | Permite controlar colores, grosores y niveles. Exige más preparación y mantenimiento que reutilizar teselas, aunque evita dibujar toda la geografía manualmente. | Los datos son abiertos; parte de la geometría procede del póster o del mapa del juego. No elimina automáticamente los derechos de Rockstar. |
| Teselas de gtadb.org | Reutilización sencilla si su cobertura y coherencia sirven. La evaluación local documenta huecos, pero no pude confirmar que represente el inventario actual del repositorio. | El repositorio declara CC BY 4.0. Esa declaración no acredita por sí sola derechos sobre material subyacente de terceros. |
| Wiki / Weird Gloop | Requiere comprobar el activo concreto, su transformación y su detalle. No pude inspeccionarlo ni confirmar su licencia. | No debe deducirse la licencia de las teselas a partir de la licencia del texto de la wiki o del software del visor. |
| Capturas propias | Mayor carga manual: captura, unión, corrección de costuras y recalibración. Útiles para inspeccionar zonas concretas. | Hacer la captura no convierte en propio el arte del mapa que aparece en ella. |

Evidencia: OGM documenta la procedencia de sus capas y excluye de su licencia el material de Rockstar. gtadb declara CC BY 4.0 para datos e imágenes, salvo indicación contraria. La integración de OGM identifica una versión concreta del mapa de Weird Gloop, pero no establece sus condiciones de reutilización. [Licencia OGM](https://raw.githubusercontent.com/fbritoferreira/gta6/main/LICENSE), [licencia gtadb](https://raw.githubusercontent.com/rolux/gtadb.org/main/LICENSE-DATA), [integración con la wiki](https://raw.githubusercontent.com/fbritoferreira/gta6/main/scripts/export-wiki.ts).

## D-06. Categorías definidas en el código

Veredicto: se sostiene.

Objeción: la estructura técnica es razonable, pero las categorías heredadas de las fuentes todavía no definen qué significa completar el álbum. Por ejemplo, «Vehículos destacados» reúne apariciones y pedidos de vehículos; «Eventos aleatorios» puede incluir encuentros condicionados. Su presencia en el mapa no demuestra que cada entrada sea una tarea permanente y comprobable.

Comprobé que existen cinco grupos y 53 categorías, que las referencias de los 9.471 puntos son válidas y que Lugares queda fuera del progreso. No encontré un error actual de correspondencia entre categorías y puntos.

Alternativa: conservar esta taxonomía como primera versión. Antes de cerrar la Etapa 2, definir qué cuenta como encontrado para los tipos condicionados y comprobar los casos editoriales pendientes. No hace falta añadir un panel de categorías.

Evidencia: [taxonomia.json](<../../diseno/herramientas/taxonomia.json>) y la reproducción de la importación.

El crédito de los glifos, en cambio, está incompleto. El prototipo nombra a los cinco autores correctos, pero solo escribe «CC BY 3.0»: falta incluir el texto o enlace de la licencia y completar el registro por glifo con título, autor y URL. También debe indicar la modificación realizada al quitar el fondo y reutilizar la silueta. El generador conserva únicamente los trazos y el comentario generado no sustituye ese registro. [Crédito actual](<../../diseno/prototipo/index.html:111>), [registro oficial de game-icons](https://raw.githubusercontent.com/game-icons/icons/master/license.txt), [CC BY 3.0, sección 4](https://creativecommons.org/licenses/by/3.0/legalcode).

## D-07. Coordenadas en un marco de referencia fijo

Veredicto: falta información.

Objeción: se sostiene usar un marco independiente de la imagen. Lo que todavía no queda demostrado es la precisión del conjunto respecto del juego.

No encontré un error de signo o escala en las fórmulas principales:

- Juego a OGM: `x = gx / 32 + 512`, `y = 512 - gy / 32`.
- OGM a póster: escala y desplazamiento por eje.
- Póster a Leaflet: latitud negativa y longitud positiva.

La calibración guardada se reproduce exactamente. También confirmé la comparación de los lugares compartidos, pero su distribución completa cambia la interpretación:

| Medida | Resultado en unidades OGM |
|---|---:|
| Lugares comparados | 1.020 |
| Error mediano | 0,0509 |
| Percentil 95 | 1,5635 |
| Error máximo | 27,3425 |
| Casos con error superior a 1 unidad | 84 |

Por ejemplo, `L835`, «Giant Fish Building», difiere unas 23,11 unidades entre ambas fuentes. Esto no permite decidir cuál es correcta; sí impide presentar la mediana como prueba suficiente de precisión general.

Además, OGM documenta que sus lugares proceden de gtadb. Compararlos comprueba coherencia entre representaciones relacionadas, no una medición independiente del juego. Los escudos sirven como controles que no participaron en el ajuste, pero pertenecen al mismo póster del que se trazó la tierra: validan la alineación con ese póster, no necesariamente la ubicación de objetos dentro del juego.

Alternativa: conservar el marco del juego y dejar pendiente la aceptación de su precisión hasta completar en la Etapa 0:

1. Una tabla de controles con coordenadas esperadas, observadas y error.
2. Una tolerancia fijada antes de medir, expresada también en píxeles al zoom máximo.
3. Revisión de los casos discrepantes y controles repartidos por las seis zonas, incluidas islas y extremos.
4. Un registro de calibración con archivo y hash del original, recorte, dimensiones, ejes, relleno, versiones y controles.

Los ocho escudos revisados a ojo pueden formar parte de esa comprobación, pero «unos pocos píxeles» no es una tolerancia ni un resultado reproducible.

Evidencia: [calibrar_ogm.py](<../../diseno/herramientas/calibrar_ogm.py:21>), [calibración guardada](<../../mapa/calibracion_ogm.json>) y recálculo local. La convención de coordenadas y la procedencia están descritas en el [README de OGM](https://raw.githubusercontent.com/fbritoferreira/gta6/main/README.md).

## D-18. Datos semilla

Veredicto: cambiar.

Objeción: combinar fuentes abiertas ahorra trabajo y se sostiene. El problema es que conservar sus identificadores sin un registro propio no garantiza conservar el progreso, y avisar de un cambio de ID llega demasiado tarde para resolverlo.

La importación reproduce los resultados documentados:

| Fuente | Puntos |
|---|---:|
| Open GTA 6 Map | 8.318 |
| gtadb.org | 1.138 |
| Leonida Secrets | 5 |
| gta6map | 10 |
| Total | 9.471 |

Encontré estos problemas en la identidad y la deduplicación:

1. **Se descartan alias explícitos.** `L348 → fence-007` y `L2413 → ammu-nation-023` desaparecen de la salida sin conservar esa correspondencia. Sus destinos existen actualmente, pero el importador tampoco comprueba esa condición antes de descartar un `same_as`.

2. **Un punto puede cambiar de identidad aunque ninguna fuente renombre sus IDs.** Si una futura ubicación de OGM absorbe por nombre y distancia un lugar antes publicado con ID `L…`, el resultado conservará el ID de la ubicación. Hace falta registrar la fusión y migrar referencias.

3. **El prototipo termina eliminando progreso huérfano.** Al cargar, filtra los encontrados cuyos IDs ya no existen. La siguiente operación de guardado escribe únicamente ese conjunto filtrado. Una desaparición temporal del dato puede convertirse así en pérdida persistente del progreso.

4. **Las coincidencias por proximidad no prueban identidad.** `repetido()` usa nombre normalizado y distancia, sin considerar categoría ni condiciones. También encontré 40 pares de la misma categoría en coordenadas exactamente iguales, entre ellos máquinas de arcade diferentes: compartir posición tampoco permite fusionar automáticamente.

5. **La exclusión de gta6map consulta todo gtadb, incluidos registros descartados.** Una coincidencia con un registro sin posición o excluido puede impedir usar una alternativa válida. La deduplicación debería consultar entidades retenidas y registrar por qué se descarta cada candidato.

Alternativa: resolver en la Etapa 2 un registro persistente de identidad. Puede conservar los IDs ya publicados, pero Leonidario debe controlar su continuidad. Cada entidad necesita referencias de origen, alias y redirecciones de fusiones. Los puntos retirados deben conservar una referencia interpretable para progreso y enlaces antiguos.

Las actualizaciones deben producir una comparación revisable de altas, cambios, retiradas y fusiones. Las correcciones locales necesitan quedar separadas de los datos importados para que una actualización no las sobrescriba. Esto ya está previsto en D-18; falta concretar cómo se cumple.

Evidencia: [deduplicación y descarte de alias](<../../diseno/herramientas/importar_fuentes.py:189>), [exclusión de gta6map](<../../diseno/herramientas/importar_fuentes.py:258>) y [carga del progreso](<../../diseno/prototipo/app.js:81>). Las comprobaciones anteriores son locales.

### Atribución de las cuatro fuentes

El prototipo identifica proyectos, autores, licencias y cambios. Sin embargo, no daría por cerrado el cumplimiento que afirma `docs/fuentes-de-datos.md`.

CC BY 4.0 permite cumplir mediante un enlace a un recurso que reúna la información requerida. Por tanto, la ausencia de enlaces directos a Creative Commons no demuestra por sí sola un incumplimiento. Conviene hacer explícitos esos enlaces y conservar los avisos suministrados para que la atribución sea comprobable y acompañe también a los datos descargables. [CC BY 4.0, sección 3](https://creativecommons.org/licenses/by/4.0/legalcode.en).

| Fuente | Evaluación |
|---|---|
| Open GTA 6 Map | Autor, proyecto, licencia y modificaciones están identificados. Completar el aviso suministrado y el enlace explícito a CC BY 4.0. [Licencia original](https://raw.githubusercontent.com/fbritoferreira/gta6/main/LICENSE). |
| gtadb.org | Proyecto, colaboradores y modificaciones están identificados. Conservar su aviso y el crédito preferido para datos. [LICENSE-DATA](https://raw.githubusercontent.com/rolux/gtadb.org/main/LICENSE-DATA). |
| Leonida Secrets | Ruchira Edirisinghe está identificado y se declara CC BY 4.0. Conservar el aviso de sus textos y describir también la transformación de sus posiciones. [DATA-LICENSE](https://raw.githubusercontent.com/ruchira-edirisinghe/leonida-secrets/main/DATA-LICENSE.md). |
| gta6map | Su README declara los datos de lugares de dominio público. No es una fuente CC BY ni exige esa atribución, aunque conservar procedencia resulta útil. No equivale a una garantía sobre derechos de terceros. [Declaración original](https://raw.githubusercontent.com/gta6map/gta6map.github.io/main/readme.md). |

Los datos CC BY 4.0 **sí pueden convivir** con aportes CC BY-SA 4.0. Deben mantenerse las atribuciones y distinguirse los originales de las contribuciones propias. ShareAlike afecta a las adaptaciones y, cuando corresponda, a derechos sobre una base derivada; reunir los registros en un JSON no cambia automáticamente cada contenido BY a BY-SA. Tampoco convierte el código MIT ni el arte ajeno en material BY-SA. [FAQ de Creative Commons](https://creativecommons.org/faq/#can-i-include-a-work-licensed-with-cc-by-in-a-wikipedia-article-even-though-they-use-a-cc-by-sa-license), [CC BY-SA 4.0, secciones 3 y 4](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en).

### Inserción de datos de terceros

No encontré una inserción sin escapar de nombres o notas: fichas, resultados, láminas y tooltips aplican `esc()` o usan propiedades de texto.

Las URLs de fuentes sí se interpolan directamente en `href`. Actualmente proceden de constantes del importador, por lo que no encontré una vía de explotación desde los campos importados. Si después se incorporan URLs suministradas por fuentes o usuarios, deberán validarse por protocolo y construirse mediante propiedades del DOM. Escapar comillas no basta para rechazar una URL `javascript:`. [Ficha](<../../diseno/prototipo/app.js:547>), [lista de fuentes](<../../diseno/prototipo/app.js:830>).

## D-21. Zonas

Veredicto: se sostiene.

Objeción: seis zonas aproximadas son una división editorial manejable, pero no deben presentarse como límites oficiales comprobados. Tampoco basta que los IDs permanezcan iguales: cambiar los polígonos conservará los encontrados, pero modificará páginas, numeración y porcentajes.

Comprobé que los 9.471 puntos pertenecen a exactamente un polígono según el algoritmo actual. No encontré puntos asignados por el recurso al vértice más cercano ni puntos interiores a dos zonas.

Sí encontré una discrepancia reproducible: **52 puntos tienen una zona según el polígono y otra según la rejilla del visor**. Por ejemplo:

- `yellow-loot-box-477`: Vice City en los datos; Port Gellhorn en la rejilla.
- `magazine-132`: Vice City en los datos; Ambrosia en la rejilla.
- `card-liberty-city-swingers-004`: Leonida Keys en los datos; Grassrivers en la rejilla.

La rejilla clasifica cada celda por su centro y pierde precisión cerca de los límites.

Alternativa: conservar las seis zonas y usar la misma prueba de pertenencia tanto al importar como al consultar el centro visible. Con seis polígonos pequeños, la rejilla añade una segunda interpretación que hay que mantener. Definir además una regla para los puntos exactamente sobre un borde y registrar los cambios de límites.

Evidencia: [asignación por polígonos y rejilla](<../../diseno/herramientas/importar_fuentes.py:288>), [consulta del visor](<../../diseno/prototipo/app.js:376>) y comparación local de ambas clasificaciones.

## Datos [verificar]

- Cloudflare Pages no cobra solicitudes estáticas: confirmado. Son gratuitas e ilimitadas cuando no invocan Functions; estas tienen cuotas separadas. Fuente: [precios de Pages](https://developers.cloudflare.com/pages/functions/pricing/#static-asset-requests).

- Cloudflare Pages admite 20.000 archivos por sitio: confirmado para Free. Cada archivo admite hasta 25 MiB. El inventario actual contiene 838 teselas y 8.929.024 bytes, dentro de esos límites. Fuente: [límites oficiales](https://developers.cloudflare.com/pages/platform/limits/#files); inventario local para el tamaño actual.

- GitHub Pages admite un sitio de hasta 1 GB: confirmado para el sitio publicado. El repositorio fuente tiene una recomendación de tamaño distinta. También existe un límite blando de transferencia de 100 GB mensuales, relevante si se alojan teselas. Fuente: [límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits#usage-limits).

- Entrada en vigor de la Ley 21.719: confirmado el 15 de octubre de 2027 para las modificaciones principales, tras la modificación por Ley 21.855 publicada el 23 de noviembre de 2026. No corresponde aplicar automáticamente fechas anteriores citadas por documentos desactualizados. Fuente: [BCN, texto consolidado y disposición transitoria primera](https://www.bcn.cl/leychile/navegar?idNorma=1209272&idParte=10527470&idVersion=2027-10-15).

## Huecos

1. **Etapa 0: falta un alcance útil comprobado.** Los 9.471 registros confirman volumen, pero no completitud de una zona o categoría. Elegir un conjunto pequeño y comprobar que alguien puede encontrar sus elementos con esta base cartográfica antes de aceptar la semilla completa.

2. **Etapa 0: falta el registro prometido del mapa base.** No encontré `mapa/FUENTES.md`. La calibración tampoco identifica por hash el póster y los datos utilizados. Sin ese registro, sustituir archivos puede impedir reconstruir el resultado aprobado.

3. **Etapa 2: faltan versiones de las fuentes y trazabilidad suficiente.** La salida registra una fecha general y una fuente por punto, pero no los commits de entrada ni todas sus referencias. El importador descarta `source_urls` y simplifica la confianza. Conservar evidencia y verificación local por separado: los 31 marcados como dudosos no prueban que los otros 9.440 estén verificados en el juego.

4. **Etapa 2: falta trasladar las condiciones de los puntos importados.** Los cinco secretos propios de Leonida Secrets tienen precisión de lugar cercano, no exacta. Algunos textos incluyen horario o avance de historia, pero esos datos no se conservan como condiciones estructuradas. No deben comportarse como cinco posiciones exactas sin esa advertencia.

5. **Etapa 2: falta el tratamiento de spoilers en la importación.** La salida no incluye ese campo y contiene revelaciones narrativas en títulos y notas. El filtro posterior no podrá protegerlos correctamente si la importación no los clasifica.

6. **Etapa 2: el contrato de datos ya necesita una decisión de tamaño.** El JSON actual pesa 1.229.698 bytes, por encima del presupuesto de 1 MB de D-08. Incluye textos y metadatos que podrían separarse del resumen. No trasladarlo completo a producción sin resolver esa diferencia.

7. **Etapa 2: falta una publicación reproducible y recuperable de teselas.** El prototipo usa JPEG en orden `z/x/y`; D-05 prescribe WebP mediante libvips en orden `z/y/x`. Ambos pueden funcionar, pero el paso a producción necesita una configuración explícita y una comprobación de orientación, extensión y escala. Además, el script actual borra el destino antes de generar y no limita ese destino a una carpeta segura. Generar en una carpeta nueva y publicar después evita perder la versión anterior ante un fallo. [Script actual](<../../diseno/herramientas/teselar-poster.ps1:48>).

## Contradicciones

- `PLAN.md`, Etapa 2 y tabla de riesgos, sigue describiendo una semilla de gtadb.org más carga propia. D-18 y el prototipo utilizan cuatro fuentes, con OGM como fuente principal. El plan debe reflejar sus dependencias, atribuciones y actualización.

- D-07 promete identificadores que nunca cambian. `docs/fuentes-de-datos.md` acepta expresamente que un cambio de ID de origen haga perder progreso. Esa consecuencia contradice la garantía y necesita el registro de identidad descrito arriba.

- D-07 da el marco por confirmado, mientras la propia decisión exige controles independientes con tolerancia escrita. El material guardado permite reproducir el ajuste, pero no contiene el resultado cuantificado de esa validación.

- D-18 exige registrar fecha e identificador de origen en cada importación. La salida actual utiliza el ID de origen como identidad del punto y solo conserva una fecha general de generación; no identifica la revisión de cada fuente.

- `docs/fuentes-de-datos.md` descarta otra fuente porque sus posiciones aproximadas no sirven para marcar progreso, pero incluye cinco secretos con precisión de lugar cercano. Puede haber una razón editorial para admitirlos, pero debe aplicarse un criterio común y distinguirlos de posiciones exactas.

- La evaluación de gtadb en D-02 afirma un máximo de zoom 3. La documentación local de Leonida Secrets menciona niveles 0 a 6. No pude resolver cuál corresponde al conjunto actualmente disponible; la conclusión debe identificar la ruta y revisión evaluadas antes de descartar esa alternativa.