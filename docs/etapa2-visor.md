# Requisitos del visor (Etapa 2)

Acordados en la ronda 04 con Codex (`docs/revisiones/codex-04-*.md`, 6 dic 2026). Son requisitos y metas: nada de esto está implementado ni medido todavía. Cada resultado se registra junto al requisito cuando exista.

## Antes de empezar a construir

- Qué significa completar Vehículos destacados y Eventos aleatorios (D-06). Lo decide el dueño del proyecto; bloquea los contadores definitivos.
- Contrato de carga y publicación: presupuesto del índice, detalles bajo demanda, versiones compatibles entre índice, tablas y detalles, y conservación de versiones antiguas (D-05, D-08).
- Protocolo de medición fijado (abajo).

## Protocolo de medición

1. Registrar revisión del despliegue, modelo y memoria del teléfono, sistema, navegador, dimensiones CSS y DPR, y la gama del dispositivo. Un teléfono de gama alta no se presenta como prueba de gama media.
2. Referencia de laboratorio: Lighthouse 12.8.2, perfil móvil, RTT 150 ms, 1,6 Mbps de bajada y CPU ×4, con la versión de Chrome y el equipo anfitrión. Esos resultados van separados de los del teléfono.
3. Cinco navegaciones frías y cinco calientes con el mismo progreso de prueba. Las calientes conservan caché y almacenamiento (`--disable-storage-reset` en Lighthouse). Se publican todos los resultados, la mediana y el peor caso.
4. Datos: los 9.471 puntos con los filtros iniciales y con todo visible, la zona más densa y un conjunto sintético de 20.000 puntos, marcado como sintético. Con progreso vacío y casi completo.
5. Veinte repeticiones por operación: filtros, selección, primera búsqueda, marcar y deshacer. Se mide la primera respuesta visual y, por separado, el fin del trabajo.
6. Desplazamiento y zoom durante 20 s, cambios rápidos de filtros y memoria tras 50 ciclos sobre vistas ya calentadas.
7. Safari de iPhone: comprobación funcional si hay un iPhone disponible. Si no, se registra como no probado.

La primera medición física se hace al comienzo de la Etapa 2 y sirve de línea base para fijar el umbral definitivo de fluidez, antes de evaluar el visor final. Si una meta baja, se escribe el valor aceptado, la evidencia y el motivo. Estas metas son del proyecto: cinco corridas de laboratorio no equivalen a los Core Web Vitals de campo, y Lighthouse de navegación no mide INP.

## Metas

| Medida | Meta |
|---|---|
| Índice inicial completo (aunque venga en varias respuestas) | ≤1.000.000 bytes sin comprimir y ≤250 KiB transferidos |
| Carga inicial completa (índice, JS, estilos, fuentes, teselas iniciales) | ≤750 KiB transferidos |
| LCP frío | mediana ≤2,5 s; ninguna corrida >3 s |
| LCP caliente | mediana ≤1,5 s; ninguna corrida >2 s |
| Mapa útil: vista prevista, teselas necesarias, puntos y marcado disponibles | ≤3,5 s frío; ≤2 s caliente |
| TBT de laboratorio | mediana ≤200 ms |
| CLS | ≤0,1 por navegación |
| Respuesta visual a filtros, selección y marcado | p95 ≤200 ms |
| Actualización completa tras un filtro, sin descargas nuevas | p95 ≤500 ms |
| Desplazamiento y zoom durante 20 s | provisional: promedio ≥50 FPS y p95 ≤33 ms por cuadro |
| Pausas durante interacción estable | ninguna >100 ms atribuible a la aplicación |

Resultado de laboratorio del 12 dic 2026 (revisión Codex 10, `docs/revisiones/datos-10-fluidez/final-*.jsonl`), con gestos reales, al menos 20 s de movimiento y cinco corridas por compilación. Celular simulado (CPU ×4): 58,4 FPS, p95 de 16,8 ms y pausa máxima de 83,2 ms (peor caso 100,0 ms); cumple 5 de 5. Escritorio (1366 × 768, CPU normal): 57,4 FPS, p95 de 16,8 ms y pausa máxima de 66,7 ms; cumple 5 de 5. Antes de los cambios no cumplía ninguna corrida (pausas de 183 a 317 ms). Memoria tras 50 ciclos: +0,2 MiB. Falta la medición en un teléfono real.
| Memoria tras 50 ciclos | crecimiento retenido ≤10 MiB, sin crecimiento continuo; una vez antes de cerrar y tras cada cambio grande |

