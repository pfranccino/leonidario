antislop active: during (global preference).

# Ronda 05, vuelta 2 (final)

Mi posición es acuerdo con Astro con condición. La propuesta encaja con el sitio y permite aprovechar el visor existente. Corrijo la supuesta ventaja automática en plazo y amplío la prueba de publicación: aprobar un punto y verlo aparecer no cubre todavía todo el riesgo.

Leí la vuelta 1, la respuesta de Claude y los documentos relacionados. No modifiqué archivos ni ejecuté nuevas mediciones.

| Criterio | Balance corregido |
|---|---|
| Mapa en el celular | Astro favorece la organización propuesta; no demuestra por sí solo mejor funcionamiento. |
| Páginas para buscadores | Ambos cumplen. Next.js integra más convenciones; Astro permite entregar HTML sin runtime de cliente. |
| Publicar lo aprobado | Ventaja de integración para Next.js. Astro ofrece un mecanismo documentado que debe probarse. |
| Mantenimiento por una persona | Sin ganador demostrado. Depende de las APIs y del código propio que se adopten. |
| Llegar a tiempo | Preferencia por Astro en este proyecto, condicionada a una adaptación acotada y a resolver la publicación al comienzo. |

## 1. Mapa en el celular

Estoy parcialmente de acuerdo con la tabla.

