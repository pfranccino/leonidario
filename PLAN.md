# Plan: Leonidario, mapa colaborativo de GTA VI en español

Versión 0.2, 5 de diciembre de 2026, después de la revisión 01 de Codex (`docs/revisiones/codex-01.md`). Las decisiones están en `docs/decisiones.md`; las tareas con dueño, en `docs/tareas.md`.

## Qué vamos a construir

Leonidario es un mapa interactivo de Leonida en español neutro, publicado en `leonidario.app`, pensado ante todo para seguir el avance desde el celular: qué hay en la zona donde está tu personaje, qué ya encontraste y qué te falta. Cualquiera puede ver los puntos y filtrarlos, y quien tenga cuenta puede proponer puntos nuevos o corregir los existentes. Al principio todo aporte pasa por moderación. El sitio no muestra publicidad, así que tiene que costar casi nada aunque reciba mucho tráfico de lectura.

## Quién hace qué

El proyecto lo lleva una sola persona. El trabajo se reparte así:

- Tú: decides, respondes `DESIGN.md`, eliges los íconos, cargas los puntos que no vengan de datos abiertos y moderas. Capturas el mapa solo si las fuentes publicadas no sirven.
- Claude: escribe el código y los scripts (mapa base, teselas, importación, respaldos), redacta los borradores legales y mantiene estos documentos al día.
- Codex: revisa las decisiones y el código antes de cerrar cada etapa.

De ahí salen dos reglas:

1. Cuando dos opciones sirven igual, gana la que menos mantenimiento le exige a una persona.
2. El código no espera al contenido. Claude construye el visor con una imagen de prueba mientras se elige el mapa base, y usa marcadores provisorios mientras eliges los íconos.

## Contexto que condiciona el diseño

- GTA VI salió el 19 de noviembre de 2026 para PS5 y Xbox Series X|S. Las fuentes oficiales no anuncian versión de PC. Mientras no la haya, nadie puede extraer datos del juego: los puntos los ubican personas mirando el mapa.
- La gente juega en consola y consulta el mapa en el celular o en una segunda pantalla. El diseño parte del celular: mapa a pantalla completa, filtros y fichas en un panel inferior, botones de 44 px como mínimo, marcar un punto como encontrado con un toque.
- Competencia: GTA Town (gtatown.com) ya ofrece un mapa gratuito y sin anuncios, en 24 idiomas incluido el español, con más de 9.000 lugares, progreso, uso sin conexión y planificador de rutas. No acepta aportes de usuarios (solo reportes de errores) y sus datos usan una licencia propia restrictiva. Estar en español y sin anuncios no alcanza como diferencia. Decidido el 5 dic 2026: Leonidario compite como herramienta de progreso en el celular, y además acepta aportes de la comunidad. Riesgo: GTA Town ya tiene progreso, lista de control y uso sin conexión, así que hay que ganarle en la ejecución en el celular, no en la lista de funciones.
- Hay datos abiertos de Leonida: Open GTA 6 Map, gtadb.org y otros publican puntos con CC BY 4.0. El prototipo ya importa 9.471 (D-18, `docs/fuentes-de-datos.md`).
- Rockstar y Take-Two defienden su propiedad intelectual. El sitio usa íconos propios, no usa logos del juego y tiene un contacto para reclamos (D-03, D-16).

## Arquitectura en una vista

```
Navegador (Astro en leonidario.app; D-01 propuesta, ronda 05)
  ├─ Mapa: Leaflet en CRS.Simple
  ├─ Teselas: archivos estáticos de Cloudflare Workers (*.workers.dev), fuera de Vercel
  ├─ Lee:  JSON compacto de puntos, cacheado en la CDN de Vercel
  └─ Escribe: rutas del servidor, con el token de Firebase en el encabezado
                │  comprueban identidad, rol y sanción en cada solicitud,
                │  validan y limitan frecuencia
                ▼
Firebase (plan Spark)
  ├─ Auth: Google
  └─ Firestore: puntos, índice por región, aportes, usuarios, progreso, configuración
```

