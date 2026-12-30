import { privateJson } from '../json-response';

const MAX_BODY_BYTES = 2048;

/** The JSON of a POST without an account, or the error to answer with. */
export async function readJsonBody(request: Request): Promise<{ body: unknown } | { error: Response }> {
  // With this type another site cannot send it from a visitor's browser: it would need a CORS permission we never give.
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return { error: privateJson({ error: 'tipo' }, 415) };
  const bodyText = await request.text();
  if (bodyText.length > MAX_BODY_BYTES) return { error: privateJson({ error: 'tamano' }, 413) };
  try {
    return { body: JSON.parse(bodyText) as unknown };
  } catch {
    return { error: privateJson({ error: 'formato' }, 400) };
  }
}
