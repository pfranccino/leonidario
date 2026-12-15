import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { NoSessionError, verifySession } from '../../src/server/session';
import { ensureUserProfile, parseTermsAcceptance } from '../../src/server/user-profile';
import { TERMS_VERSION } from '../../src/shared/legal-terms';
import { clearAuthEmulator, clearFirestoreEmulator } from './emulator-reset';

// D-09 and D-14 against the Auth and Firestore emulators: the /api/sesion route uses these functions.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulator-session');
const firestore = getFirestore(app);
const auth = getAuth(app);
const AUTH_EMULATOR_HOST = process.env['FIREBASE_AUTH_EMULATOR_HOST'];

beforeEach(async () => {
  await clearFirestoreEmulator();
  await clearAuthEmulator();
});

/** Creates an account in the emulator and returns its token, as the browser would after signing in with Google. */
async function createAccountWithToken(): Promise<{ uid: string; idToken: string }> {
  const response = await fetch(
    `http://${AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `p${Date.now()}@ejemplo.cl`,
        password: 'clave-de-prueba',
        returnSecureToken: true,
      }),
    },
  );
  const account = (await response.json()) as { localId: string; idToken: string };
  return { uid: account.localId, idToken: account.idToken };
}

const sessionRequest = (idToken?: string) =>
  new Request('http://localhost/api/sesion', {
    method: 'POST',
    headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
  });

describe('verifySession (D-09)', () => {
  it('no token means no session', async () => {
    await expect(verifySession(sessionRequest(), auth)).rejects.toBeInstanceOf(NoSessionError);
  });

  it('a made-up token does not get in', async () => {
    await expect(verifySession(sessionRequest('not-a-token'), auth)).rejects.toBeInstanceOf(NoSessionError);
  });

  it('a valid token returns its uid', async () => {
    const { uid, idToken } = await createAccountWithToken();
    expect(await verifySession(sessionRequest(idToken), auth)).toBe(uid);
  });

  it('a token issued before the session was revoked does not get in', async () => {
    const { uid, idToken } = await createAccountWithToken();
    await new Promise((resolve) => setTimeout(resolve, 1100)); // revocation is measured in seconds
    await auth.revokeRefreshTokens(uid);
    await expect(verifySession(sessionRequest(idToken), auth)).rejects.toBeInstanceOf(NoSessionError);
  });
});

describe('ensureUserProfile (D-14)', () => {
  it('creates the account the first time, without Google data, and does not duplicate it', async () => {
    expect(await ensureUserProfile(firestore, 'ana')).toEqual({
      rol: null,
      alias: null,
      nuevo: true,
      terminosVigentes: false,
    });
    const profileData = (await firestore.doc('usuarios/ana').get()).data();
    expect(Object.keys(profileData ?? {}).sort()).toEqual(['alias', 'creado', 'rol']);
    expect(profileData?.['creado']).toBeInstanceOf(Timestamp);
    expect(await ensureUserProfile(firestore, 'ana')).toEqual({
      rol: null,
      alias: null,
      nuevo: false,
      terminosVigentes: false,
    });
  });

  it('keeps the role and alias it already had', async () => {
    await firestore.doc('usuarios/mod').set({ rol: 'moderador', alias: 'pfranccino' });
    expect(await ensureUserProfile(firestore, 'mod')).toEqual({
      rol: 'moderador',
      alias: 'pfranccino',
      nuevo: false,
      terminosVigentes: false,
    });
    expect((await firestore.doc('usuarios/mod').get()).data()).toEqual({ rol: 'moderador', alias: 'pfranccino' });
  });

  it('two simultaneous sign-ins create a single account', async () => {
    const profiles = await Promise.all([ensureUserProfile(firestore, 'beto'), ensureUserProfile(firestore, 'beto')]);
    expect(profiles.filter((profile) => profile.nuevo)).toHaveLength(1);
  });
});

describe('acceptance of the terms (codex-09, P2)', () => {
  const acceptanceDateOf = async (uid: string) =>
    (await firestore.doc(`usuarios/${uid}`).get()).data()?.['aceptaciones']?.[TERMS_VERSION] as Timestamp | undefined;

  it('is stored when the account is created with the current version', async () => {
    expect((await ensureUserProfile(firestore, 'ana', TERMS_VERSION)).terminosVigentes).toBe(true);
    expect(await acceptanceDateOf('ana')).toBeInstanceOf(Timestamp);
  });

  it('an account without acceptance gets it later, keeping the role and earlier versions', async () => {
    await firestore
      .doc('usuarios/mod')
      .set({ rol: 'moderador', alias: null, aceptaciones: { '2020-01-01': Timestamp.now() } });
    expect((await ensureUserProfile(firestore, 'mod')).terminosVigentes).toBe(false);
    expect((await ensureUserProfile(firestore, 'mod', TERMS_VERSION)).terminosVigentes).toBe(true);
    const profileData = (await firestore.doc('usuarios/mod').get()).data();
    expect(profileData?.['rol']).toBe('moderador');
    expect(Object.keys(profileData?.['aceptaciones'] ?? {}).sort()).toEqual(['2020-01-01', TERMS_VERSION]);
  });

  it('an earlier stored version does not count as current', async () => {
    await firestore
      .doc('usuarios/beto')
      .set({ rol: null, alias: null, aceptaciones: { '2020-01-01': Timestamp.now() } });
    expect((await ensureUserProfile(firestore, 'beto')).terminosVigentes).toBe(false);
  });

  it('signing in again or accepting again does not change the acceptance date', async () => {
    await ensureUserProfile(firestore, 'ana', TERMS_VERSION);
    const firstAcceptanceDate = await acceptanceDateOf('ana');
    expect((await ensureUserProfile(firestore, 'ana')).terminosVigentes).toBe(true);
    await ensureUserProfile(firestore, 'ana', TERMS_VERSION);
    expect((await acceptanceDateOf('ana'))?.isEqual(firstAcceptanceDate as Timestamp)).toBe(true);
  });

  it('the body only accepts the current version', () => {
    expect(parseTermsAcceptance('')).toEqual({ ok: true });
    expect(parseTermsAcceptance('{}')).toEqual({ ok: true });
    expect(parseTermsAcceptance(JSON.stringify({ terminos: TERMS_VERSION }))).toEqual({
      ok: true,
      acceptedVersion: TERMS_VERSION,
    });
    expect(parseTermsAcceptance(JSON.stringify({ terminos: '2020-01-01' }))).toEqual({ ok: false });
    expect(parseTermsAcceptance('[1]')).toEqual({ ok: false });
    expect(parseTermsAcceptance('not json')).toEqual({ ok: false });
  });
});