Las visitas sin cuenta nunca leen Firestore. Quien inicia sesión sincroniza su progreso por las rutas del servidor: una lectura cada vez que descarga su estado y una lectura más una escritura por cada lote de cambios (D-22). El mapa carga un JSON servido por la CDN de Vercel, que se regenera cuando cambia algo público, y cada regeneración cuesta unas pocas lecturas (D-08). Las teselas, que son la mayor parte de las descargas, salen de un hosting estático aparte para no gastar el cupo de solicitudes de Vercel (D-05).

## Etapas

Cada etapa dice de qué depende y termina con un criterio de salida que se puede comprobar.

### Etapa 0. Definiciones (sin código)

Objetivo: cerrar las decisiones que son caras de cambiar después.

1. Revisión 01 de Codex: hecha. Las decisiones están actualizadas y falta tu visto bueno.
2. Diferencia con GTA Town: decidida (herramienta de progreso en el celular). Falta alguna señal de que alguien la quiere.
3. Datos para D-16: decididos (se publica desde Chile, para hispanohablantes, en español neutro).
9. Dirección visual: `PRODUCT.md` escrito; la dirección se elige con el proceso de impeccable y queda en `DESIGN.md`.
4. Fuente del mapa base (D-02): decidido el póster oficial, con el riesgo conocido. Plan B: un mapa propio dibujado desde vectores abiertos.
5. Datos abiertos (D-07, D-18): importados al prototipo con el marco en coordenadas del juego. Falta la tabla de controles que mide su precisión.
6. Alcance de la semilla para el lanzamiento (D-18).
7. Taxonomía de categorías v1 (D-06).
8. `DESIGN.md` respondido.

Criterio de salida: para empezar la Etapa 1 alcanza con D-01, D-09, D-14 y D-20 cerradas (ya lo están) y la prueba de D-10 definida. Para empezar la Etapa 2 hacen falta además los puntos 2, 4, 5 y 7, y `DESIGN.md` respondido.

### Etapa 1. Base del proyecto

Depende de: lo indicado arriba. No depende del mapa, del diseño ni de la diferencia con GTA Town.

- Primera tarea: la prueba de publicación de D-01 (ronda 05). Si no pasa, se vuelve a Next.js antes de seguir.
- Repositorio en GitHub con Astro 7 (TypeScript estricto, Node fijado), lint y formato.
- Dos proyectos de Firebase en Spark: desarrollo y producción. Emuladores locales de Auth y Firestore.
- Proyecto `leonidario` en Vercel conectado al repositorio. Cada PR genera un preview que usa Firebase de desarrollo; `main` publica en producción.
- Prueba de credenciales del Admin SDK (D-10).
- CI en GitHub Actions: lint, tipos, pruebas unitarias (Vitest) y pruebas de reglas de Firestore contra el emulador.
- Reglas de Firestore: todo cerrado para el cliente.
- Script para crear el primer moderador (D-09).
- Script de respaldo de Firestore y ensayo de restauración (D-20).

Criterio de salida: un PR de prueba pasa CI y su preview funciona; una prueba demuestra que el cliente no puede leer ni escribir Firestore; D-10 queda resuelta con su prueba; el respaldo y la restauración están ensayados en desarrollo.

### Etapa 2. Mapa de solo lectura

Depende de: Etapa 1 y los puntos de la Etapa 0 indicados para esta etapa.

