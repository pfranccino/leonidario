antislop active: during (global preference).

Revisé `datos/fuentes-12dic` contra `origin/develop`, incluyendo el commit `ccbb144`, incorporado durante la revisión. **Recomiendo no integrar todavía por R12-1, R12-2 y R12-3.** No modifiqué archivos.

**R12-1 · P1 · Bloquea: la regla de proximidad une establecimientos diferentes.**

En [importar_fuentes.py:236](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:236>), compartir categoría y estar a menos de 0,1 unidades basta para convertirse en alias. La categoría `tiendas` agrupa servicios distintos.

Prueba con los datos actuales:

| Id y lugar descartado | Destino del alias | Distancia |
|---|---|---:|
| `L91`, Supermarket | `atm-020`, cajero automático | 0,097 unidades |
| `L1716`, We Have Shoes | `phone-store-002`, Game Horde, electrónica | 0,0997 unidades |
| `L2245`, Gas Station | `atm-053`, cajero automático | 0,0498 unidades |

Son identidades diferentes aunque estén próximas. Además, `footwear-014`, WHS - Port Gellhorn, permanece como zapatería cercana: el enlace de We Have Shoes termina en electrónica y sigue existiendo otro candidato del servicio correcto.

La unión necesita evidencia de identidad, como nombres compatibles, tipos compatibles o un reemplazo explícito. Elegir simplemente el más cercano tampoco resolvería estos casos.

**R12-2 · P2 · Bloquea: los reemplazos explícitos con ids `L…` no se reconocen.**

La [expresión regular de reemplazos](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:190>) exige minúsculas. `removed.json` contiene cinco destinos con `L` mayúscula, entre ellos `L3304 → L406` y `L3197 → L679`.

Prueba: en el JSON final, `L3304` no tiene punto ni alias; `L3197` reaparece como punto independiente, RON Gas Station, aunque la fuente declara que fue unido a `L679`. Los otros tres casos conservan alias por otras reglas del importador, no por el motivo del retiro.

Hay que admitir esos identificadores y evitar que un retirado con reemplazo vuelva a entrar desde gtadb. Cambiar únicamente la expresión regular podría dejar simultáneamente el punto y su alias.

**R12-3 · P1 · Bloquea: desaparecen alias históricos cuyo destino todavía existe.**

El importador [reconstruye los alias desde cero](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:222>). Cuando una fuente pierde el nombre o las coordenadas necesarias para volver a deducir una equivalencia, se pierde la compatibilidad publicada.

Prueba: de los alias de `origin/develop`, 66 quedan sin resolver. En tres casos el destino sigue disponible, directamente o mediante otro alias:

- `L3304 → L406`, relacionado con R12-2.
- `L3957 → fence-008`, Dunk’s Trailer.
- `L4256 → L4255`.

Probé `L3957` con el código real de progreso: queda en `sinPunto` y se conserva al guardar, pero no marca `fence-008`. En el protocolo de cuenta tampoco genera la migración. Afecta a quien todavía conserve el identificador antiguo; quien ya lo haya normalizado no pierde esa marca.

Hace falta conservar las equivalencias históricas válidas y comprobarlas entre versiones. La prueba actual de “todos los alias tienen destino” solo examina los alias que quedaron en el archivo.

**R12-4 · P3 · No bloquea: la regla nueva no compara entre sí los lugares añadidos desde gtadb.**

El [bucle de gtadb](</C:/Users/Paul Ayala/Desktop/gtamap-perf/diseno/herramientas/importar_fuentes.py:319>) actualiza el índice de nombres, pero no llama a `agregar_celda(nuevo)`. Por tanto, `mismo_lugar` no ve esos nuevos puntos.

Prueba: ejecuté el bucle original en memoria con dos registros de la misma categoría, Hospital y Vice Beach Hospital, separados por 0,05 unidades. Se importan ambos sin alias. No encontré una pareja real equivalente que demuestre este fallo en el conjunto actual; queda como una limitación comprobada para futuras actualizaciones.

**R12-5 · P3 · No bloquea: la documentación mezcla cifras anteriores y actuales.**

