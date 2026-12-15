// The account's profile document, usuarios/{uid} (D-14), and acceptance of the terms (codex-09, P2).
import { FieldPath, FieldValue, type Firestore } from 'firebase-admin/firestore';
import { TERMS_VERSION } from '../shared/legal-terms';
import { USERS_COLLECTION } from './firestore-collections';

/** Body of POST /api/sesion's response. WIRE FORMAT: the browser reads these Spanish property names. */
export interface UserProfile {
  rol: string | null;
  alias: string | null;
  /** The document was created by this request. */
  nuevo: boolean;
  /** The account accepted the current version of the terms (TERMS_VERSION). */
  terminosVigentes: boolean;
}

/**
 * The account is created on sign-in (D-14). The document does not store the Google name, email or photo: those stay
 * in Firebase Auth. The public alias is asked for before the first contribution. If the document already exists (for
 * example with the role the first-moderator script set) it is not touched, except to store an acceptance.
 *
 * `acceptedTermsVersion` is the version the person ticked in the dialog; the caller first checks with
 * `parseTermsAcceptance` that it is the current one. Each accepted version stays in `aceptaciones.<version>` with the
 * server date of the first time: a retry or a visit does not renew it, and earlier versions are kept.
 */
export async function ensureUserProfile(
  firestore: Firestore,
  uid: string,
  acceptedTermsVersion?: string,
): Promise<UserProfile> {
  const profileRef = firestore.collection(USERS_COLLECTION).doc(uid);
  const acceptsNow = acceptedTermsVersion === TERMS_VERSION;
  return firestore.runTransaction(async (transaction) => {
    const profileSnapshot = await transaction.get(profileRef);
    if (profileSnapshot.exists) {
      const profileData = profileSnapshot.data() ?? {};
      const acceptances = profileData['aceptaciones'] as Record<string, unknown> | undefined;
      const alreadyAccepted = Boolean(acceptances?.[TERMS_VERSION]);
      if (acceptsNow && !alreadyAccepted) {
        transaction.update(profileRef, new FieldPath('aceptaciones', TERMS_VERSION), FieldValue.serverTimestamp());
      }
      return {
        rol: typeof profileData['rol'] === 'string' ? profileData['rol'] : null,
        alias: typeof profileData['alias'] === 'string' ? profileData['alias'] : null,
        nuevo: false,
        terminosVigentes: acceptsNow || alreadyAccepted,
      };
    }
    transaction.create(profileRef, {
      rol: null,
      alias: null,
      creado: FieldValue.serverTimestamp(),
      ...(acceptsNow ? { aceptaciones: { [TERMS_VERSION]: FieldValue.serverTimestamp() } } : {}),
    });
    return { rol: null, alias: null, nuevo: true, terminosVigentes: acceptsNow };
  });
}

export type TermsAcceptanceParse = { ok: true; acceptedVersion?: string } | { ok: false };

/** Body of POST /api/sesion: empty, or `{ "terminos": "<current version>" }`. Anything else is an error. */
export function parseTermsAcceptance(bodyText: string): TermsAcceptanceParse {
  if (bodyText.trim() === '') return { ok: true };
  try {
    const body: unknown = JSON.parse(bodyText);
    if (typeof body !== 'object' || body === null || Array.isArray(body)) return { ok: false };
    const { terminos } = body as { terminos?: unknown };
    if (terminos === undefined) return { ok: true };
    return terminos === TERMS_VERSION ? { ok: true, acceptedVersion: terminos } : { ok: false };
  } catch {
    return { ok: false };
  }
}
