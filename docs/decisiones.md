# Registro de decisiones

Estados posibles: propuesta, aceptada, cambiada, pospuesta (con etapa y prueba), pendiente de ti. Cuando una decisión cambia, el motivo queda en su historial.

Las marcas [verificar] señalan datos que dependen de precios, límites o términos que cambian con el tiempo. Las revisiones de Codex (`docs/revisiones/codex-01.md` y `codex-02.md`) confirmaron o corrigieron las anteriores; las que quedan son nuevas.

## Estado tras la revisión 02

| Decisión | Estado |
|---|---|
| D-01 Astro en Vercel | aceptada (condición cumplida) |
| D-02 Fuente del mapa base | cambiada el 8 dic 2026: teselas Day y Night de Open GTA 6 Map; dónde se sirven, pendiente de ti |
| D-03 Iconografía | aceptada con ajuste |
| D-04 Leaflet y agrupación | cambiada; se confirma midiendo en la Etapa 2 |
| D-05 Teselas | cambiada |
| D-06 Categorías en el código | aceptada con ajuste; falta definir qué cuenta como encontrado |
| D-07 Coordenadas | marco aceptado; precisión pendiente de una tabla de controles |
| D-08 Lectura desde la CDN | cambiada |
| D-09 Escrituras por el servidor | cambiada |
| D-10 Credencial del Admin SDK | cerrada: llave JSON con permisos mínimos |
| D-11 Límite de frecuencia | cambiada |
| D-12 Bots | aceptada |
| D-13 Moderación | cambiada |
| D-14 Autenticación | aceptada con ajuste |
| D-15 Búsqueda | aceptada con ajuste |
| D-16 Licencias y textos legales | textos de privacidad y términos publicados en `develop` el 9 dic 2026; borrado de cuenta construido; falta revisión de un abogado antes de abrir aportes |
| D-17 Nombre | aceptada: Leonidario |
| D-18 Datos semilla | cambiada en la revisión 02: registro de identidad propio |
| D-19 Sin imágenes al inicio | aceptada con ajuste |
| D-20 Planes y costos | cambiada |
| D-21 Zonas | propuesta; Codex la sostiene; pendiente de ti |
| D-22 Progreso en la cuenta | aceptada el 9 dic 2026; implementada en `develop`, falta la revisión de Codex antes de producción |
| D-23 Mapa propio detallado | etapa A en uso (teselas "day" alojadas por nosotros); etapa B pausada por ti el 8 dic 2026 |
| D-24 Multilenguaje | etapas 1 y 2 hechas el 21 dic 2026 (inglés en `/en`, legales traducidas); etapa 3 armada el 22 dic 2026 (notas traducidas con Claude Haiku 5.5 y caché), con 50 notas de prueba revisadas y el resto por traducir; Codex revisa el PR en hasta dos vueltas |
| D-25 Mapa sin conexión | implementada el 23 dic 2026 en `develop`; falta probarla en un teléfono |
| D-26 Páginas por categoría | implementada el 23 dic 2026; Codex no la ha revisado |
| D-30 Juego de adivinar lugares | en prueba en `develop` el 29 dic 2026; no pasa a producción sin tu visto bueno |

---

## D-01. Astro en Vercel, condicionado a la prueba de publicación

- Estado: aceptada el 7 dic 2026. La condición de la ronda 05 se cumplió el mismo día: la prueba de publicación pasó 25 de 25 comprobaciones en tres corridas seguidas (`docs/revisiones/datos-05-publicacion.md`).
- Decisión: Astro 7 con `@astrojs/vercel` y TypeScript estricto, desplegado en Vercel y publicado en `leonidario.app` (D-17). Las versiones y la de Node quedan fijadas en el proyecto, en CI y en Vercel. Astro 7.4 pide Node 22.23.4 o más nuevo.
- Por qué: se decidió por las necesidades del negocio, como pediste el 7 dic 2026, no por segundos de laboratorio.
  - Mapa en el celular: el visor del prototipo funciona con JavaScript del navegador, y Astro permite conservar esa organización sin agregar React. Next.js también podría alojarlo envuelto; la ventaja de Astro es aprovechar lo que existe y decidir dónde entra JavaScript.
  - Páginas para buscadores: las dos cumplen. Astro entrega HTML sin JavaScript cuando la página no lo necesita; Next.js trae más integrado (metadatos, sitemap, imágenes para redes).
  - Publicar lo aprobado: favorece a Next.js por integración. Astro tiene un mecanismo documentado (ISR del adaptador con invalidación por URL) que hay que probar.
  - Mantenimiento por una persona: sin ganador. Astro tuvo dos versiones mayores en 2026 (6 y 7) y Next.js se mantuvo en la 16; ninguno demuestra que exija menos trabajo.
  - Llegar a tiempo: preferencia por Astro, porque conserva el visor, pero es una apuesta sin estimación. El resto de la Etapa 2 existe con cualquiera de los dos.
- Visor: se adapta desde el prototipo y cumple `docs/etapa2-visor.md`. TypeScript sin React, con estado explícito y separado del almacenamiento y de la interfaz. Si los componentes simplifican el mantenimiento, se permite una sola isla que coordine todo el visor.
- Páginas públicas: punto, categoría y región entregan contenido y metadatos en HTML. Las que cambian sin desplegar se renderizan en el servidor y se cachean. El sitemap incorpora altas y retiradas posteriores al build, porque la integración oficial de Astro solo ve rutas estáticas. Las imágenes para redes se hacen con un endpoint con `@vercel/og` en su etapa.
- Publicación (D-08): se mantiene el módulo único de cambios públicos y su transacción. `revalidateTag` se reemplaza por invalidación por URL con expiración explícita; la caché por etiquetas de Astro, todavía experimental, no se usa al principio.
- Seguridad: las rutas privadas, como `GET /api/progreso`, quedan fuera de la caché pública. Se mantienen D-09, D-11, D-12 y D-22.
- Condición de salida: la primera tarea de la Etapa 1 es una prueba en un despliegue de Vercel con Firebase de desarrollo. Sin reconstruir ni desplegar, debe demostrar:
  1. Datos que cambian sin build: nada sale de archivos incorporados al compilar.
  2. Alta, edición, cambio de categoría o región y retirada de puntos, incluido un slug que antes daba 404, con el índice, la ficha y las agrupaciones al día.
  3. Versiones coherentes del índice: una pestaña con la versión anterior sigue funcionando.
  4. Recuperación por expiración después de una invalidación que falla, sin otra edición. El ISR del adaptador necesita `expiration` explícito: sin él ignora `Cache-Control`.
  5. Lecturas públicas que no consultan Firestore en cada visita, y rutas privadas probadas con dos cuentas y sin credenciales.
  6. El punto nuevo aparece en el sitemap y con sus metadatos sin JavaScript.
  Las comprobaciones se hacen como un visitante normal, sin el token de revalidación. Los pasos y resultados quedan registrados.
- Alternativa: si la prueba no pasa, o resolverla exige ampliar el alcance una y otra vez, se vuelve a Next.js antes de construir el resto y se valida el mismo contrato de publicación. Hay una sola implementación activa.
- Límite: elegir Astro no certifica el rendimiento, la accesibilidad ni el plazo.
- Retirado de la versión anterior de esta decisión, por las correcciones de Codex: que el trabajo total del hilo principal fuera igual, que Next.js cargue 134 KiB en cualquier página futura y que Astro exija menos mantenimiento. La medición queda en `docs/revisiones/datos-05-framework.md` con esas salvedades.
- Historial: 5 dic 2026, Next.js aceptado en la revisión 01. 7 dic 2026, reabierta a pedido tuyo; ronda 05 con Codex (`docs/revisiones/codex-05-*.md`) y pruebas en la rama `prueba/d01-framework`. Ese día pediste decidir por negocio, mantenimiento y funciones, y Codex cerró en una vuelta final con acuerdo con Astro condicionado. 7 dic 2026, la aprobaste. 7 dic 2026, pasó la prueba de publicación; una invalidación tarda alrededor de un segundo en verse (máximo medido: 1,3 s).
## D-02. Fuente del mapa base

- Estado: cambiada el 8 dic 2026, a pedido tuyo
- Decidido (8 dic 2026): el mapa base son las teselas Day y Night de Open GTA 6 Map (CC BY 4.0, `https://fbritoferreira.github.io/gta6/tiles/`): Day con el tema claro y Night con el oscuro. Motivos y condiciones:
  - **Referencia:** al zoom máximo el póster solo muestra letras gigantes y casi ninguna calle. Estas teselas muestran edificios, calles, carriles, muelles y parques, y llegan al zoom 5 con imágenes de 1024 px, así que el visor llega al 6 nítido en un teléfono.
  - **De dónde salen:** según `scripts/tiles/README.md` de Open GTA 6 Map (leído el 8 dic 2026), se dibujan desde un mapa de suelo que ellos arman clasificando el póster de Rockstar y las teselas del mapa del juego que capturó la comunidad. Ya no son el mapa del juego recoloreado (`ingame.ts`), que fue el motivo para descartarlas el 5 dic. Pero es un mapa derivado de cerca del de Rockstar: el riesgo es parecido al del póster, que ya aceptaste. Sigue valiendo todo lo de "Consecuencias para Leonidario".
  - **Mismo marco:** el visor usa un sistema de coordenadas que pasa el marco de los puntos a las unidades de Open GTA 6 Map con `map/calibracion_ogm.json` (D-07). Los puntos no se mueven. Como una unidad de Open GTA 6 Map mide 0,72 de las del marco, los zooms del visor se corren unos −0,47; `zoomComo()` en `app.js` traduce los números.
  - **Nombres:** las teselas no traen texto. Los nombres de distritos (`labels.json`) y de barrios (el `area` de `places.json`, en la mediana de sus lugares) van como texto encima del mapa. Los barrios son aproximados: la mediana de unos pocos lugares no es el centro real del barrio.
  - **Dónde se sirven:** pendiente de ti antes de publicar (ver D-05). El prototipo local las pide a su sitio.
- Probado y dejado para después (8 dic 2026): un mapa propio dibujado por `design/tools/draw_own_map.py` con los vectores de Open GTA 6 Map (tierra, superficies, calles, vías de tren) y colores de Leonidario. Lo viste y quedó lejos de la realidad: casi sin edificios y con sectores de tierra que faltan, porque los vectores publicados tienen menos detalle que sus teselas. El script queda para trabajar más adelante un renderizado propio más fiel.
- Decidido antes (5 dic 2026, reemplazado): el póster oficial (versión imprimible, 5775 x 7900 px) es el mapa base de la v1, registrado en `map/FUENTES.md` con su huella. Lo eliges sabiendo el riesgo que confirmó la revisión 02: los términos de Take-Two reservan los derechos sobre el arte y la política de Rockstar permite pedir que se retire, así que puede tocar cambiar el mapa base con poco aviso. Los puntos no dependen de la imagen (D-07), así que cambiarla no los mueve.
- Antecedentes revisados el 5 dic 2026, antes de confirmar:
  - **Qué reclama Take-Two:** filtraciones y material previo al lanzamiento; ports y versiones jugables (en noviembre de 2026, GitHub bajó el port "Leonida" con sus 3.007 copias); mapas llevados a otro motor para jugarlos (el mapa de GTA 6 rehecho en GTA 5); y código obtenido por ingeniería inversa (re3 y reVC en 2021).
  - **Mapas guía:** no se encontró ningún reclamo contra un mapa guía de coleccionables por usar el mapa oficial. Los de GTA 5 y Red Dead Redemption 2 llevan años en línea, y GTA Town sigue en línea con más de 9.000 lugares de GTA 6.
  - **La política de Rockstar:** tolera el uso de fans sin fines comerciales que no arruine la historia a propósito, retira filtraciones, spoilers y contenido llevado a otros motores, y se reserva el derecho de pedir que se retire cualquier cosa. Rockstar publicó el póster como descarga gratuita para quienes no quieren descubrir el mapa jugando.
  - **Consecuencias para Leonidario:**
    - Nunca monetizar con el material de Rockstar.
    - Ocultar por defecto lo que menciona misiones o la historia (D-18).
    - Dejar el arte de Rockstar fuera del repositorio de código y alojar las teselas aparte (D-05). Cuando Take-Two reclama en GitHub, se bajan repositorios enteros con todas sus copias; así un reclamo solo bajaría el mapa.
- Plan B si llega un reclamo (probado el 8 dic 2026, ver arriba): dibujar un mapa propio con los vectores abiertos de Open GTA 6 Map (tierra, superficies, calles y vías de tren, CC BY 4.0). La geometría se trazó sobre mapas de Rockstar, así que el riesgo baja pero no desaparece.
- Descartadas el 5 dic 2026 (revisado el 8 dic, ver arriba): las teselas de Open GTA 6 Map. Su README dice que se dibujan desde sus datos, pero su script `scripts/tiles/ingame.ts` las saca del mapa del juego recoloreado: el mismo problema que el póster. Las teselas de gtadb.org siguen descartadas por incompletas; la revisión 02 notó que esa evaluación no anotó qué revisión del repositorio se miró, así que si vuelven a considerarse hay que evaluarlas de nuevo.
- Evaluación previa (se conserva como historia): en la Etapa 0 se evaluaron tres fuentes en este orden, y se elige por legibilidad al zoom máximo, precisión y condiciones de uso:
  1. El póster oficial "Leonida Map & Cover Art Poster" que Rockstar publica en su página de arte de GTA VI.
  2. Las teselas de GTA VI del repositorio de gtadb.org, publicadas con CC BY 4.0.
  3. Capturas propias del mapa del juego, solo si las dos primeras no sirven (`docs/mapa-base.md`).
  La fuente elegida queda registrada en `map/FUENTES.md` con URL, fecha, licencia o condiciones y versión.
