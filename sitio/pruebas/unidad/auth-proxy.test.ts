import { describe, expect, it, vi } from 'vitest';
import { dominioDeAuth, reenviar } from '../../src/lib/auth-proxy';

// codex-09, P1: la página de ayuda de Firebase Auth servida desde el dominio propio.
describe('dominioDeAuth', () => {
  it('usa el host propio solo en el dominio de esa compilación', () => {
    expect(dominioDeAuth('prod', 'leonidario.app', 'leonidario.app', 'leonidario-prod.firebaseapp.com')).toBe(
      'leonidario.app',
    );
    expect(dominioDeAuth('dev', 'stg.leonidario.app', 'stg.leonidario.app', 'x')).toBe('stg.leonidario.app');
  });

  it('en vistas previas, localhost o el dominio del otro ambiente sigue con firebaseapp.com', () => {
    const def = 'leonidario-dev.firebaseapp.com';
    expect(dominioDeAuth('dev', 'leonidario-git-x.vercel.app', 'leonidario-git-x.vercel.app', def)).toBe(def);
    expect(dominioDeAuth('dev', 'localhost', 'localhost:4321', def)).toBe(def);
    expect(dominioDeAuth('dev', 'leonidario.app', 'leonidario.app', def)).toBe(def);
    expect(dominioDeAuth('prod', 'stg.leonidario.app', 'stg.leonidario.app', 'p')).toBe('p');
  });
});

describe('reenviar', () => {
  const respuesta = () =>
    new Response('<html>handler</html>', {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'private',
        'set-cookie': 'a=b',
        'x-frame-options': 'DENY',
      },
    });

  it('pide la misma ruta y consulta al firebaseapp.com del proyecto, sin cookies', async () => {
    const f = vi.fn(async () => respuesta());
    const pedido = new Request('https://stg.leonidario.app/__/auth/handler?apiKey=k&x=1', {
      headers: { cookie: 'secreto=1', accept: 'text/html' },
    });
    const r = await reenviar('dev', 'handler', '?apiKey=k&x=1', pedido, f as unknown as typeof fetch);
    const [url, init] = f.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe('https://leonidario-dev.firebaseapp.com/__/auth/handler?apiKey=k&x=1');
    expect(init.headers).toEqual({ accept: 'text/html' });
    expect(init.redirect).toBe('manual');
    expect(r.status).toBe(200);
    expect(await r.text()).toBe('<html>handler</html>');
    expect(r.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('set-cookie')).toBeNull();
  });

  it('producción va a leonidario-prod', async () => {
    const f = vi.fn(async () => respuesta());
    await reenviar('prod', 'iframe.js', '', new Request('https://leonidario.app/__/auth/iframe.js'), f as never);
    expect(String((f.mock.calls[0] as unknown as [URL])[0])).toBe(
      'https://leonidario-prod.firebaseapp.com/__/auth/iframe.js',
    );
  });

  it('reenvía POST con su cuerpo y tipo, y rechaza cuerpos grandes y otros métodos', async () => {
    const f = vi.fn(async () => respuesta());
    const post = new Request('https://x/__/auth/handler', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Bearer t' },
      body: 'code=1',
    });
    expect((await reenviar('dev', 'handler', '', post, f as never)).status).toBe(200);
    const init = (f.mock.calls[0] as unknown as [URL, RequestInit])[1];
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'content-type': 'application/x-www-form-urlencoded' });
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe('code=1');
    const grande = new Request('https://x/__/auth/handler', { method: 'POST', body: 'x'.repeat(70 * 1024) });
    expect((await reenviar('dev', 'handler', '', grande, f as never)).status).toBe(413);
    const put = new Request('https://x/__/auth/handler', { method: 'PUT', body: 'a' });
    expect((await reenviar('dev', 'handler', '', put, f as never)).status).toBe(405);
  });

  it('devuelve las redirecciones sin seguirlas y 504 si Firebase no responde', async () => {
    const redir = vi.fn(
      async () => new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/x' } }),
    );
    const r = await reenviar('dev', 'handler', '', new Request('https://x/'), redir as never);
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('https://accounts.google.com/x');
    const cae = vi.fn(async () => {
      throw new Error('red');
    });
    expect((await reenviar('dev', 'handler', '', new Request('https://x/'), cae as never)).status).toBe(504);
  });

  it('rechaza rutas que intentan salir de /__/auth/', async () => {
    const f = vi.fn(async () => respuesta());
    for (const ruta of ['../firebase/init.json', 'a/../../b', 'x?y', '%2e%2e/z']) {
      expect((await reenviar('dev', ruta, '', new Request('https://x/'), f as never)).status).toBe(404);
    }
    expect(f).not.toHaveBeenCalled();
  });
});
