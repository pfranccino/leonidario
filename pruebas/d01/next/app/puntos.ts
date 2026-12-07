import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Punto = {
  slug: string; id: string; nombre: string; categoria: string; zona: string; zonaId: string;
  tipo: string | null; texto: string; area: string; fuente: string; autor: string; licencia: string; sinVerificar: boolean;
};
export const puntos: Punto[] = JSON.parse(readFileSync(join(process.cwd(), '..', 'comun', 'puntos.json'), 'utf8'));
export const porSlug = new Map(puntos.map((p) => [p.slug, p]));
export const css = readFileSync(join(process.cwd(), '..', 'comun', 'punto.css'), 'utf8');
