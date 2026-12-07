// Exporta todo Firestore a un JSON (D-20). Por defecto en ../respaldos/, fuera de sitio/ y fuera de git;
// después hay que copiarlo fuera del equipo (por ejemplo a tu Drive).
//
// Uso: npm run respaldar
//      npm run respaldar -- --prod --confirmar leonidario-prod
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exportar } from '../src/lib/respaldo';
import { argumento, conectar } from './comun';

const { db, proyecto } = conectar();
const respaldo = await exportar(db, proyecto);
const carpeta = argumento('carpeta') ?? join('..', 'respaldos');
mkdirSync(carpeta, { recursive: true });
const archivo = join(carpeta, `${proyecto}-${respaldo.creado.replace(/[:.]/g, '-')}.json`);
writeFileSync(archivo, JSON.stringify(respaldo));
console.log(`${respaldo.documentos.length} documentos de ${proyecto} en ${archivo}`);

// La conexión de Firestore mantiene vivo el proceso; se cierra a propósito.
process.exit(0);
