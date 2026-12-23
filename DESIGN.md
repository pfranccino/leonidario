---
name: Leonidario
description: El mapa de Leonida como un álbum de láminas por completar, zona por zona.
colors:
  zona-vice-city: "#C43A25"
  zona-leonida-keys: "#0A7A80"
  zona-grassrivers: "#2E7432"
  zona-port-gellhorn: "#9C600A"
  zona-ambrosia: "#6544AE"
  zona-mount-kalaga: "#3D5873"
  troquel: "#FFFFFF"
  papel: "#F3F5F6"
  hoja: "#FFFFFF"
  hoja-2: "#E6EAED"
  tinta: "#14181C"
  tinta-2: "#47515B"
  tinta-3: "#5C6670"
  linea: "#D3D9DE"
  linea-fuerte: "#7A858F"
  oceano: "#01ACCA"
  papel-oscuro: "#121212"
  hoja-oscuro: "#1A1A1A"
  hoja-2-oscuro: "#272727"
  tinta-oscuro: "#EFEFEF"
  tinta-2-oscuro: "#BDBDBD"
  tinta-3-oscuro: "#9C9C9C"
  linea-oscuro: "#333333"
  linea-fuerte-oscuro: "#747474"
  zona-texto-vice-city-oscuro: "#FF8A75"
  zona-texto-leonida-keys-oscuro: "#4FC7CD"
  zona-texto-grassrivers-oscuro: "#7BC67F"
  zona-texto-port-gellhorn-oscuro: "#E3A548"
  zona-texto-ambrosia-oscuro: "#B59BF2"
  zona-texto-mount-kalaga-oscuro: "#9DB6D1"
typography:
  display:
    fontFamily: "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif"
    fontSize: "34px"
    fontWeight: 900
    lineHeight: 0.95
    letterSpacing: "0.005em"
  headline:
    fontFamily: "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif"
    fontSize: "30px"
    fontWeight: 900
    lineHeight: 1
  marca:
    fontFamily: "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif"
    fontSize: "27px"
    fontWeight: 900
    lineHeight: 1
    letterSpacing: "0.005em"
  numero:
    fontFamily: "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif"
    fontSize: "21px"
    fontWeight: 900
    lineHeight: 1
    fontFeature: "\"tnum\" 1, \"lnum\" 1"
  pestana:
    fontFamily: "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif"
    fontSize: "19px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.01em"
  title:
    fontFamily: "'Sofia Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "'Sofia Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  accion:
    fontFamily: "'Sofia Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.2
  label:
    fontFamily: "'Sofia Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.3
  nombre-lamina:
    fontFamily: "'Sofia Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  lamina: "3px"
  control: "6px"
  hoja: "12px"
  punto: "50%"
spacing:
  xxs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.zona-vice-city}"
    textColor: "{colors.troquel}"
    typography: "{typography.accion}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.hoja-2}"
    textColor: "{colors.tinta}"
    typography: "{typography.accion}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "48px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.tinta}"
    rounded: "{rounded.control}"
    size: "44px"
  button-icon-hover:
    backgroundColor: "{colors.hoja-2}"
  zone-tab:
    backgroundColor: "{colors.hoja-2}"
    textColor: "{colors.tinta-2}"
    typography: "{typography.pestana}"
    rounded: "{rounded.lamina}"
    padding: "0 12px 0 10px"
    height: "44px"
  zone-tab-active:
    backgroundColor: "{colors.zona-vice-city}"
    textColor: "{colors.troquel}"
  filter-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "44px"
  filter-toggle-off:
    textColor: "{colors.tinta-3}"
  zone-band:
    backgroundColor: "{colors.zona-vice-city}"
    textColor: "{colors.troquel}"
    typography: "{typography.display}"
    rounded: "{rounded.hoja}"
    padding: "20px 16px 10px"
  sticker-empty:
    backgroundColor: "{colors.hoja-2}"
    textColor: "{colors.tinta-2}"
    typography: "{typography.numero}"
    rounded: "{rounded.lamina}"
    padding: "6px 6px 7px"
  sticker-stuck:
    backgroundColor: "{colors.zona-vice-city}"
    textColor: "{colors.troquel}"
    typography: "{typography.numero}"
    rounded: "{rounded.lamina}"
    padding: "5px 5px 6px"
  map-pin-empty:
    backgroundColor: "{colors.troquel}"
    textColor: "{colors.zona-vice-city}"
    rounded: "{rounded.lamina}"
    width: "26px"
    height: "32px"
  map-pin-stuck:
    backgroundColor: "{colors.zona-vice-city}"
    textColor: "{colors.troquel}"
    rounded: "{rounded.lamina}"
    width: "26px"
    height: "32px"
  field:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "50px"
  toast:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.hoja}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  dialog:
    backgroundColor: "{colors.hoja}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.hoja}"
    padding: "12px 20px 20px"
