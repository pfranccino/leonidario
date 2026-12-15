// First moderator (D-09). The role lives in usuarios/{uid}, not in custom claims. It only creates the first one: if
// there is one already it refuses, because the next ones are granted from the panel and stay in the audit log.
import type { Auth } from 'firebase-admin/auth';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { AUDIT_COLLECTION, USERS_COLLECTION } from './firestore-collections';

const MODERATOR_ROLE = 'moderador';

export async function createFirstModerator(firestore: Firestore, auth: Auth, email: string): Promise<string> {
  const user = await auth.getUserByEmail(email).catch(() => {
    throw new Error(`${email} no ha iniciado sesión. Entra una vez al sitio con esa cuenta.`);
  });
  const profileRef = firestore.collection(USERS_COLLECTION).doc(user.uid);
  await firestore.runTransaction(async (transaction) => {
    const existingModerators = await transaction.get(
      firestore.collection(USERS_COLLECTION).where('rol', '==', MODERATOR_ROLE).limit(1),
    );
    if (!existingModerators.empty) {
      const existingId = existingModerators.docs[0]?.id ?? 'desconocido';
      throw new Error(`Ya hay un moderador (${existingId}). Usa el panel.`);
    }
    transaction.set(profileRef, { rol: MODERATOR_ROLE, actualizado: FieldValue.serverTimestamp() }, { merge: true });
    transaction.create(firestore.collection(AUDIT_COLLECTION).doc(), {
      accion: 'primer-moderador',
      uid: user.uid,
      por: 'script local',
      fecha: FieldValue.serverTimestamp(),
    });
  });
  return user.uid;
}