Astro permite conservar un visor basado en scripts del navegador sin imponer React. Eso encaja con el prototipo y evita introducir componentes únicamente para alojar Leaflet. Es una ventaja de adecuación al código existente. [Scripts de cliente en Astro](https://docs.astro.build/en/guides/client-side-scripts/).

Corrijo dos afirmaciones:

- Next.js tampoco obliga a reescribir el visor con React ni a usar react-leaflet. Puede cargar scripts en páginas concretas, y la prueba del proyecto ya conserva el visor mediante una envoltura. La elección de D-04 es independiente. [Scripts en Next.js](https://nextjs.org/docs/app/guides/scripts).
- Los aproximadamente 134 KiB corresponden a la implementación medida. No son un coste fijo garantizado para toda página futura de Next.js. Tampoco corresponde prometer que únicamente el mapa tendrá JavaScript en Astro: cuentas, moderación y otros flujos interactivos también lo necesitarán.

Mantendría Astro y TypeScript para el visor, con estado explícito y almacenamiento separado de la interfaz. Si los componentes simplifican su mantenimiento, una isla que coordine el visor sigue siendo compatible con Astro. En ese caso también se descarga el runtime del framework elegido. [Componentes e hidratación en Astro](https://docs.astro.build/en/guides/framework-components/).

La ventaja aceptable es controlar dónde se incorpora interactividad y aprovechar código existente. El cumplimiento funcional del visor sigue sujeto a `docs/etapa2-visor.md`.

## 2. Páginas para buscadores

Estoy de acuerdo con la capacidad de ambos, pero la fila de Astro omite trabajo de publicación.

Next.js ofrece convenciones integradas para metadatos e imágenes sociales. Astro permite producir el mismo contenido HTML y utilizar `@vercel/og` en una ruta del servidor. Esa diferencia afecta la implementación y su mantenimiento; ninguna de las dos alternativas garantiza posicionamiento. [Metadatos de Next.js](https://nextjs.org/docs/app/getting-started/metadata-and-og-images), [generación OG de Vercel](https://vercel.com/docs/og-image-generation).

El hueco concreto está en el sitemap. La integración oficial de Astro genera entradas para rutas estáticas, pero no descubre automáticamente las rutas dinámicas renderizadas en el servidor. Además, un sitemap generado al compilar no incorpora por sí solo un punto aprobado después del despliegue. [Limitación de Astro Sitemap](https://docs.astro.build/en/guides/integrations-guide/sitemap/#why-astro-sitemap).

Por tanto, Astro necesita un sitemap que obtenga los slugs publicados mediante un endpoint actualizable, o una solución equivalente documentada. También debe actualizar las páginas de categoría y región cuando cambie su contenido.

Balance: ambos cubren la necesidad. Next.js conserva una ventaja de integración; Astro sigue siendo razonable si se incorpora este trabajo al alcance.

## 3. Publicar lo aprobado

Estoy de acuerdo en que este criterio favorece a Next.js, con dos precisiones.

Primero, su camino está documentado, pero aún requiere implementación en este proyecto. `revalidateTag` invalida datos asociados a etiquetas; con el perfil `max` permite servir contenido anterior mientras se renueva. No sustituye la definición de caché, dependencias y tratamiento de retiradas. [Semántica de `revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag).

Segundo, Astro no necesita adoptar la caché experimental por etiquetas para resolver el alcance actual. El adaptador de Vercel documenta ISR, expiración e invalidación por URL. El proveedor CDN `cacheVercel()` es otra opción y continúa siendo experimental. Para una persona y con pocas rutas afectadas por cambio, empezaría por la invalidación explícita de URLs. [ISR del adaptador](https://docs.astro.build/en/guides/integrations-guide/vercel/#isr), [proveedores de caché](https://docs.astro.build/en/guides/caching/#adapter-cache-providers).

Corrijo también el argumento temporal: la moderación llega en la Etapa 3, pero la Etapa 2 ya depende del contrato entre índice, detalles y versiones. La decisión de publicación debe resolverse al comienzo, como propone la condición, antes de construir esas dependencias.

No aceptaría como solución final invalidar las páginas actuales de la prueba: usan `getStaticPaths()` y datos incorporados al compilar. La prueba de salida debe leer datos modificables desde el servidor y resolver slugs creados después del build.

## 4. Mantenimiento por una persona

Acepto retirar la afirmación de que Astro exige menos mantenimiento. Mantendría el balance sin ganador demostrado.

Los antecedentes aceptados son correctos: Astro publicó las versiones mayores 6 y 7 durante 2026; Next.js continúa en la familia 16, cuya versión inicial salió en octubre de 2025. Eso describe actividad de versiones, pero no permite calcular cuánto código tendrá que cambiar este proyecto. [Astro 6](https://astro.build/blog/astro-6/), [Astro 7](https://astro.build/blog/astro-7/), [soporte de Next.js](https://nextjs.org/support-policy).

Astro tampoco garantiza que una actualización sea invisible para plantillas sencillas. La migración a 7 cambió el tratamiento predeterminado de espacios entre elementos, y su política permite elevar ciertos mínimos de Node en versiones menores. [Migración a Astro 7](https://docs.astro.build/en/guides/upgrade-to/v7/#changed-compresshtml-uses-jsx-whitespace-handling-by-default), [política de Node](https://docs.astro.build/en/upgrade-astro/#nodejs-support-and-upgrade-policies).

La simplificación de Astro en las páginas públicas puede compensarse con más coordinación manual del visor y de la invalidación. Next.js concentra más mecanismos en el framework, pero exige comprenderlos. No hay evidencia para convertir ese balance en una victoria general.

Para aceptar Astro exigiría decisiones pequeñas de mantenimiento:

- Una versión de Node compatible y documentada en desarrollo, CI y Vercel.
- Dependencias fijadas mediante el archivo de bloqueo y actualizaciones revisadas.
- Publicación basada inicialmente en APIs estables.
- Un único módulo de cambios públicos y una única fuente de estado del visor.

El mínimo documentado de Astro es Node 22.23.4; el Node 22.14 local indicado en el informe necesita actualización. [Requisitos de instalación](https://docs.astro.build/en/install-and-setup/#prerequisites).

## 5. Llegar a tiempo

Corrijo la certeza de la tabla, aunque mantengo la preferencia por Astro.

La prueba demuestra que ambos pueden alojar el visor existente. Por tanto, no se sostiene presentar la comparación como una reescritura obligatoria en Next.js frente a un traslado terminado en Astro.

Tampoco basta que el prototipo funcione en celular para dar por hecha la Etapa 2. Siguen pendientes la carga de detalles, el contrato de versiones, la lista accesible, el formato local de progreso y los demás requisitos acordados. Ese trabajo existe con ambos frameworks.

Mi preferencia por Astro es una inferencia sobre este proyecto: permite conservar la organización del visor y construir las páginas públicas sin adoptar el modelo de componentes de Next.js para ellas. Eso puede reducir adaptación inicial. No hay una estimación que demuestre cuánto tiempo ahorra.

Acepto esa apuesta si la prueba de publicación es la primera tarea y tiene un resultado verificable. Si resolverla exige ampliar repetidamente el alcance o introducir una infraestructura adicional que contradiga el mantenimiento previsto, se abandona esa implementación antes de construir el resto encima.

## 6. Condición de salida

La prueba propuesta apunta al riesgo correcto, pero su formulación actual es insuficiente. La aceptaría con los siguientes casos, dentro de un despliegue de prueba en Vercel y usando Firebase de desarrollo.

1. **Datos modificables sin desplegar.** Registrar el identificador del despliegue, calentar el índice y una ficha, modificar los datos mediante el módulo de cambios públicos y comprobar el resultado con solicitudes públicas normales. Los datos no pueden proceder de archivos incorporados al build.

2. **Creación y retirada.** Aprobar un slug nuevo, incluido uno solicitado previamente cuando aún devolvía 404. Editar otro punto, moverlo de categoría o región y ocultarlo. Comprobar índice, ficha, agrupaciones afectadas y comportamiento del enlace anterior. Si se permiten cambios de slug, incluir el enlace antiguo.

3. **Versiones coherentes.** Demostrar cómo se publica y descubre la nueva versión del índice sin mezclar sus tablas y detalles con otra versión. Una pestaña que conserve la versión anterior debe seguir funcionando según el contrato acordado. Invalidar una respuesta no crea ni conserva archivos versionados.

4. **Fallo de invalidación y recuperación.** Provocar el fallo después de confirmar la transacción y comprobar la recuperación mediante la política de expiración configurada, sin otra edición ni despliegue. Debe quedar escrito qué contenido anterior puede servirse durante la renovación y cómo se informa un fallo persistente.

   Este caso requiere configuración explícita: el ISR de Astro conserva por defecto la caché durante el despliegue y, sin `expiration`, ignora los encabezados `Cache-Control`. Poner solamente una vida corta en la respuesta no demuestra que exista recuperación por TTL. [Expiración del adaptador](https://docs.astro.build/en/guides/integrations-guide/vercel/#time-based-invalidation).

5. **Caché pública y privacidad.** Comprobar que una repetición de lectura pública puede aprovechar la caché y que no vuelve a consultar Firestore en cada visita. Probar también una ruta privada con dos identidades y sin credenciales: ninguna respuesta puede reutilizar datos de otra cuenta ni permitir acceso anónimo. `GET /api/progreso` debe estar expresamente fuera de la caché pública.

6. **Descubrimiento del contenido nuevo.** Verificar que el nuevo punto aparece en el sitemap actualizable y tiene los metadatos previstos sin JavaScript. Registrar cómo se actualizarán su imagen social y las páginas de categoría y región; la implementación completa de imágenes puede conservar su etapa prevista.

Las comprobaciones públicas deben hacerse sin el token de revalidación. Vercel documenta ese token como mecanismo para renovar una ruta; comprobar únicamente la solicitud que lo lleva podría ocultar un fallo en lo que recibe el visitante normal. [Revalidación bajo demanda de Vercel](https://vercel.com/docs/build-output-api/features#on-demand-incremental-static-regeneration-isr).

Esta prueba no necesita el panel completo, toda la sincronización de D-22 ni otra comparación entre frameworks. Sí necesita dejar registrados configuración, pasos, resultados y mecanismo de recuperación. La prueba de credenciales de D-10 puede compartir este despliegue, manteniendo sus propios criterios.

Si pasa, basta para cerrar el riesgo específico de publicación que condiciona Astro. No certifica por adelantado el visor ni los flujos de la Etapa 3.

Control de entrega:

- PASS, R-02/R-16: redacción revisada, sin rayas largas ni afirmaciones promocionales.
- PASS, R-17/R-36/C-5: funciones y cambios de versión respaldados por fuentes oficiales; ventajas de plazo identificadas como inferencias.
- PASS, C-3: revisión limitada a los cinco criterios y a su condición de salida. No se entrega ni certifica una interfaz.

## 7. Cierre

Acuerdo con Astro con condición.

La ventaja de Next.js en publicación y convenciones de servidor es real. Para el alcance de Leonidario no identifica una función imprescindible que Astro no cubra, y el mecanismo de publicación puede comprobarse antes de que cambiar resulte caro. Eso justifica elegir Astro de forma condicionada.

Al incorporar el cierre deben ajustarse D-04, D-08, `PLAN.md`, `PRODUCT.md` y las tareas de la Etapa 1. También deben corregirse las afirmaciones retiradas de D-01: trabajo total idéntico, coste universal de JavaScript y menor mantenimiento demostrado.

## 8. Texto propuesto para D-01

### D-01. Astro en Vercel, condicionado a la prueba de publicación

- Estado: cambiada tras la ronda 05. Adopción de Astro condicionada a superar la prueba de publicación al inicio de la Etapa 1, antes de construir el resto de la aplicación.

- Decisión: Astro 7 con `@astrojs/vercel` y TypeScript estricto, desplegado en Vercel y publicado en `leonidario.app`. Las versiones concretas y el runtime compatible quedan registrados y fijados en el proyecto.

- Motivo: el visor existente funciona con JavaScript del navegador y Astro permite conservar esa organización. Las páginas públicas pueden entregar HTML sin añadir un runtime de cliente cuando no necesitan interactividad. Next.js ofrece mayor integración de caché y metadatos; esa ventaja no determina por sí sola la elección para el alcance previsto.

- Visor: se adapta desde el prototipo y debe cumplir `docs/etapa2-visor.md`. Inicialmente usa TypeScript sin React, con estado explícito y separación entre lógica, almacenamiento e interfaz. D-04 conserva Leaflet y Markercluster sin exigir react-leaflet. Si los componentes simplifican el mantenimiento, se permite una isla que coordine el visor completo.

- Páginas públicas: punto, categoría y región entregan contenido y metadatos en HTML. Las rutas cuyo contenido cambia sin despliegue se renderizan en el servidor y se cachean. El sitemap incorpora altas y retiradas posteriores al build. Las imágenes sociales se implementan mediante un endpoint con `@vercel/og` en su etapa prevista.

- Publicación: D-08 conserva el módulo único de cambios públicos y su transacción. Se sustituye la dependencia de `revalidateTag` por un mecanismo probado de invalidación por URL y expiración explícita. Se documentan las rutas afectadas, la compatibilidad entre versiones y la recuperación cuando falla la invalidación. La implementación inicial no depende del proveedor CDN experimental por etiquetas.

- Seguridad: las rutas privadas quedan fuera de la caché pública. Se mantienen los contratos HTTP, Firebase Auth y Admin SDK, permisos, límites, idempotencia y protección contra bots de D-09, D-11, D-12 y D-22. La autenticación se carga cuando la persona abre un flujo de cuenta.

- Condición de salida: un despliegue en Vercel demuestra, sin reconstruir ni desplegar, creación, edición, movimiento y retirada de puntos; actualización coherente del índice y las páginas afectadas; descubrimiento de slugs nuevos; recuperación tras una invalidación fallida; y aislamiento de las respuestas privadas. Los casos y resultados quedan registrados según la vuelta final de la ronda 05.

- Alternativa: si la prueba no satisface estos criterios, se retoma Next.js antes de construir el resto de la Etapa 1 y se valida el mismo contrato de publicación. Se mantiene una sola implementación activa.

- Límite de la decisión: elegir Astro no certifica el rendimiento, la accesibilidad ni el plazo de entrega. Tampoco se afirma que requiera menos mantenimiento. Las correcciones metodológicas de la vuelta 1 quedan incorporadas al registro histórico.

- Historial: 7 dic 2026, cierre de la ronda 05 por adecuación al visor existente, páginas públicas y alcance del proyecto, con condición verificable de publicación al inicio de la Etapa 1.