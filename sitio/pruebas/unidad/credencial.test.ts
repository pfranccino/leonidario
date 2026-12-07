import { describe, expect, it } from 'vitest';
import { entornoActual, leerCredencial, proyectoPermitido } from '../../src/lib/credencial';

const llave = (proyecto: string) => JSON.stringify({ type: 'service_account', project_id: proyecto });

describe('proyectoPermitido (D-10)', () => {
  it('producción solo acepta leonidario-prod', () => {
    expect(proyectoPermitido('production', 'leonidario-prod')).toBe(true);
    expect(proyectoPermitido('production', 'leonidario-dev')).toBe(false);
  });
  it('vistas previas y local solo aceptan leonidario-dev', () => {
    for (const entorno of ['preview', 'development'] as const) {
      expect(proyectoPermitido(entorno, 'leonidario-dev')).toBe(true);
      expect(proyectoPermitido(entorno, 'leonidario-prod')).toBe(false);
    }
  });
});

describe('entornoActual', () => {
  it('lee VERCEL_ENV y trata cualquier otro valor como desarrollo', () => {
    expect(entornoActual({ VERCEL_ENV: 'production' })).toBe('production');
    expect(entornoActual({ VERCEL_ENV: 'preview' })).toBe('preview');
    expect(entornoActual({ VERCEL_ENV: 'otra-cosa' })).toBe('development');
    expect(entornoActual({})).toBe('development');
  });
});

describe('leerCredencial', () => {
  it('rechaza una llave de producción en una vista previa', () => {
    expect(() => leerCredencial({ VERCEL_ENV: 'preview', FIREBASE_SERVICE_ACCOUNT: llave('leonidario-prod') })).toThrow(
      /rechazada en el entorno preview/,
    );
  });
  it('rechaza una llave de producción en local', () => {
    expect(() => leerCredencial({ FIREBASE_SERVICE_ACCOUNT: llave('leonidario-prod') })).toThrow(
      /rechazada en el entorno development/,
    );
  });
  it('rechaza una llave de desarrollo en producción', () => {
    expect(() =>
      leerCredencial({ VERCEL_ENV: 'production', FIREBASE_SERVICE_ACCOUNT: llave('leonidario-dev') }),
    ).toThrow(/rechazada/);
  });
  it('acepta la llave que corresponde', () => {
    expect(
      leerCredencial({ VERCEL_ENV: 'preview', FIREBASE_SERVICE_ACCOUNT: llave('leonidario-dev') }).project_id,
    ).toBe('leonidario-dev');
    expect(
      leerCredencial({ VERCEL_ENV: 'production', FIREBASE_SERVICE_ACCOUNT: llave('leonidario-prod') }).project_id,
    ).toBe('leonidario-prod');
  });
  it('falla con un mensaje claro si falta, no es JSON o no trae project_id', () => {
    expect(() => leerCredencial({})).toThrow(/Falta/);
    expect(() => leerCredencial({ FIREBASE_SERVICE_ACCOUNT: '{roto' })).toThrow(/no es JSON/);
    expect(() => leerCredencial({ FIREBASE_SERVICE_ACCOUNT: '{}' })).toThrow(/project_id/);
  });
});
