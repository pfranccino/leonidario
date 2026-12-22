// Small badge on the account button: whether what was marked is already in the account (confirmed by the server),
// whether changes are waiting, or whether saving is failing. Each state has its own shape in viewer.css (tick, ring,
// sign), not just its colour, and the button's name says it in words. No DOM: tested with Vitest.
import type { AccountSyncStatus } from '../sync/account-sync-status';
import { text } from '../core/i18n';

/** STYLE VALUES: written to data-estado, which viewer.css reads. */
export type AccountBadgeState = 'guardado' | 'pendiente' | 'problema';

export interface AccountBadge {
  state: AccountBadgeState;
  /** Spoken and tooltip description, completing "Tu cuenta: …". */
  description: string;
}

export function accountStatusBadge({
  receivingProgress,
  syncStatus,
}: {
  /** There is a session and the terms are accepted: the account is receiving progress. */
  receivingProgress: boolean;
  syncStatus: AccountSyncStatus;
}): AccountBadge | null {
  if (!receivingProgress) return null;
  if (syncStatus.stoppedMessage) return { state: 'problema', description: text.account.badgeNotSaving };
  if (syncStatus.conflictCount > 0) {
    return {
      state: 'problema',
      description:
        syncStatus.conflictCount === 1
          ? text.account.badgeOneConflict
          : text.account.badgeConflicts(syncStatus.conflictCount),
    };
  }
  const pendingCount = syncStatus.unconfirmedCount;
  const pendingText = text.account.badgePending(pendingCount);
  if (syncStatus.offline) {
    return {
      state: 'problema',
      description: pendingCount > 0 ? text.account.badgeOfflinePending(pendingText) : text.account.badgeOffline,
    };
  }
  if (pendingCount > 0) return { state: 'pendiente', description: text.account.badgeSaving(pendingText) };
  return { state: 'guardado', description: text.account.badgeAllSaved };
}
