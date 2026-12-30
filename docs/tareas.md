# Tareas

Dueños: Tú, Claude, Codex. Marca con [x] lo que esté hecho. Dentro de cada etapa el orden importa solo donde dice "después de".

## Etapa 0. Definiciones

- [x] Claude: correr la revisión 01 de Codex.
- [x] Tú: elegir el nombre (Leonidario, en `leonidario.app` desde el 7 dic 2026; antes `leonidario.vercel.app`).
- [ ] Tú: dar el visto bueno a las resoluciones de las revisiones 01 y 02 (`docs/decisiones.md`).
- [x] Tú: decidir qué hace Leonidario que GTA Town no hace (herramienta de progreso en el celular).
- [x] Tú: país desde el que publicas y países a los que apunta (Chile; hispanohablantes, español neutro).
- [x] Claude: escribir `PRODUCT.md` con tus respuestas.
- [x] Tú: elegir la dirección visual en la página de decisión de impeccable (Álbum de láminas).
- [x] Claude: prototipo de la pantalla del mapa con la dirección elegida (`diseno/prototipo/`).
- [x] Claude: revisión final de impeccable y `DESIGN.md` escrito a partir del prototipo.
- [x] Tú: probar el prototipo en tu celular y decir qué cambiarías (7 dic 2026: está bien, sin cambios).
- [x] Claude: evaluar las teselas de gtadb.org como mapa base (D-02): incompletas, sirven solo de prueba.
- [x] Tú: descargar el póster oficial a `map/fuentes/`.
- [x] Claude: evaluar el póster oficial como mapa base (D-02): mapa limpio de una pieza, ya en el prototipo.
- [x] Tú: confirmar el mapa base de la versión 1 (D-02): el póster, con el riesgo conocido.
- [x] Claude: bajar la versión imprimible del póster (5775 x 7900 px) y usarla en el prototipo, con tu autorización.
- [x] Claude: revisar el marco de coordenadas y los datos de gtadb.org (D-07, D-18).
- [x] Claude: importar las fuentes abiertas al prototipo: 9.471 puntos, con zonas, categorías y créditos (`docs/fuentes-de-datos.md`).
- [ ] Tú: revisar la taxonomía propuesta (D-06) y las zonas (D-21) en el prototipo.
- [ ] Tú: prueba de 4 capturas, solo si ninguna fuente sirve (`docs/mapa-base.md`, paso 1).
- [ ] Tú: anotar categorías del juego que falten en la taxonomía propuesta (D-06).
- [ ] Tú: definir el alcance de la semilla para el lanzamiento (D-18).
- [x] Claude: términos de uso y política de privacidad en `/terminos` y `/privacidad` (9 dic 2026, D-16). El aviso de sitio de fans ya estaba en "Acerca" y queda también en los términos.
- [x] Codex: revisión 02 sobre las decisiones que cambiaron (`docs/revisiones/codex-02.md`).
- [x] Claude: arreglar lo que la revisión 02 encontró en el prototipo: progreso que se borraba, alias perdidos, zonas distintas entre datos y visor, créditos de glifos y enlaces de licencias.
- [x] Claude: registro del mapa base y de los datos con sus huellas (`map/FUENTES.md`).
- [x] Claude: publicar el código, el plan y las decisiones en GitHub (`pfranccino/leonidario`) sin el arte de Rockstar.
- [x] Tú y Claude: publicar el prototipo en `leonidario.vercel.app`, con el mapa servido desde Cloudflare.
- [x] Tú: decidir qué cuenta como encontrado en las categorías que no son fijas (D-06), 7 dic 2026: un vehículo destacado al venderlo o guardarlo en el garaje; un evento aleatorio al completarlo (por ahora).
- [ ] Claude y tú: tabla de controles de precisión (D-07). Claude elige unos 20 puntos repartidos por las seis zonas y fija la tolerancia antes de medir; tú confirmas en el juego dónde están.

## Correcciones al prototipo publicado (ronda 04)

Acordadas con Codex en `docs/revisiones/codex-04-*.md`. Van en paralelo a la Etapa 1. Cada una se marca hecha solo con su comprobación.

