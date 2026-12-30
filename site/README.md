# Leonidario: sitio

Aplicación definitiva en Astro (D-01). La publica el proyecto de Vercel `leonidario`, con esta carpeta (`site/`) como Root Directory: `main` sirve `leonidario.app` y `develop`, `stg.leonidario.app`.

Desde el 9 dic 2026 la página principal es el visor del prototipo migrado a TypeScript, con el mismo comportamiento comprobado lado a lado (`src/viewer/`, ver abajo).

## Ramas y ambientes

| Rama       | Se publica en                                             | Firebase          |
| ---------- | --------------------------------------------------------- | ----------------- |
| `develop`  | `stg.leonidario.app` (prueba)                             | `leonidario-dev`  |
| `main`     | `leonidario-sitio.vercel.app`, y después `leonidario.app` | `leonidario-prod` |
| otras (PR) | vista previa de Vercel, sin inicio de sesión              | `leonidario-dev`  |

El trabajo va en ramas que salen de `develop` y vuelven con un PR. En `develop` y `main` nadie sube cambios directo ni mergea sin el check `site`, tampoco el dueño del repositorio. Quien quiera aportar lo hace desde un fork, y su PR lo revisa y mergea Paul, la única persona con acceso de escritura (`.github/CODEOWNERS` le pide la revisión). El ruleset "Aprobación de Paul", que exige esa aprobación en GitHub, está creado pero apagado: en una cuenta personal no puede exceptuar a GitHub Actions y detendría la actualización diaria de los puntos. Antes de darle acceso de escritura a otra persona hay que encenderlo, y para eso el robot necesita su propia GitHub App. Lo probado en `stg.leonidario.app` pasa a `main` con un PR de `develop` a `main`. La actualización diaria de los puntos hace ese camino sola (`docs/fuentes-de-datos.md`, "Revisión diaria de las fuentes"). Firebase solo acepta inicios de sesión desde sus dominios autorizados, que no admiten comodines: las vistas previas de cada PR no pueden iniciar sesión, `stg` sí.

Vercel no despliega si desde el último deploy de la rama solo cambió algo fuera de `site/`, este README o `tests/` (`ignoreCommand` en `vercel.json`). Compara con el último deploy exitoso, no con el commit anterior, para no perder un cambio del sitio que haya fallado al compilar. Si no puede comparar, despliega; por eso el primer push de una rama nueva siempre genera su vista previa. Para forzar un deploy, usa Redeploy en Vercel y desmarca "Use project's Ignore Build Step".

## Cuenta

Inicio de sesión con Google (D-14), en ventana emergente. `src/viewer/account/account-dialog.ts` maneja el botón y el diálogo; el SDK de Firebase está aparte (`src/viewer/account/firebase-auth-client.ts`) y solo se descarga al abrir la cuenta, o en un momento libre si el navegador ya tenía sesión. Al entrar, el navegador llama a `POST /api/sesion` con el token en `Authorization`; la ruta lo verifica (con revocación) y crea `usuarios/{uid}` con `rol` y `alias` vacíos. El nombre, el correo y la foto de Google quedan solo en Firebase Auth.

Con sesión, el progreso se guarda también en la cuenta (D-22): `GET` y `POST /api/progreso`, con el protocolo en `src/domain/progress/` (puro, con pruebas de propiedades) y la red en `src/viewer/sync/progress-sync.ts`. `npx tsx scripts/measure-progress-size.ts` mide el tamaño del formato.

La configuración web de Firebase (`src/shared/firebase-web-config.ts`) no es secreta. Solo la compilación de producción lleva la de `leonidario-prod` (`astro.config.mjs`), igual que la llave del servidor (D-10).

Requisitos: Node 24 (`.nvmrc`; Astro pide 22.23.4 o más nuevo) y, para las pruebas con emulador, Java 21.

```
npm ci
cp .env.example .env.local      # y completar; .env.local no se sube
npm run dev
```

