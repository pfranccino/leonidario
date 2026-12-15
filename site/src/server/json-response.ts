// Shared helpers for the private API routes: JSON responses that never reach the public cache, and the common
// session/error handling every route needs.
import { getAdminAuth } from './firebase-admin';
import { NoSessionError, PRIVATE_NO_STORE_HEADERS, verifySession } from './session';

export const privateJson = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response =>
  Response.json(body, { status, headers: { ...PRIVATE_NO_STORE_HEADERS, ...extraHeaders } });

/**
 * Verifies the session, then runs the handler with the uid. A missing or invalid session answers 401; any other
 * error is logged under `routeName` and answers 500. WIRE FORMAT: the error codes are read by the browser.
 */
export async function withSession(
  routeName: string,
  request: Request,
  handle: (uid: string) => Promise<Response>,
): Promise<Response> {
  try {
    return await handle(await verifySession(request, getAdminAuth()));
  } catch (error) {
    if (error instanceof NoSessionError) return privateJson({ error: 'sin-sesion' }, 401);
    console.error(routeName, error);
    return privateJson({ error: 'servidor' }, 500);
  }
}