- Por qué: si una fuente ya publicada sirve, te ahorra la captura y la unión, que es el trabajo manual más largo antes del lanzamiento.
- Riesgo: las tres fuentes son arte de Rockstar o derivan de él. Ni la descarga gratuita, ni la licencia de gtadb.org, ni el aviso de sitio de fans equivalen a un permiso de Rockstar. Es el mismo riesgo que corren los demás mapas de fans; se mitiga con el aviso y un contacto para reclamos.
- Quién: Claude descarga y evalúa las fuentes 1 y 2. Tú haces la prueba de capturas solo si hace falta.
- Evaluación parcial (5 dic 2026): el repositorio de gtadb.org tiene varias teselaciones de GTA VI hechas por la comunidad. La más completa, `maps/tiles/6/day`, llega hasta el zoom 3 (unos 6.656 por 5.376 píxeles), tiene huecos en tierra y cambios de color entre bloques de distintos autores. Las otras (por ejemplo la combinada `yanis,18,...`) son todavía más parciales. Sirve como mapa de prueba, no como mapa definitivo.
- Póster oficial (5 dic 2026): lo descargaste de rockstargames.com/VI/downloads (`map/fuentes/Leonida_Map_Poster.jpg`, 2805 por 3840 px). Es un mapa geográfico limpio y de una sola pieza: carreteras, condados, ciudades, escudos de ruta y una cuadrícula de referencia propia (A a M, 1 a 9). Recortado a su marco queda en 2611 por 3647 px. El prototipo ya lo usa, cortado con `design/tools/tile-poster.ps1`. La página ofrece cuatro opciones, todas rotuladas 2805 x 3840, pero la "Printable" del mapa es en realidad un ZIP con un JPG de 5775 x 7900 px a 300 dpi en CMYK (perfil GRACoL 2013). Convertido a sRGB con ese perfil (los colores calzan con la versión web) y cortado con el mismo script, da cinco niveles de zoom nítidos (0 a 4) sin mover los puntos, porque el marco de referencia es fijo. Está en `map/fuentes/imprimible/`. Para más detalle que el zoom 4 harían falta capturas propias de zonas puntuales. Propuesta: el póster es la fuente de la versión 1, con el mismo riesgo de propiedad intelectual descrito arriba.
- Historial: 5 dic 2026, se agrega quién lo hace y la opción de una versión 1 parcial. 5 dic 2026, cambiada en la revisión 01: Codex encontró el póster oficial y advirtió que ni el permiso de otro cartógrafo ni un mapa vectorial derivado eliminan los derechos de Rockstar. Se agregan las teselas de gtadb.org como segunda fuente. 5 dic 2026, revisión 02: Codex pidió no cerrar la elección sin el riesgo escrito y detectó que las teselas de Open GTA 6 Map vienen del mapa del juego. Aceptada por ti: póster como base de la v1. 8 dic 2026, cambiada a pedido tuyo: el póster no sirve de referencia al acercar. Se probó el mapa propio del plan B y quedó lejos de la realidad; se eligen las teselas de Open GTA 6 Map, que hoy se dibujan desde sus datos.

## D-03. Iconografía propia con lenguaje de juego

- Estado: aceptada con ajuste
- Decisión: marco propio (una forma simple con el color de su zona, legible a 24 px; corregido en la ronda 04: el color es por zona, como en `DESIGN.md` y el prototipo, no por grupo) con un glifo en silueta adentro, tomado de una sola librería con licencia abierta: game-icons.net, que usa CC BY 3.0 en general y CC0 en algunos íconos. Antes de elegir todos los glifos se prueba una selección chica sobre el mapa real. Cada archivo queda registrado con autor, URL, licencia y cambios hechos, y la página de atribuciones se genera desde ese registro. Sin sprites del juego ni el logo de GTA VI.
- Quién: tú eliges marco, colores y glifos (`DESIGN.md`). Claude arma el sprite, el registro y la página de atribuciones.
- Decidido por ti el 7 dic 2026: quedan los glifos del prototipo, uno por cada una de las 53 categorías (`design/tools/taxonomia.json`, iconos en `diseno/prototipo/iconos/`), y el color por zona. Se cambia uno solo si alguna vez no te gusta.
- Historial: 5 dic 2026, cambia de set dibujado a mano a marco propio con glifos de licencia abierta (el proyecto lo lleva una persona). 5 dic 2026, aceptada en la revisión 01 con dos ajustes de Codex: prueba de legibilidad antes de elegir y registro de licencia por archivo.

## D-04. Leaflet en CRS.Simple con agrupación

- Estado: cambiada; se confirma con la medición de la Etapa 2
- Decisión: Leaflet en CRS.Simple, sin react-leaflet (cambio con D-01, ronda 05: el visor sigue en TypeScript sin React, como el prototipo), con Leaflet.markercluster para agrupar. Markercluster agrupa en el espacio de píxeles del propio mapa, así que funciona con CRS.Simple, y permite quitar y agregar marcadores cuando cambian los filtros. Supercluster queda como alternativa solo si la medición lo pide, y en ese caso con un adaptador de coordenadas explícito.
- Medición en la Etapa 2: con el total de puntos esperado y también con muchos puntos concentrados en una zona; se mide desplazamiento, zoom, cambio de filtros y selección.
- Medido el 12 dic 2026 (revisión Codex 10, `docs/revisiones/datos-10-fluidez/`): el costo al mover el mapa estaba en la cantidad de pilas y pines en el DOM, no en la agrupación ni en las teselas. Se mantiene Leaflet con markercluster, con estos ajustes:
  - Pilas sin animación (`animate: false`): el abanico se abre igual, de inmediato.
  - Radios de agrupación de 72, 78, 108 y 144 px, 1,5 veces los anteriores (decidido por Paul el 12 dic 2026, con la mezcla de zonas medida en `mezcla-radio.txt`).
  - En escritorio, un cuarto de pantalla de margen fuera de la vista en vez de una entera, y las pilas se completan durante el arrastre cada 150 ms. Usa dos funciones privadas de markercluster 1.5.3, fijado en `package.json`; al actualizarlo hay que revisarlas.
  - Las sincronizaciones de pines no se cruzan con una tanda de `chunkedLoading` en curso.
  - En el celular no hay margen: Paul aceptó huecos de hasta 0,18 s durante el arrastre (hoy llegan a 3 s), porque el margen rompe la pausa máxima.
  - Resultado de laboratorio: la meta de fluidez de `docs/etapa2-visor.md` se cumple en 5 de 5 corridas en celular (CPU ×4, gestos) y en escritorio. Supercluster sigue en reserva: la agrupación no es el costo. Falta la medición en un teléfono real.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex señaló que Supercluster espera longitud y latitud con proyección Mercator, así que con coordenadas planas agrupa mal, y que su índice hay que reconstruirlo al filtrar. 12 dic 2026: ajustes de la revisión Codex 10.

## D-05. Teselas: generación y alojamiento

- Estado: cambiada
- Decisión:
  - Generación: libvips con disposición de Google y sufijo WebP explícito (`vips dzsave maestra.png teselas --layout google --suffix .webp[Q=80]`). Esa disposición escribe `{z}/{y}/{x}`, así que la plantilla de Leaflet usa ese orden. El relleno que agrega libvips para completar la pirámide se registra en la calibración (D-07). El script fija la versión de libvips y sus opciones.
  - Inventario: antes de publicar, el script cuenta archivos y bytes por nivel de zoom.
  - Alojamiento fuera de Vercel. El plan Hobby incluye un millón de solicitudes a la CDN por mes, y cada visita al mapa descarga decenas de teselas. Con 50 teselas por visita, ese cupo se acaba en unas 20.000 visitas al mes, sin contar el resto del sitio. Opción preferida: Cloudflare Pages en un subdominio gratuito `*.pages.dev`, que no cobra las solicitudes a archivos estáticos y admite hasta 20.000 archivos por sitio, de hasta 25 MiB cada uno (confirmado en la revisión 02). Las 838 teselas actuales (unos 9 MB) caben de sobra. Alternativa: GitHub Pages (`*.github.io`), con un tope de 1 GB por sitio y un límite blando de 100 GB de transferencia al mes (confirmado en la revisión 02).
  - El script de teselas genera en una carpeta nueva y solo reemplaza la anterior al terminar bien, guardándola como `.anterior`; no acepta destinos fuera de una carpeta `teselas` (ajuste de la revisión 02). El prototipo usa JPEG en orden `z/x/y`; al pasar a producción se fija el formato y se comprueba orientación y escala.
  - Las teselas viven en una carpeta aparte, fuera del repositorio de la aplicación, y se publican con un script.
  - Publicadas el 5 dic 2026 en Cloudflare, como archivos estáticos de Workers (`leonidario-teselas`), subidas a mano desde el panel: las 838 teselas del póster v1, en `https://leonidario-teselas.paul-ayala023.workers.dev/{z}/{x}/{y}.jpg`. Decidiste dejar visible el subdominio de tu cuenta. Según Cloudflare, las solicitudes a archivos estáticos son gratis e ilimitadas y guardarlos no cuesta nada. Falta confirmar si cuentan para el tope de 100.000 solicitudes diarias del plan gratis; se revisa antes del lanzamiento [verificar]. La subida a mano se reemplaza por un script cuando las teselas vuelvan a cambiar.
  - Ronda 04: el alojamiento vigente es Workers Static Assets, no Pages, y queda así para producción salvo que la revisión de cuotas diga otra cosa. Codex confirmó que las solicitudes servidas como archivos estáticos son gratis e ilimitadas y que el plan gratuito admite 20.000 archivos por versión, de hasta 25 MiB. Falta comprobar en el panel que el despliegue no ejecuta un Worker propio ni usa `run_worker_first` [verificar].
  - Versiones (ronda 04): las teselas se publican bajo una ruta con versión (`/v1/{z}/{x}/{y}.jpg`) con `Cache-Control: max-age=31536000, immutable`. Cada despliegue incluye también los archivos de las versiones anteriores, porque Cloudflare no los conserva solos y una pestaña vieja puede pedirlos. No se borra ninguna versión publicada: con 838 archivos por versión caben unas veinte. La regla para retirar una versión queda pendiente de ti (ver el resumen de la ronda 04). Subida del 6 dic 2026: con Wrangler, porque el panel no acepta más de 1.000 archivos (`npx wrangler deploy --name leonidario-teselas --assets map/teselas-cloudflare --compatibility-date 2026-12-01`, después de `design/tools/prepare_cloudflare.py`). Es la subida por script que esta decisión anticipaba. El HTML y un manifiesto `version.json` se revalidan siempre; si la versión cambió, la página ofrece recargar sin perder el progreso.
- Teselas de Open GTA 6 Map (8 dic 2026, D-02): copiadas con `design/tools/copy_ogm_tiles.py` (12.412 teselas Day y Night, 137 MB; 206 posiciones de mar abierto dan 404 y no existen) y publicadas con tu autorización en `/v3/{estilo}/{z}/{z},{y},{x}.webp`, con caché de un año. No se piden a su GitHub Pages: las guarda solo 10 minutos (`max-age=600`), su tráfico corre por cuenta de su autor y el mapa dependería de su sitio. La subida lleva `v1`, la raíz y `v3`: 14.089 archivos, bajo el tope de 20.000 (`prepare_cloudflare.py map/teselas-cloudflare v1=diseno/prototipo/teselas/v1 v3=map/teselas-ogm`, luego el mismo `wrangler deploy`). Comprobado el 8 dic 2026: Cloudflare responde 404 a lo que no existe. Las comas del nombre llegan como redirección 307 a su forma `%2C`, así que el visor pide directo `%2C`.
- Versión 4 (8 dic 2026, D-23): las teselas "day" de gtadb agrupadas de a 4 × 4 en imágenes de 1024 px, en `/v4/{z}/{x}/{y}.webp`, con `inventario.json`. Sin comas en el nombre, para evitar la redirección. La subida lleva `v1`, la raíz, `v3` y `v4`: 15.764 archivos. Las reglas de `/v*/` agregan `Access-Control-Allow-Origin: *`, porque el visor lee el inventario con `fetch` desde leonidario.app.
- Versión 5 (publicada el 24 dic 2026): las mismas teselas "day" agrupadas de a 2 × 2 en imágenes de 512 px, en `/v5/{z}/{x}/{y}.webp`, con la misma calidad. En el celular baja a la mitad la descarga de un recorrido y la memoria de las teselas (`docs/revisiones/datos-15-teselas.md`). Son 4.529 archivos con el inventario; sumados a los 15.764 publicados daban 20.293, sobre el tope de 20.000 por versión. Por eso decidiste retirar `/v3/` (12.412 archivos), que el sitio pidió solo entre las 13:51 y las 14:19 del 8 de diciembre, según el historial. La copia local queda en `map/teselas-ogm/`. La subida lleva `v1`, la raíz, `v4` y `v5`: 7.881 archivos (`prepare_cloudflare.py map/teselas-cloudflare v1=map/teselas-poster/v1 v4=map/teselas-gtadb/v4 v5=map/teselas-gtadb/v5`, luego el mismo `wrangler deploy`). Comprobado: los 4.529 archivos publicados son idénticos a los locales. `/v4/` se conserva para las pestañas abiertas y las copias sin conexión. La versión anterior del Worker es `a086e3b4-ac11-4671-9928-7327e432cdfe`.
- Mapa propio (8 dic 2026): `draw_own_map.py` genera 8.166 teselas WebP (43 MB, zoom 0 a 6) en `map/teselas-propias/v2/`. No se publican por ahora (D-02). `prepare_cloudflare.py` ahora recibe varias versiones (`v1=<carpeta> v2=<carpeta> ...`).
- Descartado por ahora: Cloudflare R2. En producción pide un dominio propio administrado por Cloudflare. Desde el 7 dic 2026 hay dominio (`leonidario.app`, D-17), pero su DNS está en Vercel, y moverlo a Cloudflare suma mantenimiento sin ganar nada visible: Workers Static Assets ya sirve las teselas gratis.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex corrigió el comando de libvips (orden z/y/x, JPEG por defecto, relleno del lienzo) y confirmó los cupos de Hobby. Por el cupo de solicitudes, las teselas salen de Vercel.

## D-06. Categorías definidas en el código

