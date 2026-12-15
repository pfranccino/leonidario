import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyBatch,
  applyReset,
  parseBatch,
  publicView,
  type ProgressDocument,
} from '../../src/domain/progress/sync-protocol';
import type { ProgressSyncCallbacks, SyncSnapshot, SyncStopReason } from '../../src/viewer/sync/progress-sync';

// Browser sync against a fake network with the same logic as /api/progreso: first upload, network cuts with retry,
// new epoch and an account that stops accepting progress.
let serverDocument: ProgressDocument | null = null;
let networkState: 'up' | 'down' | 'forbidden' = 'up';
let postCount = 0;

function createMemoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key),
  };
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function fakeFetch(_url: string, init: RequestInit): Promise<Response> {
  if (networkState === 'down') throw new TypeError('offline');
  if (networkState === 'forbidden') return jsonResponse({ error: 'cuenta' }, 403);
  if (init.method === 'GET') return jsonResponse(publicView(serverDocument));
  postCount += 1;
  const body = JSON.parse(String(init.body)) as { reiniciar?: boolean; epoca?: number };
  if (body.reiniciar) {
    const reset = applyReset(serverDocument, body.epoca ?? 0);
    if (!reset.ok) return jsonResponse({ rechazo: reset.rejection }, 409);
    serverDocument = reset.document;
    return jsonResponse({ epoca: reset.document.epoca });
  }
  const batch = parseBatch(body);
  if (!batch) return jsonResponse({ error: 'formato' }, 400);
  const outcome = applyBatch(serverDocument, batch, Date.now());
  if (!outcome.ok) return jsonResponse({ rechazo: outcome.rejection }, 409);
  if (outcome.changed) serverDocument = outcome.document;
  return jsonResponse({ resultado: outcome.result });
}

let lastSnapshot: SyncSnapshot | null = null;
let stopReason: SyncStopReason | null = null;
let connectionFailing: boolean | null = null;
const createCallbacks = (browserStuckIds: string[] = []): ProgressSyncCallbacks => ({
  getBrowserStuckIds: () => browserStuckIds,
  getCurrentIdByOldId: () => ({}),
  onChange: (snapshot) => {
    lastSnapshot = snapshot;
  },
  onStop: (reason) => {
    stopReason = reason;
  },
  onConnectivityChange: (failing) => {
    connectionFailing = failing;
  },
});
const session = { uid: 'uid-1', getIdToken: async () => 'token' };

async function loadProgressSync() {
  vi.resetModules();
  return import('../../src/viewer/sync/progress-sync');
}

/** Lets timers and promises run until the network is quiet. */
async function advance(milliseconds: number) {
  await vi.advanceTimersByTimeAsync(milliseconds);
}

