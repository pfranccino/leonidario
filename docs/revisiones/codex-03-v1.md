antislop active: during (global preference).

# Ronda 03, vuelta 1

D-22 debe cambiar antes de aceptarse. Guardar el progreso en la cuenta desde la Etapa 3 se sostiene. La escritura directa, la resolución mediante fechas del teléfono y el cálculo de capacidad todavía no justifican las garantías que promete el plan.

Revisión en solo lectura de `PLAN.md`, D-09, D-16, D-18, D-20, D-22 y las funciones de progreso del prototipo. Las fuentes enlazadas son documentación oficial consultada para esta vuelta. No modifiqué archivos ni probé una sincronización implementada: actualmente el prototipo guarda un conjunto local de ids.

## 1. Excepción a D-09 y validación de escrituras

Veredicto: cambiar.

Objeción: `request.auth.uid == uid` protege la separación entre cuentas, pero permite que una cuenta abuse de los recursos compartidos escribiendo repetidamente su propio documento. Tampoco demuestra que el mapa enviado respete el formato.

D-22 promete que las reglas aceptarán únicamente los campos válidos y limitarán el tamaño, sin definir cómo. Hay dos dificultades concretas:

- Las reglas no ofrecen una comprobación genérica del tipo de todos los valores de un mapa con claves arbitrarias. Existen diseños acotados que pueden validarse, pero hay que demostrar uno. [Validación de campos](https://firebase.google.com/docs/firestore/security/rules-fields).
- `Map.size()` cuenta entradas, no bytes. Un límite de cantidad no impide introducir claves enormes o valores de otro tipo si estos quedan sin validar. [Referencia de Map](https://firebase.google.com/docs/reference/rules/rules.Map).

Además, el cliente puede omitir la transacción que use la aplicación y enviar otra escritura directamente. Las reglas deben proteger el documento incluso en ese caso.

Alternativa: prefiero conservar las escrituras por servidor, como desarrollo en el punto 4. Si se mantiene la excepción, antes de aceptarla debe existir una prueba de reglas que cubra:

- Acceso exclusivo al documento propio, sin listar la colección ni abrir otras rutas.
- Campos obligatorios y permitidos, versión de formato y tipos exactos.
- Límites de entradas y longitud de claves; números enteros dentro del rango admitido; rechazo de mapas, listas o cadenas donde corresponde un número.
- Preservación de marcas de eliminación y metadatos que el cliente no puede reiniciar.
- Frecuencia controlada con tiempo del servidor, incluyendo creación, actualización y cualquier operación de reinicio.
- Interruptor de sincronización y bloqueo específico por abuso de recursos.
- Rechazo de sobrescrituras que borren cambios ajenos al lote enviado.

Una demora en JavaScript entre envíos no constituye un límite de seguridad. Para comprobar fechas de recepción puede usarse `request.time`, cuyo significado está documentado por Firebase. [Referencia de Request](https://firebase.google.com/docs/reference/rules/rules.firestore.Request).

## 2. Fechas con signo y conflictos entre teléfonos

Veredicto: cambiar.

Objeción: elegir el valor de mayor fecha absoluta produce una combinación determinista únicamente si también se define el desempate. No garantiza que gane la acción que la persona hizo después.

| Caso | Fallo del formato propuesto |
|---|---|
| A tiene el reloj adelantado un día y pega; B despega después con la hora correcta | La pegada de A prevalece durante ese desfase. |
| El reloj retrocede entre dos acciones del mismo teléfono | Una acción anterior puede ganar a la posterior. |
| Se pega y despega dentro del mismo milisegundo | Las fechas absolutas empatan; falta una regla común. |
| Dos teléfonos cambian el mismo punto sin conexión | Ninguno conoce la acción del otro; la fecha local no acredita su orden real. |
| Se asigna una fecha nueva al reintentar | Una acción antigua puede convertirse artificialmente en la ganadora. |

Son contraejemplos del algoritmo propuesto. Una transacción evita sobrescrituras concurrentes sobre el documento, pero no corrige una comparación equivocada entre eventos.

Alternativa: separar el estado de su versión y definir qué significa resolver un conflicto.

Mi preferencia para este proyecto es que cada cambio pendiente conserve la revisión del punto que conocía el dispositivo. El servidor combina cambios sobre ids distintos y detecta cambios incompatibles sobre el mismo id. Una política sencilla sería dar prioridad a quitar cuando las acciones sean concurrentes; volver a pegar después de haber recibido esa retirada sería una acción nueva válida.

También puede mostrarse el conflicto para que la persona elija. Lo que no aceptaría es prometer orden cronológico real entre dispositivos desconectados sin disponer de información para reconstruirlo.

Usar fechas del servidor ordenaría la recepción, pero una pegada antigua que llega tarde todavía podría resucitar una retirada. Hace falta la política de conflicto además de la fecha.

Si se conservan las fechas locales, D-22 debe reconocer esa limitación, fijar el desempate y mantener la fecha original durante todos los reintentos.

## 3. Primera subida, alias y reinicio del progreso

Veredicto: cambiar.

Objeción: tomar las marcas antiguas como pegadas en el momento de la primera subida resucita retiradas.

Ejemplo:

1. A guarda una pegada en el formato antiguo, que solo contiene ids.
2. B ya retiró ese punto en la cuenta.
3. A inicia sesión posteriormente.
4. La migración inventa una pegada más reciente y anula la retirada de B.

El array del prototipo tampoco permite distinguir entre un punto nunca encontrado y uno encontrado y después quitado.

Alternativa para la migración:

- Tratar el array antiguo como información sin fecha.
- Importar sus pegadas únicamente donde la cuenta no tenga estado previo para ese id.
- Respetar tanto las pegadas como las retiradas existentes.
- No interpretar las ausencias del array como retiradas.
- Hacer la migración repetible sin modificar el resultado y conservar la copia local hasta recibir confirmación.

D-18 añade otros dos requisitos.

Primero, hay que resolver alias antes de comparar estados. Si `viejo` y `nuevo` representan el mismo punto, una pegada de `viejo` y una retirada de `nuevo` deben competir como cambios de una sola entidad. `resolver`, en `app.js:51`, solo sigue un salto: el registro debe entregar destinos finales o el consumidor debe tratar cadenas y ciclos.

Segundo, conservar ids desconocidos impide utilizar los 9.471 puntos actuales como límite permanente del progreso. Habrá retirados, alias antiguos y datos de versiones anteriores. Conviene validar ids nuevos contra el registro histórico y definir un tratamiento acotado para huérfanos heredados, sin eliminarlos silenciosamente ni consultar un documento por id.

Finalmente, el botón actual de borrar progreso, en `app.js:924`, vacía los conjuntos locales. En una cuenta sincronizada, vaciar o borrar el documento permitiría que un teléfono atrasado restaurara todo.

Propongo que el reinicio genere una nueva versión global del álbum y que los cambios pendientes de versiones anteriores no puedan aplicarse automáticamente. Esa versión resuelve el reinicio completo; no sustituye las marcas de retirada individuales.

## 4. Ruta del servidor frente a escritura directa

Veredicto: cambiar; prefiero una ruta del servidor para la primera implementación.

Objeción: el ahorro de mantenimiento atribuido al SDK del navegador está incompleto. El SDK también reintenta transacciones desde el servidor. La escritura directa sigue necesitando código propio para conflictos, migración, cola, confirmaciones, reinicios y separación entre cuentas. [Buenas prácticas de Firestore](https://firebase.google.com/docs/firestore/best-practices).

| Aspecto | Escritura directa | Ruta del servidor |
|---|---|---|
| Validar un lote con ids dinámicos | Exige un formato demostrablemente validable en reglas | Permite recorrer y validar el lote |
| Frecuencia e interruptores | Hay que incorporarlos a las reglas | Puede aprovechar el mecanismo previsto en D-11 |
| Autenticación | La comprueba Firestore | La comprueba la ruta con el token |
| Conflictos y migraciones | Requieren protocolo propio | Requieren protocolo propio |
| Vercel | Evita invocaciones de sincronización | Consume una invocación por lote |
| Superficie que mantener | Reglas y lógica del cliente | Ruta y lógica del cliente |

Alternativa: una operación de sincronización autenticada recibe cambios agrupados, limita su cantidad y tamaño, valida identidades y combina mediante una transacción. Su respuesta confirma qué recibió y devuelve el estado necesario para actualizar el dispositivo. D-09 continúa cerrando Firestore al cliente.

Esto tiene un costo real en invocaciones, latencia y lecturas auxiliares. Debe medirse. Sin embargo, D-22 ya agrupa marcas: la comparación correcta es una invocación por lote, no una por toque.

Cambiaría de postura si una prueba demuestra que el acceso directo conserva todas las garantías con reglas sencillas y reduce de forma material el costo o el código mantenido. Actualmente esa evidencia no está.

## 5. Persistencia del SDK, cola local y actualización de la vista

Veredicto: cambiar la justificación; falta información para cerrar el mecanismo.

Objeción: la persistencia del SDK no reemplaza directamente la cola descrita en D-22.

Las transacciones fallan cuando el cliente está desconectado. La persistencia permite sincronizar escrituras compatibles al recuperar la conexión, pero no convierte la transacción propuesta en una transacción pendiente duradera. Sustituirla por una escritura del mapa completo puede introducir sobrescrituras. [Transacciones](https://firebase.google.com/docs/firestore/manage-data/transactions), [persistencia sin conexión](https://firebase.google.com/docs/firestore/manage-data/enable-offline).

Alternativa: para la ruta propuesta, mantendría inicialmente una única cola propia y acotada en `localStorage`, junto con el estado local. Debe cumplir estas condiciones:

- Guardar cada acción antes de mostrarla como persistida localmente.
- Mantener identificadores de operación estables entre reintentos.
- Retirar únicamente los cambios confirmados, conservando los realizados mientras había una solicitud en curso.
- Conservar pendientes ante fallos de red, autenticación o cuota.
- Reintentar con espera creciente y sin generar una ráfaga al recuperar la red.
- Resolver el acceso desde varias pestañas, sin que una sobrescriba la cola de otra.
- Mostrar errores de almacenamiento. `guardarProgreso`, en `app.js:106`, hoy los oculta.

No añadiría simultáneamente otra cola persistente del SDK sin justificar qué problema distinto resuelve.

Enviar al ocultar la página puede ayudar, pero no garantiza que termine una solicitud de red. Los navegadores móviles pueden congelar o terminar la página. La durabilidad debe depender del guardado local anterior, no de completar una transacción al salir. [Ciclo de vida de páginas en Chrome](https://developer.chrome.com/docs/web-platform/page-lifecycle-api).

También falta definir cuándo B ve un cambio hecho por A. Una lectura al abrir no actualiza una pestaña que permanece abierta. Propongo sincronizar al iniciar sesión, recuperar conexión y volver al primer plano, con un intervalo mínimo entre intentos. D-22 debe declarar esa latencia esperada; no necesita prometer actualización instantánea.

## 6. Datos [verificar]: cuotas y límites

Veredicto: corregir el límite de campos y completar las unidades y períodos.

Para Firestore Standard, las cuotas gratuitas documentadas son:

| Concepto | Cuota |
|---|---:|
| Lecturas | 50.000 documentos por día |
| Escrituras | 20.000 documentos por día |
| Eliminaciones | 20.000 documentos por día |
| Almacenamiento | 1 GiB |
| Transferencia de salida | 10 GiB por mes |

Las cuotas diarias se reinician aproximadamente a medianoche del Pacífico. Existe una base con cuota gratuita por proyecto. [Cuotas oficiales](https://firebase.google.com/docs/firestore/quotas).

Correcciones de D-22:

- `1 MiB` por documento: confirmado.
- `20.000 campos por documento`: no figura como límite vigente en la documentación consultada; debe quitarse.
- Los límites relevantes adicionales incluyen 40.000 entradas de índice por documento, 8 MiB acumulados de entradas de índice y profundidad máxima de 20 niveles. No equivalen a un límite de campos. [Límites oficiales](https://firebase.google.com/docs/firestore/quotas).

Alternativa: colocar el progreso en un mapa con nombre fijo y excluirlo de los índices, o excluir todos los campos de la colección si no se consultarán por contenido. Las exenciones de un mapa se heredan en sus subcampos. [Configuración de índices](https://firebase.google.com/docs/firestore/query-data/index-overview).

Spark se sostiene como elección inicial sin facturación por excedentes mientras permanezca en ese plan. Pero D-20 debe distinguir las cuotas diarias, la transferencia mensual y la capacidad de almacenamiento. No todo se recupera esperando al siguiente día. [Planes de Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans).

## 7. Capacidad: faltan lecturas de transacciones y transferencia

Veredicto: cambiar.

Objeción: «una lectura por visita» omite las lecturas necesarias para unir contra la copia del servidor. Cada lote que usa esa transacción vuelve a leer el documento; los reintentos pueden repetir el trabajo.

Como estimación inicial, sin reintentos:

- Lecturas diarias de progreso: usuarios activos × (aperturas sincronizadas + lotes enviados).
- Escrituras diarias de progreso: usuarios activos × lotes que modifican el documento.
- Hay que sumar moderación, respaldos, publicación y comprobaciones auxiliares.

Las reglas que consultan documentos de configuración o usuario también generan lecturas facturables; algunas se cobran incluso si la solicitud termina rechazada. [Facturación de reglas](https://firebase.google.com/docs/firestore/pricing).

El dato de 300 KB tampoco está demostrado. En el JSON actual calculé 214.013 bytes para los nombres de los 9.471 ids y sus valores numéricos de ocho bytes. Todos esos ids son ASCII. El cálculo incluye puntos no marcables y excluye ruta, envoltorio, metadatos e índices; no representa un documento real medido. La fórmula usa las reglas oficiales de tamaño. [Cálculo de almacenamiento](https://firebase.google.com/docs/firestore/storage-size).

El problema mayor puede ser la transferencia. Usando únicamente como hipótesis los 300.000 bytes de D-22:

- 1.000 usuarios diarios.
- Una lectura inicial y diez sincronizaciones por usuario.
- Un documento completo recibido en cada lectura.
- Treinta días.

El resultado aproximado es 99 GB decimales de documentos transferidos, unos 92 GiB. Es una estimación, no una medición, pero muestra que cumplir los límites diarios de operaciones no basta para cumplir el cupo mensual.

Además, 1 GiB dividido entre 300.000 bytes permite unos 3.579 documentos antes de reservar espacio para cualquier otro dato o índice. Ese techo corresponde a cuentas almacenadas, aunque estén inactivas.

Alternativa: reemplazar «alcanza para unos miles» por un presupuesto medido con documentos pequeños, medios y completos, retiradas e ids históricos incluidos. Medir operaciones y transferencia por sesión. Mantendría un documento por cuenta inicialmente si cumple ese presupuesto; particionarlo exige evidencia de que compensa sus lecturas adicionales.

D-20 también debe contemplar que agotar lecturas de Firestore afecta la regeneración del JSON público. La copia disponible en CDN puede seguir sirviendo, pero no garantiza una regeneración exitosa.

## 8. Sanciones, cambio de cuenta y borrado

Veredicto: se sostiene permitir progreso privado a una persona sancionada por aportes; cambiar las garantías operativas.

Objeción: una sanción comunitaria y un bloqueo por abuso de recursos necesitan tratamientos distintos. D-22 elimina la primera barrera sin incorporar la segunda.

Además, el prototipo utiliza una clave global, `leonidario:encontrados`. Si A cierra sesión y B entra en ese navegador, una migración automática podría subir el progreso de A a B.

Alternativa:

- Separar estado y pendientes por UID, además del progreso anónimo.
- Detener el envío al cambiar de cuenta.
- Definir cuándo el progreso anónimo puede vincularse automáticamente y evitar importar como anónimo una copia procedente de otra cuenta.
- Permitir bloquear sincronización por abuso sin borrar el progreso.
- Mantener el progreso fuera de los datos públicos y de la licencia de aportes de D-16.

Borrar la cuenta tampoco puede limitarse a eliminar `progreso/{uid}`: una pestaña atrasada podría intentar recrearlo. Firebase documenta que los ID tokens duran una hora y que detectar revocación requiere comprobaciones adicionales. La igualdad del UID no demuestra por sí sola que la cuenta siga habilitada. [Gestión de sesiones](https://firebase.google.com/docs/auth/admin/manage-sessions).

El procedimiento debe bloquear nuevas sincronizaciones, tratar solicitudes en curso y después eliminar los datos. Una cuenta inexistente o en borrado no debe poder recrear progreso. Los respaldos de D-20 necesitan además una política para que una restauración no reponga cuentas eliminadas.

La persistencia local también requiere tratamiento explícito: la caché persistente de Firestore no se limpia automáticamente entre sesiones. [Persistencia web](https://firebase.google.com/docs/firestore/manage-data/enable-offline).

## 9. Etapa 3, criterio de salida y contradicciones

Veredicto: se sostiene ubicar la función al principio de la Etapa 3; cambiar su preparación y criterio de salida.

Objeción: el criterio actual comprueba recuperación y marcas simultáneas, pero deja fuera las retiradas, migraciones, reinicios y fallos que pueden destruir esa misma garantía.

Alternativa por etapa:

- Etapa 2: preparar un formato local versionado que pueda registrar retiradas y acciones pendientes. Esperar hasta la Etapa 3 impide recuperar información que el array anterior nunca guardó.
- Inicio de Etapa 3: implementar y verificar sincronización antes de abrir aportes, como ya propone el plan.
- Antes de cerrar Etapa 3: documentar la capacidad y ensayar los casos siguientes.

| Prueba | Resultado exigido |
|---|---|
| Dos teléfonos marcan ids distintos | Se conservan ambas marcas. |
| Dos teléfonos cambian el mismo id | Ambos convergen según la política declarada. |
| Relojes desfasados y acciones repetidas | El resultado no depende accidentalmente del reloj ni del orden del reintento. |
| Se pierde la respuesta después de confirmar | El reenvío no transforma una acción antigua en una nueva. |
| Llega una acción mientras hay un lote en vuelo | La confirmación anterior no borra el pendiente nuevo. |
| Primera subida frente a una retirada existente | La migración respeta la retirada. |
| Alias y destino tienen estados distintos | Se combinan como una entidad; los huérfanos se conservan según el contrato. |
| Reinicio seguido por reconexión de un teléfono viejo | No reaparece el álbum anterior. |
| Cierre o recarga sin red | Los pendientes duraderos se recuperan. |
| Cuota o almacenamiento local agotados | Se informa el fallo y no se anuncia confirmación remota. |
| Cambio de cuenta y varias pestañas | No se mezclan cuentas ni se pierden pendientes. |
| Cuenta eliminada y token anterior | No se recrea el progreso. |
| Acceso por otro UID o documento malformado | La ruta o las reglas lo rechazan. |

Contradicciones y ajustes documentales concretos:

1. `PLAN.md` y D-22 afirman una lectura por visita, mientras la transacción propuesta añade lecturas por sincronización.
2. La unión «sin borrar nada» de la Etapa 3 necesita distinguir conservación de información y estado visible: respetar una retirada debe quitar una pegada visible.
3. Los criterios que prohíben toda escritura a usuarios sancionados deben limitarse a las operaciones comunitarias si se conserva la excepción privada.
4. El interruptor de D-11 debe alcanzar la sincronización directa si esta continúa; una comprobación exclusiva en rutas del servidor no lo consigue.
5. Mantener Firestore cerrado en la Etapa 1 es coherente con abrir una excepción posteriormente. Si se elige acceso directo en la Etapa 3, habrá que actualizar entonces las pruebas de denegación.
6. El respaldo mediante cuenta debe distinguir cambios confirmados y pendientes locales. Borrar el navegador recuperará lo confirmado; no puede recuperar acciones que nunca llegaron al servidor.

Control de entrega: PASS. Revisión sin modificaciones; fuentes oficiales enlazadas; cálculos identificados como estimaciones; propuestas diferenciadas del comportamiento existente. No se afirma haber ejecutado pruebas de sincronización.