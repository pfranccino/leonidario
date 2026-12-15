# Revisión de definiciones con Codex

## Cómo lanzarla

Desde la carpeta del proyecto, en una sesión de Codex:

```
Sigue las instrucciones de docs/revision-codex.md
```

O sin sesión interactiva, en modo de solo lectura (Codex no puede tocar archivos; su respuesta final queda guardada en el archivo de `-o`):

```
codex exec --skip-git-repo-check -s read-only -c 'web_search="live"' -o docs/revisiones/codex-01.md "Sigue las instrucciones de docs/revision-codex.md. Estás en solo lectura: entrega la revisión completa como mensaje final."
```

`--skip-git-repo-check` hace falta mientras la carpeta no sea un repositorio git.

Para rondas siguientes, cambia el número del archivo de salida (`codex-02.md`, `codex-03.md`) y, si quieres, limita la revisión a las decisiones de esa etapa.

---

## Instrucciones para Codex

Eres el revisor escéptico de este proyecto. Tu trabajo es encontrar dónde fallan las decisiones antes de que se escriba código. No suavices una objeción para que coincida con el plan. Si una decisión está bien, dilo en una línea y sigue con la próxima.

El proyecto lo lleva una sola persona, que además modera. Juzga cada decisión también por el mantenimiento y el tiempo que le exige a esa persona.

1. Lee completos `PLAN.md`, `docs/decisiones.md` y `docs/mapa-base.md`.
2. Para cada decisión en estado "propuesta", escribe:
   - Veredicto: se sostiene, cambiar o falta información.
   - Objeción: el argumento más fuerte en su contra, aunque al final se sostenga.
   - Alternativa: si el veredicto es cambiar, qué harías en su lugar y qué etapa del plan afecta.
   - Evidencia: un enlace a documentación oficial cuando el argumento dependa de precios, cuotas, límites o términos de servicio. Si no pudiste verificar algo, escríbelo así.
3. Confirma o corrige cada dato marcado [verificar], con la fuente.
4. Busca huecos: cosas que el plan no cubre y que bloquearían una etapa o harían fallar su criterio de salida.
5. Señala contradicciones entre `PLAN.md` y `docs/decisiones.md`.

Reglas:

- No edites `PLAN.md` ni `docs/decisiones.md`. No escribas código.
- Escribe todo en `docs/revisiones/codex-01.md`, con este formato:

```
# Revisión Codex 01

## D-XX. <título>
Veredicto: se sostiene | cambiar | falta información
Objeción: ...
Alternativa: ...
Evidencia: ...

(una sección por decisión)

## Datos [verificar]
- <dato>: confirmado | corregido a <valor>. Fuente: <enlace>

## Huecos
- ...

## Contradicciones
- ...
```

---

## Ronda 02 (5 dic 2026)

Lanzamiento:

```
codex exec --skip-git-repo-check -s read-only -c 'web_search="live"' -o docs/revisiones/codex-02.md "Sigue las instrucciones de docs/revision-codex.md, ronda 02. Estás en solo lectura: entrega la revisión completa como mensaje final."
```

Esta ronda reemplaza los pasos 1 y 2 de arriba y mantiene las reglas y el formato, con el título "Revisión Codex 02".

1. Lee `docs/decisiones.md`, `docs/fuentes-de-datos.md`, `docs/mapa-base.md` y `docs/revisiones/codex-01.md`.
2. Revisa solo lo que cambió después de la ronda 01: D-02 (póster oficial como mapa base), D-06 (primera taxonomía en `diseno/herramientas/taxonomia.json`), D-07 (marco en coordenadas del juego y calibración del póster), D-18 (importación de cuatro fuentes abiertas) y D-21 (zonas trazadas a mano en `diseno/herramientas/zonas.json`).
3. Puedes leer el código del prototipo y de las herramientas (`diseno/prototipo/`, `diseno/herramientas/`) para comprobar lo que dicen los documentos. Busca en especial:
   - Errores en la conversión de coordenadas o en la detección de duplicados.
   - Datos de terceros insertados en la página sin escapar.
   - Ids de origen que podrían cambiar y romper el progreso guardado.