beforeEach(() => {
  serverDocument = null;
  networkState = 'up';
  postCount = 0;
  lastSnapshot = null;
  stopReason = null;
  connectionFailing = null;
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', createMemoryStorage());
  vi.stubGlobal('fetch', fakeFetch);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('browser progress sync (D-22)', () => {
  it('on sign-in it uploads the progress the browser already had, only once', async () => {
    const progressSync = await loadProgressSync();
    await progressSync.startProgressSync(session, createCallbacks(['a', 'b']));
    expect(lastSnapshot?.unconfirmedCount).toBe(2);
    await advance(5_000);
    expect(serverDocument?.e).toEqual({ a: 3, b: 3 });
    expect(lastSnapshot).toMatchObject({ unconfirmedCount: 0, stuckIds: ['a', 'b'] });
    expect(localStorage.getItem('leonidario:vinculado')).toBe('uid-1');
    // Another session in the same browser does not upload the anonymous progress again.
    progressSync.stopProgressSync();
    await progressSync.startProgressSync({ uid: 'uid-2', getIdToken: session.getIdToken }, createCallbacks(['c']));
    await advance(40_000);
    expect(serverDocument?.e).toEqual({ a: 3, b: 3 });
  });

  it('offline it keeps the changes and uploads them when the network returns, losing none', async () => {
    const progressSync = await loadProgressSync();
    await progressSync.startProgressSync(session, createCallbacks());
    networkState = 'down';
    await progressSync.recordStickerChangeForAccount('x', 1);
    await progressSync.recordStickerChangeForAccount('y', 1);
    await advance(5_000);
    expect(lastSnapshot?.unconfirmedCount).toBe(2);
    // The account icon does not say "saved" while there is no network.
    expect(connectionFailing).toBe(true);
    await progressSync.recordStickerChangeForAccount('y', 0); // changes their mind before the network returns
    networkState = 'up';
    await advance(120_000);
    expect(connectionFailing).toBe(false);
    // The batch that could not go out is fixed: 'y' is stuck with it and removed in the next one (revision 2).
    expect(serverDocument?.e).toEqual({ x: 3, y: 4 });
    expect(lastSnapshot).toMatchObject({ unconfirmedCount: 0, stuckIds: ['x'] });
  });

  it('keeps 30 seconds between batches', async () => {
    const progressSync = await loadProgressSync();
    await progressSync.startProgressSync(session, createCallbacks());
    await progressSync.recordStickerChangeForAccount('x', 1);
    await advance(4_000);
    expect(postCount).toBe(1);
    await progressSync.recordStickerChangeForAccount('y', 1);
    await advance(10_000);
    expect(postCount).toBe(1);
    await advance(20_000);
    expect(postCount).toBe(2);
  });

  it('if another device reset the album, it downloads the new epoch and drops what was pending from the old one', async () => {
    const progressSync = await loadProgressSync();
    await progressSync.startProgressSync(session, createCallbacks());
    await progressSync.recordStickerChangeForAccount('x', 1);
    await advance(4_000);
    networkState = 'down';
    await progressSync.recordStickerChangeForAccount('y', 1);
    const reset = applyReset(serverDocument, 0);
    if (reset.ok) serverDocument = reset.document;
    networkState = 'up';
    await advance(120_000);
    expect(serverDocument?.epoca).toBe(1);
    expect(serverDocument?.e).toEqual({});
    expect(lastSnapshot).toMatchObject({ unconfirmedCount: 0, stuckIds: [] });
  });

  it('erasing progress with a session resets the account album', async () => {
    const progressSync = await loadProgressSync();
    await progressSync.startProgressSync(session, createCallbacks(['a']));
    await advance(4_000);
    expect(await progressSync.resetAccountAlbum()).toBe(true);
    expect(serverDocument?.epoca).toBe(1);
    expect(lastSnapshot?.stuckIds).toEqual([]);
  });

  it('an account that does not accept progress stops the sync', async () => {
    const progressSync = await loadProgressSync();
    networkState = 'forbidden';
    await progressSync.startProgressSync(session, createCallbacks(['a']));
    expect(stopReason).toBe('cuenta');
    expect(progressSync.isSyncingWithAccount()).toBe(false);
  });

  it('what is marked while a saved session loads is uploaded to the account and not covered by the download', async () => {
    const progressSync = await loadProgressSync();
    progressSync.holdChangesUntilSession();
    await progressSync.recordStickerChangeForAccount('new', 1);
    await progressSync.startProgressSync(session, createCallbacks());
    expect(lastSnapshot?.stuckIds).toEqual(['new']);
    await advance(5_000);
    expect(serverDocument?.e).toEqual({ new: 3 });
  });

  it('what is marked signed out is uploaded on signing in again with the same account, not another one', async () => {
    const progressSync = await loadProgressSync();
    await progressSync.startProgressSync(session, createCallbacks(['a']));
    await advance(5_000);
    progressSync.stopProgressSync(); // signs out and marks 'b' only in the browser
    await progressSync.startProgressSync(session, createCallbacks(['a', 'b']));
    await advance(40_000);
    expect(serverDocument?.e).toEqual({ a: 3, b: 3 });
    expect(lastSnapshot?.stuckIds.sort()).toEqual(['a', 'b']);
    // Another account in the same browser does not receive that progress.
    progressSync.stopProgressSync();
    const documentBefore = serverDocument;
    serverDocument = null;
    await progressSync.startProgressSync({ uid: 'uid-2', getIdToken: session.getIdToken }, createCallbacks(['a', 'b']));
    await advance(40_000);
    expect(serverDocument).toBeNull();
    serverDocument = documentBefore;
  });
});
