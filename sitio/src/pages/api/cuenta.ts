// DELETE /api/cuenta: la persona borra su cuenta desde el diálogo de la cuenta (D-16). Borra el usuario de Firebase
// Auth, su progreso y usuarios/{uid}. El progreso guardado en el navegador no se toca: es de ese navegador.
import type { APIRoute } from 'astro';
import { borrarCuenta } from '../../lib/cuenta';
import { auth, db } from '../../lib/servidor';
import { PRIVADO, SinSesion, verificarSesion } from '../../lib/sesion';

export const prerender = false;

export const DELETE: APIRoute = async ({ request }) => {
  try {
    const uid = await verificarSesion(request, auth());
    await borrarCuenta(db(), auth(), uid);
    return Response.json({ borrada: true }, { headers: PRIVADO });
  } catch (e) {
    if (e instanceof SinSesion) return Response.json({ error: 'sin-sesion' }, { status: 401, headers: PRIVADO });
    console.error('api/cuenta', e);
    return Response.json({ error: 'servidor' }, { status: 500, headers: PRIVADO });
  }
};
