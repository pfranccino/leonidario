// Account progress protocol (D-22), browser side. Pure: it receives and returns the local record, which is saved
// whole in a single write (state, pending changes, sent batch and conflicts together), so closing the tab never
// leaves a response half applied. Network and cross-tab locking live in src/viewer/sync/progress-sync.ts.
//
// STORAGE FORMAT: `LocalSyncRecord` and `Conflict` are saved in localStorage. Their property names stay in Spanish
// on purpose; renaming one would discard every record already saved in a browser.
import {
  encodeEntry,
  MAX_OPERATIONS_PER_BATCH,
  revisionOf,
  stateOf,
  type Batch,
  type BatchResult,
  type Rejection,
  type StickerState,
} from './sync-protocol';

export interface Conflict {
  /** What this device wanted. */
  pedido: StickerState;
  /** What the account has, and its revision: the choice is sent on top of that revision. */
  servidor: StickerState;
  rev: number;
  /** When the conflict comes from merging an old id (alias, D-18) into the current one: the old id and its revision. */
  alias?: { id: string; rev: number };
}

export interface PendingChange {
  /** Desired final state. */
  estado: StickerState;
  /** Revision known when the change was made. */
  base: number;
}

export interface LocalSyncRecord {
  /** Format version. */
  v: 1;
  uid: string;
  /** Album epoch. */
  epoca: number;
  /** This device's key. */
  disp: string;
  /** Sequence of the last batch built. */
  seq: number;
  /** Last known account state (encoded entries). */
  servidor: Record<string, number>;
  /** One unsent change per sticker. */
  pend: Record<string, PendingChange>;
  /** Batch sent without a response yet. Its content and sequence are fixed until confirmed. */
  enviado: Batch | null;
  /** Changes made to a sticker that travels in the sent batch: they wait for its confirmation. */
  espera: Record<string, StickerState>;
  conflictos: Record<string, Conflict>;
  /** The account state has been downloaded at least once in this epoch. */
  descargado: boolean;
}

export interface AccountSnapshot {
  epoca: number;
  e: Record<string, number>;
}

export function createLocalSyncRecord(uid: string, deviceKey: string): LocalSyncRecord {
  return {
    v: 1,
    uid,
    epoca: 0,
    disp: deviceKey,
    seq: 0,
    servidor: {},
    pend: {},
    enviado: null,
    espera: {},
    conflictos: {},
    descargado: false,
  };
}

const cloneRecord = (record: LocalSyncRecord): LocalSyncRecord => structuredClone(record);

/** What the person sees: the account, with their own changes on top. In a conflict the account state is shown. */
export function visibleStates(record: LocalSyncRecord): Map<string, StickerState> {
  const states = new Map<string, StickerState>();
  for (const [id, encodedEntry] of Object.entries(record.servidor)) states.set(id, stateOf(encodedEntry));
  for (const operation of record.enviado?.ops ?? []) states.set(operation.id, operation.estado);
  for (const [id, waitingState] of Object.entries(record.espera)) states.set(id, waitingState);
  for (const [id, pendingChange] of Object.entries(record.pend)) states.set(id, pendingChange.estado);
  return states;
}

export const stuckStickerIds = (record: LocalSyncRecord): string[] =>
  [...visibleStates(record)].filter(([, state]) => state === 1).map(([id]) => id);

/** Changes the server has not confirmed yet. */
export const unconfirmedChangeCount = (record: LocalSyncRecord): number =>
  new Set([
    ...Object.keys(record.pend),
    ...Object.keys(record.espera),
    ...(record.enviado?.ops.map((operation) => operation.id) ?? []),
  ]).size;

function setPendingChange(record: LocalSyncRecord, id: string, state: StickerState, baseRevision: number): void {
  const previousChange = record.pend[id];
  const finalBase = previousChange ? previousChange.base : baseRevision;
  // Going back to the account state on the same revision is not a change.
  const matchesAccount = state === stateOf(record.servidor[id]) && finalBase === revisionOf(record.servidor[id]);
  if (matchesAccount) delete record.pend[id];
  else record.pend[id] = { estado: state, base: finalBase };
}

/** The person stuck or removed a sticker. If there was a conflict on that sticker, their action resolves it. */
export function recordStickerChange(source: LocalSyncRecord, id: string, state: StickerState): LocalSyncRecord {
  const record = cloneRecord(source);
  if (record.conflictos[id]) return resolveConflict(record, id, state);
  const sentOperation = record.enviado?.ops.find((operation) => operation.id === id);
  if (sentOperation) {
    if (state === sentOperation.estado) delete record.espera[id];
    else record.espera[id] = state;
    return record;
  }
  setPendingChange(record, id, state, revisionOf(record.servidor[id]));
  return record;
}