- Visor construido primero sobre una imagen de prueba.
- Imagen maestra, calibración contra el marco de referencia (D-07) y teselas publicadas en Cloudflare con rutas versionadas y caché inmutable (D-05, `docs/mapa-base.md`).
- Leaflet en CRS.Simple con Leaflet.markercluster (D-04).
- Polígonos de las regiones (Vice City, Leonida Keys, Grassrivers, Port Gellhorn, Ambrosia, Mount Kalaga) para asignar la región de cada punto de forma automática.
- Íconos de `DESIGN.md` (D-03), o marcadores geométricos rotulados como provisorios.
- Filtros: grupo y categoría, región, verificados o sin verificar, ocultar encontrados, mostrar spoilers. Búsqueda que ignora acentos y mayúsculas (D-15).
- Accesibilidad desde el principio: filtros y ficha operables con teclado, una vista de lista como alternativa al mapa, contraste AA.
- Enlaces compartidos: la URL guarda filtros, punto seleccionado, centro y zoom, con una versión del formato. Un filtro desconocido se ignora y un punto retirado muestra un aviso en vez de fallar.
- Spoilers ocultos por defecto. Mientras están ocultos no aparecen en el mapa, la búsqueda ni los conteos. Un enlace a un punto con spoiler muestra un aviso antes de abrir la ficha, y su imagen para redes no revela el contenido.
- Ficha del punto y página `/punto/[slug]`, según el contrato público de D-08.
- Progreso personal (encontrados) guardado en el navegador, por identificador estable, con avance por zona y por categoría: cuánto llevas y qué te falta donde estás. Desde el principio con el formato local versionado de D-22, que distingue pegadas, quitadas y cambios pendientes, y que muestra los fallos de almacenamiento en vez de esconderlos.
- Importación de la semilla (D-18): las fuentes abiertas y tu planilla, repetible sin duplicar, con un registro de identidad propio (alias, fusiones y retirados) y las correcciones separadas de lo importado.
- Estados de carga, vacío y error en el mapa, los filtros, la búsqueda y la lista.

Los requisitos de rendimiento, diseño y accesibilidad del visor, con su protocolo de medición y sus metas numéricas, están en `docs/etapa2-visor.md` (ronda 04 con Codex).

Criterio de salida: el protocolo de `docs/etapa2-visor.md` corrido en tu celular y en laboratorio, con las metas cumplidas o rebajadas por escrito con su motivo; las pruebas de Playwright con perfiles de teléfono pasando en CI; la revisión de accesibilidad registrada. Además, un enlace compartido reproduce la vista exacta y un enlace viejo no rompe nada. Queda dicho que la comprensión del álbum por alguien nuevo no se comprueba antes del lanzamiento.

### Etapa 3. Cuentas y aportes

Depende de: Etapa 2, D-16 resuelta y el procedimiento de costos de D-20 escrito.

- Inicio de sesión con Google. La cuenta se crea al entrar; el alias público se pide antes del primer aporte (D-14).
- Progreso sincronizado con la cuenta (D-22). Es lo primero que se construye con la cuenta, antes de los aportes. Hasta aquí el progreso vive solo en el navegador (`localStorage`) y se pierde si la persona borra los datos del sitio o cambia de navegador o de teléfono. No hay exportación a archivo: el respaldo es la cuenta.
  - Al iniciar sesión por primera vez, el progreso del navegador sube a la cuenta sin pasos extra.
  - Si la cuenta ya tiene progreso (por ejemplo, de otro teléfono), se unen los dos sin perder información y respetando las láminas quitadas.
  - Si dos teléfonos cambiaron la misma lámina sin verse, el sitio pregunta si queda pegada o se quita.
  - Los ids que hoy no están en los datos se conservan y los alias se resuelven (D-18), igual que en el prototipo.
  - Sin conexión se sigue marcando en el navegador, y los cambios suben al volver la red. El sitio muestra cuántos cambios faltan por confirmar.
  - Sin cuenta, todo sigue como antes, con un aviso de que el progreso vive en ese navegador y que iniciar sesión lo guarda.
  - Borrar la cuenta borra también su progreso (D-16), sin que una sincronización en curso lo vuelva a crear.
  - Antes de habilitarlo: elegir el formato midiendo su costo y pasar las pruebas del protocolo listadas en D-22.