## Diseño y uso

- Decidido por el dueño el 6 dic 2026, tras la crítica de impeccable: en el celular, la hoja asomada muestra los pendientes de la zona como casilleros vacíos del álbum, no el índice de categorías; el índice queda en la hoja abierta. La página se queda en la zona elegida y no cambia sola al mover el mapa: si el mapa muestra otra zona, aparece "Ir a esta zona". El acento es siempre la zona de la página. "La encontré" queda fija al pie de la hoja.
- Se conserva la dirección "Álbum de láminas" (`DESIGN.md`), con una lista operativa de pendientes del área visible, columnas que bajan cuando el texto se agranda y el nombre completo cuando falta el corto.
- Con el punto seleccionado, marcar requiere un toque y sin confirmación. Marcado directo desde la lista y deshacer.
- Buscar, abrir filtros y marcar el punto seleccionado tienen un acceso desde la parte baja en el estado de uso correspondiente. Los controles de la tarea quedan visibles, operables y sin superposiciones.
- Hoja inferior con los estados `minima`, `asomada` y `abierta`. Tocar el asa recorre `asomada` → `abierta` → `minima`, y su nombre accesible anuncia la acción siguiente. Cuando falta espacio (teclado, horizontal), menos estados y nunca un control de cierre o un campo activo fuera de pantalla.
- En exploración vertical, el mapa conserva al menos el 50 % del área útil.
- Tamaños a comprobar: 320 × 568, 360 × 640 y 390 × 844, en vertical y horizontal, con teclado, barras del navegador y áreas seguras.
- Zonas e ids estables; búsqueda global identificada como tal, con alias (D-15); filtros activos visibles; zona fijada distinta de la zona que sigue al mapa; Lugares oculto al abrir, con su interruptor visible.
- Spoilers protegidos en el mapa, la búsqueda, los conteos, los enlaces directos y la selección.
- Progreso local con el formato versionado de D-22. Ningún fallo de lectura o escritura se esconde, y el progreso original nunca se pisa sin que la persona lo pida.

## Accesibilidad y legibilidad

- Objetivos táctiles efectivos de 44 × 44 px CSS, contando superposiciones. Es un compromiso del proyecto; WCAG 2.2 AA pide 24 × 24 con excepciones.
- El nombre accesible contiene el texto visible; las explicaciones van en `aria-describedby`.
- Cero fallas automáticas aplicables en mapa, lista, búsqueda, ficha, errores y hoja compacta, más un recorrido manual registrado con teclado, lector de pantalla y control por voz.
- Ambos temas con brillo bajo, texto al 200 %, DPR 2 y 3 y zoom máximo. Contraste medido sobre lo renderizado: 4,5:1 texto normal, 3:1 texto grande e información gráfica.
- La animación de pegar se mantiene si cumple los tiempos, y el estado se entiende con movimiento reducido.
- Teselas de mayor densidad solo después de comparar nitidez y bytes en las mismas vistas.

## Cómo se comprueba sin reclutar jugadores

Decidido por el dueño del proyecto el 6 dic 2026:

1. Pruebas de Playwright con perfiles de teléfono en los tres tamaños, en CI. Recorren encontrar un pendiente de la zona visible, abrir la ficha, marcar, deshacer, buscar y minimizar la hoja. Comprueban estados, dimensiones, superposiciones y accesos desde abajo. No tienen meta de tiempo humana.
2. Emulador de Android para gestos, teclado, áreas seguras y horizontal. No sirve para medir rendimiento.
3. Comprobación física del dueño en su teléfono, con cada mano por separado.
4. Recorrido cognitivo de Codex antes del lanzamiento: por cada paso, objetivo, señal visible, respuesta y dudas abiertas. Se combina con la revisión de diseño de impeccable.

Límite conocido: nada de esto comprueba si alguien que nunca vio el sitio entiende el álbum. Queda sin validar antes del lanzamiento. La prueba con jugadores es opcional, y las métricas de uso son opcionales en la Etapa 5 (los eventos personalizados de Vercel Web Analytics requieren un plan pago).

## Qué puede esperar

Cambiar de agrupador, usar workers, cargar por zonas o aumentar la densidad de teselas: solo con una medición que lo justifique.
