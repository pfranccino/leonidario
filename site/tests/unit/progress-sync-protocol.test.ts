import { describe, expect, it } from 'vitest';
import {
  applyAccountSnapshot,
  applyBatchResult,
  buildNextBatch,
  createLocalSyncRecord,
  dismissConflicts,
  importBrowserProgress,
  migrateAliasedIds,
  recordStickerChange,
  resolveConflict,
  unconfirmedChangeCount,
  visibleStates,
  type LocalSyncRecord,
} from '../../src/domain/progress/local-sync-record';
import {
  applyBatch,
  applyReset,
  encodeEntry,
  parseBatch,
  publicView,
  revisionOf,
  stateOf,
  type Batch,
  type BatchResult,
  type ProgressDocument,
  type Rejection,
  type StickerState,
} from '../../src/domain/progress/sync-protocol';

/** An in-memory server with the same logic as the /api/progreso transaction. */
class FakeServer {
  document: ProgressDocument | null = null;
  clock = 0;
  send(batch: Batch): { result: BatchResult } | { rejection: Rejection } {
    const outcome = applyBatch(this.document, batch, ++this.clock);
    if (!outcome.ok) return { rejection: outcome.rejection };
    if (outcome.changed) this.document = outcome.document;
    return { result: outcome.result };
  }
  view() {
    return publicView(this.document);
  }
}

let deviceKeyCounter = 0;
const createDeviceKey = () => `dispositivo-${String(++deviceKeyCounter).padStart(8, '0')}`;

/** A phone: its local record and its connection to the server. */
class FakePhone {
  record: LocalSyncRecord;
  constructor(public server: FakeServer) {
    this.record = createLocalSyncRecord('uid-1', createDeviceKey());
  }
  download(rejection?: Rejection) {
    this.record = applyAccountSnapshot(this.record, this.server.view(), { rejection, createDeviceKey });
  }
  mark(id: string, state: StickerState) {
    this.record = recordStickerChange(this.record, id, state);
  }
  /** Sends; with `loseResponse`, the server processes the batch but the response never arrives. */
  send({ loseResponse = false } = {}): BatchResult | Rejection | null {
    const { record, batch } = buildNextBatch(this.record);
    this.record = record;
    if (!batch) return null;
    const response = this.server.send(batch);
    if ('rejection' in response) {
      this.download(response.rejection);
      return response.rejection;
    }
    if (!loseResponse) this.record = applyBatchResult(this.record, response.result);
    return response.result;
  }
  visibleState(id: string) {
    return visibleStates(this.record).get(id) ?? 0;
  }
}

const accountStateOf = (server: FakeServer, id: string) => stateOf(server.document?.e[id]);

describe('parseBatch', () => {
  const validBatch = { epoca: 0, disp: 'abcdefghijklmnop', seq: 1, ops: [{ id: 'a-1', estado: 1, base: 0 }] };
  it('accepts a well-formed batch', () => expect(parseBatch(validBatch)).toEqual(validBatch));
  it.each([
    ['repeated ids', { ...validBatch, ops: [validBatch.ops[0], validBatch.ops[0]] }],
    ['an invalid state', { ...validBatch, ops: [{ id: 'a', estado: 2, base: 0 }] }],
    ['a negative base', { ...validBatch, ops: [{ id: 'a', estado: 1, base: -1 }] }],
    ['an id with odd characters', { ...validBatch, ops: [{ id: '../x', estado: 1, base: 0 }] }],
    ['a short device key', { ...validBatch, disp: 'x' }],
    ['sequence 0', { ...validBatch, seq: 0 }],
    ['no operations', { ...validBatch, ops: [] }],
    [
      'too many operations',
      { ...validBatch, ops: Array.from({ length: 501 }, (_, index) => ({ id: `p${index}`, estado: 1, base: 0 })) },
    ],
  ])('rejects %s', (_description, input) => expect(parseBatch(input)).toBeNull());
});