4. Licencias:
   - ¿La atribución del prototipo cumple CC BY 4.0 para cada fuente?
   - ¿Pueden convivir datos CC BY 4.0 importados con aportes de la comunidad bajo CC BY-SA 4.0 (D-16)?
   - ¿Cumple el crédito de los glifos de game-icons.net (CC BY 3.0)?
   - ¿Qué riesgo concreto tiene publicar el póster de Rockstar cortado en teselas? Cita fuentes.
5. Mapa base: compara el póster con estas alternativas y di cuál evaluarías primero y por qué. Considera calidad, licencia, riesgo de propiedad intelectual y trabajo para una persona.
   - Las teselas de Open GTA 6 Map (CC BY 4.0, generadas desde sus vectores).
   - Un mapa propio dibujado con los vectores abiertos de Open GTA 6 Map (`land.json`, `surface.json`, `roads.json`, `rails.json`).
   - Las teselas de gtadb.org.
   - El mapa de la wiki de Weird Gloop.
   - Capturas propias del mapa del juego.
6. Escribe todo en `docs/revisiones/codex-02.md`.

---

## Ronda 03 (6 dic 2026): debate de tres vueltas sobre D-22

Tema único: D-22, progreso guardado en la cuenta, y su excepción a D-09. Mantiene las reglas de arriba (solo lectura, sin código) y cambia el formato: es un debate entre Codex y Claude, tres vueltas de Codex con una respuesta de Claude entre cada una.

Lanzamiento de la vuelta N (1, 2 o 3):

```
codex exec --skip-git-repo-check -s read-only -c 'web_search="live"' -o docs/revisiones/codex-03-vN.md "Sigue las instrucciones de docs/revision-codex.md, ronda 03, vuelta N. Estás en solo lectura: entrega tu vuelta completa como mensaje final."
```

Material: `PLAN.md` (arquitectura, Etapa 3 y modelo de datos), D-09, D-16, D-18, D-20 y D-22 en `docs/decisiones.md`, y el progreso del prototipo en `diseno/prototipo/app.js` (`cargarProgreso`, `guardarProgreso`, `resolver`).

Vuelta 1. Ataca D-22. Para cada punto da veredicto (se sostiene, cambiar, falta información), la objeción más fuerte y la alternativa. Busca en especial:
- Si abrir `progreso/{uid}` al cliente debilita D-09 y qué deben validar las reglas para que no se abuse (tamaño, campos, frecuencia, ids basura).
- Si el formato de fechas firmadas une bien dos teléfonos: relojes desfasados, marcas sin conexión, una lámina quitada y pegada varias veces, la primera subida sin fechas.
- Ruta del servidor contra escritura directa, y persistencia del SDK contra cola propia en `localStorage`, juzgadas por el mantenimiento para una persona.
- Cuotas y límites de Spark y de Firestore (lecturas, escrituras, almacenamiento, campos por documento, tamaño), con enlaces oficiales.
- Si la Etapa 3 es el lugar correcto y qué falta para cumplir su criterio de salida.
Formato: `# Ronda 03, vuelta 1`, con secciones numeradas `## 1. <tema>`.

Vuelta 2. Lee `codex-03-v1.md` y la respuesta de Claude en `codex-03-respuesta-1.md`. Por cada punto: si la respuesta te convence, dilo en una línea; si no, contesta el argumento con evidencia. Agrega solo problemas nuevos que la respuesta haya creado. Formato: `# Ronda 03, vuelta 2`, con la misma numeración.

