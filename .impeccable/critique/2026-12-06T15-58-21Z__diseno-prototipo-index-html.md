---
target: prototipo y cambios de la ronda 04
total_score: 25
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 2
target_identity: "file:C:\\Users\\Paul Ayala\\Desktop\\gtamap\\diseno\\prototipo\\index.html"
target_fingerprint: "sha256:57da273b89844c0f84a10786c76d1cfdfff2e56b57bde5a7bbc1f26d787d2480"
target_path: "C:\\Users\\Paul Ayala\\Desktop\\gtamap\\diseno\\prototipo\\index.html"
timestamp: 2026-12-06T15-58-21Z
slug: diseno-prototipo-index-html
---
Method: dual-agent (A: revisión de diseño · B: detector y navegador)

# Crítica del prototipo y de los cambios acordados en la ronda 04

## Puntaje de diseño (Nielsen)

| # | Heurística | Puntaje | Problema clave |
|---|---|---|---|
| 1 | Visibilidad del estado | 3 | Un fallo al guardar no se avisa; la página cambia de zona sola al mover el mapa |
| 2 | Coincidencia con el mundo real | 3 | "0 de 2.047" sin unidad visible; "pegadas" está oculto |
| 3 | Control y libertad | 2 | El asa nunca lleva a mínima; la zona no se puede fijar; no hay deshacer en el aviso |
| 4 | Consistencia | 3 | Los avisos de carga y error usan el borde discontinuo, que significa "te falta" |
| 5 | Prevención de errores | 2 | Un progreso ilegible se pisa en la siguiente marca; un enlace abre una misión sin pedir permiso |
| 6 | Reconocer en vez de recordar | 3 | Lo que falta está escondido dentro del acordeón de categorías |
| 7 | Flexibilidad y eficiencia | 2 | Hasta cuatro toques para marcar desde el índice; buscar y zoom arriba a la derecha |
| 8 | Estética y minimalismo | 3 | En la hoja asomada, banda, pestañas y filtros se comen el espacio de la tarea |
| 9 | Recuperación de errores | 2 | Reintentar mapa y datos está bien; los errores de almacenamiento son silenciosos |
| 10 | Ayuda | 2 | Nada explica qué es pegar ni qué cuenta como encontrado |
| Total | | 25/40 | Aceptable: base visual sólida; control, errores y eficiencia flojos |

## Especificidad
Hecho para este producto: casillero discontinuo contra lámina pegada con troquel y giro por número, color de página por zona, pila dibujada como lámina, marca "sin verificar" única, textos con humor de GTA. Lo intercambiable: el acordeón del índice y la barra superior. Riesgo: la lista de pendientes y la barra de acciones abajo acordadas en la ronda 04 pueden caer en el estándar que la dirección rechaza si no se dibujan con el lenguaje del álbum.

Detector: el escaneo del archivo salió limpio (0 hallazgos). En el navegador (servidor local, porque Chrome bloquea inyectar desde localhost en el sitio publicado) hubo 2 avisos, ambos falsos positivos: el recorte del contenedor de Leaflet, que es necesario, y un texto solo para lectores de pantalla que desborda a propósito. Extra medido: el contador de la banda se pasa 4 px en vertical, sin efecto visible.

## Problemas prioritarios
- [P0] Progreso que se pierde sin aviso (app.js:95-107). Ya está en las correcciones; falta un componente de aviso persistente definido en DESIGN.md. Comando: harden.
- [P1] "La encontré" puede quedar debajo del borde de la hoja asomada en 360 × 640 (cálculo, no medido), y la meta de mapa ≥50 % lo empeora. Arreglo: fijar la acción al pie de la hoja. Comando: layout.
- [P1] La hoja asomada no deja lugar para la tarea: en 360 × 640 ya ocupa el 54 % y banda, pestañas y filtros usan unos 200 px. Falta decidir qué manda en asomada: índice, pendientes o pestañas. Comando: adapt.
- [P2] La zona cambia sola y el acento pierde su significado; con zona fijada y zona que sigue al mapa habrá dos "dónde" sin regla de color. Comando: clarify.
- [P2] Marcar desde la lista y deshacer necesitan componentes que DESIGN.md no tiene (el aviso actual no acepta toques y dura 2,6 s). Comando: harden.

## Validación de los cambios acordados
- Respetan la dirección: nombre completo cuando falta el corto, columnas que bajan con texto grande, un toque sin confirmación (con deshacer duradero), spoilers en todas partes, nombres accesibles, área táctil de pilas sin agrandar el dibujo, cálculo único de la hoja.
- Crean un problema nuevo o falta diseñarlos: la forma de la lista de pendientes; tres accesos abajo (buscar, filtros, marcar) contra "una interfaz que no tape el mapa"; el ciclo del asa asomada → abierta → mínima salta el estado más útil; la pantalla de permiso de spoilers; el aviso accionable de versión nueva.
- Contradicción: el favicon con la "L" de la marca es en la práctica un isotipo, y PRODUCT.md dice que no se crea un logo sin que lo pida el dueño.
- Documentos desactualizados: el brief de superficie (hoja al 40 %, teselas de gtadb, zona por centro más cercano, cuadrícula en la primera vista), el resumen de DESIGN.md que habla de cuadrícula de cuatro columnas cuando la página es un índice, la regla del discontinuo frente a los estados de carga, y los Do's que dan por cumplidos los 44 px.

## Alertas por persona
- Jugador con una mano: buscar y zoom arriba a la derecha; "La encontré" fuera de la hoja asomada; aviso de 2,6 s que se pierde mirando la tele; abrir una categoría filtra el mapa y si se olvida cerrarla "faltan" puntos.
- Primera vez: 7 s de carga en frío; "0 de 2.047" sin unidad; nada explica pegar; "Nadie ha marcado nada aquí todavía" sugiere una comunidad que no existe.
- Lector de pantalla: el aria-label del mapa está en un div sin rol; el cambio automático de zona no se anuncia; el foco se pierde al tocar una pestaña de zona; un deshacer dentro de un aviso que se va solo no se puede alcanzar.

## Preguntas
1. Si la tarea es "qué me falta donde estoy", ¿la vista asomada en el celular debería mostrar los huecos de la zona en vez del índice de categorías?
2. ¿La página debería quedarse en la zona elegida y seguir al mapa solo si la persona lo pide?
3. ¿Qué ve la persona al volver mañana? Un "llevas 12 esta semana" daría un cierre que hoy no existe.
