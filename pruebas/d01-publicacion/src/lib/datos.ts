import { db } from './firebase';

export type Poi = { id: string; slug: string; nombre: string; zona: string; texto: string; estado: 'publicado' | 'retirado'; slugsAnteriores: string[] };

export const ZONAS: Record<string, string> = { 'vice-city': 'Vice City', ambrosia: 'Ambrosia', grassrivers: 'Grassrivers' };

// Marca de cuándo se generó la respuesta. Si dos visitas devuelven la misma marca, la segunda salió de
// la caché y no leyó Firestore.
export const generado = () => new Date().toISOString();

export async function puntoPorSlug(slug: string) {
  const vivo = await db.collection('pois').where('slug', '==', slug).where('estado', '==', 'publicado').limit(1).get();
  if (!vivo.empty) return { poi: vivo.docs[0].data() as Poi };
  const viejo = await db.collection('pois').where('slugsAnteriores', 'array-contains', slug).where('estado', '==', 'publicado').limit(1).get();
  if (!viejo.empty) return { redirigir: (viejo.docs[0].data() as Poi).slug };
  return {};
}

export async function publicados(zona?: string) {
  let q = db.collection('pois').where('estado', '==', 'publicado');
  if (zona) q = q.where('zona', '==', zona);
  return (await q.get()).docs.map((d) => d.data() as Poi).sort((a, b) => a.nombre.localeCompare(b.nombre));
}