Vuelta 3. Lee todo lo anterior y `codex-03-respuesta-2.md`. Cierra cada punto con una de tres posiciones: acuerdo, desacuerdo que queda para que decida el dueño del proyecto (con las dos posturas en una línea cada una) o falta una prueba (cuál y en qué etapa). Termina con el texto que propones para D-22. Formato: `# Ronda 03, vuelta 3`.

Claude escribe cada respuesta en `docs/revisiones/codex-03-respuesta-N.md`, con la misma numeración: acepta, rechaza con argumento o pide evidencia. Después de la vuelta 3, Claude actualiza D-22 y deja los desacuerdos para que los decidas tú.

---

## Ronda 04 (6 dic 2026): debate de cuatro vueltas sobre rendimiento en celular y diseño

Dos temas antes de empezar la Etapa 1: el rendimiento del prototipo en celular y las decisiones de diseño. Mantiene las reglas de siempre (solo lectura, sin código) y el formato de debate de la ronda 03, ahora con cuatro vueltas de Codex y una respuesta de Claude entre cada una.

Lanzamiento de la vuelta N (1 a 4):

```
codex exec --skip-git-repo-check -s read-only -c 'web_search="live"' -o docs/revisiones/codex-04-vN.md "Sigue las instrucciones de docs/revision-codex.md, ronda 04, vuelta N. Estás en solo lectura: entrega tu vuelta completa como mensaje final."
```

Material:
- Mediciones: `docs/revisiones/datos-04-rendimiento-movil.md` (Lighthouse móvil, tres corridas, encabezados de caché). No puedes medir desde el modo de solo lectura: razona sobre estos datos y sobre el código, y di qué medición falta cuando un argumento la necesite.
- Diseño: `PRODUCT.md`, `DESIGN.md`, D-03, D-04, D-06, D-08, D-15 y D-21 en `docs/decisiones.md`, y la Etapa 2 de `PLAN.md`.
- Código: `diseno/prototipo/` (`index.html`, `estilos.css`, `app.js`, `iconos.js`) y el formato de `datos/leonida.json`.

Contexto: la Etapa 2 rehace el visor en Next.js (D-01), así que separa lo que hay que arreglar en el prototipo publicado de lo que debe quedar como requisito del visor nuevo. Leonidario compite como herramienta de progreso en el celular: la gente juega en consola y consulta en el teléfono (`PLAN.md`, contexto).

Vuelta 1. Ataca las dos áreas. Para cada punto: veredicto (se sostiene, cambiar, falta información), la objeción más fuerte, la alternativa y la evidencia (dato medido, línea de código o enlace oficial).
- Rendimiento: el LCP de 7 s y por qué (scripts que bloquean, `leonida.json` de 1,2 MB, fuentes externas, teselas), el costo de pintar y agrupar 9.471 puntos en un teléfono de gama media, la caché (`max-age=0` en datos y teselas), y si el límite de 1 MB de D-08 y el reparto del JSON alcanzan. Propón metas numéricas para el protocolo de medición de la Etapa 2.
- Diseño: si `DESIGN.md` y el prototipo sirven a quien juega con el teléfono en una mano (alcance del pulgar, objetivos táctiles, panel inferior, marcar con un toque, legibilidad con poca luz), la dirección "Álbum de láminas", la taxonomía y las zonas tal como se ven, la accesibilidad (las fallas de Lighthouse incluidas), y contradicciones entre `DESIGN.md`, `PRODUCT.md` y el prototipo.
Formato: `# Ronda 04, vuelta 1`, con secciones numeradas `## 1. <tema>`, primero rendimiento y después diseño.

Vuelta 2. Lee `codex-04-v1.md` y `codex-04-respuesta-1.md`. Por cada punto: si la respuesta te convence, una línea; si no, contesta con evidencia. Agrega solo problemas nuevos que la respuesta haya creado. Misma numeración.

Vuelta 3. Lee todo lo anterior y `codex-04-respuesta-2.md`. Igual que la vuelta 2, y además ordena por prioridad lo que sigue abierto: qué bloquea la Etapa 2, qué se arregla en el prototipo ya y qué puede esperar.

