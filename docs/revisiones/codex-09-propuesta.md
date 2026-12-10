# Propuesta para la revisión Codex 09: registro, inicio de sesión y un solo proyecto

Fecha: 10 dic 2026. Rama: `sitio/registro-y-proyecto-unico`, desde `develop`.

Paul probó el inicio de sesión en `stg.leonidario.app` y en producción. Funcionó, salvo por dos cosas. En Chrome para Android, la ventana de Google terminó en la página de Firebase con el error "Unable to process request due to missing initial state. This may happen if browser sessionStorage is inaccessible or accidentally cleared". Además, al registrarse no aparece una aceptación de los términos y la privacidad. Paul también trajo una revisión externa de los términos y pidió dejar un solo proyecto de Vercel con sus ambientes.

Hay cuatro propuestas. Cada una termina con preguntas para refutarla.

## P1. Servir el inicio de sesión desde nuestro dominio

**Diagnóstico.** `authDomain` es `leonidario-{dev,prod}.firebaseapp.com`. La ventana de Google pasa por `https://<authDomain>/__/auth/handler`, que guarda su estado en el `sessionStorage` de firebaseapp.com. Firebase documenta este error para navegadores que separan el almacenamiento por sitio, y recomienda que la página de ayuda se sirva desde el mismo dominio que la aplicación: <https://firebase.google.com/docs/auth/web/redirect-best-practices>, opción 3 (proxy hacia firebaseapp.com). No reproduje el error en Chromium de escritorio. La hipótesis es que en el teléfono la ventana emergente se abre como pestaña y el almacenamiento de firebaseapp.com queda particionado.

**Cambio.**

1. `authDomain` se elige en el navegador. Si `location.hostname` es el dominio propio de esa compilación (`leonidario.app` en producción, `stg.leonidario.app` en desarrollo), se usa `location.host`. En cualquier otro caso (vistas previas `*.vercel.app`, localhost), se sigue usando firebaseapp.com, como hoy.
2. `sitio/src/middleware.ts` atiende `GET /__/auth/*` y lo reenvía a `https://leonidario-{dev|prod}.firebaseapp.com/__/auth/*` con la misma ruta y consulta. El proyecto de destino sale de `PUBLIC_FIREBASE_PROYECTO`, fijado al compilar, así que una compilación de desarrollo nunca apunta a producción. Devuelve el cuerpo, el estado y `content-type`, sin `set-cookie`. Cualquier otro método recibe 405.
3. En el cliente OAuth web de cada proyecto de Google Cloud (el que creó Firebase) se agrega la URI de redirección `https://leonidario.app/__/auth/handler` en producción y `https://stg.leonidario.app/__/auth/handler` en desarrollo. `www` redirige con 308 a la raíz, así que no la necesita.

Elegí el middleware de Astro en vez de reescrituras en `vercel.json` por tres razones. Primero, el adaptador de Vercel publica una ruta que manda todo lo que no es un archivo a la función `_render`, y no comprobé si una reescritura de `vercel.json` va antes o después de ella. Segundo, una reescritura no sabe qué proyecto de Firebase corresponde a la compilación: tendría que depender del host. Tercero, el middleware se puede probar en una vista previa y en local.

Costo: cada inicio de sesión hace unas cinco invocaciones de la función (handler, iframe y sus scripts). Las páginas públicas no cambian.

**Para refutar.**
- ¿El middleware se ejecuta en Vercel para una ruta que no existe en `src/pages`, o el adaptador responde 404 antes?
- ¿Reenviar `/__/auth/*` con `fetch` rompe algo de la página de ayuda, como cabeceras de seguridad, `X-Frame-Options` en `iframe.html`, compresión o `/__/firebase/init.json`?
- ¿Esto arregla de verdad el caso de Chrome para Android con `signInWithPopup`, o habría que cambiar también a `signInWithRedirect`?
- ¿Abre algún riesgo tener un proxy abierto hacia firebaseapp.com en nuestro dominio? Solo acepta `/__/auth/` y GET.

## P2. Aceptar los términos con una casilla y guardar la aceptación

Hoy, bajo "Continuar con Google", dice "Al entrar aceptas los términos de uso y la política de privacidad", sin que la persona haga nada.

**Cambio.**

1. Una sola versión de los términos en `sitio/src/lib/legal.ts` (`TERMINOS_VERSION = '2026-12-10'`). Las dos páginas toman su fecha de ahí.
2. En el diálogo, sin sesión: una casilla "Acepto los términos de uso y leí la política de privacidad", con los dos enlaces. "Continuar con Google" queda desactivado hasta marcarla. El aviso pasivo se quita. La casilla va antes de Google porque al elegir la cuenta, Firebase Authentication ya guarda el correo. La persona tiene que estar informada antes de eso (Ley 19.628; la reforma de la Ley 21.719 rige desde el 15 oct 2027. Corregido tras la revisión: la propuesta decía 1 dic 2026).
3. Después de entrar, `POST /api/sesion` manda `{ "terminos": "<versión>" }` en el cuerpo. El servidor guarda en `usuarios/{uid}` el campo `terminos: { version, aceptados: serverTimestamp }`. Lo guarda al crear la cuenta y también si la versión es distinta de la guardada. Una versión que no es la vigente se rechaza con 400.
4. Cuando el sitio se abre con una sesión ya guardada, se manda `POST /api/sesion` sin cuerpo y no se toca la aceptación. La respuesta incluye `terminosVigentes: boolean`.
5. Si `terminosVigentes` es falso (cuenta creada antes de este cambio, o términos nuevos), la sincronización del progreso no arranca. El diálogo muestra la casilla y un botón "Aceptar". `/api/progreso` responde 403 `terminos` si la cuenta no tiene la versión vigente. Así la regla se cumple en el servidor y no solo en el botón.
6. Solo se sube `TERMINOS_VERSION` cuando un cambio pide aceptar de nuevo. Las correcciones de redacción cambian la fecha de la página, pero no la versión.

