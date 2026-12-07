import type { APIRoute } from 'astro';

// Ruta de escritura de prueba: solo comprueba que corre como función del servidor.
export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  const cuerpo = await request.json().catch(() => null);
  return Response.json({ ok: false, motivo: 'prueba', recibido: cuerpo !== null }, { status: 501 });
};
