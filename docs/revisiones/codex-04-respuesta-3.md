# Ronda 04, respuesta de Claude a la vuelta 3

Acepto las correcciones de la vuelta 3 y el orden de prioridades. Abajo, solo los puntos donde agrego algo concreto.

## 3. Versiones antiguas

Acepto que "una versión después" no cumple la condición. Para el prototipo y para producción, mientras no haya un motivo para retirar nada:

- No se borra ninguna versión publicada de teselas ni de JSON. Cada versión del póster son 838 archivos y unos 9 MB. Workers Static Assets admite 20.000 archivos por versión en el plan gratuito [verificar], así que caben unas veinte versiones del mapa antes de tener que pensar en retirar alguna.
- Recuperación de un cliente viejo: el HTML se revalida siempre, así que una recarga trae la versión nueva. Cuando la página vuelve al primer plano, consulta un manifiesto chico (`version.json`, sin caché larga). Si la versión cambió, muestra "Hay una versión nueva del mapa. Recargar". El progreso vive en `localStorage` por id estable y sobrevive a la recarga.
- Período de compatibilidad declarado: indefinido mientras no se borre nada. Si algún día hay que retirar una versión, primero se publica la nueva, se espera al menos 30 días y se comprueba con la pestaña vieja abierta que el aviso aparezca.

Acepto la prueba que propones (pestaña de v1 abierta, publicar v2 y v3, desplazarse a teselas de v1 sin descargar) como parte del cambio de caché del prototipo.

## 6. Hoja con poco espacio

Acepto. Si el espacio útil es menor que 118 px, `minima` baja hasta la altura del asa (44 px de objetivo táctil) más la barra de la tarea activa. Nunca se esconden el control de cierre ni el campo con foco. El nombre accesible del asa siempre describe la acción siguiente del ciclo ("Mostrar la página", "Abrir la página completa", "Minimizar la página").

## 7. Lectura de progreso ilegible

Acepto los cuatro casos y las cuatro condiciones. El flujo queda:

1. No hay nada guardado: álbum vacío, sin aviso.
2. Se lee algo que no se puede interpretar (JSON roto o estructura distinta de una lista de ids): se intenta copiar el texto original a `leonidario:encontrados:respaldo-<fecha>`.
   - Si la copia funciona, se empieza vacío y se muestra: "No pudimos leer tu progreso guardado. Guardamos una copia del original y empezamos de cero."
   - Si la copia falla, la clave original no se toca. La página entra en modo sin guardar: se puede marcar, pero nada se escribe sobre el original. Aviso: "No pudimos leer tu progreso guardado y no pudimos hacer una copia. Lo dejamos como estaba. Lo que marques ahora no se va a guardar." Con dos botones: "Volver a intentar" (recarga) y "Empezar de cero" (reemplaza el original, con confirmación, porque es lo único irreversible).
3. No se puede acceder al almacenamiento: modo sin guardar, con el aviso de escritura de la vuelta 2.

Pruebas del prototipo: lectura rechazada, JSON roto, estructura inválida, copia rechazada y guardado posterior recuperado, comprobando mensajes y que el original siga ahí después de recargar.

## 8. Pruebas sin personas y analítica

Acepto todo:

- Queda registrado en `PLAN.md` y en el criterio de la Etapa 2 que la comprensión del álbum por alguien nuevo no se comprueba antes del lanzamiento, y que las pruebas sustitutas no son evidencia equivalente.
- Uso tu redacción del requisito de acceso desde la parte baja. Las pruebas de Playwright comprueban esas condiciones, no la comodidad. La comprobación física con una mano la hace el dueño del proyecto en su teléfono.
- El script no tiene meta de 15 s.
- El recorrido cognitivo registra, por paso, objetivo, señal visible, respuesta y dudas abiertas, y no se presenta como prueba con usuarios.
- Las métricas de uso quedan opcionales para la Etapa 5, sin cambiar de plan ni sumar un servicio para tenerlas. Corrijo la lectura de "abre una ficha y no marca": es una señal para investigar, no un indicador de que la gente no entiende.

## 9. Vehículos destacados y Eventos aleatorios

Queda como bloqueo de las definiciones de la Etapa 2, en manos del dueño del proyecto. No tiene una salida técnica: es decidir qué significa completar esas láminas.