- [x] Claude: progreso (6 dic 2026, comprobado con 21 casos en Chromium a 390 × 844 y 360 × 640, en ambos temas). Avisar los fallos de escritura mientras haya cambios sin guardar; recuperar un progreso ilegible sin pisar el original ni anunciar una copia que no se pudo hacer; advertir antes de recargar con marcas sin guardar. Comprobar lectura rechazada, JSON roto, estructura inválida, copia rechazada y recuperación posterior.
- [x] Claude: spoilers (6 dic 2026, comprobado con 13 casos en Chromium). Un punto de misión abierto por enlace se muestra boca abajo, sin nombre, nota ni ubicación, hasta que la persona elige verlo. Un enlace a un punto de misión pide permiso antes de abrir la ficha; ocultar misiones retira la selección; los conteos de búsqueda y del interruptor no cuentan misiones ocultas.
- [x] Claude: accesibilidad (6 dic 2026; Lighthouse local: quedan solo pilas tapadas por la barra, el asa o el zoom, que el auditor cuenta aunque el control de arriba gane el toque).  Nombre accesible igual al texto visible en pestañas, filtros e índice, con la explicación en `aria-describedby`; foco conservado al redibujar; pilas con objetivo efectivo de 44 × 44 px. Repetir la auditoría.
- [x] Claude: hoja inferior (6 dic 2026, comprobado en Chromium a 390 × 844, 360 × 640, 320 × 568 y en horizontal; el teclado abierto queda para la prueba en tu teléfono). El asa recorre `asomada` → `abierta` → `minima` y anuncia la acción siguiente; `pointercancel` y pérdida de captura cierran el gesto; geometría en un solo cálculo con áreas seguras y `visualViewport`; mapa con al menos 50 % del alto útil; modo compacto cuando falta espacio. Comprobar 320 × 568, 360 × 640 y 390 × 844, vertical, horizontal y con teclado.
- [x] Claude: carga (6 dic 2026; FCP de 2,7 a 1,6 s y TBT a la tercera parte; el LCP sigue en 5 a 7 s, ver `docs/revisiones/datos-04-rendimiento-movil.md`). Leaflet (BSD-2-Clause) y Markercluster (MIT) desde el mismo origen con sus licencias y `defer`; fuentes en el mismo origen; mapa con la vista final antes de procesar los puntos, sin recentrar. Traza antes y después y tres corridas de Lighthouse con el mismo perfil, publicando todos los resultados.
- [x] Claude: caché (6 dic 2026, comprobado en local; falta publicar, después de tu subida a Cloudflare). Antes de cada publicación del prototipo: `python design/tools/versionar.py diseno/prototipo`. JSON con versión en el nombre y teselas en `/v1/`, con caché inmutable; HTML y `version.json` revalidables, con aviso de versión nueva ("Hay una versión nueva del mapa." y un botón "Recargar" que, si hay marcas sin guardar, avisa antes de recargar). Comprobar que una pestaña de v1 sigue funcionando después de publicar v2 y v3.
- [x] Tú y Claude: subir las teselas a Cloudflare (6 dic 2026). El panel acepta 1.000 archivos por subida y la carpeta trae 1.677, así que se subió con Wrangler (sesión iniciada en tu cuenta): `npx wrangler deploy --name leonidario-teselas --assets map/teselas-cloudflare --compatibility-date 2026-12-01`. Comprobado con curl: `/v1/` con caché inmutable de un año, la raíz con un día, `_headers` no queda expuesto. Sigue pendiente mirar en el panel que no haya un Worker con código propio.
- [x] Claude: álbum (6 dic 2026, comprobado en Chromium). Nombre completo cuando falta el corto, columnas que bajan con texto grande y favicon con la "L" de la marca (aprobado por ti el 6 dic 2026).
- [x] Claude: rediseño de la hoja según la crítica de impeccable (6 dic 2026, 27 comprobaciones en Chromium; la revisión de impeccable va al final de las correcciones) y tus decisiones: hoja asomada con los pendientes de la zona, "La encontré" fija al pie, la página se queda en la zona elegida con "Ir a esta zona", aviso persistente de guardado y aviso con deshacer. Revisión de impeccable al terminar.
- [x] Claude: actualizar el brief de superficie y el resumen de `DESIGN.md` a la pantalla real (índice, hoja, teselas del póster, zonas por polígono).
- [ ] Tú: decidir la regla para retirar versiones viejas de teselas y JSON (D-05, ronda 04). El 24 dic 2026 retiraste `/v3/` para publicar `/v5/`; falta la regla general.
- [ ] Tú: probar en tu teléfono las teselas de 512 px en `stg.leonidario.app` antes de pasarlas a producción (`docs/revisiones/datos-15-teselas.md`).

