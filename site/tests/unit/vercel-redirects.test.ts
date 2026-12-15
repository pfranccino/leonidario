import { readFileSync } from 'node:fs';
import { getTransformedRoutes } from '@vercel/routing-utils';
import { describe, expect, it } from 'vitest';

// vercel.json's redirects, through the library Vercel uses to turn them into routes. Pages carry the CSP only at their
// canonical address (/vice-city); the variants with a trailing slash or with index.html answered 200 without it, so
// they redirect to the canonical one. /api and the sign-in proxy (/__/auth) are left alone.
const vercelConfig = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
  redirects: NonNullable<Parameters<typeof getTransformedRoutes>[0]['redirects']>;
};
const { routes, error } = getTransformedRoutes({ redirects: vercelConfig.redirects });
type VercelRoute = { src: string; status?: number; headers?: Record<string, string>; has?: unknown[] };

function redirectTarget(path: string): { status: number; location: string } | null {
  for (const route of (routes ?? []) as VercelRoute[]) {
    if (route.has || !route.status) continue; // the ones that depend on the query (?zona=) are tested apart
    const pattern = new RegExp(route.src);
    if (pattern.test(path))
      return { status: route.status, location: path.replace(pattern, route.headers?.['Location'] ?? '') };
  }
  return null;
}

describe('vercel.json redirects', () => {
  it('convert without errors', () => {
    expect(error).toBeNull();
  });
  it("send a page's variants to its canonical address with 308", () => {
    expect(redirectTarget('/vice-city/')).toEqual({ status: 308, location: '/vice-city' });
    expect(redirectTarget('/vice-city/index.html')).toEqual({ status: 308, location: '/vice-city' });
    expect(redirectTarget('/licencias/')).toEqual({ status: 308, location: '/licencias' });
    expect(redirectTarget('/index.html')).toEqual({ status: 308, location: '/' });
  });
  it('leave canonical addresses, files, /api and /__/auth alone', () => {
    for (const path of [
      '/',
      '/vice-city',
      '/licencias',
      '/_astro/viewer.js',
      '/compartir.jpg',
      '/api/progreso/',
      '/__/auth/handler/',
    ]) {
      expect(redirectTarget(path)).toBeNull();
    }
  });
  it("send an old /?zona= link to the region's page", () => {
    const legacyZoneRoute = ((routes ?? []) as VercelRoute[]).find((route) => route.has);
    expect(legacyZoneRoute?.status).toBe(308);
    expect(legacyZoneRoute?.headers?.['Location']).toMatch(/^\/\$zona/);
  });
});
