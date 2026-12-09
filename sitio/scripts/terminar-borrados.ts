// Completa los borrados de cuenta que quedaron a medias (marca `borrando` puesta, D-22). Seguro de repetir.
// Uso: npm run terminar-borrados          (leonidario-dev)
//      npm run terminar-borrados -- --prod --confirmar leonidario-prod
import { borrarCuenta, cuentasPorTerminar } from '../src/lib/cuenta';
import { conectar } from './comun';

const { db, auth, proyecto } = conectar();
const uids = await cuentasPorTerminar(db);
for (const uid of uids) {
  await borrarCuenta(db, auth, uid);
  console.log(`Cuenta ${uid} borrada.`);
}
console.log(`${uids.length} borrados completados en ${proyecto}.`);
process.exit(0);
