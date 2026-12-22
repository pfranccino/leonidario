// Firebase Auth in the browser. This module loads separately (dynamic import from account-dialog.ts): whoever does not
// sign in never downloads it. The browser does not talk to Firestore (D-09); it only gets the token for the routes.
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { resolveAuthDomain } from '../../shared/auth-domain';
import { getFirebaseWebConfig } from '../../shared/firebase-web-config';
import { text } from '../core/i18n';

// On our own domain, Google's helper page is served from the same site (src/server/auth-proxy.ts, codex-09 P1).
const firebaseConfig = getFirebaseWebConfig();
firebaseConfig.authDomain = resolveAuthDomain(
  import.meta.env.PUBLIC_FIREBASE_PROJECT === 'prod' ? 'prod' : 'dev',
  location.hostname,
  location.host,
  firebaseConfig.authDomain,
);
const firebaseApp = initializeApp(firebaseConfig);
// initializeAuth instead of getAuth: it loads only the persistence and popup resolver that are used.
const auth = initializeAuth(firebaseApp, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = text.account.googleLanguage;

export type { User };

/** Opens Google's window. It must be called within the person's tap, or the browser blocks it. */
export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, provider)).user;
}

export const signOutOfFirebase = (): Promise<void> => signOut(auth);

export const watchAuthState = (listener: (user: User | null) => void): (() => void) =>
  onAuthStateChanged(auth, listener);

/** Firebase error code, if any (auth/popup-blocked, auth/network-request-failed...). */
export const firebaseErrorCode = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : '';
