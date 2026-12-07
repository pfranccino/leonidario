antislop active: during (global preference).

# Ronda 05, vuelta 1

Astro tiene una ventaja demostrada de peso para las páginas públicas de esta prueba. Todavía no hay evidencia suficiente para cerrar D-01: falta comprobar la publicación después de moderar y explicar el bloqueo del mapa. La defensa más sólida de Next.js es su integración de servidor, caché y metadatos; exigir React para el visor no se sostiene por sí solo.

Revisé los documentos solicitados, las dos implementaciones y los informes crudos disponibles. No modifiqué archivos ni ejecuté nuevas mediciones.

## 1. ¿La medición es justa?

Posición: falta información.

La prueba sirve para comparar cuánto cuesta alojar el prototipo actual en cada alternativa. No compara las implementaciones previstas para la Etapa 2.

Hay diferencias concretas que impiden atribuir todo el resultado al framework:

- Next.js reconstruye parcialmente la cabecera. Conserva los scripts inline y las hojas de estilo, pero omite las dos precargas de fuentes y el script de analítica que Astro conserva al insertar el HTML completo. También introduce otra estructura de documento y su propia carga de recursos. Evidencia: [envoltura de Next.js](</C:/Users/Paul Ayala/Desktop/gtamap/pruebas/d01/next/app/page.tsx:5>) e [implementación de Astro](</C:/Users/Paul Ayala/Desktop/gtamap/pruebas/d01/astro/src/pages/index.astro:5>).
- `next start` y `serve` tienen comportamientos distintos de compresión y entrega. Los 16 KiB de diferencia en archivos comunes confirman que parte del resultado pertenece al servidor utilizado.
- Gzip permite una comparación local, pero no determina los bytes finales en Vercel. Su CDN negocia Brotli o gzip según la solicitud. Hay que comprobar `Content-Encoding` en los despliegues, sin aplicar un porcentaje fijo de reducción. [Compresión de Vercel](https://vercel.com/docs/how-vercel-cdn-works/compression).
- Solo se mide `/punto/garage-010`. Es una muestra razonable del coste común del runtime, pero insuficiente para representar fichas largas, puntos retirados, spoilers o errores.
- Las navegaciones frías exagerarían el coste por recorrido si se interpretaran como descargas repetidas del runtime. Los chunks compartidos pueden reutilizarse entre páginas. Faltan recorridos calientes y navegación entre fichas.
- El script divide los bytes por 1.024 y los rotula `KB`: son KiB. Además, Playwright usa 390 × 844, mientras los informes de Lighthouse usan 412 × 823 y DPR 1,75. Cada comparación entre frameworks mantiene su configuración, pero las dos tablas describen condiciones distintas.

La ventaja de Astro en las fichas sigue siendo sustancial: entrega una página sin JavaScript de cliente, mientras Next.js envía su runtime aunque el contenido no sea interactivo. Que la página de Next sea un Server Component reduce código propio enviado al navegador, pero no elimina automáticamente el runtime del App Router. [Server y Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).

Cambiaría la prueba de dos maneras:

1. Para aislar el alojamiento del prototipo, igualaría recursos, precargas, analítica, estado inicial y condiciones de entrega.
2. Para decidir D-01, probaría una porción pequeña del visor previsto: buscar, seleccionar, marcar, deshacer y comprobar lista y contadores. No hace falta construir dos aplicaciones completas.

Después aplicaría las cinco navegaciones frías y cinco calientes del protocolo acordado, alternando el orden de las variantes. Los 41 y 51 segundos de compilación son observaciones de una ejecución; no bastan para declarar una diferencia estable de mantenimiento.

## 2. ¿Qué explica el TBT mayor en Astro?

Posición: falta información.

El bloqueo mayor existe en estas mediciones y debe investigarse. Las medianas aproximadas son:

| Métrica del mapa | Next.js | Astro |
|---|---:|---:|
| TBT | 361 ms | 632 ms |
| Trabajo del hilo principal | 2,71 s | 2,31 s |
| LCP | 8,1 s | 6,8 s |

Hay que corregir la afirmación de que el trabajo total es igual. Solo la segunda corrida resulta prácticamente igual: 2.103 ms en Next.js y 2.140 ms en Astro. Las otras corridas y las medianas difieren. Con tres muestras y esa variabilidad, tampoco atribuiría causalmente la diferencia al framework.

Los informes muestran tareas sin atribución de 722, 797 y 1.200 ms en Astro. La explicación de que probablemente sean el primer cálculo de estilos y diseño sigue sin demostrarse. En la segunda corrida, Lighthouse clasifica aproximadamente 1.287 ms como `Other` y 187 ms como `Style & Layout`; esa clasificación no identifica la causa de la tarea larga. Evidencia: [informe crudo de Astro](</C:/Users/Paul Ayala/Desktop/gtamap/pruebas/d01/resultados/crudos/astro-mapa-2.json>).

Hay dos precauciones adicionales:

- TBT suma la parte bloqueante de tareas largas dentro de una ventana que empieza en FCP. El FCP más tardío de Next.js puede dejar trabajo fuera de esa ventana. Por eso un TBT menor no demuestra, por sí solo, menor trabajo ni disponibilidad más temprana. [Definición de TBT](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time).
- Los resultados usan aceleración simulada. No deben mezclarse directamente tiempos observados de la traza con métricas simuladas. Además, el diagnóstico de tareas largas de Lighthouse reconoce que la simulación pierde tareas hijas y puede concentrar su clasificación en `other`. [Aceleración de Lighthouse](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md), [implementación del diagnóstico en 12.8.2](https://github.com/GoogleChrome/lighthouse/blob/v12.8.2/core/audits/long-tasks.js).

El LCP corresponde a la misma tesela de Cloudflare en ambas variantes. No es una medición directa de cuándo funcionan la búsqueda, los puntos y el marcado.

La medición que falta es una traza con muestreo de JavaScript y desglose de tareas, estilos, diseño y pintura, con marcas alrededor de:

1. Descarga y preparación de datos.
2. Creación y agrupación de marcadores.
3. Actualización de la hoja y la lista.
4. Momento en que el mapa permite completar una acción.

La haría con las variantes alternadas y condiciones idénticas, acompañada de una prueba física. Mantendría las metas ya acordadas: TBT mediano ≤200 ms, mapa útil frío ≤3,5 s y respuesta visual p95 ≤200 ms. Ninguna implementación demuestra todavía cumplirlas.

## 3. ¿Astro cubre las funciones de servidor del plan?

Posición: Next.js, por integración; Astro cubre las capacidades con condiciones.

La principal objeción a la propuesta de Claude es presentar el cambio como un traslado casi directo. Las funciones existen, pero la publicación necesita una implementación que ninguna prueba demuestra.

### Regeneración del JSON y de `/punto/[slug]`

Astro ofrece dos mecanismos oficiales relevantes:

- El ISR de `@astrojs/vercel` permite cachear rutas renderizadas a pedido e invalidarlas por URL mediante un `bypassToken` y una solicitud con `x-prerender-revalidate`. [ISR del adaptador](https://docs.astro.build/en/guides/integrations-guide/vercel/#isr).
- Astro 7 ofrece caché de rutas e invalidación por ruta o etiquetas. Su proveedor CDN `cacheVercel()` sigue siendo experimental; la invalidación por etiquetas marca las respuestas como obsoletas y las renueva en segundo plano. [Caché de rutas](https://docs.astro.build/en/guides/caching/#vercel).

Eso confirma la capacidad, pero obliga a corregir tres supuestos:

1. La prueba de Astro usa `getStaticPaths()`, `Astro.props` y datos leídos de un archivo local. Invalidar una caché no incorpora cambios nuevos de Firestore a ese HTML compilado.
2. La prueba de Next.js también lee archivos locales y fija `dynamicParams = false`. Los nuevos slugs quedan fuera hasta otro build. ISR no vuelve a ejecutar `generateStaticParams()`. [Generación de parámetros en Next.js](https://nextjs.org/docs/app/api-reference/functions/generate-static-params).
3. D-08 mezcla respuestas cacheadas con JSON de nombre versionado. Falta precisar quién genera y conserva cada versión y quién actualiza la referencia que carga el navegador. Purgar una etiqueta no crea un archivo nuevo.

También hay que precisar D-08 aunque se conserve Next.js: las lecturas mediante Admin SDK necesitan una caché explícita y etiquetas asociadas. `revalidateTag` no descubre esas lecturas ni purga cualquier respuesta almacenada por encabezados. Con el perfil `max` puede servirse contenido anterior mientras se regenera. [Semántica de `revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag), [etiquetado de datos](https://nextjs.org/docs/app/api-reference/functions/cacheTag).

Antes de cerrar D-01 pediría una prueba acotada en Vercel:

- Calentar el índice y una ficha.
- Editar un punto y aprobar uno nuevo sin desplegar.
- Comprobar índice, ficha y nuevo slug.
- Ocultar o renombrar otro y comprobar el enlace anterior.
- Simular una invalidación fallida y comprobar la recuperación por TTL.
- Registrar lecturas de Firestore y ejecuciones del servidor.

Las rutas privadas, especialmente `GET /api/progreso`, deben quedar fuera de la caché pública. Activar ISR ampliamente sin exclusiones sería incompatible con D-09 y D-22.

### BotID en escrituras

Sí, está cubierto. La documentación admite inicialización universal con `initBotId()` para otros frameworks y comprobación mediante `checkBotId()` en el servidor. La documentación actual indica que Vercel enruta automáticamente sus solicitudes, sin exigir rewrites manuales. BotID Basic es gratuito en todos los planes. [Configuración](https://vercel.com/docs/botid/get-started), [planes de BotID](https://vercel.com/docs/botid).

Falta probarlo desplegado: una respuesta 501 local no demuestra que un navegador válido pueda escribir ni que una solicitud directa se rechace. D-12 no justifica elegir Next.js por exclusividad funcional.

### Imágenes para redes

Sí. `@vercel/og` funciona con cualquier framework desplegado en Vercel y admite el runtime Node. Astro puede exponer un endpoint propio. Next.js conserva una integración más directa con `next/og` y las convenciones de metadatos. [Generación OG de Vercel](https://vercel.com/docs/og-image-generation), [ImageResponse de Next.js](https://nextjs.org/docs/app/api-reference/functions/image-response).

Generarlas al compilar vuelve a exigir resolver su actualización tras moderar. Generarlas en el servidor no obliga a descargar React al visitante. En ambos casos faltan comprobar fuentes, empaquetado, actualización y protección de spoilers.

### Firebase en el servidor

Sí. La guía oficial de Astro demuestra un endpoint que extrae un token Bearer y llama a `firebase-admin/auth`. Eso permite mantener el contrato HTTP de D-09 y D-22. No hace falta adoptar las cookies del ejemplo. [Firebase con Astro](https://docs.astro.build/en/guides/backend/firebase/).

Permisos, sanciones, propiedad, idempotencia y barrera de borrado siguen siendo responsabilidad del proyecto en ambos frameworks. La prueba de credenciales de D-10 continúa pendiente.

### Preview por PR

Sí. Es una capacidad de la integración Git de Vercel, independiente de Next.js. Los previews deben mantener Firebase y credenciales de desarrollo. [Despliegues desde Git](https://vercel.com/docs/git).

## 4. ¿El visor sigue siendo razonable sin React?

Posición: Astro.

El alcance de la Etapa 2 no obliga a React. El prototipo ya demuestra estado compartido, búsqueda, selección, filtros y progreso mediante JavaScript del navegador. Astro permite scripts de cliente y componentes interactivos sin imponer React. [Scripts y eventos](https://docs.astro.build/en/guides/client-side-scripts/).

La objeción fuerte es de mantenimiento: trasladar el prototipo casi intacto conserva una coordinación manual entre estado y DOM que crecerá con lista accesible, detalles bajo demanda y sincronización.

El código actual ya concentra trabajo relevante en `sincronizarMarcadores`, `renderIndice`, `buscar` e `iniciar`. La búsqueda prepara su texto normalizado en la primera consulta; varios renderizados reconstruyen HTML. Eso requiere comprobar foco, selección y estados cuando cambian los datos. Evidencia: [búsqueda](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:1175>) y [actualización de marcadores](</C:/Users/Paul Ayala/Desktop/gtamap/diseno/prototipo/app.js:501>).

Aceptaría Astro con TypeScript si el visor tiene una fuente de estado explícita, transiciones comprobables y separación entre modelo, almacenamiento y actualización de la interfaz. No propondría construir un framework propio.

Si esa organización resulta más sencilla con componentes, Astro puede alojar un visor React. Preferiría una isla que coordine el visor completo antes que muchas islas que deban sincronizar mapa, filtros y progreso.

En ese escenario cambia la medición: Astro envía el runtime del framework de componentes junto con su código. Ya no corresponde atribuirle cero JavaScript de framework en el mapa. Las fichas sin componentes interactivos pueden conservar cero JavaScript. [Hidratación en Astro](https://docs.astro.build/en/guides/framework-components/#hydrating-interactive-components).

D-01 y D-04 deben separar dos elecciones: framework del sitio y organización del visor. Usar Next.js tampoco obliga técnicamente a reescribir Leaflet con react-leaflet.

## 5. Mantenimiento para una persona sola

Posición: falta información para declarar un ganador.

El argumento de que Astro reduce automáticamente el mantenimiento del framework no está demostrado.

La ventana solicitada es del 7 de diciembre de 2025 al 7 de diciembre de 2026:

| Proyecto | Cambios relevantes dentro del intervalo |
|---|---|
| Astro | Astro 6, publicado el 10 de marzo de 2026, cambió requisitos y dependencias y retiró APIs obsoletas. Astro 7, publicado el 22 de junio, cambió compilador, herramientas y tratamiento de espacios en plantillas. |
| Next.js | Se mantuvo en la familia 16 y publicó versiones menores. Next 16 salió el 21 de octubre de 2025, fuera del intervalo; no corresponde cargar su migración desde 15 a este último año. |

Fuentes: [Astro 6](https://astro.build/blog/astro-6/), [migración a Astro 6](https://docs.astro.build/en/guides/upgrade-to/v6/), [Astro 7](https://astro.build/blog/astro-7/), [migración a Astro 7](https://docs.astro.build/en/guides/upgrade-to/v7/), [soporte de Next.js](https://nextjs.org/support-policy).

Hay efectos concretos que sí importan aquí:

- Astro 7 puede eliminar espacios entre elementos inline que antes se conservaban. Una actualización puede exigir revisar plantillas sencillas.
- Astro permite elevar el mínimo de Node dentro de una familia LTS en una versión menor, y excepcionalmente en un parche por seguridad. [Política de actualización](https://docs.astro.build/en/upgrade-astro/).
- Next 16.4 recomienda Cache Components y los activa por defecto en proyectos nuevos. Adoptarlos en uno existente es una migración; no significa que toda actualización menor obligue a adoptarlos. [Next 16.4](https://nextjs.org/blog/next-16-4).
- Next informa una cadencia aproximada mensual de releases de seguridad. Eso exige seguimiento, aunque no implica modificar código propio cada mes. [Programa de seguridad](https://nextjs.org/blog/how-were-using-ai-to-make-nextjs-more-secure).

Los mínimos del informe son correctos para las versiones probadas: Next 16 requiere Node ≥20.9.0 y Astro 7.4.14 requiere Node ≥22.23.4. El Node 22.14 local no satisface Astro. Vercel ofrece Node 26, 24 y 22; eso confirma disponibilidad, pero no verifica qué runtime ejecuta este proyecto concreto. [Next 16](https://nextjs.org/docs/app/guides/upgrading/version-16), [instalación de Astro](https://docs.astro.build/en/install-and-setup/), [Node en Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

Contar versiones mayores no mide horas de mantenimiento. Para una persona, pesan más las APIs utilizadas, las integraciones experimentales y la cantidad de código propio que debe conservar. Astro puede simplificar las páginas públicas; Next puede simplificar publicación y metadatos. No hay datos para convertir ese balance en una frecuencia de cambios de código.

## 6. Riesgos de migrar más tarde

Posición: falta información sobre el coste; el riesgo puede reducirse ahora.

Migrar después de la Etapa 3 será más caro que decidir ahora, porque habrá publicación, cuentas y progreso sincronizado funcionando. Lo costoso será trasladar componentes, ciclos de vida, caché, metadatos y pruebas.

La dirección de la migración cambia qué se pierde:

- De Astro a Next.js habrá que adaptar plantillas y carga del visor. Un visor React dentro de Astro facilitaría reutilizar componentes.
- De Next.js a Astro habrá que sustituir las convenciones de rutas, caché y metadatos utilizadas. Acoplar la lógica del producto a Server Actions aumentaría ese trabajo; las rutas HTTP previstas permiten conservar contratos más independientes.

Firebase, los identificadores y el protocolo de progreso no necesitan cambiar por elegir otro framework. Tampoco hace falta cambiar de dominio. Conservar el origen ayuda a mantener `localStorage`, pero hay que preservar claves, formato y migraciones: el mismo dominio no vuelve compatibles dos formatos distintos.

Reduciría ese riesgo con separaciones pequeñas:

- Protocolo de progreso, identidad y validación en módulos independientes del framework.
- Lógica de cambios públicos separada de la llamada concreta de invalidación.
- Contratos HTTP y URLs públicas estables.
- Una sola implementación activa y pruebas de los comportamientos que deben sobrevivir.

No construiría una abstracción general para soportar ambos frameworks.

Para esta vuelta mantendría D-01 reabierta hasta resolver dos pruebas acotadas: publicación real tras moderar y funcionamiento de una porción representativa del visor. Next.js sigue siendo la decisión vigente, pero la medición actual no le concede una victoria técnica. Si Astro demuestra publicación correcta y cumple los requisitos del visor, su ahorro de JavaScript es un argumento sustancial para adoptarlo.

## Datos [verificar] de D-01

- Regeneración a pedido en Astro: confirmado con condiciones. El adaptador ofrece ISR e invalidación por URL. No actualiza por sí solo archivos generados al compilar. [Fuente](https://docs.astro.build/en/guides/integrations-guide/vercel/#isr).
- Caché con purga por etiquetas: confirmado con ajuste. Existe mediante el proveedor CDN de Vercel, que sigue siendo experimental; su invalidación por etiquetas es diferida. [Fuente](https://docs.astro.build/en/guides/caching/#vercel).
- BotID en Astro: confirmado documentalmente mediante las APIs universales de cliente y servidor. Falta la prueba desplegada del proyecto. [Fuente](https://vercel.com/docs/botid/get-started).
- Imágenes sociales por punto: confirmado. Astro puede utilizar `@vercel/og` en un endpoint Node; queda por implementar su actualización y protección de spoilers. [Fuente](https://vercel.com/docs/og-image-generation).
- Mantenimiento del último año: corregido. Astro también tuvo cambios incompatibles relevantes; no se ha demostrado que exija menos mantenimiento. La migración mayor de Next 16 ocurrió antes del intervalo solicitado. [Astro 7](https://docs.astro.build/en/guides/upgrade-to/v7/), [soporte de Next.js](https://nextjs.org/support-policy).
- Node mínimo de Astro: confirmado para 7.4.14, ≥22.23.4. Conviene atribuir el mínimo exacto a la versión probada. [Fuente](https://docs.astro.build/en/install-and-setup/).
- “Vercel usa Node 26 en este proyecto”: no verificado independientemente. Está confirmada su disponibilidad; faltan el registro del build y la versión ejecutada por una función. [Fuente](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).