// Borrado de cuenta (D-16, D-22). Orden acordado con Codex en la ronda 03:
//   1. Marca `borrando` en usuarios/{uid} y progreso/{uid}, en una transacción. Desde ahí ninguna transacción de
//      progreso escribe (servidor.ts lo comprueba), aunque traiga un token anterior.
//   2. Revoca las sesiones y borra el usuario de Firebase Auth (con su correo, nombre y foto de Google).
//   3. Borra el progreso y por último usuarios/{uid}.
// Cada paso tolera que el anterior ya se haya hecho, así que se puede repetir. Si falla a la mitad, la marca queda
// puesta y `npm run terminar-borrados` lo completa.
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';

const noExiste = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && e.code === 'auth/user-not-found';

export async function borrarCuenta(db: Firestore, auth: Auth, uid: string): Promise<void> {
  const usuario = db.collection('usuarios').doc(uid);
  const progreso = db.collection('progreso').doc(uid);
  await db.runTransaction(async (tx) => {
    const [u, p] = await Promise.all([tx.get(usuario), tx.get(progreso)]);
    if (u.exists) tx.update(usuario, { borrando: true });
    if (p.exists) tx.update(progreso, { borrando: true });
  });
  try {
    await auth.revokeRefreshTokens(uid);
    await auth.deleteUser(uid);
  } catch (e) {
    if (!noExiste(e)) throw e;
  }
  await progreso.delete();
  await usuario.delete();
}

/** Cuentas con la marca `borrando` que quedaron a medias: las completa el script terminar-borrados. */
export async function cuentasPorTerminar(db: Firestore): Promise<string[]> {
  const [u, p] = await Promise.all([
    db.collection('usuarios').where('borrando', '==', true).get(),
    db.collection('progreso').where('borrando', '==', true).get(),
  ]);
  return [...new Set([...u.docs, ...p.docs].map((d) => d.id))];
}