Vuelta 4. Lee todo lo anterior y `codex-04-respuesta-3.md`. Cierra cada punto con una de tres posiciones: acuerdo, desacuerdo para que decida el dueño del proyecto (las dos posturas en una línea cada una) o falta una medición (cuál, con qué protocolo y en qué etapa). Termina con dos listas: los cambios al prototipo publicado y los requisitos de rendimiento y diseño del visor de la Etapa 2, con sus metas numéricas.

Claude escribe cada respuesta en `docs/revisiones/codex-04-respuesta-N.md`, con la misma numeración. Después de la vuelta 4, Claude actualiza `PLAN.md`, `DESIGN.md`, `docs/decisiones.md` y `docs/tareas.md`, y deja los desacuerdos para que los decidas tú.

## Ronda 05 (7 dic 2026): debate de tres vueltas sobre D-01, Next.js o Astro

Tema único: D-01, reabierta. Mantiene las reglas de siempre (solo lectura, sin código, sin editar los documentos) y el formato de debate de la ronda 03: tres vueltas de Codex con una respuesta de Claude entre cada una.

Lanzamiento de cada vuelta (cambia N):

```
codex exec -s read-only -c 'web_search="live"' -o docs/revisiones/codex-05-vN.md "Sigue las instrucciones de docs/revision-codex.md, ronda 05, vuelta N. Estás en solo lectura: entrega tu vuelta completa como mensaje final."
```

Vuelta 1. Lee `PLAN.md`, `docs/decisiones.md` (en especial D-01, D-04, D-08, D-09, D-11, D-12 y D-22), `docs/etapa2-visor.md` y `docs/revisiones/datos-05-framework.md`. Puedes leer el código de las dos pruebas en `pruebas/d01/` y el prototipo en `diseno/prototipo/`. El dueño del proyecto preguntó por qué Next.js y no algo más liviano; Claude propone Astro. Ataca la propuesta y defiende Next.js donde corresponda:

1. ¿La medición es justa? Busca sesgos en cómo se armaron las pruebas (el mapa envuelto en Next.js, servidores locales distintos, gzip en vez de brotli, una sola página por punto) y di qué cambiaría el resultado.
2. El TBT más alto del mapa en Astro: ¿qué lo explica y qué medición lo resolvería?
3. Para cada cosa que el plan da por hecha con Next.js, di si Astro en Vercel la cubre hoy, con evidencia oficial: regeneración a pedido del JSON y de `/punto/[slug]` cuando se aprueba un cambio (D-08), BotID en rutas de escritura (D-12), imágenes para redes por punto (Etapa 5), autenticación de Firebase en rutas del servidor (D-09), preview por PR.
4. La Etapa 2 pide un visor con estado, búsqueda accesible, lista, ficha y progreso (`docs/etapa2-visor.md`). ¿Sigue siendo razonable sin React, o el visor termina necesitando un framework de componentes? Si lo necesita, ¿cambia el peso medido?
5. Mantenimiento para una persona sola: cambios incompatibles de Next.js y de Astro en el último año, requisitos de Node y qué tan seguido obligan a tocar código. Con fuentes.
6. Riesgos de migrar más tarde si se elige mal ahora.

Formato: `# Ronda 05, vuelta 1`, puntos numerados como arriba, cada uno con posición (Next.js, Astro o falta información), argumento y evidencia. Datos [verificar] de D-01: confirmado o corregido, con la fuente.

Cambio del 7 dic 2026: el dueño del proyecto pidió decidir por las necesidades del negocio, la mantenibilidad y las funciones que aporta cada framework, sin más mediciones de segundos. El debate se cierra en la vuelta 2.