describe('protocol: cases agreed in round 03', () => {
  it('real conflict between two phones: the account keeps its state, the person is asked and the choice applies', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    const phoneB = new FakePhone(server);
    phoneA.download();
    phoneA.mark('x', 1);
    phoneA.send();
    phoneB.download(); // both know 'x' is stuck (revision 1)
    phoneA.mark('x', 0);
    phoneA.send();
    phoneA.mark('x', 1);
    phoneA.send(); // A removed it and stuck it again: revision 3
    phoneB.mark('x', 0); // B, without seeing that, removes it on top of revision 1
    phoneB.send();
    expect(accountStateOf(server, 'x')).toBe(1); // the account keeps its state
    expect(phoneB.record.conflictos['x']).toMatchObject({ pedido: 0, servidor: 1, rev: 3 });
    expect(phoneB.visibleState('x')).toBe(1); // until the person answers, the account state shows
    phoneB.record = resolveConflict(phoneB.record, 'x', 0);
    phoneB.send();
    expect(accountStateOf(server, 'x')).toBe(0);
    expect(phoneB.record.conflictos).toEqual({});
    expect(revisionOf(server.document?.e['x'])).toBe(4);
  });

  it('lost response, change from another phone and retry: the retry has no new effect', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    const phoneB = new FakePhone(server);
    phoneA.download();
    phoneB.download();
    phoneA.mark('x', 1);
    const firstResponse = phoneA.send({ loseResponse: true });
    phoneB.download();
    phoneB.mark('x', 0);
    phoneB.send();
    const retryResponse = phoneA.send();
    expect(retryResponse).toEqual(firstResponse);
    expect(accountStateOf(server, 'x')).toBe(0); // B's change stays
    expect(revisionOf(server.document?.e['x'])).toBe(2);
  });

  it('a change behind the sent batch uses the confirmed revision and goes through the comparison again', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    const phoneB = new FakePhone(server);
    phoneA.download();
    phoneB.download();
    phoneA.mark('x', 1);
    const { record, batch } = buildNextBatch(phoneA.record);
    phoneA.record = record;
    phoneA.mark('x', 0); // waits behind the sent batch
    const response = server.send(batch as Batch);
    // B changes the sticker before A gets the response
    phoneB.download();
    phoneB.mark('x', 0);
    phoneB.send();
    if ('result' in response) phoneA.record = applyBatchResult(phoneA.record, response.result);
    expect(phoneA.record.pend['x']).toEqual({ estado: 0, base: 1 });
    phoneA.send();
    // B already removed it: the requested state matches, it is confirmed without a conflict
    expect(phoneA.record.conflictos).toEqual({});
    expect(accountStateOf(server, 'x')).toBe(0);
  });

  it('a tab closed with the batch sent: another tab resends it unchanged and the notice is not lost', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    const phoneB = new FakePhone(server);
    phoneA.download();
    phoneB.download();
    phoneB.mark('x', 1);
    phoneB.send();
    phoneA.mark('x', 1);
    phoneA.mark('y', 1);
    phoneA.send({ loseResponse: true });
    // Another tab on the same phone reads the same saved record and resends.
    const otherTab = new FakePhone(server);
    otherTab.record = structuredClone(phoneA.record);
    otherTab.send();
    expect(otherTab.record.enviado).toBeNull();
    expect(accountStateOf(server, 'y')).toBe(1);
    expect(revisionOf(server.document?.e['x'])).toBe(1); // 'x' matched: confirmed without raising the revision
  });

  it('a retired device that comes back with pending changes: rejected, downloads and asks about what differs', () => {
    const server = new FakeServer();
    const oldPhone = new FakePhone(server);
    oldPhone.download();
    oldPhone.mark('x', 1);
    oldPhone.send();
    const otherPhones = Array.from({ length: 10 }, () => new FakePhone(server));
    for (const phone of otherPhones) {
      phone.download();
      phone.mark(`p-${phone.record.disp}`, 1);
      phone.send();
    }
    expect(Object.keys(server.document?.disp ?? {})).not.toContain(oldPhone.record.disp);
    oldPhone.mark('x', 0); // wants to remove it
    oldPhone.mark('z', 1); // and stick another one
    oldPhone.mark('w', 1);
    otherPhones[0]?.mark('w', 1); // another phone already stuck 'w': it matches, it is not asked
    otherPhones[0]?.send();
    const keyBefore = oldPhone.record.disp;
    expect(oldPhone.send()).toBe('retirado');
    expect(oldPhone.record.disp).not.toBe(keyBefore);
    expect(Object.keys(oldPhone.record.conflictos).sort()).toEqual(['x', 'z']);
    expect(unconfirmedChangeCount(oldPhone.record)).toBe(0); // nothing is applied silently
    oldPhone.record = resolveConflict(oldPhone.record, 'z', 1);
    oldPhone.record = resolveConflict(oldPhone.record, 'x', 0);
    oldPhone.send();
    expect(accountStateOf(server, 'z')).toBe(1);
    expect(accountStateOf(server, 'x')).toBe(0);
  });

  it('reset: repeating it does not raise the epoch twice, old batches are rejected and the phone drops only old work', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    const phoneB = new FakePhone(server);
    phoneA.download();
    phoneB.download();
    phoneA.mark('x', 1);
    phoneA.send();
    phoneB.mark('y', 1); // pending from epoch 0, not sent
    const firstReset = applyReset(server.document, 0);
    if (firstReset.ok) server.document = firstReset.document;
    const secondReset = applyReset(server.document, 0);
    expect(secondReset.ok && secondReset.changed).toBe(false);
    expect(server.document?.epoca).toBe(1);
    expect(phoneB.send()).toBe('epoca');
    expect(phoneB.record.epoca).toBe(1);
    expect(unconfirmedChangeCount(phoneB.record)).toBe(0);
    expect(visibleStates(phoneB.record).size).toBe(0);
    phoneB.mark('w', 1); // a change in the new epoch is sent
    phoneB.send();
    expect(accountStateOf(server, 'w')).toBe(1);
  });

  it('first upload: only stuck stickers where the account has no state, and never onto a reset album', () => {
    const server = new FakeServer();
    const phoneB = new FakePhone(server);
    phoneB.download();
    phoneB.mark('removed-on-b', 1);
    phoneB.send();
    phoneB.mark('removed-on-b', 0);
    phoneB.send();
    const phoneA = new FakePhone(server);
    phoneA.download();
    phoneA.record = importBrowserProgress(phoneA.record, ['new', 'removed-on-b']);
    phoneA.send();
    expect(accountStateOf(server, 'new')).toBe(1);
    expect(accountStateOf(server, 'removed-on-b')).toBe(0); // an absence is not a removal, but a removal counts

    const reset = applyReset(server.document, server.document?.epoca ?? 0);
    if (reset.ok) server.document = reset.document;
    const phoneC = new FakePhone(server);
    phoneC.download();
    phoneC.record = importBrowserProgress(phoneC.record, ['old']);
    expect(unconfirmedChangeCount(phoneC.record)).toBe(0);
  });

  it('alias with opposite states and equal revisions: lost response, reload and choice end in a single sticker', () => {
    const server = new FakeServer();
    // The account has 'old' stuck and 'new' removed, both at revision 3. The import merges 'old' into 'new'.
    server.document = { v: 1, epoca: 0, e: { old: encodeEntry(3, 1), new: encodeEntry(3, 0) }, disp: {} };
    const currentIdByOldId = { old: 'new' };
    const phone = new FakePhone(server);
    phone.download();
    phone.record = migrateAliasedIds(phone.record, currentIdByOldId);
    expect(phone.record.conflictos['new']).toMatchObject({ pedido: 1, servidor: 0, alias: { id: 'old' } });
    expect(unconfirmedChangeCount(phone.record)).toBe(0); // nothing is sent until the person chooses
    // Reload: the saved record keeps the question and does not duplicate it.
    phone.download();
    phone.record = migrateAliasedIds(phone.record, currentIdByOldId);
    expect(Object.keys(phone.record.conflictos)).toEqual(['new']);
    phone.record = resolveConflict(phone.record, 'new', 1);
    phone.send({ loseResponse: true });
    // The response was lost: reload and retry; no option disappears and nothing is asked again.
    phone.download();
    phone.record = migrateAliasedIds(phone.record, currentIdByOldId);
    expect(phone.record.conflictos).toEqual({});
    phone.send();
    phone.download();
    phone.record = migrateAliasedIds(phone.record, currentIdByOldId);
    expect(accountStateOf(server, 'new')).toBe(1);
    expect(accountStateOf(server, 'old')).toBe(0);
    expect(phone.record.conflictos).toEqual({});
    expect(unconfirmedChangeCount(phone.record)).toBe(0);
  });

  it('closing an alias notice keeps the account and does not ask again', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    phoneA.download();
    phoneA.mark('old', 1);
    phoneA.mark('new', 1);
    phoneA.send();
    phoneA.mark('new', 0);
    phoneA.send();
    const phone = new FakePhone(server);
    phone.download();
    phone.record = dismissConflicts(migrateAliasedIds(phone.record, { old: 'new' }));
    phone.send();
    phone.download();
    phone.record = migrateAliasedIds(phone.record, { old: 'new' });
    expect(phone.record.conflictos).toEqual({});
    expect([accountStateOf(server, 'old'), accountStateOf(server, 'new')]).toEqual([0, 0]);
  });

  it('a requested state equal to the account state is confirmed without raising the revision', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    const phoneB = new FakePhone(server);
    phoneA.download();
    phoneB.download();
    phoneA.mark('x', 1);
    phoneA.send();
    phoneB.mark('x', 1);
    phoneB.send();
    expect(revisionOf(server.document?.e['x'])).toBe(1);
  });

  it('a retry of the first batch of an already retired device is rejected instead of evaluated again', () => {
    const server = new FakeServer();
    const phoneA = new FakePhone(server);
    phoneA.download();
    phoneA.mark('x', 1);
    phoneA.send({ loseResponse: true }); // applied, but the response is lost
    for (let phoneIndex = 0; phoneIndex < 10; phoneIndex++) {
      const phone = new FakePhone(server);
      phone.download();
      phone.mark(`p${phoneIndex}`, 1);
      phone.send();
    }
    expect(server.document?.retirados?.[phoneA.record.disp]).toBe(1);
    expect(phoneA.send()).toBe('retirado');
    expect(phoneA.record.conflictos).toEqual({}); // 'x' is already stuck in the account: nothing to ask
    expect(revisionOf(server.document?.e['x'])).toBe(1);
  });

  it('an account being deleted accepts neither batches nor resets', () => {
    const document: ProgressDocument = { v: 1, epoca: 0, e: {}, disp: {}, borrando: true };
    const batch: Batch = { epoca: 0, disp: 'abcdefghijklmnop', seq: 1, ops: [{ id: 'x', estado: 1, base: 0 }] };
    expect(applyBatch(document, batch, 1)).toEqual({ ok: false, rejection: 'borrando' });
    expect(applyReset(document, 0)).toEqual({ ok: false, rejection: 'borrando' });
  });
});