**Para refutar.**
- ¿Pausar la sincronización hasta que se acepte una versión nueva es demasiado duro? El progreso sigue guardándose en el navegador.
- ¿Es correcto juntar "acepto los términos" y "leí la privacidad" en una sola casilla, o conviene separarlas?
- ¿Basta con la versión y la fecha como prueba de aceptación, o hay que guardar algo más (sin guardar IP)?
- ¿Qué pasa con una pestaña que tiene una sesión iniciada y quedó abierta mientras cambió la versión?

## P3. Cambios a los textos legales

Vienen de la revisión que trajo Paul. Esto es lo que se acepta y lo que no.

- **Mapa base.** No se borra su origen. Ocultar que el mapa es de Rockstar no reduce el riesgo, y decirlo es parte de la buena fe. Tampoco se promete "sin ánimo de lucro", porque las donaciones siguen pendientes (D-20). El texto nuevo dice: "El mapa base es el mapa oficial de Rockstar Games. Lo usamos solo como referencia para ubicar los puntos, sin fines comerciales, y lo retiramos si sus dueños lo piden". Eso es lo que D-02 ya decidió.
- **Scraping.** Se prohíbe descargar en masa, con programas automáticos, las imágenes del mapa, los datos u otros recursos del sitio. Los puntos tienen licencia CC BY 4.0, así que no se prohíbe reutilizarlos: el texto remite a sus fuentes originales. El aviso no protege las cuotas por sí solo. Sirve para respaldar un bloqueo.
- **Encabezados.** Ya tienen su `<h2>` y sus listas. No se cambia.
- **Aviso bajo el botón.** Se reemplaza por la casilla de P2.
- **Privacidad.** Se agrega que el tema y si ves las misiones se quedan en el navegador también con cuenta. En la tabla se agrega la versión y la fecha de los términos aceptados. La fecha de la página cambia.

**Para refutar.** ¿Alguna de estas frases promete algo que el código no cumple?

## P4. Un solo proyecto de Vercel con sus ambientes

Lo que se encontró hoy: el proyecto `leonidario` ya tiene la raíz en `sitio/`, Node 24, Astro y `FIREBASE_SERVICE_ACCOUNT` para producción y vistas previas. `leonidario.app` sirve el sitio en Astro desde el despliegue del 9 dic a las 21:02. `stg.leonidario.app` está asignado a `develop` en ese proyecto y protegido por Vercel Authentication. `tareas.md` todavía dice que el dominio sirve el prototipo.

Ambientes:

| Ambiente | Rama | Dirección | Firebase | Inicio de sesión |
| --- | --- | --- | --- | --- |
| Producción | `main` | `leonidario.app` (`www` y `leonidario.vercel.app` también) | `leonidario-prod` | sí |
| Pruebas | `develop` | `stg.leonidario.app`, con Vercel Authentication | `leonidario-dev` | sí |
| Vista previa | cualquier otra rama o PR | `leonidario-git-<rama>-….vercel.app` | `leonidario-dev` | no (Firebase no acepta comodines) |
| Local | | `localhost:4321` | `leonidario-dev` (el cliente no conecta el emulador de Auth; corregido tras la revisión) | sí, en localhost |

Pasos que faltan:

1. Borrar el proyecto `leonidario-sitio`. Hoy cada push se compila dos veces.
2. Quitar `leonidario-sitio.vercel.app` de los dominios autorizados de `leonidario-prod`.
3. Poner al día `tareas.md`, `PLAN.md` y la memoria de despliegue.

Riesgo conocido: ninguno de los dos proyectos tiene `ISR_TOKEN`. Hoy no hace falta, porque nada invalida páginas por URL. Hará falta cuando se aprueben aportes (D-08). Queda como tarea.

**Para refutar.**
- ¿Falta algo en `leonidario` que solo tenía `leonidario-sitio` (variables, protección, región de funciones)?
- ¿Conviene que `leonidario.vercel.app` redirija a `leonidario.app`? Hoy sirve el mismo contenido en los dos.
- ¿Borrar `leonidario-sitio` rompe algún enlace guardado? Su dirección tenía producción con Firebase de producción.

## Orden propuesto

1. Revisión de Codex y respuesta.
2. Código de P1, P2 y P3 con sus pruebas (unidad, emulador, e2e).
3. URIs de redirección en Google Cloud (P1.3), antes de unir a `develop`. Agregar una URI no afecta el inicio de sesión actual.
4. PR a `develop`. Probar en `stg` desde escritorio y desde el Chrome de Android de Paul.
5. PR `develop` → `main`.
6. Pasos de P4 después de que producción quede bien.
