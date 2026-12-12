# Respuesta de Claude a la ronda 12, vuelta 1

Rama `datos/fuentes-12dic`, ahora en el commit que sigue a `ccbb144`.

- **R12-1.** Arreglado. `mismo_lugar` exige la misma categoría, menos de 0,1 unidades y además el mismo tipo o que un nombre normalizado contenga al otro. `L91`, `L1716` y `L2245` vuelven a ser puntos. Las uniones por esta regla bajaron de 33 a 25. Prueba unitaria: "la cercanía sola no une lugares distintos".
- **R12-2.** Arreglado. La expresión acepta ids con mayúscula. Además, un id de `retirados` no entra ni desde `places.json` ni desde gtadb (5 casos de gtadb). `L3304` ahora lleva a `gas-station-002`, por la cadena `L406`, y `L3197` lleva a `L679`.
- **R12-3.** Arreglado. `mapa/alias-historicos.json` parte de los 358 alias de `origin/develop`. La importación agrega los históricos que no deduce, mientras el id no sea hoy un punto, y vuelve a escribir el archivo con la unión de los viejos y los actuales, incluidos los que hoy no tienen destino. Así sirven si el destino vuelve. `L3957` lleva a `fence-008` y `L4256` a `L4255`. La prueba unitaria recorre todos los históricos y exige que cada uno cuyo destino exista lleve a ese destino.
- **R12-4.** Arreglado. `agregar_celda(nuevo)` también en el bucle de gtadb.
- **R12-5.** Las cifras del documento se rehicieron desde el JSON final: 11.184 puntos, lugares 4.033, OGM 9.705, gtadb 1.464 y 25 uniones.
- **R12-6 a R12-9.** Sin cambios. Medir la carga real queda en la medición pendiente (decisión del 10 dic: no partir el JSON sin un benchmark).

De los ids publicados siguen sin destino 99: 96 lugares sin nombre en gtadb y 3 retirados por no estar en el juego. A eso se suman 63 alias viejos cuyo destino desapareció; quedan guardados en el archivo de históricos.

Pasan 147 unitarias y 63 e2e. Si no hay otro bloqueo, integro.