/** Deterministic pseudo-random generator (linear congruential), so a failing seed can be replayed. */
function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

// Random sequences with several phones, network cuts, retries, downloads, conflicts and resets.
describe('protocol: properties with random sequences', () => {
  // Every third seed uses 12 phones and no resets (which forget devices): it goes past the 10-device maximum and
  // exercises retirement.
  it.each(Array.from({ length: 60 }, (_, index) => index + 1))('seed %i', (seed) => {
    const random = createRandom(seed);
    const pickOne = <Item>(items: Item[]): Item => items[Math.floor(random() * items.length)] as Item;
    const server = new FakeServer();
    const phones = Array.from({ length: seed % 3 === 0 ? 12 : 3 }, () => new FakePhone(server));
    let retiredRejectionCount = 0;
    const stickerIds = ['a', 'b', 'c', 'd'];
    // How many 'ok' operations the server applied per sticker in the current epoch: the revision must match.
    let appliedCountById = new Map<string, number>();
    let lastAppliedStateById = new Map<string, StickerState>();
    const resultsByBatchKey = new Map<string, BatchResult>();
    const recordResult = (batch: Batch, result: BatchResult) => {
      const batchKey = `${batch.epoca}|${batch.disp}|${batch.seq}`;
      const previousResult = resultsByBatchKey.get(batchKey);
      if (previousResult) {
        expect(result).toEqual(previousResult); // a retry receives exactly the same
        return;
      }
      resultsByBatchKey.set(batchKey, result);
      for (const operationResult of result.ops) {
        if (operationResult.r !== 'ok') continue;
        appliedCountById.set(operationResult.id, (appliedCountById.get(operationResult.id) ?? 0) + 1);
        const sentState = batch.ops.find((operation) => operation.id === operationResult.id)?.estado ?? 0;
        lastAppliedStateById.set(operationResult.id, sentState);
      }
    };
    const sendFrom = (phone: FakePhone, loseResponse: boolean) => {
      const { record, batch } = buildNextBatch(phone.record);
      phone.record = record;
      if (!batch) return;
      const response = server.send(batch);
      if ('rejection' in response) {
        if (response.rejection === 'retirado') retiredRejectionCount += 1;
        phone.download(response.rejection);
        return;
      }
      recordResult(batch, response.result);
      if (!loseResponse) phone.record = applyBatchResult(phone.record, response.result);
    };
    for (const phone of phones) phone.download();

    const stepCount = phones.length > 10 ? 1500 : 250;
    for (let step = 0; step < stepCount; step++) {
      const phone = pickOne(phones);
      const roll = random();
      if (roll < 0.45) phone.mark(pickOne(stickerIds), random() < 0.5 ? 0 : 1);
      else if (roll < 0.75) sendFrom(phone, random() < 0.3);
      else if (roll < 0.87) phone.download();
      else if (roll < 0.97) {
        const conflictIds = Object.keys(phone.record.conflictos);
        if (conflictIds.length) {
          phone.record =
            random() < 0.3
              ? dismissConflicts(phone.record)
              : resolveConflict(phone.record, pickOne(conflictIds), random() < 0.5 ? 0 : 1);
        }
      } else if (roll < 0.985 && phones.length <= 10) {
        const reset = applyReset(server.document, phone.record.epoca);
        if (reset.ok && reset.changed) {
          server.document = reset.document;
          appliedCountById = new Map();
          lastAppliedStateById = new Map();
        }
        phone.download();
      }
      // Each revision is exactly the number of applied changes, and the state is the last one's.
      for (const id of stickerIds) {
        expect(revisionOf(server.document?.e[id])).toBe(appliedCountById.get(id) ?? 0);
        expect(stateOf(server.document?.e[id])).toBe(lastAppliedStateById.get(id) ?? 0);
      }
    }

    // With the network back and the notices closed, everyone ends up seeing the same as the account.
    for (let round = 0; round < 6; round++) {
      for (const phone of phones) {
        phone.record = dismissConflicts(phone.record);
        sendFrom(phone, false);
        sendFrom(phone, false);
        phone.download();
      }
    }
    if (phones.length > 10) expect(retiredRejectionCount).toBeGreaterThan(0);
    for (const phone of phones) {
      expect(unconfirmedChangeCount(phone.record)).toBe(0);
      expect(phone.record.conflictos).toEqual({});
      for (const id of stickerIds) expect(phone.visibleState(id)).toBe(stateOf(server.document?.e[id]));
    }
  });
});
