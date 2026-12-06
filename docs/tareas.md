# Tareas

Dueños: Tú, Claude, Codex. Marca con [x] lo que esté hecho. Dentro de cada etapa el orden importa solo donde dice "después de".

## Etapa 0. Definiciones

- [x] Claude: correr la revisión 01 de Codex.
- [x] Tú: elegir el nombre (Leonidario, en `leonidario.vercel.app`).
- [ ] Tú: dar el visto bueno a las resoluciones de las revisiones 01 y 02 (`docs/decisiones.md`).
- [x] Tú: decidir qué hace Leonidario que GTA Town no hace (herramienta de progreso en el celular).
- [x] Tú: país desde el que publicas y países a los que apunta (Chile; hispanohablantes, español neutro).
- [x] Claude: escribir `PRODUCT.md` con tus respuestas.
- [x] Tú: elegir la dirección visual en la página de decisión de impeccable (Álbum de láminas).
- [x] Claude: prototipo de la pantalla del mapa con la dirección elegida (`diseno/prototipo/`).
- [x] Claude: revisión final de impeccable y `DESIGN.md` escrito a partir del prototipo.
- [ ] Tú: probar el prototipo en tu celular y decir qué cambiarías.
- [x] Claude: evaluar las teselas de gtadb.org como mapa base (D-02): incompletas, sirven solo de prueba.
- [x] Tú: descargar el póster oficial a `mapa/fuentes/`.
- [x] Claude: evaluar el póster oficial como mapa base (D-02): mapa limpio de una pieza, ya en el prototipo.
- [x] Tú: confirmar el mapa base de la versión 1 (D-02): el póster, con el riesgo conocido.
- [x] Claude: bajar la versión imprimible del póster (5775 x 7900 px) y usarla en el prototipo, con tu autorización.
- [x] Claude: revisar el marco de coordenadas y los datos de gtadb.org (D-07, D-18).
- [x] Claude: importar las fuentes abiertas al prototipo: 9.471 puntos, con zonas, categorías y créditos (`docs/fuentes-de-datos.md`).
- [ ] Tú: revisar la taxonomía propuesta (D-06) y las zonas (D-21) en el prototipo.
- [ ] Tú: prueba de 4 capturas, solo si ninguna fuente sirve (`docs/mapa-base.md`, paso 1).
- [ ] Tú: anotar categorías del juego que falten en la taxonomía propuesta (D-06).
- [ ] Tú: definir el alcance de la semilla para el lanzamiento (D-18).
- [ ] Claude: borradores del aviso de sitio de fans, los términos y la privacidad (después de D-16).
- [x] Codex: revisión 02 sobre las decisiones que cambiaron (`docs/revisiones/codex-02.md`).
- [x] Claude: arreglar lo que la revisión 02 encontró en el prototipo: progreso que se borraba, alias perdidos, zonas distintas entre datos y visor, créditos de glifos y enlaces de licencias.
- [x] Claude: registro del mapa base y de los datos con sus huellas (`mapa/FUENTES.md`).
- [x] Claude: publicar el código, el plan y las decisiones en GitHub (`pfranccino/leonidario`) sin el arte de Rockstar.
- [x] Tú y Claude: publicar el prototipo en `leonidario.vercel.app`, con el mapa servido desde Cloudflare.
- [ ] Tú: decidir qué cuenta como encontrado en las categorías que no son fijas, como vehículos que aparecen o eventos aleatorios (D-06).
- [ ] Claude y tú: tabla de controles de precisión (D-07). Claude elige unos 20 puntos repartidos por las seis zonas y fija la tolerancia antes de medir; tú confirmas en el juego dónde están.

## Etapa 1. Base del proyecto

No espera al mapa, al diseño ni a la diferencia con GTA Town.

- [ ] Tú: crear cuentas en GitHub, Vercel y Firebase (dos proyectos en plan Spark: desarrollo y producción).
- [ ] Claude: proyecto Next.js, CI, reglas de Firestore cerradas y sus pruebas.
- [ ] Claude: prueba de credenciales del Admin SDK (D-10).
- [ ] Claude: script del primer moderador y script de respaldo, con la restauración ensayada.
- [ ] Tú: conectar el repositorio a Vercel con el nombre `leonidario` (Claude te guía paso a paso).
- [ ] Claude: primer PR de prueba con su preview funcionando.
- [ ] Codex: revisión del código base.

## Etapa 2. Mapa de solo lectura

- [ ] Claude: visor sobre una imagen de prueba, con filtros, búsqueda, lista accesible, estado en la URL, ficha y progreso personal.
- [x] Tú: crear una cuenta gratuita de Cloudflare y subir las teselas del póster (D-05).
- [ ] Claude: imagen maestra, calibración y teselas publicadas (`docs/mapa-base.md`, pasos 4 y 5).
- [ ] Tú: elegir el glifo y el color de cada categoría (D-03).
- [ ] Claude: sprite de íconos y página de atribuciones.
- [ ] Claude: registro de identidad e importación repetible (D-18): alias, fusiones, retirados, revisión de cada fuente, correcciones separadas de lo importado y una comparación revisable en cada actualización.
- [ ] Claude: clasificar spoilers y condiciones (horario, avance de la historia) al importar (D-18).
- [ ] Claude: separar textos y metadatos del resumen para quedar bajo 1 MB (D-08).
- [ ] Claude: traducir al español las notas de las fuentes, o decidir cómo hacerlo.
- [ ] Tú: cargar en la planilla semilla los puntos que no vengan de datos abiertos.
- [ ] Tú y Claude: fijar el protocolo de medición y medir en tu celular.
- [ ] Codex: revisión de la etapa.
- [ ] Claude: aviso de que el progreso vive en ese navegador.
- [ ] Claude: formato local del progreso versionado (D-22): pegadas, quitadas, cambios pendientes, migración del array del prototipo y fallos de almacenamiento visibles.
- [ ] Claude: registro de identidad con destinos finales de alias y lista histórica de ids (D-18, lo necesita D-22).

## Etapas 3 a 6

- [x] Claude y Codex: debate de tres vueltas sobre D-22 (progreso en la cuenta), en `docs/revisiones/codex-03-*.md`.
- [ ] Tú: aprobar D-22 después del debate.
- Etapa 3, antes de los aportes: progreso sincronizado con la cuenta, sin exportación a archivo (`PLAN.md`, Etapa 3; D-22). Al empezar: comparar formatos midiendo su costo, y escribir el protocolo como módulo puro con sus pruebas antes de habilitarlo.

Se detallan al cerrar la Etapa 2, con lo aprendido hasta ahí. El alcance de cada una está en `PLAN.md`.
