// POST /api/sesion: el navegador la llama al iniciar sesión y al abrir el sitio con sesión. Verifica el token,
// crea la cuenta si es la primera vez (D-14) y devuelve el rol y el alias. Ruta privada, fuera del ISR.
import type { APIRoute } from 'astro';
import { auth, db } from '../../lib/servidor';
import { asegurarUsuario, PRIVADO, SinSesion, verificarSesion } from '../../lib/sesion';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const uid = await verificarSesion(request, auth());
    const usuario = await asegurarUsuario(db(), uid);
    return Response.json({ uid, ...usuario }, { headers: PRIVADO });
  } catch (e) {
    if (e instanceof SinSesion) return Response.json({ error: 'sin-sesion' }, { status: 401, headers: PRIVADO });
    console.error('api/sesion', e);
    return Response.json({ error: 'servidor' }, { status: 500, headers: PRIVADO });
  }
};
