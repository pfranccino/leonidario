// Account progress protocol (D-22), server side. Pure: no network, no Firestore and no clock of its own, so it can
// be tested with random sequences (tests/unit/progress-sync-protocol.test.ts). The /api/progreso route runs it
// inside a transaction; Firestore may retry that function, so it has no external effects.
//
// Every sticker stores one integer: revision * 2 + state (1 stuck, 0 removed). A sticker with no entry is removed
// at revision 0. Device clocks decide nothing: the revision decides.
//
// WIRE FORMAT: the property names of every interface below are stored in Firestore and sent over the network.
// They stay in Spanish on purpose; renaming one breaks saved progress and clients already loaded in a browser.

/** 1 = the sticker is stuck in the album, 0 = it is not. */
export type StickerState = 0 | 1;

export const MAX_DEVICES = 10;
/** Retired device keys remembered per epoch, so their retries are rejected instead of taken as new devices. */
export const MAX_RETIRED_DEVICES = 50;
export const MAX_OPERATIONS_PER_BATCH = 500;
const STICKER_ID_PATTERN = /^[A-Za-z0-9._-]{1,80}$/;
const DEVICE_KEY_PATTERN = /^[A-Za-z0-9_-]{16,40}$/;

export interface Operation {
  /** Sticker id. */
  id: string;
  /** Desired state. */
  estado: StickerState;
  /** Revision of the sticker the device knew when it made the change. */
  base: number;
}

export interface Batch {
  /** Album epoch: it goes up every time the album is reset. */
  epoca: number;
  /** Random device key, created by the browser. */
  disp: string;
  /** 1 on the device's first batch, +1 on each following batch. */
  seq: number;
  ops: Operation[];
}

export type OperationResult =
  /** `ok`: applied; `igual`: the server already had that state. */
  | { id: string; r: 'ok' | 'igual'; rev: number }
  /** The sticker changed on another device: the server keeps its state and the person decides. */
  | { id: string; r: 'conflicto'; rev: number; estado: StickerState };

export interface BatchResult {
  epoca: number;
  seq: number;
  ops: OperationResult[];
}

export interface DeviceEntry {
  /** Last processed sequence number. */
  seq: number;
  /** Result of the last processed batch: a retry receives exactly this response. */
  res: BatchResult;
  /** Milliseconds of the last sync, to retire the device that has been away the longest. */
  visto: number;
}

export interface ProgressDocument {
  /** Format version. */
  v: 1;
  epoca: number;
  /** Encoded state per sticker id (see `encodeEntry`). */
  e: Record<string, number>;
  /** Known devices by key. */
  disp: Record<string, DeviceEntry>;
  /**
   * Keys retired in this epoch, with their last sequence. A retry from a retired key is rejected: if it were taken as
   * a new device, its first batch would be evaluated again and could get a different response.
   */
  retirados?: Record<string, number>;
  /** Account deletion barrier: while set, no progress transaction writes. */
  borrando?: true;
}

export type Rejection =
  /** The request body is not a valid batch. */
  | 'formato'
  /** The account is being deleted. */
  | 'borrando'
  /** The device works with an epoch older than the last reset: it must download the state. */
  | 'epoca'
  /** The server does not know the device and the batch is not its first: it was retired. It must download. */
  | 'retirado'
  /** Sequence number already passed or with a gap. */
  | 'secuencia';

export type ApplyBatchOutcome =
  { ok: true; document: ProgressDocument; result: BatchResult; changed: boolean } | { ok: false; rejection: Rejection };

export type ApplyResetOutcome =
  { ok: true; document: ProgressDocument; changed: boolean } | { ok: false; rejection: Rejection };

export const emptyProgressDocument = (): ProgressDocument => ({ v: 1, epoca: 0, e: {}, disp: {} });

export const revisionOf = (encodedEntry: number | undefined): number => (encodedEntry ?? 0) >> 1;
export const stateOf = (encodedEntry: number | undefined): StickerState => ((encodedEntry ?? 0) & 1) as StickerState;
export const encodeEntry = (revision: number, state: StickerState): number => revision * 2 + state;

const isSafeIntegerAtLeast = (value: unknown, minimum = 0): value is number =>
  Number.isSafeInteger(value) && (value as number) >= minimum;