/** The person's answer to a conflict: it is sent as a normal change on top of the account revision. */
export function resolveConflict(source: LocalSyncRecord, id: string, state: StickerState): LocalSyncRecord {
  const record = cloneRecord(source);
  const conflict = record.conflictos[id];
  if (!conflict) return record;
  delete record.conflictos[id];
  delete record.pend[id];
  if (state !== conflict.servidor) record.pend[id] = { estado: state, base: conflict.rev };
  if (conflict.alias) record.pend[conflict.alias.id] = { estado: 0, base: conflict.alias.rev };
  return record;
}

/** Closing the notice without answering keeps what the account has. An alias is cleared so it is not asked again. */
export function dismissConflicts(source: LocalSyncRecord): LocalSyncRecord {
  const record = cloneRecord(source);
  for (const conflict of Object.values(record.conflictos)) {
    if (conflict.alias) record.pend[conflict.alias.id] = { estado: 0, base: conflict.alias.rev };
  }
  record.conflictos = {};
  return record;
}

/** The batch to send: the one already sent (a retry goes out identical) or a new one with the pending changes. */
export function buildNextBatch(source: LocalSyncRecord): { record: LocalSyncRecord; batch: Batch | null } {
  if (source.enviado) return { record: source, batch: source.enviado };
  const pendingIds = Object.keys(source.pend);
  if (pendingIds.length === 0 || !source.descargado) return { record: source, batch: null };
  const record = cloneRecord(source);
  const idsInBatch = pendingIds.slice(0, MAX_OPERATIONS_PER_BATCH);
  record.seq += 1;
  record.enviado = {
    epoca: record.epoca,
    disp: record.disp,
    seq: record.seq,
    ops: idsInBatch.map((id) => ({ id, estado: record.pend[id]?.estado ?? 0, base: record.pend[id]?.base ?? 0 })),
  };
  for (const id of idsInBatch) delete record.pend[id];
  return { record, batch: record.enviado };
}

/**
 * Server response to the sent batch. A change that was waiting behind it takes as its base the revision its own
 * operation confirmed, and goes through the server comparison again.
 */
export function applyBatchResult(source: LocalSyncRecord, result: BatchResult): LocalSyncRecord {
  const sentBatch = source.enviado;
  if (!sentBatch || sentBatch.seq !== result.seq || sentBatch.epoca !== result.epoca) return source;
  const record = cloneRecord(source);
  const sentOperations = record.enviado?.ops ?? [];
  for (const operationResult of result.ops) {
    const ownOperation = sentOperations.find((operation) => operation.id === operationResult.id);
    if (!ownOperation) continue;
    const laterState = record.espera[operationResult.id];
    delete record.espera[operationResult.id];
    if (operationResult.r === 'conflicto') {
      record.servidor[operationResult.id] = encodeEntry(operationResult.rev, operationResult.estado);
      const requestedState = laterState ?? ownOperation.estado;
      if (requestedState !== operationResult.estado) {
        record.conflictos[operationResult.id] = {
          pedido: requestedState,
          servidor: operationResult.estado,
          rev: operationResult.rev,
        };
      }
    } else {
      record.servidor[operationResult.id] = encodeEntry(operationResult.rev, ownOperation.estado);
      if (laterState !== undefined && laterState !== ownOperation.estado) {
        record.pend[operationResult.id] = { estado: laterState, base: operationResult.rev };
      }
    }
  }
  // Whatever stayed waiting without a result goes back to pending with the known revision.
  for (const [id, waitingState] of Object.entries(record.espera)) {
    setPendingChange(record, id, waitingState, revisionOf(record.servidor[id]));
  }
  record.espera = {};
  record.enviado = null;
  return record;
}

/**
 * Downloaded account state (GET /api/progreso).
 * - New epoch (another device reset the album): everything pending from the previous epoch is discarded.
 * - Retired device or broken sequence: unconfirmed changes that differ from the account are asked about.
 * In both cases the device registers again with a new key.
 */
