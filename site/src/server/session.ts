// Session on the server routes (D-09): no cookies, the Firebase token travels in Authorization. Each route checks the
// session on its own; the Admin SDK skips the Firestore rules.
import type { Auth } from 'firebase-admin/auth';

/** Responses with account data never go through the public cache (D-01). */
export const PRIVATE_NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

export class NoSessionError extends Error {}

/** Returns the token's uid. Checks revocation: a deleted or sanctioned account does not get in with an old token. */
export async function verifySession(request: Request, auth: Pick<Auth, 'verifyIdToken'>): Promise<string> {
  const idToken = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!idToken) throw new NoSessionError('Falta el token');
  try {
    return (await auth.verifyIdToken(idToken, true)).uid;
  } catch {
    throw new NoSessionError('Token inválido, vencido o revocado');
  }
}
