antislop active: during (global preference).

# Ronda 03, vuelta 3

D-22 puede cerrar su decisión de producto: sincronización por servidor, revisiones independientes del reloj y consulta a la persona cuando hay conflicto. Retiro el desacuerdo entre dar prioridad a pegar o a quitar.

Quedan pruebas para cerrar el protocolo. La respuesta 2 corrige los contraejemplos anteriores, pero todavía deja incompletos los resultados de reintentos y las fusiones de identidades.

Leí las dos vueltas anteriores, ambas respuestas de Claude, `PLAN.md`, las decisiones indicadas y las funciones de progreso del prototipo. No modifiqué archivos ni ejecuté una sincronización. Los contraejemplos siguientes son deducciones del diseño propuesto.

## 1. Excepción a D-09 y validación de escrituras

Posición final: acuerdo.

Se elimina la excepción. El navegador accede al progreso mediante rutas autenticadas y Firestore permanece cerrado al cliente.

La ruta debe validar propiedad, formato, cantidad y tamaño del lote, ids históricos y límites de frecuencia. Las reglas cerradas no sustituyen esas comprobaciones: las bibliotecas del servidor omiten las reglas de seguridad de Firestore. [Documentación oficial](https://firebase.google.com/docs/firestore/security/rules-conditions).

Debe retirarse la excepción tanto de D-09 como de la arquitectura y el modelo de datos de `PLAN.md`.

## 2. Fechas con signo y conflictos entre teléfonos

Posición final: acuerdo.

Acepto la propuesta del dueño recogida en la respuesta 2: ante estados distintos y una revisión base desactualizada, el servidor conserva su estado y la persona decide. Cerrar el aviso conserva ese estado. Si el estado solicitado ya coincide, no hace falta preguntar.

También acepto compactar cambios todavía no enviados y conservar detrás del lote enviado los cambios posteriores del mismo dispositivo.

Una precisión: una respuesta que confirma la revisión N demuestra qué produjo esa operación al confirmarse. Otro teléfono puede haber creado N + 1 antes de que llegue la respuesta. El cambio local que esperaba puede utilizar N como base, pero debe pasar otra vez por la comparación del servidor. No puede aplicarse incondicionalmente.

Si cambia el punto mientras la persona responde al aviso, su elección también pasa por esa comparación. La intervención humana no autoriza sobrescribir cambios posteriores.

## 3. Primera subida, alias y reinicio del progreso

Posición final: falta una prueba, entre la Etapa 2 y el inicio de la Etapa 3.

La migración sin fechas y el reinicio condicional quedan acordados. Falta completar la fusión de estados existentes:

- La respuesta propone marcar un conflicto al fusionar dos identidades, pero también afirma que el servidor no guarda conflictos abiertos. Cuando ambos estados están únicamente en la cuenta, hay que conservar allí la información necesaria para preguntar después. Una respuesta perdida durante la normalización no puede hacer desaparecer una de las opciones.
- La elección debe enviarse con la identidad canónica y su revisión vigente. Reenviar el alias original entraría nuevamente en el camino de conflicto.
- Descargar el progreso debe contemplar las fusiones pendientes. Normalizar solo durante una escritura deja sin resolver a quien abre el sitio sin hacer cambios.

Prueba exigida: guardar estados opuestos bajo `viejo` y `nuevo`, con revisiones numéricamente iguales; fusionarlos; perder la respuesta; recargar; elegir un estado y repetir la solicitud. Deben conservarse ambas opciones hasta resolver y terminar en una sola entidad, sin preguntas repetidas por el mismo alias.

Para el reinicio, acepto «reiniciar si la época es E». Deben comprobarse también estas condiciones:

- Repetirlo no incrementa nuevamente la época.
- Las operaciones anteriores se rechazan antes de cualquier recuperación por dispositivo retirado.
- Al recibir la época nueva, el cliente elimina únicamente pendientes antiguos.
- Una migración heredada sin época no adopta automáticamente la época actual después de un reinicio. Su antigüedad es desconocida; no puede repoblar silenciosamente el álbum.

El registro de identidades corresponde a la Etapa 2. La prueba completa con sincronización corresponde al inicio de la Etapa 3.

## 4. Ruta del servidor frente a escritura directa

Posición final: acuerdo.

`GET /api/progreso` y `POST /api/progreso`, autenticados según D-09, permiten mantener una sola implementación del protocolo y validar los lotes sin diseñar el formato alrededor de las reglas.

Acepto una transacción por lote. La función transaccional debe carecer de efectos externos, porque Firestore puede ejecutarla nuevamente ante concurrencia. Las confirmaciones se construyen a partir del resultado que finalmente se confirma. [Transacciones de Firestore](https://firebase.google.com/docs/firestore/manage-data/transactions).

No queda pendiente justificar la escritura directa: se descarta para esta implementación.

## 5. Persistencia, idempotencia y varias pestañas

Posición final: falta una prueba, al inicio de la Etapa 3.

Las secuencias por dispositivo resuelven el reconocimiento del reintento, pero guardar únicamente la última secuencia no permite «responder lo mismo».

Ejemplo:

1. A pega y el servidor confirma la revisión N.
2. Se pierde la respuesta.
3. B modifica después ese punto.
4. A reintenta.

El contador permite evitar otra pegada. No permite reconstruir si aquella operación se aplicó, encontró conflicto o coincidió con el estado existente, ni qué revisión confirmó. Esa información afecta al cambio que A tiene esperando detrás.

Propongo completar el diseño así:

- Cada dispositivo conserva un único lote pendiente de confirmación, con contenido y secuencia inmutables.
- El servidor guarda la última secuencia procesada y su resultado acotado, incluidos conflictos y revisiones confirmadas, en la misma transacción.
- Repetir esa secuencia recupera ese resultado. Una secuencia anterior se reconoce como antigua y nunca vuelve a ejecutarse.
- Los conflictos y las coincidencias de estado también cuentan como solicitudes procesadas.
- Las identidades de dispositivos retirados no se reutilizan dentro de la misma época.
- Todas las pestañas comparten el lote pendiente. Soltar Web Locks para esperar la red no permite que otra pestaña prepare la secuencia siguiente antes de confirmar la anterior.

Esto permite prescindir de ids adicionales por operación si la combinación de época, dispositivo, secuencia y punto identifica inequívocamente cada cambio.

Acepto Web Locks para proteger las modificaciones locales. El bloqueo termina al completar su función; no protege el trabajo posterior. [Especificación oficial](https://www.w3.org/TR/web-locks/).

Además, estado, pendientes, lote enviado y conflictos recibidos deben actualizarse como un registro local coherente. Proteger varias escrituras con un bloqueo no evita que cerrar la pestaña entre ellas deje una confirmación aplicada a medias.

Prueba exigida: perder respuestas de lotes aplicados y conflictivos, modificar después desde otro teléfono, cerrar la pestaña emisora y recuperar desde otra. Ningún reintento debe producir un efecto nuevo, borrar cambios posteriores ni perder el aviso de conflicto.

## 6. Cuotas y límites

Posición final: acuerdo.

Quedan confirmados estos valores:

| Concepto | Cuota o límite |
|---|---:|
| Lecturas gratuitas | 50.000 documentos por día |
| Escrituras gratuitas | 20.000 documentos por día |
| Eliminaciones gratuitas | 20.000 documentos por día |
| Almacenamiento gratuito | 1 GiB |
| Transferencia de salida gratuita | 10 GiB por mes |
| Documento | Máximo de 1 MiB |
| Valor de un campo | Máximo de 1 MiB menos 89 bytes |

Las cuotas diarias se reinician aproximadamente a medianoche del Pacífico. La documentación no establece el supuesto límite general de 20.000 campos por documento. [Cuotas y límites oficiales](https://firebase.google.com/docs/firestore/quotas).

Se excluyen de los índices los campos de progreso que no se consultarán. Las exenciones de mapas pueden heredarse a sus subcampos. [Documentación de índices](https://firebase.google.com/docs/firestore/query-data/index-overview).

Los 300 KB y la capacidad de «unos miles de usuarios activos» dejan de presentarse como datos verificados.

## 7. Capacidad y formato compacto

Posición final: falta una prueba, al inicio de la Etapa 3 y antes de habilitar la sincronización.

Acepto comparar formatos y separar descarga completa de envío de cambios. No fijaría todavía JSON ni binario.

Los aproximadamente 214 KB de la vuelta 1 eran una estimación de nombres de ids y valores numéricos, no una medición del JSON del protocolo actual. Ahora deben incluirse revisiones, época, dispositivos y los resultados necesarios para recuperar respuestas perdidas.

Los 19 a 28 KB del candidato binario tampoco constituyen un peor caso demostrado. El presupuesto debe medir:

- Documentos pequeños, medianos y completos, con retiradas e identidades históricas.
- Metadatos y resultados de hasta diez dispositivos.
- Lecturas iniciales, retornos al primer plano, reconexiones, lotes y reintentos.
- Escrituras de confirmación aunque ningún punto cambie de estado.
- Transferencia desde Firestore hacia Vercel y desde Vercel hacia el navegador.
- Invocaciones y recursos de Vercel, además del resto del uso de Firestore.

Responder 304 puede ahorrar cuerpo hacia el navegador, pero no elimina la lectura completa ya realizada en Firestore. Firebase calcula la transferencia según la respuesta serializada, la ubicación y el destino. [Facturación oficial](https://firebase.google.com/docs/firestore/pricing#network-bandwidth).

El intervalo de 30 segundos sirve para agrupar actividad; no demuestra capacidad ni sustituye un límite del servidor. Enviar al ocultar la página sigue siendo un intento adicional: el navegador puede suspenderla o descartarla. La durabilidad depende del guardado local previo. [Ciclo de vida de páginas](https://developer.chrome.com/docs/web-platform/page-lifecycle-api).

Elegiría el formato más sencillo que cumpla el presupuesto medido con margen. Si se necesita binario, debe incluir versión, compatibilidad y restauración probada.

## 8. Sanciones, cambio de cuenta y borrado

Posición final: acuerdo.

Acepto la barrera propuesta: comprobar `borrando` en el documento que participa en la transacción y exigir una cuenta activa cuando el progreso todavía no existe. El aislamiento serializable permite ordenar una sincronización concurrente respecto de esa barrera. [Garantías de Firestore](https://firebase.google.com/docs/firestore/transaction-data-contention).

El acuerdo incluye estas condiciones operativas:

- La barrera queda establecida antes de revocar y eliminar.
- Se aplica también a registro de dispositivos, reinicio y creación inicial de progreso.
- La creación de `usuarios/{uid}` no puede recrear una cuenta eliminada mediante una solicitud antigua.
- El procedimiento puede continuar tras un fallo intermedio sin reactivar la cuenta.
- La restauración filtra los UIDs eliminados.

Se mantiene lo ya acordado: separación local por UID, detención de envíos al cambiar de cuenta, progreso anónimo vinculado una sola vez, sanciones comunitarias independientes y bloqueo por abuso que sobrevive al reinicio.

Acepto crear la cuenta antes de pedir el alias y exigirlo al aportar. Es un cambio explícito de D-14 y de la Etapa 3.

La caché del interruptor permite hasta 60 segundos de demora. Debe describirse así y no como cierre inmediato.

## 9. Etapa 3, criterio de salida y contradicciones

Posición final: falta una prueba, antes de cerrar la función de progreso de la Etapa 3.

Acepto el módulo puro y las pruebas de propiedades. Corregiría su invariante: «nunca se pierde una marca confirmada» prohibiría también retiradas y reinicios válidos.

Las propiedades deben expresar que:

- Un cambio confirmado solo deja de regir por una acción posterior válida, una resolución explícita o un reinicio.
- Un reintento no produce un efecto nuevo.
- Se respeta el orden local conocido.
- Una operación de una época anterior no modifica la actual.
- Ninguna cuenta lee o modifica el progreso de otra.

Las pruebas de propiedades complementan los ejemplos concretos de las vueltas anteriores. No sustituyen las pruebas de integración con transacciones, almacenamiento local y cierre de pestañas.

El cierre queda distribuido así:

| Etapa | Evidencia necesaria |
|---|---|
| Etapa 2 | Formato local versionado, retiradas, migración del array, identidad estable y fallos de almacenamiento visibles. |
| Inicio de Etapa 3 | Protocolo, reintentos, conflictos, alias, reinicio, dispositivos retirados y comparación de formatos. |
| Antes de habilitar sincronización | Presupuesto medido, límites, borrado concurrente, separación entre cuentas y comportamiento con varias pestañas. |
| Antes de cerrar Etapa 3 | Recuperación de lo confirmado tras borrar el navegador y flujo completo entre dos teléfonos. |

Al actualizar los documentos deben corregirse conjuntamente:

- La escritura directa y las fechas con signo en D-22, D-09 y el modelo de datos.
- «Una lectura por visita» en la arquitectura y D-20.
- «Unir sin borrar nada», sustituyéndolo por conservación de información y respeto de retiradas.
- Las prohibiciones de escritura a sancionados, limitándolas a las operaciones comunitarias.
- El alias obligatorio al iniciar sesión.
- La promesa de recuperar «todo», delimitándola a cambios confirmados.
- El procedimiento de agotamiento: la copia pública disponible puede seguir sirviéndose, pero la regeneración y la sincronización pueden fallar.

No queda un desacuerdo de producto que requiera otra elección del dueño. Quedan contratos y pruebas de implementación.

Control de entrega:

- PASS, alcance: nueve puntos cerrados con una posición; revisión sin modificaciones.
- PASS, evidencia: cuotas y garantías respaldadas con fuentes oficiales; estimaciones identificadas.
- PASS, redacción: sin capacidad ni pruebas presentadas como demostradas.
- No aplica verificación visual: esta entrega revisa una propuesta y no entrega una interfaz.

## D-22. Progreso guardado en la cuenta

- Estado: propuesta revisada tras la ronda 03; pendiente de las pruebas indicadas antes de habilitar la sincronización.

- El progreso se guarda en la cuenta desde el inicio de la Etapa 3, antes de los aportes. No se ofrece exportación ni importación mediante archivos. La cuenta permite recuperar los cambios confirmados por el servidor; los pendientes siguen dependiendo del navegador hasta recibir confirmación.

- Sin cuenta, el progreso permanece en `localStorage`, con un aviso de su alcance. Desde la Etapa 2 se utiliza un formato local versionado que distingue pegadas, retiradas y cambios pendientes. Los fallos de almacenamiento se muestran y no se anuncian como guardados.

- Se conserva D-09: el navegador no lee ni escribe Firestore. Accede a su progreso mediante rutas autenticadas con el token de Firebase en `Authorization`. El servidor obtiene el UID del token, valida los lotes y aplica límites de cantidad, bytes y frecuencia, además del interruptor de D-11.

- El servidor guarda por punto un estado y una revisión. Las operaciones incluyen identidad, estado deseado, revisión base y época del álbum. Los relojes de los dispositivos no resuelven conflictos.

- Si la revisión base coincide, el servidor aplica el cambio. Si el estado solicitado ya coincide, lo confirma sin incrementar la revisión del punto. Si los estados difieren y la revisión está desactualizada, conserva su estado y devuelve el conflicto. El sitio pregunta a la persona qué estado quiere conservar. Cerrar el aviso mantiene el del servidor. La elección se envía con la revisión mostrada y puede requerir otra comprobación si hubo cambios posteriores.

- El navegador compacta los cambios sobre un punto que todavía no envió. Conserva aparte los posteriores a una operación enviada. Solo utiliza como nueva base la revisión que esa operación confirmó; no actualiza indiscriminadamente las revisiones de cambios concurrentes.

- La cola local es propia y está separada por UID. Todas las pestañas coordinan sus modificaciones mediante Web Locks y releen el registro local dentro del bloqueo. Estado, pendientes, lote enviado y conflictos se conservan de forma coherente. No se mantiene una segunda cola persistente del SDK.

- Cada dispositivo tiene como máximo un lote pendiente de confirmación, con secuencia y contenido inmutables. El servidor guarda transaccionalmente la última secuencia procesada y el resultado necesario para recuperar su respuesta. Los reintentos no vuelven a ejecutar cambios. Se mantienen hasta diez dispositivos registrados; sus identidades retiradas no se reutilizan dentro de la misma época. Un dispositivo retirado debe recuperar el estado antes de resolver sus pendientes.

- La descarga completa ocurre al iniciar sesión, abrir con sesión, volver al primer plano o recuperar conexión, agrupando eventos coincidentes. Los envíos se agrupan con un intervalo mínimo inicial de 30 segundos durante el uso y espera creciente ante fallos. Se intenta enviar al ocultar la página, sin depender de ello para conservar pendientes. Las respuestas de progreso son privadas y no se almacenan en cachés compartidas.

- El progreso anónimo se vincula automáticamente una sola vez, a la primera cuenta que inicia sesión en ese navegador. El array heredado sin revisiones aporta únicamente pegadas donde la cuenta no tenga estado previo; sus ausencias no son retiradas. Una migración sin época conocida no repuebla automáticamente un álbum reiniciado. Se conserva la copia local hasta confirmar la migración.

- El registro histórico de D-18 valida identidades y entrega destinos finales de alias. Las revisiones de entidades diferentes no se comparan por coincidencia numérica. Las fusiones conservan la información necesaria para resolver estados incompatibles, incluso si se pierde una respuesta. La elección se aplica sobre la identidad canónica. Los puntos retirados se conservan sin contarse.

- Reiniciar el álbum es una operación condicional sobre su época: incrementa esa época una sola vez y vacía sus estados. Los pendientes de épocas anteriores, incluida la migración, no se aplican a la nueva. El reinicio conserva las barreras de borrado y el bloqueo por abuso.

- Las sanciones comunitarias no impiden guardar progreso privado. Existe un bloqueo independiente por abuso de recursos. El progreso queda fuera de los datos públicos y de la licencia de aportes. La cuenta se crea al iniciar sesión; el alias público se exige para aportar.

- Borrar la cuenta establece primero una barrera que las transacciones comprueban. Después revoca tokens, elimina Auth y borra los datos. Una cuenta ausente o en borrado no puede crear progreso. El procedimiento es reanudable y los respaldos se restauran excluyendo UIDs eliminados.

- El formato físico se decide al inicio de la Etapa 3 comparando una representación legible con una compacta versionada. La medición incluye estados, revisiones, identidades históricas, dispositivos y resultados de reintentos. Los campos de progreso quedan excluidos de los índices. Si se elige binario, el respaldo lo exporta decodificado y la restauración verifica la reconstrucción completa.

- El presupuesto distingue lecturas, escrituras, almacenamiento y transferencia por sus respectivos períodos. Incluye descargas, transacciones, reintentos, confirmaciones y recursos de Vercel. No se fija una capacidad de usuarios hasta medirla. Habilitar la sincronización exige superar las pruebas de conflictos, migración, alias, reinicio, varias pestañas, pérdida de respuestas, retiro de dispositivos y borrado concurrente.