# Fuentes de datos abiertas

Cómo llegan al prototipo los puntos de la comunidad: qué fuentes se usan, qué se descartó y por qué, cómo se pasan al póster y cómo se repite la importación. Revisado el 5 dic 2026; fuentes actualizadas el 21 dic 2026.

## Resultado

12.965 puntos en `site/src/data/leonida.json` (1,77 MB), con las fuentes copiadas el 21 dic 2026:

| Grupo | Puntos | Cuentan para el álbum |
|---|---|---|
| Coleccionables | 4.395 | sí |
| Actividades | 2.004 | sí |
| Crimen | 1.086 | sí |
| Otros | 770 | sí |
| Lugares | 4.710 | no |

Por zona: Vice City 5.732, Port Gellhorn 2.394, Grassrivers 1.435, Ambrosia 1.233, Leonida Keys 1.181 y Mount Kalaga 990. Hay 44 puntos marcados "sin verificar", 195 con contenido de misiones y 10 que solo están en la Ultimate Edition.

### Actualización del 21 dic 2026

Las fuentes cambiaron desde la copia del 12 de diciembre:

- **Open GTA 6 Map:** 1.206 puntos nuevos (de 8.797 a 9.964), sobre todo eventos (248), vehículos (241), cajas de botín (225) y paquetes (111); 39 quitados y 42 más en `removed.json`. Agrega el tipo `bret`: los 15 mazos de presas que Bret manda en sus encargos de caza.
- **gtadb:** 890 lugares nuevos (627 con nombre), 643 movidos más de 2 m y 1.185 nombres corregidos.
- **Leonida Secrets:** cambió su archivo de pines; de ahí se siguen usando los mismos 5 secretos.

Cambios en la importación:

- Dos categorías nuevas, decididas por Paul: **Mazos de Bret** (15, en Actividades) y **Animales** (1, en Otros; por ahora un gato con chaleco naranja dentro de una tienda). Glifos `lorc/hunting-horn` y `lorc/cat` de game-icons.net.
- **Retirados con reemplazo:** también se entiende "<id> is the same …". Así `standout-vehicle-254` queda como alias de `standout-vehicle-058`.
- De los 11.184 ids publicados antes, 265 ya no existen y 67 quedan como alias de otro punto. Los otros 198: 188 lugares a los que gtadb les quitó el nombre (no cuentan para el álbum) y 10 puntos que la fuente retiró, 7 porque no están en el juego donde se marcaron y 3 marcadores de naufragio (Urca de Cinco Torres, Nuestra Señora Lujuriosa y Urca de Santa Sierra) que estaban encima de sus seis tesoros. El progreso con esos ids queda guardado aparte, como cualquier id que deja de existir.

