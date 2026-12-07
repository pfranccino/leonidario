import type { APIRoute } from 'astro';
import { aplicarCambio, invalidar, type Cambio } from '../../lib/publicar';

// Sustituto del panel de moderación para la prueba: aplica un cambio aprobado. Protegido por una clave de
// administración; fuera de la caché. Con "fallar", confirma la transacción pero no invalida, para probar
// la recuperación por expiración.
export const POST: APIRoute = async ({ request }) => {
  if (!process.env.ADMIN_TOKEN || request.headers.get('x-admin') !== process.env.ADMIN_TOKEN) {
    return Response.json({ error: 'sin permiso' }, { status: 403, headers: { 'cache-control': 'private, no-store' } });
  }
  const { cambio, fallar } = (await request.json()) as { cambio: Cambio; fallar?: boolean };
  try {
    const { version, urls } = await aplicarCambio(cambio);
    const invalidadas = fallar ? [] : await invalidar(new URL(request.url).origin, urls);
    return Response.json({ version, urls, invalidadas }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 409, headers: { 'cache-control': 'private, no-store' } });
  }
};
