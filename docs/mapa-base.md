# Cómo se hace el mapa interactivo

El mapa tiene cuatro capas.

| Capa | Qué es | Quién la hace |
|---|---|---|
| 1. Imagen maestra | Una imagen grande del mapa completo | Claude evalúa fuentes publicadas; tú capturas solo si hace falta |
| 2. Teselas | La imagen maestra cortada en cuadrados por nivel de zoom, para que el navegador baje solo lo que se ve | Script |
| 3. Visor | Leaflet: zoom, arrastre, límites del mapa | Claude |
| 4. Puntos y filtros | Los marcadores encima del mapa | Claude el código; los datos vienen de gtadb.org y de ti |

Las capas 2 a 4 se construyen con una imagen de prueba mientras se elige la imagen maestra.

Las imágenes del mapa no se suben al repositorio de la aplicación. Viven en `map/` (excluida en `.gitignore`), con copia fuera de la PC (D-20). Solo se publican las teselas.

## Paso 0. Elegir la fuente (Etapa 0, D-02)

Se evalúan en este orden:

1. El póster oficial "Leonida Map & Cover Art Poster" de la página de arte de GTA VI de Rockstar. Claude lo descarga y mide resolución y detalle.
2. Las teselas de GTA VI de gtadb.org (CC BY 4.0), obtenidas con `git` desde su repositorio (`maps/tiles/6`). Claude revisa resolución, cobertura y sistema de coordenadas.
3. Capturas propias (pasos 1 y 2), solo si las anteriores no sirven.

Criterios: legibilidad al zoom máximo, precisión comparada contra lugares conocidos, y condiciones de uso. La fuente elegida se registra en `map/FUENTES.md` con URL, fecha, licencia o condiciones y versión.

## Paso 1. Prueba chica de capturas (solo si hace falta)

Antes de capturar todo, revisa esto en el juego. Nada de esta lista está confirmado para GTA VI; hay que mirarlo:

- El zoom máximo del menú de mapa, y si a ese zoom la imagen se ve nítida.
- Si se pueden ocultar los íconos, la leyenda o el cursor.
- Qué partes de la pantalla quedan fijas cuando mueves el mapa (leyenda, botones, bordes). Esas zonas se recortan de cada captura antes de unirlas, porque el programa que une las imágenes las confunde con detalles del mapa.
- La resolución de las capturas de tu consola. Si los ajustes de captura ofrecen 4K y PNG, úsalos.

Después toma 4 capturas en una cuadrícula de 2 por 2, al zoom máximo, con más o menos un tercio de solapamiento entre capturas vecinas. Pásalas a la PC (app de PlayStation o de Xbox, o un USB) y déjalas en `map/capturas/prueba/`. Claude prueba unirlas y te dice si el método sirve.

## Paso 2. Captura completa (solo si hace falta)

- Recorre el mapa en filas: de izquierda a derecha y de arriba abajo, sin cambiar el zoom.
- Mantén el solapamiento de un tercio. Si dudas, que sobre.
- Anota cuántas capturas tiene cada fila, o renombra los archivos por fila y columna (`f03-c07.png`).
- Las capturas de puro mar no tienen detalles para alinearlas. Si el borde del mapa es todo agua, no lo captures: se rellena con el color del mar.
- Para calcular el tamaño: con capturas 4K y un tercio de solapamiento, una cuadrícula de 10 por 10 da una imagen de unos 27.000 por 15.000 píxeles. Es un ejemplo de cálculo, no una medida del mapa real.

## Paso 3. Unión (Claude, solo con capturas)

- Un script con OpenCV en modo SCANS, que está pensado para imágenes planas y no corrige perspectiva. Si falla en alguna zona, Hugin (gratuito) en modo mosaico para alinear a mano lo difícil.
- Resultado: `map/maestra/v1.png` y un archivo con su tamaño en píxeles.
- Revisión a ojo: costuras, partes repetidas, huecos.

## Paso 4. Calibración (D-07)

- Cada imagen maestra se calibra contra el marco de referencia fijo: las coordenadas del juego que usa gtadb.org, o la imagen v1 si esas no resultan consistentes.
- Se registra origen, ejes, extensión, dimensiones, relleno, la transformación y los puntos de control usados.
- La calibración se valida con otros puntos de control, independientes y repartidos por todo el mapa, contra una tolerancia escrita antes de medir.
- Una imagen nueva se recalibra; los puntos no se mueven. Las calibraciones anteriores se conservan.

## Paso 5. Teselas (D-05)

```
vips dzsave map/maestra/v1.png teselas/v1 --layout google --suffix .webp[Q=80]
```

- La disposición de Google escribe `{z}/{y}/{x}`, así que la plantilla de Leaflet usa ese orden: `https://<sitio>.pages.dev/v1/{z}/{y}/{x}.webp`.
- libvips rellena el lienzo para completar la pirámide. Ese relleno se anota en la calibración.
- Antes de publicar, el script cuenta archivos y bytes por nivel de zoom.
- Las teselas se publican en Cloudflare Pages con un script, desde una carpeta aparte del repositorio de la aplicación.

## Anexo. Cortar el póster en teselas

Así se hizo el primer mapa base. Desde el 8 dic 2026 el sitio usa las teselas de gtadb.org (D-23), que agrupa `design/tools/group_gtadb_tiles.py`; este método queda por si hace falta volver al póster.

1. Baja la versión "Printable" del "Leonida Map & Cover Art Poster" desde [rockstargames.com/VI](https://www.rockstargames.com/VI/downloads) y guarda el JPG en `map/fuentes/imprimible/Leonida_Map_Poster_Printable.jpg`.
2. Pásalo a sRGB (requiere Pillow):
   ```sh
   python design/tools/poster_to_srgb.py map/fuentes/imprimible/Leonida_Map_Poster_Printable.jpg map/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg
   ```
3. Córtalo en teselas (PowerShell 7 en Windows):
   ```sh
   pwsh design/tools/tile-poster.ps1 -SourcePath map/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg
   ```
   Quedan en `map/teselas-poster/v1/`, que Git ignora. Las huellas del póster usado están en [`map/FUENTES.md`](../map/FUENTES.md).