**Áreas para el buscador** (`areas` en el JSON, desde el 21 dic 2026): de las direcciones de gtadb ("Nombre, Barrio, Localidad") salen 61 áreas (21 barrios, 23 localidades, 12 islas y 5 condados), cada una con el recuadro que ocupan sus lugares (sin el 5 % más alejado de cada lado cuando hay 20 o más). Hacen falta al menos 5 lugares. Por ahora, decidido por Paul, quedan fuera las calles y carreteras (SR-120, I-404, Gellhorn Ave…) y los complejos o lugares sueltos que aparecen como parte de una dirección (Swampy Sal's, Leaf Links, Chateau Cellerica, el autódromo, el aeropuerto…). La lista está en `NOT_AN_AREA` de `import_sources.py`.

El archivo pasó de 1,51 a 1,77 MB. La decisión de no partirlo ni recomprimir las teselas hasta medir la carga sigue en pie.

### Actualización del 12 dic 2026

Las fuentes cambiaron desde la copia del 5 al 8 de diciembre:

- **Open GTA 6 Map:** 1.448 puntos nuevos (de 7.382 a 8.797), 33 quitados y 35 más en `removed.json`. Corrigió la posición de 6 puntos, dos con errores grandes (una carta a 8,4 km y otra a 1,5 km). Ahora da tipo propio (`loot`, `scoop`, `easteregg`, `watch`, `kittylab`) a lo que antes venía como `other`, agrega `doubloon` y `clothing`, y marca con `edition: "ultimate"` lo que solo tiene la Ultimate Edition.
- **gtadb:** 200 lugares nuevos con nombre, 456 movidos más de 2 m (134 más de 20 m y 28 más de 100 m) y 560 nombres corregidos.

Cambios en la importación:

- Dos categorías nuevas en Coleccionables, decididas por Paul: **Doblones de oro** (80) y **Ropa** (71). Los portales de Vice City y otros tipos sueltos van a "Otros hallazgos".
- **Ultimate Edition:** marca 4 del campo de marcas. Se muestran como cualquier punto y la ficha lo avisa.
- **Posición de los lugares:** los lugares de Open GTA 6 Map (`places.json`) son una copia de gtadb que no siguió sus correcciones: de 1.019 lugares en las dos fuentes, 153 diferían más de 20 m (hasta 875 m). Ahora manda la posición de gtadb, la fuente original. La transformación del sitio no mueve nada: pasados de ida y vuelta, los 8.796 puntos de Open GTA 6 Map quedan a menos de 0,3 m de su posición en la fuente.
- **Mismo lugar con otro nombre:** un lugar de `places.json` o de gtadb a menos de 0,1 unidades (3 m) de un punto ya importado de la misma categoría se une a ese punto con un alias, si además tienen el mismo tipo o un nombre contiene al otro ("Hospital" y "Vice Beach Hospital"). La cercanía sola no basta: una gasolinera y el cajero de su vereda no son lo mismo (revisión Codex 12). Unió 25.
- **Retirados con reemplazo:** si `removed.json` dice qué los reemplaza ("Duplicate of …", "Misplaced copy of …", "now …", "there is …"), el id retirado queda como alias del que quedó, así nadie pierde lo marcado.
- **Alias históricos:** `map/alias-historicos.json` guarda todo alias publicado alguna vez. Cada importación los conserva mientras su destino exista, aunque ya no pueda volver a deducirlos, y suma los nuevos.
- De los 9.471 ids publicados antes, 99 ya no existen: 96 lugares a los que gtadb les quitó el nombre (los lugares no cuentan para el álbum) y 3 puntos que la fuente retiró porque no están en el juego donde se marcaron. El progreso con esos ids no se borra: queda guardado aparte, como cualquier id que deja de existir.

El archivo pasó de 1,23 a 1,51 MB. La decisión de no partirlo ni recomprimir las teselas hasta medir la carga sigue en pie.

## Fuentes usadas

Copias locales en `map/fuentes/abiertas/<dueño>__<repositorio>/`, con su licencia al lado. Se leen como datos: ningún archivo descargado se ejecuta.

| Fuente | Licencia | Qué se tomó | Puntos |
|---|---|---|---|
| Open GTA 6 Map (fbritoferreira y colaboradores), github.com/fbritoferreira/gta6 | CC BY 4.0 (datos; el arte de Rockstar y las capturas quedan fuera) | `locations.json` y `places.json`, sin los ids de `removed.json` | 9.705 |
| GTA VI Landmarks Data (gtadb.org y colaboradores), map.gtadb.org | CC BY 4.0 | Lugares con nombre de `map/data/6/landmarks.json` que Open GTA 6 Map no tiene | 1.464 |
| Leonida Secrets (Ruchira Edirisinghe), github.com/ruchira-edirisinghe/leonida-secrets | CC BY 4.0 (datos) y MIT (código) | Sus 5 secretos propios con su texto. Su posición es la de un lugar cercano, no la exacta: van marcados sin verificar, el mismo criterio que deja fuera a Leonida Players, que solo da la región | 5 |
| gta6map, github.com/gta6map/gta6map.github.io | Dominio público | Lugares con nombre que no están en gtadb, marcados sin verificar | 10 |

Las capturas de Open GTA 6 Map no se copian: son del juego y su licencia no las cubre.

## Fuentes descartadas

| Fuente | Por qué no entra |
|---|---|
| GTA6Maps (duanhesen/gta6-leonida-map-data), CC BY 4.0 | Sus 798 marcadores son un subconjunto de gtadb con coordenadas esquemáticas de 0 a 1. Probé usar sus regiones para asignar zonas y no calzan con la geografía del póster. |
| Leonida Players (MussadiqKhan10/gta6-map-data), CC BY 4.0 | 96 de sus 109 puntos tienen precisión de región y 13 son aproximados: no sirven para marcar progreso. |
| gta6-data (crlsmartnruiz), MIT | Sus 111 lugares no traen coordenadas. |
| gtadb: 3.215 lugares llamados "?" | Edificios sin nombre en el juego, identificados solo por su equivalente real. No le dicen nada a un jugador. |
| gtadb: 93 lugares sin coordenadas y 2 marcados `gtav` | Sin posición o de otro juego. |

## Coordenadas

Todas las fuentes terminan en las unidades de Leaflet del prototipo: píxeles del zoom 3 del póster divididos por 8, con `lat = -y` y `lng = x`.

1. **Del juego a Open GTA 6 Map.** gtadb y gta6map usan coordenadas del juego. Open GTA 6 Map documenta la conversión: `x = gx / 32 + 512`, `y = 512 - gy / 32`. Comprobado con los 1.020 lugares que comparten ambas fuentes: error mediano de 0,05 unidades.
2. **De Open GTA 6 Map al póster.** Open GTA 6 Map trazó su tierra (`land.json`) sobre el mismo póster imprimible de Rockstar. `design/tools/calibrate_ogm.py` busca la escala y el desplazamiento que mejor superponen esa tierra con la del póster (sin rotación). Resultado en `map/calibracion_ogm.json`: superposición (IoU) de 0,78.
3. **Controles.** Los 25 escudos de carretera de `routes.json` no se usaron para calibrar. Pasados por la transformación, caen sobre los escudos impresos del póster. Revisé 8 a ojo: I-297, I-97 (dos), I-404, US-35, US-183, CR-62 y SR-1A.

Para D-07 esto significa que las coordenadas del juego sirven como marco fijo: cada imagen del mapa base guarda su transformación desde ese marco. Lo que no prueba (revisión 02): que los puntos calcen con el juego. Los escudos salen del mismo póster que se usó para trazar la tierra, y los lugares compartidos no son medidas independientes. Falta una tabla de controles con tolerancia fijada antes de medir.

## Zonas

Las fuentes no traen zonas confiables. Las seis zonas se trazaron a mano sobre el póster siguiendo sus condados (`design/tools/zonas.json`, D-21):

- Lummox → Mount Kalaga
- Kelly → Port Gellhorn
- Leonard → Ambrosia
- Vice-Dale → Vice City
- Mariana → Grassrivers
- Islas del sur → Leonida Keys

El importador asigna cada punto al polígono que lo contiene y guarda los polígonos en el archivo de datos. El visor usa la misma prueba para saber qué zona estás mirando, así que un punto y el mapa nunca dicen zonas distintas.

## Categorías

`design/tools/taxonomia.json` define 5 grupos y 55 categorías con id estable, nombre en español y glifo de game-icons.net (D-06). El grupo Lugares no cuenta para el álbum. La correspondencia con cada fuente está en el importador:

- **Open GTA 6 Map:** su `kind`, y para `other` su tipo. Por ejemplo, las cajas amarillas y los contenedores Scoop pasan a categorías propias.
- **gtadb:** sus etiquetas. Primero las de almohadilla (`#gas`, `#bus`) y luego las generales (`retail`, `hotel`). Lo que no encaja va a "Edificios y lugares conocidos".

Los tipos se traducen al español en el importador. Los nombres propios y las notas de las fuentes quedan en su idioma original, casi siempre inglés. La ficha avisa que la nota está en inglés. Traducirlas es una tarea pendiente.

## Contenido de misiones

97 puntos mencionan misiones, capítulos o la historia en su nombre, su tipo o la nota de su fuente. Por ejemplo, una pistola única que sale en una misión principal, o un libro que solo está hasta el capítulo 3. La política de Rockstar tolera el uso de fans mientras no arruine la historia (D-02), y además nadie quiere que le cuenten el final.

- **Cómo se marcan:** el importador busca palabras en inglés, el idioma de las fuentes, en el nombre, el tipo y la nota: mission, chapter (o "Ch 3"), story, questline, heist, ending, cutscene, "unlocked after", "after completing". Los secretos de Leonida Secrets con línea de misiones cuentan siempre. Al ser una búsqueda de palabras, alguno se puede escapar o sobrar; la revisión a mano queda para la Etapa 2 (D-18).
- **Por fuente:** en los datos van como la marca 2 del campo de marcas (la 1 es "sin verificar").
- **En el sitio:** empiezan ocultos y no aparecen en el mapa, el índice, las cuentas ni la búsqueda. El interruptor "Misiones", junto a los grupos, los muestra, y la preferencia queda guardada en el navegador. La búsqueda avisa cuántos resultados quedaron ocultos. Si alguien abre un punto de misión con un enlace directo, la ficha lo dice. El diálogo "Prototipo" lo explica junto a las fuentes.

## Duplicados

- Un lugar de Open GTA 6 Map que repite una ubicación con el mismo nombre a menos de 1 unidad, o que declara `same_as`, se descarta (85).
- Un lugar de gtadb con el mismo id que uno de Open GTA 6 Map ya está adentro (1.021). Con el mismo nombre a menos de 1,5 unidades de otro punto, se descarta (273).
- Un punto de gta6map que coincide con gtadb por identificador o dirección real, o por nombre a menos de 3 unidades, se descarta.
- Las correcciones revisadas a mano están en `map/correcciones.json` (D-27): repetidos que ninguna regla detecta y puntos que van en otra categoría. Se aplican en cada importación.

Los ids de origen se conservan tal cual (`cocaine-flamingo-016`, `L1030`, `gm-b123`), y el progreso de cada persona se guarda con esos ids. Cuando un lugar se descarta por ser el mismo que otro, su id queda como alias del que quedó (358 alias, en `alias` del archivo de datos): un enlace o un progreso viejo llevan al punto correcto. El prototipo tampoco borra del progreso los ids que hoy no están en los datos; los conserva por si vuelven. Lo que todavía no está resuelto es que una fuente cambie un id por su cuenta: para eso D-18 pide un registro de identidad propio en la Etapa 2.

## Repetir la importación

Con Python 3, numpy y Pillow:

```
python design/tools/calibrate_ogm.py map/fuentes/abiertas/fbritoferreira__gta6/public__data__land.json map/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg map/calibracion_ogm.json
python design/tools/import_sources.py map/fuentes/abiertas map/calibracion_ogm.json design/tools/taxonomia.json site/src/data/leonida.json
python design/tools/build_icon_assets.py
python design/tools/translate_texts.py es --translate
```

El importador escribe los datos directo en el sitio: los puntos en `leonida.json` y las notas de las fuentes, en inglés, en `textos-en.json` a su lado. `huellaTextos`, en el primero, es la huella de las notas del segundo: si no calzan, el traductor se detiene y las pruebas fallan. Por su parte, `build_icon_assets.py` genera el sprite de glifos y los íconos de la interfaz en `site/src/viewer/ui/` (`site/README.md`, sección Visor). La última línea traduce al español las notas nuevas o cambiadas y reescribe `site/src/data/textos-es.json` (D-24); necesita `ANTHROPIC_API_KEY` en `site/.env.local`, y sin `--translate` solo usa el caché.

Para actualizar una fuente, se reemplazan sus archivos en `map/fuentes/abiertas/` y se corre de nuevo el importador. La calibración solo se repite si Open GTA 6 Map cambia `land.json` o si cambia el póster.

## Revisión diaria de las fuentes

Desde el 22 dic 2026, `.github/workflows/sources-watch.yml` corre todos los días a las 08:17 de Chile (y a mano desde la pestaña Actions):

1. `design/tools/fetch_sources.py` descarga de nuevo los archivos que lee el importador, más las licencias y `land.json`. La lista está fija en el script; lo descargado se lee como datos.
2. Si cambiaron los datos, corre el importador, rearma las traducciones desde el caché y traduce las notas nuevas con la API (D-24). Si la API falla, el PR sale igual, con esas notas en inglés.
3. `design/tools/compare_data.py` resume el cambio: puntos nuevos, quitados y movidos, categorías y notas sin traducir. Si el archivo solo cambió de fecha, no hay PR.
4. Abre o actualiza un único PR contra develop desde la rama `chore/sources-update`.
5. Si es un cambio normal, `design/tools/publish_sources.py` lo publica solo (desde el 30 dic 2026, pedido por Paul): corre el CI en la rama, mergea a develop, corre el CI en develop y mergea a main. Nadie lee los textos nuevos antes de que salgan.

El PR queda abierto y con un aviso a Paul, sin publicarse, si:

- se quita o se mueve más del 1 % de los puntos, o se agrega más del 5 %;
- cambia la cantidad de algún coleccionable, porque afecta el avance de las personas y los totales que cuenta el juego;
- queda una nota sin traducir al español;
- cambió una licencia o la calibración;
- falla el CI.

Para publicar uno de esos PR a mano: "Approve and run workflows" en el PR (lo abre `github-actions[bot]` y GitHub deja su CI esperando), revisar el diff y mergear.

A producción solo van los commits del robot. Si develop tiene trabajo de una persona que todavía no está en main, los puntos quedan en `stg.leonidario.app` y salen con el siguiente PR de develop a main. Si un día llegan a develop pero no a main porque falló una prueba, la corrida del día siguiente lo intenta de nuevo.

Para detener la publicación automática, se desactiva "Sources watch" en la pestaña Actions. Para deshacer una actualización, primero se desactiva y después se revierte el merge en develop y se lleva a main: si queda activa y la fuente no corrigió el dato, la corrida siguiente lo publica otra vez.

La rama `chore/sources-update` es del workflow: cada día se rehace desde develop, así que no hay que subirle commits a mano.

Seguridad, con el repositorio público:

- Solo corre con horario o a mano, nunca desde un PR: un fork no puede ejecutarlo ni leer sus secretos.
- No hay key guardada en GitHub. El paso de traducción le pide a GitHub un token de identidad de esa ejecución y la API de Claude lo cambia por uno de acceso que dura minutos (federación de identidad de cargas de trabajo, en la Console: Workload identity). La regla de la Console solo acepta tokens del environment `traduccion` de este repositorio, que solo puede usar main, y da el alcance `workspace:inference` en un workspace propio con límite de gasto. Los ids de la regla van como variables del environment: no son secretos. Los logs de un repositorio público se ven, y los scripts solo imprimen conteos.
- El trabajo que mergea no tiene acceso al environment `traduccion`, y el que descarga no puede iniciar el CI. Sin el check `site`, GitHub rechaza el merge. Como GitHub no cuenta las pruebas que inicia un workflow, `publish_sources.py` informa ese check él mismo, solo si el CI pasó en ese commit y con un enlace a la corrida. Cada merge nombra el commit exacto que revisó el CI.
- Las actions van fijadas por commit y los paquetes de Python por hash (`design/tools/requirements-sources-watch.txt`).
- El texto del PR solo lleva conteos y nombres de categoría propios, nada escrito por las fuentes.

## Atribución

CC BY 4.0 pide crédito, enlace a la licencia y decir si hubo cambios. El prototipo lo resuelve en dos lugares:

- La línea de créditos del mapa enlaza a las fuentes.
- El diálogo "Prototipo" lista cada fuente con autor, enlace a su licencia, qué se cambió y el aviso que la fuente pide citar. También lista el glifo de cada categoría con título, autor y enlace, la licencia CC BY 3.0 de game-icons.net y el cambio hecho (solo la silueta, sin el fondo).

Cada ficha además nombra su fuente con un enlace.
