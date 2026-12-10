antislop active: during (global preference).

**Revisión adversarial Codex 09.** Fecha: 10 de diciembre de 2026. Rama: `sitio/registro-y-proyecto-unico`.

P1 es viable con este adaptador, pero todavía no demuestra que resuelva el fallo de Android. P2 necesita corregir cómo pausa y reanuda el progreso. P3 requiere precisar las licencias y la información legal. P4 necesita un inventario y una migración antes de borrar el proyecto anterior.

Revisé el código y ejecuté dos comprobaciones en memoria, sin modificar archivos. No ejecuté un despliegue nuevo ni un inicio de sesión en el teléfono de Paul. Las consultas a los dominios publicados no estuvieron disponibles desde la herramienta web; por tanto, las configuraciones actuales del panel de Vercel siguen sin verificarse.

Uso **Bloquea** cuando el problema impide cerrar el objetivo o puede perder datos; **Importante** cuando exige corregir la propuesta; **Menor** cuando afecta su precisión o documentación.

1. **Menor · P1: el middleware sí puede atender `/__/auth/*` sin una página correspondiente.**

   La refutación «Vercel responde 404 antes del middleware» no se sostiene con esta versión. El adaptador usa el modo `classic` por defecto y genera una ruta de respaldo hacia la función cuando la ruta 404 es dinámica. La salida local contiene precisamente `^/.*$ → _render`. Véanse [index.js:78](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@astrojs/vercel/dist/index.js:78>), [index.js:293](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@astrojs/vercel/dist/index.js:293>) y [config.json:38](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/.vercel/output/config.json:38>).

   El entrypoint llama a `app.render()` aunque `app.match()` no encuentre una ruta. Astro selecciona entonces su 404 dinámico para permitir que se ejecute el middleware. Fuentes: [entrypoint.js:54](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@astrojs/vercel/dist/serverless/entrypoint.js:54>), [fetch-state.js:818](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/astro/dist/core/fetch/fetch-state.js:818>) y [handler.js:165](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/astro/dist/core/routing/handler.js:165>).

   Lo comprobé usando el manifiesto compilado y un middleware sustituido únicamente en memoria:

   | Solicitud | Destino de Vercel | `app.match()` | Middleware | Respuesta |
   |---|---|---|---|---|
   | `/__/auth/handler?state=example` | `_render` | sin coincidencia | ejecutado | 200 del middleware |
   | `/__/auth/iframe` | `_render` | sin coincidencia | ejecutado | 200 del middleware |
   | `/ruta-que-no-existe` | `_render` | sin coincidencia | ejecutado | 404 al continuar |

   Propuesta concreta: conservar el middleware como opción válida y registrar esta dependencia. Si después se introduce un 404 prerenderizado, repetir la comprobación: el adaptador puede enviar directamente a `/404.html`.

