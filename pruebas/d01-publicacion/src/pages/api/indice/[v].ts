import type { APIRoute } from 'astro';
import { db } from '../../../lib/firebase';
import { generado } from '../../../lib/datos';

// Una versión del índice nunca cambia: se guarda en la caché y las anteriores siguen disponibles.
export const GET: APIRoute = async ({ params }) => {
  if (!/^\d+$/.test(params.v ?? '')) return new Response('no', { status: 404 });
  const doc = await db.collection('indice_v').doc(params.v!).get();
  if (!doc.exists) return new Response('no existe', { status: 404 });
  return Response.json(doc.data(), { headers: { 'x-generado': generado() } });
};
