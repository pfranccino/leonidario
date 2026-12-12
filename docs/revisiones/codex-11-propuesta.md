# Ronda 11: páginas por región

Fecha: 12 dic 2026. Rama `sitio/seo-regiones`, commit `d883a3c`, en el worktree `C:\Users\Paul Ayala\Desktop\gtamap-perf`. Compara con `origin/develop`: `git -C ../gtamap-perf diff origin/develop...sitio/seo-regiones`.

Viene de N6 de la ronda 10 ("URLs regionales: revisión aparte. Mantener enlaces existentes y conservar cat, punto y demás estado al migrarlos. Cada página necesita contenido y metadatos coherentes con su región").

## Qué cambia

- `src/pages/index.astro` pasa a `src/layouts/Visor.astro`. La portada (`/`) y `src/pages/[zona].astro` lo usan: seis páginas prerenderizadas, con título, descripción, canónica y totales propios.
- Las pestañas de zona son `<a href="/<zona>">`, ya en el HTML. Un clic normal cambia de zona sin recargar; con Ctrl, Cmd, Shift o el botón del medio se abren aparte.
- `url.ts`: la dirección es `/<zona>` más `?punto=` o `?cat=`.
- `/?zona=x` pasa a `/x` conservando lo demás: hay una redirección 301 en `vercel.json` (`has` de consulta) y el visor también lo hace con `replaceState` cuando no hay servidor de por medio.
- `sitemap.xml` lista las seis regiones.

## Qué pido

Revisa correctitud, SEO y compatibilidad:

1. Enlaces existentes: `/?zona=`, `/?punto=`, `/?zona=&cat=`, la mudanza desde leonidario.vercel.app (`public/arranque/mudanza.js`) y los enlaces compartidos desde la ficha.
2. Si la redirección de `vercel.json` conserva la consulta, y si quedar con `?zona=` repetido en el destino es un problema.
3. Contenido duplicado entre `/` y `/vice-city`, y si las canónicas son las correctas.
4. Accesibilidad de las pestañas como enlaces con `aria-current="page"`.
5. CSP, ISR y rutas del adaptador de Vercel con la nueva ruta dinámica `[zona]` junto a `[prefijo]/auth/...`.

Pruebas: 59 e2e pasan, 5 omitidas por perfil, y 138 unitarias.

Formato: en español y en solo lectura. Numera los puntos como R11-1, R11-2, ... con su prioridad (bloquea o no bloquea la integración) y una prueba concreta para cada uno. Al final, una lista de abiertos.
