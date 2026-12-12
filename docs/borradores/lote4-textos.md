# Borrador para revisar: nombres en español y descripciones por categoría

Fecha: 12 dic 2026. Estado: **borrador, no aplicado al sitio**. Paul lo revisa y corrige; después se aplica al generar `leonida.json`.

## 1. Nombres repetidos en español

Los nombres vienen en inglés de las fuentes ("Yellow Loot Box 214", "Safe: Vice Beach 3"). La propuesta es un diccionario de términos frecuentes (`traducciones-nombres.json`, en esta carpeta) que se aplica al generar los datos:

- Se traduce el comienzo del nombre, lo que sigue a los dos puntos en el arte urbano de Ahol y lo que va entre paréntesis. El número y los nombres propios quedan igual: "Safe: Vice Beach 3" pasa a "Caja fuerte: Vice Beach 3".
- El nombre original se guarda en los datos y la búsqueda encuentra los dos, así quien busca "ATM" o "loot box" también llega.
- Los ids no cambian: el progreso guardado y los enlaces siguen sirviendo.
- Español neutro de Latinoamérica, como el resto del sitio (celular, estacionamiento, auto).

Con estos términos se traducen **2.570 de los 9.471 puntos (27 %)**. El resto son nombres únicos, casi todos propios (tiendas, calles, personajes), que no se traducen.

### Términos

| En inglés | Propuesta | Puntos |
|---|---|---:|
| Yellow Loot Box | Caja amarilla de botín | 626 |
| ATM | Cajero automático | 160 |
| SCOOP Container | Contenedor SCOOP | 153 |
| Meteorite Fragment | Fragmento de meteorito | 136 |
| Towable ATM | Cajero para arrastrar | 96 |
| Electric Vehicle Charger | Cargador de autos eléctricos | 87 |
| Cocaine Flamingo | Flamenco de cocaína | 83 |
| Safe | Caja fuerte | 78 (más las que llevan barrio, como "Safe: Capri") |
| Street Food Vendor | Puesto de comida callejera | 55 |
| Bridge / Train Bridge | Puente / Puente de tren | 48 / 22 |
| Bus Stop | Parada de autobús | 35 |
| SCOOP Crate / SCOOP Box | Cajón SCOOP / Caja SCOOP | 25 / 8 |
| Parking Lot | Estacionamiento | 24 |
| Parachute | Paracaídas | 20 |
| Weed / Weed Stash | Marihuana / Escondite de marihuana | 16 / 11 |
| Scuba Gear | Equipo de buceo | 16 |
| Prison Building | Edificio de la prisión | 16 |
| Cafe | Café | 15 |
| Lake / River / Park | Lago / Río / Parque | 14 / 9 / 9 |
| Water Tower | Torre de agua | 14 |
| Luxury Watch | Reloj de lujo | 13 |
| Lifeguard Tower | Torre de salvavidas | 13 |
| Mailbox | Buzón | 13 |
| Lockbox | Caja con candado | 12 |
| Container Crane | Grúa de contenedores | 12 |
| Ahol Street Art: Wheel, Pallet, Cone… | Arte urbano de Ahol: Rueda, Palé, Cono… | unos 80 |
| Gold Doubloon | Doblón de oro | 11 |
| Skunk Ape Effigy | Efigie del Skunk Ape | 11 |
| Sticky Bombs | Bombas lapa | 10 |
| Gas Station | Gasolinera | 10 |
| EV Charger | Cargador eléctrico | 10 |
| Train Tunnel / Train Station | Túnel de tren / Estación de tren | 10 / 8 |
| Cocaine | Cocaína | 9 |
| Cash Box / Cash | Caja de efectivo / Efectivo | 9 / 7 |
| Construction Site | Obra en construcción | 9 |
| Van Stuck in the Mud | Camioneta atascada en el barro | 9 |
| Baseball Bat | Bate de béisbol | 9 |
| Molotov Cocktails | Cócteles molotov | 8 |
| Crystal | Cristal | 7 |
| Book Swap | Intercambio de libros | 7 |

Entre paréntesis: Standard → estándar, Silver/Gold/Bronze → plata/oro/bronce, roof → techo, rooftop → azotea, garage → garaje, colores (morado, rojo oscuro, azul, rosado, azul marino, rosa viejo, naranja, rojo), phone box → cabina telefónica, under the bridge → bajo el puente, billboard → cartel publicitario, warehouse → bodega, boat → bote, tower → torre, floaty → flotando.

### Para que decidas

- **Quedan en inglés** porque son nombres propios o del juego: Dumpster Lawyer, Bang For Your Buck, Street Trash 3: Dezombifier, Xero Gas Station, Vice City Oceanarium, Pegassi Vitello, #NoFlushers QR Code, Randy's request. ¿Alguno lo quieres en español?
- **"Turn" (45 puntos)** y **"Bar" (18)**: "Turn" parece una curva de carrera, pero no lo tengo claro. "Bar" queda igual.
- **"Marina"** queda igual porque también se usa en español.
- ¿"Caja amarilla de botín" o "Caja de botín amarilla"? La categoría hoy se llama "Cajas amarillas de botín".

