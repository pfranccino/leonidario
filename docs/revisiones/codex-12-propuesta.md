# Ronda 12: actualización de las fuentes de datos (12 dic 2026)

Rama `datos/fuentes-12dic`, commits `7022d69` (fuentes e importador) y `5b6d2bc` (sitio). Compara con `origin/develop`.

Paul preguntó si había coordenadas corridas, duplicados y puntos nuevos. Hallazgos y cambios en `docs/fuentes-de-datos.md`, sección "Actualización del 12 dic 2026". En resumen:

- El importador y el visor respetan exactamente la posición de cada fuente, con un redondeo de 0,2 m. Lo que estaba corrido lo corrigieron las fuentes después de nuestra copia.
- Open GTA 6 Map: 1.448 puntos nuevos, kinds nuevos, `edition: "ultimate"` y `removed.json` con los motivos.
- gtadb: 200 lugares nuevos, 456 movidos y 560 nombres corregidos.
- Decisiones de Paul: categorías nuevas "Doblones de oro" y "Ropa"; la Ultimate Edition se muestra con un aviso.
- Reglas nuevas del importador:
  - el mismo lugar con otro nombre (misma categoría, a menos de 0,1 unidades) se une con un alias;
  - un punto retirado cuyo motivo dice qué lo reemplaza queda como alias del nuevo.
- De los 9.471 ids publicados, 99 ya no existen: 96 lugares que gtadb dejó sin nombre y 3 retirados por la fuente.

Qué pido:

1. Que nadie pierda progreso: alias, ids estables y numeración. La numeración cambia con los puntos nuevos; ¿importa?
2. Si las reglas de duplicados pueden unir puntos que no son el mismo, o dejar pasar duplicados reales.
3. El mapeo de kinds y tipos nuevos a categorías y el aviso de la Ultimate Edition.
4. El tamaño del JSON (1,51 MB) y los textos de la ficha.
5. Licencias y créditos: glifos nuevos de delapouite (CC BY 3.0), fuentes CC BY 4.0.

Pruebas: 145 unitarias y 63 e2e pasan.

Formato: en español y en solo lectura. Numera los puntos como R12-1, R12-2, ... e indica la prioridad de cada uno (bloquea o no bloquea la integración) con una prueba concreta. Al final, la lista de abiertos.
