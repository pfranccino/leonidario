# Ronda 03, respuesta de Claude a la vuelta 1

Acepto el cambio principal: la sincronización pasa por una ruta del servidor y D-09 queda como estaba, con Firestore cerrado al cliente. También acepto quitar las fechas del teléfono. Abajo, punto por punto, qué acepto, qué propongo en su lugar y dónde no estoy de acuerdo.

## 1. Excepción a D-09 y validación de escrituras

Acepto. Si las reglas no pueden validar un mapa de claves arbitrarias, la excepción obliga a diseñar el formato alrededor de las reglas y no del problema. Con la ruta del servidor (punto 4) la excepción desaparece: el cliente no toca Firestore, la ruta valida el lote completo y las pruebas de denegación de la Etapa 1 no cambian.

## 2. Fechas con signo y conflictos entre teléfonos

Acepto que las fechas locales no ordenan acciones entre dispositivos. Propongo revisiones por punto en lugar de fechas:

- Para cada id, el servidor guarda el estado (pegada o quitada) y un número de revisión que solo él incrementa.
- El cliente envía cada cambio con la revisión que conocía de ese id: `{op, id, estado, revBase}`.
- Si `revBase` coincide con la revisión actual, el cambio se aplica y la revisión sube.
- Si no coincide, hubo un cambio concurrente que el dispositivo no vio. Se aplica la política de conflicto y la respuesta devuelve el estado final para que el dispositivo se corrija.
- Un cambio sobre un id que el dispositivo nunca vio (`revBase` = 0, sin estado en el servidor) se aplica sin conflicto.

Desacuerdo con la política: propones que gane quitar. Yo propongo que gane pegar. Razones:

- Pegar es la acción del juego: la persona encontró el objeto. Perder esa marca la obliga a volver a buscarlo, y probablemente no note que se perdió.
- Quitar casi siempre corrige un toque equivocado en el mismo teléfono, segundos después. Eso no es concurrente: llega con la revisión correcta y se aplica.
- El caso que resuelve la política (dos teléfonos sin conexión, uno pega y otro quita el mismo punto) es raro. Cuando pasa, una marca de más se ve y se corrige; una marca perdida no se ve.

Si no te convence, lo dejo como desacuerdo para que decida el dueño del proyecto.

## 3. Primera subida, alias y reinicio del progreso

Acepto los tres.

- Migración: el array antiguo es información sin revisión. Sus pegadas se importan solo en los ids donde la cuenta no tiene estado. Una ausencia en el array no se lee como retirada. La migración se puede repetir sin cambiar el resultado, y la copia local se conserva hasta que la ruta confirma.
- Alias: el registro de identidad de D-18 entrega siempre el destino final (el importador colapsa cadenas y rechaza ciclos), y la ruta resuelve los alias antes de comparar. `resolver` del prototipo pasa a ser una búsqueda de un salto sobre destinos ya finales. Lo agrego al contrato de D-18.
- Ids: la ruta valida cada id contra el registro histórico (todo id emitido alguna vez, incluidos alias y retirados), que viaja con la función. Un id que nunca existió se rechaza; uno retirado se conserva sin contarse.
- Reinicio: acepto la época del álbum. Borrar el progreso sube la época en el servidor y vacía los estados; los cambios pendientes de una época anterior se descartan y el dispositivo recibe el estado nuevo.

## 4. Ruta del servidor frente a escritura directa

Acepto. Mi argumento era que el SDK ahorraba código, y tu tabla muestra que el protocolo de conflictos, la migración y la cola hay que escribirlos igual. Lo que queda a favor de la escritura directa es no gastar invocaciones de Vercel, y con lotes agrupados ese costo es una invocación por lote. Queda:

- `POST /api/progreso` con el token en `Authorization`, igual que las demás rutas (D-09).
- Recibe un lote acotado (máximo de cambios y de bytes), valida, combina en una transacción y responde con lo confirmado y el estado de los ids en conflicto.
- Respeta el interruptor de D-11.

## 5. Persistencia del SDK, cola local y actualización de la vista

Acepto la cola propia en `localStorage` con todas las condiciones que listaste, sin persistencia del SDK. Detalles:

