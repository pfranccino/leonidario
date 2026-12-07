import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// Llave de la cuenta de servicio de leonidario-dev, como variable secreta de Vercel (D-10, alternativa).
// Solo desarrollo: esta prueba nunca recibe credenciales de producción.
const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}')) });
export const db = getFirestore(app);
export const auth = getAuth(app);
