# Leonidario: sitio

Aplicación definitiva en Astro (D-01). Mientras se construye vive en el proyecto de Vercel `leonidario-sitio`; `leonidario.app` sigue sirviendo el prototipo (`diseno/prototipo`) hasta que cambies el dominio.

Desde el 9 dic 2026 la página principal es el visor del prototipo migrado a TypeScript, con el mismo comportamiento comprobado lado a lado (`src/visor/`, ver abajo).

## Ramas y ambientes

| Rama       | Se publica en                                             | Firebase          |
| ---------- | --------------------------------------------------------- | ----------------- |
| `develop`  | `stg.leonidario.app` (prueba)                             | `leonidario-dev`  |
| `main`     | `leonidario-sitio.vercel.app`, y después `leonidario.app` | `leonidario-prod` |
| otras (PR) | vista previa de Vercel, sin inicio de sesión              | `leonidario-dev`  |

El trabajo va en ramas que salen de `develop` y vuelven con un PR. Lo probado en `stg.leonidario.app` pasa a `main` con un PR de `develop` a `main`. Firebase solo acepta inicios de sesión desde sus dominios autorizados, que no admiten comodines: las vistas previas de cada PR no pueden iniciar sesión, `stg` sí.

## Cuenta

Inicio de sesión con Google (D-14), en ventana emergente. `src/visor/cuenta.ts` maneja el botón y el diálogo; el SDK de Firebase está aparte (`src/visor/firebase-cliente.ts`) y solo se descarga al abrir la cuenta, o en un momento libre si el navegador ya tenía sesión. Al entrar, el navegador llama a `POST /api/sesion` con el token en `Authorization`; la ruta lo verifica (con revocación) y crea `usuarios/{uid}` con `rol` y `alias` vacíos. El nombre, el correo y la foto de Google quedan solo en Firebase Auth.

Con sesión, el progreso se guarda también en la cuenta (D-22): `GET` y `POST /api/progreso`, con el protocolo en `src/lib/progreso/` (puro, con pruebas de propiedades) y la red en `src/visor/sincronizacion.ts`. `npx tsx scripts/medir-progreso.ts` mide el tamaño del formato.

La configuración web de Firebase (`src/lib/firebase-web.ts`) no es secreta. Solo la compilación de producción lleva la de `leonidario-prod` (`astro.config.mjs`), igual que la llave del servidor (D-10).

Requisitos: Node 24 (`.nvmrc`; Astro pide 22.23.4 o más nuevo) y, para las pruebas con emulador, Java 21.

```
npm ci
cp .env.example .env.local      # y completar; .env.local no se sube
npm run dev
```

| Comando                                            | Qué hace                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `npm run lint`, `npm run formato`, `npm run check` | ESLint, Prettier y tipos                                               |
| `npm test`                                         | Pruebas unitarias                                                      |
| `npm run test:e2e`                                 | Pruebas del visor en Chromium (teléfono y escritorio), tras `build`    |
| `npm run test:reglas`                              | Reglas de Firestore, respaldo y primer moderador contra los emuladores |
| `npm run respaldar`                                | Exporta Firestore a `../respaldos/` (fuera de git)                     |
| `npm run restaurar -- --archivo <ruta>`            | Restaura un respaldo; se niega si la base tiene datos                  |
| `npm run ensayo-respaldo`                          | Respalda, vacía, restaura y compara, solo en `leonidario-dev`          |
| `npm run moderador -- --email <correo>`            | Crea el primer moderador; la cuenta tiene que haber iniciado sesión    |
| `npm run terminar-borrados`                        | Completa los borrados de cuenta que quedaron a medias (D-16)           |

Por defecto todo usa `leonidario-dev`, con la llave de `sitio-servidor` (D-10). Producción pide `--prod --confirmar leonidario-prod` y una llave temporal en `FIREBASE_SERVICE_ACCOUNT_PROD`, que se borra al terminar. Los scripts se niegan a correr si heredan variables del emulador. Con la aplicación abierta a escrituras, respaldar y restaurar se hace con las escrituras cerradas (D-20).

## Visor

`src/pages/index.astro` es la pantalla del mapa y `src/visor/main.ts` la arranca. Cada módulo de `src/visor/` hace una cosa: `datos` (tablas del JSON), `estado`, `progreso` (almacenamiento local, sin DOM), `mapa`, `teselas`, `pines`, `pagina`, `ficha`, `hoja`, `buscador`, `acerca`, `tema`, `url`, `version` y `mudanza`. Los módulos solo declaran; `main.ts` los instala en orden. `datos`, `progreso`, `zonas` y `mudanza` no tocan el DOM y tienen pruebas unitarias.

Todo lo que pide la página sale con huella en el nombre y caché de un año (`/_astro/`): el JavaScript (Leaflet y markercluster incluidos, desde npm), los estilos, las fuentes, el sprite de glifos y los puntos. La versión del aviso "Hay una versión nueva" es la huella de `src/`, `public/` y las dependencias (`astro.config.mjs`), publicada en `/version.json`. Ya no hace falta `versionar.py`.

El progreso usa la clave y el formato del prototipo (`leonidario:encontrados`), así que al mudar el dominio nadie pierde nada.

Datos e íconos, después de correr las herramientas de `diseno/herramientas/` (`docs/fuentes-de-datos.md`):

```
cp ../diseno/prototipo/datos/leonida.json src/datos/leonida.json
node scripts/glifos-desde-prototipo.mjs     # después de generar_iconos.py
```
