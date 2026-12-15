// Progress saved in the browser, with the same key and format as the prototype (an array of ids in
// leonidario:encontrados), so nobody lost anything when the domain moved. The versioned D-22 format arrives with
// account sync. No DOM: storage is injected and tested with Vitest.

/** STORAGE FORMAT: browsers already hold progress under this key. */
export const BROWSER_PROGRESS_KEY = 'leonidario:encontrados';

/**
 * Saved progress is never overwritten without the person knowing.
 * - normal: read and written.
 * - no-access: the browser does not let us read, so we do not write either (it would erase what we could not see).
 * - protected: what is saved cannot be read or copied, and stays untouched until the person chooses to start over.
 */
export type StorageMode = 'normal' | 'no-access' | 'protected';

export type ProgressReadResult =
  { ids: string[] } | { failure: 'no-access' } | { failure: 'unreadable'; savedText: string };

/** How saved ids are checked against the current data. */
export interface PointIdResolver {
  exists: (id: string) => boolean;
  resolveCurrentId: (id: string) => string;
}

export type RetryOutcome = 'still-no-access' | 'backup-failed' | 'save-failed' | 'saved';

type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

export class BrowserProgressStore {
  mode: StorageMode = 'normal';
  /** The last write failed. */
  lastWriteFailed = false;
  /** There are changes on this page that were not saved. */
  hasUnsavedChanges = false;
  /** The saved progress was unreadable and was copied aside before starting over. */
  unreadableProgressBackedUp = false;
  /**
   * Saved ids that are not in today's data. They are not counted, but not deleted either: if the point comes back in
   * an update, the progress is still there.
   */
  idsWithoutPoint: string[] = [];

  constructor(
    private readonly getStorage: () => ProgressStorage,
    private readonly now: () => Date = () => new Date(),
  ) {}

  read(): ProgressReadResult {
    let savedText: string | null;
    try {
      savedText = this.getStorage().getItem(BROWSER_PROGRESS_KEY);
    } catch {
      return { failure: 'no-access' };
    }
    if (savedText === null) return { ids: [] };
    let parsed: unknown;
    try {
      parsed = JSON.parse(savedText);
    } catch {
      return { failure: 'unreadable', savedText };
    }
    if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string'))
      return { failure: 'unreadable', savedText };
    return { ids: parsed };
  }

  /** Adds ids to the in-memory progress and returns the ones that entered. Ids missing from the data are kept aside. */
  mergeIds(ids: readonly string[], stuckIds: Set<string>, resolver: PointIdResolver): string[] {
    const addedIds: string[] = [];
    for (const id of ids) {
      const currentId = resolver.resolveCurrentId(id);
      if (resolver.exists(currentId)) {
        if (!stuckIds.has(currentId)) {
          stuckIds.add(currentId);
          addedIds.push(currentId);
        }
      } else if (!this.idsWithoutPoint.includes(id)) {
        this.idsWithoutPoint.push(id);
      }
    }
    return addedIds;
  }

  /** Copies the unreadable text under another key before replacing it. Returns whether the copy was saved. */
  private backUpUnreadable(savedText: string): boolean {
    try {
      this.getStorage().setItem(`${BROWSER_PROGRESS_KEY}:respaldo-${this.now().toISOString()}`, savedText);
      return true;
    } catch {
      return false;
    }
  }

  load(resolver: PointIdResolver): Set<string> {
    const stuckIds = new Set<string>();
    this.idsWithoutPoint = [];
    const readResult = this.read();
    if ('ids' in readResult) this.mergeIds(readResult.ids, stuckIds, resolver);
    else if (readResult.failure === 'no-access') this.mode = 'no-access';
    else if (this.backUpUnreadable(readResult.savedText)) this.unreadableProgressBackedUp = true;
    else this.mode = 'protected';
    return stuckIds;
  }

  save(stuckIds: Set<string>): void {
    if (this.mode !== 'normal') {
      this.hasUnsavedChanges = true;
      return;
    }
    try {
      this.getStorage().setItem(BROWSER_PROGRESS_KEY, JSON.stringify([...this.idsWithoutPoint, ...stuckIds]));
      this.lastWriteFailed = false;
      this.hasUnsavedChanges = false;
    } catch {
      this.lastWriteFailed = true;
      this.hasUnsavedChanges = true;
    }
  }

  /**
   * Tries again without reloading, so what was marked on this page is not lost. If the saved progress can be read now,
   * it is merged with what was marked; `onMerged` receives the ids that entered.
   */
  retry(stuckIds: Set<string>, resolver: PointIdResolver, onMerged: (addedIds: string[]) => void): RetryOutcome {
    if (this.mode !== 'normal') {
      const readResult = this.read();
      if ('failure' in readResult && readResult.failure === 'no-access') return 'still-no-access';
      if ('failure' in readResult) {
        if (!this.backUpUnreadable(readResult.savedText)) return 'backup-failed';
        this.unreadableProgressBackedUp = true;
      } else {
        onMerged(this.mergeIds(readResult.ids, stuckIds, resolver));
      }
      this.mode = 'normal';
    }
    this.save(stuckIds);
    return this.lastWriteFailed ? 'save-failed' : 'saved';
  }

  /** Protected mode only: replaces the saved progress that could not be read. */
  startOver(stuckIds: Set<string>): void {
    this.mode = 'normal';
    this.save(stuckIds);
  }
}

export const browserProgressStore = new BrowserProgressStore(() => localStorage);
