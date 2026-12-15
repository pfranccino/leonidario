// GET /api/progreso: the account state. POST /api/progreso: a batch of changes or an album reset (D-22).
// Private route, outside ISR and with no public cache. Each request verifies the session on its own (D-09).
import type { APIRoute } from 'astro';
import { parseBatch } from '../../domain/progress/sync-protocol';
import { getAdminFirestore } from '../../server/firebase-admin';
import { privateJson, withSession } from '../../server/json-response';
import { processProgressRequest, readProgressForDownload } from '../../server/progress/progress-store';
import { areWritesOpen } from '../../server/progress/writes-switch';
import { PRIVATE_NO_STORE_HEADERS } from '../../server/session';

export const prerender = false;

const MAX_BODY_BYTES = 64 * 1024;

export const GET: APIRoute = ({ request }) =>
  withSession('api/progreso', request, async (uid) => {
    const download = await readProgressForDownload(getAdminFirestore(), uid);
    if (download.deleting) return privateJson({ error: 'borrando' }, 403);
    const entityTag = `"${download.version}"`;
    if (request.headers.get('if-none-match') === entityTag)
      return new Response(null, { status: 304, headers: { ...PRIVATE_NO_STORE_HEADERS, ETag: entityTag } });
    return privateJson(download.view, 200, { ETag: entityTag });
  });

export const POST: APIRoute = ({ request }) =>
  withSession('api/progreso', request, async (uid) => {
    const bodyText = await request.text();
    if (bodyText.length > MAX_BODY_BYTES) return privateJson({ error: 'tamano' }, 413);
    let body: unknown;
    try {
      body = JSON.parse(bodyText);
    } catch {
      return privateJson({ error: 'formato' }, 400);
    }
    const firestore = getAdminFirestore();
    if (!(await areWritesOpen(firestore, Date.now()))) return privateJson({ error: 'cerrado' }, 503);
    // WIRE FORMAT: a reset is `{ reiniciar: true, epoca }`.
    const { reiniciar, epoca } = (body ?? {}) as { reiniciar?: unknown; epoca?: unknown };
    if (reiniciar === true) {
      if (!Number.isSafeInteger(epoca) || (epoca as number) < 0) return privateJson({ error: 'formato' }, 400);
      const response = await processProgressRequest(
        firestore,
        uid,
        { kind: 'reset', epoch: epoca as number },
        Date.now(),
      );
      return privateJson(response.body, response.status);
    }
    const batch = parseBatch(body);
    if (!batch) return privateJson({ error: 'formato' }, 400);
    const response = await processProgressRequest(firestore, uid, { kind: 'batch', batch }, Date.now());
    return privateJson(response.body, response.status);
  });