## Dominio propio (7 dic 2026)

- [x] Tú: comprar `leonidario.app` en Vercel y activar Web Analytics.
- [x] Claude: mudanza desde `leonidario.vercel.app` con el progreso, aviso al llegar, etiqueta `canonical` y script de Analytics (comprobado con 9 casos en Chromium y WebKit a 390 × 844: progreso vacío, uno, tres, todos los puntos con y sin compresión, unión con progreso existente, progreso ilegible, enlace a un punto y vista previa que no se muda).
- [x] Claude: cambiar los dominios en Vercel (`leonidario.app` sin redirección, `www.leonidario.app` con 308 hacia ella) y después publicar el prototipo (7 dic 2026, con tu autorización). Comprobado en el sitio publicado, en Chromium y WebKit: un enlace viejo a `leonidario.vercel.app` con 3 láminas marcadas llega a `leonidario.app` con las 3 y el aviso.
- [x] Claude: rollback del 7 dic 2026. El primer push con el repositorio conectado publicó la raíz del repositorio, que no tiene `index.html`, y el sitio dio 404 unos minutos. Se volvió a la publicación anterior y la carpeta del proyecto pasó a `diseno/prototipo`.
- [x] Claude: comprobar que mover el mapa no cuente como página vista (7 dic 2026, en el sitio publicado: abrir la página envía un evento `view`; cambiar tres veces de zona, abrir una lámina y arrastrar el mapa no envía ninguno más). El script ignora los navegadores automatizados, así que la prueba tuvo que hacerse pasar por un Chrome de Android.
- [x] Claude: autorizar `leonidario.app` en Firebase Auth cuando lleguen las cuentas (hecho el 9 dic 2026 con la app web de producción).

## Migración del visor a `site/` (9 dic 2026)

Pediste dejar el mapa para después y ordenar el código antes de la autenticación.

