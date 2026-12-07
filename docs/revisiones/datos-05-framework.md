# Datos para la ronda 05: Next.js o Astro (D-01)

Medido por Claude el 7 dic 2026 en la rama `prueba/d01-framework`, carpeta `pruebas/d01/`. Son mediciones de laboratorio en local, no de un celular real ni de la CDN de Vercel.

## Qué se comparó

Las dos pruebas hacen lo mismo, con el mismo código y los mismos datos:

- Mapa (`/`): el prototipo publicado (`diseno/prototipo/index.html`, `app.js`, Leaflet y Markercluster) sin cambios. En Astro la página es el HTML del prototipo tal cual. En Next.js va dentro de una página del App Router: los scripts y estilos de la cabeza pasan a elementos de React y el cuerpo se inserta como HTML. Ninguna de las dos reescribe el visor. Hacerlo en React, como pide D-04 con react-leaflet, sería trabajo aparte que esta prueba no mide.
- Página por punto (`/punto/[slug]`): HTML estático generado al compilar para los 9.374 puntos que no son de misión, con título, descripción, datos, enlace al mapa y fuente. Mismo marcado y mismo CSS en ambas.
- Ruta de escritura (`POST /api/aportes`): devuelve 501. Solo comprueba que compila como función del servidor.

Versiones: Next.js 16.5.1 con React 19.3.1; Astro 7.4.14 con `@astrojs/vercel` 12.0.0. Las dos sin ajustes de rendimiento.

Cómo repetirlo:

```
python pruebas/d01/comun/preparar.py
cd pruebas/d01/next && npm ci && npm run build && npm start          # puerto 4100
cd pruebas/d01/astro && npm ci && npx -y node@24 node_modules/astro/bin/astro.mjs build
npx -y serve@14 -l 4200 pruebas/d01/astro/.vercel/output/static
python pruebas/d01/comun/medir_bytes.py http://localhost:4100 http://localhost:4200
```

Los dos servidores comprimen con gzip. En Vercel sería brotli, algo más chico para ambos.

## Compilación

| | Next.js | Astro |
|---|---:|---:|
| Tiempo de compilación, 9.374 páginas por punto | 41 s | 51 s |
| Ruta de escritura como función | sí (`ƒ /api/aportes`, responde 501 en local) | sí (`_render.func`, ruta `/api/aportes`) |
| Node mínimo | 20.9.0 | 22.23.4 |

Astro 7 no compila con el Node 22.14 de esta máquina: hubo que usar Node 24. Vercel usa Node 26 en este proyecto, así que allá no cambia nada, pero es un requisito de mantenimiento.

## Bytes transferidos

Medidos con Playwright en Chromium a 390 × 844, caché fría. "Framework" es todo lo que no es del prototipo.

| Página | | Next.js | Astro |
|---|---|---:|---:|
| Mapa | JavaScript del framework | 133,7 KB | 0 |
| Mapa | HTML | 7,1 KB | 4,2 KB |
| Mapa | Prototipo (código, estilos, fuentes, datos) | 537,6 KB | 521,6 KB |
| Página por punto | JavaScript del framework | 133,7 KB | 0 |
| Página por punto | HTML | 2,4 KB | 0,6 KB |

En la página por punto, Next.js manda 134 KB de JavaScript para una página que no tiene nada interactivo. La diferencia en "Prototipo" son los mismos archivos comprimidos por servidores distintos.

En las dos el mapa funciona igual: 24 láminas en la página asomada, 6 pestañas de zona, tema aplicado antes de pintar y sin errores en la consola.

## Lighthouse

Lighthouse 12.8.2, perfil móvil, aceleración simulada (la misma de la ronda 04), tres corridas por página. Los JSON quedan en `pruebas/d01/resultados/crudos/`, fuera del repositorio.

| Página | Métrica | Next.js (3 corridas) | Astro (3 corridas) |
|---|---|---|---|
| Mapa | Puntaje | 65 · 72 · 65 | 56 · 63 · 60 |
| Mapa | FCP | 1,8 s · 1,8 · 1,8 | 1,3 s · 1,3 · 1,3 |
| Mapa | LCP | 8,1 s · 8,1 · 8,1 | 6,8 s · 6,8 · 6,8 |
| Mapa | TBT | 360 ms · 180 · 380 | 910 ms · 510 · 630 |
| Mapa | Peso total | 942 KiB | 785 KiB |
| Punto | Puntaje | 97 · 98 · 96 | 100 · 100 · 100 |
| Punto | LCP | 2,1 s · 2,0 · 2,0 | 0,8 s · 0,8 · 0,8 |
| Punto | TBT | 160 ms · 140 · 210 | 0 · 0 · 0 |
| Punto | Peso total | 141 KiB | 4 KiB |

El mapa de Astro pinta antes (FCP 0,5 s menos, LCP 1,3 s menos), pero bloquea más y por eso tiene peor puntaje. El trabajo total del hilo principal es igual en las dos (2,1 s en la corrida 2). Next.js gasta 317 ms en su propio código. En Astro aparece una tarea larga de 722 ms, a los 848 ms, que Lighthouse no atribuye a ningún script. Probablemente es el primer estilo y diseño del mismo HTML y CSS del prototipo, que en Next.js ocurre en otro momento y repartido. No está comprobado: hace falta una traza para atribuirla. Hasta entonces, la diferencia de TBT no se puede cargar a ninguno de los dos frameworks.

## Lo que la prueba no mide

- El visor reescrito en React, que es lo que D-04 y D-08 suponen para la Etapa 2.
- La regeneración a pedido de páginas y del JSON cuando cambia un punto (`revalidateTag` en Next.js; en Astro, ISR del adaptador de Vercel o caché por encabezados).
- Imágenes para redes generadas por punto.
- BotID en las rutas de escritura.
- El comportamiento en la CDN de Vercel y en un celular real.