---

# Design System: Leonidario

Registrado a partir del prototipo terminado (`diseno/prototipo/`, revisión final: se publica). Los tokens viven en `:root` y `:root[data-tema='oscuro']` de `site/src/styles/viewer.css` (en el prototipo, borrado el 14 dic 2026, estaban en `estilos.css`); este archivo los describe, no los reemplaza. Cada decisión lleva su motivo en una línea, marcado como **Por qué**.

## Overview

**Creative North Star: "Álbum de láminas de Leonida"**

Leonida es un álbum por completar. El mapa muestra dónde están las láminas y la página de la zona actual dice cuáles tienes y cuáles te faltan. El papel es blanco frío y la tinta casi negra; de noche, el mismo álbum pasa a papel grafito neutro. Cada región tiene su color de página, y ese color solo aparece en lo que pertenece a la región: su banda, sus láminas, su pestaña y la acción principal mientras estás en ella.

La densidad es la de una página de álbum: con la hoja asomada, una tira de casilleros vacíos con lo que te falta cerca de donde miras; más abajo, el índice de categorías, y dentro de cada una, la cuadrícula de casilleros de cuatro columnas, con números grandes en condensada negra y nombres cortos. Lo vacío se dibuja con un marco fino discontinuo; lo conseguido es una lámina de color pleno con margen blanco de troquel, algo inclinada, con brillo de papel couché. La interacción firma es **Pegar**: al marcar un punto como encontrado, la lámina cae, se asienta torcida a su manera y el contador sube.

El mapa manda. En el celular la página es una hoja inferior que se asoma sobre el mapa; en escritorio el álbum se abre, con la página a la izquierda y el mapa a la derecha. Rechazos confirmados por el dueño (PRODUCT.md): imitar el estilo de Rockstar o de la web oficial del juego, parecer una app genérica de mapas, tapar el mapa, parecer un portal gamer de cajas, y el estándar de la categoría (visor oscuro con panel lateral de casillas por categoría).

**Key Characteristics:**
- Papel neutro frío en claro, grafito neutro en oscuro: el color lo ponen las zonas.
- Un solo acento a la vez, el color de la zona de la página. La página se queda en la zona que elegiste; mover el mapa no la cambia.
- Dos estados de lámina que se leen sin texto: marco discontinuo gris (te falta) y lámina pegada de color pleno (la tienes).
- Condensada negra para nombres y números; Sofia Sans para todo lo demás.
- Movimiento solo donde cuenta algo: pegar, cambiar de página, subir el contador.

Dial: ENERGY 2 / RHYTHM 1 / MOTION 2. Energía media porque la banda de zona habla fuerte y el resto se calla; ritmo uniforme a propósito, porque una página de álbum es una cuadrícula pareja; movimiento medio, con transiciones que cuentan algo y nada en bucle.

## Colors

Paleta de papel y tinta neutros con seis colores de página de región, de los que solo uno está activo a la vez.

### Primary
El acento es una familia de seis colores de región; la zona actual presta el suyo a la página (token CSS `--z`). **Por qué:** el único acento significa "dónde estás", así que nunca se usa como decoración.

- **Coral de Vice City** (`zona-vice-city`): banda, pestaña activa, láminas pegadas y acción principal en Vice City. Blanco encima: 5,28.
- **Turquesa de Leonida Keys** (`zona-leonida-keys`): mismo papel en Leonida Keys. Blanco encima: 5,11.
- **Verde de Grassrivers** (`zona-grassrivers`): mismo papel en Grassrivers. Blanco encima: 5,74.
- **Ocre de Port Gellhorn** (`zona-port-gellhorn`): mismo papel en Port Gellhorn. Blanco encima: 5,13.
- **Violeta de Ambrosia** (`zona-ambrosia`): mismo papel en Ambrosia. Blanco encima: 7,02.
- **Pizarra de Mount Kalaga** (`zona-mount-kalaga`): mismo papel en Mount Kalaga. Blanco encima: 7,39.
- **Blanco de troquel** (`troquel`): el texto, los glifos y el margen sobre cualquier relleno de zona, en ambos temas. **Por qué:** es el blanco del borde de una lámina impresa y da AA (5,11 a 7,39) sobre las seis zonas.

Los rellenos de zona no cambian en modo oscuro: el blanco encima sigue pasando AA y la región se reconoce igual de día y de noche.

