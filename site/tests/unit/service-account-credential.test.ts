import { describe, expect, it } from 'vitest';
import {
  currentEnvironment,
  isProjectAllowed,
  readServiceAccountKey,
} from '../../src/server/service-account-credential';

const serviceAccountJson = (projectId: string) => JSON.stringify({ type: 'service_account', project_id: projectId });

describe('isProjectAllowed (D-10)', () => {
  it('production only accepts leonidario-prod', () => {
    expect(isProjectAllowed('production', 'leonidario-prod')).toBe(true);
    expect(isProjectAllowed('production', 'leonidario-dev')).toBe(false);
  });
  it('previews and local only accept leonidario-dev', () => {
    for (const environment of ['preview', 'development'] as const) {
      expect(isProjectAllowed(environment, 'leonidario-dev')).toBe(true);
      expect(isProjectAllowed(environment, 'leonidario-prod')).toBe(false);
    }
  });
});

describe('currentEnvironment', () => {
  it('reads VERCEL_ENV and treats any other value as development', () => {
    expect(currentEnvironment({ VERCEL_ENV: 'production' })).toBe('production');
    expect(currentEnvironment({ VERCEL_ENV: 'preview' })).toBe('preview');
    expect(currentEnvironment({ VERCEL_ENV: 'something-else' })).toBe('development');
    expect(currentEnvironment({})).toBe('development');
  });
});

describe('readServiceAccountKey', () => {
  it('rejects a production key on a preview', () => {
    const variables = { VERCEL_ENV: 'preview', FIREBASE_SERVICE_ACCOUNT: serviceAccountJson('leonidario-prod') };
    expect(() => readServiceAccountKey(variables)).toThrow(/rechazada en el entorno preview/);
  });
  it('rejects a production key locally', () => {
    const variables = { FIREBASE_SERVICE_ACCOUNT: serviceAccountJson('leonidario-prod') };
    expect(() => readServiceAccountKey(variables)).toThrow(/rechazada en el entorno development/);
  });
  it('rejects a development key in production', () => {
    const variables = { VERCEL_ENV: 'production', FIREBASE_SERVICE_ACCOUNT: serviceAccountJson('leonidario-dev') };
    expect(() => readServiceAccountKey(variables)).toThrow(/rechazada/);
  });
  it('accepts the matching key', () => {
    const previewKey = readServiceAccountKey({
      VERCEL_ENV: 'preview',
      FIREBASE_SERVICE_ACCOUNT: serviceAccountJson('leonidario-dev'),
    });
    expect(previewKey.project_id).toBe('leonidario-dev');
    const productionKey = readServiceAccountKey({
      VERCEL_ENV: 'production',
      FIREBASE_SERVICE_ACCOUNT: serviceAccountJson('leonidario-prod'),
    });
    expect(productionKey.project_id).toBe('leonidario-prod');
  });
  it('fails with a clear message when it is missing, not JSON or without project_id', () => {
    expect(() => readServiceAccountKey({})).toThrow(/Falta/);
    expect(() => readServiceAccountKey({ FIREBASE_SERVICE_ACCOUNT: '{broken' })).toThrow(/no es JSON/);
    expect(() => readServiceAccountKey({ FIREBASE_SERVICE_ACCOUNT: '{}' })).toThrow(/project_id/);
  });
});
