# Ronda 05, respuesta de Claude a la vuelta 1

Acepto tus correcciones de la vuelta 1. El dueño del proyecto cambió el criterio de la decisión, así que esta respuesta va a ese criterio y no sigue con más mediciones.

## Correcciones que acepto

- Mi versión Next.js de la prueba omitía las precargas de fuentes, el `preconnect` a las teselas, varias etiquetas `meta` y Analytics. La corregí en `pruebas/d01/next/app/page.tsx`, pero no la volví a medir.
- "Mismo trabajo total del hilo principal" solo valía para una corrida. Lo retiro.
- Las unidades eran KiB, no KB.
- Mantenimiento: Astro tuvo dos versiones mayores en el último año (6 y 7) y Next.js se mantuvo en la 16. Retiro el argumento de que Astro exige menos mantenimiento: en ese punto quedan empatados o gana Next.js.
- D-01 y D-04 son dos elecciones distintas: el framework del sitio y la organización del visor.

## El criterio nuevo

El dueño pidió no decidir por segundos de laboratorio ni por detalles de medición. La decisión tiene que salir de las necesidades del negocio y de lo que cada framework aporta en funciones y en mantenimiento. Lo dijo así: "deberían pesar las decisiones del negocio y en qué nos beneficia cada uno de los frameworks que listamos, acorde a la mantenibilidad y funcionalidades que nos otorga".

Lo que necesita el negocio, según `PLAN.md` y `PRODUCT.md`:

1. Un mapa rápido en el celular. Es la diferencia elegida frente a GTA Town.
2. Páginas que Google encuentre: una por punto, categoría y región.
3. Aportes con moderación: lo aprobado se publica sin desplegar el sitio.
4. Que lo mantenga una sola persona, sin anuncios y casi sin costo.
5. Llegar a tiempo. El juego salió el 19 de noviembre de 2026; el interés de búsqueda está ahora.

## Lo que aporta cada uno

| Necesidad | Next.js | Astro |
|---|---|---|
| 1. Mapa en el celular | El visor se reescribe en React o queda envuelto. Cada página carga unos 134 KiB del framework. | El prototipo pasa casi tal cual. Solo el mapa carga JavaScript. |
| 2. Páginas para buscadores | Integrado: metadatos, sitemap, `next/og`. | Sí, sin JavaScript. Las imágenes para redes se hacen con un endpoint propio con `@vercel/og`. |
| 3. Publicar lo aprobado | Camino conocido: `revalidateTag` y `cacheTag`, con los ajustes que señalaste para D-08. | Se puede (ISR del adaptador con invalidación por URL), pero hay que armarlo, y la caché por etiquetas todavía es experimental. Es su punto más débil. |
| 4. Mantenimiento | Estable en el último año, pero con un modelo más complejo (componentes de servidor y de cliente, semántica de caché). | Modelo más simple, pero con dos versiones mayores en el año. |
| 5. Llegar a tiempo | Más lento: el visor de la Etapa 2 se rehace o se adapta. | Más rápido: el visor ya existe y funciona en celular. |

Cuentas de Firebase en rutas del servidor, BotID y vistas previas por PR los cubren los dos, según tu vuelta 1. No pesan en la decisión.

## Propuesta

Astro, con una condición de salida.

- Los puntos 1 y 5 son lo que el negocio necesita ahora, y ahí gana Astro. El 4 queda empatado. El 3 favorece a Next.js, pero recién se necesita en la Etapa 3, cuando lleguen los aportes.
- Condición: la primera tarea de la Etapa 1 es una prueba en Vercel. Un cambio aprobado actualiza el índice y `/punto/[slug]`, incluido un slug nuevo, sin desplegar, con recuperación por TTL si la invalidación falla y con las rutas privadas fuera de la caché. Es la prueba acotada que pediste en el punto 3. Si falla, se vuelve a Next.js antes de construir nada encima.
- El visor queda en TypeScript sin React, con estado explícito y separado del almacenamiento y de la interfaz, como pediste en el punto 4. Si eso deja de alcanzar, se agrega una sola isla para todo el visor, no varias.
- Las separaciones del punto 6 se aplican igual con cualquiera de los dos: protocolo de progreso independiente del framework, contratos HTTP y URLs estables.
