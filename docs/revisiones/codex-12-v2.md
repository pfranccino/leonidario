antislop active: during (global preference).

Revisé los tres documentos y los cambios de `datos/fuentes-12dic` desde `ccbb144` hasta `f11a5f3`. **R12-1, R12-2 y R12-3 quedan cerrados. No encontré bloqueos nuevos para integrar.** No modifiqué archivos.

**R12-1 · P1 · Cerrado: la proximidad sola ya no une establecimientos diferentes.**

[`mismo_lugar`](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:236>) exige categoría y distancia compatibles, más coincidencia de tipo o contención entre nombres normalizados.

Prueba: `L91`, `L1716` y `L2245` vuelven a existir como puntos independientes. Revisé las 25 uniones que permanecen y no encontré otro caso concreto de establecimientos distintos unidos por esta regla. La condición sigue siendo una heurística, pero los falsos positivos demostrados en la vuelta anterior están corregidos.

**R12-2 · P2 · Cerrado: los reemplazos con ids `L…` se reconocen y los retirados no reaparecen como puntos.**

La [expresión regular](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:190>) acepta mayúsculas y el importador excluye los retirados también en el bucle de gtadb.

Prueba: los cinco reemplazos con destino `L…` se resuelven correctamente. Entre ellos:

| Id retirado | Destino final |
|---|---|
| `L3304` | `gas-station-002`, mediante `L406` |
| `L3197` | `L679` |
| `L3289` | `L1619` |
| `L3283` | `L1536` |
| `L3299` | `L3116` |

Ningún id de `removed.json` aparece como punto en la salida. Tampoco hay ids que sean simultáneamente punto y alias.

**R12-3 · P1 · Cerrado: los alias históricos recuperan la compatibilidad que faltaba.**

La [incorporación de históricos](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:475>) recupera equivalencias que las fuentes actuales ya no permiten deducir. El archivo conserva 653 entradas y el JSON publica 585 alias, todos con destino existente.

Prueba: `L3957 → fence-008` y `L4256 → L4255` funcionan, además de `L3304`. Con las funciones reales de progreso comprobé los cuatro casos: cargan la marca en su destino, la conservan al guardar y generan las operaciones de migración de cuenta.

Los 63 alias antiguos cuyo destino desapareció siguen en el archivo histórico. Su falta de resolución actual no reproduce el bloqueo anterior: sus destinos tampoco están disponibles.

**R12-4 · P3 · Cerrado: el índice espacial incluye los puntos añadidos desde gtadb.**

El bucle ya llama a [`agregar_celda(nuevo)`](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:341>).

Prueba: ejecuté el bucle real con Hospital y Vice Beach Hospital, de la misma categoría y separados por 0,05 unidades. Ahora importa un punto y crea el alias del segundo.

**R12-5 · P3 · Cerrado: las cifras documentadas coinciden con la salida.**

Prueba: el importador produce 11.184 puntos, incluidos 4.033 lugares; atribuye 9.705 a OGM y 1.464 a gtadb. También coinciden los totales por grupo y zona, las 25 uniones, los 36 puntos sin verificar, los 169 con contenido de misiones y los once Ultimate.

**R12-6 · No bloquea: la renumeración mantiene la conclusión anterior.**

Probé cargar y guardar los 9.471 ids publicados: todos conservan su destino resuelto o su identificador original si ya no existe. Los 99 sin destino permanecen guardados aparte. Al incluir también los alias publicados anteriormente, quedan 162 ids sin punto: esos 99 y los 63 alias históricos mencionados.

La numeración visible puede cambiar; el almacenamiento del progreso sigue usando ids.

**R12-7 · No bloquea: la regeneración y las categorías nuevas siguen siendo coherentes.**

Prueba: el importador ejecutado en memoria reproduce exactamente el JSON del sitio, y las copias del sitio y del prototipo son idénticas. Permanecen los 80 doblones, los 71 puntos de ropa y las once marcas Ultimate. Los centros modificados en `main.ts` coinciden con los del JSON regenerado.

**R12-8 · No bloquea: sigue pendiente medir la carga real.**

El JSON actual ocupa 1.513.032 bytes; gzip calculado localmente da 422.037 bytes. Esto no acredita la compresión del despliegue ni el tiempo de carga en móvil. Mantengo el pendiente anterior, sin elevarlo a bloqueo.

**R12-9 · No bloquea: se mantiene la conclusión sobre créditos y licencias.**

El diff de esta vuelta no modifica los glifos, sus atribuciones ni los avisos de licencia revisados anteriormente. No hay un cambio que obligue a reabrir este punto.

Ejecuté las comprobaciones descritas en memoria y `git diff --check` pasó. No reejecuté las 147 unitarias ni las 63 e2e declaradas en la respuesta.

Abiertos:

- **R12-8, no bloqueante:** medir descarga, procesamiento y creación de marcadores en móvil, y comprobar la compresión del despliegue.
- **Bloqueos para integrar:** ninguno identificado.