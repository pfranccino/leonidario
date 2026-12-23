# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Decidido en `docs/decisiones.md`: Astro 7 (TypeScript estricto) en Vercel, condicionado a la prueba de publicación (D-01, ronda 05), publicado en `leonidario.app` (D-01, D-17); Firebase Auth y Firestore en plan Spark (D-09, D-20); Leaflet en CRS.Simple con Leaflet.markercluster (D-04); teselas en archivos estáticos de Cloudflare Workers (D-05). Hay un prototipo publicado en `leonidario.app` (HTML y JavaScript sin framework, en `diseno/prototipo/`) con 9.471 puntos de fuentes abiertas; la aplicación definitiva en Next.js empieza en la Etapa 1.

## Users

Jugadores hispanohablantes de GTA VI. El juego salió el 19 de noviembre de 2026 para PS5 y Xbox Series X|S, sin versión de PC, así que juegan en la consola y consultan Leonidario en el celular, como segunda pantalla. Su tarea más frecuente: explorar la zona donde está su personaje y ver qué hay cerca.

Audiencias secundarias: personas que proponen puntos nuevos o correcciones, y una sola persona (el dueño) que modera.

## Product Purpose

Mapa interactivo de Leonida en español neutro para seguir el avance en el juego: qué hay en cada zona, qué ya encontraste y qué te falta. La comunidad propone puntos y correcciones, que pasan por moderación. Sin publicidad.

Éxito (inferido de la tarea principal, por confirmar con uso real): la persona ve qué le falta en la zona donde está y lo marca como encontrado desde el celular sin pelear con la interfaz.

## Positioning

Una herramienta de progreso pensada para el celular. GTA Town (gtatown.com) ya ofrece en español un mapa gratis y sin anuncios, con más de 9.000 lugares, progreso y lista de control; Leonidario tiene que resolver mejor el seguimiento del avance desde el celular mientras se juega. Además acepta aportes de la comunidad (GTA Town solo acepta reportes de errores), con datos bajo licencia abierta (propuesta: CC BY-SA 4.0, D-16).

## Operating Context

Se consulta en medio de una partida, en sesiones cortas e interrumpidas, con la atención repartida entre la tele y el teléfono, muchas veces con una sola mano libre. El mapa base sale de arte de Rockstar o de datos derivados (D-02), y es lo que más se ve en pantalla.

## Capabilities and Constraints

- Mapa con filtros (grupo, categoría, región, verificados, encontrados, spoilers), búsqueda, ficha del punto, progreso personal (en el navegador; sincronizado con la cuenta en la Etapa 3, D-22) y enlaces que guardan el estado del mapa.
- Regiones de Leonida: Vice City, Leonida Keys, Grassrivers, Port Gellhorn, Ambrosia, Mount Kalaga.
- Aportes con cuenta de Google y alias público; al inicio todo pasa por moderación.
- Por definir: taxonomía de categorías (D-06), fuente del mapa base (D-02), glifos de los íconos (D-03, marco propio con glifos de game-icons.net).
- Prohibido usar sprites, logos o tipografía del juego.
- Costo casi cero: lectura desde la CDN, Vercel Hobby, Firebase Spark.

## Brand Commitments

- Nombre: Leonidario, escrito en texto. El 6 dic 2026 el dueño aprobó usar la "L" de la marca, en su tipografía, como ícono de pestaña: es el primer logo. El 23 dic 2026 aprobó usar la misma "L" como ícono de la aplicación instalada. No se amplía a otros usos sin pedirlo.
- Voz: español neutro, tuteo, con humor de GTA (guiños e ironía ligera) sin perder claridad.
- Sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive.
- Se sentiría equivocado: imitar el estilo de Rockstar o de la web oficial del juego; parecer una app genérica de mapas; una interfaz que tape el mapa; parecer un portal de noticias gamer lleno de cajas.
- Directrices de arte del dueño, heredadas de sus otros proyectos: cada decisión visual con su motivo en una línea; un acento de color con significado, nunca decorativo; tokens en modo claro y oscuro con contraste AA verificado; movimiento con propósito que respeta `prefers-reduced-motion`; objetivos táctiles de 44 px; sin rayas largas ni emojis en los textos de la interfaz.

## Evidence on Hand

- El prototipo tiene 9.471 puntos importados de fuentes abiertas (D-18). No hay capturas, logo, usuarios ni testimonios. No se inventan cifras de usuarios, puntos ni opiniones.
- Datos abiertos disponibles: landmarks de GTA VI de gtadb.org (CC BY 4.0), por evaluar (D-18).
- Póster oficial "Leonida Map & Cover Art Poster" de Rockstar; sus condiciones de reutilización no están verificadas (D-02).

## Product Principles

1. El mapa manda: en el celular la interfaz le cede el espacio al mapa.
2. El avance es el centro: qué hay, qué encontraste y qué te falta, por zona.
3. Una mano y pocos segundos: toda acción frecuente se hace con el pulgar.
4. Original y honesto: ni copia de Rockstar ni datos inventados.
5. Mantenible por una persona.

## Accessibility & Inclusion

Contraste WCAG AA en ambos temas, todo operable con teclado, una vista de lista como alternativa al mapa, objetivos táctiles de 44 px y respeto a `prefers-reduced-motion`.
