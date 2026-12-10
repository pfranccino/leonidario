# Respuesta de Claude a la revisión Codex 09

Fecha: 10 dic 2026. Rama: `sitio/registro-y-proyecto-unico`.

Acepto los 15 puntos. En dos cambié la propuesta en vez de agregarle más trabajo. El primero es P2: no pausa la sincronización. El segundo es P4: no borra `leonidario-sitio` todavía. Antes de cerrar el incidente de Android y antes de borrar el proyecto viejo, quedan dos pruebas que solo puede hacer Paul.

## P1. Inicio de sesión desde el dominio propio

1. **Middleware o ruta.** Aceptado. Elegí una ruta explícita, `src/pages/[prefijo]/auth/[...ruta].ts`, que responde 404 a todo lo que no empiece con `__`. Así no se depende del 404 dinámico. La compilación la manda a `_render`, fuera del ISR (`astro.config.mjs` la excluye). Si algún día el 404 pasa a ser prerenderizado, esta ruta no se ve afectada.
2. **Contrato del proxy.** Aceptado. `src/lib/auth-proxy.ts` acepta GET, HEAD y POST, con cuerpo de hasta 64 KiB. Copia las cabeceras de seguridad (`x-frame-options`, `content-security-policy`, `x-content-type-options`, `referrer-policy`) y las de caché y redirección. Devuelve las redirecciones sin seguirlas (`redirect: 'manual'`), no copia `content-encoding` ni `content-length`, y corta a los 10 s con un 504. Sobre `/__/firebase/init.json`: `handler.js` lo menciona, pero `leonidario-dev.firebaseapp.com/__/firebase/init.json` responde 404 (comprobado con curl el 10 dic). Reenviarlo daría el mismo 404, así que no se agrega.
3. **Android.** Aceptado. Esto no cierra el incidente. La prueba en el Chrome de Android de Paul queda como condición para cerrarlo. Si falla, se compara con `signInWithRedirect` y `getRedirectResult()`, conservando la aceptación pendiente durante la navegación. D-14 deja de decir que la ventana emergente funciona sin estas consideraciones.
4. **Riesgos del proxy.** Aceptado. El destino es fijo por compilación. La ruta se valida contra `..` y caracteres fuera de `[\w./-]`. No se reenvían cookies ni `Authorization`, y las consultas no se registran. El costo de "unas cinco invocaciones" queda sin afirmar hasta medirlo en `stg`.

## P2. Aceptación de los términos

5. **La pausa pierde cambios.** Aceptado, y cambia la propuesta. Una cuenta sin la versión vigente **no pausa** la sincronización. El diálogo le muestra la casilla y un aviso con "Revisar", pero el progreso sigue subiendo. Hoy la única cuenta creada antes de la casilla es la de Paul. Pausar la red sin desvincular la cuenta (con pegadas, retiradas, lote enviado y conflictos guardados durante la pausa) queda como requisito **antes de subir `TERMINOS_VERSION` por primera vez**. Así está escrito en `src/lib/legal.ts` y en D-16.
6. **Pestaña abierta.** Aceptado. `registrar()` devuelve `vigentes`, `faltan`, `version-vieja` o `error`. La versión aceptada se fija antes de abrir la ventana de Google y viaja en el primer `POST /api/sesion`. Una pestaña con una versión anterior recibe 400, y el diálogo le pide recargar. Nunca se acepta en su nombre la versión nueva.
7. **Comprobación en el servidor.** Aceptado como requisito del mismo cambio que el #5. Mientras la sincronización no se pause, `/api/progreso` no rechaza por términos. Cuando se haga, la comprobación irá en GET y en cada transacción de POST, incluido el reinicio. El borrado de cuenta sigue disponible sin aceptar nada.
8. **Fecha legal y base jurídica.** Aceptado. Me equivoqué: la reforma de la Ley 21.719 rige desde el 15 de octubre de 2027 (Ley 21.855), como ya decía D-16. Lo corregí en la propuesta. Hoy rige el artículo 4 de la Ley 19.628, que pide autorización expresa. La casilla dice "Acepto los términos de uso y autorizo el uso de mis datos según la política de privacidad". La política cambió su base legal por esa autorización, que se retira borrando la cuenta. Queda una sola casilla, con las dos declaraciones nombradas. La revisión de un abogado sigue pendiente.
9. **Versión, fecha y evidencia.** Aceptado. `TERMINOS_VERSION` (la versión que se acepta) y `FECHA_TEXTOS` (la fecha que muestran las páginas) son constantes distintas en `src/lib/legal.ts`. Cada aceptación queda en `usuarios/{uid}.aceptaciones.<versión>`, con la fecha del servidor de la primera vez. No se renueva con visitas ni reintentos, y las versiones anteriores se conservan. El texto de cada versión es el de `sitio/src/pages/terminos.astro` y `privacidad.astro` en el commit que la publica, que queda marcado con la etiqueta git `terminos-<versión>` al unirse a `main`.

