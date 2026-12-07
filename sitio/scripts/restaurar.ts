// Restaura un respaldo (D-20). Escribe cada documento del archivo encima del que haya en la base; lo que
// la base tenga y el respaldo no, queda. Por eso se niega si la base de destino no está vacía, salvo que
// se pida --sobre-base-con-datos. Restaurar en producción exige además --prod --confirmar leonidario-prod.
//
// Uso: npm run restaurar -- --archivo ../respaldos/leonidario-dev-....json
import { readFileSync } from 'node:fs';
import { contarDocumentos, restaurar, type Respaldo } from '../src/lib/respaldo';
import { argumento, conectar, marca } from './comun';

const archivo = argumento('archivo');
if (!archivo) throw new Error('Falta --archivo');
const respaldo = JSON.parse(readFileSync(archivo, 'utf8')) as Respaldo;
const { db, proyecto } = conectar();
const existentes = await contarDocumentos(db);
if (existentes > 0 && !marca('sobre-base-con-datos')) {
  throw new Error(
    `${proyecto} tiene ${existentes} documentos. Agrega --sobre-base-con-datos si de verdad quieres escribir encima.`,
  );
}
const n = await restaurar(db, respaldo);
console.log(
  `${n} documentos restaurados en ${proyecto} desde un respaldo de ${respaldo.proyecto} (${respaldo.creado})`,
);

// La conexión de Firestore mantiene vivo el proceso; se cierra a propósito.
process.exit(0);
