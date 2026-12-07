import type { APIRoute } from 'astro';
import { auth, db } from '../../lib/firebase';

// Ruta privada (D-22): token de Firebase en el encabezado, nunca en la caché pública.
const privado = { 'cache-control': 'private, no-store' };
export const GET: APIRoute = async ({ request }) => {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return Response.json({ error: 'sin sesión' }, { status: 401, headers: privado });
  let uid: string;
  try { uid = (await auth.verifyIdToken(token, true)).uid; } catch { return Response.json({ error: 'token inválido' }, { status: 401, headers: privado }); }
  const doc = await db.collection('progreso').doc(uid).get();
  return Response.json({ uid, ids: doc.data()?.ids ?? [] }, { headers: privado });
};