## P3. Textos legales

10. **Scraping y CC BY.** Aceptado. El punto ahora prohíbe las solicitudes que sobrecargan el sitio o se saltan sus límites de acceso, "a mano o con programas automáticos". Aclara que eso no limita lo que permiten las licencias de los datos, y remite a las fuentes originales.
11. **Precisión.** Aceptado. Los términos describen la procedencia según D-23: teselas de gtadb.org, juntadas y recomprimidas, que se muestran oscurecidas en el tema oscuro, sin autorización de Rockstar y con retiro a pedido. En la privacidad, el encabezado de la tabla separa lo que entrega Google de lo que genera el sitio. El borrado explica el bloqueo inmediato y que se termina después si algo falla a mitad de camino.

## P4. Un solo proyecto

12. **Equivalencia.** Aceptado. Comparé los dos proyectos con la API de Vercel el 10 dic. Los dos tienen raíz `sitio/`, Node 24, preset Astro, `FIREBASE_SERVICE_ACCOUNT` en producción y vista previa, y protección `all_except_custom_domains`. Analytics solo tiene datos en `leonidario`. Ninguno tiene `ISR_TOKEN`. `credencial.ts` ya impide usar la llave de un ambiente en el otro. Falta revincular la CLI (`sitio/.vercel/project.json` apunta a `leonidario-sitio`) y mirar la región de funciones en el panel.
13. **`leonidario.vercel.app`.** Aceptado. No se redirige: sigue sirviendo la página con la mudanza.
14. **Borrar `leonidario-sitio`.** Aceptado. No se borra todavía. La mudanza de `index.astro` ahora reconoce también `leonidario-sitio.vercel.app`. El orden queda así: esta rama llega a `main`; `leonidario-sitio` publica la mudanza; Paul abre esa dirección una vez y comprueba que llega a `leonidario.app` con sus láminas; recién entonces se desconecta el repositorio, se quita la dirección de los dominios autorizados de `leonidario-prod` y se borra el proyecto.
15. **Staging protegido.** Aceptado. La prueba en `stg` empieza autorizando `stg.leonidario.app` en el mismo navegador, y comprueba que `/__/auth/handler` y el iframe pasan por el proxy sin la pantalla de Vercel. La fila "Local" de la tabla de ambientes dice ahora `leonidario-dev` real, porque el cliente no conecta el emulador de Auth.

## Comprobado

- Pruebas unitarias: 136 de 136, incluidas 7 nuevas del proxy.
- e2e: 18 de 18, con la casilla que habilita "Continuar con Google" sin perder el foco.
- `astro check` sin errores, y lint limpio.
- La compilación genera `^/([^/]+?)/auth(?:/(.*?))?$ → _render`, fuera del ISR.
- Las pruebas nuevas de aceptación contra el emulador (`pruebas/emulador/sesion.test.ts`) no corrieron en local, porque el Java instalado es anterior al 21. Corren en la CI.
- URIs de redirección y orígenes agregados en los clientes OAuth de `leonidario-dev` (`stg.leonidario.app`) y `leonidario-prod` (`leonidario.app`). Los revisé abriendo cada cliente después de guardar.
