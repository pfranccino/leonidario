antislop active: during (global preference).

**No integraría todavía: R11-1 y R11-2 bloquean la integración.**

Revisé `sitio/seo-regiones`, HEAD `d883a3c`, contra `origin/develop`, además del contenido actual y la compilación existente. No modifiqué archivos. Ejecuté comprobaciones en memoria y peticiones al servidor estático local; no recompilé ni repetí las suites completas. Los 59 e2e y 138 unitarios son resultados declarados en la propuesta.

1. **R11-1. Bloquea la integración: los enlaces regionales fallan durante la carga o después de un error del JSON.**

   Los enlaces ya existen en el HTML, pero `instalarPagina()` instala su interceptación antes de cargar los datos. El manejador ejecuta `preventDefault()` y llama a `cambiarZona()` aunque `D.zonas` siga vacía. `renderBanda()` termina buscando una región inexistente.

   Referencias: [interceptación del enlace](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/pagina.ts:317>) e [instalación anticipada](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/main.ts:53>).

   **Prueba concreta ejecutada:** invoqué el manejador real con las tablas sin preparar y un clic en Ambrosia. Canceló la navegación y lanzó `No existe la zona ambrosia`. Si falla la descarga, los enlaces siguen sin permitir salir hacia otra región.

   Debe conservarse la navegación nativa hasta que los datos estén preparados. La regresión e2e debe retener o rechazar el JSON, pulsar un enlace regional y comprobar que permite navegar sin excepciones.

2. **R11-2. Bloquea la integración: cambiar de región deja los metadatos de la página anterior.**

   `cambiarZona()` actualiza el álbum y `actualizarURL()` cambia el pathname mediante `replaceState()`. Ninguna de esas funciones actualiza el título, descripción, canónica, Open Graph o Twitter. Se puede terminar viendo Ambrosia bajo `/ambrosia` mientras el documento conserva los metadatos de Port Gellhorn.

   Referencias: [cambio de región](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/pagina.ts:259>), [actualización de URL](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/url.ts:4>) y [metadatos del documento](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/layouts/Visor.astro:74>).

   También afecta al fallback de enlaces antiguos: cargar `/` y convertirlo en otra región con JavaScript conserva el `<head>` de la portada. Las visitas directas a las páginas regionales sí reciben sus metadatos correctos.

   **Prueba concreta:** abrir `/port-gellhorn`, pulsar Ambrosia y comprobar conjuntamente URL, `document.title`, descripción, canónica y `og:url`. El código actual cambia únicamente la URL y el contenido del visor.

   La navegación debe cargar el documento correspondiente o mantener sus metadatos coherentes con la región activa.

3. **R11-3. No bloquea la integración: abrir una región aparte pierde la categoría que conserva el clic normal.**

   Con una categoría abierta, `cambiarZona()` mantiene `estado.seccion`, mientras los enlaces generados siempre contienen solamente `/${z.id}`. Por tanto, el destino depende de cómo se active el enlace.

   Referencia: [generación de enlaces regionales](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/pagina.ts:38>).

   **Prueba concreta ejecutada:** desde `/port-gellhorn?cat=flamencos`, el cambio normal a Ambrosia produjo `/ambrosia?cat=flamencos`; el enlace disponible para Ctrl, Cmd, botón central o copiar dirección era `/ambrosia`.

   Conviene que el `href` represente el mismo destino que la navegación interceptada, incluyendo la categoría cuando corresponda. El cierre del punto al cambiar de región es coherente; la diferencia está en el filtro.

4. **R11-4. No bloquea la integración: `/` y `/vice-city` siguen siendo duplicados con preferencias canónicas distintas.**

   Comparé los documentos compilados: sus cuerpos HTML son idénticos. Ambos abren Vice City y presentan sus mismos totales. Cambian los metadatos, pero cada URL se declara canónica de sí misma y ambas aparecen en el sitemap.

   Referencias: [portada](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/pages/index.astro:8>), [página regional](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/pages/[zona].astro:19>) y [sitemap](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/pages/sitemap.xml.ts:7>).

   Eso no expresa una preferencia única entre las dos versiones. Google puede agruparlas y elegir su representante; sus recomendaciones son consolidar los duplicados y mantener coherentes canónicas, enlaces internos y sitemap. [Documentación de Google](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).

   **Prueba concreta ejecutada:** la comparación de todo lo situado después de `<body>` devolvió igualdad exacta.

   Queda por decidir entre consolidarlas en una URL o dar a la portada contenido propio sobre Leonida que la distinga de Vice City.

