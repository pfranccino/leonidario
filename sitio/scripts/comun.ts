// Arranque común de los scripts locales. Por defecto usan leonidario-dev con la llave de .env.local.
// Producción exige las dos marcas, --prod y --confirmar leonidario-prod, y una llave de producción en
// FIREBASE_SERVICE_ACCOUNT_PROD: así un descuido no toca la base real (D-10).
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { PROYECTO_PROD, leerCredencial } from '../src/lib/credencial';

export function argumento(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
export const marca = (nombre: string) => process.argv.includes(`--${nombre}`);

export function conectar() {
  const prod = marca('prod');
  if (prod && argumento('confirmar') !== PROYECTO_PROD) {
    throw new Error(`Para usar producción agrega --confirmar ${PROYECTO_PROD}`);
  }
  const variables = prod
    ? { VERCEL_ENV: 'production', FIREBASE_SERVICE_ACCOUNT: process.env['FIREBASE_SERVICE_ACCOUNT_PROD'] }
    : { FIREBASE_SERVICE_ACCOUNT: process.env['FIREBASE_SERVICE_ACCOUNT'] };
  const llave = leerCredencial(variables);
  const app = initializeApp({ credential: cert(llave as Parameters<typeof cert>[0]), projectId: llave.project_id });
  return { db: getFirestore(app), auth: getAuth(app), proyecto: llave.project_id };
}
