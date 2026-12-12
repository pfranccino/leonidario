// Marca chica sobre el botón de la cuenta: si lo marcado ya está en la cuenta (confirmado por el servidor), si hay
// cambios esperando, o si no se está pudiendo guardar. Cada estado tiene su forma en visor.css (visto, anillo,
// signo), no solo su color, y el nombre del botón lo dice con palabras. Sin DOM: se prueba con Vitest.
import type { EstadoCuenta } from './progreso-cuenta';

export type Marca = 'guardado' | 'pendiente' | 'problema';

export function estadoMarca({
  conSesion,
  cuenta,
}: {
  /** Hay sesión y los términos están aceptados: la cuenta está recibiendo progreso. */
  conSesion: boolean;
  cuenta: EstadoCuenta;
}): { marca: Marca; texto: string } | null {
  if (!conSesion) return null;
  if (cuenta.detenida) return { marca: 'problema', texto: 'no se está guardando en tu cuenta' };
  if (cuenta.conflictos > 0)
    return {
      marca: 'problema',
      texto:
        cuenta.conflictos === 1
          ? 'una lámina cambió en otro dispositivo'
          : `${cuenta.conflictos} láminas cambiaron en otro dispositivo`,
    };
  const n = cuenta.pendientes;
  const faltan = n === 1 ? '1 cambio espera' : `${n} cambios esperan`;
  if (cuenta.sinConexion)
    return { marca: 'problema', texto: n > 0 ? `sin conexión, ${faltan} en este navegador` : 'sin conexión' };
  if (n > 0) return { marca: 'pendiente', texto: `guardando, ${faltan}` };
  return { marca: 'guardado', texto: 'todo guardado' };
}
