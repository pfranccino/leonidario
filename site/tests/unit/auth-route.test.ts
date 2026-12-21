import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL } from '../../src/pages/[prefix]/auth/[...path]';

// The route reads params named after its file ([prefix], [...path]). After the English refactor it still read the old
// Spanish names, answered 404 to every /__/auth/handler and Google sign-in broke on phones (21 Dec 2026).
describe('/__/auth/* route', () => {
  afterEach(() => vi.unstubAllGlobals());

  const callRoute = (params: Record<string, string | undefined>, url: string) =>
    (ALL as (context: unknown) => Promise<Response>)({ params, url: new URL(url), request: new Request(url) });

  it('forwards /__/auth/handler to firebaseapp.com', async () => {
    const fetchMock = vi.fn(async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }));
    vi.stubGlobal('fetch', fetchMock);
    const response = await callRoute({ prefix: '__', path: 'handler' }, 'https://leonidario.app/__/auth/handler?x=1');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html');
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toMatch(/firebaseapp\.com\/__\/auth\/handler\?x=1$/);
  });

  it('answers 404 to any other prefix', async () => {
    const response = await callRoute({ prefix: 'xx', path: 'handler' }, 'https://leonidario.app/xx/auth/handler');
    expect(response.status).toBe(404);
  });
});
