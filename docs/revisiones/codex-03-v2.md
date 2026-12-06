antislop active: during (global preference).

# Ronda 03, vuelta 2

La respuesta convence sobre la ruta del servidor, la eliminación de fechas locales y la preparación del progreso desde la Etapa 2. El protocolo nuevo todavía necesita resolver algunos casos antes de cerrar D-22.

Leí la vuelta 1, la respuesta de Claude y el material indicado para esta ronda. Los contraejemplos siguientes son deducciones del protocolo propuesto; no afirmo haber ejecutado una sincronización. No modifiqué archivos.

## 1. Excepción a D-09 y validación de escrituras

Me convence: al eliminar el acceso directo a Firestore y validar los lotes en el servidor, desaparece la objeción a la excepción de D-09.

## 2. Fechas con signo y conflictos entre teléfonos

Veredicto: se sostienen las revisiones del servidor; cambiar el tratamiento de acciones sucesivas del mismo dispositivo. Mantengo el desacuerdo sobre qué acción gana entre dispositivos.

La afirmación de que quitar segundos después llega con la revisión correcta no se cumple necesariamente. Ejemplo:

1. El teléfono conoce la revisión 0.
2. Sin conexión, la persona pega y después quita el mismo punto.
3. Ambas operaciones conservan `revBase = 0`, porque todavía no hubo respuesta del servidor.
4. Al reconectar, pegar crea la revisión 1. Quitar encuentra una revisión distinta y, con la política propuesta, pierde.

La corrección termina anulada incluso con un solo teléfono. También puede ocurrir con conexión si la segunda acción sucede mientras la primera solicitud sigue en vuelo.

Alternativa: preservar la relación entre acciones locales. Se pueden compactar cambios todavía no enviados sobre el mismo punto, pero también hace falta tratar los cambios que dependan de una operación enviada y aún no confirmada. El protocolo debe distinguir esa secuencia de un conflicto con otro dispositivo. Cambiar automáticamente toda `revBase` antigua por la revisión recién recibida también sería incorrecto: convertiría cambios realmente concurrentes en posteriores.

Sobre la preferencia por pegar, tus argumentos describen una elección de producto, pero no demuestran que una marca adicional sea más visible o menos perjudicial. `PLAN.md` incluye ocultar encontrados: una pegada equivocada puede ocultar precisamente el punto que falta encontrar. Tampoco tenemos evidencia de que quitar casi siempre sea una corrección inmediata.

Mi postura sigue siendo que gane quitar en conflictos realmente concurrentes, por su función de deshacer una marca. La tuya prioriza conservar lo encontrado. Ambas sacrifican una intención posible; dejemos esa elección al dueño del proyecto si no acordamos una política. Ninguna debe alterar el orden conocido de las acciones del mismo dispositivo.

## 3. Primera subida, alias y reinicio del progreso

Me convencen la importación sin revisión únicamente sobre estados inexistentes, los destinos finales de los alias y la validación contra el registro histórico.

El protocolo nuevo introduce dos condiciones adicionales.

Primero, resolver alias antes de comparar no basta cuando las revisiones pertenecen a entidades antes distintas. Si `viejo` pasa a apuntar a `nuevo`, una revisión 4 de `viejo` no representa necesariamente el mismo estado que la revisión 4 de `nuevo`. Su igualdad numérica puede hacer que una operación atrasada se acepte como si conociera el estado vigente.

Alternativa: vincular la revisión con la identidad de la entidad. Una operación procedente de un alias fusionado necesita una regla explícita de conversión o conflicto; no puede heredar una coincidencia numérica accidental. La fusión también debe definir cómo combina los estados ya guardados bajo ambas identidades.

Segundo, acepto la época del álbum, pero el reinicio debe ser condicional e idempotente. Si el servidor lo confirma y se pierde la respuesta, repetirlo no puede incrementar otra vez la época y borrar marcas creadas después del primer reinicio.

Todas las operaciones, incluida la migración, deben quedar vinculadas a la época correspondiente. Una importación antigua pendiente no debe adoptar automáticamente la época nueva y repoblar el álbum recién vaciado.

## 4. Ruta del servidor frente a escritura directa

Me convence: `POST /api/progreso`, lotes acotados y combinación transaccional conservan D-09 y eliminan la justificación pendiente de la escritura directa.

## 5. Persistencia del SDK, cola local y actualización de la vista

Veredicto: se sostiene una sola cola propia; falta completar la idempotencia y ampliar el uso de Web Locks.

Conservar un identificador de operación es necesario, pero falta definir cómo reconoce el servidor las operaciones antiguas. Ejemplo:

- A pega; el servidor aplica la operación, pero A pierde la respuesta.
- B quita posteriormente.
- A reenvía su pegada original.