Vuelta 2, la última. Lee `codex-05-v1.md` y `codex-05-respuesta-1.md`. Juzga la propuesta solo con los cinco criterios de negocio de la respuesta: mapa en el celular, páginas para buscadores, publicar lo aprobado, mantenimiento por una persona y llegar a tiempo. No pidas mediciones de rendimiento nuevas. Para cada criterio, di si estás de acuerdo con la tabla o corrígela, con evidencia oficial cuando dependa de una función o de un cambio de versión. Después juzga la condición de salida: si la prueba propuesta es suficiente para cubrir el riesgo de Astro y qué le falta. Cierra con una de tres posiciones (acuerdo con Astro con condición, acuerdo con Next.js o desacuerdo que decide el dueño, con las dos posturas en una línea cada una) y con el texto que propones para D-01. Formato: `# Ronda 05, vuelta 2 (final)`.

Después de la vuelta 2, Claude actualiza D-01 y las decisiones afectadas, y deja los desacuerdos para que decidas tú.

## Ronda 06 (7 dic 2026): revisión del código base de la Etapa 1

Una sola vuelta, en solo lectura, sobre el PR #1 (`git diff main...etapa1/base`): el sitio Astro en `sitio/`, las reglas de Firestore, la guarda de credenciales, los scripts de primer moderador, respaldo y restauración, sus pruebas y la CI.

```
codex exec -s read-only -c 'web_search="live"' -o docs/revisiones/codex-06.md "Sigue las instrucciones de docs/revision-codex.md, ronda 06. Estás en solo lectura: entrega la revisión completa como mensaje final."
```

Busca, en este orden:

1. Errores que dejen leer o escribir Firestore desde el cliente, o que permitan usar credenciales de producción fuera de producción (D-09, D-10).
2. Errores del respaldo y la restauración que pierdan o cambien datos sin avisar: tipos no cubiertos, documentos o subcolecciones que no se recorren, lotes, restauración encima de datos (D-20).
3. Errores del primer moderador: carreras, más de un moderador, auditoría incompleta (D-09).
4. Huecos de las pruebas: qué caso importante no está probado.
5. Configuración: CI, versiones fijadas, Node, ISR, lo que se suba por error a git o a Vercel.

Reglas: no edites archivos. Cada hallazgo con archivo y línea, el escenario concreto que falla y la corrección que propones. Separa lo que bloquea integrar el PR de lo que puede esperar. Si algo está bien, una línea. Formato: `# Revisión Codex 06`, con secciones "Bloquea", "Puede esperar" y "Bien".

## Ronda 10 (11 dic 2026): debate de dos vueltas sobre la fluidez del mapa

Paul pidió un plan para que el mapa se mueva con fluidez sin cambiar de motor. Mantiene las reglas de siempre (solo lectura, sin código, sin editar los documentos). Dos vueltas de Codex con una respuesta de Claude entre ellas.

Lanzamiento de cada vuelta (cambia N):

```
codex exec -s read-only -c 'web_search="live"' -o docs/revisiones/codex-10-vN.md "Sigue las instrucciones de docs/revision-codex.md, ronda 10, vuelta N. Estás en solo lectura: entrega tu vuelta completa como mensaje final."
```

Material:
- Propuesta: `docs/revisiones/codex-10-propuesta.md` (P1 a P6, cada una con preguntas para refutarla).
- Mediciones: `docs/revisiones/datos-10-fluidez.md`. Los scripts y el parche de experimento están en `docs/revisiones/datos-10-fluidez/`. Si tu entorno no puede abrir un navegador, razona sobre los datos y el código, y di qué medición falta.
- Código: `sitio/src/visor/` (`pines.ts`, `hoja.ts`, `mapa.ts`, `teselas.ts`), `sitio/src/estilos/visor.css`, y `leaflet.markercluster` 1.5.3 y `leaflet` 1.9.4 en `sitio/node_modules`.
- Metas: `docs/etapa2-visor.md`. Decisiones: D-04 y D-08 en `docs/decisiones.md`.
- El arreglo de la grilla de P3 está en la rama `fix/escritorio-panel` (`git show 659ea20` y `git show 3eb442e`).

