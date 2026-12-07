import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { crearPrimerModerador } from '../../src/lib/moderador';
import { contarDocumentos, diferencia, exportar, leerCrudo, restaurar } from '../../src/lib/respaldo';

// Corre contra los emuladores (FIRESTORE_EMULATOR_HOST y FIREBASE_AUTH_EMULATOR_HOST los pone
// firebase emulators:exec). Ensayo de D-20 y D-09 sin tocar un proyecto real.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulador-respaldo');
const db = getFirestore(app);
db.settings({ useBigInt: true });
const auth = getAuth(app);

async function vaciar() {
  await fetch(
    `http://${process.env['FIRESTORE_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  await fetch(`http://${process.env['FIREBASE_AUTH_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/accounts`, {
    method: 'DELETE',
  });
}
beforeEach(vaciar);

async function idaYVuelta() {
  const crudoAntes = await leerCrudo(db);
  const respaldo = JSON.parse(JSON.stringify(await exportar(db, 'demo-leonidario')));
  await vaciar();
  expect(await contarDocumentos(db)).toBe(0);
  await restaurar(db, respaldo);
  const crudoDespues = await leerCrudo(db);
  expect(crudoDespues.size).toBe(crudoAntes.size);
  for (const [ruta, datos] of crudoAntes) expect(diferencia(datos, crudoDespues.get(ruta), ruta)).toBeNull();
  return crudoDespues;
}

describe('respaldo y restauración (D-20)', () => {
  it('una base vaciada y restaurada queda igual en crudo, con subcolecciones y todos los tipos', async () => {
    await db.doc('pois/a').set({
      nombre: 'Flamenco',
      creado: new Timestamp(1796600000, 5),
      lugar: new GeoPoint(1, 2),
      grande: 9007199254740993n,
      vector: FieldValue.vector([0.25, -2]),
      bytes: Buffer.from([1, 2, 3]),
    });
    await db.doc('pois/a/historial/1').set({ cambio: 'alta', ref: db.doc('pois/a') });
    await db.doc('progreso/ana').set({ ids: ['a', 'b'], raro: Number.NaN });
    // Subcolección bajo un documento que no existe: listDocuments la encuentra igual.
    await db.doc('fantasma/x/hijos/1').set({ vive: true });
    for (let i = 0; i < 450; i++) await db.doc(`indice_v/${i}`).set({ version: i }); // más de un lote

    const despues = await idaYVuelta();
    expect(despues.size).toBe(454);
    const a = despues.get('pois/a');
    expect(a?.['grande']).toBe(9007199254740993n);
    expect(diferencia(a?.['vector'], FieldValue.vector([0.25, -2]))).toBeNull();
  });

  it('restaura un respaldo de más de 10 MiB sin pasar el límite por petición', { timeout: 120_000 }, async () => {
    const relleno = 'x'.repeat(30 * 1024);
    const escritura = db.bulkWriter();
    for (let i = 0; i < 400; i++) void escritura.set(db.doc(`grandes/${i}`), { relleno, i });
    await escritura.close();
    const respaldo = await exportar(db, 'demo-leonidario');
    expect(JSON.stringify(respaldo).length).toBeGreaterThan(10 * 1024 * 1024);
    await idaYVuelta();
  });
});

describe('primer moderador (D-09)', () => {
  it('lo crea una vez, con auditoría, y conserva los campos del usuario', async () => {
    const ana = await auth.createUser({ email: 'ana@ejemplo.cl' });
    await auth.createUser({ email: 'beto@ejemplo.cl' });
    await db.doc(`usuarios/${ana.uid}`).set({ alias: 'ana' });

    expect(await crearPrimerModerador(db, auth, 'ana@ejemplo.cl')).toBe(ana.uid);
    expect((await db.doc(`usuarios/${ana.uid}`).get()).data()).toMatchObject({ alias: 'ana', rol: 'moderador' });
    await expect(crearPrimerModerador(db, auth, 'beto@ejemplo.cl')).rejects.toThrow(/Ya hay un moderador/);

    const auditoria = (await db.collection('auditoria').get()).docs.map((d) => d.data());
    expect(auditoria).toHaveLength(1);
    expect(auditoria[0]).toMatchObject({ accion: 'primer-moderador', uid: ana.uid });
    expect(auditoria[0]?.['fecha']).toBeInstanceOf(Timestamp);
  });

  it('dos altas al mismo tiempo dejan un solo moderador y una sola auditoría', async () => {
    await auth.createUser({ email: 'ana@ejemplo.cl' });
    await auth.createUser({ email: 'beto@ejemplo.cl' });
    const resultados = await Promise.allSettled([
      crearPrimerModerador(db, auth, 'ana@ejemplo.cl'),
      crearPrimerModerador(db, auth, 'beto@ejemplo.cl'),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await db.collection('usuarios').where('rol', '==', 'moderador').get()).size).toBe(1);
    expect((await db.collection('auditoria').get()).size).toBe(1);
  });

  it('se niega si la persona nunca inició sesión', async () => {
    await expect(crearPrimerModerador(db, auth, 'nadie@ejemplo.cl')).rejects.toThrow(/no ha iniciado sesión/);
  });
});
