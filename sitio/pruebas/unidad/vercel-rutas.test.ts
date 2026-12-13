import { readFileSync } from 'node:fs';
import { getTransformedRoutes } from '@vercel/routing-utils';
import { describe, expect, it } from 'vitest';

// Las redirecciones de vercel.json, con la librería que usa Vercel para convertirlas en rutas. Las páginas llevan la
// CSP solo en su dirección canónica (/vice-city); las variantes con barra final o con index.html respondían 200 sin
// ella, así que redirigen a la canónica. /api y el proxy de inicio de sesión (/__/auth) no se tocan.
const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
  redirects: NonNullable<Parameters<typeof getTransformedRoutes>[0]['redirects']>;
};
const { routes, error } = getTransformedRoutes({ redirects: config.redirects });
type Ruta = { src: string; status?: number; headers?: Record<string, string>; has?: unknown[] };

function destino(ruta: string): { status: number; lugar: string } | null {
  for (const r of (routes ?? []) as Ruta[]) {
    if (r.has || !r.status) continue; // las que dependen de la consulta (?zona=) se prueban aparte
    const re = new RegExp(r.src);
    if (re.test(ruta)) return { status: r.status, lugar: ruta.replace(re, r.headers?.['Location'] ?? '') };
  }
  return null;
}

describe('redirecciones de vercel.json', () => {
  it('se convierten sin errores', () => {
    expect(error).toBeNull();
  });
  it('las variantes de una página van a su dirección canónica con 308', () => {
    expect(destino('/vice-city/')).toEqual({ status: 308, lugar: '/vice-city' });
    expect(destino('/vice-city/index.html')).toEqual({ status: 308, lugar: '/vice-city' });
    expect(destino('/licencias/')).toEqual({ status: 308, lugar: '/licencias' });
    expect(destino('/index.html')).toEqual({ status: 308, lugar: '/' });
  });
  it('no tocan las direcciones canónicas, los archivos, /api ni /__/auth', () => {
    for (const r of [
      '/',
      '/vice-city',
      '/licencias',
      '/_astro/visor.js',
      '/compartir.jpg',
      '/api/progreso/',
      '/__/auth/handler/',
    ])
      expect(destino(r)).toBeNull();
  });
  it('un enlace viejo /?zona= va a la página de la región', () => {
    const zona = ((routes ?? []) as Ruta[]).find((r) => r.has);
    expect(zona?.status).toBe(308);
    expect(zona?.headers?.['Location']).toMatch(/^\/\$zona/);
  });
});