### Neutral
**Por qué:** neutros fríos sin tinte de marca, para que el único color con significado sea el de la zona y el mapa.

- **Papel** (`papel`): fondo general y fondo de los campos de texto.
- **Hoja** (`hoja`): barra superior, página del álbum, diálogos.
- **Hoja gris** (`hoja-2`): casillero vacío, pestañas inactivas, botón secundario, fondo de hover.
- **Tinta** (`tinta`): texto principal, anillo de foco, avisos breves, marca "sin verificar". 17,84 sobre hoja.
- **Tinta media** (`tinta-2`): etiquetas, metadatos, números de casillero vacío. 8,09 sobre hoja.
- **Tinta suave** (`tinta-3`): glifo del casillero vacío, filtro oculto, placeholder. 5,85 sobre hoja.
- **Línea** (`linea`): divisores de barra, resultados y borde del botón secundario.
- **Línea fuerte** (`linea-fuerte`): el marco discontinuo de "te falta" y el borde de los campos. Contra hoja gris da 3,1, por encima del mínimo de 3 para elementos que no son texto.
- **Océano** (`oceano`): fondo del mapa detrás de las teselas, tomado del mar del póster. **Por qué:** los bordes del mapa se funden con el fondo y no se nota dónde termina la imagen.

### Modo oscuro
**Por qué:** el mismo álbum en papel grafito sin tinte azul, pensado para la pieza a oscuras con la tele encendida.

- **Grafito** (`papel-oscuro`, `hoja-oscuro`, `hoja-2-oscuro`): mismos papeles que en claro, en grafito neutro.
- **Tinta clara** (`tinta-oscuro` 15,14, `tinta-2-oscuro` 9,26, `tinta-3-oscuro` 6,34, todas sobre `hoja-oscuro`).
- **Líneas** (`linea-oscuro`, `linea-fuerte-oscuro`): el discontinuo de "te falta" da 3,2 sobre `hoja-2-oscuro`.
- **Tonos de zona como texto** (`zona-texto-*-oscuro`): versiones claras de cada región para usar el color como texto sobre grafito, 7,41 a 8,61 sobre `hoja-oscuro`. En claro el tono de texto es el mismo relleno. Están definidos (`--zt`) y los usan las categorías abiertas y completas del índice.
- Las teselas del mapa se atenúan (brillo 0,8, saturación 0,9) para no deslumbrar junto al grafito.

### Named Rules
**The Dónde Estás Rule.** En la página, el color de zona es el único acento y significa "dónde estás": solo vive en la banda, las láminas, la pestaña activa y la acción principal de esa zona, nunca en fondos, bordes decorativos ni ilustración. En el mapa el color cumple otra función: cada pin y cada pila llevan el color de la zona a la que pertenecen, así que conviven varios. Las pestañas inactivas muestran el color de su zona en pequeño para que se reconozcan.

**The Blanco Sobre Zona Rule.** Sobre un relleno de zona solo va blanco de troquel. Un color de zona nuevo entra al sistema solo si el blanco encima pasa 4,5.

## Typography

**Display Font:** Sofia Sans Extra Condensed (con Arial Narrow)
**Body Font:** Sofia Sans (con system-ui, -apple-system, Segoe UI)

**Character:** una condensada negra de figuritas para nombres y números, como el número impreso de una lámina, y una sans humanista y legible para leer de reojo mientras se juega. **Por qué:** la condensada mete nombres de región y contadores grandes en una banda de 390 px, y Sofia Sans aguanta tamaños chicos en el celular sin perder claridad.

### Hierarchy
- **Display** (900, 34 px; 44 px desde 960 px, 0,95, mayúsculas): nombre de la zona y número del contador en la banda.
- **Headline** (900, 30 px, 1, mayúsculas): título de los diálogos.
- **Marca** (900, 27 px, 1, mayúsculas): el nombre "Leonidario" en la barra, escrito en texto.
- **Número** (900, 21 px, 1, cifras tabulares): número de cada lámina; 26 y 30 px en la lámina grande de la ficha. El total del contador va en 800, 21 px.
- **Pestaña** (800, 19 px, 0,01em, mayúsculas): nombres de zona en las pestañas.
- **Title** (Sofia Sans 700, 22 px, 1,15): nombre del punto en la ficha.
- **Body** (400, 16 px, 1,5): descripciones, con un máximo de 60 a 62 caracteres por línea.
- **Acción** (700, 16 px, 1,2): botones.
- **Label** (600, 13 a 15 px): filtros, metadatos, avisos, frase de la banda.
- **Nombre de lámina** (600, 12,5 px, 1,2, dos líneas como máximo): nombre bajo cada casillero.

