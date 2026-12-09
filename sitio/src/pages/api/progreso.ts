// GET /api/progreso: estado de la cuenta. POST /api/progreso: un lote de cambios o un reinicio del álbum (D-22).
// Ruta privada, fuera del ISR y sin caché pública. Cada solicitud verifica la sesión por su cuenta (D-09).
import type { APIRoute } from 'astro';
import { validarLote } from '../../lib/progreso/protocolo';
import { escriturasAbiertas, leer, procesar } from '../../lib/progreso/servidor';
import { auth, db } from '../../lib/servidor';
import { PRIVADO, SinSesion, verificarSesion } from '../../lib/sesion';

export const prerender = false;

const MAX_BYTES = 64 * 1024;
const json = (cuerpo: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(cuerpo, { status, headers: { ...PRIVADO, ...extra } });

async function conSesion(request: Request, hacer: (uid: string) => Promise<Response>): Promise<Response> {
  try {
    return await hacer(await verificarSesion(request, auth()));
  } catch (e) {
    if (e instanceof SinSesion) return json({ error: 'sin-sesion' }, 401);
    console.error('api/progreso', e);
    return json({ error: 'servidor' }, 500);
  }
}

export const GET: APIRoute = ({ request }) =>
  conSesion(request, async (uid) => {
    const r = await leer(db(), uid);
    if (r.borrando) return json({ error: 'borrando' }, 403);
    const etiqueta = `"${r.version}"`;
    if (request.headers.get('if-none-match') === etiqueta)
      return new Response(null, { status: 304, headers: { ...PRIVADO, ETag: etiqueta } });
    return json(r.vista, 200, { ETag: etiqueta });
  });

export const POST: APIRoute = ({ request }) =>
  conSesion(request, async (uid) => {
    const texto = await request.text();
    if (texto.length > MAX_BYTES) return json({ error: 'tamano' }, 413);
    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(texto);
    } catch {
      return json({ error: 'formato' }, 400);
    }
    const base = db();
    if (!(await escriturasAbiertas(base, Date.now()))) return json({ error: 'cerrado' }, 503);
    const { reiniciar, epoca } = (cuerpo ?? {}) as { reiniciar?: unknown; epoca?: unknown };
    if (reiniciar === true) {
      if (!Number.isSafeInteger(epoca) || (epoca as number) < 0) return json({ error: 'formato' }, 400);
      const r = await procesar(base, uid, { tipo: 'reinicio', epoca: epoca as number }, Date.now());
      return json(r.cuerpo, r.status);
    }
    const lote = validarLote(cuerpo);
    if (!lote) return json({ error: 'formato' }, 400);
    const r = await procesar(base, uid, { tipo: 'lote', lote }, Date.now());
    return json(r.cuerpo, r.status);
  });
