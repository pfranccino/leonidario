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
