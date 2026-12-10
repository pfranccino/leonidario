// POST /api/sesion: el navegador la llama al iniciar sesión y al abrir el sitio con sesión. Verifica el token,
// crea la cuenta si es la primera vez (D-14), guarda la aceptación de los términos si viene en el cuerpo
// (codex-09, P2) y devuelve el rol, el alias y si la cuenta tiene aceptada la versión vigente. Ruta privada, fuera
// del ISR.
import type { APIRoute } from 'astro';
import { auth, db } from '../../lib/servidor';
import { asegurarUsuario, leerAceptacion, PRIVADO, SinSesion, verificarSesion } from '../../lib/sesion';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const uid = await verificarSesion(request, auth());
    const cuerpo = leerAceptacion((await request.text()).slice(0, 1024));
    if (!cuerpo.ok) return Response.json({ error: 'terminos' }, { status: 400, headers: PRIVADO });
    const usuario = await asegurarUsuario(db(), uid, cuerpo.acepta);
    return Response.json({ uid, ...usuario }, { headers: PRIVADO });
  } catch (e) {
    if (e instanceof SinSesion) return Response.json({ error: 'sin-sesion' }, { status: 401, headers: PRIVADO });
    console.error('api/sesion', e);
    return Response.json({ error: 'servidor' }, { status: 500, headers: PRIVADO });
  }
};
