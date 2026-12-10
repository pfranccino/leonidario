import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { TERMINOS_VERSION } from '../../src/lib/legal';
import { asegurarUsuario, leerAceptacion, SinSesion, verificarSesion } from '../../src/lib/sesion';

// D-09 y D-14 contra los emuladores de Auth y Firestore: la ruta /api/sesion usa estas dos funciones.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulador-sesion');
const db = getFirestore(app);
const auth = getAuth(app);
const AUTH = process.env['FIREBASE_AUTH_EMULATOR_HOST'];

beforeEach(async () => {
  await fetch(
    `http://${process.env['FIRESTORE_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  await fetch(`http://${AUTH}/emulator/v1/projects/demo-leonidario/accounts`, { method: 'DELETE' });
});

/** Crea una cuenta en el emulador y devuelve su token, como lo haría el navegador después de entrar con Google. */
async function cuentaConToken(): Promise<{ uid: string; token: string }> {
  const r = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `p${Date.now()}@ejemplo.cl`, password: 'clave-de-prueba', returnSecureToken: true }),
  });
  const d = (await r.json()) as { localId: string; idToken: string };
  return { uid: d.localId, token: d.idToken };
}

const pedido = (token?: string) =>
  new Request('http://localhost/api/sesion', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

describe('verificarSesion (D-09)', () => {
  it('sin token no hay sesión', async () => {
    await expect(verificarSesion(pedido(), auth)).rejects.toBeInstanceOf(SinSesion);
  });

  it('un token inventado no entra', async () => {
    await expect(verificarSesion(pedido('no-es-un-token'), auth)).rejects.toBeInstanceOf(SinSesion);
  });

  it('un token válido devuelve su uid', async () => {
    const { uid, token } = await cuentaConToken();
    expect(await verificarSesion(pedido(token), auth)).toBe(uid);
  });

  it('un token emitido antes de revocar la sesión no entra', async () => {
    const { uid, token } = await cuentaConToken();
    await new Promise((r) => setTimeout(r, 1100)); // la revocación se mide en segundos
    await auth.revokeRefreshTokens(uid);
    await expect(verificarSesion(pedido(token), auth)).rejects.toBeInstanceOf(SinSesion);
  });
});

describe('asegurarUsuario (D-14)', () => {
  it('crea la cuenta la primera vez, sin datos de Google, y no la duplica', async () => {
    expect(await asegurarUsuario(db, 'ana')).toEqual({ rol: null, alias: null, nuevo: true, terminosVigentes: false });
    const doc = (await db.doc('usuarios/ana').get()).data();
    expect(Object.keys(doc ?? {}).sort()).toEqual(['alias', 'creado', 'rol']);
    expect(doc?.['creado']).toBeInstanceOf(Timestamp);
    expect(await asegurarUsuario(db, 'ana')).toEqual({ rol: null, alias: null, nuevo: false, terminosVigentes: false });
  });

  it('respeta el rol y el alias que ya tenía', async () => {
    await db.doc('usuarios/mod').set({ rol: 'moderador', alias: 'pfranccino' });
    expect(await asegurarUsuario(db, 'mod')).toEqual({
      rol: 'moderador',
      alias: 'pfranccino',
      nuevo: false,
      terminosVigentes: false,
    });
    expect((await db.doc('usuarios/mod').get()).data()).toEqual({ rol: 'moderador', alias: 'pfranccino' });
  });

  it('dos inicios de sesión a la vez crean una sola cuenta', async () => {
    const r = await Promise.all([asegurarUsuario(db, 'beto'), asegurarUsuario(db, 'beto')]);
    expect(r.filter((u) => u.nuevo)).toHaveLength(1);
  });
});

describe('aceptación de los términos (codex-09, P2)', () => {
  const aceptada = async (uid: string) =>
    (await db.doc(`usuarios/${uid}`).get()).data()?.['aceptaciones']?.[TERMINOS_VERSION] as Timestamp | undefined;

  it('se guarda al crear la cuenta con la versión vigente', async () => {
    expect((await asegurarUsuario(db, 'ana', TERMINOS_VERSION)).terminosVigentes).toBe(true);
    expect(await aceptada('ana')).toBeInstanceOf(Timestamp);
  });

  it('una cuenta sin aceptación la recibe después, sin perder el rol ni las anteriores', async () => {
    await db
      .doc('usuarios/mod')
      .set({ rol: 'moderador', alias: null, aceptaciones: { '2020-01-01': Timestamp.now() } });
    expect((await asegurarUsuario(db, 'mod')).terminosVigentes).toBe(false);
    expect((await asegurarUsuario(db, 'mod', TERMINOS_VERSION)).terminosVigentes).toBe(true);
    const d = (await db.doc('usuarios/mod').get()).data();
    expect(d?.['rol']).toBe('moderador');
    expect(Object.keys(d?.['aceptaciones'] ?? {}).sort()).toEqual(['2020-01-01', TERMINOS_VERSION]);
  });

  it('una versión anterior guardada no cuenta como vigente', async () => {
    await db.doc('usuarios/beto').set({ rol: null, alias: null, aceptaciones: { '2020-01-01': Timestamp.now() } });
    expect((await asegurarUsuario(db, 'beto')).terminosVigentes).toBe(false);
  });

  it('volver a entrar o aceptar otra vez no cambia la fecha de aceptación', async () => {
    await asegurarUsuario(db, 'ana', TERMINOS_VERSION);
    const antes = await aceptada('ana');
    expect((await asegurarUsuario(db, 'ana')).terminosVigentes).toBe(true);
    await asegurarUsuario(db, 'ana', TERMINOS_VERSION);
    expect((await aceptada('ana'))?.isEqual(antes as Timestamp)).toBe(true);
  });

  it('el cuerpo solo acepta la versión vigente', () => {
    expect(leerAceptacion('')).toEqual({ ok: true });
    expect(leerAceptacion('{}')).toEqual({ ok: true });
    expect(leerAceptacion(JSON.stringify({ terminos: TERMINOS_VERSION }))).toEqual({
      ok: true,
      acepta: TERMINOS_VERSION,
    });
    expect(leerAceptacion(JSON.stringify({ terminos: '2020-01-01' }))).toEqual({ ok: false });
    expect(leerAceptacion('[1]')).toEqual({ ok: false });
    expect(leerAceptacion('no es json')).toEqual({ ok: false });
  });
});
