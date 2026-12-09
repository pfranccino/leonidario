import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { borrarCuenta, cuentasPorTerminar } from '../../src/lib/cuenta';
import { procesar } from '../../src/lib/progreso/servidor';

// Borrado de cuenta (D-16, D-22) contra los emuladores de Auth y Firestore.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulador-cuenta');
const db = getFirestore(app);
const auth = getAuth(app);

beforeEach(async () => {
  await fetch(
    `http://${process.env['FIRESTORE_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  await fetch(`http://${process.env['FIREBASE_AUTH_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/accounts`, {
    method: 'DELETE',
  });
});

const lote = { epoca: 0, disp: 'dispositivo-aaaaaaaa', seq: 1, ops: [{ id: 'x', estado: 1 as const, base: 0 }] };

async function cuentaConProgreso() {
  const u = await auth.createUser({
    email: 'ana@ejemplo.cl',
    displayName: 'Ana',
    photoURL: 'https://ejemplo.cl/a.png',
  });
  await db.doc(`usuarios/${u.uid}`).set({ rol: null, alias: null });
  await procesar(db, u.uid, { tipo: 'lote', lote }, Date.now());
  return u.uid;
}

describe('borrarCuenta', () => {
  it('borra el usuario de Auth, su progreso y su documento, y deja intactas las demás cuentas', async () => {
    const uid = await cuentaConProgreso();
    const otra = await auth.createUser({ email: 'beto@ejemplo.cl' });
    await db.doc(`usuarios/${otra.uid}`).set({ rol: null, alias: null });
    await borrarCuenta(db, auth, uid);
    await expect(auth.getUser(uid)).rejects.toMatchObject({ code: 'auth/user-not-found' });
    expect((await db.doc(`progreso/${uid}`).get()).exists).toBe(false);
    expect((await db.doc(`usuarios/${uid}`).get()).exists).toBe(false);
    expect((await auth.getUser(otra.uid)).email).toBe('beto@ejemplo.cl');
    expect((await db.doc(`usuarios/${otra.uid}`).get()).exists).toBe(true);
  });

  it('se puede repetir, y después ningún progreso vuelve a crearse', async () => {
    const uid = await cuentaConProgreso();
    await borrarCuenta(db, auth, uid);
    await borrarCuenta(db, auth, uid);
    const r = await procesar(db, uid, { tipo: 'lote', lote: { ...lote, disp: 'dispositivo-bbbbbbbb' } }, Date.now());
    expect(r).toEqual({ status: 403, cuerpo: { error: 'cuenta' } });
    expect((await db.doc(`progreso/${uid}`).get()).exists).toBe(false);
  });

  it('con la marca puesta, una sincronización en curso no escribe, y el script termina el borrado', async () => {
    const uid = await cuentaConProgreso();
    // Simula un borrado que falló después del primer paso.
    await db.doc(`usuarios/${uid}`).update({ borrando: true });
    await db.doc(`progreso/${uid}`).update({ borrando: true });
    const r = await procesar(
      db,
      uid,
      { tipo: 'lote', lote: { ...lote, seq: 2, ops: [{ id: 'y', estado: 1, base: 0 }] } },
      Date.now(),
    );
    expect(r).toEqual({ status: 403, cuerpo: { error: 'borrando' } });
    expect(await cuentasPorTerminar(db)).toEqual([uid]);
    for (const u of await cuentasPorTerminar(db)) await borrarCuenta(db, auth, u);
    expect(await cuentasPorTerminar(db)).toEqual([]);
    await expect(auth.getUser(uid)).rejects.toMatchObject({ code: 'auth/user-not-found' });
  });
});