- Flujo de propuesta: mantener presionado el mapa o usar "Proponer un punto aquí", elegir categoría, título, descripción, tipo de ubicación, condiciones e instrucciones (D-19), y marcar si es spoiler. Antes de enviar, el sitio muestra puntos cercanos de la misma categoría por si ya existe.
- Rutas del servidor con las comprobaciones de D-09, límites por operación e idempotencia (D-11) y BotID (D-12).
- Estados del aporte con transiciones permitidas: pendiente a aprobado o rechazado, y nada más. Un voto y un reporte como máximo por usuario y punto.
- Una sola cola: todo aporte pasa por ella y los reportes van al frente (D-13).
- Panel de moderación con vista previa sobre el mapa, aprobar, rechazar con motivo, editar antes de aprobar y atajos de teclado.
- Publicación con el módulo único de cambios públicos (D-08).
- Interruptor de escrituras (D-11) y plan de desborde de la cola (D-13).
- Borrado de cuenta, manual si hace falta (D-16).
- Cada autor ve el estado de sus aportes, paginados.

Criterio de salida: borrar los datos del navegador y volver a entrar con la cuenta recupera todo el progreso confirmado, y el flujo completo entre dos teléfonos no pierde ni duplica ningún cambio. Una prueba de extremo a extremo (Playwright) cubre proponer, moderar y ver el punto publicado. Pruebas que llaman a la API directamente demuestran que un usuario sin rol no puede aprobar, que un usuario sancionado no puede aportar, votar ni reportar aunque tenga un token anterior a la sanción y que un reintento no duplica un aporte.

### Etapa 4. Comunidad y confianza

Objetivo: que la comunidad asuma parte de la moderación sin abrir la puerta al vandalismo.

- Confirmaciones por usuario: "Lo encontré aquí" o "No está". Un punto queda verificado con N confirmaciones de usuarios distintos o por un moderador (N a definir). Los puntos condicionados no se penalizan por un "No está" (D-19).
- Ediciones sugeridas con versión base: si el punto cambió desde que se propuso la edición, el panel lo avisa en vez de pisar el cambio.
- Historial de revisiones con reversión en un paso.
- Sanciones completas.
- Autopublicación como permiso que das y quitas, con tope por usuario e interruptor global (D-13). Se habilita solo cuando lo anterior funciona.
- Página de perfil con los aportes aprobados.

Criterio de salida: un vandalismo de prueba se revierte en un paso; la autopublicación se suspende para todos con el interruptor; un usuario sancionado no puede escribir por ninguna ruta comunitaria (su progreso privado sigue funcionando, D-22).

### Etapa 5. Lanzamiento

Objetivo: que los buscadores encuentren el sitio y que se sepa cuánto tráfico aguanta.

- Páginas indexables: `/punto/[slug]`, `/categoria/[slug]`, `/region/[slug]`, con metadatos, sitemap e imagen para redes generada por punto.
- Páginas legales publicadas y un contacto para reclamos de derechos.
- Revisión de accesibilidad. El trabajo viene desde la Etapa 2; aquí se audita.
- Rendimiento medido en celular con Lighthouse y Speed Insights.
- Analítica sin cookies (Vercel Web Analytics) o ninguna. Medir acciones como "pegó la primera lámina" necesita eventos personalizados, que en Vercel requieren un plan pago: queda opcional y sin cambiar de plan por eso.
- Recorrido cognitivo de Codex y revisión de diseño con impeccable antes de lanzar (`docs/etapa2-visor.md`).
- Cálculo de capacidad: con los tamaños medidos de teselas, JSON y páginas, cuántas visitas caben en los cupos de Hobby y de Cloudflare. No se hacen pruebas de carga contra Vercel, porque sus términos las prohíben sin autorización.
- Si el volumen lo pide, uno o dos moderadores voluntarios. El panel ya maneja roles, así que sumarlos no requiere código.

Criterio de salida: checklist de lanzamiento completo y el cálculo de capacidad escrito.

### Etapa 6. Después del lanzamiento

Se ordena según lo que pida la comunidad:

