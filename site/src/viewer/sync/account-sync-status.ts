// What the account dialog and its badge know about the sync. No DOM: tested with Vitest.

export interface AccountSyncStatus {
  unconfirmedCount: number;
  /** Message shown when sync stopped, or null while it runs. */
  stoppedMessage: string | null;
  /** Offline, or the last exchange failed. */
  offline: boolean;
  /** Stickers that changed on another device and wait for a decision. */
  conflictCount: number;
}

export const INITIAL_SYNC_STATUS: AccountSyncStatus = {
  unconfirmedCount: 0,
  stoppedMessage: null,
  offline: false,
  conflictCount: 0,
};
