antislop active: during (global preference).

**R11-1 y R11-2 quedan cerrados. No encontré nuevos bloqueos para integrar. R11-3 está corregido parcialmente y sigue siendo no bloqueante.**

Leí los tres documentos y revisé `git log d883a3c..HEAD`, hasta `a48cc49`, incluidos los cambios incorporados desde `develop`. No modifiqué archivos. Ejecuté comprobaciones en memoria del código TypeScript real, con datos del repositorio y dependencias de navegador simuladas, y examiné la compilación existente. No recompilé ni repetí Playwright, Vitest, ESLint o `astro check`: los 61 e2e, 143 unitarios y demás resultados siguen siendo los declarados en la respuesta.

1. **R11-1. Cerrado: los enlaces conservan la navegación nativa mientras faltan los datos.**

   La [condición del manejador](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/pagina.ts:321>) exige ahora `D.zonas.length > 0` antes de cancelar el enlace y ejecutar `cambiarZona()`.

   **Prueba concreta ejecutada:** invoqué el manejador real con las tablas vacías y ejecuté el arranque con la petición del JSON pendiente y rechazada. En los tres casos, pulsar Ambrosia no ejecutó `preventDefault()` ni lanzó excepciones. Con los datos preparados, el clic sí se interceptó y actualizó la dirección a `/ambrosia`.

   La [regresión e2e añadida](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/pruebas/e2e/visor.spec.ts:51>) comprueba el fallo de descarga y la navegación al documento regional. No la ejecuté aquí en navegador.

2. **R11-2. Cerrado: los campos señalados toman los metadatos de la región activa.**

   [ponerMetadatos()](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/url.ts:15>) actualiza título, descripción, canónica, `og:url`, título y descripción de Open Graph y Twitter. Se llama desde `actualizarURL()` y desde el [arranque regional](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/main.ts:138>). Los textos se comparten con la generación de las páginas.

   **Prueba concreta ejecutada:** el clic Port Gellhorn → Ambrosia dejó el título y las siete etiquetas iguales a los del HTML compilado de Ambrosia. Repetí la comparación para las seis regiones, sin diferencias.

   También ejecuté estos arranques y comprobé los mismos campos:

   | Entrada | Resultado |
   |---|---|
   | `/?zona=leonida-keys&cat=flamencos` | `/leonida-keys?cat=flamencos`, con metadatos de Keys. |
   | `/?punto=cocaine-flamingo-021` | `/ambrosia?punto=cocaine-flamingo-021`, con metadatos de Ambrosia. |
   | `/grassrivers?punto=cocaine-flamingo-021` | Corrigió dirección y metadatos a Ambrosia. |
   | `/?punto=L36` | `/vice-city?punto=landmark-007`, con metadatos de Vice City. |

3. **R11-3. Parcialmente corregido. No bloquea la integración: ocultar un grupo deja una categoría antigua en los enlaces.**

   Abrir y cerrar una categoría mediante su cabecera ya reconstruye los enlaces correctamente. Sin embargo, el [manejador de filtros](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/src/visor/pagina.ts:330>) puede poner `estado.seccion = null` sin llamar a `renderZonas()`.

   **Prueba concreta ejecutada:** abrí Flamencos y oculté su grupo, Coleccionables. La categoría quedó cerrada y desapareció de la dirección activa, pero el enlace a Ambrosia conservó `/ambrosia?cat=flamencos`. Al pulsarlo normalmente, el manejador produjo `/ambrosia`.

   Por tanto, copiar el enlace o abrirlo aparte todavía puede llevar a un destino distinto del clic normal. Falta reconstruir los enlaces cuando un filtro cierra la categoría y cubrir esa secuencia con una regresión.

4. **R11-4. Abierto. No bloquea la integración: continúa pendiente la decisión sobre `/` y `/vice-city`.**

   **Prueba concreta ejecutada:** los cuerpos HTML compilados siguen siendo idénticos; cada documento conserva su propia canónica y ambas direcciones aparecen en el sitemap.

   La respuesta reconoce correctamente que queda por decidir entre consolidarlas o distinguir el contenido de la portada. Esta vuelta no resuelve ese punto.

5. **R11-5. Abierto para verificación en Vercel. No bloquea la integración.**

   La respuesta acepta la corrección de 301 a 308. La [regla de redirección](<C:/Users/Paul Ayala/Desktop/gtamap-perf/sitio/vercel.json:34>) permanece sin cambios.

   **Prueba concreta pendiente:** solicitar en stg `/?zona=leonida-keys&cat=flamencos&utm_source=revision`, comprobar el estado y `Location`, la conservación de los parámetros y la ausencia de bucle. No considero esta verificación HTTP acreditada por las pruebas contra el servidor estático.

6. **R11-6. Abierto. No bloquea esta integración: sigue pendiente la cobertura CSP de variantes de URL.**

   **Comprobación concreta ejecutada:** la salida compilada conserva reglas CSP para las seis rutas regionales exactas. No aparecen reglas adicionales para las variantes con barra final o `index.html`; la configuración de normalización tampoco cambió.

   Mantengo la prueba de cierre anterior: en Vercel, cualquier respuesta HTML final 200 de esas variantes debe llevar CSP, o la variante debe redirigir a una dirección que la tenga. La solución propuesta para otra rama aún debe verificarse allí.

7. **R11-7. Sin regresiones observadas. No bloquea la integración.**

   **Prueba concreta ejecutada:** los seis documentos compilados contienen seis enlaces regionales y exactamente un `aria-current="page"`. El manejador conserva la apertura aparte con Ctrl, Cmd, Shift y botón central, y restaura el foco tras el cambio interceptado.

   No repetí el recorrido con teclado ni una prueba con lector de pantalla.

8. **R11-8. Sin regresiones observadas. No bloquea la integración.**

   **Comprobación concreta ejecutada:** las seis regiones conservan sus archivos HTML estáticos. En la configuración compilada, las API y la ruta de Auth siguen dirigiéndose a `_render`; las regiones no pasan por una regla ISR.

   No encontré una colisión nueva entre las rutas regionales, el proxy de Auth y el ISR. No ejecuté un inicio de sesión real.

`git diff --check d883a3c..HEAD` terminó sin incidencias. El estado de los archivos versionados permaneció intacto.

Control del informe: PASS en trazabilidad y solo lectura; las pruebas ejecutadas y las verificaciones pendientes están diferenciadas.

Abiertos:

- Completar R11-3 al cerrar una categoría mediante el filtro de su grupo.
- Decidir la relación entre `/` y `/vice-city`, R11-4.
- Verificar la redirección y la consulta en Vercel, R11-5.
- Resolver y verificar la cobertura CSP de variantes, R11-6.
- Mantener el seguimiento previo de `cat` junto con `punto` tras recargar, la mudanza comprimida `z.`, el lector de pantalla y el inicio de sesión real.

**No queda ningún bloqueo de integración identificado en esta revisión.**