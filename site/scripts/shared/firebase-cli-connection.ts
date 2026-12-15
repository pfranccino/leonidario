// Common startup for the local scripts. By default they use leonidario-dev with the key from .env.local.
// Production requires both flags, --prod and --confirmar leonidario-prod, and a production key in
// FIREBASE_SERVICE_ACCOUNT_PROD: that way a slip does not touch the real database (D-10).
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { PROD_PROJECT_ID, readServiceAccountKey } from '../../src/server/service-account-credential';

/** Value that follows `--name` on the command line. */
export function readCliOption(name: string): string | undefined {
  const optionIndex = process.argv.indexOf(`--${name}`);
  return optionIndex >= 0 ? process.argv[optionIndex + 1] : undefined;
}

export const hasCliFlag = (name: string): boolean => process.argv.includes(`--${name}`);

// If the process inherits an emulator variable, the Admin SDK connects to the emulator even with a real key, and the
// script would announce a production backup without having read it (Codex review 06).
const EMULATOR_VARIABLES = ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST'];

export function connectToFirebase() {
  const inheritedEmulatorVariables = EMULATOR_VARIABLES.filter((name) => process.env[name]);
  if (inheritedEmulatorVariables.length > 0)
    throw new Error(`Quita ${inheritedEmulatorVariables.join(' y ')}: este script trabaja con un proyecto real.`);
  const useProduction = hasCliFlag('prod');
  if (useProduction && readCliOption('confirmar') !== PROD_PROJECT_ID) {
    throw new Error(`Para usar producción agrega --confirmar ${PROD_PROJECT_ID}`);
  }
  const credentialVariables = useProduction
    ? { VERCEL_ENV: 'production', FIREBASE_SERVICE_ACCOUNT: process.env['FIREBASE_SERVICE_ACCOUNT_PROD'] }
    : { FIREBASE_SERVICE_ACCOUNT: process.env['FIREBASE_SERVICE_ACCOUNT'] };
  const serviceAccountKey = readServiceAccountKey(credentialVariables);
  const app = initializeApp({
    credential: cert(serviceAccountKey as Parameters<typeof cert>[0]),
    projectId: serviceAccountKey.project_id,
  });
  const firestore = getFirestore(app);
  firestore.settings({ useBigInt: true }); // 64-bit integers without losing precision (firestore-value-codec.ts)
  return { firestore, auth: getAuth(app), projectId: serviceAccountKey.project_id };
}