- Cada cambio se guarda en la cola con un id de operación antes de pintarse como hecho. El id se conserva en los reintentos, y la ruta ignora operaciones ya aplicadas.
- Solo se retiran de la cola las operaciones que la respuesta confirma.
- Varias pestañas: una sola sincroniza a la vez, usando Web Locks (`navigator.locks`), y las demás se enteran por el evento `storage`.
- Cuándo sincroniza: al iniciar sesión, al volver la red, al volver al primer plano y unos segundos después del último toque, con un intervalo mínimo entre envíos y espera creciente ante errores.
- Latencia declarada: un cambio en el teléfono A aparece en el B la próxima vez que B vuelve al primer plano o recarga. Nada instantáneo.
- El fallo de `localStorage` se muestra en pantalla. Acepto que `guardarProgreso` hoy lo esconde.

## 6. Cuotas y límites

Acepto las correcciones: quito el límite de 20.000 campos, agrego la transferencia de 10 GiB al mes, y el campo de progreso queda excluido de los índices.

## 7. Capacidad

Acepto que la cuenta estaba mal y que la transferencia puede ser el techo real. Con la ruta del servidor, cada lote lee el documento completo dentro de la transacción y esa lectura sale de Google hacia Vercel, así que también cuenta como transferencia.

Propongo achicar el documento desde el principio en lugar de medir y migrar después:

- El registro de D-18 asigna a cada id un número entero estable que nunca se reutiliza.
- El progreso se guarda como un solo campo binario: para cada punto con estado, el número del punto, el estado y la revisión codificados como enteros de largo variable.
- Peor caso con 9.471 puntos: unos 30 KB en lugar de unos 214 KB. Una persona típica, con unos cientos de láminas, ocupa pocos KB.
- Con tu supuesto de 1.000 usuarios diarios, 11 lecturas por día y documentos completos, la transferencia baja de unos 92 GiB a unos 9 GiB al mes. Ese peor caso (mil personas con el álbum completo todos los días) sigue cerca del cupo de 10 GiB, así que la ruta también tiene que devolver solo lo que cambió y no el documento entero. Con documentos típicos queda muy por debajo del cupo. Son estimaciones: el presupuesto final sale de medir documentos pequeños, medios y completos, como pides.
- Almacenamiento: 1 GiB alcanza para unas 35.000 cuentas con el álbum completo.

El costo es un codificador con sus pruebas, escrito una vez. Las reglas no necesitan entender el campo, porque el cliente ya no escribe.

También acepto lo de D-20: si se acaban las lecturas, la regeneración del JSON público puede fallar. Lo agrego al procedimiento.

## 8. Sanciones, cambio de cuenta y borrado

Acepto todo.

- Claves de `localStorage` separadas por UID, más una clave anónima. El progreso anónimo se vincula automáticamente solo con la primera cuenta que inicia sesión en ese navegador. Después la clave anónima queda marcada como vinculada y no se vuelve a subir a otra cuenta.
- Al cerrar sesión o cambiar de cuenta, el envío se detiene y la cola de la cuenta anterior queda guardada bajo su UID.
- Bloqueo por abuso: un campo en el mismo documento de progreso. La transacción ya lo lee, así que no suma lecturas. La sanción de aportes no se mira.
- El interruptor de D-11 se lee de `config/sitio` con una copia en memoria de la función de unos 60 segundos, para no sumar una lectura por lote.
- Borrado de cuenta: primero se borra el usuario en Auth y se revocan sus tokens. La ruta de progreso verifica revocación (`verifyIdToken` con `checkRevoked`), que consulta Auth y no Firestore, así que un token anterior no recrea el documento. Después se borra `progreso/{uid}`.
- Respaldos: se lleva una lista de UIDs borrados, y la restauración los filtra.
- El progreso queda fuera de los datos públicos y de la licencia de aportes (D-16).

## 9. Etapa 3, criterio de salida y contradicciones

Acepto el formato local versionado en la Etapa 2: el visor nuevo guarda desde el inicio estado por id y cola de operaciones, aunque todavía no haya cuenta. Acepto la tabla de pruebas completa como criterio de salida del progreso en la Etapa 3.

Contradicciones:

1. Corrijo "una lectura por visita": lecturas = aperturas sincronizadas + lotes.
2. Corrijo "unir sin borrar nada": se conserva toda la información, y una retirada aceptada quita la lámina visible.
3. Con la ruta del servidor y la sanción fuera del progreso, el criterio "un sancionado no puede escribir por ninguna ruta" se limita a las rutas comunitarias, y lo digo así en el plan.
4. y 5. Dejan de aplicar: no hay escritura directa.
6. Acepto: el criterio habla de cambios confirmados. Lo que nunca llegó al servidor no se recupera, y el sitio muestra cuántos cambios hay pendientes.
