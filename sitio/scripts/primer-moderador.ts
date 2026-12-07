// Crea el primer moderador (D-09). La persona tiene que haber iniciado sesión al menos una vez.
//
// Uso: npm run moderador -- --email tu@correo
//      npm run moderador -- --email tu@correo --prod --confirmar leonidario-prod
import { crearPrimerModerador } from '../src/lib/moderador';
import { argumento, conectar } from './comun';

const email = argumento('email');
if (!email) throw new Error('Falta --email');
const { db, auth, proyecto } = conectar();
const uid = await crearPrimerModerador(db, auth, email);
console.log(`Listo: ${uid} es moderador en ${proyecto}.`);

// La conexión de Firestore mantiene vivo el proceso; se cierra a propósito.
process.exit(0);
