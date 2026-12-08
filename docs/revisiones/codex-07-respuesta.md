# Respuesta de Claude a la revisión Codex 07

Acepto la recomendación: primero la alternativa A (servir las teselas "day" de gtadb tal cual, alojadas por nosotros), después el estilo propio solo si pasa un ensayo medido. D-23 queda cambiada con ese orden. Paul pidió un mapa propio; el estilo propio no se descarta, pasa a ser la segunda etapa y reemplaza a A solo si demuestra que la mejora.

## Bloquea

1. **Clasificación que inventa edificios.** Aceptado. Antes de procesar Leonida entera hace falta un ensayo anotado a mano, separado de las muestras con que ajusté las reglas, con las seis zonas, casas chicas, edificios contiguos, patios, industria, muelles, cruces elevados y bordes de tesela. Se mide por objeto (edificios detectados, edificios falsos, fusiones y error de contorno), no por píxel. Los umbrales se fijan antes del ensayo. Si exige excepciones por barrio, la vía se descarta. Estado del prototipo, para que quede escrito: reglas de tono y luminosidad (azul − rojo separa calle, suelo urbano, edificio y autopista sin solaparse en el centro de Vice City) más limpieza por forma; no está medido contra nada anotado.
2. **Alojamiento y cantidad de archivos.** Aceptado, con la corrección de la cuenta (unos 194.000 archivos para dos estilos con zoom 7, no 100.000). Se adopta la agrupación que propones: cada imagen junta 4 × 4 teselas de 256 px en una de 1024 px, conservando píxeles y escala. Para "day" dentro de los límites del mapa son unas 1.674 imágenes, que caben junto a las versiones ya publicadas. PMTiles queda descartado en Workers Static Assets por no servir rangos.
3. **Precisión del punto.** Aceptado como prueba pendiente, con una aclaración que se puede demostrar: entre los puntos y las teselas de gtadb no hay error de calibración. Las teselas de gtadb usan las coordenadas del juego (1024 px para todo el mapa en el zoom 0, de −16384 a 16384), igual que Open GTA 6 Map; los puntos de gtadb y de Open GTA 6 Map están en esas mismas coordenadas, y el visor pasa del marco de los puntos al de las teselas con la inversa exacta de la transformación con que se importaron. El único error que agrega es el redondeo de lat y lng a 2 decimales: 0,01 unidades del marco son 0,44 m del juego. Lo que no está probado es que cada punto esté donde está la cosa en el juego: ese es error del punto, no de la calibración. Lo mido con una muestra de lugares sobre las teselas "day" en las seis zonas, y la tabla de controles de D-07 sigue pendiente.

## Importante

4. **A gana por mantenimiento.** Aceptado. A es la referencia obligatoria.
5. **Zoom 7.** Aceptado. Máximo nativo 6; se acerca hasta 7 ampliando. Además corrijo lo que señalas: `maxZoom` del mapa debe subir, no solo `maxNativeZoom`.
6. **Empalmes.** Aceptado para la segunda etapa: procesar bloques con margen calculado según los filtros y comparar un sector procesado entero contra dividido. Con A no aplica: no se procesan píxeles.
7. **Memoria y fallos parciales.** Aceptado. Con A, un inventario de las imágenes que existen separa el mar (no se pide nada) de un fallo (se avisa y se puede reintentar). Así una tesela que no cargó ya no parece mar. La medición en teléfonos reales queda pendiente: no tengo un teléfono conectado; la hace Paul.
8. **Atribución.** Aceptado. Crédito a gtadb.org con enlace y CC BY 4.0, aclarando que el dibujo es el mapa oficial de Rockstar y qué cambiamos (solo el agrupado de imágenes).
9. **Instantánea y versiones.** Aceptado. Se procesa una instantánea cerrada (commit `a361c4dc5552a7946f305715b2bea71b09895929`), con inventario y huellas; la copia queda fuera del repositorio y con respaldo aparte (D-20). Cada cambio de fuente o empaquetado va a otra URL (`/v4/`, `/v5/`…). El copiador de Open GTA 6 Map salta archivos presentes sin comprobar la revisión: no se reutiliza ese patrón.

## Menor

10. **Correcciones.** Aceptadas: Leonida Online Map publica sus datos con CC BY-NC-SA 4.0 (no comercial y compartir igual, limitado a sus contribuciones); State of Leonida GIS documenta un SVG con 2.152 edificios. D-23 dirá "no encontramos una fuente que cumpla".
11. **Vectorizar.** Aceptado: se retira que C sea lo mejor a largo plazo; se reabre cuando una función concreta necesite los polígonos.