2. **Importante · P1: devolver solamente cuerpo, estado y `content-type` no define un proxy transparente.**

   P1.2 acepta únicamente GET y elimina todas las cabeceras salvo una. Firebase documenta un proxy de **GET y POST** para `/__/auth/`. Que el flujo actual de Google use GET no convierte esa restricción en equivalente al contrato documentado. [Propuesta:16](<C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/codex-09-propuesta.md:16>), [Firebase, opción 3](https://firebase.google.com/docs/auth/web/redirect-best-practices#option_3_proxy_auth_requests_to_firebaseappcom).

   Hay que resolver expresamente estos casos:

   - Conservar las cabeceras de seguridad aplicables. `X-Frame-Options: SAMEORIGIN` se evalúa respecto del origen desde el que recibe la respuesta el navegador; no exige quitarlo por venir originalmente de Firebase.
   - Controlar las redirecciones de `fetch`. Su seguimiento automático puede ocultar una respuesta 30x; una respuesta reenviada necesita conservar un `Location` válido.
   - Definir la caché de los callbacks y del iframe. No deben entrar en ISR ni compartirse respuestas que dependan de la solicitud.
   - Si `fetch` entrega el cuerpo descomprimido, no copiar encima el `Content-Encoding` ni el `Content-Length` originales.

   `/__/firebase/init.json` aparece expresamente en la alternativa de **autoalojar** los helpers. Su ausencia no demuestra, por sí sola, que falle la alternativa de proxy. El SDK instalado construye directamente las URL de `handler` e `iframe`: [SDK:10507](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@firebase/auth/dist/esm/index-4NFEPWkC.js:10507>) y [SDK:10732](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@firebase/auth/dist/esm/index-4NFEPWkC.js:10732>).

   Propuesta concreta: especificar métodos y cabeceras, comprobar los recursos que pide el helper real y agregar `init.json` si efectivamente lo solicita. Si se crea un endpoint explícito, excluirlo del ISR: actualmente solo se excluye `/api/`, en [astro.config.mjs:35](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/astro.config.mjs:35>).

3. **Bloquea cerrar el incidente · P1: compatibilidad con popup no equivale a reparación demostrada en Android.**

   El cliente utiliza `signInWithPopup`, en [firebase-cliente.ts:28](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/firebase-cliente.ts:28>). El SDK también usa un iframe y comprueba su almacenamiento durante ese flujo: [SDK:9746](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@firebase/auth/dist/esm/index-4NFEPWkC.js:9746>) y [SDK:10803](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/node_modules/@firebase/auth/dist/esm/index-4NFEPWkC.js:10803>). Por tanto, servir ambos helpers desde el mismo origen **es compatible con popup** y puede corregir problemas de acceso entre orígenes.

   Sin embargo, el mensaje de estado inicial ausente no identifica una causa única. Existe un reporte reproducido en Android donde el proxy tampoco resuelve el problema porque una aplicación externa devuelve el flujo a otra pestaña. Ese caso corresponde a Facebook; no demuestra que Google falle igual en Leonidario. Sí refuta que el mensaje baste para diagnosticar partición de almacenamiento. [Reporte en firebase-js-sdk #9256](https://github.com/firebase/firebase-js-sdk/issues/9256#issuecomment-4621578685).

   Tampoco hay fundamento para exigir inmediatamente `signInWithRedirect`. Firebase lo prefiere en móviles, pero cambiarlo requiere recuperar el resultado al cargar la página; el código actual no lo hace. [Documentación de Google Sign-In](https://firebase.google.com/docs/auth/web/google-signin).

   Propuesta concreta: probar primero popup con proxy en el Chrome de Android afectado, registrando versiones, continuidad de la pestaña, callback y retorno a Leonidario. Si falla, comparar redirect con `getRedirectResult()` y conservar la aceptación pendiente durante la navegación. Localhost y previews, que P1 mantiene con `firebaseapp.com`, no validan ese recorrido completo.

   También debe matizarse D-14: afirmar que el popup funciona sin estas consideraciones es demasiado categórico. [Decisiones:229](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:229>).

4. **Importante · P1: no es un proxy abierto arbitrario, pero GET y un prefijo no agotan sus riesgos.**

   Un destino fijo por compilación evita que el solicitante elija libremente el servidor. La elección de proyecto ya está determinada por `VERCEL_ENV`, en [astro.config.mjs:42](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/astro.config.mjs:42>), coherente con D-10 y [firebase-web.ts:15](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/lib/firebase-web.ts:15>).

   Quedan el consumo de funciones, los parámetros controlados por terceros y las redirecciones del upstream. Además, esos scripts se ejecutarán bajo el origen de Leonidario. Las cinco invocaciones indicadas son una estimación sin medición aportada. [Propuesta:21](<C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/codex-09-propuesta.md:21>).

   Propuesta concreta: fijar el origen de destino, validar la ruta normalizada, limitar métodos y tamaño de cuerpo, establecer timeout y no reenviar `Authorization` ni cookies de Leonidario a Firebase Hosting. Evitar registrar consultas OAuth completas. Medir solicitudes reales antes de dar un costo por inicio de sesión. No encuentro evidencia suficiente para afirmar que quitar `Set-Cookie` rompa hoy Google; esa decisión debe verificarse contra el helper utilizado.

5. **Bloquea · P2: detener la sincronización puede perder cambios hechos durante la pausa.**

   Actualmente cualquier 403 llama a `detener()`, que pone `sesion = null`. Desde entonces, `registrarCambio()` solo conserva cambios si existe `enEspera`; después de una descarga normal esa variable ya es `null`. Fuentes: [sincronizacion.ts:132](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/sincronizacion.ts:132>), [sincronizacion.ts:195](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/sincronizacion.ts:195>) y [sincronizacion.ts:254](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/sincronizacion.ts:254>).

   Caso concreto: la cuenta tiene una lámina pegada; llega el 403 de términos; la persona la despega y acepta después. El navegador guarda la retirada en su copia visible, pero no en el registro de operaciones. Al reanudar, la descarga vuelve a mostrarla pegada. La migración no recupera retiradas ni sobrescribe estados existentes: [local.ts:218](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/lib/progreso/local.ts:218>). La actualización de pantalla también guarda ese estado descargado: [progreso-cuenta.ts:29](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/progreso-cuenta.ts:29>).

   Reproduje el recorrido con las funciones puras: sin registrar la retirada, terminó con la lámina pegada y cero pendientes; conservando la operación, quedó despegada y con un pendiente.

   Propuesta concreta: separar **pausar la red** de **desvincular la cuenta**. Durante la pausa deben seguir persistiendo pegadas y retiradas con sus revisiones. Reanudar conservando pendientes, lote enviado y conflictos. Pausar por un cambio contractual sustancial es una decisión defendible si se explica y se permite seguir usando el mapa y borrar la cuenta; el comportamiento actual de detención no sirve para implementarla.

6. **Importante · P2: una pestaña abierta necesita entender el rechazo y conservar la versión que aceptó.**

   Hoy GET y POST de progreso interpretan todo 403 como un problema genérico de cuenta. No leen `error: "terminos"`. Tampoco vuelven a consultar `/api/sesion` cuando cambia la versión: el aviso de actualización solo ofrece recargar. [sincronizacion.ts:146](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/sincronizacion.ts:146>), [version.ts:13](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/version.ts:13>).

   Además, `registrar()` captura sus errores y resuelve igualmente; su llamador arranca después `alEntrar()`. Añadir `terminosVigentes` a la respuesta sin cambiar esa secuencia no impediría la sincronización. [cuenta.ts:34](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/cuenta.ts:34>), [cuenta.ts:55](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/cuenta.ts:55>).

   Propuesta concreta: devolver un resultado explícito de registro y activar la red solo tras confirmación del servidor. Distinguir el rechazo de términos en ambos métodos y en el reinicio. Informar la versión vigente y mostrar su texto antes de aceptar. Una pestaña antigua debe recibir el rechazo de su versión anterior, nunca convertir silenciosamente su casilla antigua en aceptación de la nueva. La intención de aceptar debe capturarse antes del popup y coordinarse con el observador de Firebase.

7. **Importante · P2: la comprobación del servidor debe cubrir cuentas que ya tienen progreso.**

   La transacción actual solo consulta `usuarios/{uid}` cuando aún no existe el documento de progreso. Si la aceptación se comprobara únicamente al crear la cuenta o dentro de esa rama, los usuarios existentes evitarían la restricción. [servidor.ts:44](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/lib/progreso/servidor.ts:44>).

   Propuesta concreta: verificar la versión en GET y en cada transacción de POST, incluido reinicio y reintentos, antes de devolver datos o resultados. Mantener la barrera `borrando`; actualizar la aceptación con una transacción que preserve `rol`, `alias` y `creado`. El contrato actual de esos campos está en [sesion.ts:33](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/lib/sesion.ts:33>).

   El borrado debe continuar disponible sin aceptar condiciones nuevas: [api/cuenta.ts:10](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/api/cuenta.ts:10>). Esto conserva el compromiso de D-16 y la barrera de D-22. [Decisiones:256](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:256>), [decisiones:347](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:347>).

8. **Importante · P2: la fecha legal es incorrecta y la casilla no resuelve por sí sola la base jurídica.**

   La propuesta presenta la reforma como vigente desde el 1 de diciembre de 2026. D-16 ya recoge su postergación al **15 de octubre de 2027**, confirmada por la Ley 21.855. [Propuesta:36](<C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/codex-09-propuesta.md:36>), [decisiones:244](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:244>), [BCN, Ley 21.855](https://www.bcn.cl/leychile/navegar?idNorma=1230520).

   Respecto de juntar las declaraciones: una casilla puede recoger aceptación contractual y constancia de información, pero «leí la privacidad» no equivale a consentir un tratamiento concreto. La AEPD distingue ambas cosas. Además, la base contractual del RGPD no debe trasladarse automáticamente al régimen chileno vigente, cuyo artículo 4 exige autorización legal o consentimiento expreso. [AEPD](https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/6-el-deber-de-informacion/FAQ-0248-sobre-si-el-usuario-tiene-que-dar-consentimiento-a-clausula-de-privacidad), [BCN, artículo 4](https://www.bcn.cl/leychile/Navegar?idNorma=141599&idParte=8642683).

   Propuesta concreta: corregir la fecha y distinguir aceptación de términos, información de privacidad y consentimiento cuando corresponda. No hacen falta dos casillas obligatorias por una regla universal. Si se necesita consentimiento, formular su finalidad por separado. Revisar también la afirmación actual sobre base legal en [privacidad.astro:90](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/privacidad.astro:90>).

9. **Importante · P2: versión y timestamp sirven si identifican un texto recuperable; la propuesta confunde versión y fecha.**

   El UID autenticado, la versión y una fecha del servidor permiten registrar una aceptación sin guardar IP. No prueban que alguien leyera el documento. El campo propuesto conserva solamente la última aceptación, y resulta insuficiente para reconstruir las anteriores si se sobrescribe.

   Hay además una contradicción: P2.1 hace depender las fechas de una sola versión y P2.6 permite cambiar la fecha sin cambiarla. [Propuesta:35](<C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/codex-09-propuesta.md:35>), [propuesta:40](<C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/codex-09-propuesta.md:40>).

   Propuesta concreta: separar versión contractual, revisión de privacidad y fecha de actualización. Archivar el texto exacto asociado a cada revisión, incluida la declaración de la casilla. Conservar aceptaciones por versión si se quiere acreditar su historial, sin renovar el timestamp por cada visita o reintento. El servidor obtiene el UID del token, como ya hace [api/sesion.ts:11](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/api/sesion.ts:11>).

10. **Importante · P3: la prohibición general de descarga automatizada puede restringir derechos CC BY.**

    Prohibir descargar datos «en masa, con programas automáticos» alcanza usos permitidos por CC BY 4.0 aunque el sitio permita después reutilizarlos desde otro lugar. La licencia impide imponer condiciones adicionales que restrinjan los derechos concedidos. [Propuesta:53](<C:/Users/Paul Ayala/Desktop/gtamap/docs/revisiones/codex-09-propuesta.md:53>), [CC BY 4.0, sección 2.a.5.B](https://creativecommons.org/licenses/by/4.0/legalcode.es#s2a5B).

    D-16 exige conservar la licencia de cada importación y distinguirla de los futuros aportes BY-SA. [Decisiones:246](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:246>), [decisiones:251](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:251>).

    Propuesta concreta: prohibir solicitudes que sobrecarguen o eludan controles de acceso, con independencia de que sean manuales o automáticas. Aclarar que la restricción de abuso no reduce los derechos de las licencias aplicables. Mantener enlaces a fuentes y descargas. El texto actual ya prohíbe la sobrecarga en [terminos.astro:48](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/terminos.astro:48>). El aviso no demuestra que exista un mecanismo técnico de bloqueo.

11. **Importante · P3: hay afirmaciones que requieren más precisión que los cambios propuestos.**

    La frase sobre uso no comercial coincide con D-02 y D-20; no implica autorización de Rockstar. La descripción vigente del procesamiento está en **D-23**: teselas distribuidas por gtadb, agrupadas y recomprimidas, con filtro oscuro. D-23 también reconoce que no se comprobó su identidad con un original de Rockstar. [Decisiones:377](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:377>), [decisiones:380](<C:/Users/Paul Ayala/Desktop/gtamap/docs/decisiones.md:380>). Propuesta: describir esa procedencia y las modificaciones, y mantener el contacto para retirada.

    La incorporación de tema y misiones como preferencias locales sí coincide con [tema.ts:14](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/tema.ts:14>) y [pagina.ts:261](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/pagina.ts:261>). También es correcto conservar los encabezados existentes.

    Quedan dos precisiones concretas en privacidad: el encabezado «Google nos entrega» no debe abarcar la aceptación que genera Leonidario; y «se eliminan de inmediato» omite los fallos parciales que requieren completar el borrado. [Privacidad:53](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/privacidad.astro:53>), [privacidad:106](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/privacidad.astro:106>), [cuenta.ts:17](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/lib/cuenta.ts:17>). Propuesta: separar los datos generados por el servicio y explicar el bloqueo inmediato de la cuenta y la finalización del borrado si una operación falla.

12. **Bloquea borrar el proyecto · P4: falta demostrar equivalencia y resolver la vinculación local.**

    No puedo confirmar que `leonidario` tenga todas las variables, protección, integración Git, Analytics y región del anterior. Son ajustes del servicio que el repositorio no reproduce completamente. Sí encontré que el enlace local continúa apuntando a **`leonidario-sitio`**, en [project.json:1](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/.vercel/project.json:1>). Ese archivo está ignorado: [sitio/.gitignore:3](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/.gitignore:3>).

    Propuesta concreta: antes de borrar, comparar los ajustes de ambos proyectos y volver a vincular la CLI al proyecto definitivo. Comprobar las credenciales por ambiente sin publicar secretos: producción debe aceptar únicamente `leonidario-prod`, y preview/desarrollo únicamente `leonidario-dev`. Esa barrera ya existe en [credencial.ts:9](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/lib/credencial.ts:9>).

    Incluir en el inventario la región efectiva de funciones y Analytics: la falta de este último en el proyecto anterior ya figura en [tareas.md:81](<C:/Users/Paul Ayala/Desktop/gtamap/docs/tareas.md:81>). Tener el mismo código no demuestra equivalencia operativa.

13. **Importante · P4: `leonidario.vercel.app` ya tiene una migración; un 308 directo puede saltársela.**

    La afirmación «sirve el mismo contenido en los dos» omite que el HTML reconoce exactamente ese hostname, lee su `localStorage` y navega a `leonidario.app` llevando progreso y preferencias en el fragmento. [index.astro:35](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/index.astro:35>).

    Una redirección HTTP ejecutada antes de servir esa página no puede leer el almacenamiento del origen antiguo. Puede dejar atrás progreso que nunca se sincronizó.

    Propuesta concreta: conservar temporalmente esa migración en el origen antiguo y verificarla antes de sustituirla por una redirección general. Mantener ruta y consulta. Para los alias que sigan sirviendo el visor, asegurar que el acceso termina en el dominio donde P1 activa el proxy. La etiqueta `canonical` de [index.astro:33](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/index.astro:33>) no realiza esa navegación.

14. **Bloquea la eliminación inmediata · P4: borrar `leonidario-sitio` rompe enlaces y puede dejar progreso pendiente inaccesible.**

    Su dirección se usó para validar producción y se pidió a Paul iniciar sesión allí. [Tareas.md:81](<C:/Users/Paul Ayala/Desktop/gtamap/docs/tareas.md:81>). Compartir Firebase de producción conserva el progreso ya confirmado en Firestore, pero no traslada la sesión del navegador ni sus operaciones locales pendientes.

    El puente existente solo reconoce `leonidario.vercel.app`; no cubre `leonidario-sitio.vercel.app`. [Index.astro:41](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/pages/index.astro:41>).

    Propuesta concreta: resolver primero la continuidad de esa dirección. Comprobar si puede trasladarse al proyecto definitivo; si no, mantener un puente temporal con migración o exportación y un plazo de retirada. Probar enlaces guardados, progreso anónimo y cambios pendientes. Quitar la dirección de los dominios autorizados después de completar esa transición.

15. **Importante · P4: staging protegido exige una prueba propia del retorno OAuth.**

    Vercel Authentication añade una barrera anterior a Astro. Su cookie de acceso está asociada a la URL del despliegue; no se transfiere automáticamente entre direcciones del mismo despliegue. [Documentación de Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication#vercel-authentication-security-considerations).

    Propuesta concreta: autorizar y abrir primero `stg.leonidario.app` en el mismo navegador de la prueba. Verificar que el retorno a `/__/auth/handler` y el iframe alcanzan Firebase mediante el proxy sin recibir la pantalla de Vercel. No dar por cubierto ese caso por haber iniciado sesión en una URL de preview. La URI OAuth autorizada y el dominio autorizado de Firebase son requisitos separados.

    Sobre `ISR_TOKEN`, no encuentro un bloqueo actual: el adaptador admite que esté ausente y las API privadas ya están excluidas de ISR. Debe quedar pendiente para la invalidación de D-08. Sobre «local con emuladores», el cliente todavía no llama a `connectAuthEmulator`; hoy inicializa la configuración de desarrollo real. Corregir esa fila o implementar la conexión explícita. [Firebase-cliente.ts:17](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/src/visor/firebase-cliente.ts:17>), [documentación del emulador](https://firebase.google.com/docs/emulator-suite/connect_auth#web).

Antes de integrar, las comprobaciones decisivas son: popup real en el Android afectado; pausa y reanudación sin perder pegadas ni retiradas; pestaña antigua recibiendo términos nuevos sin aceptación automática; borrado disponible sin aceptar; y migración de los dos orígenes antiguos antes de retirarlos. Las pruebas actuales de cuenta solo comprueban la carga del SDK y el botón, en [visor.spec.ts:76](<C:/Users/Paul Ayala/Desktop/gtamap/sitio/pruebas/e2e/visor.spec.ts:76>); no acreditan esos recorridos.