---
target: prototipo tras las correcciones de la ronda 04
total_score: 27
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:C:\\Users\\Paul Ayala\\Desktop\\gtamap\\diseno\\prototipo\\index.html"
target_fingerprint: "sha256:da39c63f768c3a4e64bce8c38154c7dd340c2cb1c93a29be37b46772fb93625d"
target_path: "C:\\Users\\Paul Ayala\\Desktop\\gtamap\\diseno\\prototipo\\index.html"
timestamp: 2026-12-06T16-41-16Z
slug: diseno-prototipo-index-html
---
Method: dual-agent (A: revisión de diseño · B: detector y navegador)

# Segunda crítica del prototipo, después de las correcciones de la ronda 04

| # | Heurística | Puntaje | Problema clave |
|---|---|---|---|
| 1 | Visibilidad del estado | 3 | "Te faltan cerca" sigue mostrando la zona de la página cuando el mapa está en otra; la pestaña activa queda fuera de vista tras "Ir a" |
| 2 | Coincidencia con el mundo real | 3 | El mismo número condensado sirve para pilas (cantidad) y láminas (número); dos "01" seguidos en la tira |
| 3 | Control y libertad | 3 | De abierta a asomada hay que pasar por mínima |
| 4 | Consistencia | 3 | La tira empieza pegada al borde; "Misiones" sola en su fila en escritorio |
| 5 | Prevención de errores | 2 | Un segundo toque sobre "La encontré" despega: "Despegar" aparece en el mismo lugar |
| 6 | Reconocer en vez de recordar | 3 | En la tira el número no se entiende sin la categoría |
| 7 | Flexibilidad y eficiencia | 2 | No se marca desde la tira; buscar y zoom solo arriba |
| 8 | Estética y minimalismo | 3 | El mapa es un muro de pilas numeradas |
| 9 | Recuperación de errores | 3 | Aviso de guardado con reintentar |
| 10 | Ayuda | 2 | Nada explica la metáfora a quien llega |
| Total | | 27/40 | Aceptable, en el borde de bueno (antes 25/40) |

Detector: CLI limpio; en el navegador, los mismos dos falsos positivos de la ronda anterior en las cuatro vistas.

Problemas prioritarios:
- [P1] Doble toque despega lo recién pegado (app.js: "La encontré" y "Despegar" en el mismo lugar, foco en Despegar). harden.
- [P1] Pilas y láminas usan la misma forma de número. clarify.
- [P1] "Te faltan cerca" dice "cerca" de una zona que el mapa ya no muestra; pestaña activa fuera de vista tras "Ir a". clarify.
- [P2] Buscar y zoom solo arriba; sin marcado desde la tira. adapt.
- [P2] En 360 × 640, la franja fija tapa el texto de la lámina boca abajo y asoma texto bajo ella. polish.
