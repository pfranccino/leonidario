antislop active: during (global preference).

# Revisión Codex 01

Revisión documental al 5 de diciembre de 2026. No se modificaron archivos ni se ejecutaron pruebas de captura, rendimiento, integración o carga. Los resultados pendientes de esas pruebas se distinguen de los datos comprobados en fuentes oficiales.

## D-01. Next.js en Vercel

Veredicto: se sostiene.

Objeción: las páginas, la autenticación y el visor pueden terminar cargando JavaScript innecesario en el celular. Elegir Next.js no demuestra que el mapa vaya a rendir bien, pero tampoco hay evidencia para justificar otro framework.

Alternativa: conservar Next.js, aislar el visor interactivo y cargar autenticación cuando se necesite. Medir el resultado en la Etapa 2.

Evidencia: las rutas servidor y su caché tienen mecanismos documentados, aunque requieren configuración explícita. [Route Handlers de Next.js](https://nextjs.org/docs/app/getting-started/route-handlers). El peso real de esta aplicación sigue sin medirse.

## D-02. Fuente del mapa base

Veredicto: cambiar.

Objeción: Rockstar ya ofrece un mapa imprimible de Leonida. Empezar por unir capturas puede consumir tiempo innecesario de la persona que también carga datos y modera. No pude comprobar las dimensiones del original descargable ni que su detalle alcance para el visor.

La alternativa vectorial tampoco elimina automáticamente el riesgo de propiedad intelectual. El permiso de otro cartógrafo no concede los derechos de Rockstar sobre el material reproducido.

Alternativa: en la Etapa 0, evaluar primero el original oficial y compararlo con la prueba de cuatro capturas. Elegir según legibilidad, precisión y condiciones de reutilización. Mantener la captura propia como alternativa si el original no sirve. En la Etapa 2, registrar procedencia y condiciones de la fuente elegida.

Evidencia: Rockstar publica “Leonida Map & Cover Art Poster” en su [catálogo oficial de arte](https://www.rockstargames.com/VI/media/artwork-wallpapers). Los [términos de Take-Two](https://www.take2games.com/legal/en-US/) reservan derechos sobre el contenido. Una descarga gratuita o un aviso de sitio de fans no acreditan permiso para redistribuirlo como teselas.

## D-03. Iconografía propia con lenguaje de juego

Veredicto: se sostiene.

Objeción: una biblioteca puede reunir autores y estilos distintos. El marco propio no garantiza coherencia ni legibilidad de siluetas complejas a 24 px.

Alternativa: conservar el esquema y probar una selección pequeña sobre fondos reales antes de elegir todos los glifos. Registrar autor, URL, licencia y modificaciones por archivo.

Evidencia: game-icons.net utiliza principalmente CC BY 3.0, con excepciones CC0. Todavía no puede verificarse cada icono porque no existe una selección concreta. La atribución debe identificar a los autores correspondientes. [FAQ](https://game-icons.net/faq.html), [licencias del repositorio oficial](https://github.com/game-icons/icons/blob/master/license.txt).

## D-04. Leaflet en CRS.Simple con agrupación

Veredicto: cambiar.

Objeción: Supercluster no trabaja directamente con coordenadas planas de CRS.Simple. Espera longitud y latitud y aplica Mercator. Introducir `x` e `y` normalizados como coordenadas geográficas produce distancias y agrupaciones incorrectas. Además, su índice queda inmutable después de cargarlo: falta definir cómo se reconstruyen las agrupaciones al filtrar.

Alternativa: conservar Leaflet como candidato y, en la Etapa 2, utilizar agrupación en píxeles o un adaptador explícito para Supercluster. Definir equivalencia de zoom, escala y radio. Medir desplazamiento, zoom, filtros y selección con puntos concentrados en una zona, además del total de puntos.

Evidencia: [documentación de Supercluster](https://github.com/mapbox/supercluster) y [transformaciones de su implementación oficial](https://raw.githubusercontent.com/mapbox/supercluster/main/index.js). La adaptación es posible; el plan todavía no la define.

## D-05. Teselas: generación y alojamiento

Veredicto: cambiar.

Objeción: el comando documentado no genera la estructura prometida. El layout Google de libvips escribe `z/y/x` y utiliza JPEG por defecto. WebP requiere indicar el sufijo. También puede ampliar el lienzo, lo que afecta las coordenadas.

El alojamiento no puede cerrarse sin contar archivos y bytes reales. Los límites de subida por CLI de Vercel no deben confundirse con límites de archivos generados durante el build.

Alternativa: en la Etapa 2, fijar versión y opciones del generador, formato, orden de directorios, padding y niveles. Adaptar Leaflet al resultado real. Generar un inventario de archivos y peso y elegir entonces el alojamiento. Definir también cómo obtiene el despliegue los recursos excluidos de Git.

Si se elige R2, usar un dominio propio para producción y presupuestar almacenamiento y operaciones.

Evidencia: [pirámides de libvips](https://www.libvips.org/API/current/making-image-pyramids.html), [implementación de `dzsave`](https://raw.githubusercontent.com/libvips/libvips/master/libvips/foreign/dzsave.c), [límites de Vercel](https://vercel.com/docs/limits#files). R2 confirma egress gratuito, pero no alojamiento ilimitado gratuito. [Precios](https://developers.cloudflare.com/r2/pricing/), [acceso público y dominios](https://developers.cloudflare.com/r2/buckets/public-buckets/).

## D-06. Categorías definidas en el código

Veredicto: se sostiene.

Objeción: cambiar o eliminar un identificador puede romper puntos, importaciones y enlaces compartidos aunque TypeScript compile.

Alternativa: conservar categorías versionadas, con IDs estables independientes de sus nombres traducidos. Validar referencias y contemplar categorías retiradas.

Evidencia: dependencia explícita entre categorías, puntos y filtros en el modelo local. No hace falta un panel para resolverla.

## D-07. Coordenadas normalizadas con versión de mapa

Veredicto: cambiar.

Objeción: normalizar y versionar es correcto; prometer que cualquier cambio de recorte o cartografía se resuelve con una transformación afín no lo es. Una imagen compuesta puede tener deformaciones locales. Cuatro controles permiten ajustar, pero no prueban la precisión del resto del mapa.

Alternativa: en la Etapa 2, registrar origen, ejes, extensión, dimensiones, padding y transformación de cada versión. Separar la referencia de coordenadas del recorte visible. Validar migraciones con controles independientes repartidos por el mapa y una tolerancia explícita.

Conservar originales y permitir revertir. Mantener interpretables regiones, aportes pendientes e historial. Los IDs de puntos y encontrados deben permanecer estables.

Evidencia: objeción geométrica derivada de D-07 y de `docs/mapa-base.md`. No se realizó una calibración real. Añadir pisos ahora no resuelve este problema.

## D-08. Lectura desde la CDN con índice por región

Veredicto: cambiar.

Objeción: la proyección pública compacta se sostiene, pero la caché descrita no garantiza su comportamiento. Un Route Handler no se cachea por defecto; una consulta del Admin SDK requiere tratamiento explícito. La CDN puede expulsar respuestas antes de su vencimiento. Por tanto, las lecturas de Firestore no dependen exclusivamente de las aprobaciones.

Un documento por región concentra escrituras concurrentes y puede alcanzar límites de indexación antes de llegar a 1 MiB. Tras confirmar la transacción también puede fallar la invalidación. Agruparla solamente en memoria no garantiza recuperación entre instancias.

Alternativa: conservar `pois` como fuente autoritativa. En la Etapa 2, definir esquema público, particiones, tamaños máximos y caché persistente. Excluir de indexación los bloques que no se consulten y medir concurrencia.

En la Etapa 3, incorporar publicación pendiente recuperable, invalidación idempotente y TTL de recuperación. Aprobar, autopublicar, editar, verificar, ocultar, restaurar, mover y revertir deben actualizar todas las representaciones públicas.

Si se exige desacoplar completamente la lectura pública de Firestore, publicar archivos versionados en almacenamiento de objetos y un manifiesto. Esa alternativa también necesita recuperación ante publicaciones incompletas.

Evidencia: [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [expulsión y límites de la CDN](https://vercel.com/docs/caching/cdn-cache#limits), [caché remota](https://nextjs.org/docs/app/api-reference/directives/use-cache-remote), [semántica de `revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag). Firestore limita documentos a 1 MiB y 40.000 entradas de índice. [Cuotas](https://firebase.google.com/docs/firestore/quotas), [buenas prácticas](https://firebase.google.com/docs/firestore/best-practices).

Además, juntar particiones no garantiza que la respuesta sea admisible: Vercel documenta 4,5 MB para respuestas de Functions sin streaming; su Data Cache limita cada entrada a 2 MB. [Functions](https://vercel.com/docs/functions/limitations#request-body-size), [Data Cache](https://vercel.com/docs/runtime-cache/data-cache#limits-and-usage).

## D-09. Las escrituras pasan solo por el servidor

Veredicto: cambiar.

Objeción: centralizar las escrituras se sostiene, pero las reglas cerradas no protegen contra errores de las rutas que utilizan Admin SDK: esas bibliotecas omiten las reglas. Impedir escrituras directas desde el navegador no demuestra que la API autorice correctamente.

Las cookies de sesión requieren protección CSRF y comprobación explícita de revocación. Los claims emitidos anteriormente tampoco reflejan inmediatamente una sanción o retirada de permisos.

Alternativa: conservar las rutas servidor y corregir el modelo de seguridad desde la Etapa 1. En la Etapa 3, comprobar identidad, permiso, propiedad y sanción actual en cada operación. Asignar autor, confianza, estado y fechas en servidor. Probar las acciones moderadoras directamente, además de proteger su página.

Evidencia: [bibliotecas servidor y reglas de Firestore](https://firebase.google.com/docs/firestore/security/rules-conditions), [cookies de sesión](https://firebase.google.com/docs/auth/admin/manage-cookies), [propagación de custom claims](https://firebase.google.com/docs/auth/admin/custom-claims).

## D-10. Credencial del Admin SDK sin llave JSON

Veredicto: falta información.

Objeción: la federación Vercel–Google Cloud está documentada, pero eso no prueba el flujo completo de Firebase Admin, sesiones y renovación de credenciales del proyecto. Una llave filtrada concede los permisos de su cuenta de servicio, no necesariamente acceso total.

Alternativa: mantener WIF como opción preferida y posponer la aceptación definitiva a una prueba de Etapa 1: Firestore, tokens, creación y verificación de cookies, revocación y renovación de credenciales. Restringir la confianza por proyecto y entorno; los previews no deben acceder a producción.

Evidencia: [OIDC de Vercel con Google Cloud](https://vercel.com/docs/oidc/gcp), [servicios compatibles con federación](https://docs.cloud.google.com/iam/docs/federated-identity-supported-services). La futura firma remota de tokens personalizados requiere permisos específicos. [Firebase custom tokens](https://firebase.google.com/docs/auth/admin/create-custom-tokens). No se ejecutó la integración.

## D-11. Límite de frecuencia en Firestore

Veredicto: cambiar.

Objeción: un contador diario limita volumen diario. No contiene ráfagas, múltiples cuentas ni el costo de solicitudes rechazadas. Faltan límites para votos, reportes, ediciones y lecturas privadas.

Alternativa: en la Etapa 3, conservar el contador transaccional por usuario y añadir ventana corta, límites por operación e idempotencia. Definir reinicio UTC y tratamiento de reintentos. Complementar el rechazo temprano con protección de borde y una forma de cerrar escrituras.

Evitar un documento global actualizado por cada petición: sería otro punto de contención. No incorporar Redis sin medir primero.

Evidencia: Firestore reintenta transacciones y puede sufrir contención en documentos compartidos. [Buenas prácticas](https://firebase.google.com/docs/firestore/best-practices), [contención transaccional](https://firebase.google.com/docs/firestore/transaction-data-contention). El diseño añade, como mínimo, una escritura del contador por aporte aceptado; los rechazos también pueden consumir recursos.

## D-12. Protección contra bots

Veredicto: se sostiene.

Objeción: Hobby incluye BotID Basic, no Deep Analysis. Basic y una cuenta Google no impiden abuso manual, múltiples cuentas ni vandalismo de usuarios que ya ganaron confianza.

Alternativa: conservar BotID como capa adicional, con alcance explícito y pruebas en el despliegue real. Mantener límites, autorización y moderación independientes.

Evidencia: Basic es gratuito en Hobby; Deep Analysis no está incluido y tiene facturación específica en Pro. [Documentación y precios de BotID](https://vercel.com/docs/botid#pricing).

## D-13. Moderación por confianza del usuario

Veredicto: cambiar.

Objeción: N aportes correctos no garantizan conducta posterior. Varias cuentas tampoco equivalen a personas independientes: el ocultamiento por número bruto de reportes permite retirar puntos legítimos mediante coordinación. El problema inmediato es abrir autopublicación antes de disponer de reversión y sanciones comprobadas.

Alternativa: adelantar a la Etapa 3 historial mínimo, ocultación, reversión, sanción y suspensión global de autopublicación. El moderador debe poder conceder y retirar ese permiso; el contador de aprobados puede ayudar a decidir, sin otorgarlo automáticamente. Limitar el volumen de autopublicación.

Al inicio, los reportes deberían priorizar la cola. El ocultamiento automático necesita señales de confianza definidas y protección contra duplicados. Medir tiempo diario de moderación y antigüedad de pendientes.

Evidencia: D-13 y la Etapa 3 abren autopublicación; `PLAN.md` reserva historial con reversión y su prueba de sanciones para la Etapa 4. Los documentos no aportan evidencia para elegir N ni demostrar que la carga sea asumible.

## D-14. Autenticación con Google primero

Veredicto: se sostiene.

Objeción: se desconoce la fricción de Google en esta comunidad. Añadir Discord ahora tampoco tiene una necesidad demostrada y suma OAuth propio y vinculación de cuentas.

Alternativa: conservar Google y pedir un alias público expresamente, sin publicar automáticamente nombre o fotografía del perfil. La futura vinculación debe preservar el mismo UID, confianza y progreso.

Evidencia: Discord no figura en la lista de proveedores incorporados consultada; Firebase permite autenticación propia mediante tokens personalizados. [Proveedores OAuth](https://firebase.google.com/docs/auth/configure-oauth-rest-api), [autenticación personalizada](https://firebase.google.com/docs/auth/web/custom-auth).

## D-15. Búsqueda en el navegador

Veredicto: se sostiene.

Objeción: un índice local no puede buscar campos ausentes del JSON. Las descripciones no están en la proyección propuesta y otra biblioteca también consume memoria.

Alternativa: delimitar en la Etapa 2 la búsqueda por título, categoría, región y, si se justifican, alias. Medir memoria y reconstrucción antes de añadir una biblioteca o un servicio externo.

Evidencia: comparación entre D-15 y los campos de `indice/{particion}` en `PLAN.md`. No se ha medido la necesidad de MiniSearch.

## D-16. Licencias y textos legales

Veredicto: falta información.

Objeción: faltan países objetivo, domicilio del responsable, licencia de código y procedimiento de atribución y borrado. No existe una edad única para España y Latinoamérica. Consentir tratamiento de datos tampoco resuelve automáticamente la capacidad para aceptar términos y licenciar aportes.

CC BY-SA 4.0 sí contempla derechos sui generis sobre bases de datos. ODbL no es obligatoria por almacenar puntos. La licencia de aportes no concede derechos sobre mapas, capturas o iconos de terceros.

Alternativa: cerrar en la Etapa 0 el alcance territorial y separar licencias de código, datos y gráficos. Registrar aceptación y versión de la licencia. Definir atribución tras borrar una cuenta y retirada de datos personales incluidos en textos. Resolver los procedimientos antes de registrar usuarios en la Etapa 3.

Evidencia: [CC BY-SA 4.0, sección 4](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en). España fija 14 años para consentimiento propio al tratamiento, con excepciones; eso no determina por sí solo la capacidad contractual. [LO 3/2018, artículo 7](https://www.boe.es/eli/es/lo/2018/12/05/3). No se verificó una regla aplicable a todos los países latinoamericanos.

## D-17. Nombre y dominio

Veredicto: se sostiene.

Objeción: disponibilidad de dominio y redes no demuestra disponibilidad de marca. Un nombre corriente puede tener conflictos ajenos a Rockstar. Tampoco hay evidencia para cuantificar una ventaja de incluir GTA en el dominio.

Alternativa: conservar el nombre propio y revisar antecedentes cuando exista un candidato elegido. Ningún nombre de la lista queda comprobado como libre.

Evidencia: WIPO reconoce circunstancias de interés legítimo para sitios de fans; perder un dominio con una marca ajena no es automático. [WIPO, sitios de fans](https://www.wipo.int/en/web/amc/domain-name-disputes/overview/3.0#item2.7). Google evita sobrepremiar dominios de coincidencia exacta. [Sistemas de clasificación](https://developers.google.com/search/docs/ranking/ranking-systems-guide).

## D-18. Datos semilla propios

Veredicto: cambiar.

Objeción: producir datos propios controla procedencia, pero justificar una prohibición absoluta diciendo que copiar cualquier base ajena viola derechos es demasiado amplio. Una licencia válida puede permitir reutilización. Reconstruir todo manualmente añade trabajo sin evaluar esa posibilidad.

Alternativa: conservar datos propios como fuente predeterminada y admitir excepciones con licencia compatible, procedencia, atribución y revisión de calidad. En las Etapas 0 y 2, definir un alcance útil concreto, como una región y determinadas categorías completas. La importación debe ser repetible sin duplicar puntos ni sobrescribir correcciones.

Si la exclusividad propia es una preferencia editorial, mantenerla con ese motivo y presupuestar el tiempo.

Evidencia: el derecho europeo protege determinadas extracciones y reutilizaciones de bases con inversión sustancial; no prohíbe toda reutilización autorizada. [Directiva 96/9/CE, artículo 7](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:31996L0009). Una licencia de repositorio tampoco acredita por sí sola derechos sobre arte de Rockstar ni exactitud de cada registro.

## D-19. Sin imágenes de usuarios al inicio

Veredicto: se sostiene.

Objeción: sin evidencia visual, el moderador necesita información suficiente para reproducir cada ubicación. En la Etapa 3 todavía no existen las confirmaciones comunitarias previstas para la Etapa 4.

Alternativa: conservar texto y posición, añadiendo condiciones del punto, plataforma, versión del juego cuando importe e instrucciones para encontrarlo. Los enlaces de evidencia pueden ser opcionales, sin descarga ni incrustación automática desde el servidor.

Evidencia: aplazar imágenes reduce almacenamiento, moderación y borrado. Corregir el dato económico: Blaze ya se exige también para mantener buckets existentes. [FAQ oficial de Cloud Storage](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).

## D-20. Planes y costos

Veredicto: cambiar.

Objeción: ausencia de ingresos no equivale automáticamente a elegibilidad para Hobby. Sus términos conservan la condición de uso personal o no comercial. No pude verificar una excepción específica para donaciones.

Las alertas tampoco ponen un techo al gasto de Firestore. La CDN ahorra acceso al origen, pero sigue consumiendo solicitudes y transferencia. Sin tamaños y comportamiento por sesión no puede calcularse cuántas visitas caben gratis.

Alternativa: antes de abrir escrituras en la Etapa 3, fijar presupuesto, umbrales y procedimiento para conservar lectura pública mientras se cierran aportes. Medir teselas, JSON, fichas e imágenes sociales. Presupuestar votos, reportes, rechazos, reintentos y respaldos.

Resolver contractualmente las donaciones antes de habilitarlas o presupuestar un plan compatible. Documentar cómo actuar ante una pausa de Vercel, incluida su reanudación.

Evidencia: [términos de Vercel, sección 4](https://vercel.com/legal/terms), [cuotas de Hobby](https://vercel.com/docs/plans/hobby), [política de excesos](https://vercel.com/docs/limits/fair-use-guidelines#usage-guidelines). Blaze factura excedentes y los presupuestos de Firestore no limitan uso. [Cuotas y gestión del gasto](https://firebase.google.com/docs/firestore/quotas#manage-spending).

## Datos [verificar]

- Lanzamiento y plataformas de `PLAN.md`: confirmado el lanzamiento del 19 de noviembre de 2026 para PS5 y Xbox Series X|S. No se encontró anuncio de PC en las fuentes oficiales consultadas; eso no demuestra una negativa universal. “Sin PC no hay mods ni extracción” debe retirarse como afirmación categórica. Fuente: [comunicado oficial de Take-Two](https://taketwointeractivesoftwareinc.gcs-web.com/node/32696/pdf).

- Mapas existentes, idioma y financiación: confirmada la existencia de un competidor que declara español, acceso gratuito y ausencia de anuncios. No se verificó que predomine el inglés ni cómo se financia ese competidor. Tampoco se auditó su funcionamiento. Español y ausencia de anuncios no bastan como diferencia. Fuente: [GTA Town](https://gtatown.com/es/map).

- Mapa oficial de D-02 y `docs/mapa-base.md`: confirmada su existencia como “Leonida Map & Cover Art Poster” imprimible. No se verificaron dimensiones del original, suficiencia para el visor ni permiso de redistribución. Fuente: [Rockstar](https://www.rockstargames.com/VI/media/artwork-wallpapers).

- Licencias de game-icons.net: confirmada CC BY 3.0 como licencia general, con excepciones CC0. La licencia por icono queda pendiente de la selección concreta. Fuentes: [FAQ](https://game-icons.net/faq.html), [licencias oficiales](https://github.com/game-icons/icons/blob/master/license.txt).

- Límites de archivos y peso en Vercel: corregido el alcance. La CLI permite hasta 15.000 archivos fuente por subida; el archivo comprimido permite superar ese conteo. Las subidas de fuentes por CLI tienen límites de 100 MB en Hobby y 1 GB en Pro. La documentación no establece un máximo de archivos de salida generados durante el build; sí limita su duración a 45 minutos. Fuente: [límites de Vercel](https://vercel.com/docs/limits).

- Transferencia y solicitudes de Hobby: confirmados 100 GB de Fast Data Transfer, 10 GB de Fast Origin Transfer y un millón de CDN Requests por mes, sujetos al ámbito de uso del equipo. Los aciertos de caché siguen consumiendo transferencia y solicitudes. No permiten deducir visitas sin mediciones por sesión. Fuente: [plan Hobby](https://vercel.com/docs/plans/hobby).

- Transferencia de R2: confirmado que no cobra egress. Almacenamiento y operaciones tienen cuotas y precios propios. Fuente: [precios oficiales](https://developers.cloudflare.com/r2/pricing/).

- BotID en Hobby: confirmado Basic gratuito; Deep Analysis no está incluido. Fuente: [BotID](https://vercel.com/docs/botid#pricing).

- Discord no nativo en Firebase Auth: confirmado según la lista oficial consultada. Es posible integrar autenticación propia mediante tokens emitidos en servidor. Fuentes: [proveedores OAuth](https://firebase.google.com/docs/auth/configure-oauth-rest-api), [custom auth](https://firebase.google.com/docs/auth/web/custom-auth).

- Edad de consentimiento digital: falta información sobre países y responsable. España mantiene 14 años para consentimiento propio al tratamiento, con excepciones. No se verificó el resto de Latinoamérica. Fuente: [BOE, artículo 7](https://www.boe.es/eli/es/lo/2018/12/05/3). En Chile no debe aplicarse todavía el régimen futuro de la Ley 21.719: el texto consolidado consultado fija su entrada en vigor el 15 de octubre de 2027. Fuente: [BCN, disposición transitoria primera](https://www.bcn.cl/leychile/navegar?idNorma=1209272).

- Cloud Storage exige Blaze para buckets nuevos: corregido por incompleto. En 2026 la obligación también alcanza el mantenimiento del acceso a buckets existentes. Fuente: [FAQ oficial](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).

- Donaciones y Hobby: no verificado un permiso o excepción específica. Sigue vigente la restricción contractual de uso personal o no comercial. No puede concluirse que toda donación esté permitida ni que toda donación obligue automáticamente a Pro. Fuente: [términos, sección 4](https://vercel.com/legal/terms).

- Excesos de Hobby: confirmado que Vercel puede pausar el equipo. Puede ser necesario esperar hasta 30 días; la reanudación no es automática al terminar ese plazo. Fuente: [política de uso](https://vercel.com/docs/limits/fair-use-guidelines#usage-guidelines).

## Huecos

- Etapa 0: falta validar una necesidad que los competidores no cubran. Identificar qué valor comprobable aportarán la moderación, la procedencia o la apertura de datos antes de comprometer una gran carga manual.

- Etapa 0: la fuente del mapa necesita un resultado comprobable: archivo evaluado, condiciones de uso, detalle suficiente y alternativa operativa. Encontrar un mapa oficial no cierra D-02.

- Etapas 1 y 3: falta el ciclo de privilegios. Definir creación del primer moderador, retirada de su rol y bloqueo de usuarios sancionados con sesiones antiguas. Las pruebas deben llamar directamente a las rutas y comprobar denegaciones.

- Etapa 2: falta el contrato público de datos. El resumen no incluye descripción, slug, spoiler ni `versionMapa`, aunque fichas y otros comportamientos los necesitan. Definir detalle, páginas SEO e imágenes sociales sin reintroducir lecturas por visitante. Mantener rutas privadas fuera de la caché pública y paginar “mis aportes” y las colas.

- Etapa 2: “sin trabarse” no es un criterio reproducible. Fijar dispositivo, navegador, red, cantidad y distribución de puntos, caché fría y caliente, operaciones y límites aceptables antes de medir.

- Etapa 2: una vista compartida “exacta” necesita una política para enlaces antiguos tras cambiar mapa, categorías o puntos. Definir versiones interpretables, puntos retirados y filtros desconocidos. El progreso debe referenciar IDs estables.

- Etapas 2 y 3: falta el comportamiento de spoilers. Marcar el registro no protege título, búsqueda, agrupaciones, ficha, enlace o imagen social. Definir qué se oculta y qué ocurre al abrir un enlace compartido.

- Etapas 2 y 3: falta distinguir ubicaciones permanentes de eventos móviles o condicionados por misión, horario o versión. Sin ello, “No está” puede penalizar un punto correcto.

- Etapa 2: la accesibilidad llega demasiado tarde. La selección, los filtros y una alternativa de lista deben diseñarse con el visor; esperar a la Etapa 5 puede obligar a rehacer la interacción.

- Etapa 3: falta una máquina de estados con concurrencia e idempotencia. Una aprobación no debe sobrescribir una revisión posterior y un reintento no debe duplicar aportes. Definir revisión base, transiciones permitidas y unicidad de votos y reportes por usuario y punto.

- Etapa 3: falta distinguir “aprobado” de “publicado”. Si falla la actualización pública, el panel debe mostrarlo y permitir recuperación. Definir cuánto puede tardar una aprobación y cuánto puede seguir visible un punto ocultado.

- Etapa 3: falta capacidad moderadora medible. Definir qué ocurre cuando la cola supera el tiempo disponible o el moderador se ausenta: restringir usuarios nuevos, suspender autopublicación o cerrar aportes temporalmente.

- Antes de guardar datos irreemplazables: adelantar respaldo y restauración. Incluir Firestore, capturas, maestra, controles y manifiestos fuera de Git. El respaldo programado requiere facturación y no sustituye una restauración ensayada. Fuente: [backups de Firestore](https://firebase.google.com/docs/firestore/backups).

- Etapa 3: el borrado de cuenta necesita un procedimiento desde que existen cuentas, aunque sea manual. Debe cubrir datos personales en aportes, votos, reportes y auditoría, además del alias. Conservar aportes licenciados no justifica conservar indiscriminadamente datos personales.

- Etapa 5: la prueba de carga necesita un entorno permitido. Vercel prohíbe load testing sin autorización; el criterio de salida debe contemplarlo antes de ejecutar la prueba. Fuente: [fair use](https://vercel.com/docs/limits/fair-use-guidelines#never-fair-use).

## Contradicciones

- D-13 exige cola para editar puntos verificados, pero `PLAN.md` introduce las ediciones sugeridas recién en la Etapa 4. Posponer explícitamente esa parte de D-13 o adelantar el flujo a la Etapa 3.

- D-13 y la Etapa 3 permiten autopublicación, mientras `PLAN.md` deja la reversión y la comprobación integral de sanciones para la Etapa 4. Las garantías de recuperación deben preceder a esa vía de publicación.

- D-08 describe actualización e invalidación al aprobar aportes; `PLAN.md` también permite publicación directa y ocultación por reportes. El protocolo debe abarcar todas las transiciones públicas. Es una definición incompleta entre documentos.

- Dentro de `PLAN.md`, la regla general impide empezar una etapa antes de cumplir la anterior, pero la Etapa 1 dice que empieza al cerrar la revisión y que no depende del mapa ni del diseño. La Etapa 0 exige ambos. Debe declararse cuál es la dependencia real. D-04 y D-10 pueden quedar pospuestas con etapa y prueba asignadas, como permite el criterio de salida.

Control de entrega del texto:

- R-02 PASS: revisión redactada sin rayas largas.
- R-17/R-36/R-38 PASS: cifras y afirmaciones externas acompañadas de fuentes; comprobaciones pendientes identificadas.
- Controles de interfaz: no aplican a esta revisión documental.