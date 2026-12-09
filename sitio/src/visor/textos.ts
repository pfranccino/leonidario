import { catPorId, esMarcable, type Punto } from './datos';
import { estado } from './estado';
import { cifra, dos } from './util';

export function frase(pegadas: number, total: number): string {
  const faltan = total - pegadas;
  if (total === 0) return 'Página en blanco: no hay láminas aquí con estos filtros.';
  if (faltan === 0) return 'Página completa. Ni la policía te sigue el ritmo.';
  if (pegadas === 0) return `Página en blanco. Hay ${cifra(total)} láminas por encontrar.`;
  if (faltan === 1) return 'Te falta 1. No lo arruines ahora.';
  if (faltan <= 3) return `Te faltan ${faltan}. Ya casi, no lo arruines.`;
  if (faltan > 200) return `Te faltan ${cifra(faltan)}. Hay para rato.`;
  return `Te faltan ${cifra(faltan)}.`;
}

export function etiquetaPunto(p: Punto): string {
  const cat = catPorId(p.cat);
  const dudoso = p.sinVerificar ? ', sin verificar' : '';
  if (!esMarcable(p)) return `${p.nombre}. ${cat.nombre}${dudoso}.`;
  const pegada = estado.encontrados.has(p.id);
  return `${cat.nombre}, número ${dos(p.numero)}: ${p.nombre}. ${pegada ? 'Pegada' : 'Te falta'}${dudoso}.`;
}

// En un casillero el nombre accesible empieza con lo que se ve (número y nombre corto) y sigue con el detalle.
export function etiquetaCasillero(p: Punto): string {
  const cat = catPorId(p.cat);
  const visible = `${esMarcable(p) ? `${dos(p.numero)} ` : ''}${p.corto || p.nombre}`;
  const dudoso = p.sinVerificar ? ', sin verificar' : '';
  if (!esMarcable(p)) return `${visible}. ${cat.nombre}${dudoso}.`;
  return `${visible}. ${cat.nombre}, ${estado.encontrados.has(p.id) ? 'pegada' : 'te falta'}${dudoso}.`;
}
