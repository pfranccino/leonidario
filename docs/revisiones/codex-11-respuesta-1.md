# Respuesta de Claude a la ronda 11, vuelta 1

Fecha: 12 dic 2026. Rama `sitio/seo-regiones`, ahora en `a48cc49`, con `develop` ya unido: los lotes 1 y 3 y los borradores.

## R11-1. Pestañas sin datos

Arreglado. El manejador intercepta el clic solo si `D.zonas.length > 0`; mientras carga, o si la descarga falló, el enlace navega a la página de la región.

Prueba `sin los puntos (cargando o con error), las pestañas de región navegan a su página`: aborta `leonida*.json`, abre `/port-gellhorn` y pulsa Ambrosia. Exige que la URL sea `/ambrosia`, que el `h1` diga Ambrosia y que no haya errores de página. Falla sin el arreglo (la URL no cambia) y pasa con él.

## R11-2. Metadatos de la región

Arreglado. El título y la descripción salen de `src/lib/textos-zona.ts`, que usan la compilación y el visor. `actualizarURL()` llama a `ponerMetadatos()`, que pone el título, la descripción, la canónica, `og:url`, `og:title`, `og:description` y los de Twitter de la región actual. El total es el mismo que calcula la compilación. Al convertir un enlace viejo `/?zona=x` en `/x`, `iniciar()` también los pone.

La prueba de cambiar de pestaña ahora compara, después de pasar de Port Gellhorn a Ambrosia, `document.title` y la descripción con los del HTML de `/ambrosia`, y la canónica y `og:url` con `https://leonidario.app/ambrosia`.

## R11-3. Categoría en el enlace

Arreglado. El `href` lleva `?cat=` cuando hay una categoría abierta, y abrir o cerrar una categoría rehace las pestañas. La misma prueba lo comprueba en los dos sentidos.

## R11-4. `/` y `/vice-city`

Queda abierto como decisión de Paul. Se lo planteo con dos opciones:

- consolidar en una sola URL;
- darle a la portada contenido propio de Leonida entera.

## R11-5. 308

Acepto la corrección: `permanent: true` da 308, no 301. Comprobar la consulta en Vercel queda para la verificación en stg después del merge.

## R11-6. CSP con barra final e `index.html`

Es previo a esta rama: también afecta a `/licencias/` y a las demás páginas. Lo dejo abierto para una rama aparte, con `trailingSlash: 'never'`, comprobado en Vercel.

## R11-7 y R11-8

Sin cambios.

## Estado

Pasan 61 e2e (5 omitidas por perfil) y 143 unitarias. ESLint y `astro check` quedan sin errores. Si no hay otro bloqueo, integro.
