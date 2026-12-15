// The account routes the browser calls: POST /api/sesion and DELETE /api/cuenta.
import type { User } from './firebase-auth-client';

/**
 * - terms-current: the account accepted the current terms.
 * - terms-missing: it has not accepted them.
 * - terms-outdated: this tab carries a terms version that is no longer current, and the server does not accept it on
 *   behalf of the new one.
 * - error: no answer, or the server failed.
 */
export type SessionRegistration = 'terms-current' | 'terms-missing' | 'terms-outdated' | 'error';

/** Tells the server about the session: creates the account the first time and stores the acceptance if it comes. */
export async function registerSession(user: User, acceptedTermsVersion: string | null): Promise<SessionRegistration> {
  try {
    const response = await fetch('/api/sesion', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
      // WIRE FORMAT: the body is empty or `{ terminos: "<version>" }`.
      body: acceptedTermsVersion ? JSON.stringify({ terminos: acceptedTermsVersion }) : '',
    });
    if (response.status === 400) return 'terms-outdated';
    if (!response.ok) return 'error';
    const profile = (await response.json()) as { terminosVigentes?: unknown };
    return profile.terminosVigentes === true ? 'terms-current' : 'terms-missing';
  } catch {
    return 'error';
  }
}

/** Deletes the account and its progress on the server. Throws if it fails. */
export async function requestAccountDeletion(user: User): Promise<void> {
  const response = await fetch('/api/cuenta', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  if (!response.ok) throw new Error(String(response.status));
}
