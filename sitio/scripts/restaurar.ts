// Restaura un respaldo (D-20). Primero valida el archivo completo; recién entonces escribe. Escribe cada
// documento del archivo encima del que haya en la base; lo que la base tenga y el respaldo no, queda.
// Se niega si la base de destino no está vacía (salvo --sobre-base-con-datos) y si el respaldo es de otro
// proyecto (salvo --desde-otro-proyecto). Producción exige además --prod --confirmar leonidario-prod.
// Antes de restaurar con la aplicación abierta a escrituras, cerrarlas (ventana de mantenimiento, D-20).
//
// Uso: npm run restaurar -- --archivo ../respaldos/leonidario-dev-....json
import { readFileSync } from 'node:fs';
import { contarDocumentos, restaurar, validar, type Respaldo } from '../src/lib/respaldo';
import { argumento, conectar, marca } from './comun';

const archivo = argumento('archivo');
if (!archivo) throw new Error('Falta --archivo');
const respaldo = JSON.parse(readFileSync(archivo, 'utf8')) as Respaldo;
const { db, proyecto } = conectar();
const documentos = validar(db, respaldo).length;
if (respaldo.proyecto !== proyecto && !marca('desde-otro-proyecto')) {
  throw new Error(
    `El respaldo es de ${respaldo.proyecto} y el destino es ${proyecto}. Agrega --desde-otro-proyecto si es a propósito.`,
  );
}
const existentes = await contarDocumentos(db);
if (existentes > 0 && !marca('sobre-base-con-datos')) {
  throw new Error(
    `${proyecto} tiene ${existentes} documentos. Agrega --sobre-base-con-datos si de verdad quieres escribir encima.`,
  );
}
const n = await restaurar(db, respaldo);
console.log(
  `${n} de ${documentos} documentos restaurados en ${proyecto} desde un respaldo de ${respaldo.proyecto} (${respaldo.creado})`,
);

// La conexión de Firestore mantiene vivo el proceso; se cierra a propósito.
process.exit(0);
