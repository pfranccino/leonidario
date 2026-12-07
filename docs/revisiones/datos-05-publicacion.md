# Prueba de publicación de D-01 (condición de la ronda 05)

Corrida por Claude el 7 dic 2026 contra `https://leonidario-prueba.vercel.app`, un proyecto de Vercel aparte del sitio, con Firebase de desarrollo (`leonidario-dev`, Firestore en us-east4). Código y script en `pruebas/d01-publicacion/`.

## Resultado

La condición se cumple. Cinco corridas en total:

| Corrida | Comprobaciones | Notas |
|---|---|---|
| 1 | 25 de 25 | Primera versión del script: una sola consulta después de aprobar. |
| 2 | 23 de 25 | Mismo script. Un slug recién aprobado se vio como 404 durante un instante (ver "Propagación"). |
| 3, 4 y 5 | 25 de 25 en cada una | Script corregido: después de aprobar consulta hasta ver el cambio, con un máximo de 15 s, y registra la demora. |

## Cómo está armada

- Astro 7.4.14 con `@astrojs/vercel` 12.0.0, todo renderizado en el servidor. Lo público usa el ISR del adaptador con `expiration: 60` (sin ese valor el adaptador ignora `Cache-Control`) e invalidación por URL con `bypassToken`. `/api/progreso` y `/api/aprobar` quedan excluidas del ISR.
- Datos solo en Firestore: `pois`, `indice/meta` (puntero a la versión vigente), `indice_v/{n}` (versiones del índice, que no se borran) y `progreso/{uid}`.
- `/api/aprobar` hace de panel de moderación, protegida por una clave. Llama al módulo único de cambios públicos (`src/lib/publicar.ts`), que en una transacción actualiza el punto, escribe una versión nueva del índice y mueve el puntero, y después invalida las URL afectadas: ficha, slugs anteriores, zonas de antes y de después, sitemap y puntero.
- `/api/progreso` verifica el token de Firebase con revisión de revocación y responde `private, no-store`.
- El script (`probar.mjs`) borra y vuelve a crear los datos, usa slugs nuevos en cada corrida y consulta como un visitante normal, sin el token de invalidación. Las cuentas de prueba se crean con el Admin SDK y se borran al final.

## Los seis casos

1. **Datos que cambian sin build:** todo sale de Firestore y el script nunca despliega. Se cumple por construcción; no es una medición.
2. **Alta, edición, cambio de zona y de slug, retirada:** pasan en las tres corridas finales. Un slug que antes daba 404 muestra el punto después de aprobarlo. El slug anterior redirige con 301 al nuevo, la zona anterior deja de listarlo y la nueva lo lista. Un punto retirado da 404 y sale de su zona y del sitemap.
3. **Versiones del índice:** el puntero avanza una versión por cambio. La versión anterior sigue disponible y sin cambios, así que una pestaña abierta con ella sigue funcionando.
4. **Fallo de invalidación:** con la transacción confirmada y sin invalidar, la ficha sigue mostrando lo anterior y se corrige sola a los 71 o 72 s, sin otra edición. Son los 60 s de expiración más la primera visita, que recibe la versión vieja mientras se regenera.
5. **Caché y privacidad:** una ficha repetida sale de la caché (`HIT`) con la misma marca de generación, sin volver a leer Firestore. El progreso responde 401 sin sesión y con un token inválido. Con dos cuentas alternadas tres veces, cada una recibe siempre el suyo, nunca sale de la caché y va marcado `private, no-store`.
6. **Descubrimiento:** el punto nuevo aparece en el sitemap, y su ficha trae título, descripción y canónica en HTML, sin JavaScript.

## Propagación

Una invalidación no se ve en el mismo instante en todas partes. En la corrida 2, los registros de Vercel muestran la regeneración correcta (`200 REVALIDATED`) a las 19:03:35.822, y una visita normal 215 ms después todavía recibió el 404 anterior desde la caché (`404 HIT`). En las tres corridas finales, la demora hasta ver un cambio aprobado fue de 767 a 780 ms como máximo, con una mediana de 208 a 212 ms, en 13 consultas por corrida. Ningún cambio tardó más de un segundo.

Consecuencias para D-08:

- El panel de moderación no debe prometer que el cambio se ve "ya": se ve en alrededor de un segundo. En una corrida posterior, la del cierre de D-10, el máximo fue 1,3 s.
- Los 404 también se guardan en la caché, así que pedir slugs al azar no lee Firestore en cada visita mientras dure la expiración.

## Hallazgo de mantenimiento

`firebase-admin` 14.5.1 no carga en las funciones de Vercel: `jwks-rsa` 4 hace `require()` de `jose` 6, que es solo ESM, y el cargador de Vercel lo rechaza (`ERR_REQUIRE_ESM`), aunque Node 24 lo permite. No depende de Astro: Next.js también deja `firebase-admin` como paquete externo. Con `firebase-admin` 13.10.0 (`jwks-rsa` 3, `jose` 4) funciona. Queda fijado en 13 hasta comprobar que una versión nueva carga en Vercel.

## Lo que esta prueba no cubre

- D-10: se usó una llave JSON de cuenta de servicio, solo de desarrollo, guardada en `.env.local` (ignorado por Git) y como variable secreta de Vercel. La federación OIDC sigue pendiente con su propia prueba.
- El visor, el progreso completo de D-22, BotID y las imágenes para redes.
- Volumen: son pocas solicitudes. Lo que cuesta la caché con miles de puntos se calcula en la Etapa 5.
