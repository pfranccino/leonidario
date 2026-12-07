import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { crearPrimerModerador } from '../../src/lib/moderador';
import { contarDocumentos, exportar, restaurar } from '../../src/lib/respaldo';

// Corre contra los emuladores (FIRESTORE_EMULATOR_HOST y FIREBASE_AUTH_EMULATOR_HOST los pone
// firebase emulators:exec). Ensayo de D-20 y D-09 sin tocar un proyecto real.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulador-respaldo');
const db = getFirestore(app);
const auth = getAuth(app);

async function vaciar() {
  await fetch(
    `http://${process.env['FIRESTORE_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/databases/(default)/documents`,
    {
      method: 'DELETE',
    },
  );
  await fetch(`http://${process.env['FIREBASE_AUTH_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/accounts`, {
    method: 'DELETE',
  });
}
beforeEach(vaciar);

describe('respaldo y restauración (D-20)', () => {
  it('una base exportada, vaciada y restaurada queda igual, con subcolecciones y tipos', async () => {
    await db.doc('pois/a').set({ nombre: 'Flamenco', creado: new Timestamp(1796600000, 5), lugar: new GeoPoint(1, 2) });
    await db.doc('pois/a/historial/1').set({ cambio: 'alta', ref: db.doc('pois/a') });
    await db.doc('progreso/ana').set({ ids: ['a', 'b'], raro: Number.NaN });
    // Subcolección bajo un documento que no existe: listDocuments la encuentra igual.
    await db.doc('fantasma/x/hijos/1').set({ vive: true });
    for (let i = 0; i < 450; i++) await db.doc(`indice_v/${i}`).set({ version: i }); // más de un lote

    const antes = await exportar(db, 'demo-leonidario');
    expect(antes.documentos).toHaveLength(454);
    await vaciar();
    expect(await contarDocumentos(db)).toBe(0);
    await restaurar(db, JSON.parse(JSON.stringify(antes)));
    const despues = await exportar(db, 'demo-leonidario');
    expect(despues.documentos).toEqual(antes.documentos);
  });
});

describe('primer moderador (D-09)', () => {
  it('lo crea una vez, con auditoría, y se niega a crear un segundo', async () => {
    const ana = await auth.createUser({ email: 'ana@ejemplo.cl' });
    await auth.createUser({ email: 'beto@ejemplo.cl' });
    await db.doc(`usuarios/${ana.uid}`).set({ alias: 'ana' });

    expect(await crearPrimerModerador(db, auth, 'ana@ejemplo.cl')).toBe(ana.uid);
    const usuario = (await db.doc(`usuarios/${ana.uid}`).get()).data();
    expect(usuario).toMatchObject({ alias: 'ana', rol: 'moderador' });
    const auditoria = await db.collection('auditoria').get();
    expect(auditoria.docs.map((d) => d.data()['accion'])).toEqual(['primer-moderador']);

    await expect(crearPrimerModerador(db, auth, 'beto@ejemplo.cl')).rejects.toThrow(/Ya hay un moderador/);
  });

  it('se niega si la persona nunca inició sesión', async () => {
    await expect(crearPrimerModerador(db, auth, 'nadie@ejemplo.cl')).rejects.toThrow(/no ha iniciado sesión/);
  });
});