- [x] Claude: visor del prototipo migrado a módulos TypeScript en `site/src/viewer/`, con Leaflet y markercluster desde npm. Comprobado lado a lado con el prototipo en Chromium a 390 × 844: 24 de 24 comprobaciones iguales (contador, pilas, ficha, pegar y recargar, búsqueda, tema, enlaces, misiones, mudanza, progreso ilegible) y capturas iguales.
- [x] Claude: rendimiento. JavaScript de unos 110 KB comprimidos a 68 KB: los glifos salen a un sprite aparte con caché de un año y los íconos de la interfaz se dibujan al compilar. Todo lo que pide la página lleva huella en el nombre; la versión se calcula al compilar y reemplaza a `versionar.py` en el sitio.
- [x] Claude: pruebas unitarias del progreso local, los datos, las zonas (la zona del mapa coincide con la del importador en los 9.471 puntos) y la mudanza; pruebas de Playwright en la CI con perfiles de teléfono y escritorio.
- [ ] Tú: probar `leonidario-sitio` en tu celular después de unir el PR.
- [x] Tú: decidir cuándo pasa `leonidario.app` al sitio en Astro. Pasó con la publicación del 9 dic 2026 a las 21:02: el proyecto `leonidario` ya tenía la raíz en `site/`. Comprobado el 10 dic 2026. El prototipo en `diseno/prototipo/` ya no se publica.
- [x] Tú y Claude: ambiente de prueba (9 dic 2026). Rama `develop` publicada en `stg.leonidario.app` con Firebase de desarrollo; `main` con Firebase de producción. Mientras `leonidario.app` sirva el prototipo, `stg` vive en el proyecto `leonidario-sitio`.
- [x] Claude: dominios autorizados en Firebase: `stg.leonidario.app` en desarrollo; `leonidario.app`, `www.leonidario.app` y `leonidario-sitio.vercel.app` en producción. App web creada en `leonidario-prod`.
- [x] Claude: inicio de sesión con Google (D-14): botón de cuenta en la barra, `POST /api/sesion` que verifica el token y crea `usuarios/{uid}`, y pruebas contra el emulador (token falso, revocado, alta sin duplicar y sin pisar el rol).
- [ ] Tú: entrar con tu cuenta en `stg.leonidario.app` y en el celular.
- [ ] Tú y Claude: correr el script del primer moderador con tu cuenta, primero en desarrollo.
- [x] Tú: aprobar D-22 (9 dic 2026).
- [x] Claude: progreso guardado en la cuenta (D-22): protocolo, ruta `/api/progreso`, sincronización del navegador, aviso de conflictos, primera subida y "Borrar mi progreso" también en la cuenta. Formato medido y elegido (JSON).
- [ ] Tú: probar en `stg.leonidario.app` con dos dispositivos: marcar en uno y ver en el otro, marcar sin conexión, y despegar en uno lo que pegaste en el otro sin recargar (aparece el aviso).
- [ ] Codex: revisión de D-22 y del código antes de pasar a producción.
- [x] Tú y Claude: exclusiones de índices del progreso desplegadas en `leonidario-prod` (`e`, `disp`, `ritmo`, `retirados`), 9 dic 2026.
- [x] Claude: publicación en producción (PR #12, 9 dic 2026, a tu pedido). Validado en `leonidario-sitio.vercel.app`: páginas y rutas responden, las rutas de la cuenta rechazan sin sesión y sin caché pública, el servidor arranca con la llave de producción, el navegador usa Firebase de producción, el mapa carga y el progreso local sobrevive a la recarga. Esa misma noche `leonidario.app` pasó al sitio en Astro (ver la tarea de decidir cuándo pasa). El script de Web Analytics da 404 en `leonidario-sitio` porque ahí no está activado; en `leonidario` sí funciona.
- [ ] Tú: entrar con tu cuenta en `leonidario-sitio.vercel.app` (Firebase de producción).
- [x] Claude: borrado de cuenta desde el diálogo de la cuenta, inmediato y repetible, con `npm run finish-deletions` para los que queden a medias y restauraciones que no devuelven cuentas borradas (9 dic 2026).
- [x] Tú y Claude: rol propio `leonidarioBorrarCuentas` para `sitio-servidor` en desarrollo y producción (9 dic 2026, autorizado por ti; D-10).
- [ ] Tú: probar "Borrar mi cuenta" en `stg` (borra tu cuenta de desarrollo; puedes volver a entrar después).
- [ ] Tú: hacer revisar los términos y la privacidad por un abogado antes de abrir aportes.
- [ ] Tú: preguntarle al abogado, antes del 15 oct 2027, si la Ley 21.719 obliga a informar el reclamo ante la Agencia de Protección de Datos Personales (D-16; la mención de la AEPD se quitó el 10 dic 2026).
- [ ] Tú: configurar un correo del dominio (por ejemplo, contacto@leonidario.app) y cambiarlo en las dos páginas.
- [x] Tú y Claude: pasar el sitio al proyecto `leonidario` (carpeta `site/`, variables de entorno, Node 24) y mover `stg.leonidario.app` a ese proyecto. Comprobado el 10 dic 2026 con la API de Vercel (codex-09-respuesta, #12).
- [ ] Claude: después de unir `site/registro-y-proyecto-unico` a `main`, revincular la CLI de `site/` a `leonidario` y revisar la región de funciones en el panel.
- [ ] Tú: abrir una vez `leonidario-sitio.vercel.app` después de esa publicación y comprobar que te lleva a `leonidario.app` con tus láminas (codex-09, #14).
- [ ] Claude: después de esa comprobación, desconectar el repositorio de `leonidario-sitio`, quitar `leonidario-sitio.vercel.app` de los dominios autorizados de `leonidario-prod` y borrar el proyecto, con tu confirmación.

## Registro e inicio de sesión (10 dic 2026, revisión Codex 09)

- [x] Claude: casilla obligatoria de términos y autorización de datos antes de "Continuar con Google", aceptación guardada por versión en `usuarios/{uid}` y casilla en el diálogo para cuentas anteriores.
- [x] Claude: inicio de sesión desde el dominio propio (`/__/auth/*` reenviado a firebaseapp.com) por el error "missing initial state" de Chrome en Android.
- [x] Claude: URIs de redirección y orígenes en los clientes OAuth de desarrollo y producción.
- [x] Claude: textos legales con la procedencia del mapa base, el abuso sin recortar las licencias CC BY, la autorización como base legal y el borrado con fallos parciales.
- [ ] Tú: en `stg.leonidario.app`, después de unir el PR a `develop`, entrar desde el Chrome de tu Android (abre antes `stg` para pasar la protección de Vercel). Si vuelve el error, avísame: el siguiente paso es comparar con la redirección.
- [ ] Tú: aceptar los términos desde el diálogo de tu cuenta (tu cuenta es anterior a la casilla).
- [ ] Tú: decidir si completamos la marca de la pantalla de Google (nombre, enlaces a términos y privacidad) y la enviamos a verificación, con el dominio verificado en Search Console.
- [ ] Claude: antes de cambiar los términos por primera vez, pausar la sincronización sin perder cambios y rechazar por términos en `/api/progreso` (codex-09-respuesta, #5 a #7).
- [ ] Claude: etiqueta git `terminos-2026-12-10` en el commit de `main` que publique esta versión.

## Etapa 1. Base del proyecto

No espera al mapa, al diseño ni a la diferencia con GTA Town.

- [x] Tú: crear cuentas en GitHub, Vercel y Firebase (dos proyectos en plan Spark: desarrollo y producción).
- [x] Tú: aprobar D-01 (Astro con condición, ronda 05), el 7 dic 2026.
- [x] Tú y Claude: proyecto `leonidario-dev` en Firebase (7 dic 2026), Firestore en us-east4 cerca de las funciones de Vercel, Google como proveedor de Authentication.
- [x] Claude: prueba de publicación de D-01 (7 dic 2026). Pasó 25 de 25 en tres corridas seguidas, en el proyecto de Vercel `leonidario-prueba` (`docs/revisiones/datos-05-publicacion.md`). `firebase-admin` queda fijado en 13 porque la 14 no carga en Vercel.
- [x] Claude: crear el proyecto `leonidario-prod` en Firebase (7 dic 2026).
- [x] Tú: Firestore de `leonidario-prod` (7 dic 2026): Estándar, us-east4, modo de producción (todo cerrado), comprobado con la CLI. Google activado en Authentication.
- [x] Claude: borrar el proyecto de Vercel `leonidario-prueba` (9 dic 2026, con tu autorización). Los resultados de la prueba siguen en `docs/revisiones/datos-05-publicacion.md` y el código en `pruebas/d01-publicacion`.
- [x] Claude: proyecto Astro en `site/`, CI y reglas de Firestore cerradas con sus pruebas (PR #1, 7 dic 2026). La CI pasó completa, con las reglas probadas contra el emulador para cada colección del plan, sin sesión, con sesión y como moderador. Incluye la regla fija de D-10 como código: vistas previas y local rechazan credenciales que no sean de desarrollo.
- [x] Claude: prueba de credenciales del Admin SDK (D-10), cerrada el 7 dic 2026 con llave JSON de permisos mínimos (`sitio-servidor`) en vez de OIDC. Probada desplegada: Firestore, verificación y revocación de tokens, y rechazo de la llave de desarrollo en producción.
- [x] Claude: scripts del primer moderador, respaldo y restauración (`site/scripts/`), probados contra los emuladores en la CI. Ensayo real en `leonidario-dev` el 7 dic 2026: 15 documentos respaldados, base vaciada, restaurada e igual a la original en 21 s (`npm run rehearse-backup`).
- [ ] Tú y Claude: correr el script del primer moderador con tu cuenta, cuando exista el inicio de sesión en el sitio (la cuenta tiene que haber entrado una vez).
- [x] Tú: conectar el repositorio a Vercel con el nombre `leonidario` (7 dic 2026). Cada push a `main` publica en producción. La carpeta del proyecto es `diseno/prototipo` mientras no exista la aplicación definitiva; cuando exista, se cambia junto con el primer push que la traiga.
- [x] Claude: primer PR de prueba con su preview funcionando (PR #1, proyecto de Vercel `leonidario-sitio` con raíz en `site/`).
- [x] Codex: revisión del código base (ronda 06, `docs/revisiones/codex-06.md`). Claude corrigió los dos bloqueantes y los puntos menores; la respuesta está en `docs/revisiones/codex-06-respuesta.md`.

## Etapa 2. Mapa de solo lectura

- [ ] Claude: visor sobre una imagen de prueba, con filtros, búsqueda, lista accesible, estado en la URL, ficha y progreso personal.
- [x] Tú: crear una cuenta gratuita de Cloudflare y subir las teselas del póster (D-05).
- [ ] Claude: imagen maestra, calibración y teselas publicadas (`docs/mapa-base.md`, pasos 4 y 5).
- [x] Tú: elegir el glifo y el color de cada categoría (D-03). 7 dic 2026: quedan los del prototipo.
- [ ] Claude: sprite de íconos y página de atribuciones.
- [ ] Claude: registro de identidad e importación repetible (D-18): alias, fusiones, retirados, revisión de cada fuente, correcciones separadas de lo importado y una comparación revisable en cada actualización.
- [ ] Claude: clasificar spoilers y condiciones (horario, avance de la historia) al importar (D-18).
- [ ] Claude: separar textos y metadatos del resumen para cumplir el presupuesto de D-08 (1.000.000 bytes sin comprimir y 250 KiB transferidos para el índice inicial). Las notas en inglés salieron el 23 dic 2026 (`docs/revisiones/datos-14-carga.md`); con ellas fuera, el archivo pesa 1.337.852 bytes y faltan los metadatos.
- [x] Claude: traducir al español las notas de las fuentes (22 dic 2026, D-24; el flujo diario traduce las nuevas).
- [x] Claude: una página por categoría en cada idioma, para buscadores (23 dic 2026, D-26).
- [x] Claude: guías paso a paso con dirección propia y botón para compartir recorridos (29 dic 2026, D-29, primera entrega).
- [x] Claude: guía de Arthur Morgan y recorridos de varias categorías (29 dic 2026, D-29).
- [ ] Claude: armar un recorrido propio desde las fichas y ordenarlo (D-29, segunda entrega).
- [ ] Tú: verificar `leonidario.app` en Google Search Console y enviar `sitemap.xml`.
- [ ] Tú: cargar en la planilla semilla los puntos que no vengan de datos abiertos.
- [x] Tú: decidir qué cuenta como encontrado en Vehículos destacados y Eventos aleatorios (D-06), 7 dic 2026.
- [ ] Tú y Claude: correr el protocolo de `docs/etapa2-visor.md` en tu celular al empezar la etapa (línea base) y fijar el umbral definitivo de fluidez.
- [ ] Claude: pruebas de Playwright con perfiles de teléfono en CI y prueba de gestos en el emulador de Android (`docs/etapa2-visor.md`).
- [ ] Tú: comprobación física en tu teléfono, con cada mano por separado.
- [ ] Codex: recorrido cognitivo del visor, junto con la revisión de impeccable.
- [ ] Codex: revisión de la etapa.
- [ ] Claude: aviso de que el progreso vive en ese navegador.
- [ ] Claude: formato local del progreso versionado (D-22): pegadas, quitadas, cambios pendientes, migración del array del prototipo y fallos de almacenamiento visibles.
- [ ] Claude: registro de identidad con destinos finales de alias y lista histórica de ids (D-18, lo necesita D-22).

## Etapas 3 a 6

- [x] Claude y Codex: debate de tres vueltas sobre D-22 (progreso en la cuenta), en `docs/revisiones/codex-03-*.md`.
- [x] Tú: aprobar D-22 después del debate (9 dic 2026).
- Etapa 3, antes de los aportes: progreso sincronizado con la cuenta, sin exportación a archivo (`PLAN.md`, Etapa 3; D-22). Al empezar: comparar formatos midiendo su costo, y escribir el protocolo como módulo puro con sus pruebas antes de habilitarlo.

Se detallan al cerrar la Etapa 2, con lo aprendido hasta ahí. El alcance de cada una está en `PLAN.md`.
