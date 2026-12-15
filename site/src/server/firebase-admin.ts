// Admin SDK for the server routes. It starts the first time a route asks for it, with the key that belongs to the
// environment (D-10: service-account-credential.ts rejects the production key outside production and vice versa).
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { readServiceAccountKey } from './service-account-credential';

const ADMIN_APP_NAME = 'servidor';

let adminApp: App | undefined;

function getAdminApp(): App {
  if (adminApp) return adminApp;
  const existingApp = getApps().find((app) => app.name === ADMIN_APP_NAME);
  if (existingApp) return (adminApp = existingApp);
  const serviceAccountKey = readServiceAccountKey(process.env);
  adminApp = initializeApp(
    {
      credential: cert(serviceAccountKey as Parameters<typeof cert>[0]),
      projectId: serviceAccountKey.project_id,
    },
    ADMIN_APP_NAME,
  );
  return adminApp;
}

export const getAdminAuth = (): Auth => getAuth(getAdminApp());
export const getAdminFirestore = (): Firestore => getFirestore(getAdminApp());