### Named Rules
**The Número Impreso Rule.** Todo número que cuenta (lámina, contador, pestaña, filtro) usa cifras tabulares, para que el contador no baile al subir.

**The Condensada Solo Para Nombrar Rule.** La condensada nombra (zona, marca, título, número); nunca lleva párrafos ni etiquetas largas.

## Layout

Celular primero. Barra superior fija de 52 px (más el área segura). Debajo, el mapa a pantalla completa y, encima, la página del álbum como hoja inferior con tres alturas, calculadas en un solo lugar a partir del alto que de verdad se ve (descuenta teclado, barras del navegador y área segura): mínima (118 px), asomada (la mitad del alto útil) y abierta (todo el alto útil menos 16 px). Si no caben tres alturas distintas, la hoja usa solo mínima y abierta. La hoja tiene un alto fijo y solo se desliza entre estados. Tocar el asa recorre asomada, abierta y mínima, y su nombre accesible dice qué hará el próximo toque; arrastrarla lleva a la altura más cercana. **Por qué:** el mapa manda y conserva al menos la mitad de la pantalla; la hoja asomada deja a la vista la banda y la tira "Te faltan cerca" (medido en 390 × 844, 360 × 640 y 320 × 568). En pantallas de 700 px de alto o menos, la frase de la banda se esconde con la hoja asomada para que la tira quepa.

La página usa un margen lateral de 16 px. Las pestañas y los filtros son filas que se desplazan en horizontal en el celular. Los casilleros van en columnas de al menos 76 px (4,75 rem si el texto se agranda), con 12 px entre filas y 8 px entre columnas: cuatro en un celular y en la columna de escritorio, tres en la columna angosta del celular acostado y dos con el texto al 200 %. **Por qué:** con cinco columnas el nombre de cada lámina queda por debajo de lo legible, y con texto grande cuatro columnas lo cortan.

En la ficha de un punto, la lámina grande (84 px; 104 px en escritorio) va a la izquierda y los datos a la derecha. La acción principal ocupa todo el ancho y queda pegada al borde visible de la hoja, sobre una franja de hoja con línea superior, aunque los datos sean largos. Con la lámina pegada, en ese lugar queda "Siguiente que te falta cerca" (la pendiente más cercana de la misma zona) o, si no queda ninguna, "Volver a la página"; "Despegar" es un botón de texto subrayado junto a "En tu álbum: Pegada". **Por qué:** es la acción más repetida y tiene que estar bajo el pulgar en cualquier altura de la hoja, y un toque de más nunca debe deshacer lo que acabas de pegar. En la lámina boca abajo el botón va después del texto, sin quedar fijo, para que primero se lea el motivo.

Con el celular acostado (alto de 600 px o menos y ancho de 600 px o más), la página va al lado del mapa en una columna de 320 px, con la banda más compacta. **Por qué:** acostado, una hoja inferior tapaba todo el mapa.

Desde 960 px el álbum se abre: la página ocupa una columna fija de 440 px a la izquierda y el mapa el resto. Las seis pestañas y los cinco grupos se ven sin desplazar, en varias filas.

Ritmo de espacio observado: 4, 6, 8, 12, 16, 20 y 24 px. Requisito: todo objetivo táctil efectivo mide al menos 44 × 44 px, contando la separación; el botón de texto, 48 px. El prototipo todavía no lo cumple en las pilas del mapa (Lighthouse, ronda 04).

**La página se queda en su zona.** Mover el mapa no cambia la página: si el centro del mapa cae en otra zona, aparece sobre el borde de la hoja un botón "Ir a {zona}" con una muestra del color de esa zona. La página cambia solo cuando la persona toca una pestaña, ese botón o abre un punto de otra zona. **Por qué:** la página sigue al personaje, no al dedo, y el acento siempre significa la zona de la página.

## Elevation & Depth

Sistema plano con sombras de papel. Las superficies de interfaz (barra, página en escritorio, pestañas) son planas y se separan por tono y por líneas de 1 px. La sombra aparece solo donde algo es un objeto físico encima de otro: la lámina pegada sobre la página, la hoja sobre el mapa, el diálogo sobre todo. **Por qué:** una lámina pegada tiene grosor y la página vacía no; la sombra es la diferencia entre tenerla y no.