- Capturas adjuntas a los puntos (D-19).
- Inicio de sesión con Discord.
- Interiores y pisos.
- Uso sin conexión (PWA con caché de teselas).
- Versión en inglés.
- Descarga pública de los datos bajo la licencia de aportes.
- Recorridos sugeridos para coleccionables.

## Modelo de datos (propuesta)

Firestore:

- `pois/{id}`: slug, título, descripción, instrucciones, categoría, región, coordenadas en el marco de referencia (D-07), tipo de ubicación y condiciones (D-19), spoiler, verificado, contadores de confirmaciones y reportes, autor, origen (comunidad, o importación con fuente y licencia), fechas, estado (publicado u oculto).
- `pois/{id}/revisiones/{revId}`: versión anterior, autor del cambio, fecha, motivo (Etapa 4).
- `pois/{id}/votos/{uid}`: confirma o niega, fecha.
- `aportes/{clave}`: la clave es la de idempotencia (D-11). Tipo (nuevo o edición), poiId si es edición, datos propuestos, autor, estado, motivo, moderador, versión de la licencia aceptada.
- `indice/{particion}`: resumen público de los puntos de una región, según el contrato de D-08.
- `usuarios/{uid}`: alias, rol, nivel de confianza, permiso de autopublicación, sanción, contadores.
- `progreso/{uid}`: estado y revisión de cada lámina, época del álbum, dispositivos con su última secuencia y resultado, bloqueo por abuso y marca de borrado. Formato físico por decidir al inicio de la Etapa 3, fuera de los índices. Solo lo leen y escriben las rutas del servidor (D-22).
- `limites/{uid}`, `config/sitio` (interruptores), `reportes/{id}`, `auditoria/{id}`.

En el código, versionado en git: categorías con su ícono y color, polígonos de regiones, versiones del mapa base con su calibración.

## Riesgos principales

| Riesgo | Mitigación |
|---|---|
| GTA Town ya cubre lo básico en español | Definir la diferencia en la Etapa 0, antes de invertir en carga manual |
| Baja por derechos de autor por usar arte del juego | Íconos propios, sin logos, aviso de sitio de fans, contacto para reclamos. El mapa base es el póster de Rockstar: si piden retirarlo, se cambia por un mapa propio desde vectores abiertos, sin mover los puntos (D-02, D-03, D-07) |
| Un pico de tráfico agota los cupos o pausa el sitio | Lectura desde la CDN, teselas fuera de Vercel, Spark sin facturación, interruptor de escrituras y un procedimiento escrito (D-05, D-08, D-11, D-20) |
| Spam y vandalismo | Cuenta obligatoria, límites por operación, cola para todo y reversión antes de abrir la autopublicación (D-11, D-13) |
| Mapa vacío al abrir los aportes | Semilla con datos abiertos (Open GTA 6 Map, gtadb.org y otros) más carga propia (D-18) |
| La cola de moderación se satura | Plan de desborde con plazo y cierre de aportes (D-13) |
| Una sola persona: cansancio o abandono | Alcance recortado por etapa, tareas repetitivas automatizadas, código y datos abiertos para que alguien más pueda seguir (D-16) |
| Pérdida de datos | Respaldo y restauración ensayados desde la Etapa 1 (D-20) |
| Una persona pierde su progreso al borrar el historial o cambiar de teléfono | Aviso en el sitio y, desde la Etapa 3, progreso guardado en la cuenta (D-22) |
| La fuente del mapa base no sirve o hay que retirarla | Póster elegido; plan B, mapa propio desde vectores abiertos (D-02) |

## Cómo trabajamos con Codex

1. Codex lee este plan y las decisiones, y escribe sus objeciones en `docs/revisiones/codex-NN.md` sin modificar nada. El comando está en `docs/revision-codex.md`.
2. Revisamos cada objeción y actualizamos el estado de la decisión, con el motivo en su historial.
3. Se repite al cerrar cada etapa. La revisión 01 está hecha; la 02 revisará las decisiones que cambiaron.
