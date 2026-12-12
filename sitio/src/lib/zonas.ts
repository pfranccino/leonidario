// Totales por zona calculados al compilar desde leonida.json, para que el HTML ya diga cuántas láminas hay antes de
// que llegue el JavaScript (sin "0 de 0"). Cuenta lo mismo que el visor con las preferencias por defecto: láminas de
// grupos marcables y sin las de misiones, que empiezan ocultas. El avance personal no se sabe hasta leerlo en el
// navegador, así que aquí no se calcula.
import datos from '../datos/leonida.json';

type Crudo = {
  zonas: { id: string; nombre: string; corto: string; centro: [number, number] }[];
  grupos: { id: string; marcable: boolean }[];
  categorias: { id: string; grupo: string }[];
  puntos: (string | number)[][];
};
const d = datos as unknown as Crudo;

export interface ResumenZona {
  id: string;
  nombre: string;
  corto: string;
  /** Láminas que se pueden marcar, sin las de misiones. */
  total: number;
}

const marcables = new Set(d.grupos.filter((g) => g.marcable).map((g) => g.id));
const catMarcable = d.categorias.map((c) => marcables.has(c.grupo));

export const ZONAS: ResumenZona[] = d.zonas.map((z, i) => ({
  id: z.id,
  nombre: z.nombre,
  corto: z.corto,
  total: d.puntos.filter((p) => p[2] === i && catMarcable[p[1] as number] && ((p[11] as number) & 2) !== 2).length,
}));

/** Leonida entera: la portada. */
export const LEONIDA: ResumenZona = {
  id: 'leonida',
  nombre: 'Leonida',
  corto: 'Leonida',
  total: ZONAS.reduce((n, z) => n + z.total, 0),
};

export function resumenZona(id: string): ResumenZona {
  if (id === LEONIDA.id) return LEONIDA;
  const z = ZONAS.find((x) => x.id === id);
  if (!z) throw new Error(`Zona desconocida: ${id}`);
  return z;
}

export const cifra = (n: number): string => new Intl.NumberFormat('es').format(n);