## 2. Descripción corta por categoría

Una línea bajo el nombre de cada categoría en el índice. **No pongo recompensas ni datos del juego que no esté seguro**: donde importa lo que da, queda un espacio para que lo completes. Las marcadas con [revisar] son las que más dudo.

### Coleccionables

| Categoría | Descripción propuesta |
|---|---|
| Flamencos de cocaína | Flamencos inflables con carga escondida, casi siempre en el agua. [revisar] |
| Cartas coleccionables | Cartas sueltas de varias colecciones, repartidas por la ciudad. |
| Paquetes ocultos | Paquetes escondidos en rincones difíciles de ver. |
| Cajas amarillas de botín | Cajas amarillas con botín, la colección más grande del mapa. |
| Meteoritos | Fragmentos de meteorito caídos en Leonida. |
| Tesoros | Tesoros enterrados o hundidos; algunos siguen pistas. [revisar] |
| Vehículos destacados | Vehículos especiales estacionados en lugares fijos. |
| Revistas, libros y cómics | Ejemplares sueltos para completar tu colección de lectura. |
| Hallazgos de WAiNK | Objetos de la marca WAiNK escondidos por el mapa. [revisar] |
| Arte urbano de Ahol | Instalaciones de Ahol hechas con objetos cotidianos. |
| Relojes de lujo | Relojes caros escondidos en casas y negocios. [revisar] |
| Hallazgos submarinos | Objetos en el fondo del mar; necesitas equipo de buceo. |
| Intercambio de libros | Casetas para dejar y tomar libros. |
| Listas de música únicas | Listas de canciones que se desbloquean al encontrarlas. [revisar] |
| Mensajes en una botella | Botellas con mensajes en la costa. |
| Murales 1010 | Murales firmados por 1010. [revisar] |

### Actividades

| Categoría | Descripción propuesta |
|---|---|
| Eventos aleatorios | Situaciones que aparecen en la calle si pasas cerca. |
| Vuelos bajo puentes | Puentes para pasar por debajo en avión. |
| Saltos acrobáticos | Rampas para saltos con vehículo. |
| Aros de baloncesto | Canchas y aros para lanzar. |
| Carreras | Puntos de partida de carreras. |
| Videojuegos, billar y minigolf | Juegos para pasar el rato en bares y locales. |
| Saltos BASE y paracaídas | Lugares altos desde donde saltar. |
| Contrarreloj con dron | Recorridos con dron contra el reloj. |
| Vuelos de cuchillo | Pasos en avión de canto entre edificios. |
| Puntos de pesca | Lugares para pescar. |
| Caza | Zonas de caza. |
| Campos de tiro | Campos para practicar puntería. |
| Puntos de meditación | Lugares tranquilos para meditar. [revisar] |

### Crimen

| Categoría | Descripción propuesta |
|---|---|
| Cajas fuertes | Cajas fuertes para abrir dentro de casas y negocios. |
| Armas | Armas tiradas o escondidas por el mapa. |
| Cajeros para arrastrar | Cajeros que se pueden arrancar y llevar. |
| Tiendas para asaltar | Tiendas con caja registradora para asaltar. |
| Bancos y bóvedas | Bancos y bóvedas para golpes grandes. |
| Operaciones de pandillas | Lugares donde operan las pandillas. [revisar] |
| Robos de vitrina | Vitrinas con objetos de valor para robar. |
| Peristas y talleres de pintura | Dónde vender lo robado y cambiarle el color al auto. |
| Laboratorios de Kitty Litter | Laboratorios de la droga Kitty Litter. [revisar] |
| Préstamos rápidos | Locales de préstamos al paso. [revisar] |

### Otros y lugares

| Categoría | Descripción propuesta |
|---|---|
| Contenedores Scoop | Contenedores de la empresa Scoop con algo adentro. [revisar] |
| Secretos y easter eggs | Guiños y secretos escondidos en el mapa. |
| Otros hallazgos | Objetos sueltos que no entran en otra categoría. |
| Edificios y lugares conocidos | Edificios y sitios que se reconocen de lejos. |
| Tiendas y servicios | Tiendas de ropa, armas, autos y otros servicios. |
| Comida, bares y clubes | Dónde comer, tomar algo y salir de noche. |
| Transporte | Estaciones, paradas y puertos. |
| Policía, hospitales y gobierno | Comisarías, hospitales y edificios públicos. |
| Hoteles | Hoteles y moteles. |
| Ocio y deporte | Parques, playas, estadios y gimnasios. |
| Naturaleza | Lagos, ríos, islas y reservas. |
| Helipuertos | Lugares para aterrizar en helicóptero. |
| Estacionamientos | Estacionamientos y edificios de estacionamiento. |
| Refugios | Casas y escondites donde guardar la partida. [revisar] |

## Cómo seguimos

1. Corriges las tablas aquí mismo o me dices los cambios.
2. Aplico el diccionario en la generación de `leonida.json`, guardando el nombre original y sumándolo a la búsqueda, con pruebas de que los ids no cambian.
3. Pongo las descripciones en las categorías y las muestro en el índice.