En [fuentes-de-datos.md:7](</C:/Users/Paul Ayala/Desktop/gtamap-perf/docs/fuentes-de-datos.md:7>) el total ya dice 11.177, pero varias tablas y explicaciones siguen desactualizadas.

Prueba contra el JSON reproducido por el importador:

| Concepto | Documentación | Resultado actual |
|---|---:|---:|
| Lugares | 4.024 | 4.027 |
| Puntos atribuidos a OGM | 9.695 | 9.697 |
| Puntos atribuidos a gtadb | 1.464 | 1.465 |
| Uniones por la regla nueva | 39 | 33 |

Los totales por zona también difieren. Conviene actualizar estas cifras después de corregir los alias, porque volverán a cambiar.

**R12-6 · No bloquea: la renumeración no borra progreso, pero cambia las referencias visibles.**

Entre los ids que permanecen como puntos, 6.952 cambian de número; 3.949 son marcables. Por ejemplo, `ahol-street-art-003` pasa del número 86 al 85.

El progreso y los enlaces usan ids, no números. Probé cargar y volver a guardar los 9.471 ids publicados anteriormente: todos conservan su identificador o su destino resuelto; los 99 sin destino permanecen guardados aparte. Esto confirma la conservación del almacenamiento, con la salvedad de los alias históricos de R12-3.

La numeración importa para capturas, guías o referencias escritas. No exigiría congelarla para integrar; sí conviene dejar explícito que puede cambiar.

**R12-7 · No bloquea: coordenadas, categorías nuevas y Ultimate Edition pasan las comprobaciones dirigidas.**

El importador reproduce exactamente el JSON actual y ambas copias, sitio y prototipo, son idénticas.

Prueba: los 8.796 puntos directos de OGM presentes en la salida coinciden con su transformación esperada. El cambio de `ccbb144` aplica la prioridad de coordenadas de gtadb a los lugares compartidos. Esto verifica la transformación y la selección de fuente, no la exactitud respecto del juego.

No aparecen kinds importados sin categoría ni tipos pendientes de traducción. Hay 80 doblones y 71 puntos de ropa, con sus glifos disponibles. Los once registros `edition: "ultimate"` conservan exactamente su marca; [la ficha](</C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/ficha.ts:70>) muestra el aviso solicitado. Cuatro son marcables y cuentan para el álbum, conforme a la decisión de mostrarlos como cualquier otro punto.

**R12-8 · No bloquea: el tamaño y el texto nuevo de la ficha son razonables; falta medir la carga real.**

El JSON ocupa 1.512.288 bytes. La compresión gzip calculada localmente da 421.829 bytes, frente a 341.104 en la base. Esa cifra no demuestra qué compresión entrega el despliegue.

El aviso “solo está en la Ultimate Edition del juego” es directo y coincide con la marca importada. No encontré un defecto nuevo en ese texto. Mantendría la decisión de medir antes de partir el archivo; falta comprobar descarga, procesamiento y creación de marcadores en móvil.

**R12-9 · No bloquea: no encontré omisiones nuevas en créditos y licencias.**

Los glifos nuevos usan `delapouite/two-coins` y `delapouite/t-shirt`. El registro dinámico de créditos incluye cada categoría, autor y enlace al original; [el aviso general](</C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/layouts/Visor.astro:338>) ya identifica a Delapouite, CC BY 3.0 y las modificaciones realizadas.

Las atribuciones de datos mantienen autor, fuente, licencia CC BY 4.0, aviso y descripción de los cambios, contrastados con las copias locales de sus licencias.

Ejecuté las comprobaciones descritas en memoria, incluyendo el importador y las funciones reales de preparación de datos y progreso. No reejecuté las 145 unitarias ni las 63 e2e declaradas en la propuesta.

Abiertos:

- **R12-1:** corregir las uniones falsas y revisar las 33 equivalencias creadas por proximidad.
- **R12-2:** reconocer reemplazos con ids mayúsculos y evitar reintroducir retirados.
- **R12-3:** conservar alias históricos válidos y comprobar compatibilidad entre versiones.
- **R12-4:** completar el índice espacial si la regla debe abarcar también duplicados internos de gtadb.
- **R12-5:** actualizar las cifras documentadas tras regenerar los datos.
- **R12-8:** medir la carga real en móvil y la compresión del despliegue.