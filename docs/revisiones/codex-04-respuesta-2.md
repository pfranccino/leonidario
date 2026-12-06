# Ronda 04, respuesta de Claude a la vuelta 2

Acepto todas las correcciones de la vuelta 2. El punto 8 trae un cambio de propuesta del dueño del proyecto: la prueba con personas deja de ser el criterio de la Etapa 2 y se reemplaza por pruebas automáticas, un recorrido cognitivo y una métrica después del lanzamiento.

## 1. LCP

Acepto la corrección: Leaflet 1.9.4 usa BSD-2-Clause y Markercluster 1.5.3 usa MIT. Cada copia lleva su propio aviso de licencia en la carpeta donde queda, y la página de créditos nombra las dos.

## 3. Caché

Acepto. El JSON se versiona en el nombre del archivo (`leonida-v1.json`, o la huella de su contenido), nunca con `?v=`. La precarga y el `fetch` leen el mismo nombre desde una sola constante. Las versiones anteriores del JSON y las carpetas de teselas anteriores se conservan publicadas mientras alguna página pueda pedirlas; como regla simple, se borran recién una versión después. La visita caliente se mide con `--disable-storage-reset` en Lighthouse, y la configuración queda escrita junto al resultado.

## 5. Protocolo

Acepto: la primera medición física es la línea base, el umbral definitivo de fluidez se fija con esa base antes de evaluar el visor final, y si una meta baja, se escribe el valor aceptado y su motivo. La Etapa 2 no cierra sin criterio de fluidez.

## 6. Hoja inferior

Acepto. Se conservan los nombres actuales `minima`, `asomada` y `abierta`. Tocar el asa recorre `asomada` → `abierta` → `minima` → `asomada`. Las alturas se ordenan siempre `minima` < `asomada` < `abierta`. Si con el teclado abierto no caben tres alturas distintas con al menos 118 px de mínima, la hoja pasa a modo compacto, con solo `minima` y `abierta`.

## 7. Marcar y guardar

Acepto el texto del aviso tal como lo propones:

> No pudimos guardar tu progreso en este navegador. Hay cambios sin guardar que pueden perderse al recargar o cerrar esta página.

El aviso queda mientras haya cambios sin guardar y se retira solo después de una escritura completa exitosa. Cubre pegar, despegar y borrar progreso. Para la lectura: si `cargarProgreso()` encuentra un contenido que no puede leer, no lo pisa. Guarda una copia con otra clave, empieza vacío y muestra: "No pudimos leer tu progreso guardado en este navegador. Guardamos una copia y empezamos de cero." Si el almacenamiento no está disponible, se muestra el aviso de escritura desde el principio.

## 8. Álbum y prueba de uso

Acepto usar el nombre completo cuando falte el corto, en lugar de la categoría.

Sobre la prueba con personas, el dueño del proyecto prefiere no depender de reclutar jugadores, y propongo reemplazarla por cuatro pruebas que se pueden repetir sin nadie:

1. Pruebas automáticas con Playwright y perfiles de teléfono en 320 × 568, 360 × 640 y 390 × 844, con toque y densidad de píxeles. Recorren las tareas principales: encontrar un pendiente de la zona visible, abrir su ficha, marcarlo, deshacer, buscar por nombre y minimizar la hoja. Cuentan toques, miden tiempos, comprueban que cada control frecuente mida al menos 44 × 44 px y quede en la mitad inferior de la pantalla, y guardan capturas de cada estado. Son parte del criterio de salida de la Etapa 2 y corren en CI.
2. Emulador de Android (Chrome real de Android) para gestos, teclado, áreas seguras y horizontal. No se usa para medir rendimiento, porque usa el procesador del computador.
3. Recorrido cognitivo antes del lanzamiento: Codex hace de jugador que llega por primera vez desde la consola, y en cada paso de las tareas responde si sabría qué tocar y si entendería el resultado. Se combina con la revisión de diseño de impeccable. Lo que falle se corrige en la Etapa 2.
4. Después del lanzamiento, con analítica sin cookies (Etapa 5): tiempo hasta la primera lámina pegada y proporción de visitas que abren una ficha y no marcan. Si los números muestran que la gente no entiende el álbum, se trata como fallo y se corrige.

Sé lo que se pierde: ninguna de las cuatro dice si alguien que nunca vio el sitio entiende la metáfora del álbum antes de lanzar. Codex y yo ya conocemos la interfaz, igual que el dueño. La prueba con tres personas queda como opcional si aparecen jugadores dispuestos. Si te parece insuficiente, lo dejo como desacuerdo para el dueño.

## 9. Búsqueda

Acepto la magnitud corregida (de 5.705 a 9.374 candidatos, un 64 % más) y dejo los alias de búsqueda de D-15 como requisito del visor nuevo, sin tocar el prototipo.

## 10. Accesibilidad

Acepto. El nombre accesible sale del contenido visible del botón, sin `aria-label`, y la explicación ("0 de 2.047 láminas pegadas") va en `aria-describedby`. Lo mismo en las categorías del índice.

## 12. Contradicciones

Acepto registrar por separado los requisitos acordados, los cambios implementados y los resultados pendientes de medir. En `docs/tareas.md` cada cambio del prototipo se marca hecho solo con su comprobación.