- Estado: aceptada con ajuste
- Decisión: la taxonomía vive en un archivo TypeScript versionado, con dos niveles: grupo y categoría. Cada categoría tiene un identificador estable que no depende de su nombre visible. Una categoría que deja de usarse se marca como retirada en vez de borrarse. Una prueba en CI comprueba que todo punto, importación y filtro apunte a una categoría existente.
- Primera versión (5 dic 2026): `design/tools/taxonomia.json`, armada desde los datos abiertos (`docs/fuentes-de-datos.md`). Tiene 5 grupos (Coleccionables, Actividades, Crimen, Otros y Lugares) y 53 categorías con id estable, nombre en español y glifo. Lugares es el único grupo que no cuenta para el álbum: sirve para ubicarse. Al pasar a la Etapa 1 se mueve a TypeScript, como dice la decisión.
- Pendiente de ti: revisar nombres y agrupación. Tres casos a mirar: "Otros" junta los contenedores Scoop, los secretos y los hallazgos sueltos; las cajas amarillas cuentan como coleccionables; los refugios están en Lugares.
- Pendiente de ti antes de cerrar la Etapa 2 (revisión 02): qué cuenta como "encontrado" en las categorías que no son fijas. "Vehículos destacados" mezcla vehículos que aparecen y pedidos de vehículos, y "Eventos aleatorios" incluye encuentros que dependen de condiciones. Estar en el mapa no prueba que cada punto sea algo que se pueda conseguir siempre.
- Decidido por ti el 7 dic 2026: un vehículo destacado cuenta como encontrado cuando lo vendes o lo guardas en tu garaje. Verlo o subirse no basta. Un evento aleatorio cuenta cuando lo completas (decidido el mismo día, por ahora: se revisa si el juego muestra que algunos no se pueden completar).
- Glifos: el crédito ahora enlaza la licencia CC BY 3.0, dice qué se cambió (solo la silueta, sin el fondo) y lista cada glifo con título, autor y enlace (ajuste de la revisión 02).
- Historial: 5 dic 2026, aceptada en la revisión 01 con el ajuste de Codex sobre identificadores estables y categorías retiradas. 5 dic 2026, primera taxonomía armada desde los datos abiertos. 5 dic 2026, revisión 02: se sostiene; falta definir qué cuenta como encontrado y completar el crédito de los glifos (hecho).

## D-07. Coordenadas en un marco de referencia fijo

- Estado: marco aceptado; la precisión queda pendiente de una tabla de controles
- Decisión: los puntos se guardan en un marco de referencia que no depende de ninguna imagen.
  - Si los datos de gtadb.org resultan consistentes en la Etapa 0, ese marco son las coordenadas del mundo del juego que usa gtadb.org (`ig_coordinates`). Eso además permite importar sus datos sin convertirlos. Si no, el marco es la imagen maestra v1, congelada para siempre.
  - Cada imagen del mapa base guarda su calibración contra ese marco: origen, ejes, extensión, dimensiones, relleno, la transformación y los puntos de control usados. Cambiar de imagen significa recalibrar la imagen; los puntos no se mueven.
  - Cada calibración se valida con puntos de control independientes repartidos por todo el mapa y una tolerancia escrita.
  - Los originales y las calibraciones anteriores se conservan para poder volver atrás.
  - Los identificadores de los puntos no cambian nunca, así el progreso de cada persona sigue sirviendo. Cuando dos puntos se unen, el id que desaparece queda como alias del que queda (D-18).
- Resultado de la Etapa 0 (5 dic 2026): los datos de gtadb.org son consistentes, así que el marco son las coordenadas del juego. La conversión a las unidades de Open GTA 6 Map está documentada y coincide en 1.020 lugares compartidos (error mediano de 0,05 unidades). La calibración del póster v1 sale de superponer la tierra que Open GTA 6 Map trazó sobre ese mismo póster. Los 25 escudos de carretera, que no se usaron para calibrar, sirven de controles: los 8 revisados a ojo caen sobre los escudos impresos. Detalle en `docs/fuentes-de-datos.md`.
- Lo que falta (revisión 02): eso prueba que los datos calzan con el póster, no que calcen con el juego. Los escudos salen del mismo póster que se usó para trazar la tierra, y los lugares compartidos no son medidas independientes: Open GTA 6 Map los tomó de gtadb. Además, la mediana esconde casos grandes: 84 lugares difieren más de 1 unidad entre las dos fuentes, y `L835` ("Giant Fish Building") difiere 23 unidades. Antes de dar la precisión por buena hace falta:
  1. Una tabla de controles con posición esperada, observada y error, repartidos por las seis zonas, islas y extremos incluidos.
  2. Una tolerancia fijada antes de medir, también en píxeles del zoom máximo.
  3. Revisar los casos que difieren entre fuentes.
  El registro de archivos y huellas ya está en `map/FUENTES.md`. El prototipo guarda las posiciones ya convertidas al póster; desde la Etapa 1 la base guarda coordenadas del juego.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex advirtió que una imagen armada con capturas puede tener deformaciones locales que una transformación afín no corrige, y que 4 controles no prueban la precisión del resto. Se pasa a un marco fijo independiente de la imagen y a validar cada calibración. 5 dic 2026, póster v1 calibrado. 5 dic 2026, revisión 02: el marco se sostiene; la precisión no está demostrada y falta la tabla de controles.

## D-08. Lectura desde la CDN con índice por región

- Estado: cambiada
- Decisión:
  - El mapa carga un JSON compacto desde una ruta de Next.js con caché declarada de forma explícita: encabezados de CDN con vida corta y `stale-while-revalidate`, más invalidación cuando cambia algo público (con Astro, ronda 05: invalidación por URL con expiración explícita, en vez de `revalidateTag`). Probado el 7 dic 2026 (`docs/revisiones/datos-05-publicacion.md`): un cambio aprobado se ve en alrededor de un segundo (mediana 0,2 s, máximo medido 1,3 s); si la invalidación falla, se corrige solo a los 71 o 72 s con expiración de 60 s; los 404 también quedan en la caché. El panel no promete que el cambio se vea al instante. La vida corta funciona como red de seguridad: si una invalidación falla, el dato se corrige solo al vencer.
  - La ruta lee los documentos `indice/{region}`, no la colección `pois`. Cada regeneración cuesta tantas lecturas como particiones haya, aunque la CDN expulse la respuesta antes de tiempo.
  - Un único módulo aplica todo cambio público: aprobar, editar, verificar, ocultar, restaurar, mover, revertir y, desde la Etapa 4, autopublicar. En una sola transacción actualiza `pois`, la partición del índice y la auditoría. Si la transacción falla, el panel muestra el error y nada cambia.
  - Las particiones se excluyen de los índices de Firestore. Un script reconstruye todas las particiones desde `pois` si alguna vez se desincronizan.
  - Contrato público: el índice lleva id, slug, categoría, coordenadas, título, verificado, spoiler y versión del esquema. La descripción y las instrucciones se sirven en `/punto/[slug]`, regenerada por punto (una lectura por regeneración). Las rutas privadas (mis aportes, colas de moderación) nunca pasan por la caché pública y se paginan.
  - Presupuesto de tamaño (precisado en la ronda 04): el índice inicial completo, aunque llegue en varias respuestas, pesa como máximo 1.000.000 bytes sin comprimir y 250 KiB transferidos, y la carga inicial completa de la página como máximo 750 KiB transferidos. Partir el índice no multiplica el presupuesto. El tamaño de los documentos guardados en Firestore se controla aparte; una partición que crezca más que su parte se divide o se revisa antes de publicar. Vercel limita a 2 MB cada entrada de su caché de datos y a 4,5 MB cada respuesta. El prototipo (1,23 MB sin comprimir, 337 KB transferidos) no cumple este presupuesto y no se corrige: lo resuelve el visor de la Etapa 2 (`docs/etapa2-visor.md`).
  - Versiones (ronda 04): el JSON se versiona en el nombre del archivo, nunca con `?v=`, porque el código relaciona puntos y tablas por posición y mezclar versiones rompería categorías y zonas.
- Alternativa en reserva: publicar archivos versionados con un manifiesto en almacenamiento de objetos, si las mediciones lo piden.
- Descartado: el estado separado entre "aprobado" y "publicado" que propuso Codex. La publicación ocurre en la misma transacción que la aprobación, así que no hay un estado intermedio que recuperar; lo único que puede atrasarse es la caché, y su vida corta acota ese atraso.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex mostró que la caché no estaba definida, que la CDN puede expulsar respuestas, que una invalidación puede fallar después de confirmar la transacción y que faltaban transiciones (ocultar, revertir, mover). La contención por partición queda vigilada: con una persona moderando, las escrituras por partición quedan muy por debajo del límite de Firestore.

## D-09. Las escrituras pasan solo por el servidor

- Estado: cambiada
- Decisión:
  - Ubicación de Firestore: us-east4 (Virginia), elegida el 7 dic 2026 al crear `leonidario-dev`. Como el navegador nunca habla con Firestore, la base va cerca de las funciones de Vercel (`iad1`, Washington) y no de los usuarios. Producción usa la misma. No se puede cambiar después de crear la base.
  - El navegador no lee ni escribe Firestore; las reglas niegan todo acceso del cliente. El Admin SDK se salta esas reglas, así que no protegen las rutas: cada ruta comprueba por su cuenta identidad, permiso, propiedad y sanción.
  - Sin cookies de sesión. El panel de moderación se dibuja en el navegador y llama a la API con el token de Firebase en el encabezado `Authorization`. Así no hay superficie de CSRF.
  - El rol y la sanción viven en `usuarios/{uid}` y se leen en cada escritura, en lugar de usar custom claims. Un cambio de rol o una sanción aplica en la siguiente solicitud. En operaciones sensibles se verifica además que el token no esté revocado.
  - El servidor asigna autor, nivel de confianza, estado y fechas. Nada de eso llega desde el navegador.
  - Ciclo de privilegios: el primer moderador (tú) se crea con un script local que usa el Admin SDK. Quitar un rol o sancionar se hace desde el panel.
  - Las pruebas llaman a las rutas directamente y comprueban que las denegaciones funcionan; proteger las páginas no basta.
  - El progreso personal (D-22) también pasa por rutas del servidor. En la ronda 03 se propuso y se descartó abrirle al navegador su propio documento.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex advirtió que el Admin SDK omite las reglas, que las cookies de sesión necesitan protección CSRF y revisar la revocación, y que los custom claims tardan en reflejar una sanción. Se quitan las cookies y los claims para simplificar.

## D-10. Credencial del Admin SDK: llave JSON con permisos mínimos

- Estado: cerrada el 7 dic 2026, a pedido tuyo, después de probarla en un despliegue (ronda 06).
- Decisión: las funciones de Vercel usan la llave JSON de una cuenta de servicio propia, `sitio-servidor`, una por proyecto, con solo dos permisos: `roles/datastore.user` (leer y escribir Firestore) y `roles/firebaseauth.viewer` (verificar sesiones y revisar su revocación). Nunca la cuenta de administrador de Firebase.
  - La llave de `leonidario-dev` está en las vistas previas de Vercel y en `.env.local` (ignorado por Git). La de `leonidario-prod` está solo en el entorno de producción de Vercel, como variable sensible, y no se guarda en ningún equipo.
  - Se rota una vez al año, o de inmediato si hay sospecha de filtración: `gcloud iam service-accounts keys create` y `delete` sobre `sitio-servidor`.
  - Las llaves con más permisos (por ejemplo, para crear cuentas de prueba o respaldar producción desde el equipo) se crean solo para la tarea y se borran al terminar.
- Regla fija: los previews usan solo el proyecto de desarrollo y nunca tienen credenciales de producción. Está en el código (`site/src/server/service-account-credential.ts`): local y vistas previas rechazan cualquier llave que no sea de `leonidario-dev`, y producción solo acepta la de `leonidario-prod`.
- Por qué no OIDC: la federación de Vercel con Workload Identity Federation evita guardar llaves, pero `firebase-admin` solo le pasa a Firestore una llave o las credenciales por defecto de Google Cloud; una credencial OIDC propia la rechaza. Hacerla funcionar en Vercel exige escribir el token en un archivo en cada solicitud o dejar `firebase-admin` para Firestore. Es la fragilidad que esta decisión previó como motivo para usar la llave.
- Prueba del 7 dic 2026, contra `leonidario-prueba` desplegado con la llave de permisos mínimos: lectura y escritura en Firestore, verificación de tokens con revisión de revocación (un token revocado responde 401 y la otra cuenta sigue funcionando), y 27 de 27 comprobaciones de la prueba de publicación. La llave de desarrollo es rechazada en producción (`PERMISSION_DENIED`). Las llaves no se renuevan solas: la renovación es la rotación anual.
- Ampliación del 9 dic 2026, autorizada por ti: el borrado de cuenta (D-16) necesita revocar sesiones y borrar usuarios de Auth. En vez de `roles/firebaseauth.admin`, `sitio-servidor` recibió en los dos proyectos un rol propio, `leonidarioBorrarCuentas`, con solo `firebaseauth.users.update` y `firebaseauth.users.delete`. Sus roles quedan así: `roles/datastore.user`, `roles/firebaseauth.viewer` y `leonidarioBorrarCuentas`. Una llave filtrada ahora también permitiría borrar o modificar usuarios de Auth; la rotación y el resto de esta decisión no cambian.
- Historial: 5 dic 2026, pospuesta en la revisión 01. Codex confirmó que la federación está documentada pero no probada para todo el flujo de Firebase Admin, y corrigió que una llave filtrada da los permisos de su cuenta de servicio, no necesariamente acceso total. 7 dic 2026, cerrada con la llave de permisos mínimos; se borró la llave de administrador descargada ese día.
## D-11. Límite de frecuencia e interruptor de escrituras

- Estado: cambiada
- Decisión:
  - Un documento `limites/{uid}` con contadores por operación (aportes, votos, reportes, ediciones). Cada operación tiene un tope diario, que se reinicia a medianoche UTC, y uno de ventana corta contra ráfagas.
  - Cada solicitud de escritura lleva una clave de idempotencia generada en el navegador. Un reintento con la misma clave no duplica nada.
  - Un interruptor en `config/sitio` cierra todas las escrituras sin afectar la lectura pública. Otro suspende la autopublicación (D-13).
  - No se agrega Redis sin medir antes, ni un contador global que reciba cada solicitud.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex señaló que un contador diario no frena ráfagas, que faltaban límites para votos, reportes y ediciones, y que hacía falta una forma de cerrar las escrituras.

## D-12. Protección contra bots

