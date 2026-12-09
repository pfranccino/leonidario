import { D, esMarcable, type Punto } from './datos';
import { leerPreferencia } from './util';

export const POR_TANDA = 48; // casilleros que se dibujan de una vez en una categoría grande

export type Hoja = 'minima' | 'asomada' | 'abierta';

export const estado = {
  zona: 'vice-city',
  punto: null as string | null,
  seccion: null as string | null, // categoría abierta en la página; el mapa muestra solo esa
  mostrar: POR_TANDA,
  ocultos: new Set(['lugares']), // grupos ocultos: los lugares no son láminas y abren en segundo plano
  misiones: leerPreferencia('leonidario:misiones') === 'visibles',
  encontrados: new Set<string>(),
  revelados: new Set<string>(), // misiones que la persona eligió ver una por una, solo en esta visita
  hoja: 'asomada' as Hoja,
};

// Lo que menciona misiones o la historia se ve solo si la persona lo pide (interruptor "Misiones").
export const aLaVista = (p: Punto): boolean => estado.misiones || !p.mision;
// Un punto de misión abierto por enlace o búsqueda queda boca abajo hasta que la persona decide verlo.
export const tapado = (p: Punto): boolean => p.mision && !estado.misiones && !estado.revelados.has(p.id);
export const todosDe = (zona: string, cat: string): Punto[] => D.porZonaCat.get(`${zona}|${cat}`) ?? [];
export const puntosDe = (zona: string, cat: string): Punto[] => todosDe(zona, cat).filter(aLaVista);
export const deZona = (zona: string): Punto[] => D.categorias.flatMap((c) => puntosDe(zona, c.id));

export function cuentas(puntos: Punto[]): { total: number; pegadas: number; todos: number } {
  const marcables = puntos.filter(esMarcable);
  return {
    total: marcables.length,
    pegadas: marcables.filter((p) => estado.encontrados.has(p.id)).length,
    todos: puntos.length,
  };
}
