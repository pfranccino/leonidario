import { describe, expect, it, vi } from 'vitest';
import { forwardAuthRequest } from '../../src/server/auth-proxy';
import { resolveAuthDomain } from '../../src/shared/auth-domain';

// codex-09, P1: the Firebase Auth helper page served from our own domain.
describe('resolveAuthDomain', () => {
  it('uses our own host only on the domain of that build', () => {
    expect(resolveAuthDomain('prod', 'leonidario.app', 'leonidario.app', 'leonidario-prod.firebaseapp.com')).toBe(
      'leonidario.app',
    );
    expect(resolveAuthDomain('dev', 'stg.leonidario.app', 'stg.leonidario.app', 'x')).toBe('stg.leonidario.app');
  });

  it('keeps firebaseapp.com on previews, localhost or the other environment domain', () => {
    const fallbackDomain = 'leonidario-dev.firebaseapp.com';
    expect(resolveAuthDomain('dev', 'leonidario-git-x.vercel.app', 'leonidario-git-x.vercel.app', fallbackDomain)).toBe(
      fallbackDomain,
    );
    expect(resolveAuthDomain('dev', 'localhost', 'localhost:4321', fallbackDomain)).toBe(fallbackDomain);
    expect(resolveAuthDomain('dev', 'leonidario.app', 'leonidario.app', fallbackDomain)).toBe(fallbackDomain);
    expect(resolveAuthDomain('prod', 'stg.leonidario.app', 'stg.leonidario.app', 'p')).toBe('p');
  });
});

describe('forwardAuthRequest', () => {
  const createUpstreamResponse = () =>
    new Response('<html>handler</html>', {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'private',
        'set-cookie': 'a=b',
        'x-frame-options': 'DENY',
      },
    });

  it("requests the same path and query from the project's firebaseapp.com, without cookies", async () => {
    const fetchMock = vi.fn(async () => createUpstreamResponse());
    const request = new Request('https://stg.leonidario.app/__/auth/handler?apiKey=k&x=1', {
      headers: { cookie: 'secreto=1', accept: 'text/html' },
    });
    const response = await forwardAuthRequest(
      'dev',
      'handler',
      '?apiKey=k&x=1',
      request,
      fetchMock as unknown as typeof fetch,
    );
    const [upstreamUrl, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(upstreamUrl.toString()).toBe('https://leonidario-dev.firebaseapp.com/__/auth/handler?apiKey=k&x=1');
    expect(init.headers).toEqual({ accept: 'text/html' });
    expect(init.redirect).toBe('manual');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<html>handler</html>');
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('production goes to leonidario-prod', async () => {
    const fetchMock = vi.fn(async () => createUpstreamResponse());
    const request = new Request('https://leonidario.app/__/auth/iframe.js');
    await forwardAuthRequest('prod', 'iframe.js', '', request, fetchMock as never);
    expect(String((fetchMock.mock.calls[0] as unknown as [URL])[0])).toBe(
      'https://leonidario-prod.firebaseapp.com/__/auth/iframe.js',
    );
  });

  it('forwards POST with its body and type, and rejects large bodies and other methods', async () => {
    const fetchMock = vi.fn(async () => createUpstreamResponse());
    const postRequest = new Request('https://x/__/auth/handler', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Bearer t' },
      body: 'code=1',
    });
    expect((await forwardAuthRequest('dev', 'handler', '', postRequest, fetchMock as never)).status).toBe(200);
    const init = (fetchMock.mock.calls[0] as unknown as [URL, RequestInit])[1];
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'content-type': 'application/x-www-form-urlencoded' });
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe('code=1');
    const largeRequest = new Request('https://x/__/auth/handler', { method: 'POST', body: 'x'.repeat(70 * 1024) });
    expect((await forwardAuthRequest('dev', 'handler', '', largeRequest, fetchMock as never)).status).toBe(413);
    const putRequest = new Request('https://x/__/auth/handler', { method: 'PUT', body: 'a' });
    expect((await forwardAuthRequest('dev', 'handler', '', putRequest, fetchMock as never)).status).toBe(405);
  });

  it('returns redirects without following them and 504 when Firebase does not answer', async () => {
    const redirectingFetch = vi.fn(
      async () => new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/x' } }),
    );
    const response = await forwardAuthRequest(
      'dev',
      'handler',
      '',
      new Request('https://x/'),
      redirectingFetch as never,
    );
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://accounts.google.com/x');
    const failingFetch = vi.fn(async () => {
      throw new Error('red');
    });
    const timeoutResponse = await forwardAuthRequest(
      'dev',
      'handler',
      '',
      new Request('https://x/'),
      failingFetch as never,
    );
    expect(timeoutResponse.status).toBe(504);
  });

  it('rejects paths that try to leave /__/auth/', async () => {
    const fetchMock = vi.fn(async () => createUpstreamResponse());
    for (const path of ['../firebase/init.json', 'a/../../b', 'x?y', '%2e%2e/z']) {
      expect((await forwardAuthRequest('dev', path, '', new Request('https://x/'), fetchMock as never)).status).toBe(
        404,
      );
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
