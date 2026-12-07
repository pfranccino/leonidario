// Ensayo de D-20 en leonidario-dev: respalda, valida el respaldo, vacía la base, restaura y compara.
// La comparación lee la base tal como la entrega el SDK, antes y después, sin pasar por el formato del
// respaldo: así una conversión que pierda datos no puede esconderse (revisión Codex 06).
// Vacía la base: solo corre en leonidario-dev, con --confirmar leonidario-dev, y sin escrituras abiertas.
//
// Uso: npm run ensayo-respaldo -- --confirmar leonidario-dev
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROYECTO_DEV } from '../src/lib/credencial';
import { contarDocumentos, diferencia, exportar, leerCrudo, restaurar, validar } from '../src/lib/respaldo';
import { argumento, conectar, marca } from './comun';

if (marca('prod')) throw new Error('El ensayo vacía la base: solo corre en leonidario-dev.');
if (argumento('confirmar') !== PROYECTO_DEV)
  throw new Error(`El ensayo vacía la base: agrega --confirmar ${PROYECTO_DEV}`);
const { db, proyecto } = conectar();
if (proyecto !== PROYECTO_DEV) throw new Error(`El ensayo solo corre en ${PROYECTO_DEV}, no en ${proyecto}.`);

const t0 = Date.now();
const crudoAntes = await leerCrudo(db);
const antes = await exportar(db, proyecto);
mkdirSync(join('..', 'respaldos'), { recursive: true });
const archivo = join('..', 'respaldos', `${proyecto}-ensayo-${antes.creado.replace(/[:.]/g, '-')}.json`);
writeFileSync(archivo, JSON.stringify(antes));
console.log(`1. Respaldo: ${antes.documentos.length} documentos en ${archivo}`);

// Antes de borrar: el archivo, leído de vuelta, tiene que reconstruir exactamente lo que hay en la base.
const desdeArchivo = validar(db, JSON.parse(JSON.stringify(antes)));
for (const d of desdeArchivo) {
  const dif = diferencia(crudoAntes.get(d.ruta), d.datos, d.ruta);
  if (dif) throw new Error(`El respaldo no reproduce la base (${dif}); se detiene sin borrar nada.`);
}
if (desdeArchivo.length !== crudoAntes.size)
  throw new Error('El respaldo no tiene todos los documentos; se detiene sin borrar nada.');
console.log('2. Respaldo validado contra la base, sin borrar nada todavía');

for (const c of await db.listCollections()) await db.recursiveDelete(c);
const vacia = await contarDocumentos(db);
console.log(`3. Base vaciada: quedan ${vacia} documentos`);
if (vacia !== 0) throw new Error('La base no quedó vacía; se detiene sin restaurar encima.');

const n = await restaurar(db, JSON.parse(JSON.stringify(antes)));
console.log(`4. Restaurados ${n} documentos`);

const crudoDespues = await leerCrudo(db);
let dif: string | null =
  crudoDespues.size === crudoAntes.size ? null : `${crudoAntes.size} documentos antes, ${crudoDespues.size} después`;
for (const [ruta, datos] of crudoAntes) dif ??= diferencia(datos, crudoDespues.get(ruta), ruta);
console.log(
  `5. Comparación en crudo: ${dif ? `DISTINTA (${dif})` : 'la base quedó igual que antes'} (${Math.round((Date.now() - t0) / 1000)} s)`,
);
process.exit(dif ? 1 : 0);
