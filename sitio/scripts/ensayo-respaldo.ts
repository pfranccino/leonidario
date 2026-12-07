// Ensayo de D-20 en leonidario-dev: respalda, vacía la base, restaura y comprueba que quedó igual.
// Se niega a correr contra producción: vaciar es parte del ensayo.
//
// Uso: npm run ensayo-respaldo
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROYECTO_DEV } from '../src/lib/credencial';
import { contarDocumentos, exportar, restaurar } from '../src/lib/respaldo';
import { conectar, marca } from './comun';

if (marca('prod')) throw new Error('El ensayo vacía la base: solo corre en leonidario-dev.');
const { db, proyecto } = conectar();
if (proyecto !== PROYECTO_DEV) throw new Error(`El ensayo solo corre en ${PROYECTO_DEV}, no en ${proyecto}.`);

const t0 = Date.now();
const antes = await exportar(db, proyecto);
mkdirSync(join('..', 'respaldos'), { recursive: true });
const archivo = join('..', 'respaldos', `${proyecto}-ensayo-${antes.creado.replace(/[:.]/g, '-')}.json`);
writeFileSync(archivo, JSON.stringify(antes));
console.log(`1. Respaldo: ${antes.documentos.length} documentos en ${archivo}`);

for (const c of await db.listCollections()) await db.recursiveDelete(c);
const vacia = await contarDocumentos(db);
console.log(`2. Base vaciada: quedan ${vacia} documentos`);
if (vacia !== 0) throw new Error('La base no quedó vacía; se detiene sin restaurar encima.');

const n = await restaurar(db, JSON.parse(JSON.stringify(antes)));
console.log(`3. Restaurados ${n} documentos`);

const despues = await exportar(db, proyecto);
const igual = JSON.stringify(despues.documentos) === JSON.stringify(antes.documentos);
console.log(
  `4. Comparación: ${igual ? 'la base quedó igual que antes' : 'LA BASE NO QUEDÓ IGUAL'} (${Math.round((Date.now() - t0) / 1000)} s)`,
);
process.exit(igual ? 0 : 1);
