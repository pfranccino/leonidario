// Progress sync with the account (D-22). The logic lives in src/domain/progress/local-sync-record.ts; this module
// holds the network, the cross-tab lock and the send timing.
//
// - Full download on sign-in, when the page comes back to the foreground and when the network comes back.
// - Grouped sends: the first a few seconds after a change, then at least every 30 seconds, with growing backoff on
//   failure, and an attempt when the page is hidden that is not taken for granted.
// - Every tab modifies the record inside a Web Locks lock and rereads it on entry; the network is awaited outside
//   the lock. There is a single sent batch and the tabs share it: another tab resends it identical.
import {
  applyAccountSnapshot,
  applyBatchResult,
  buildNextBatch,
  createLocalSyncRecord,
  dismissConflicts,
  importBrowserProgress,
  migrateAliasedIds,
  parseLocalSyncRecord,
  recordStickerChange,
  resolveConflict,
  stuckStickerIds,
  unconfirmedChangeCount,
  type AccountSnapshot,
  type Conflict,
  type LocalSyncRecord,
} from '../../domain/progress/local-sync-record';
import type { BatchResult, Rejection, StickerState } from '../../domain/progress/sync-protocol';

export interface AccountSession {
  uid: string;
  getIdToken: () => Promise<string>;
}

export interface SyncSnapshot {
  stuckIds: string[];
  unconfirmedCount: number;
  conflicts: Record<string, Conflict>;
}

/** What the sync needs from the rest of the viewer. Injected, so this module does not depend on the UI. */
export interface ProgressSyncCallbacks {
  /** Ids the browser holds today (anonymous progress), for the first upload. */
  getBrowserStuckIds: () => string[];
  /** Data aliases: old id → current id. */
  getCurrentIdByOldId: () => Record<string, string>;
  /** The record changed: visible stuck ids, changes awaiting confirmation and conflicts. */
  onChange: (snapshot: SyncSnapshot) => void;
  /** The account does not accept progress (being deleted or missing): sync stops. */
  onStop: (reason: SyncStopReason) => void;
  /** The connection with the account changed: offline, or the last send or download failed. */
  onConnectivityChange?: (failing: boolean) => void;
}

export type SyncStopReason = 'cuenta' | 'sesion';

const FIRST_SEND_DELAY_MS = 3_000;
const SEND_INTERVAL_MS = 30_000;
const MAX_BACKOFF_MS = 5 * 60_000;
const PROGRESS_ENDPOINT = '/api/progreso';

/** STORAGE FORMAT: the local record of each account. */
const localRecordKey = (uid: string): string => `leonidario:cuenta:${uid}`;
/**
 * STORAGE FORMAT: the account this browser's anonymous progress was linked to (D-22). It links to a single account:
 * another account signing in later does not get that progress. The same account does get, when it signs in again,
 * what was marked while it was away, with the first-upload rule (only where the account has no state).
 */
const LINKED_ACCOUNT_KEY = 'leonidario:vinculado';
/** Cross-tab lock name. Tabs running an older build use the same name, so it must not change. */
const lockName = (uid: string): string => `leonidario-progreso-${uid}`;

let session: AccountSession | null = null;
let callbacks: ProgressSyncCallbacks | null = null;
let sendTimer: ReturnType<typeof setTimeout> | undefined;
let lastSendMs = 0;
let consecutiveFailures = 0;
let sendInFlight = false;
/**
 * Changes made while waiting for a session that already existed (the Firebase SDK is still loading). They are applied
 * on top of the account state as soon as it downloads; otherwise the download would cover them.
 */
let changesWaitingForSession: Map<string, StickerState> | null = null;

