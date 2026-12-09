// Admin SDK para las rutas del servidor. Se inicia la primera vez que una ruta lo pide, con la llave que
// corresponde al entorno (D-10: credencial.ts rechaza la de producción fuera de producción y al revés).
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { leerCredencial } from './credencial';

let app: App | undefined;

function iniciar(): App {
  if (app) return app;
  const existente = getApps().find((a) => a.name === 'servidor');
  if (existente) return (app = existente);
  const llave = leerCredencial(process.env);
  app = initializeApp(
    { credential: cert(llave as Parameters<typeof cert>[0]), projectId: llave.project_id },
    'servidor',
  );
  return app;
}

export const auth = (): Auth => getAuth(iniciar());
export const db = (): Firestore => getFirestore(iniciar());
