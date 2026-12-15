// Account deletion (D-16, D-22). Order agreed with Codex in round 03:
//   1. Set `borrando` on usuarios/{uid} and progreso/{uid}, in one transaction. From then on no progress transaction
//      writes (progress-store.ts checks it), even with an older token.
//   2. Revoke the sessions and delete the Firebase Auth user (with their Google email, name and photo).
//   3. Delete the progress and finally usuarios/{uid}.
// Each step tolerates the previous one being done already, so it can be repeated. If it fails halfway, the mark stays
// and `npm run finish-deletions` completes it.
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { DELETING_FIELD, PROGRESS_COLLECTION, USERS_COLLECTION } from './firestore-collections';

const isUserNotFoundError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'auth/user-not-found';

export async function deleteAccount(firestore: Firestore, auth: Auth, uid: string): Promise<void> {
  const profileRef = firestore.collection(USERS_COLLECTION).doc(uid);
  const progressRef = firestore.collection(PROGRESS_COLLECTION).doc(uid);
  await firestore.runTransaction(async (transaction) => {
    const [profileSnapshot, progressSnapshot] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(progressRef),
    ]);
    if (profileSnapshot.exists) transaction.update(profileRef, { [DELETING_FIELD]: true });
    if (progressSnapshot.exists) transaction.update(progressRef, { [DELETING_FIELD]: true });
  });
  try {
    await auth.revokeRefreshTokens(uid);
    await auth.deleteUser(uid);
  } catch (error) {
    if (!isUserNotFoundError(error)) throw error;
  }
  await progressRef.delete();
  await profileRef.delete();
}

/** Accounts with the `borrando` mark left halfway: the terminar-borrados script completes them. */
export async function findUnfinishedDeletions(firestore: Firestore): Promise<string[]> {
  const [profileSnapshots, progressSnapshots] = await Promise.all([
    firestore.collection(USERS_COLLECTION).where(DELETING_FIELD, '==', true).get(),
    firestore.collection(PROGRESS_COLLECTION).where(DELETING_FIELD, '==', true).get(),
  ]);
  const documents = [...profileSnapshots.docs, ...progressSnapshots.docs];
  return [...new Set(documents.map((document) => document.id))];
}