| Comando                                                 | Qué hace                                                               |
| ------------------------------------------------------- | ---------------------------------------------------------------------- |
| `npm run lint`, `npm run format:check`, `npm run check` | ESLint, Prettier y tipos                                               |
| `npm test`                                              | Pruebas unitarias                                                      |
| `npm run test:e2e`                                      | Pruebas del visor en Chromium (teléfono y escritorio), tras `build`    |
| `npm run test:emulator`                                 | Reglas de Firestore, respaldo y primer moderador contra los emuladores |
| `npm run backup`                                        | Exporta Firestore a `../respaldos/` (fuera de git)                     |
| `npm run restore -- --archivo <ruta>`                   | Restaura un respaldo; se niega si la base tiene datos                  |
| `npm run rehearse-backup`                               | Respalda, vacía, restaura y compara, solo en `leonidario-dev`          |
| `npm run first-moderator -- --email <correo>`           | Crea el primer moderador; la cuenta tiene que haber iniciado sesión    |
| `npm run finish-deletions`                              | Completa los borrados de cuenta que quedaron a medias (D-16)           |

Por defecto todo usa `leonidario-dev`, con la llave de `sitio-servidor` (D-10). Producción pide `--prod --confirmar leonidario-prod` y una llave temporal en `FIREBASE_SERVICE_ACCOUNT_PROD`, que se borra al terminar. Los scripts se niegan a correr si heredan variables del emulador. Con la aplicación abierta a escrituras, respaldar y restaurar se hace con las escrituras cerradas (D-20).

## Visor

`src/pages/index.astro` es la pantalla del mapa y `src/viewer/main.ts` la arranca. El código está en inglés y separado por capas:

- `src/domain/`: lógica pura, sin red ni DOM (el protocolo del progreso, D-22).
- `src/server/`: lo que corre en las rutas `/api` y en los scripts (sesión, perfil, borrado de cuenta, respaldo, proxy de auth).
- `src/shared/`: lo que usan el navegador y el servidor (versión de los términos, configuración web de Firebase).
- `src/viewer/`: el visor, en carpetas por responsabilidad (`core`, `data`, `state`, `progress`, `sync`, `account`, `map`, `album`, `layout`, `offline`, `ui`).

Cada archivo hace una cosa y su nombre lo dice (`map/point-markers.ts`, `album/point-card.ts`). Los módulos solo declaran; `main.ts` los instala en orden. Los imports van en un solo sentido: `album/` usa `map/`, y `map/` no conoce el álbum (`main.ts` le dice qué hacer al tocar un pin o al terminar de moverse). En `album/`, los módulos que dibujan (`album-page.ts`, `point-card.ts`) no conocen a los que actúan (`page-events.ts`, `point-actions.ts`). `tests/unit/module-imports.test.ts` falla si aparece un círculo. `data/`, `progress/browser-progress-store.ts` y `progress/legacy-domain-import.ts` no tocan el DOM y tienen pruebas unitarias. Las claves que ya se guardan en el navegador, en Firestore o que viajan por la red (`leonidario:*`, `epoca`, `disp`…) siguen en español a propósito: cambiarlas borraría el progreso guardado.

Todo lo que pide la página sale con huella en el nombre y caché de un año (`/_astro/`): el JavaScript (Leaflet y markercluster incluidos, desde npm), los estilos, las fuentes, el sprite de glifos, los puntos y sus notas. Las notas (`textos-en.json`, `textos-es.json`) se piden después de dibujar los pines, porque solo las muestra la ficha (`src/viewer/data/note-texts.ts`). La versión del aviso "Hay una versión nueva" es la huella de `src/`, `public/` y las dependencias (`astro.config.mjs`), publicada en `/version.json`. Ya no hace falta `versionar.py`.

El progreso usa la clave y el formato del prototipo (`leonidario:encontrados`), así que al mudar el dominio nadie pierde nada.

Sin conexión (D-25): `public/sw.js` guarda una copia de las páginas del mapa en el idioma de la visita, con los archivos que usan, y hasta 240 imágenes del mapa ya vistas. La página la pide al terminar de cargar (`src/viewer/offline/offline-copy.ts`), solo en el sitio construido: con `astro dev` no hay service worker. Con conexión, las páginas siempre vienen de la red. Para apagarlo en todos los navegadores, se publica un `sw.js` que borre las cachés y llame a `registration.unregister()`. Las pruebas corren sin él, salvo `tests/e2e/offline.spec.ts`.

Datos e íconos, después de correr las herramientas de `design/tools/` (`docs/fuentes-de-datos.md`):

```
python ../design/tools/import_sources.py ../map/fuentes/abiertas ../map/calibracion_ogm.json ../design/tools/taxonomia.json src/data/leonida.json
python ../design/tools/build_icon_assets.py
```
