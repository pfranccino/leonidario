// Firebase Auth en el navegador. Este módulo se carga aparte (import dinámico desde cuenta.ts): quien no inicia
// sesión nunca lo descarga. El navegador no habla con Firestore (D-09); solo obtiene el token para las rutas.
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
import { configuracionWeb } from '../lib/firebase-web';

const app = initializeApp(configuracionWeb());
// initializeAuth en vez de getAuth: carga solo la persistencia y la ventana emergente que se usan.
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = 'es';

export type { User };

/** Abre la ventana de Google. Tiene que llamarse dentro del toque de la persona, o el navegador la bloquea. */
export async function entrarConGoogle(): Promise<User> {
  const proveedor = new GoogleAuthProvider();
  proveedor.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, proveedor)).user;
}

export const salir = (): Promise<void> => signOut(auth);

export const observar = (cb: (u: User | null) => void): (() => void) => onAuthStateChanged(auth, cb);

/** Código de error de Firebase, si lo hay (auth/popup-blocked, auth/network-request-failed...). */
export const codigoDeError = (e: unknown): string =>
  typeof e === 'object' && e !== null && 'code' in e && typeof e.code === 'string' ? e.code : '';