- Estado: aceptada
- Decisión: BotID Basic, incluido gratis en Hobby, en las rutas de escritura, como una capa más. No reemplaza límites, permisos ni moderación: no frena el abuso manual ni las cuentas múltiples.
- Implementación (30 dic 2026): en `POST /api/adivina`, que guarda los resultados del juego (D-30). Solo ahí: si BotID se equivoca con alguien, esa persona igual puede jugar. Si BotID no responde, no se guarda. No existe fuera de Vercel, así que en localhost no se comprueba.
- Historial: 5 dic 2026, aceptada en la revisión 01. Codex confirmó que Hobby incluye BotID Basic y no Deep Analysis.

## D-13. Moderación

- Estado: cambiada
- Decisión:
  - Etapa 3: todo aporte pasa por la cola. Antes del lanzamiento el volumen va a ser bajo, y así nada se publica sin que lo veas. Los reportes pasan al frente de la cola; no ocultan nada por sí solos.
  - Etapa 4: primero llegan el historial, la reversión, las ediciones sugeridas y las sanciones completas. Con eso funcionando se abre la autopublicación, como un permiso que tú das y quitas a cada usuario. El contador de aprobados sugiere a quién dárselo, pero no lo otorga solo. La autopublicación tiene un tope de volumen por usuario y un interruptor global (D-11).
  - Plan de desborde: si el aporte pendiente más antiguo supera un plazo que tú defines, se cierran los aportes de usuarios nuevos. Si la cola sigue creciendo, se cierran todos con el interruptor de D-11.
  - Se mide el tiempo diario de moderación y la antigüedad de los pendientes.
- Historial: 5 dic 2026, cambiada a moderación por confianza (el proyecto lo lleva una persona). 5 dic 2026, cambiada en la revisión 01. Codex mostró que la autopublicación se abría antes de que existieran la reversión y las sanciones, que ocultar por número de reportes permite esconder puntos legítimos con cuentas coordinadas, y que N aportes buenos no garantizan la conducta posterior.

## D-14. Autenticación con Google primero

- Estado: aceptada con ajuste
- Decisión: Firebase Auth con Google. La cuenta se crea al iniciar sesión y el alias público se pide antes del primer aporte (D-22); nunca se publican el nombre ni la foto de Google. Si más adelante llega Discord, se vincula a la misma cuenta (mismo UID, nivel y progreso) mediante tokens personalizados.
- Implementación (9 dic 2026), para que Codex la revise:
  - Ventana emergente (`signInWithPopup`), no redirección. La redirección en un dominio propio necesita servir `/__/auth/` desde el mismo sitio, porque Safari y Chrome bloquean el almacenamiento de terceros, y registrar cada dominio en Google Cloud. La ventana emergente funciona sin eso. Riesgo: un navegador que bloquea ventanas emergentes; el sitio lo explica y pide permitirlas.
  - La ventana tiene que abrirse dentro del toque. Por eso el SDK se descarga al abrir el diálogo de la cuenta, y "Continuar con Google" se habilita cuando ya está listo. Quien no abre la cuenta no lo descarga (28 KB comprimidos).
  - `usuarios/{uid}` guarda solo `rol`, `alias` y `creado`. El correo vive en Firebase Auth y solo lo ve su dueño, en el diálogo de la cuenta.
  - La configuración web no es secreta; la protegen los dominios autorizados de cada proyecto. Las vistas previas de los PR no pueden iniciar sesión (los dominios autorizados no admiten comodines); se prueba en `stg.leonidario.app`.
- Cambio del 10 dic 2026 (revisión Codex 09): en Chrome para Android la ventana de Google terminó en "missing initial state" (sessionStorage de firebaseapp.com). La afirmación de arriba de que la ventana emergente funciona sin servir `/__/auth/` desde el mismo sitio era demasiado categórica. Ahora, en `leonidario.app` y `stg.leonidario.app`, `authDomain` es el propio host y `/__/auth/*` se reenvía a firebaseapp.com (`src/server/auth-proxy.ts`, ruta `src/pages/[prefijo]/auth/[...ruta].ts`), con las URI de redirección registradas en cada cliente OAuth. Las vistas previas y localhost siguen con firebaseapp.com. El incidente se cierra solo con la prueba en el Chrome de Android de Paul; si falla, se compara con `signInWithRedirect` y `getRedirectResult()`.
- `usuarios/{uid}` guarda además `aceptaciones.<versión>`: la fecha del servidor en que se aceptó cada versión de los términos (D-16).
- Historial: 5 dic 2026, aceptada en la revisión 01 con el ajuste del alias. Codex confirmó que Discord no es un proveedor nativo de Firebase Auth. 9 dic 2026, implementada con ventana emergente. 10 dic 2026, proxy de `/__/auth/` en el dominio propio (revisión 09).

## D-15. Búsqueda en el navegador

- Estado: aceptada con ajuste
- Decisión: búsqueda local sobre título, categoría, región y alias del punto, ignorando acentos y mayúsculas. Se empieza sin librería; MiniSearch u otra se agrega solo si la medición de la Etapa 2 lo justifica.
- Historial: 5 dic 2026, aceptada en la revisión 01 con el ajuste de Codex: delimitar los campos y medir antes de sumar una librería.

## D-16. Licencias y textos legales

- Estado: propuesta; país y audiencia definidos
- Definido el 5 dic 2026: el sitio se publica desde Chile y apunta a hispanohablantes, con textos en español neutro. Desde el 10 dic 2026 (decisión de Paul) no apunta a España ni a la Unión Europea, y la política no sigue el RGPD. La ley de datos del responsable es la chilena: la Ley 19.628 vigente y, desde el 15 de octubre de 2027, las modificaciones principales de la Ley 21.719 (fecha fijada por la Ley 21.855, publicada el 23 de noviembre de 2026; confirmado en la revisión 02 con el texto consolidado de la BCN).
- Propuesta:
  - Licencias separadas. Código: MIT. Datos de la comunidad: CC BY-SA 4.0, que también cubre el derecho sui generis sobre bases de datos. Datos importados: su licencia de origen con su atribución (gtadb.org usa CC BY 4.0). Íconos: la licencia de cada glifo.
  - Cada aporte guarda qué versión de la licencia aceptó quien lo envió.
  - Borrado de cuenta desde la Etapa 3, aunque sea manual. Se borran los datos personales de la cuenta, los votos y los reportes. Los aportes quedan firmados como "usuario eliminado". Los datos personales escritos dentro de un aporte se quitan a pedido.
  - Edad mínima según el país. España fija 14 años para consentir el tratamiento de datos, y eso no resuelve por sí solo la capacidad para aceptar términos.
  - Aviso visible de sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive, y contacto para reclamos de derechos.