/** Validates what comes from the browser. Returns the clean batch or null. */
export function parseBatch(input: unknown): Batch | null {
  if (typeof input !== 'object' || input === null) return null;
  const { epoca, disp, seq, ops } = input as Record<string, unknown>;
  if (!isSafeIntegerAtLeast(epoca) || !isSafeIntegerAtLeast(seq, 1)) return null;
  if (typeof disp !== 'string' || !DEVICE_KEY_PATTERN.test(disp)) return null;
  if (!Array.isArray(ops) || ops.length === 0 || ops.length > MAX_OPERATIONS_PER_BATCH) return null;
  const seenIds = new Set<string>();
  const cleanOperations: Operation[] = [];
  for (const rawOperation of ops) {
    if (typeof rawOperation !== 'object' || rawOperation === null) return null;
    const { id, estado, base } = rawOperation as Record<string, unknown>;
    if (typeof id !== 'string' || !STICKER_ID_PATTERN.test(id) || seenIds.has(id)) return null;
    if ((estado !== 0 && estado !== 1) || !isSafeIntegerAtLeast(base)) return null;
    seenIds.add(id);
    cleanOperations.push({ id, estado, base });
  }
  return { epoca, disp, seq, ops: cleanOperations };
}

function copyDocument(document: ProgressDocument): ProgressDocument {
  return { ...document, e: { ...document.e }, disp: { ...document.disp }, retirados: { ...document.retirados } };
}

/** Retires extra devices, starting with the one that has gone longest without syncing, and remembers their keys. */
function retireExcessDevices(document: ProgressDocument, deviceKeyToKeep: string): void {
  const devices = document.disp;
  const deviceKeys = Object.keys(devices);
  if (deviceKeys.length <= MAX_DEVICES) return;
  const oldestFirst = deviceKeys
    .filter((key) => key !== deviceKeyToKeep)
    .sort((keyA, keyB) => (devices[keyA]?.visto ?? 0) - (devices[keyB]?.visto ?? 0));
  const retiredDevices = (document.retirados ??= {});
  for (const key of oldestFirst.slice(0, deviceKeys.length - MAX_DEVICES)) {
    retiredDevices[key] = devices[key]?.seq ?? 0;
    delete devices[key];
  }
  // The latest ones are remembered: the oldest are forgotten first (insertion order).
  const excessCount = Object.keys(retiredDevices).length - MAX_RETIRED_DEVICES;
  for (const key of Object.keys(retiredDevices).slice(0, Math.max(0, excessCount))) delete retiredDevices[key];
}

/**
 * Applies a batch. `changed` says whether the document must be written: a retry of an already processed batch does
 * not write. An operation whose state already matches the server's is confirmed without raising the revision.
 */
export function applyBatch(current: ProgressDocument | null, batch: Batch, nowMs: number): ApplyBatchOutcome {
  const document = current ?? emptyProgressDocument();
  if (document.borrando) return { ok: false, rejection: 'borrando' };
  if (batch.epoca !== document.epoca) return { ok: false, rejection: 'epoca' };
  const knownDevice = document.disp[batch.disp];
  if (knownDevice) {
    if (batch.seq === knownDevice.seq) return { ok: true, document, result: knownDevice.res, changed: false };
    if (batch.seq !== knownDevice.seq + 1) return { ok: false, rejection: 'secuencia' };
  } else if (batch.seq !== 1 || document.retirados?.[batch.disp] !== undefined) {
    return { ok: false, rejection: 'retirado' };
  }

  const updated = copyDocument(document);
  const operationResults: OperationResult[] = batch.ops.map((operation) => {
    const encodedEntry = updated.e[operation.id];
    const revision = revisionOf(encodedEntry);
    const serverState = stateOf(encodedEntry);
    if (operation.estado === serverState) return { id: operation.id, r: 'igual', rev: revision };
    if (operation.base === revision) {
      updated.e[operation.id] = encodeEntry(revision + 1, operation.estado);
      return { id: operation.id, r: 'ok', rev: revision + 1 };
    }
    return { id: operation.id, r: 'conflicto', rev: revision, estado: serverState };
  });
  const result: BatchResult = { epoca: updated.epoca, seq: batch.seq, ops: operationResults };
  updated.disp[batch.disp] = { seq: batch.seq, res: result, visto: nowMs };
  retireExcessDevices(updated, batch.disp);
  return { ok: true, document: updated, result, changed: true };
}

/**
 * "Reset if the epoch is E": empties the album and raises the epoch only once. Repeating it with an epoch already
 * passed does nothing. Devices are forgotten: anything pending from the previous epoch is not applied.
 */
export function applyReset(current: ProgressDocument | null, epoch: number): ApplyResetOutcome {
  const document = current ?? emptyProgressDocument();
  if (document.borrando) return { ok: false, rejection: 'borrando' };
  if (epoch < document.epoca) return { ok: true, document, changed: false };
  if (epoch > document.epoca) return { ok: false, rejection: 'epoca' };
  return { ok: true, document: { v: 1, epoca: document.epoca + 1, e: {}, disp: {}, retirados: {} }, changed: true };
}

/** What the browser downloads: the epoch and the states. Never the data of other devices. */
export const publicView = (document: ProgressDocument | null): { epoca: number; e: Record<string, number> } => ({
  epoca: document?.epoca ?? 0,
  e: document?.e ?? {},
});
