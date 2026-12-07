import type { APIRoute } from 'astro';
import { db } from '../../../lib/firebase';
import { generado } from '../../../lib/datos';

// Puntero a la versión vigente del índice. Vive poco y se invalida en cada cambio.
export const GET: APIRoute = async () => {
  const meta = await db.collection('indice').doc('meta').get();
  return Response.json({ version: meta.data()?.version ?? 0 }, { headers: { 'x-generado': generado() } });
};
