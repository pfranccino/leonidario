// Forwards the Firebase Auth helper pages to firebaseapp.com so they are served from our own domain (see
// src/shared/auth-domain.ts for why).
import { firebaseAppOrigin, type FirebaseProject } from '../shared/auth-domain';

// Firebase response headers that are copied. set-cookie and transport headers stay out (fetch undoes the
// compression and Vercel applies it again).
const COPIED_RESPONSE_HEADERS = [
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
const FORWARDED_REQUEST_HEADERS = ['accept', 'accept-language', 'content-type', 'if-none-match', 'if-modified-since'];

const ALLOWED_METHODS = ['GET', 'HEAD', 'POST'];
const MAX_BODY_BYTES = 64 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;

/**
 * Forwards /__/auth/<path>?<query> to the project's firebaseapp.com, fixed per build. GET and POST, as Firebase asks
 * for the proxy; POST with a body of up to 64 KiB. Leonidario cookies and Authorization are not forwarded, redirects
 * are returned as they are, and queries are not logged (they carry OAuth data).
 */
export async function forwardAuthRequest(
  project: FirebaseProject,
  path: string,
  query: string,
  request: Request,
  fetchImplementation: typeof fetch = fetch,
): Promise<Response> {
  if (!ALLOWED_METHODS.includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: ALLOWED_METHODS.join(', ') } });
  if (!/^[\w./-]*$/.test(path) || path.split('/').includes('..')) return new Response(null, { status: 404 });
  let body: ArrayBuffer | undefined;
  if (request.method === 'POST') {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return new Response(null, { status: 413 });
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  }
  const upstreamUrl = new URL(`/__/auth/${path}${query}`, firebaseAppOrigin(project));
  const upstreamHeaders: Record<string, string> = {};
  for (const headerName of FORWARDED_REQUEST_HEADERS) {
    const headerValue = request.headers.get(headerName);
    if (headerValue) upstreamHeaders[headerName] = headerValue;
  }
  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetchImplementation(upstreamUrl, {
      method: request.method,
      headers: upstreamHeaders,
      ...(body ? { body } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return new Response(null, { status: 504 });
  }
  const responseHeaders = new Headers();
  for (const headerName of COPIED_RESPONSE_HEADERS) {
    const headerValue = upstreamResponse.headers.get(headerName);
    if (headerValue) responseHeaders.set(headerName, headerValue);
  }
  const responseBody = request.method === 'HEAD' ? null : upstreamResponse.body;
  return new Response(responseBody, { status: upstreamResponse.status, headers: responseHeaders });
}
