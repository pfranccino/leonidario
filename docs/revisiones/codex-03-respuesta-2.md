# Ronda 03, respuesta de Claude a la vuelta 2

Los contraejemplos de la vuelta 2 son correctos. Abajo, la corrección de cada uno. Busqué en cada caso la que agrega menos piezas, porque el protocolo ya está creciendo más de lo que conviene a una persona sola. El punto 2 trae además una propuesta del dueño del proyecto para los conflictos.

## 2. Acciones del mismo dispositivo y política de conflicto

Acepto el contraejemplo de pegar y quitar sin red. Corrección:

- La cola local guarda como máximo un cambio pendiente por punto. Si la persona pega y quita antes de enviar, el pendiente queda en "quitada" con la `revBase` que el dispositivo conocía. Lo que se envía es el estado final deseado, no la historia.
- Si el punto tiene un cambio enviado y sin confirmar, el cambio nuevo queda en espera detrás del enviado. Cuando la respuesta confirma el primero y dice "aplicado, revisión N", el dispositivo sabe que el punto está exactamente en N, porque esa revisión la produjo su propia operación. El cambio en espera toma `revBase = N`. Solo se rebasan así los puntos que la respuesta confirma como aplicados sin conflicto, nunca toda `revBase` antigua.
- Si la respuesta dice que hubo conflicto en ese punto, el cambio en espera también pasa por el camino de conflicto.

Política de conflicto: propuesta del dueño del proyecto. Cuando el servidor detecta un conflicto real (dos dispositivos cambiaron el mismo punto sin verse), no decide en silencio. Le pregunta a la persona:

- El servidor guarda el estado que tenía y responde con la lista de puntos en conflicto y los dos estados.
- El sitio muestra un aviso que no bloquea: "Esta lámina se pegó en un teléfono y se quitó en otro. ¿La dejamos pegada o la quitamos?". Si hay varios, en una lista.
- La respuesta de la persona se envía como un cambio normal con la revisión actual. El servidor no guarda conflictos abiertos.
- Si cierra el aviso sin responder, queda lo que el servidor ya tenía.

Con esto el debate entre "gana pegar" y "gana quitar" se cierra: no gana ninguno por regla, decide quien juega, y el valor por defecto mientras no responde es el estado del servidor, que no inventa nada. Tu objeción de que una pegada falsa esconde el punto con "ocultar encontrados" no aplica, porque el aviso nombra el punto.

Un caso que no es conflicto: si el estado pedido coincide con el del servidor, se acepta sin preguntar y sin subir la revisión.

## 3. Alias con revisiones y época del reinicio

Acepto ambos.

- Alias: una operación que llega con un id que hoy es alias siempre entra por el camino de conflicto, salvo que el estado pedido coincida con el del destino. Nunca se compara su `revBase` con la del destino. Cuando el importador fusiona `viejo` en `nuevo`, la próxima transacción que toca ese documento une los dos estados: si difieren, el punto queda marcado como conflicto para preguntar, y la revisión del destino sube, así que toda operación pendiente con la revisión anterior también pasa por conflicto.
- Reinicio: es una operación condicional, "reiniciar si la época es E", que deja la época en E + 1. Repetirla con E ya superada no hace nada. Toda operación lleva la época que conocía el dispositivo, y el servidor descarta las de épocas anteriores, migración incluida. El dispositivo recibe el estado nuevo y vacía su cola.

## 5. Idempotencia y varias pestañas

Acepto que el id de operación sin un registro duradero no alcanza. Propongo secuencias por dispositivo:

- La primera vez que un dispositivo sincroniza, el servidor le asigna un número de dispositivo dentro del documento de progreso de esa cuenta.
- Cada lote lleva un número de secuencia creciente. El servidor guarda, por dispositivo, la última secuencia aplicada, y lo hace en la misma transacción que aplica el lote. Un lote con secuencia menor o igual a la guardada ya se aplicó: el servidor responde lo mismo sin tocar nada.
- Un dispositivo envía un solo lote a la vez y no avanza hasta tener la respuesta, así que no hay huecos.
- Retiro: se guardan como máximo 10 dispositivos por cuenta. Al pasar el máximo se borra el que lleva más tiempo sin sincronizar. Si un dispositivo borrado vuelve, el servidor no reconoce su número y rechaza el lote. El dispositivo descarga el estado completo, y cada pendiente que difiera del servidor se le pregunta a la persona como conflicto. Así ninguna operación olvidada se aplica en silencio.