### Shadow Vocabulary
- **Lámina** (`box-shadow: 0 1px 1px rgb(20 24 28 / 0.18), 0 3px 8px rgb(20 24 28 / 0.14)`; en oscuro `0 1px 1px rgb(0 0 0 / 0.4), 0 3px 10px rgb(0 0 0 / 0.35)`): lámina pegada, avisos, controles del mapa, etiqueta de un pin.
- **Hoja** (`box-shadow: 0 -8px 28px rgb(20 24 28 / 0.18)`; en oscuro con negro al 0,5): la página inferior sobre el mapa en el celular. En escritorio no lleva sombra.
- **Diálogo** (`box-shadow: 0 24px 60px rgb(10 12 14 / 0.32)`): búsqueda y "acerca de", con fondo de tinta al 0,55.
- **Acción principal** (`box-shadow: 0 1px 2px rgb(20 24 28 / 0.2), 0 4px 10px rgb(20 24 28 / 0.14)`): el único botón que se levanta.
- **Pin** (`box-shadow: 0 1px 3px rgb(0 0 0 / 0.38)`): mini láminas del mapa, para despegarlas de las teselas.

### Named Rules
**The Solo Lo Pegado Pesa Rule.** El casillero vacío nunca lleva sombra; la sombra de lámina se gana al pegar.

## Shapes

Esquinas casi rectas de lámina impresa (3 px) para todo lo que es lámina o etiqueta: casilleros, pestañas, pines, avisos de mapa. Controles con radio de 6 px (botones, campos, botones de ícono). La hoja inferior y los diálogos, 12 px. Solo la marca "sin verificar" es circular. **Por qué:** el troquel de una figurita tiene esquinas apenas redondeadas; los controles se separan un poco de esa forma para no confundirse con láminas.

El borde discontinuo (1,5 px, línea fuerte) dibuja un hueco por llenar: el casillero vacío y la página que queda en blanco. Los demás bordes son sólidos. La lámina pegada se inclina entre 0,9 y 2,4 grados según su número (seis giros fijos: -2,2, 1,6, -1,1, 2,4, -1,7 y 0,9), siempre igual para el mismo número. **Por qué:** la página no se ve en serie y cada lámina conserva su sitio.

### Named Rules
**The Discontinuo Es Hueco Rule.** El borde discontinuo significa solo "aquí falta algo". Una etiqueta, un aviso o un botón llevan borde sólido.

## Components

### Buttons
Botones firmes y planos, con una sola acción de color por pantalla.
- **Shape:** radio de control (6 px), alto mínimo de 48 px, relleno horizontal de 18 px, ícono de 20 px con 8 px de separación.
- **Principal:** relleno del color de la zona actual, texto blanco de troquel, sombra de acción principal. Es "La encontré" en la ficha, a todo el ancho. **Por qué:** la acción más frecuente se toma el único acento y queda bajo el pulgar.
- **Hover / Focus:** el principal se oscurece mezclando un 14 % de negro; al presionar baja 1 px. Foco: contorno de tinta de 3 px separado 2 px.
- **Secundario:** hoja gris, texto de tinta, borde de línea de 1 px que pasa a línea fuerte en hover. Para "Despegar" y acciones de vuelta atrás.
- **Ícono:** 44 por 44 px, sin fondo; hoja gris en hover. Íconos de interfaz de Phosphor (MIT) a 22 px.

### Chips
- **Pestañas de zona:** hoja gris, condensada 800 de 19 px en mayúsculas, con una muestra de 10 por 13 px del color de la zona y la cuenta "pegadas/total" en Sofia Sans. La pestaña activa se rellena con el color de su zona, texto y muestra en blanco. **Por qué:** es el borde de página de un álbum y cada pestaña ya avisa de qué color es su página.
- **Filtros por grupo:** interruptores sin caja para los cinco grupos de categorías, con el glifo del grupo, el nombre y la cuenta de la zona ("pegadas/total"; solo el total en Lugares). Visible en tinta; oculto en tinta suave, con el glifo cruzado por una raya y el nombre tachado. Lugares empieza oculto. **Por qué:** con 53 categorías, cinco interruptores se leen de un vistazo; el estado se lee en el propio glifo, sin sumar cajas a la página.
- **Solo lo que me falta:** primero en la fila de filtros, con una casilla de 20 px y borde de 2 px en vez de glifo. Marcada, la casilla se llena de tinta con un visto de hoja y el mapa deja fuera las láminas pegadas; en el álbum siguen. Apagada queda vacía y el nombre no se tacha. **Por qué:** los grupos dicen qué se ve y tachan lo oculto; esto es una condición que se activa, y tacharla apagada se leería al revés.

