// Versión de los términos y la privacidad que se acepta al crear la cuenta (codex-09, P2). Se sube solo cuando un
// cambio pide aceptar de nuevo. Una corrección de redacción cambia FECHA_TEXTOS (la fecha que muestran las
// páginas), no la versión. El texto de cada versión es el del commit que la publica (etiqueta git terminos-<versión>).
//
// ANTES DE SUBIR LA VERSIÓN POR PRIMERA VEZ (codex-09-respuesta, #5 a #7): pausar la sincronización sin desvincular
// la cuenta, guardando pegadas, retiradas, lote enviado y conflictos durante la pausa, y rechazar por términos en
// GET y POST de /api/progreso. Hoy una cuenta sin la versión vigente solo ve la casilla en su diálogo.

export const TERMINOS_VERSION = '2026-12-10';

/** Fecha de la última edición de /terminos y /privacidad, como se lee en las páginas. */
export const FECHA_TEXTOS = '10 de diciembre de 2026';