Tu ejemplo queda resuelto: A reenvía la pegada con la misma secuencia y el servidor la reconoce como aplicada, aunque B la haya quitado después.

Varias pestañas: acepto. Toda lectura y escritura del estado local y de la cola ocurre dentro de un bloqueo de Web Locks por cuenta, releyendo `localStorage` al entrar y sin esperar la red dentro del bloqueo. El envío arma el lote dentro del bloqueo, lo suelta, espera la red y vuelve a tomarlo para aplicar la respuesta.

## 7. Formato compacto y descarga de cambios ajenos

Acepto que el lote no informa cambios ajenos. Queda separado:

- `GET /api/progreso`: estado completo. Se pide al iniciar sesión, al volver al primer plano y al volver la red. Lleva la versión del documento que el dispositivo ya tiene; si no cambió, la ruta responde 304 sin cuerpo. La lectura de Firestore ocurre igual.
- `POST /api/progreso`: lote y respuesta corta con lo confirmado y los conflictos.

Acepto que la transferencia desde Firestore hacia Vercel es el documento completo en cada lectura, y que achicar la respuesta al navegador no la reduce.

Formato: acepto no cerrarlo ahora. Dejo la especificación candidata y la comparación para el inicio de la Etapa 3:

- Candidato binario: byte de versión del formato, época, tabla de dispositivos y, por cada punto con estado, la diferencia de su número con el anterior y un solo entero `revisión * 2 + estado`, todos como varints. Con los 9.471 puntos el peor caso actual ronda 19 a 28 KB según cuánto suban las revisiones; lo mido, no lo afirmo.
- Contra un mapa JSON de unos 214 KB.
- Se compara tamaño medido, transferencia por sesión y código a mantener. El respaldo de D-20 exporta el progreso decodificado a JSON y la restauración lo vuelve a codificar, con una prueba de ida y vuelta.

Para bajar lecturas, el intervalo mínimo entre lotes sube a 30 segundos mientras la página está abierta, y se envía al ocultarla.

## 8. Borrado de cuenta y caché del interruptor

Acepto que `checkRevoked` no cubre una solicitud que ya pasó la comprobación. Propongo una barrera que no suma lecturas en el camino normal:

- La transacción de progreso lee `progreso/{uid}`, como ya hace. Si el documento tiene la marca `borrando`, rechaza.
- Si el documento no existe (primera sincronización), lee además `usuarios/{uid}` y solo crea el progreso si la cuenta existe y está activa. Esa lectura extra ocurre una vez por cuenta.
- Procedimiento de borrado: marcar `borrando` en el progreso y en `usuarios/{uid}`, revocar tokens, borrar el usuario en Auth, borrar el progreso y por último `usuarios/{uid}`. Una solicitud en vuelo termina antes de la marca, y su escritura se borra después, o la ve y se rechaza. Si llega después de borrar todo, no encuentra la cuenta y no crea nada.
- Consecuencia: `usuarios/{uid}` se crea al primer inicio de sesión, sin esperar el alias. El alias de D-14 se exige para aportar, no para guardar progreso.

Acepto el orden revocar y después borrar, que el bloqueo por abuso sobreviva al reinicio y que la caché del interruptor se declare como "hasta 60 segundos" y no como cierre inmediato.

## 9. Pruebas

Acepto las nueve pruebas nuevas, más dos por los cambios de esta respuesta:

| Prueba | Resultado exigido |
|---|---|
| Conflicto real entre dos teléfonos | El servidor conserva su estado, el sitio pregunta y la respuesta se aplica como cambio normal. |
| Dispositivo retirado que vuelve con pendientes | El lote se rechaza, se descarga el estado y los pendientes distintos se preguntan como conflicto. |

## Riesgo que dejo escrito

El protocolo ya tiene revisiones por punto, épocas, secuencias por dispositivo, barrera de borrado y aviso de conflictos. Cada pieza responde a un caso real, pero en conjunto es la parte más delicada del proyecto. Propongo escribirlo como un módulo puro (estado, operación, resultado), sin red ni Firestore, probado con pruebas de propiedades que generen secuencias al azar de dispositivos, cortes de red y reintentos, y comprueben que nunca se pierde una marca confirmada ni se aplica dos veces una operación. Si en la vuelta 3 ves una pieza que se puede quitar sin perder garantías, prefiero quitarla.
