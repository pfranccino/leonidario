---
version: 1
slug: "diseno-prototipo-index-html"
primary_target: "diseno/prototipo/index.html"
related_targets: []
---

# Pantalla del mapa (prototipo)

Alcance: la pantalla principal de Leonidario, el mapa con la página del álbum de la zona actual. Modo: Operate. Prototipo estático en `diseno/prototipo/`, publicado en `leonidario.vercel.app`, con 9.471 puntos de fuentes abiertas y el póster oficial de Rockstar cortado en teselas como mapa base (D-02), antes de la Etapa 1.

Audiencia y tarea: jugador hispanohablante con el control en la mano y el celular al lado; quiere ver qué le falta en la zona donde está su personaje y marcarlo como encontrado. Restricciones: el mapa manda, nada imita a Rockstar, nada de portal de cajas, tuteo con humor de GTA sin perder claridad.

## Direction contract

THESIS: Leonida es un álbum por completar. El mapa muestra dónde están las láminas y la página de la zona actual dice cuáles tienes y cuáles te faltan. Rechaza el estándar de la categoría: visor oscuro con panel lateral de casillas por categoría.

OWN-WORLD: papel de álbum blanco frío y tinta casi negra; en modo noche, el mismo álbum en papel grafito. Cada región tiene su color de página (Vice City coral, Leonida Keys turquesa, Grassrivers verde, Port Gellhorn ocre, Ambrosia violeta, Mount Kalaga pizarra), que solo vive en su banda, sus casilleros y su pestaña. La región actual presta su color a la acción principal: es el único acento y significa dónde estás. Casillero vacío: marco fino discontinuo con número y glifo gris; el discontinuo significa solo "te falta". Lámina pegada: rectángulo de esquinas de 3 px con el margen blanco del troquel, color pleno de la región, glifo blanco, brillo diagonal e inclinación leve. "Sin verificar": una sola marca dibujada (círculo de tinta con signo de pregunta) en la esquina, igual en la cuadrícula, el mapa y la ficha. Números y nombres en Sofia Sans Extra Condensed negra; el resto en Sofia Sans.

STORY: abro Leonidario con el control en la mano, veo la página de la zona donde está mi personaje, cuánto me falta y qué me falta cerca de lo que muestra el mapa, toco un casillero, el mapa me lleva al punto, voy en el juego y al encontrarlo toco "La encontré": la lámina se pega en la página y en el mapa.

FIRST VIEWPORT: a 390 por 844, barra superior de 52 px con "Leonidario" en condensada, el aviso "Prototipo" y los botones de buscar y tema. Debajo, el mapa a pantalla completa con los puntos como mini láminas y pilas, vacías o pegadas. Hoja inferior asomada a la mitad del alto útil (el mapa conserva la otra mitad): la banda de color de la zona con su nombre en condensada grande y el contador "pegadas de total", y la tira "Te faltan cerca" con los casilleros vacíos de la zona ordenados por cercanía al centro del mapa. Más abajo, al abrir la hoja: pestañas de las seis zonas, filtros por grupo y el índice de categorías, que abre la cuadrícula de casilleros de cuatro columnas. En la ficha de un punto, la acción principal "La encontré" ocupa todo el ancho, en el color de la zona, pegada al borde visible de la hoja. A 1440 de ancho, álbum abierto: la página de la zona a la izquierda (440 px) y el mapa a la derecha.

FORM: álbum de láminas, posición 1 de la lista ordenada (tarjeta IMPECCABLE'S PICK), seed b1bc1b3a. Interacción firma, "Pegar": al marcar encontrado, la lámina cae desde una escala de 1,12 con 6 grados de giro y se asienta en su inclinación propia (entre 0,9 y 2,4 grados según su número, para que la página no se vea en serie) con un barrido de brillo, en 320 ms con salida exponencial, y el contador de la página sube. La página se queda en la zona elegida: si el mapa muestra otra, aparece "Ir a {zona}", y al tocarlo la página cambia con un deslizamiento de hoja. Con movimiento reducido, ambos cambios son instantáneos.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Decisiones abiertas

- Glifos definitivos de cada categoría y forma final del marco (D-03).
- Taxonomía real de categorías (D-06) y fuente definitiva del mapa base (D-02).
- Zonas: polígonos trazados a mano sobre los condados del póster, compartidos por el importador y el visor (D-21), pendientes de tu visto bueno.