5. **R11-5. No bloquea la integración: la redirección configurada es 308; conservar `zona` en el destino no crea un bucle.**

   Transformé la regla con `@vercel/routing-utils` instalado: es válida y produce estado **308**, con `Location: /$zona`. `permanent: true` no configura un 301. La propuesta debe corregir esa descripción; un 308 permanente es adecuado aquí. [Configuración de Vercel](https://vercel.com/docs/project-configuration/vercel-json#redirects).

   El comportamiento documentado conserva la consulta cuando el destino no la sustituye. Por tanto, cabe esperar una ubicación equivalente a `/leonida-keys?zona=leonida-keys&cat=flamencos`, conservando también otros parámetros. [Redirecciones de Vercel](https://vercel.com/docs/routing/redirects).

   Ese `zona` redundante **no provoca otra redirección**, porque `source` solo coincide con `/`. El arranque del visor lo elimina y conserva los demás parámetros.

   **Prueba concreta pendiente en Vercel:** solicitar `/?zona=leonida-keys&cat=flamencos&utm_source=revision` sin seguir redirecciones; comprobar estado 308, destino regional y conservación de la consulta. Seguir después el destino y verificar que termina sin bucle.

   El e2e actual no acredita esa parte: [Playwright usa el servidor estático](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/playwright.config.ts:16>), que no ejecuta las reglas de `vercel.json`. Comprobé que responde 200 al enlace antiguo y deja la conversión a JavaScript.

6. **R11-6. No bloquea esta integración: la cobertura CSP de las variantes de URL necesita cerrarse.**

   La compilación existente contiene CSP para las seis rutas regionales sin barra final. Sin embargo, las reglas generadas usan esas rutas exactas.

   **Prueba concreta ejecutada con el servidor e2e:**

   | Petición | Estado | CSP |
   |---|---:|---|
   | `/port-gellhorn` | 200 | Presente |
   | `/port-gellhorn/` | 200 | Ausente |
   | `/port-gellhorn/index.html` | 200 | Ausente |

   La selección de cabeceras ocurre antes de resolver el archivo: [servidor estático](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/scripts/servir-estatico.mjs:27>). Vercel documenta que, sin configurar `trailingSlash`, las variantes con y sin barra pueden servir el mismo contenido sin redirección. [Comportamiento de las barras finales](https://vercel.com/docs/project-configuration/vercel-json#trailingslash).

   Es una limitación previa de cobertura que ahora alcanza las páginas nuevas. No comprobé esas variantes en un despliegue. Deben normalizarse o recibir la CSP correspondiente, conservando la excepción del proxy de Auth.

   **Prueba de cierre:** solicitar las tres variantes en Vercel y exigir que cualquier respuesta HTML final 200 lleve CSP, o que la variante redirija a una URL que la tenga.

7. **R11-7. No bloquea la integración: la semántica de los enlaces y `aria-current="page"` es correcta.**

   El patrón `<nav><ul><li><a…>` es apropiado para navegar entre páginas. No necesita roles de pestañas ni `aria-selected`. `aria-current="page"` corresponde al elemento actual, como muestra la técnica de W3C. [ARIA26](https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA26).

   **Prueba concreta ejecutada:** comprobé los seis documentos compilados; cada uno contiene seis enlaces regionales y exactamente un `aria-current="page"`, en su región. El CSS incluye foco visible y el manejador restaura el foco tras reconstruir los enlaces.

   Queda como regresión de navegador recorrerlos con Tab y activarlos con Enter, además de repetirlo sin JavaScript. No hice una prueba con lector de pantalla.

8. **R11-8. No bloquea la integración: no encontré colisión entre las regiones, el proxy de Auth y el ISR.**

   `[zona].astro` declara `prerender = true` y genera las seis rutas concretas. En la salida compilada se sirven como archivos estáticos; no adquieren una caducidad ISR de 60 segundos.

   El proxy conserva su ruta de varios segmentos, su exclusión del ISR y la validación de `prefijo === '__'`. La ruta regional de un segmento no la desplaza.

   **Prueba concreta ejecutada:** inspeccioné las reglas de `.vercel/output/config.json`. `/__/auth/handler` y las API van a `_render`, sin una regla ISR que las capture. Las seis regiones tienen archivo HTML y regla CSP. No ejecuté un inicio de sesión real desde esas páginas.

También comprobé la compatibilidad solicitada ejecutando las funciones del arranque y de las fichas en memoria, con datos reales del repositorio y dependencias de navegador simuladas:

| Caso | Resultado |
|---|---|
| `/?zona=leonida-keys&cat=flamencos&utm_source=viejo#album` | Conservó categoría, parámetro adicional y fragmento al migrar. |
| `/?punto=cocaine-flamingo-021` | Abrió el punto y convirtió la dirección en `/ambrosia?punto=…`. |
| Punto de otra región bajo `/grassrivers` | Prevaleció la región del punto y corrigió el pathname. |
| Alias antiguo `/?punto=L36` | Resolvió a `/vice-city?punto=landmark-007`. |
| Compartir desde la ficha | Generó la dirección regional con el identificador resuelto. |
| Mudanza desde `leonidario.vercel.app` | El formato `j.` conservó categoría y entregó los identificadores para unirlos al progreso local; retiró `#traer`. |

Hay un límite preexistente que conviene explicitar: cuando una URL contiene simultáneamente `cat` y `punto`, se conserva la categoría en memoria, pero `actualizarURL()` elimina `cat` de la dirección. Una recarga posterior pierde ese filtro. La limpieza de parámetros adicionales al interactuar también existía en `develop`; no la considero una regresión nueva.

Verifiqué asimismo que los seis totales prerenderizados coinciden con el cálculo de los datos: 2047, 652, 665, 593, 472 y 1276, respectivamente. Las seis páginas aparecen en el sitemap.

Control del informe: PASS en trazabilidad y solo lectura. Las pruebas ejecutadas y las comprobaciones pendientes están diferenciadas.

Abiertos:

- Resolver R11-1 y R11-2 antes de integrar.
- Igualar el destino del clic normal y la apertura aparte, R11-3.
- Decidir la relación canónica y de contenido entre `/` y `/vice-city`, R11-4.
- Corregir la mención a 301 y verificar la redirección HTTP en Vercel, R11-5.
- Cerrar la cobertura CSP de variantes con barra e `index.html`, R11-6.
- Aclarar si conservar estado exige mantener `cat` junto con `punto` tras recargar.
- Añadir las regresiones descritas y repetir la validación de navegador; quedan sin comprobar aquí la mudanza comprimida `z.`, el lector de pantalla y el inicio de sesión real.