function createDeviceKey(): string {
  const randomBytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...randomBytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

let recordInMemory: LocalSyncRecord | null = null;
/** The last localStorage write failed: the in-memory copy rules until writing works again. */
let lastWriteFailed = false;

function readLocalRecord(uid: string): LocalSyncRecord {
  const ownRecordInMemory = recordInMemory?.uid === uid ? recordInMemory : null;
  if (lastWriteFailed && ownRecordInMemory) return ownRecordInMemory;
  let savedText: string | null = null;
  try {
    savedText = localStorage.getItem(localRecordKey(uid));
  } catch {
    /* no access: work in memory */
  }
  return parseLocalSyncRecord(savedText, uid) ?? ownRecordInMemory ?? createLocalSyncRecord(uid, createDeviceKey());
}

function writeLocalRecord(record: LocalSyncRecord): void {
  recordInMemory = record;
  try {
    localStorage.setItem(localRecordKey(record.uid), JSON.stringify(record));
    lastWriteFailed = false;
  } catch {
    lastWriteFailed = true; // out of space or private mode: stays in memory until it can be written
  }
}

/** Reads, transforms and saves the record inside this account's lock. Never awaits the network inside. */
async function updateRecordInLock<Result>(
  transform: (record: LocalSyncRecord) => { record: LocalSyncRecord; result: Result },
): Promise<Result> {
  const activeSession = session;
  if (!activeSession) throw new Error('sin sesión');
  const task = (): Result => {
    const currentRecord = readLocalRecord(activeSession.uid);
    const { record, result } = transform(currentRecord);
    if (record !== currentRecord) writeLocalRecord(record);
    else recordInMemory = record;
    return result;
  };
  if (navigator.locks) return navigator.locks.request(lockName(activeSession.uid), task);
  return task();
}

/** Shorthand for a transform whose result is the new record itself. */
const updateRecord = (transform: (record: LocalSyncRecord) => LocalSyncRecord): Promise<LocalSyncRecord> =>
  updateRecordInLock((current) => {
    const record = transform(current);
    return { record, result: record };
  });

/** Offline, or the last exchange with the account failed: what was marked waits in this browser. */
let connectionFailing = false;
function reportConnectivity(failingNow: boolean): void {
  if (failingNow === connectionFailing) return;
  connectionFailing = failingNow;
  callbacks?.onConnectivityChange?.(connectionFailing);
}

function notifyChange(record: LocalSyncRecord): void {
  callbacks?.onChange({
    stuckIds: stuckStickerIds(record),
    unconfirmedCount: unconfirmedChangeCount(record),
    conflicts: record.conflictos,
  });
}

async function requestProgressApi(method: 'GET' | 'POST', body?: unknown, keepalive = false): Promise<Response> {
  const activeSession = session;
  if (!activeSession) throw new Error('sin sesión');
  return fetch(PROGRESS_ENDPOINT, {
    method,
    keepalive,
    headers: {
      Authorization: `Bearer ${await activeSession.getIdToken()}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function stopSync(reason: SyncStopReason): void {
  clearTimeout(sendTimer);
  callbacks?.onStop(reason);
  session = null;
}

const stopReasonForStatus = (status: number): SyncStopReason => (status === 403 ? 'cuenta' : 'sesion');

function readLinkedAccount(): string | null {
  try {
    return localStorage.getItem(LINKED_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

function saveLinkedAccount(uid: string): void {
  try {
    localStorage.setItem(LINKED_ACCOUNT_KEY, uid);
  } catch {
    /* private mode */
  }
}

/** Downloads the account state and merges it into the local record. */
async function downloadAccountState(rejection?: Rejection): Promise<boolean> {
  let response: Response;
  try {
    response = await requestProgressApi('GET');
  } catch {
    reportConnectivity(true);
    return false;
  }
  if (response.status === 401 || response.status === 403) {
    stopSync(stopReasonForStatus(response.status));
    return false;
  }
  if (!response.ok) {
    reportConnectivity(true);
    return false;
  }
  reportConnectivity(navigator.onLine === false);
  const accountSnapshot = (await response.json()) as AccountSnapshot;
  const uid = session?.uid;
  const waitingChanges = changesWaitingForSession ?? new Map<string, StickerState>();
  changesWaitingForSession = null;
  const linkedAccount = readLinkedAccount();
  const shouldImportBrowserProgress = uid !== undefined && (linkedAccount === null || linkedAccount === uid);
  const record = await updateRecord((current) => {
    let updated = applyAccountSnapshot(current, accountSnapshot, { rejection, createDeviceKey });
    if (shouldImportBrowserProgress) updated = importBrowserProgress(updated, callbacks?.getBrowserStuckIds() ?? []);
    updated = migrateAliasedIds(updated, callbacks?.getCurrentIdByOldId() ?? {});
    for (const [id, state] of waitingChanges) updated = recordStickerChange(updated, id, state);
    return updated;
  });
  if (shouldImportBrowserProgress && uid && linkedAccount === null) saveLinkedAccount(uid);
  notifyChange(record);
  return true;
}

async function sendPendingBatch({ pageHiding = false } = {}): Promise<void> {
  if (!session || sendInFlight) return;
  sendInFlight = true;
  try {
    const batch = await updateRecordInLock((current) => {
      const { record, batch: nextBatch } = buildNextBatch(current);
      return { record, result: nextBatch };
    });
    if (!batch) return;
    lastSendMs = Date.now();
    const response = await requestProgressApi('POST', batch, pageHiding);
    if (response.status === 401 || response.status === 403) return stopSync(stopReasonForStatus(response.status));
    if (response.status === 409) {
      const { rechazo } = (await response.json()) as { rechazo: Rejection };
      await downloadAccountState(rechazo);
      consecutiveFailures = 0;
      return scheduleSend(FIRST_SEND_DELAY_MS);
    }
    if (!response.ok) throw new Error(String(response.status));
    const { resultado } = (await response.json()) as { resultado: BatchResult };
    const record = await updateRecord((current) => applyBatchResult(current, resultado));
    consecutiveFailures = 0;
    reportConnectivity(navigator.onLine === false);
    notifyChange(record);
    if (unconfirmedChangeCount(record) > 0) scheduleSend(SEND_INTERVAL_MS);
  } catch {
    consecutiveFailures += 1;
    reportConnectivity(true);
    scheduleSend(Math.min(MAX_BACKOFF_MS, SEND_INTERVAL_MS * 2 ** (consecutiveFailures - 1)));
  } finally {
    sendInFlight = false;
  }
}

function scheduleSend(delayMs: number): void {
  clearTimeout(sendTimer);
  const effectiveDelayMs = Math.max(delayMs, lastSendMs + SEND_INTERVAL_MS - Date.now());
  sendTimer = setTimeout(() => void sendPendingBatch(), Math.max(0, effectiveDelayMs));
}

/** Called on sign-in, or when the site opens with a saved session. */
export async function startProgressSync(
  newSession: AccountSession,
  syncCallbacks: ProgressSyncCallbacks,
): Promise<void> {
  session = newSession;
  callbacks = syncCallbacks;
  recordInMemory = null;
  consecutiveFailures = 0;
  connectionFailing = false;
  lastWriteFailed = false;
  // The last known account state shows right away; the first time the download is awaited, so the screen is not
  // emptied while it arrives.
  const previousRecord = readLocalRecord(newSession.uid);
  if (previousRecord.descargado) notifyChange(previousRecord);
  if (await downloadAccountState()) scheduleSend(FIRST_SEND_DELAY_MS);
}

export function stopProgressSync(): void {
  clearTimeout(sendTimer);
  session = null;
  recordInMemory = null;
  changesWaitingForSession = null;
}

/** A saved session is still loading: changes made meanwhile are kept for the account. */
export function holdChangesUntilSession(): void {
  if (!session) changesWaitingForSession ??= new Map();
}

export const isSyncingWithAccount = (): boolean => session !== null;

/** The person stuck or removed a sticker. */
export async function recordStickerChangeForAccount(id: string, state: StickerState): Promise<void> {
  if (!session) {
    changesWaitingForSession?.set(id, state);
    return;
  }
  notifyChange(await updateRecord((current) => recordStickerChange(current, id, state)));
  scheduleSend(FIRST_SEND_DELAY_MS);
}

export async function chooseConflictState(id: string, state: StickerState): Promise<void> {
  if (!session) return;
  notifyChange(await updateRecord((current) => resolveConflict(current, id, state)));
  scheduleSend(FIRST_SEND_DELAY_MS);
}

export async function dismissAllConflicts(): Promise<void> {
  if (!session) return;
  notifyChange(await updateRecord(dismissConflicts));
  scheduleSend(FIRST_SEND_DELAY_MS);
}

/** Resets the account album ("reset if the epoch is E"). Returns whether it was done. */
export async function resetAccountAlbum(): Promise<boolean> {
  if (!session) return false;
  const epoch = (recordInMemory ?? readLocalRecord(session.uid)).epoca;
  try {
    // WIRE FORMAT: a reset request is `{ reiniciar: true, epoca }`.
    const response = await requestProgressApi('POST', { reiniciar: true, epoca: epoch });
    if (response.status === 409) return downloadAccountState('epoca');
    if (!response.ok) return false;
    return downloadAccountState();
  } catch {
    return false;
  }
}

export function installProgressSync(): void {
  document.addEventListener('visibilitychange', () => {
    if (!session) return;
    if (document.visibilityState === 'hidden') void sendPendingBatch({ pageHiding: true });
    else void downloadAccountState().then((downloaded) => downloaded && scheduleSend(FIRST_SEND_DELAY_MS));
  });
  addEventListener('online', () => {
    if (session) void downloadAccountState().then((downloaded) => downloaded && scheduleSend(0));
  });
  addEventListener('offline', () => {
    if (session) reportConnectivity(true);
  });
  // Another tab changed the record: show the same here.
  addEventListener('storage', (event) => {
    if (!session || event.key !== localRecordKey(session.uid)) return;
    const record = parseLocalSyncRecord(event.newValue, session.uid);
    if (record) {
      recordInMemory = record;
      notifyChange(record);
    }
  });
}

/** After deleting the account: its local record is forgotten and this browser can link to another account. */
export function forgetAccount(uid: string): void {
  stopProgressSync();
  try {
    localStorage.removeItem(localRecordKey(uid));
    if (localStorage.getItem(LINKED_ACCOUNT_KEY) === uid) localStorage.removeItem(LINKED_ACCOUNT_KEY);
  } catch {
    /* private mode */
  }
}
