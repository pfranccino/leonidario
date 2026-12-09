// Sesión en las rutas del servidor (D-09): sin cookies, con el token de Firebase en Authorization. Cada ruta
// comprueba la sesión por su cuenta; el Admin SDK se salta las reglas de Firestore.
import type { Auth } from 'firebase-admin/auth';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';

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
}

/**
 * La cuenta se crea al iniciar sesión (D-14). El documento no guarda el nombre, el correo ni la foto de Google:
 * esos quedan en Firebase Auth. El alias público se pide antes del primer aporte. Si el documento ya existe
 * (por ejemplo, con el rol que puso el script del primer moderador) no se toca.
 */
export async function asegurarUsuario(db: Firestore, uid: string): Promise<Usuario> {
  const ref = db.collection('usuarios').doc(uid);
  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    if (doc.exists) {
      const d = doc.data() ?? {};
      return {
        rol: typeof d['rol'] === 'string' ? d['rol'] : null,
        alias: typeof d['alias'] === 'string' ? d['alias'] : null,
        nuevo: false,
      };
    }
    tx.create(ref, { rol: null, alias: null, creado: FieldValue.serverTimestamp() });
    return { rol: null, alias: null, nuevo: true };
  });
}
