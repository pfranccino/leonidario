// Inicio de sesión desde el dominio propio (codex-09, P1). La página de ayuda de Firebase Auth (/__/auth/handler,
// iframe y sus scripts) se sirve desde nuestro dominio en vez de firebaseapp.com: así su sessionStorage es del
// mismo sitio que la página y los navegadores que particionan el almacenamiento no lo pierden. Recomendado por
// Firebase: https://firebase.google.com/docs/auth/web/redirect-best-practices (opción 3).

/** Dominios propios de cada compilación. En cualquier otro (vistas previas, localhost) se sigue usando firebaseapp.com. */
export const DOMINIOS_PROPIOS = {
  prod: ['leonidario.app'],
  dev: ['stg.leonidario.app'],
} as const;

export const origenFirebase = (proyecto: 'prod' | 'dev'): string => `https://leonidario-${proyecto}.firebaseapp.com`;

/** authDomain para este navegador: el host propio si la página se sirve desde él. */
export function dominioDeAuth(proyecto: 'prod' | 'dev', hostname: string, host: string, porDefecto: string): string {
  return (DOMINIOS_PROPIOS[proyecto] as readonly string[]).includes(hostname) ? host : porDefecto;
}

// Cabeceras de la respuesta de Firebase que se copian. Fuera quedan set-cookie y las de transporte (la compresión
// la deshace fetch y la vuelve a aplicar Vercel).
const COPIADAS = [
  'content-type',
  'cache-control',
  'etag',
  'last-modified',
  'location',
  'content-security-policy',
  'x-frame-options',
  'x-content-type-options',
  'referrer-policy',
];

const METODOS = ['GET', 'HEAD', 'POST'];
const MAX_CUERPO = 64 * 1024;
const ESPERA = 10_000;

/**
 * Reenvía /__/auth/<ruta>?<consulta> al firebaseapp.com del proyecto, fijo por compilación. GET y POST, como pide
 * Firebase para el proxy; POST con un cuerpo de hasta 64 KiB. No se reenvían las cookies ni Authorization de
 * Leonidario, las redirecciones se devuelven tal cual y las consultas no se registran (llevan datos de OAuth).
 */
export async function reenviar(
  proyecto: 'prod' | 'dev',
  ruta: string,
  consulta: string,
  pedido: Request,
  hacerFetch: typeof fetch = fetch,
): Promise<Response> {
  if (!METODOS.includes(pedido.method))
    return new Response(null, { status: 405, headers: { Allow: METODOS.join(', ') } });
  if (!/^[\w./-]*$/.test(ruta) || ruta.split('/').includes('..')) return new Response(null, { status: 404 });
  let cuerpo: ArrayBuffer | undefined;
  if (pedido.method === 'POST') {
    if (Number(pedido.headers.get('content-length') ?? 0) > MAX_CUERPO) return new Response(null, { status: 413 });
    cuerpo = await pedido.arrayBuffer();
    if (cuerpo.byteLength > MAX_CUERPO) return new Response(null, { status: 413 });
  }
  const destino = new URL(`/__/auth/${ruta}${consulta}`, origenFirebase(proyecto));
  const cabeceras: Record<string, string> = {};
  for (const k of ['accept', 'accept-language', 'content-type', 'if-none-match', 'if-modified-since']) {
    const v = pedido.headers.get(k);
    if (v) cabeceras[k] = v;
  }
  let r: Response;
  try {
    r = await hacerFetch(destino, {
      method: pedido.method,
      headers: cabeceras,
      ...(cuerpo ? { body: cuerpo } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(ESPERA),
    });
  } catch {
    return new Response(null, { status: 504 });
  }
  const salida = new Headers();
  for (const k of COPIADAS) {
    const v = r.headers.get(k);
    if (v) salida.set(k, v);
  }
  return new Response(pedido.method === 'HEAD' ? null : r.body, { status: r.status, headers: salida });
}