export function applyAccountSnapshot(
  source: LocalSyncRecord,
  account: AccountSnapshot,
  options: { rejection?: Rejection | undefined; createDeviceKey: () => string },
): LocalSyncRecord {
  const record = cloneRecord(source);
  if (account.epoca !== record.epoca) {
    return {
      ...createLocalSyncRecord(record.uid, options.createDeviceKey()),
      epoca: account.epoca,
      servidor: { ...account.e },
      descargado: true,
    };
  }
  record.servidor = { ...account.e };
  record.descargado = true;
  if (options.rejection === 'retirado' || options.rejection === 'secuencia') {
    const desiredStates = new Map<string, StickerState>();
    for (const operation of record.enviado?.ops ?? []) desiredStates.set(operation.id, operation.estado);
    for (const [id, waitingState] of Object.entries(record.espera)) desiredStates.set(id, waitingState);
    for (const [id, pendingChange] of Object.entries(record.pend)) desiredStates.set(id, pendingChange.estado);
    for (const [id, requestedState] of desiredStates) {
      const encodedEntry = record.servidor[id];
      if (requestedState !== stateOf(encodedEntry)) {
        record.conflictos[id] = {
          pedido: requestedState,
          servidor: stateOf(encodedEntry),
          rev: revisionOf(encodedEntry),
        };
      }
    }
    record.pend = {};
    record.espera = {};
    record.enviado = null;
    record.disp = options.createDeviceKey();
    record.seq = 0;
  }
  // A conflict the account already resolved (another device chose the same) is no longer asked.
  for (const [id, conflict] of Object.entries(record.conflictos)) {
    if (conflict.alias) continue;
    const encodedEntry = record.servidor[id];
    if (stateOf(encodedEntry) === conflict.pedido) delete record.conflictos[id];
    else record.conflictos[id] = { ...conflict, servidor: stateOf(encodedEntry), rev: revisionOf(encodedEntry) };
  }
  return record;
}

/**
 * First upload of the progress that was already in the browser. It only adds stuck stickers where the account has
 * no state: an absence is not a removal. It does not repopulate an album that was reset (epoch greater than 0).
 */
export function importBrowserProgress(source: LocalSyncRecord, stuckIds: Iterable<string>): LocalSyncRecord {
  if (source.epoca > 0 || !source.descargado) return source;
  const record = cloneRecord(source);
  for (const id of stuckIds) {
    if (record.servidor[id] !== undefined || record.pend[id] || record.conflictos[id]) continue;
    record.pend[id] = { estado: 1, base: 0 };
  }
  return record;
}

/**
 * Old ids (D-18 aliases) the account has stuck. They move to the current id with normal changes, in the same batch
 * that clears the old one, so a lost response never makes an option disappear. If the current id was removed on
 * purpose, the person is asked.
 */
export function migrateAliasedIds(source: LocalSyncRecord, currentIdByOldId: Record<string, string>): LocalSyncRecord {
  const record = cloneRecord(source);
  const statesBefore = visibleStates(record);
  for (const [oldId, oldEntry] of Object.entries(record.servidor)) {
    const currentId = Object.hasOwn(currentIdByOldId, oldId) ? currentIdByOldId[oldId] : undefined;
    if (!currentId || currentId === oldId || stateOf(oldEntry) !== 1) continue;
    const oldIdIsBusy =
      record.pend[oldId] ||
      record.enviado?.ops.some((operation) => operation.id === oldId) ||
      record.conflictos[currentId];
    if (oldIdIsBusy) continue;
    const clearOldId: PendingChange = { estado: 0, base: revisionOf(oldEntry) };
    const currentEntry = record.servidor[currentId];
    if (statesBefore.get(currentId) === 1) {
      record.pend[oldId] = clearOldId;
    } else if (revisionOf(currentEntry) === 0 && !record.pend[currentId]) {
      record.pend[currentId] = { estado: 1, base: 0 };
      record.pend[oldId] = clearOldId;
    } else {
      record.conflictos[currentId] = {
        pedido: 1,
        servidor: stateOf(currentEntry),
        rev: revisionOf(currentEntry),
        alias: { id: oldId, rev: revisionOf(oldEntry) },
      };
    }
  }
  return record;
}

/** Reads the saved record. An unreadable one, or one from another account, is not used. */
export function parseLocalSyncRecord(savedText: string | null, uid: string): LocalSyncRecord | null {
  if (!savedText) return null;
  try {
    const record = JSON.parse(savedText) as LocalSyncRecord;
    const isValid =
      record?.v === 1 && record.uid === uid && typeof record.disp === 'string' && typeof record.servidor === 'object';
    return isValid ? record : null;
  } catch {
    return null;
  }
}