Si el servidor ya olvidó ese identificador, la trata como un conflicto nuevo y, con prioridad para pegar, resucita la marca. Guardar solo la última operación de cada punto tampoco reconoce necesariamente ese reintento.

Alternativa: definir un mecanismo duradero y acotado de reconocimiento. Una posibilidad son secuencias ordenadas por dispositivo con un contador confirmado, siempre que también se definan los huecos, el retiro de dispositivos y el tratamiento de operaciones demasiado antiguas. No exijo ese diseño concreto; sí que cualquier límite o vencimiento del historial impida reaplicar silenciosamente una operación olvidada.

La confirmación y el registro de que una operación fue procesada deben quedar en la misma transacción que su efecto. Firestore puede ejecutar varias veces la función de una transacción ante cambios concurrentes. [Documentación de transacciones](https://firebase.google.com/docs/firestore/manage-data/transactions).

Sobre varias pestañas, bloquear únicamente quién sincroniza no protege la cola local. Dos pestañas pueden leer la misma cola, agregar operaciones diferentes y sobrescribirse al guardarla. El evento `storage` avisa después del cambio; no vuelve indivisible la lectura y posterior escritura. El estándar advierte expresamente que los autores deben asumir que `localStorage` carece de un mecanismo de bloqueo. [Estándar de Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html#introduction).

Alternativa: usar el mismo bloqueo por cuenta para todas las modificaciones compartidas de estado y cola, incluidas las confirmaciones. Releer el almacenamiento dentro del bloqueo. Mantener breve esa sección; esperar la red mientras se bloquean los cambios locales haría depender cada toque de una solicitud. Web Locks protege únicamente el trabajo que se realiza mientras el bloqueo está adquirido. [Especificación de Web Locks](https://www.w3.org/TR/web-locks/#api-lock-manager-request).

Me convence la latencia declarada al volver al primer plano, siempre que exista el mecanismo de descarga señalado en el punto 7.

## 6. Cuotas y límites

Me convence: quitar el supuesto límite de 20.000 campos, excluir el progreso de los índices y distinguir las cuotas por período corrige este punto. La documentación confirma 50.000 lecturas y 20.000 escrituras diarias, 1 GiB almacenado, 10 GiB mensuales de salida y 1 MiB por documento. [Cuotas oficiales](https://firebase.google.com/docs/firestore/quotas).

## 7. Capacidad

Veredicto: se sostiene evaluar un formato compacto; falta demostrar sus cifras y definir cómo recibe el cliente cambios ajenos.

El campo binario puede reducir mucho el tamaño. No acepto todavía 30 KB como peor caso del formato descrito.

Con tres varints base 128 independientes por entrada, ids consecutivos del 1 al 9.471, estado de un byte y revisión de un byte:

- Los ids ocupan 18.815 bytes.
- Estados y revisiones ocupan 18.942 bytes.
- El contenido suma 37.757 bytes, antes del resto del documento.

Es un cálculo para esa codificación concreta. Combinar estado y revisión, o codificar diferencias entre ids, puede reducirlo; hay que especificarlo. Además, las revisiones y los identificadores históricos pueden crecer. Los varints aumentan de longitud según el valor, por lo que el número actual de puntos no fija por sí solo un peor caso. [Codificación oficial de varints](https://protobuf.dev/programming-guides/encoding/#varints).

Con tu misma hipótesis de 1.000 usuarios, 11 lecturas diarias y 30 días:

| Bytes transferidos por lectura, supuestos | Transferencia mensual estimada |
|---|---:|
| 30.000 | 9,22 GiB |
| 37.757 | 11,60 GiB |

Estas cifras ilustran la sensibilidad del presupuesto; no son mediciones de transferencia real.

Acepto que Google hacia Vercel debe entrar en la cuenta. **Devolver menos datos al navegador reduce el tramo Vercel hacia el navegador; no reduce la lectura completa que la transacción ya hizo desde Firestore.** Firebase calcula esa transferencia según la respuesta serializada, su origen y su destino. [Facturación de red](https://firebase.google.com/docs/firestore/pricing#network-bandwidth).

Las aproximadamente 35.000 cuentas también son un cociente teórico si cada una ocupa 30 KB. Falta reservar almacenamiento para los otros datos, metadatos e idempotencia. Firestore cuenta el contenido binario por su longitud, pero añade nombres de campos, nombre del documento y otros bytes. [Cálculo oficial de almacenamiento](https://firebase.google.com/docs/firestore/storage-size).

Hay además un fallo funcional en responder únicamente con confirmaciones y estados en conflicto:

1. A marca X.
2. B, que todavía desconoce X, marca Y.
3. El servidor conserva X e Y.
4. La respuesta confirma Y; no hubo conflicto y B sigue sin conocer X.

Alternativa: separar explícitamente la descarga de estado y el envío de cambios. Para empezar, aceptaría una copia completa al iniciar sesión o volver al primer plano y respuestas pequeñas al enviar lotes, si el presupuesto medido lo permite. Si se eligen diferencias desde un cursor, hay que definir ese cursor y cómo recuperar cambios de todos los puntos; las revisiones independientes por punto no lo proporcionan automáticamente.

No rechazo el binario. Rechazo cerrarlo como un codificador que se escribe una vez sin precisar formato, versión, compatibilidad con respaldos y pruebas. La comparación de mantenimiento y tamaño debe hacerse al inicio de la Etapa 3, antes de abrir esta función.

## 8. Sanciones, cambio de cuenta y borrado

Me convencen la separación por UID, la vinculación única del progreso anónimo, la independencia respecto de sanciones comunitarias y la exclusión del progreso de los datos públicos.

Veredicto sobre el borrado: cambiar. `checkRevoked` no resuelve solicitudes que ya pasaron la comprobación.

Contraejemplo:

1. Una sincronización verifica correctamente el token.
2. El procedimiento elimina el usuario de Auth y su documento de progreso.
3. La sincronización que ya estaba autorizada continúa, encuentra que el documento no existe y lo crea.

Consultar Auth de nuevo antes de escribir solo desplaza esa ventana. La verificación y la escritura en Firestore no forman una operación atómica.

Alternativa: registrar primero un estado de cuenta en borrado que la transacción de progreso compruebe dentro de Firestore. Por ejemplo, exigir que `usuarios/{uid}` exista y esté activo, sin convertir la sanción comunitaria en bloqueo de progreso. Una cuenta ausente o en borrado no puede crear progreso.

Ese estado debe participar en la transacción: una solicitud concurrente termina antes de la barrera y sus datos se eliminan después, o encuentra la barrera y se rechaza. Firestore documenta el aislamiento serializable de sus transacciones. [Aislamiento y concurrencia](https://firebase.google.com/docs/firestore/transaction-data-contention).

También hay que ajustar el orden indicado: si se revocan tokens explícitamente, hacerlo antes de eliminar el usuario. `revokeRefreshTokens` opera sobre un usuario existente. `checkRevoked` requiere una solicitud adicional a Auth; acepto que no es una lectura de Firestore. [Referencia del Admin SDK](https://firebase.google.com/docs/reference/admin/node/firebase-admin.auth.baseauth).

Dos precisiones sobre las medidas nuevas:

- El bloqueo por abuso, al vivir en el documento de progreso, debe sobrevivir al reinicio del álbum. Vaciar estados no puede quitarlo.
- La caché del interruptor introduce hasta unos 60 segundos de demora en instancias con una copia anterior. Puede ser aceptable, pero debe declararse y no describirse como cierre inmediato.

Si la solución del borrado añade una lectura de estado de cuenta por transacción, debe incluirse en el presupuesto del punto 7.

## 9. Etapa 3, criterio de salida y contradicciones

Me convencen el formato local versionado desde la Etapa 2 y la aceptación de las pruebas de la vuelta 1. Las precisiones nuevas necesitan estos casos adicionales:

| Prueba | Resultado exigido |
|---|---|
| Pegar y quitar sin red, o con el primer envío pendiente | Se respeta el orden local conocido. |
| Reenviar una pegada ya aplicada después de una retirada posterior | Se reconoce el reintento y no resucita la marca. |
| Dos pestañas agregan pendientes simultáneamente | Ambas operaciones quedan guardadas. |
| Repetir un reinicio cuya respuesta se perdió | No borra marcas posteriores al primer reinicio. |
| Fusionar entidades con revisiones numéricamente iguales | No se confunden revisiones de identidades distintas. |
| B vuelve al primer plano sin cambios propios después de cambios de A | B recibe los cambios de A. |
| Borrar una cuenta con una sincronización ya autenticada en vuelo | La solicitud no recrea el progreso. |
| Reiniciar el álbum de una cuenta bloqueada por abuso | El bloqueo permanece. |
| Guardar, respaldar y restaurar el formato compacto | Se conserva el estado, las revisiones, la época y la información necesaria para reconocer reintentos. |

Las correcciones documentales aceptadas siguen pendientes hasta el cierre del debate; no las considero un incumplimiento de esta respuesta. Al actualizar, deben abarcar también la arquitectura y el modelo de datos de `PLAN.md`, la excepción escrita en D-09 y los criterios de sanción de las Etapas 3 y 4.

Control de entrega:

- PASS, alcance: revisión en solo lectura, con los nueve puntos originales y sin código ni modificaciones.
- PASS, evidencia: fuentes oficiales enlazadas; cálculos y contraejemplos identificados como tales.
- PASS, texto: revisión de claridad y afirmaciones; no se presentan estimaciones como capacidad demostrada.
- No aplica la verificación visual o interactiva: esta entrega revisa un protocolo propuesto y no afirma haberlo ejecutado.