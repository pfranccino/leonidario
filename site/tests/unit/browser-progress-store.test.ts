import { describe, expect, it } from 'vitest';
import {
  BROWSER_PROGRESS_KEY,
  BrowserProgressStore,
  type PointIdResolver,
} from '../../src/viewer/progress/browser-progress-store';

/** In-memory storage that can refuse to read or write, like a browser in private mode or out of space. */
function createFakeStorage(initialEntries: Record<string, string> = {}) {
  const entries = new Map(Object.entries(initialEntries));
  const permissions = { canRead: true, canWrite: true };
  const storage = {
    getItem(key: string) {
      if (!permissions.canRead) throw new DOMException('denied', 'SecurityError');
      return entries.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (!permissions.canWrite) throw new DOMException('full', 'QuotaExceededError');
      entries.set(key, value);
    },
  };
  return { entries, permissions, storage };
}

const existingIds = new Set(['a', 'b', 'c', 'new']);
const resolver: PointIdResolver = {
  exists: (id) => existingIds.has(id),
  resolveCurrentId: (id) => (id === 'old' ? 'new' : id),
};
const fixedNow = () => new Date('2026-12-09T12:00:00.000Z');

describe('BrowserProgressStore', () => {
  it("reads the prototype's format, resolves aliases and keeps ids that do not exist today", () => {
    const fake = createFakeStorage({ [BROWSER_PROGRESS_KEY]: JSON.stringify(['a', 'old', 'retired']) });
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    const stuckIds = store.load(resolver);
    expect([...stuckIds]).toEqual(['a', 'new']);
    expect(store.idsWithoutPoint).toEqual(['retired']);
    stuckIds.add('b');
    store.save(stuckIds);
    // Ids without a point are saved first, as in the prototype.
    expect(JSON.parse(fake.entries.get(BROWSER_PROGRESS_KEY) ?? '')).toEqual(['retired', 'a', 'new', 'b']);
  });

  it('starts empty without saved progress', () => {
    const store = new BrowserProgressStore(() => createFakeStorage().storage, fixedNow);
    expect(store.load(resolver).size).toBe(0);
    expect(store.mode).toBe('normal');
  });

  it('copies unreadable progress under another key before starting over', () => {
    const fake = createFakeStorage({ [BROWSER_PROGRESS_KEY]: '{broken' });
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    expect(store.load(resolver).size).toBe(0);
    expect(store.unreadableProgressBackedUp).toBe(true);
    expect(fake.entries.get(`${BROWSER_PROGRESS_KEY}:respaldo-2026-12-09T12:00:00.000Z`)).toBe('{broken');
  });

  it('treats valid JSON with another shape as unreadable', () => {
    const fake = createFakeStorage({ [BROWSER_PROGRESS_KEY]: JSON.stringify({ ids: ['a'] }) });
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    store.load(resolver);
    expect(store.unreadableProgressBackedUp).toBe(true);
  });

  it('when it can neither read nor copy, it protects what is saved and does not overwrite it', () => {
    const fake = createFakeStorage({ [BROWSER_PROGRESS_KEY]: '{broken' });
    fake.permissions.canWrite = false;
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    store.load(resolver);
    expect(store.mode).toBe('protected');
    fake.permissions.canWrite = true;
    store.save(new Set(['a']));
    expect(store.hasUnsavedChanges).toBe(true);
    expect(fake.entries.get(BROWSER_PROGRESS_KEY)).toBe('{broken');
  });

  it('without access it does not write, and on retry it merges what is saved with what was marked', () => {
    const fake = createFakeStorage({ [BROWSER_PROGRESS_KEY]: JSON.stringify(['a']) });
    fake.permissions.canRead = false;
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    const stuckIds = store.load(resolver);
    expect(store.mode).toBe('no-access');
    stuckIds.add('b');
    store.save(stuckIds);
    expect(fake.entries.get(BROWSER_PROGRESS_KEY)).toBe(JSON.stringify(['a']));
    expect(store.retry(stuckIds, resolver, () => {})).toBe('still-no-access');
    fake.permissions.canRead = true;
    const mergedIds: string[] = [];
    expect(store.retry(stuckIds, resolver, (addedIds) => mergedIds.push(...addedIds))).toBe('saved');
    expect(mergedIds).toEqual(['a']);
    expect(JSON.parse(fake.entries.get(BROWSER_PROGRESS_KEY) ?? '')).toEqual(['b', 'a']);
    expect(store.hasUnsavedChanges).toBe(false);
  });

  it('flags the write failure and clears it when saving works again', () => {
    const fake = createFakeStorage();
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    const stuckIds = store.load(resolver);
    stuckIds.add('a');
    fake.permissions.canWrite = false;
    store.save(stuckIds);
    expect([store.lastWriteFailed, store.hasUnsavedChanges]).toEqual([true, true]);
    expect(store.retry(stuckIds, resolver, () => {})).toBe('save-failed');
    fake.permissions.canWrite = true;
    expect(store.retry(stuckIds, resolver, () => {})).toBe('saved');
    expect([store.lastWriteFailed, store.hasUnsavedChanges]).toEqual([false, false]);
  });

  it('starting over in protected mode replaces the unreadable progress', () => {
    const fake = createFakeStorage({ [BROWSER_PROGRESS_KEY]: '{broken' });
    fake.permissions.canWrite = false;
    const store = new BrowserProgressStore(() => fake.storage, fixedNow);
    store.load(resolver);
    fake.permissions.canWrite = true;
    store.startOver(new Set(['c']));
    expect(store.mode).toBe('normal');
    expect(fake.entries.get(BROWSER_PROGRESS_KEY)).toBe(JSON.stringify(['c']));
  });
});