- Datos importados y aportes (revisión 02): los datos CC BY 4.0 pueden convivir con aportes CC BY-SA 4.0. Hay que mantener sus atribuciones y distinguir lo importado de lo aportado; juntar todo en un archivo no vuelve BY-SA lo que es BY. Tampoco convierte el código MIT ni el arte ajeno en material BY-SA.
- Hecho el 9 dic 2026, con tus respuestas:
  - `/privacidad` y `/terminos`, en lenguaje simple. Describen lo que el código hace hoy; cambian con él. Se enlazan desde el diálogo de la cuenta ("Al entrar aceptas…") y desde "Acerca".
  - Responsable: pfranccino, desde Chile. Contacto: paul.ayala023@gmail.com hasta configurar un correo del dominio. Edad mínima para crear cuenta: 14 años; sin cuenta el mapa se usa igual.
  - La política informa responsable, datos, finalidad, base legal, encargados (Google, Vercel, Cloudflare), conservación y derechos con respuesta en 30 días. Hasta el 10 dic 2026 seguía también el RGPD, con el reclamo ante la AEPD; Paul lo quitó porque el sitio es chileno y no apunta a España. Pendiente para el abogado, antes del 15 oct 2027: si la Ley 21.719 exige informar el reclamo ante la Agencia de Protección de Datos Personales.
  - Borrado de cuenta desde el diálogo de la cuenta, inmediato: marca `borrando`, revoca la sesión, borra el usuario de Firebase Auth y después el progreso y `usuarios/{uid}` (`src/server/account-deletion.ts`). Si falla a medias, `npm run finish-deletions` lo completa. Restaurar un respaldo salta los documentos personales de las cuentas que ya no existen en Auth, así una cuenta borrada no vuelve. El progreso guardado en el navegador no se toca: es de ese navegador.
  - Hecho el 10 dic 2026 (revisión Codex 09): casilla obligatoria antes de "Continuar con Google": "Acepto los términos de uso y autorizo el uso de mis datos según la política de privacidad". Va antes de Google porque al elegir la cuenta Firebase ya guarda el correo. La base legal de la cuenta pasa a ser esa autorización (artículo 4 de la Ley 19.628), que se retira borrando la cuenta. La versión aceptada se guarda por cuenta con la fecha del servidor (`src/shared/legal-terms.ts`, `TERMINOS_VERSION`). Una cuenta sin la versión vigente ve la casilla en su diálogo, sin pausar la sincronización. Antes de subir la versión por primera vez hay que hacer la pausa sin perder cambios y el rechazo en `/api/progreso` (codex-09-respuesta, #5 a #7).
  - Términos del 10 dic 2026: procedencia del mapa base según D-23, retiro a pedido, y prohibición de solicitudes que sobrecarguen el sitio o se salten sus límites, sin restringir lo que permiten las licencias CC BY de los datos.
  - Pendiente: revisión de un abogado antes de abrir aportes, y la licencia de los aportes en los términos antes de habilitarlos.
- Historial: 5 dic 2026, revisión 01: falta información. Codex confirmó que CC BY-SA 4.0 cubre los derechos sobre bases de datos, que ODbL no es obligatoria y que no hay una edad única para España y Latinoamérica. 5 dic 2026, revisión 02: confirmada la fecha de la Ley 21.719 y la convivencia de CC BY con CC BY-SA.

## D-17. Nombre y dirección

- Estado: aceptada
- Decisión: el sitio se llama Leonidario y se publica en `leonidario.app`, sin www. `www.leonidario.app` redirige ahí con un 308. `leonidario.vercel.app` no redirige desde Vercel: las publicaciones de los primeros días apuntan ahí y el progreso de cada persona está guardado en el navegador, separado por dirección. La página vieja se lleva el progreso, el tema y la preferencia de misiones en el fragmento de la dirección (`#traer=`, comprimido si el navegador puede), los une en `leonidario.app` sin quitar nada y avisa la mudanza. En la dirección vieja no se borra nada. Las vistas previas de Vercel no se mudan. El título de cada página lleva lo que la gente busca, por ejemplo "Mapa interactivo de GTA 6 en español | Leonidario".
- Comprobado el 5 dic 2026: `leonidario.vercel.app` está libre y una búsqueda web no encontró otros usos del nombre. No se buscó en registros de marcas. Los usuarios en redes se revisan cuando haga falta abrirlas.
- Dominio: comprado el 7 dic 2026 en Vercel, con DNS en Vercel. Cuesta 15 USD al año y vence el 7 dic 2027. Es el único gasto fijo del proyecto hasta ahora.
- Estadísticas: Vercel Web Analytics en el plan Hobby, activado el 7 dic 2026. No usa cookies. Incluye 50.000 eventos al mes y guarda un mes de datos; si se pasa del cupo, deja de contar hasta el mes siguiente. El mapa cambia la dirección con `replaceState` al moverse: comprobado el 7 dic 2026 que eso no cuenta como página vista: cada visita es un evento, así que el cupo equivale a unas 50.000 visitas al mes.
- Riesgo aceptado: el nombre parte de Leonida, un nombre creado por Rockstar. Lo elegiste así para que el sitio se reconozca.
- Descartados: Radar Leonida, Atlas de Leonida, Mapa Leonida y Bitácora Leonida, porque ya los usan otros sitios de GTA 6.
- Historial: 5 dic 2026, se agregan criterios y lista corta. 5 dic 2026, aceptada: elegiste Leonidario y publicar en vercel.app en vez de github.io, porque GitHub Pages solo sirve archivos estáticos y el plan necesita un servidor. 5 dic 2026, el prototipo queda publicado en `leonidario.vercel.app` (proyecto `leonidario` en tu cuenta de Vercel, subido desde la línea de comandos, todavía sin conexión al repositorio). 7 dic 2026, cambiada: compraste `leonidario.app` y elegiste la versión sin www como dirección principal, con la mudanza desde vercel.app descrita arriba. 7 dic 2026, el repositorio queda conectado a Vercel: cada push a `main` publica en producción, con la carpeta del proyecto en `diseno/prototipo`. Desde ahí se publica con push y no con la línea de comandos. Como Vercel no corre scripts para un sitio estático, `versionar.py` se corre antes del commit y su salida (`index.html`, `version.json` y la copia de los datos con su huella) va en el commit.

## D-18. Datos semilla

- Estado: cambiada en la revisión 02
- Decisión: la semilla combina datos con licencia compatible y datos propios.
  - Importable: los landmarks de GTA VI de gtadb.org (CC BY 4.0), obtenidos con `git` desde su repositorio, como ellos piden, y no desde su sitio en vivo. Atribución: "GTA VI Landmarks Data (CC BY 4.0), https://map.gtadb.org". Qué tan útiles son para el mapa se evalúa en la Etapa 0.
  - No importable: los datos de GTA Town, que usan una licencia propia que prohíbe republicarlos como conjunto.
  - Toda importación registra fuente, licencia, fecha e identificador de origen. Se puede repetir sin duplicar puntos ni pisar las correcciones hechas en Leonidario.
  - Lo que no venga de una fuente abierta lo cargas tú. El alcance útil para el lanzamiento se define en la Etapa 0 (por ejemplo, una región completa en ciertas categorías).
- Hecho en el prototipo (5 dic 2026): se importaron 9.471 puntos. Vienen de Open GTA 6 Map (CC BY 4.0), gtadb.org (CC BY 4.0), Leonida Secrets (CC BY 4.0) y gta6map (dominio público). Cada punto guarda su fuente y su id de origen. Se descartaron tres fuentes, por coordenadas esquemáticas, por precisión de región o por no traer coordenadas, y los 3.215 lugares sin nombre de gtadb. El detalle y los comandos están en `docs/fuentes-de-datos.md`.
- Arreglado tras la revisión 02 (5 dic 2026):
  - El importador guarda alias: cuando descarta un lugar por ser el mismo que otro, el id descartado apunta al que quedó (358 alias, incluidos `L348 → fence-007` y `L2413 → ammu-nation-023`). Un enlace o un progreso con el id viejo lleva al punto correcto.
  - El prototipo ya no borra del progreso los ids que no están en los datos actuales: no los cuenta, pero los conserva por si vuelven.
- Cambio de la revisión 02 para la Etapa 2: un registro de identidad propio de Leonidario. Conservar los ids de origen no basta: un punto puede cambiar de identidad sin que ninguna fuente renombre nada, por ejemplo si una ubicación nueva absorbe por nombre y distancia a un lugar ya publicado. El registro guarda:
  - Por cada entidad: sus referencias de origen (fuente, id, revisión del repositorio), alias y redirecciones de fusiones.
  - Los puntos retirados, para que un progreso o un enlace viejo siga teniendo sentido.
  - Las correcciones de Leonidario, separadas de lo importado, para que una actualización no las pise.
  Cada actualización produce una comparación revisable: altas, cambios, retiradas y fusiones. Además:
  - Las coincidencias por nombre y distancia no prueban identidad. Hay 40 pares de la misma categoría en coordenadas idénticas (por ejemplo, máquinas de arcade distintas), así que nada se fusiona solo por posición.
  - La exclusión de gta6map debe comparar contra lo que quedó, no contra todo gtadb.
  - Se conservan las URLs de evidencia de cada fuente (`source_urls`) y su nivel de confianza.
  - Los 31 puntos sin verificar no prueban que los demás estén verificados en el juego.
  - Las condiciones (horario, avance de la historia) y los spoilers se clasifican al importar, no después. Primer paso hecho el 5 dic 2026: el importador marca como contenido de misiones los 97 puntos cuyo nombre, tipo o nota menciona misiones, capítulos o la historia (búsqueda de palabras en inglés). El sitio los oculta por defecto y se muestran con el interruptor "Misiones". Falta revisarlos a mano y separar los spoilers de historia de las simples condiciones de aparición.
  - El archivo de datos pesa 1,23 MB, más que el presupuesto de 1 MB de D-08: hay que separar textos y metadatos del resumen que se carga primero.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex señaló que prohibir toda reutilización era demasiado amplio, porque una licencia válida la permite. Revisando a GTA Town apareció gtadb.org, que publica datos abiertos. 5 dic 2026, importadas cuatro fuentes abiertas al prototipo. 5 dic 2026, cambiada en la revisión 02: se suma el registro de identidad, y se arreglan los alias y el progreso del prototipo.

## D-19. Sin imágenes de usuarios al inicio

- Estado: aceptada con ajuste
- Decisión: los aportes son texto y posición, con campos que ayudan a verificar sin capturas: tipo de ubicación (fija, o condicionada por misión, horario o versión del juego), condiciones, plataforma si cambia algo, versión del juego e instrucciones para encontrarlo. Se acepta un enlace opcional como evidencia; el servidor no lo descarga ni lo incrusta. El tipo de ubicación evita que un "No está" castigue un punto correcto que solo aparece en ciertas condiciones.
- Dato corregido: Cloud Storage for Firebase exige el plan Blaze para buckets nuevos y también para mantener el acceso a los existentes.
- Historial: 5 dic 2026, aceptada en la revisión 01 con los campos que propuso Codex y la distinción entre ubicaciones fijas y condicionadas.

## D-20. Planes y costos

- Estado: cambiada
- Decisión:
  - Vercel Hobby, porque el proyecto es personal y no comercial. Sin donaciones hasta resolver si los términos de Hobby las admiten. Si no las admiten, se presupuesta un plan pago antes de activarlas.
  - Firebase en Spark mientras alcance. Spark corta al llegar a la cuota diaria y nunca factura; en Blaze, los presupuestos solo avisan y no ponen techo. Como las visitas no leen Firestore (D-08), las cuotas de Spark deberían alcanzar por bastante tiempo. Se mide.
  - Respaldos compatibles con Spark: un script exporta Firestore a JSON con el Admin SDK. La imagen maestra, las calibraciones y las capturas se copian fuera de git. La restauración se ensaya antes de cargar datos que costaría rehacer. Hecho el 7 dic 2026 en `leonidario-dev` con `npm run rehearse-backup -- --confirmar leonidario-dev`, corregido después de la revisión Codex 06: el respaldo se lee con enteros de 64 bits, conserva vectores, rechaza clases desconocidas, se valida completo contra la base antes de borrar, se restaura en lotes de hasta 400 documentos y 8 MiB, y la comparación final lee la base en crudo, sin pasar por el formato del respaldo.
  - Ventana de mantenimiento (revisión Codex 06): cada documento se lee por separado, así que un respaldo con escrituras abiertas puede mezclar estados. Desde la Etapa 3, respaldar, restaurar o ensayar se hace con las escrituras cerradas por el interruptor de D-11. El formato guarda fechas, coordenadas, referencias, bytes y subcolecciones; los respaldos quedan en `respaldos/`, fuera de git, y hay que copiarlos fuera del equipo.
  - Antes de abrir aportes (Etapa 3) queda escrito qué hacer en dos casos. Si se acaba la cuota de Spark, se cierran las escrituras con el interruptor de D-11 y la copia pública en la CDN sigue sirviéndose, pero su regeneración y la sincronización del progreso pueden fallar hasta que se renueve la cuota. Si Vercel pausa el proyecto, hay que saber que la pausa puede durar hasta 30 días y no se levanta sola.
  - Cupos de Hobby confirmados por Codex: 100 GB de transferencia, 10 GB de transferencia al origen y un millón de solicitudes a la CDN por mes. Por eso las teselas salen de Vercel (D-05).
- Riesgo de fondo: un sitio sin publicidad que crece termina teniendo costos. Conviene decidir antes de que pase cómo se cubrirían.
- Historial: 5 dic 2026, cambiada en la revisión 01. Codex corrigió que no tener ingresos no basta para Hobby (los términos piden uso personal o no comercial), que los presupuestos de Blaze no limitan el gasto y que una pausa de Vercel puede durar hasta 30 días. Por eso se vuelve a Spark y se adelantan los respaldos.

## D-21. Zonas

- Estado: propuesta; Codex la sostiene; pendiente de ti
- Decisión: seis zonas, una página del álbum cada una: Vice City, Leonida Keys, Grassrivers, Mount Kalaga, Ambrosia y Port Gellhorn. Sus límites siguen los condados del póster: Lummox para Mount Kalaga, Kelly para Port Gellhorn, Leonard para Ambrosia, Vice-Dale para Vice City y Mariana para Grassrivers. Leonida Keys son las islas del sur. Los polígonos están trazados a mano en `design/tools/zonas.json` y son aproximados.
- Por qué a mano: ninguna fuente abierta trae límites. Las regiones de GTA6Maps y de Open GTA 6 Map, usadas como etiquetas, dejaban a Leonida Keys cubriendo todo el oeste del mapa.
- Casos dudosos: Hamlet queda en Grassrivers por estar al oeste de la ruta 35, y Capri en Port Gellhorn. Si el juego define otros límites, se corrigen los polígonos y se corre de nuevo el importador. Los ids no cambian, así que el progreso se conserva.
- Ajuste de la revisión 02: el visor usaba una rejilla para saber qué zona estás mirando, y 52 puntos tenían una zona en los datos y otra en la rejilla. Ahora el visor usa los mismos polígonos y la misma prueba que el importador, incluida la regla para un punto sobre un borde; comprobado en los 9.471 puntos, sin diferencias. Cambiar un límite conserva el progreso, pero cambia páginas, numeración y porcentajes: cada cambio de límite se anota aquí.
- Historial: 5 dic 2026, propuesta al importar los datos abiertos. 5 dic 2026, revisión 02: se sostiene como división editorial aproximada, no como límite oficial; se unificó la prueba de zona.

## D-22. Progreso guardado en la cuenta

- Estado: aceptada el 9 dic 2026 ("hagamos el guardado"). Implementada en `develop` y publicada en `stg.leonidario.app`; pasa a producción junto con el inicio de sesión, después de la revisión de Codex.
- Decisión de producto:
  - El progreso se guarda en la cuenta desde el inicio de la Etapa 3, antes de los aportes. No hay exportación ni importación a archivo: lo descartaste el 6 dic 2026 porque el respaldo debe ser la cuenta.
  - La cuenta recupera los cambios que el servidor confirmó. Los que todavía no llegaron al servidor dependen del navegador, y el sitio muestra cuántos hay pendientes.
  - Sin cuenta, el progreso sigue en `localStorage`, con un aviso de que vive en ese navegador.
  - Conflictos: si dos dispositivos cambiaron la misma lámina sin verse, el servidor conserva su estado y el sitio le pregunta a la persona si la deja pegada o la quita. Cerrar el aviso conserva el estado del servidor. Propuesta tuya del 6 dic 2026; Codex retiró su postura de que ganara quitar.
  - La cuenta se crea al iniciar sesión. El alias público se exige para aportar, no para guardar progreso (cambia D-14).
  - Las sanciones comunitarias no impiden guardar progreso, porque es privado. Hay un bloqueo aparte por abuso de recursos.
- Acceso: se mantiene D-09. El navegador no toca Firestore; usa `GET /api/progreso` (estado completo) y `POST /api/progreso` (lote de cambios), con el token en `Authorization`. La ruta valida propiedad, formato, cantidad y bytes del lote, ids contra el registro histórico de D-18 y frecuencia, y respeta el interruptor de D-11 con una demora de hasta 60 segundos por su caché.
- Protocolo:
  - Por punto, el servidor guarda estado y revisión. Cada operación lleva id, estado deseado, revisión base y época del álbum. Los relojes de los dispositivos no deciden nada.
  - Revisión base igual a la actual: se aplica. Estado pedido igual al actual: se confirma sin subir la revisión. Estados distintos con revisión vieja: conflicto, se pregunta. La elección de la persona vuelve a pasar por la misma comparación.
  - El navegador guarda un solo cambio sin enviar por punto. Un cambio posterior a uno enviado espera detrás, y solo usa como base la revisión que confirmó su propia operación.
  - Cada dispositivo tiene como máximo un lote sin confirmar, con secuencia y contenido fijos. El servidor guarda, en la misma transacción, la última secuencia procesada y su resultado, así que un reintento recibe la misma respuesta y nunca se ejecuta dos veces. Hasta diez dispositivos por cuenta; un número retirado no se reutiliza en la misma época, y un dispositivo retirado descarga el estado antes de resolver sus pendientes.
  - La cola local es propia, separada por UID, y todas las pestañas la modifican dentro de un bloqueo de Web Locks, releyendo el registro local al entrar. Estado, pendientes, lote enviado y conflictos se guardan juntos.
  - Descarga completa al iniciar sesión, al abrir con sesión, al volver al primer plano y al volver la red. Envíos agrupados cada 30 segundos como mínimo, con espera creciente ante fallos, y un intento al ocultar la página que no se da por seguro.
- Migración y reinicio:
  - El progreso anónimo se vincula una sola vez, a la primera cuenta que inicia sesión en ese navegador. El array antiguo aporta pegadas solo donde la cuenta no tiene estado; una ausencia no es una retirada. Una migración sin época no repuebla un álbum reiniciado. La copia local se conserva hasta la confirmación.
  - Alias (D-18): el registro entrega destinos finales; las revisiones de identidades distintas nunca se comparan. Una fusión conserva ambos estados en la cuenta hasta que la persona elige, incluso si se pierde una respuesta, y la elección se aplica sobre la identidad final.
  - Reiniciar el álbum es "reiniciar si la época es E": sube la época una vez y vacía los estados. Lo pendiente de épocas anteriores no se aplica. El bloqueo por abuso y la barrera de borrado sobreviven al reinicio.
- Borrado de cuenta: primero una marca `borrando` que toda transacción de progreso comprueba, después revocar tokens, borrar el usuario de Auth y por último los datos. Sin progreso previo, crear uno exige que `usuarios/{uid}` exista y esté activo. El procedimiento se puede retomar tras un fallo, y la restauración de respaldos excluye los UIDs borrados.
- Formato y costos: el formato físico (JSON legible o binario compacto con versión) se elige al inicio de la Etapa 3, midiendo documentos chicos, medianos y completos con revisiones, dispositivos y resultados guardados. El campo de progreso queda fuera de los índices. Si es binario, el respaldo lo exporta decodificado y la restauración se prueba. Cuotas de Spark confirmadas por Codex: 50.000 lecturas, 20.000 escrituras y 20.000 borrados por día; 1 GiB almacenado; 10 GiB de transferencia al mes; 1 MiB por documento. Cada lectura o transacción trae el documento completo de Firestore a Vercel, así que la transferencia puede ser el techo. No se promete una cantidad de usuarios hasta medirla.
- Pruebas antes de habilitar la sincronización: un módulo puro del protocolo con pruebas de propiedades (un cambio confirmado solo deja de regir por una acción posterior válida, una resolución o un reinicio; un reintento no tiene efecto nuevo; se respeta el orden local; una época vieja no modifica la actual; ninguna cuenta toca el progreso de otra), más pruebas de integración de conflictos, migración, alias, reinicio, varias pestañas, respuestas perdidas, dispositivos retirados y borrado concurrente. La lista completa está en `codex-03-v1.md` (punto 9), `codex-03-v2.md` (punto 9) y `codex-03-respuesta-2.md`.
- Implementación (9 dic 2026), para que Codex la revise:
  - Código: protocolo del servidor en `site/src/domain/progress/sync-protocol.ts`, registro local en `local.ts` (los dos puros), transacción en `servidor.ts`, ruta `src/pages/api/progreso.ts` y orquestación del navegador en `src/viewer/sync/progress-sync.ts`.
  - Formato elegido: JSON compacto. `e` guarda por id un entero `revisión * 2 + estado`; `disp` guarda por llave de dispositivo la última secuencia, su resultado y cuándo se vio. Medido con los ids reales (`npx tsx scripts/measure-progress-size.ts`): chico (50 pegadas) 2,0 KiB; mediano (1.000) 30,9 KiB; completo (9.471, 10 dispositivos) 231,6 KiB; peor caso (revisiones hasta 50 y 10 resultados de 500 operaciones) 419,9 KiB, con el límite en 1.024 KiB. La descarga de un álbum completo pesa 174 KiB, 34 KiB comprimida. El binario queda en reserva: no hace falta para el presupuesto y el JSON se respalda sin traducir (D-20).
  - Cada lectura o transacción trae el documento entero a Vercel. Con álbumes medianos, una visita (una descarga y unos cinco lotes) mueve alrededor de 190 KiB, así que los 10 GiB mensuales de Spark alcanzan para unas 55.000 visitas así. Es una estimación, no una capacidad prometida.
  - Dispositivos: la llave la crea el navegador al azar, así que nunca se reutiliza. El servidor registra una llave desconocida solo si su lote es el primero (secuencia 1); con otra secuencia responde `retirado`. Un dispositivo retirado que reintenta su primer lote vuelve a pasar por la comparación de revisiones, sin aplicar nada en silencio.
  - Alias: el navegador une el id viejo con el actual mediante cambios normales que van en el mismo lote que limpia el viejo, así una respuesta perdida no hace desaparecer ninguna opción. Si el actual fue quitado a propósito, pregunta. Cerrar ese aviso limpia el viejo para no volver a preguntar. Usa los alias del JSON de datos; el registro de identidad de D-18 los reemplazará.
  - Frecuencia: hasta 20 lotes por minuto y cuenta, contados dentro del mismo documento, sin lecturas extra. El interruptor de D-11 (`config/sitio`, `escrituras: false`) se lee con caché de 60 segundos.
  - Los mapas `e`, `disp` y `ritmo` quedan fuera de los índices (`firestore.indexes.json`): con 9.471 ids, indexarlos se acercaría al tope de 40.000 entradas por documento. Desplegado en `leonidario-dev`; falta `leonidario-prod`.
  - Pruebas: 15 casos fijos (uno por cada prueba exigida en la ronda 03) y 60 secuencias al azar con tres teléfonos, respuestas perdidas, reintentos, descargas, conflictos y reinicios. En cada paso se comprueba que la revisión de cada punto es exactamente la cantidad de cambios aplicados y que el estado es el del último; al final, que todos los teléfonos coinciden con la cuenta. Además: la transacción contra el emulador (cuenta inexistente o borrándose, reintento sin escritura, concurrencia, época vieja, dispositivo retirado, frecuencia, interruptor) y la orquestación del navegador con una red falsa.
  - Probado por ti en `stg` el 9 dic 2026, con dos dispositivos y con el borrado de cuenta.
  - Revisión de Claude del 9 dic 2026, antes de pasar a producción. Dos correcciones:
    1. Un reintento del primer lote de un dispositivo que el servidor retiró mientras tanto se tomaba como dispositivo nuevo. No se aplicaba dos veces (las revisiones lo impedían), pero podía recibir otra respuesta, contra lo acordado en la ronda 03. Ahora el servidor recuerda las llaves retiradas de la época (hasta 50, con su última secuencia, en `retirados`) y les responde `retirado`; el navegador descarga y pregunta lo que difiera. Lo encontró la simulación al azar con 12 teléfonos, agregada en esta revisión porque con 3 nunca se pasaba del máximo de 10 dispositivos. Queda un resto acotado: una llave retirada hace más de 50 retiros vuelve a evaluarse, sin aplicarse dos veces.
    2. Quien cerraba sesión, marcaba láminas y volvía a entrar con la misma cuenta las perdía: el navegador ya estaba vinculado, no se subían, y la descarga las tapaba. Ahora la misma cuenta recibe esas láminas con la regla de la primera subida (solo donde la cuenta no tiene estado y nunca sobre un álbum reiniciado). Otra cuenta en el mismo navegador sigue sin recibirlas.
  - Sigue pendiente la revisión de Codex; esta revisión no la reemplaza.
- Historial: 6 dic 2026, propuesta con escritura directa desde el navegador y fechas del teléfono. Ese mismo día, en el debate de tres vueltas con Codex, cambió a rutas del servidor, revisiones por punto, secuencias por dispositivo, épocas, barrera de borrado y consulta a la persona en los conflictos.

## D-23. Mapa propio con detalle de edificios

- Estado: cambiada el 8 dic 2026 en la revisión Codex 07 (`docs/revisiones/codex-07.md`, respuesta en `codex-07-respuesta.md`). Pediste un mapa nuestro, que podamos alojar, con detalle suficiente para ubicar un punto muy específico y saber si ahí hay un edificio.
- Lo que hay hoy (investigado el 8 dic 2026):
  - **Teselas de Open GTA 6 Map** (D-02, en uso): se ven bien, pero su suelo sale de una grilla de 1 px por metro; un edificio chico es una mancha.
  - **Vectores de Open GTA 6 Map** (`surface.json`, `roads.json`): probados el 8 dic con `draw_own_map.py`. Solo 2.634 edificios para toda Leonida y sectores de tierra que faltan. Lo viste y quedó lejos de la realidad.
  - **State of Leonida GIS** (`github.com/wpenistone/leonida_gis`): sin licencia, así que no se puede reutilizar. Documenta un SVG fuente con 2.152 edificios, pero el repositorio ya no trae la capa de edificios.
  - **Leonida Online Map** (`github.com/enkerewpo/leonida-online-map`): sus datos son CC BY-NC-SA 4.0 (no comercial, compartir igual), limitados a sus contribuciones. No trae edificios: solo lugares y calles con nombre.
  - **Teselas "day" de gtadb.org** (`github.com/rolux/gtadb.org`, `maps/tiles/6/day`, agregadas el 19 nov 2026): el mapa oficial de Rockstar cortado en teselas de 256 px, zoom 0 a 6, a 2 px por metro en el zoom 6 (19.900 teselas, 50 MB en el zoom 6). Cada edificio tiene su forma, con techo y borde; se ven carriles, rotondas, muelles, vías de tren y el relieve. gtadb publica sus archivos con CC BY 4.0 (`LICENSE-DATA`), pero el dibujo es de Rockstar. Usan el mismo marco que Open GTA 6 Map (1024 px para todo el mapa en el zoom 0, coordenadas del juego de −16384 a 16384), así que calzan con la calibración que ya usamos.
  - No encontramos una fuente con detalle de edificios y licencia usable que no derive del mapa de Rockstar. Trazar nosotros los edificios de toda Leonida a mano llevaría meses.
- Decidido tras la ronda 07, en este orden:
  1. **Etapa A, hecha el 8 dic 2026:** servir las teselas "day" tal cual, alojadas por nosotros. Se procesa una instantánea cerrada de gtadb (commit `a361c4dc5552a7946f305715b2bea71b09895929`, con inventario y huellas). Cada 4 × 4 teselas de 256 px se juntan en una imagen de 1024 px, sin cambiar escala ni posición (con recompresión WebP): unas 1.674 imágenes, que caben en Workers Static Assets junto a lo ya publicado. Ruta nueva `/v4/`. El visor guarda un inventario de las imágenes que existen: lo que no está es mar y no se pide; una imagen que falla se avisa y se puede reintentar. Máximo nativo 6 (2 px por metro); se acerca hasta 7 ampliando. Créditos a gtadb.org (CC BY 4.0) aclarando que el dibujo es el mapa oficial de Rockstar. Resultado: `design/tools/group_gtadb_tiles.py` generó 1.674 imágenes WebP de calidad 90 (43.917.004 bytes, 26,2 KB de media) desde 26.621 teselas de origen. El formato se eligió con 40 imágenes densas del centro de Vice City: WebP 90 pesó 63 KB por imagen, contra 101 KB del JPEG 92 y 377 KB del WebP sin pérdida. Tema oscuro: un filtro CSS sobre las teselas (gtadb no tiene versión de noche); el color del mar de ese tema se midió en el navegador con el mismo filtro.
  2. **Pruebas de la etapa A:**
     - Hecha el 8 dic 2026: 24 puntos al azar de categorías que deberían estar en edificios (tiendas, hoteles, bancos, helipuertos, comida, edificios), 4 por zona, marcados sobre las teselas "day" del zoom 6. Resultado: 19 correspondencias compatibles (sobre su edificio o junto a él donde corresponde, como un cajero junto a la fachada); 3 objetos de área (nombres de zona o de río), que no validan edificios; 2 casos sin resolver (un cargador en el bosque y un lugar sin nombre en un cerro). No se observó un desfase sistemático evidente. Son tres cosas distintas: el control algebraico (la importación y el visor aplican transformaciones inversas, `codex-07-respuesta.md`, punto 3), la precisión de cada dato y la correspondencia con el juego; esta última necesita la tabla de controles de D-07, que sigue pendiente.
     - Fidelidad, medida el 8 dic 2026 sobre las 1.674 imágenes locales (las publicadas son idénticas en una muestra de 8): cada una comparada con el mosaico rearmado desde las teselas originales de gtadb, solo en los píxeles que vienen de una tesela (1.744.633.856; sin el relleno de mar). Por píxel, d = máximo(|ΔR|, |ΔG|, |ΔB|): media 1,16 de 255 (la peor imagen, 2,9); el 99 % de los píxeles con d ≤ 6; 0,029 % con d > 10 y 0,0002 % con d > 20. La media de |Δ| sobre los tres canales es 0,56. Codex reprodujo las cifras (revisión 08). El agrupado conserva la escala y la posición de las teselas originales; la exportación agrega recompresión WebP con pérdida. La diferencia global de color es chica según estas métricas, pero esta medición no certifica que cada edificio o borde fino se vea igual: falta revisar a ojo recortes con casas chicas, separaciones estrechas y poco contraste, también en oscuro y ampliados. El medidor está en `design/tools/stage_b/measure_tile_fidelity.py`. Lo que no es el original: el relleno de mar donde gtadb no tiene tesela (su mismo color), los nombres de barrios (posición aproximada), los pines (datos de comunidad), el filtro del tema oscuro (cambia colores, no formas) y el zoom 7 (amplía el 6). No se comprobó que "day" sea idéntico al mapa del juego: no tenemos el original de Rockstar para comparar.
     - Pendiente: memoria, carga y cambio de tema en teléfonos reales (los mide Paul). El 8 dic Paul vio en el celular (Chrome en iPhone) el aviso de imágenes fallidas sin partes rayadas; no se reprodujo en WebKit simulado. Arreglo en el PR #4: se ignoran errores de imágenes que ya no están en el mapa, cada imagen se reintenta dos veces antes de avisar y el aviso dice qué imagen falló y qué respondió el servidor.
  3. **Etapa B, estilo propio:** la clasificación de abajo, solo si pasa un ensayo anotado a mano, separado de las muestras de ajuste, medido por objeto, con umbrales fijados antes. Si pasa, reemplaza a A con el mismo empaquetado; si exige excepciones por barrio, se descarta.
- Etapa B pausada por Paul el 8 dic 2026: primero prueba cómo rinde la etapa A. Si se retoma, rige el protocolo con los cambios de la revisión Codex 08 (`codex-08-respuesta.md`), que Paul había aceptado ese día antes de pausar.
- Ensayo de la etapa B: la revisión Codex 08 aprueba solo un piloto acotado, con cambios, y mantiene A como mapa vigente. El protocolo de abajo es la versión que revisó Codex (8 dic 2026):
  - **Conjunto de prueba:** 48 teselas del zoom 6 (128 × 128 m cada una). 36 al azar, 6 por zona, con la semilla 20261208, entre las teselas con tierra. 12 elegidas por tipo, 2 de cada uno: casas chicas, edificios contiguos, patios interiores, industria, muelles y cruces a distinto nivel; se recorren candidatas al azar con la misma semilla y se toma la primera que muestre el tipo. Quedan fuera las teselas usadas para ajustar las reglas: las 40 de la muestra variada y el mosaico del centro de Vice City (columnas 118 a 129, filas 114 a 125 del zoom 6). La lista se guarda antes de correr el clasificador sobre ella.
  - **Qué se cuenta:** edificios del original de 4 m² o más (16 px del zoom 6). Por cada uno: si aparece en el dibujo propio, si salió fusionado con otro o partido en dos. Aparte, los edificios que el dibujo inventa.
  - **Quién anota:** Claude numera cada edificio sobre el original y anota el resultado, y Paul revisa 12 de las 48 teselas, elegidas al azar después de anotar, en una página con el original y el dibujo lado a lado. Si en esas 12 la cuenta de Paul difiere de la de Claude en más del 10 %, el ensayo no vale y se anota de nuevo.
  - **Umbrales para aprobar**, todos a la vez: edificios detectados ≥ 97 %; edificios inventados ≤ 1 % de los dibujados; fusionados ≤ 3 %; partidos ≤ 2 %; ninguna superficie de más de 100 m² con la clase cambiada (agua por tierra, calle por edificio); en los edificios detectados, el 95 % del borde dibujado a 1 m o menos del borde oscuro que el original dibuja alrededor de cada edificio; el mismo sector procesado entero y dividido en bloques da exactamente las mismas clases. Los mismos parámetros para toda Leonida, sin excepciones por barrio.
  - **Se evalúa la salida final:** el WebP en estilo claro y oscuro de las 48 teselas, no solo la máscara de clases.
  - **Si no pasa:** la etapa B se descarta en esta forma. Otro método necesitaría un ensayo nuevo con otras teselas.
- Propuesta original de la etapa B (se conserva): un mapa nuestro dibujado desde la clasificación de las teselas "day".
  1. **Copia de la fuente** con `git sparse-checkout` del repositorio de gtadb (piden no bajar de su sitio en vivo), con huella de cada archivo en `map/FUENTES.md`.
  2. **Clasificación** de cada píxel en unas 10 clases: agua profunda, agua baja, suelo verde, campo abierto, suelo urbano, arena, calle, autopista, vía de tren y edificio. El color decide la mayoría; los pares parecidos (arena y autopista, edificio y vía de tren) se separan por forma: las vías son líneas finas y largas, las autopistas llevan rayas de carril. Limpieza morfológica para quitar el ruido de compresión JPEG.
  3. **Dibujo propio** por tesela, mirando sus vecinas para que los bordes empalmen: los bordes de cada clase se suavizan y se dibujan al cuádruple (1024 px por tesela del zoom 6), con colores, bordes de edificio, sombra leve y orilla nuestros. Dos estilos desde las mismas clases: claro y oscuro. El relieve del suelo verde se conserva como una textura suave.
  4. **Pirámide**: los zooms 0 a 5 se arman reduciendo el 6, y se agrupan como en la etapa A. El zoom 7 se descartó en la ronda 07: solo amplía 2 px por metro, no agrega información.
  5. **Visor**: mismo sistema de coordenadas que hoy (D-02). Los puntos no se mueven.
- Alternativas:
  - A. **Servir las teselas "day" tal cual**, copiadas a Cloudflare. Es lo más rápido y tiene todo el detalle, pero no es un mapa nuestro: es el de Rockstar con otro nombre. Su máximo nativo es el zoom 6; el visor permite acercarse hasta el 7 ampliando.
  - B. **Recolorear sin clasificar** (una tabla de colores de su paleta a la nuestra). Conserva cada detalle, pero arrastra las manchas del JPEG y el resultado sigue pareciéndose mucho al original.
  - C. **Vectorizar todo** (edificios como polígonos, calles como líneas). Permite cambiar el estilo sin volver a procesar y dibujar en el navegador, pero hereda los errores del clasificador y no trae nombres ni direcciones: buscar edificios necesitaría otros datos. Se reabre cuando una función concreta necesite los polígonos.
- Riesgo: el mapa resultante deriva de cerca del mapa oficial de Rockstar. Es el mismo tipo de riesgo que el póster y que las teselas de Open GTA 6 Map (D-02), que ya aceptaste; valen las mismas consecuencias (no monetizar con el material de Rockstar, retirar si lo piden). La diferencia con la alternativa A es de forma, no de fondo: el dibujo es nuestro, la geometría no.
- Costo: la copia local tiene 31.022 teselas "day" (24.479 dentro de los límites del mapa, 18.170 de ellas en el zoom 6). Sin agrupar, dos estilos con zoom 7 serían unos 194.000 archivos (cálculo de Codex), muy por encima de los 20.000 por versión del plan gratis de Workers; PMTiles no sirve ahí porque Workers Static Assets no responde por rangos. Agrupadas 4 × 4 son unas 1.674 imágenes por estilo.
- Para refutar:
  1. ¿Hay una fuente con detalle de edificios y licencia usable que no derive del mapa de Rockstar?
  2. ¿La clasificación por color y forma alcanza la calidad pedida, o el JPEG y los colores cercanos la arruinan? ¿Cómo se mide antes de procesar todo?
  3. ¿Conviene la propuesta frente a servir "day" tal cual (A), si el riesgo legal es el mismo?
  4. ¿El zoom 7 agrega detalle real o solo estira 2 px por metro?
  5. ¿Cómo se sirven 100.000 teselas con el tope de 20.000 archivos de Workers sin perder la caché de un año?
  6. ¿Qué pasa si gtadb retira o cambia las teselas "day"?
- Historial: 8 dic 2026, propuesta (clasificar y redibujar). Ese día, revisión Codex 07: la clasificación puede inventar edificios y hay que medirla por objeto; el recuento de archivos estaba corto y PMTiles no sirve en Workers Static Assets; servir "day" tal cual gana por mantenimiento; el zoom 7 no agrega información; una tesela que falla parece mar. Cambiada: primero la etapa A, agrupando 4 × 4; el estilo propio queda como etapa B, condicionado a un ensayo. 8 dic 2026, revisión Codex 08: aprueba solo un piloto con cambios (referencia anotada por Paul sin ver B, emparejamiento uno a uno, contorno en los dos sentidos, resultados aleatorios y difíciles por separado, puertas de utilidad y mantenimiento, cadena de B corregida antes de medir) y corrige la redacción de la fidelidad de A. Si se hace B, lo decide Paul. Ese día Paul pausó la etapa B para probar primero cómo rinde la A.

## D-24. Multilenguaje

- Estado: etapas 1 y 2 implementadas el 21 dic 2026. Paul pidió hacer la traducción y que Codex revise el resultado en hasta dos vueltas, en vez de revisar la decisión antes del código. La etapa 3 (notas en español) quedó armada el 22 dic 2026: Paul eligió Claude Haiku 5.5 por API y revisó primero una prueba de 50 notas.
- Lo que hay hoy (medido el 21 dic 2026):
  - La interfaz está en español: unos 300 a 400 textos repartidos en 26 archivos TypeScript del visor y en `ViewerPage.astro`, más los nombres de las 57 categorías y los 139 tipos, que traduce el importador (`SPANISH_TYPE`).
  - El contenido de los puntos viene de las fuentes en inglés: 12.965 nombres y 6.438 descripciones. Hoy quien lee en español ya los ve en inglés.
  - Las páginas legales (`/terminos`, `/privacidad`) suman unas 1.500 palabras; `/licencias`, unas 130.
  - `<html lang="es">` fijo; Astro no tiene configurado `i18n`.
- Decidido por Paul el 21 dic 2026:
  1. **Idiomas:** español e inglés. El español sigue siendo el idioma principal.
  2. **Direcciones:** el español queda como hoy (`/vice-city`), sin romper ningún enlace; el inglés lleva el prefijo `/en` (`/en/vice-city`, `/en/terms`…). Cada página declara su par con `hreflang` y el sitemap lista las dos. No se redirige según el idioma del navegador (los buscadores y los enlaces compartidos verían otra página); un selector en la cabecera cambia de idioma y se recuerda en el navegador.
  3. **Descripciones de los puntos en español:** se traducen automáticamente en el importador, también las de las cartas y las que explican cómo llegar ("Inside the back room of the gas station…"). Paul pidió el 21 dic 2026 que nada quede en inglés en la versión en español sin una razón.
     - **Nombres de los puntos:** el nombre propio no se traduce (es el del juego), pero sí sus partes genéricas, con reglas en el importador: "America's Next Top Hooker card: Boris (Bronze)" pasa a "Carta America's Next Top Hooker: Boris (Bronce)", y lo mismo con las rarezas (Standard, Bronze, Silver, Gold) y otras palabras sueltas que se repitan.
     - **Direcciones reales** (el equivalente en Florida de 1.137 puntos, "6365 Collins Ave, Miami Beach, FL"): quedan como vienen, decidido por Paul el 21 dic 2026. Así hacen los mapas con las direcciones de otro país, y traducidas costaría más encontrarlas.
  4. **Páginas legales en inglés:** traducidas, con un aviso de que la versión en español prevalece si difieren.
- Cómo se haría, en etapas que se publican por separado:
  1. **Base e interfaz en inglés:** rutas `/en` con el `i18n` de Astro; los textos de la interfaz salen de un diccionario por idioma (`es`, `en`) en vez de estar escritos en cada archivo; categorías y tipos con nombre en los dos idiomas (en inglés, el tipo original de la fuente); el visor lee el idioma de la página. El progreso guardado (`leonidario:*`, Firestore) es el mismo en los dos idiomas: las claves no cambian.
  2. **Páginas legales y de licencias en inglés**, con el aviso de que prevalece el español.
  3. **Descripciones traducidas al español:** el importador manda a traducir solo los textos nuevos o cambiados y guarda cada traducción en un archivo del repositorio, por huella del texto en inglés (`map/traducciones/es.json`). Así una actualización de las fuentes traduce solo lo que cambió, y una traducción mala se corrige a mano en ese archivo y no se pisa. La ficha avisa "Traducción automática" y deja ver el original. El servicio (un modelo de IA por API, por ejemplo Claude Haiku, o una API de traducción) y su costo se fijan antes de la primera corrida [verificar], con una prueba sobre 50 descripciones que revisas tú.
- Alternativas:
  - A. **Un solo dominio sin prefijo y un botón de idioma.** Más simple, pero los buscadores ven un solo idioma y un enlace compartido no dice en qué idioma abre.
  - B. **Detectar el idioma del navegador y redirigir.** Cómodo para quien llega, pero confunde a los buscadores y a quien comparte un enlace; se descarta en favor del selector.
  - C. **Dejar las descripciones en inglés también en español.** Cero costo y cero mantenimiento; lo descartaste porque quien lee en español debería entender la descripción.
  - D. **Traducir en el navegador al vuelo.** Sin costo de importación, pero depende de un servicio externo en cada visita, es más lento y expone las búsquedas a un tercero.
- Riesgos y costos:
  - Cada texto nuevo de la interfaz hay que escribirlo en los dos idiomas; una prueba falla si falta una clave en alguno.
  - El archivo de datos crece por las descripciones en español (las descripciones en inglés ocupan 0,47 MB del JSON; en español serían algo más, si viajan en el mismo archivo). Antes de decidir si va en el mismo archivo o en uno por idioma, se mide (memoria "rendimiento sin comprimir": no recomprimir hasta un benchmark).
  - Una traducción automática puede equivocar un nombre del juego o una instrucción. El aviso en la ficha y el archivo de correcciones lo acotan.
  - Las páginas legales en inglés son una traducción; vale lo ya anotado en D-16: revisarlas con un abogado antes de abrir aportes de la comunidad.
- Para refutar:
  1. ¿El prefijo `/en` con el español sin prefijo deja bien parados a los buscadores, o conviene `/es` explícito?
  2. ¿Hace falta recordar el idioma elegido, o basta con la dirección?
  3. ¿Las descripciones en español van en el mismo JSON (más peso para quien lee en inglés) o en un archivo por idioma?
  4. ¿Qué servicio traduce mejor nombres y jerga del juego por menos costo, y cómo se mide la calidad antes de traducir las 6.438?
  5. ¿Qué pasa con una descripción que la fuente corrige: se retraduce sola y se pierde una corrección manual?
  6. ¿Las reglas para las partes genéricas de los nombres ("card", rarezas) cubren los casos sin traducir mal un nombre propio que contenga esas palabras?
  7. ¿Los textos legales traducidos con "prevalece el español" bastan para el inglés?
- Lo implementado (21 dic 2026):
  - `site/src/i18n/`: `locale.ts` (idiomas, prefijo `/en`, direcciones de las páginas legales en cada idioma), `es.ts` (los textos de la interfaz, sacados del código tal cual) y `en.ts` (las mismas claves; TypeScript falla si falta una). El visor lee el idioma de `<html lang>` (`site/src/viewer/core/i18n.ts`).
  - Páginas: `/en`, `/en/<zona>`, `/en/terms`, `/en/privacy` y `/en/licenses`, con `hreflang`, `og:locale` y el sitemap con los dos idiomas. El enlace "English"/"Español" de la cabecera lleva a la misma página en el otro idioma, con el punto o la categoría abiertos.
  - Datos: el importador escribe `nombreEn` en grupos y categorías (`taxonomia.json`), `tiposEn` (el tipo original de la fuente, o una tabla para los tipos propios) y `usoEn` en las fuentes. El visor en inglés los usa; en español, nada cambia.
  - Los mensajes internos de error y los del servidor siguen en español: no los ve quien usa el sitio.
- Etapa 3, armada el 22 dic 2026:
  - `design/tools/translate_texts.py <idioma>` parte cada nota en piezas. Las etiquetas de los campos fijos ("Security:", "Take value:"…) y los valores repetidos ("High", "Teller", "$15,000", "Chapter 2") se traducen por regla; el texto libre lo traduce Claude Haiku 5.5, con una guía de estilo por idioma (español latino neutro, de tú, nombres propios del juego en inglés).
  - Caché en `map/traducciones/<idioma>.json`, por un hash de la pieza en inglés: cada pieza se paga una sola vez y una actualización de datos solo manda lo nuevo. Una corrección a mano lleva `"origin": "manual"` y no se pisa.
  - Sale `site/src/data/textos-<idioma>.json`, índice por índice con `textos-en.json` y con la huella de los textos en inglés de los que salió; una prueba unitaria falla si quedó viejo. Solo la versión en español lo descarga: la inglesa no paga ese peso.
  - Desde el 23 dic 2026 las notas en inglés están en `textos-en.json`, fuera de `leonida.json` (D-08). La página en español pide primero las suyas y después las originales, para "Ver el original" y para las notas sin traducir.
  - Error corregido el 23 dic 2026: el caché solo guardaba las 40 piezas del primer pedido de cada corrida, así que la corrida de `sources-watch.yml` del 23 dic volvió a pagar las notas ya traducidas el 22 (US$0,25). El caché se rearmó desde las notas publicadas, sin usar la API: tiene las 6.509 piezas y produce el mismo `textos-es.json`, byte por byte.
  - La ficha dice "traducida automáticamente del inglés" y guarda el original a un toque. Los campos fijos se muestran uno por línea en los dos idiomas (antes quedaban pegados: "…tinta.; Security: High").
  - Sin clave de API, el script reconstruye la salida desde el caché y dice cuánto falta y cuánto costaría. Con `--translate` traduce lo que falta (unas 6.350 piezas, estimado en US$0,17 la primera vez).
  - Falta: las partes genéricas de los nombres de las cartas ("card", rarezas), que van por regla en otro paso.
  - Para sumar otro idioma: una entrada en `LANGUAGES` del script, su diccionario en `site/src/i18n` y su URL en `NOTE_TEXTS_URL` (`data/note-texts.ts`).
- Historial: 21 dic 2026, propuesta con las respuestas de Paul (inglés, prefijo `/en`, descripciones traducidas automáticamente, legales traducidas con prevalencia del español). Ese día Paul notó que las cartas muestran textos en inglés en la versión en español: se suman las partes genéricas de los nombres y las indicaciones para llegar. Paul decidió que las direcciones reales queden como vienen. Ese día Paul pidió implementar sin esperar la revisión previa: se hicieron las etapas 1 y 2. 22 dic 2026: Paul eligió Claude Haiku 5.5 con clave de API (frente a DeepL, Google o traducirlas en la sesión), revisó 50 notas traducidas de prueba y pidió armar el servicio pensando en sumar más idiomas.

## D-25. Mapa sin conexión

- Estado: implementada el 23 dic 2026. Paul aprobó la función; Codex no la ha revisado.
- Decisión: un service worker propio (`site/public/sw.js`), sin biblioteca, con dos cachés:
  1. **Copia del sitio:** las siete páginas del mapa en el idioma de la visita y los archivos que usan (código, estilos, fuentes, glifos, puntos y notas). Una por versión del sitio; la anterior se borra cuando la nueva está completa.
  2. **Imágenes del mapa ya vistas:** hasta 240, unos 20 MB. No se descarga el mapa entero.
- Con conexión, las páginas vienen siempre de la red. La copia se usa si la red falla o si tarda más de 4 segundos.
- Nunca guarda `/api/`, `/__/`, los scripts de Vercel ni `/version.json`.
- La copia se pide con el mapa ya en pantalla, así que no frena la primera carga: 3,72 s hasta los pines, igual que sin ella (`docs/revisiones/datos-14-carga.md`). Con ahorro de datos activado no se descarga.
- Manifiesto por idioma (`/manifest-es.webmanifest`, `/manifest-en.webmanifest`). El ícono es la "L" de la pestaña, aprobada por Paul para esto el 23 dic 2026; los archivos salen de `site/scripts/build-app-icons.mjs`.
- Alternativas descartadas: Workbox (una dependencia más para unas 150 líneas) y descargar todas las imágenes del mapa (peso y cuota del Worker).
- Riesgos:
  - Un error en `sw.js` queda en el navegador de cada persona hasta su próxima visita. `site/README.md` dice cómo apagarlo.
  - En iOS, la aplicación agregada a la pantalla de inicio guarda sus datos aparte de Safari: el progreso local no pasa solo, hay que entrar con la cuenta.
  - Entrar con Google dentro de la aplicación instalada no está probado en un teléfono.
- `/privacidad` y `/en/privacy` nombran desde el 23 dic 2026 la copia y las preferencias nuevas del navegador (grupos ocultos y "Solo lo que me falta"), a pedido de Paul. Cambió la fecha de los textos, no `TERMS_VERSION`: son datos que no salen del navegador y no piden un consentimiento nuevo.

## D-26. Páginas por categoría

- Estado: implementada el 23 dic 2026. Paul aprobó la idea; Codex no la ha revisado.
- Motivo: el 23 dic 2026 los primeros resultados de "flamencos de cocaína GTA 6 ubicaciones" eran páginas dedicadas a esa categoría. Leonidario solo tenía la portada y las seis zonas.
- Decisión: una página estática por categoría con puntos, en cada idioma (`/categoria/flamencos`, `/en/category/cocaine-flamingos`), y una que las lista todas (`/categorias`, `/en/categories`). Salen de los mismos datos que el mapa, así que la actualización diaria también las actualiza.
- La dirección en español usa el id de la categoría, que no cambia. La inglesa usa el nombre en inglés: si `nombreEn` cambia, cambia la dirección y hay que agregar una redirección en `vercel.json`.
- No nombran ni cuentan los puntos que mencionan misiones; la página avisa que quedaron fuera. Los puntos sin nombre se cuentan pero no se listan.
- Los puntos con el mismo nombre y barrio, sin nota, van en una sola línea con su cantidad.
- Los enlaces a cada punto (`?punto=`) llevan `nofollow`: para un buscador son la misma página de la zona.
- Alternativa descartada: una página por punto. Serían más de 13.000 por idioma, casi todas con una línea de contenido.

## D-27. Correcciones propias sobre los datos importados

- Estado: implementada el 23 dic 2026 para los flamencos. Paul aprobó revisarlos; Codex no la ha revisado.
- Motivo: el mapa mostraba 132 flamencos de cocaína y el juego cuenta 125 (pide 100 para el 100 %). Con repetidos, quien los encuentra todos nunca completa la categoría.
- Cómo se encontraron: PowerPyx y Sortir à Paris publican la lista numerada del 1 al 125 con el mismo reparto por condado (Mariana 37, Vice-Dale 39, Kelly 19, Leonard 13, Lummox 17). Puesta al lado de nuestros puntos, lugar por lugar, sobran 7. Las capturas de Open GTA 6 Map confirman las parejas de la casa y del estante junto a la reja.
- Decisión: `map/correcciones.json`, aparte de las fuentes y con el motivo de cada una. El importador la aplica en cada corrida, así que la actualización diaria no deshace nada:
  - `duplicates`: el punto repetido sale y su id queda como alias del que queda. Lo marcado y los enlaces se conservan. Solo se aplica mientras el otro punto siga en la fuente.
  - `categories`: el punto cambia de categoría y conserva su id.
- Repetidos (5): `cocaine-flamingo-020`, `cocaine-flamingo-061`, `cocaine-flamingo-068`, `hidden-package-110` y `hidden-package-155`.
- No son del conteo (2): la fogata de flamencos (`easter-egg-199`) pasa a Secretos y el flotador inflable (`cocaine-flamingo-016`) a Otros hallazgos.
- Lo menos seguro: `hidden-package-155` no tiene captura; se decidió por su nota, los 41 m de distancia y los dos flamencos que la lista da para esa isla. El flotador no aparece en la lista, pero nadie lo probó en el juego.
- D-18 sigue en pie: nada se fusiona solo por posición. Cada corrección se revisa a mano.
- Una prueba falla si la categoría pasa de 125: el PR diario avisa si entra otro repetido.
- Otras tres parejas, corregidas el mismo día con el visto bueno de Paul: `book-swap-010` → `book-swap-007` (quedan 7 intercambios de libros, los que cuenta el juego), `luxury-watch-014` → `luxury-watch-050` y `waink-curiosity-074` → `waink-curiosity-048`. Las capturas del reloj y del cartel muestran el mismo lugar; queda el punto con la nota más completa.

## D-28. Compartir el avance como imagen

- Estado: implementada el 23 dic 2026. Paul aprobó la idea; Codex no la ha revisado.
- Motivo: que quien juega muestre lo que lleva ("40 de 125 flamencos") y que la imagen traiga gente al sitio.
- Decisión: un botón en la banda (la zona en pantalla) y otro en cada categoría abierta. Abren un diálogo con la imagen antes de que salga a ninguna parte, y ahí se comparte, se guarda o se copia el enlace.
- La imagen de una categoría cuenta toda Leonida, también desde la página de una zona: el total que la gente conoce es el del juego. La de la banda cuenta la zona.
- Los botones aparecen con al menos una lámina pegada.
- Lleva una casilla por lámina, del color de su zona cuando está pegada. No muestra nombres ni ubicaciones, y las láminas de misiones solo cuentan si la persona las tiene visibles.
- Se dibuja en el navegador (`site/src/viewer/share/`). No se envía ni se guarda nada en un servidor, así que la política de privacidad no cambia.
- "Compartir imagen" solo aparece donde el sistema acepta archivos (casi todos los teléfonos). En el resto, la acción principal es guardarla.
- Alternativas descartadas: generar la imagen en el servidor (costo por uso y el avance viajaría en la dirección) y usar el mapa de fondo (arte de Rockstar en una imagen que circula sin créditos).
- No probado: compartir desde un teléfono real a WhatsApp o Instagram. Las pruebas automáticas simulan el menú del sistema.

## D-29. Guías paso a paso y recorridos que se comparten

- Estado: primera entrega implementada el 29 dic 2026. Paul aprobó la idea y el reparto en dos entregas; Codex no la ha revisado.
- Motivo: hay secretos que se hacen en un orden fijo. Al buscar "portal" salían 18 puntos sin orden, y un video no tenía una dirección corta que decir.
- Decisión, primera entrega:
  - Una guía es un recorrido escrito por nosotros: nombre, paradas en orden, texto de cada paso en los dos idiomas y una dirección propia en la raíz del sitio (`/portal`, `/en/portal`). La primera es el portal a la Vice City de 2002, con 14 paradas.
  - En el buscador, la guía sale antes que las categorías y los puntos, y abre el recorrido en el mapa. Aparece con sus palabras clave ("portal", "lpl", "malibu"), no con las que comparte con otras cosas ("vice city").
  - Todo recorrido en curso tiene un botón para compartirlo. El de una guía comparte su dirección corta; el resto, un enlace con las paradas dentro (`?recorrido=`).
  - Un enlace acepta hasta 25 paradas. Los recorridos que arma el sitio siguen en 10.
- Compartir no es publicar: las paradas viajan en el enlace y el servidor no guarda nada. Por eso no hay contenido que moderar ni cambia la política de privacidad.
- Los recorridos compartidos no llevan título ni texto de la persona. Un texto libre en un enlace de leonidario.app se vería como escrito por el sitio.
- Las guías viven en `site/src/shared/guides.ts` (lo que necesita el mapa) y `site/src/build/guide-steps.ts` (los textos). Si una fuente quita una parada, la compilación y las pruebas fallan, y el PR diario lo avisa.
- Datos: `s-vice-city-portal` queda como alias de la torre (`vice-city-portal-001`, D-27). Su nota decía que el orden de las subestaciones todavía se estaba documentando.
- Guías y enlaces con varias categorías (29 dic 2026, pedido por Paul para la guía de Arthur Morgan): un recorrido ya no tiene que ser de una sola categoría, basta con que sus paradas sean láminas visibles. Si todas son de la misma categoría, el mapa la abre como antes. Si no, no abre ninguna: las paradas salen igual con su número, y el resto del mapa queda como sin categoría. Al abrir cualquier categoría, el recorrido termina.
- Segunda guía: `/arthur-morgan` (`/en/arthur-morgan`), seis guiños a Red Dead Redemption de Key Lento a Port Gellhorn, en el orden más corto (unos 19,5 km en línea recta). Mezcla secretos, ropa y revistas. Cada paso se comparó con tres guías publicadas (gta6.house y GTA Scoop): la carreta de Red Dead que tiene Open GTA 6 Map quedó fuera porque ninguna la menciona, y el segundo sombrero de Arthur (en el golf) también, porque todas hablan de uno solo, el de la venta de garaje. El punto "Assault on Braithwaite Manor" es una casa de perro con forma de la mansión, no una villa: lo confirma la carta de Ratface que está encima.
- Segunda entrega, pendiente: agregar puntos a un recorrido propio desde su ficha y ordenarlos.
- Alternativas descartadas: que las personas publiquen guías en el sitio (Paul tendría que moderarlas solo) y ordenar los resultados del buscador por número (no explica los pasos ni da una dirección que compartir).
- Para refutar:
  - Las guías comparten la raíz con las zonas (`/vice-city`). Una prueba evita que choquen, pero ¿conviene un prefijo como `/guia/portal` antes de tener muchas?
  - Con varias categorías el mapa no abre ninguna, así que se ven los grupos de todas alrededor de las paradas. ¿Debería mostrar solo las categorías de la ruta?
  - Los pasos salen de las notas de Open GTA 6 Map. El orden, las letras y los botones se compararon con otras guías publicadas. Las que hablan del tema dicen que el orden es obligatorio, y una, que un botón equivocado obliga a empezar de nuevo. Nadie de Leonidario lo hizo en el juego.

## D-30. Juego de adivinar lugares ("¿Dónde es?", `/adivina`)

- Estado: en prueba en `stg` desde el 29 dic 2026, pedido por Paul. Codex no lo ha revisado. En español (`/adivina`) y en inglés (`/en/adivina`) desde el 30 dic 2026, las dos abiertas a los buscadores.
- Decisión:
  - Diez tandas de cinco fotos, cada una de cinco zonas distintas. Se marca el lugar en el mapa y la cercanía da los puntos. Todas están abiertas: cada persona juega las que quiera, cuando quiera.
  - Se entra por dos pestañas en la barra, "Mapa" y "Juego". Un aviso sobre el álbum se leía como publicidad.
  - Cada tanda tiene su ranking, que no se borra. Se guarda sin cuenta: un apodo, los intentos y un identificador al azar del navegador. Cuenta el primer resultado de cada navegador y el servidor calcula los puntos. Repetir una tanda no suma.
  - El ranking va unido al número de la tanda: una tanda publicada no cambia de fotos ni de lugar, y las nuevas van al final.
  - Las respuestas están solo en Firestore (`adivinaTandas/{n}`) y en `map/adivina-privado/`, fuera del repositorio. El servidor entrega primero las fotos y cada respuesta recién a cambio de un intento.
  - Las fotos y sus posiciones son de gtadb.org (CC BY 4.0) y el arte es de Rockstar. No están en el repositorio: se publican en un proyecto propio de Cloudflare, `leonidario-adivina`, separado de las teselas para que una subida no pueda dejar el mapa sin imágenes. Sus nombres son al azar, porque el código de gtadb.org delata el lugar.
  - No entran casas particulares (la respuesta enlaza a la dirección real) ni fotos con un letrero que nombre un lugar escrito en el mapa.
- Privacidad (30 dic 2026, texto aprobado por Paul): la política explica qué guarda el ranking, que BotID revisa el navegador al guardar y cómo pedir que se borre un resultado. El formulario del apodo la enlaza. Sin cuenta se puede jugar a cualquier edad.
- Idiomas, con las reglas de D-24: los textos van en `es.ts` y `en.ts`; cada respuesta lleva el nombre y el tipo de lugar en los dos idiomas; los nombres propios no se traducen y las direcciones reales quedan como vienen. Las tandas, el avance y el ranking son los mismos en los dos idiomas.
- Borrar a alguien del ranking: `npm run remove-nickname -- --apodo X --tanda N`. Los apodos se repiten: si hay más de uno, los muestra y no borra hasta que se agregue `--puntaje`. Un respaldo no restaura el ranking, para no traer de vuelta resultados que pidieron borrar; con `--con-ranking` sí, y hay que borrarlos de nuevo.
- Límite aceptado: sin cuenta, alguien puede ver las respuestas en una ventana de incógnito y repetir la tanda en otra, o buscar el lugar en gtadb.org.
- Para sumar una tanda: agregarla al final de `seleccion.json`, correr `design/tools/prepare_guess_photos.py`, subir las fotos a Cloudflare y las respuestas con `npm run upload-guess-rounds`, y subir `ROUND_COUNT`.
- Falta antes de producción: probarlo en un teléfono. Las respuestas están en `leonidario-prod` desde el 30 dic 2026.
- Historial: el 29 dic 2026 partió con una tanda por día de calendario y las respuestas en un archivo del repositorio, que nadie había acordado publicar. El 30 dic 2026 Paul vio que con `?tanda=` se podían ver todas y pidió tandas abiertas, las respuestas en Firestore y borrar el archivo. Ese día las tandas se mezclaron de nuevo y las fotos cambiaron de nombre.