### Cards / Containers
- **Banda de zona:** cabecera de la página con el relleno de la zona, nombre y contador en display blanco, barra de avance de 6 px (blanco sobre blanco al 30 %) y una frase de 15 px. En la ficha se reduce a una línea.
- **Página del álbum:** hoja con esquinas superiores de 12 px y sombra de hoja en el celular; columna plana con línea derecha en escritorio.
- **Diálogo:** hasta 560 px de ancho, radio de 12 px, sombra de diálogo, título en headline.
- **Aviso breve:** tinta con texto de hoja, radio de 6 px, sombra de lámina; aparece subiendo 8 px en 200 ms y se va a los 2,6 s. Con una acción ("Deshacer" al pegar) lleva un botón de texto subrayado de 44 px y no se va con el tiempo: queda hasta que la persona toca otra cosa. **Por qué:** quien juega mira la tele; un deshacer que se va solo no alcanza a usarse.
- **Aviso de guardado:** franja bajo la banda en hoja gris, con línea inferior, ícono de advertencia de 22 px y texto de 15 px en 600; debajo, botones secundarios de 44 px ("Volver a intentar", "Empezar de cero", "Entendido"). Queda mientras el progreso corra riesgo y, si la hoja estaba en mínima, la sube a asomada. Neutro, no en color de zona, porque no habla de dónde estás sino de tu progreso.
- **Te faltan cerca:** con la hoja asomada, lo primero bajo la banda. Título en condensada 800 de 19 px en mayúsculas ("Te faltan cerca", "Te faltan N aquí" si son pocos, o "Te faltan en {zona}" cuando el mapa muestra otra zona y la tira ya no es "cerca") y un enlace "Ver por categoría" que abre la hoja en el índice. Debajo, una tira que se desliza de lado con hasta 24 casilleros vacíos de 76 px, los mismos de la página, ordenados por cercanía al centro del mapa y con los mismos filtros que el mapa. **Por qué:** responde la pregunta de quien juega, "qué me falta aquí", sin abrir nada, y con el lenguaje del álbum, no con una lista de casillas.
- **Recorrido:** con una categoría abierta, un botón secundario arma un recorrido por las láminas que faltan más cerca del centro del mapa, hasta 10 ("Recorrer las 10 más cercanas"). La tira de "Te faltan cerca" pasa a mostrar las paradas en orden, con "Recorrido: 1 de 10", la distancia en línea recta y "Terminar recorrido". Cada parada lleva su número en un círculo de tinta de 20 px, el mismo sobre el casillero y en la esquina superior izquierda de su pin. En el mapa las paradas salen de sus pilas y las une una línea de tinta de 2,5 px sobre borde blanco de 6 px. En la ficha, después de pegar, el botón principal va a la parada siguiente. Termina al pedirlo, al cambiar de página o al cerrar la categoría, y viaja en la dirección (`?recorrido=`). **Por qué:** la línea es continua porque el discontinuo ya significa "te falta"; y es de tinta, no del color de la zona, para leerse sobre cualquier tesela y no competir con los pines.
- **Ir a otra zona:** botón de hoja con borde de línea, radio de 6 px, sombra de lámina y una muestra de 12 px del color de la zona de destino, centrado sobre el borde de la hoja. Si hay un aviso breve, el aviso sube para no taparlo.

- **Índice de la página:** una fila de 50 px por categoría con puntos en la zona, agrupadas bajo el nombre del grupo en condensada 800 de 17 px. Cada fila lleva glifo de 24 px, nombre en 700 de 15 px, la cuenta en condensada 800 de 19 px y un indicador que gira al abrir. Una línea de 3 px del color de la zona, abajo, crece con lo pegado de esa categoría. Abierta, el nombre y el glifo toman el texto de la zona y debajo aparecen sus casilleros, de a 48 con un botón "Ver más". Una sola categoría abierta a la vez, y el mapa muestra solo esa. **Por qué:** es el índice de un álbum: cada categoría es su sección y la línea muestra el avance sin abrirla.
- **Nota de la fuente:** texto de la fuente en su idioma (`lang` marcado), con un título de 13 px que dice de dónde viene y en qué idioma, separada arriba por una línea de 1 px. **Por qué:** separa lo que escribió otra persona de los textos del sitio con el mismo recurso que el resto de la interfaz: tono y línea fina.

### Inputs / Fields
- **Style:** fondo de papel, borde de 1,5 px en línea fuerte, radio de 6 px, alto de 50 px, texto de 17 px.
- **Focus:** contorno de foco de 3 px separado 1 px y el borde pasa a tinta.

### Navigation
- **Barra superior:** hoja con línea inferior, la marca a la izquierda y buscar y cambiar tema a la derecha como botones de ícono. La marca es texto; no hay logo.
- **Resultados de búsqueda:** filas de 58 px con la mini lámina del punto, nombre en 700 y metadatos en tinta media, separadas por línea.