Vuelta 1. Ataca la propuesta y las mediciones. Para cada P: veredicto (se sostiene, cambiar, falta información), la objeción más fuerte, la alternativa y la evidencia (dato medido, línea de código o enlace oficial). Contesta las preguntas para refutar de cada P. Busca además sesgos de la medición (recorrido, Chromium sin interfaz, `requestAnimationFrame` como medida, tres corridas, el perfil de escritorio con la CPU frenada) y costos del DOM que las variantes no tocan. Formato: `# Ronda 10, vuelta 1`, con una sección `## P1` a `## P6` y al final `## Medición`.

Vuelta 2, la última. Lee `codex-10-v1.md` y `codex-10-respuesta-1.md`, y los scripts nuevos `medir2.mjs`, `huecos.mjs` y `loaf.mjs` con sus resultados (`datos-10-fluidez/*.jsonl`). Cierra cada punto con una de tres posiciones: acuerdo, desacuerdo para que decida el dueño del proyecto (las dos posturas en una línea cada una) o falta una medición (cuál y con qué protocolo). Termina con el plan en orden: qué se hace primero, con qué criterio de salida medido, y qué queda en reserva. Formato: `# Ronda 10, vuelta 2 (final)`.

Claude escribe la respuesta en `docs/revisiones/codex-10-respuesta-1.md`. Después de la vuelta 2, Claude escribe el plan en `docs/plan-fluidez.md` y deja los desacuerdos para que decidas tú.

### Ronda 10, vueltas 3 a 9 (pedido de Paul, 11 dic 2026)

Paul pidió seguir hasta nueve vueltas mientras queden dudas, y revisar todas las áreas posibles. La vuelta 2 dejó puntos con "falta una medición"; Claude implementó la candidata en la rama `perf/fluidez-candidata` (`git log develop..perf/fluidez-candidata`), con pruebas e2e, y midió lo que pediste.

Lanzamiento de la vuelta N (3 a 9):

```
codex exec -s read-only -c 'web_search="live"' -o docs/revisiones/codex-10-vN.md "Sigue las instrucciones de docs/revision-codex.md, ronda 10, vuelta N. Estás en solo lectura: entrega tu vuelta completa como mensaje final." < /dev/null
```

Vuelta N. Lee todas las vueltas y respuestas anteriores de la ronda 10, en especial `codex-10-respuesta-(N-1).md`. Material nuevo: el código de la candidata (`git show perf/fluidez-candidata`, `git diff develop perf/fluidez-candidata`), sus pruebas (`sitio/pruebas/e2e/fluidez.spec.ts` en esa rama) y los scripts y resultados en `docs/revisiones/datos-10-fluidez/` (`medir3.mjs`, `cobertura.mjs`, `m3-*.jsonl`).

Para cada punto abierto: cerrado (una línea con la evidencia que lo cierra), sigue abierto (qué falta, con qué prueba exacta) o desacuerdo para Paul (las dos posturas en una línea cada una). Después busca en áreas que nadie revisó todavía: accesibilidad (foco, lector de pantalla, movimiento reducido), memoria tras muchos ciclos, filtros y búsqueda con la candidata, el tema oscuro, Safari, el código de la candidata (errores, carreras entre eventos, fugas de listeners) y las propias pruebas e2e (si de verdad atrapan lo que dicen). No repitas puntos cerrados.

Formato: `# Ronda 10, vuelta N`, con `## Abiertos de la vuelta anterior`, `## Nuevos` y `## Estado`. `## Estado` termina con una línea: "Quedan abiertos: <lista>" o "No quedan puntos abiertos". Con "No quedan puntos abiertos", o en la vuelta 9, cierra con el plan en orden y sus criterios de salida.

Claude escribe cada respuesta en `docs/revisiones/codex-10-respuesta-N.md` y lanza la vuelta siguiente mientras queden puntos abiertos.
