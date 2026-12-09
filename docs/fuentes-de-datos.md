# Fuentes de datos abiertas

Cómo llegan al prototipo los puntos de la comunidad: qué fuentes se usan, qué se descartó y por qué, cómo se pasan al póster y cómo se repite la importación. Revisado el 5 dic 2026.

## Resultado

9.471 puntos en `diseno/prototipo/datos/leonida.json` (1,23 MB, más que el presupuesto de 1 MB de D-08; se resuelve al separar textos en la Etapa 2):

| Grupo | Puntos | Cuentan para el álbum |
|---|---|---|
| Coleccionables | 2.955 | sí |
| Actividades | 1.427 | sí |
| Crimen | 1.014 | sí |
| Otros | 397 | sí |
| Lugares | 3.678 | no |

Por zona: Vice City 4.202, Port Gellhorn 1.822, Grassrivers 964, Leonida Keys 865, Ambrosia 813 y Mount Kalaga 805. Hay 31 puntos marcados "sin verificar".

## Fuentes usadas

Copias locales en `mapa/fuentes/abiertas/<dueño>__<repositorio>/`, con su licencia al lado. Se leen como datos: ningún archivo descargado se ejecuta.

| Fuente | Licencia | Qué se tomó | Puntos |
|---|---|---|---|
| Open GTA 6 Map (fbritoferreira y colaboradores), github.com/fbritoferreira/gta6 | CC BY 4.0 (datos; el arte de Rockstar y las capturas quedan fuera) | `locations.json` y `places.json`, sin los ids de `removed.json` | 8.318 |
| GTA VI Landmarks Data (gtadb.org y colaboradores), map.gtadb.org | CC BY 4.0 | Lugares con nombre de `map/data/6/landmarks.json` que Open GTA 6 Map no tiene | 1.138 |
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
2. **De Open GTA 6 Map al póster.** Open GTA 6 Map trazó su tierra (`land.json`) sobre el mismo póster imprimible de Rockstar. `diseno/herramientas/calibrar_ogm.py` busca la escala y el desplazamiento que mejor superponen esa tierra con la del póster (sin rotación). Resultado en `mapa/calibracion_ogm.json`: superposición (IoU) de 0,78.
3. **Controles.** Los 25 escudos de carretera de `routes.json` no se usaron para calibrar. Pasados por la transformación, caen sobre los escudos impresos del póster. Revisé 8 a ojo: I-297, I-97 (dos), I-404, US-35, US-183, CR-62 y SR-1A.

Para D-07 esto significa que las coordenadas del juego sirven como marco fijo: cada imagen del mapa base guarda su transformación desde ese marco. Lo que no prueba (revisión 02): que los puntos calcen con el juego. Los escudos salen del mismo póster que se usó para trazar la tierra, y los lugares compartidos no son medidas independientes. Falta una tabla de controles con tolerancia fijada antes de medir.

## Zonas

Las fuentes no traen zonas confiables. Las seis zonas se trazaron a mano sobre el póster siguiendo sus condados (`diseno/herramientas/zonas.json`, D-21):

- Lummox → Mount Kalaga
- Kelly → Port Gellhorn
- Leonard → Ambrosia
- Vice-Dale → Vice City
- Mariana → Grassrivers
- Islas del sur → Leonida Keys

El importador asigna cada punto al polígono que lo contiene y guarda los polígonos en el archivo de datos. El visor usa la misma prueba para saber qué zona estás mirando, así que un punto y el mapa nunca dicen zonas distintas.

## Categorías

`diseno/herramientas/taxonomia.json` define 5 grupos y 53 categorías con id estable, nombre en español y glifo de game-icons.net (D-06). El grupo Lugares no cuenta para el álbum. La correspondencia con cada fuente está en el importador:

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

Los ids de origen se conservan tal cual (`cocaine-flamingo-016`, `L1030`, `gm-b123`), y el progreso de cada persona se guarda con esos ids. Cuando un lugar se descarta por ser el mismo que otro, su id queda como alias del que quedó (358 alias, en `alias` del archivo de datos): un enlace o un progreso viejo llevan al punto correcto. El prototipo tampoco borra del progreso los ids que hoy no están en los datos; los conserva por si vuelven. Lo que todavía no está resuelto es que una fuente cambie un id por su cuenta: para eso D-18 pide un registro de identidad propio en la Etapa 2.

## Repetir la importación

Con Python 3, numpy y Pillow:

```
python diseno/herramientas/calibrar_ogm.py mapa/fuentes/abiertas/fbritoferreira__gta6/public__data__land.json mapa/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg mapa/calibracion_ogm.json
python diseno/herramientas/importar_fuentes.py mapa/fuentes/abiertas mapa/calibracion_ogm.json diseno/herramientas/taxonomia.json diseno/prototipo/datos/leonida.json
python diseno/herramientas/generar_iconos.py diseno/prototipo diseno/herramientas/taxonomia.json
cp diseno/prototipo/datos/leonida.json sitio/src/datos/leonida.json
cd sitio && node scripts/glifos-desde-prototipo.mjs
```

Las dos últimas líneas llevan los datos y los íconos al sitio en Astro (`sitio/README.md`, sección Visor).

Para actualizar una fuente, se reemplazan sus archivos en `mapa/fuentes/abiertas/` y se corre de nuevo el importador. La calibración solo se repite si Open GTA 6 Map cambia `land.json` o si cambia el póster.

## Atribución

CC BY 4.0 pide crédito, enlace a la licencia y decir si hubo cambios. El prototipo lo resuelve en dos lugares:

- La línea de créditos del mapa enlaza a las fuentes.
- El diálogo "Prototipo" lista cada fuente con autor, enlace a su licencia, qué se cambió y el aviso que la fuente pide citar. También lista el glifo de cada categoría con título, autor y enlace, la licencia CC BY 3.0 de game-icons.net y el cambio hecho (solo la silueta, sin el fondo).

Cada ficha además nombra su fuente con un enlace.