### Lámina (componente firma)
Tres estados, legibles sin texto.
- **Casillero vacío:** proporción 3:4, hoja gris, marco discontinuo de 1,5 px en línea fuerte, número en tinta media, glifo de 30 px en tinta suave, nombre abajo. En hover el marco pasa a tinta media.
- **Visto para pegar:** círculo de 26 px, hoja con borde de 1,5 px en línea fuerte y visto en tinta media, en la esquina superior derecha de cada casillero vacío de la tira y del índice. Se toca en 44 px y pega la lámina ahí mismo, con la misma caída y con "Deshacer" en el aviso; el resto del casillero sigue abriendo la ficha. En hover toma el color de la zona. La marca "sin verificar" baja a la esquina inferior mientras el visto ocupa la suya. En "Te faltan cerca", la lámina se ve pegada 0,7 s antes de que la tira avance. **Por qué:** quien vuelve de jugar anota varias seguidas, y abrir una ficha por cada una son tres toques de más.
- **Lámina pegada:** relleno pleno de la zona, margen blanco de troquel de 3 px, número, glifo y nombre en blanco, inclinación propia, sombra de lámina y un brillo diagonal blanco al 26 %. En hover sube 2 px. **Por qué:** es una figurita real pegada, se distingue del hueco por color, borde, giro y sombra a la vez.
- **Sin verificar:** una sola marca, un círculo de tinta de 20 px con signo de pregunta en la esquina superior derecha, con anillo de hoja de 2 px. La misma marca en la cuadrícula, el mapa y la ficha. **Por qué:** una sola señal aprendida una vez vale en todas partes.
- **Seleccionada:** contorno de tinta de 3 px separado 3 px.
- **Boca abajo:** el dorso de una lámina de misión que la persona todavía no eligió ver: relleno de tinta, borde sólido de hoja de 3 px, sombra de lámina y solo un signo de pregunta de 34 px. Su ficha muestra categoría y zona, nunca el nombre, la nota ni la ubicación en el mapa, y ofrece "Ver esta lámina igual". **Por qué:** la lámina existe (borde sólido, sombra), así que no es un hueco discontinuo; está de espaldas hasta que la das vuelta.
- **Lugar:** hoja con borde sólido de 1,5 px en línea y sin número. Un lugar ayuda a ubicarse pero no se colecciona, así que no lleva el discontinuo de "te falta" ni puede pegarse; su ficha lo dice en una línea.
- **Nombre corto:** la lámina muestra el nombre sin el tipo repetido ("Capri #5" en vez de "Cocaine Flamingo: Capri #5"). Si el nombre se repite en muchas láminas de la categoría, muestra el sector; si no hay sector, el nombre completo, porque es lo que permite reconocerla. La ficha muestra el nombre completo.

### Pegar (interacción firma)
Al marcar encontrado, la lámina cae desde una escala de 1,12 con 6 grados de giro y sombra alta, rebota a 0,985 y se asienta en su giro propio en 320 ms con salida exponencial (`cubic-bezier(0.16, 1, 0.3, 1)`). Un barrido de brillo de 520 ms la cruza 120 ms después y el contador salta desde 1,3 en 300 ms. Pasa a la vez en la página, la ficha y el pin del mapa. **Por qué:** el gesto que el usuario repite más es el que recibe la recompensa.

Al cambiar de zona, la página entra con un deslizamiento de hoja de 22 px en 280 ms y la banda cambia de color en 320 ms. Los hovers duran 150 ms. Con movimiento reducido, todo cambio es instantáneo. **Por qué:** el movimiento solo cuenta algo (pegaste, cambiaste de página); nunca decora.

