// Primer moderador (D-09). El rol vive en usuarios/{uid}, no en custom claims. Solo crea el primero: si
// ya hay uno, se niega, porque los siguientes se dan desde el panel y quedan en la auditoría.
import type { Auth } from 'firebase-admin/auth';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';

export async function crearPrimerModerador(db: Firestore, auth: Auth, email: string): Promise<string> {
  const usuario = await auth.getUserByEmail(email).catch(() => {
    throw new Error(`${email} no ha iniciado sesión. Entra una vez al sitio con esa cuenta.`);
  });
  const ref = db.collection('usuarios').doc(usuario.uid);
  await db.runTransaction(async (tx) => {
    const existentes = await tx.get(db.collection('usuarios').where('rol', '==', 'moderador').limit(1));
    if (!existentes.empty)
      throw new Error(`Ya hay un moderador (${existentes.docs[0]?.id ?? 'desconocido'}). Usa el panel.`);
    tx.set(ref, { rol: 'moderador', actualizado: FieldValue.serverTimestamp() }, { merge: true });
    tx.create(db.collection('auditoria').doc(), {
      accion: 'primer-moderador',
      uid: usuario.uid,
      por: 'script local',
      fecha: FieldValue.serverTimestamp(),
    });
  });
  return usuario.uid;
}
