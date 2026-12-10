// Sesión en las rutas del servidor (D-09): sin cookies, con el token de Firebase en Authorization. Cada ruta
// comprueba la sesión por su cuenta; el Admin SDK se salta las reglas de Firestore.
import type { Auth } from 'firebase-admin/auth';
import { FieldPath, FieldValue, type Firestore } from 'firebase-admin/firestore';
import { TERMINOS_VERSION } from './legal';

/** Las respuestas con datos de una cuenta nunca pasan por la caché pública (D-01). */
export const PRIVADO = { 'Cache-Control': 'private, no-store' } as const;

export class SinSesion extends Error {}

/** Devuelve el uid del token. Revisa la revocación: una cuenta borrada o sancionada no entra con un token viejo. */
export async function verificarSesion(request: Request, auth: Pick<Auth, 'verifyIdToken'>): Promise<string> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) throw new SinSesion('Falta el token');
  try {
    return (await auth.verifyIdToken(token, true)).uid;
  } catch {
    throw new SinSesion('Token inválido, vencido o revocado');
  }
}

export interface Usuario {
  rol: string | null;
  alias: string | null;
  nuevo: boolean;
  /** La cuenta aceptó la versión vigente de los términos (TERMINOS_VERSION). */
  terminosVigentes: boolean;
}

/**
 * La cuenta se crea al iniciar sesión (D-14). El documento no guarda el nombre, el correo ni la foto de Google:
 * esos quedan en Firebase Auth. El alias público se pide antes del primer aporte. Si el documento ya existe
 * (por ejemplo, con el rol que puso el script del primer moderador) no se toca, salvo para guardar una aceptación.
 *
 * `acepta` es la versión de los términos que la persona marcó en el diálogo (codex-09, P2); quien llama comprueba
 * antes con `leerAceptacion` que sea la vigente. Cada versión aceptada queda en `aceptaciones.<versión>` con la fecha
 * del servidor de la primera vez: un reintento o una visita no la renueva, y las versiones anteriores se conservan.
 */
export async function asegurarUsuario(db: Firestore, uid: string, acepta?: string): Promise<Usuario> {
  const ref = db.collection('usuarios').doc(uid);
  const aceptaAhora = acepta === TERMINOS_VERSION;
  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    if (doc.exists) {
      const d = doc.data() ?? {};
      const yaAceptada = Boolean((d['aceptaciones'] as Record<string, unknown> | undefined)?.[TERMINOS_VERSION]);
      if (aceptaAhora && !yaAceptada)
        tx.update(ref, new FieldPath('aceptaciones', TERMINOS_VERSION), FieldValue.serverTimestamp());
      return {
        rol: typeof d['rol'] === 'string' ? d['rol'] : null,
        alias: typeof d['alias'] === 'string' ? d['alias'] : null,
        nuevo: false,
        terminosVigentes: aceptaAhora || yaAceptada,
      };
    }
    tx.create(ref, {
      rol: null,
      alias: null,
      creado: FieldValue.serverTimestamp(),
      ...(aceptaAhora ? { aceptaciones: { [TERMINOS_VERSION]: FieldValue.serverTimestamp() } } : {}),
    });
    return { rol: null, alias: null, nuevo: true, terminosVigentes: aceptaAhora };
  });
}

/** Cuerpo de POST /api/sesion: vacío, o `{ "terminos": "<versión vigente>" }`. Cualquier otra cosa es un error. */
export function leerAceptacion(texto: string): { ok: true; acepta?: string } | { ok: false } {
  if (texto.trim() === '') return { ok: true };
  try {
    const d: unknown = JSON.parse(texto);
    if (typeof d !== 'object' || d === null || Array.isArray(d)) return { ok: false };
    const { terminos } = d as { terminos?: unknown };
    if (terminos === undefined) return { ok: true };
    return terminos === TERMINOS_VERSION ? { ok: true, acepta: terminos } : { ok: false };
  } catch {
    return { ok: false };
  }
}