### Pin del mapa (mini lámina)
26 por 32 px. Vacío: papel blanco con borde sólido de 2 px del color de la zona y glifo en ese color. Pegado: relleno de la zona con borde blanco. Con zoom lejano se reduce al 72 %; el elegido crece al 135 % con contorno de tinta. El papel y los colores del pin no cambian con el tema, y su marca "sin verificar" usa tinta fija (#14181C con anillo blanco) para leerse igual sobre las teselas. **Por qué:** sobre teselas de colores el gris discontinuo se pierde y el papel blanco se lee a cualquier zoom; por eso el vacío del mapa no usa el discontinuo de la página.

### Pila del mapa
Láminas cercanas agrupadas, dibujadas como un montón: una mini lámina blanca con borde de 2 px del color de la zona con más puntos en la pila y dos más que asoman detrás, giradas 7 y -5 grados. La cantidad va en Sofia Sans 700 de 14 px en tinta, no en la condensada, porque es una cantidad y no el número de una lámina. Abajo, una franja de 4 px muestra cuánto del montón ya está pegado, en el color de la zona sobre línea. Mide de 32 a 50 px según la cantidad, con un área táctil de al menos 44 px; el radio de agrupación nunca baja de 48 px para que dos pilas no se encimen. Si todas las láminas de la pila están pegadas, se ve pegada (relleno de zona, borde blanco). Al tocarla se acerca hasta separarla; en el zoom máximo se reparte en abanico. El punto elegido sale de su pila mientras la ficha está abierta. **Por qué:** miles de puntos no caben uno por uno; la pila habla el mismo idioma que la lámina sin confundirse con ella, y su franja cuenta el avance, que es el centro del producto.

## Do's and Don'ts

### Do:
- **Do** usar el color de la zona de la página como único acento, solo en su banda, sus láminas, su pestaña y la acción principal, y dejar que la página cambie de zona solo cuando la persona lo pide.
- **Do** poner solo blanco de troquel sobre un relleno de zona y exigir 4,5 de contraste a cualquier zona nueva.
- **Do** dibujar lo que falta con el marco discontinuo de 1,5 px en línea fuerte, y lo conseguido como lámina pegada de color pleno con margen blanco, giro propio y sombra de lámina.
- **Do** usar una sola marca "sin verificar" (círculo de tinta con signo de pregunta) en la cuadrícula, el mapa y la ficha.
- **Do** escribir nombres y números en Sofia Sans Extra Condensed negra con cifras tabulares, y todo lo demás en Sofia Sans.
- **Do** mantener cada objetivo táctil en 44 px o más (pendiente en las pilas del mapa) y la acción principal a todo el ancho, pegada al borde visible de la hoja en el celular.
- **Do** respetar `prefers-reduced-motion`: Pegar y el cambio de página pasan a instantáneos.
- **Do** autoalojar las fuentes en producción; el prototipo las carga desde Google Fonts solo para probar.

### Don't:
- **Don't** usar el color de una zona como decoración, fondo general o acento de marca fuera de su zona.
- **Don't** usar borde discontinuo en etiquetas, avisos o botones: el discontinuo significa solo "aquí falta algo".
- **Don't** poner sombra a un casillero vacío ni a superficies planas de interfaz.
- **Don't** usar sprites, logos ni tipografía del juego, ni imitar el estilo de Rockstar o de la web oficial.
- **Don't** crear ni reemplazar el logo: "Leonidario" va escrito en texto. La única excepción es el ícono de pestaña, aprobado por el dueño el 6 dic 2026, que desde el 23 dic 2026 es también el de la aplicación instalada: la "L" de la marca (Sofia Sans Extra Condensed 900) en blanco sobre una lámina de tinta con margen de troquel (`favicon.svg`, `favicon.ico` y `app-icons/`; donde el sistema recorta el ícono, la lámina va entera sobre fondo de tinta). No se usa en otros lugares sin pedirlo.
- **Don't** tapar el mapa con paneles fijos en el celular: la página es una hoja que se asoma.
- **Don't** usar rayas largas ni emojis en los textos de la interfaz.

## Decisiones abiertas

Lo que el prototipo solo representa de forma provisional; no es parte del sistema hasta que el dueño decida.

- **Glifos de categoría (D-03):** los del prototipo vienen de game-icons.net (CC BY 3.0) y son provisionales, igual que la forma final del marco del pin.
- **Mapa base (D-02):** el prototipo usa como mapa base el póster oficial de Rockstar ("Leonida Map and Cover Art Poster"), recortado a su marco y cortado en teselas con la procedencia incrustada en cada una. Es limpio y uniforme. Se usa la versión imprimible (5775 x 7900 px, convertida de CMYK a sRGB con su perfil GRACoL 2013), que da cinco niveles de zoom nítidos (0 a 4); más allá habría que estirar la imagen. Sigue siendo arte de Rockstar. El dueño lo confirmó como mapa base de la v1 el 5 dic 2026, sabiendo que Rockstar puede pedir que se retire; el plan B es un mapa propio dibujado desde vectores abiertos, que obligaría a definir aquí su paleta.
- **Logo:** no existe. La marca es texto y no se reemplaza sin que el dueño lo pida.
- **Fuentes:** en producción se autoalojan; la carga desde Google Fonts es solo del prototipo.
- **Aviso "Prototipo":** pertenece al prototipo y no es un componente del sistema. Abre el diálogo con las fuentes de los puntos y sus licencias.
- **Taxonomía y zonas (D-06, D-21):** las 53 categorías y los límites de las seis zonas son una propuesta armada desde los datos abiertos, pendiente del dueño.
