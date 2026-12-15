import { describe, expect, it } from 'vitest';
import { accountStatusBadge } from '../../src/viewer/account/account-status-badge';
import { INITIAL_SYNC_STATUS } from '../../src/viewer/sync/account-sync-status';

const baseStatus = INITIAL_SYNC_STATUS;

describe('account save badge', () => {
  it('is not shown without a session', () => {
    expect(accountStatusBadge({ receivingProgress: false, syncStatus: baseStatus })).toBeNull();
  });
  it('with nothing to confirm: everything saved', () => {
    expect(accountStatusBadge({ receivingProgress: true, syncStatus: baseStatus })).toEqual({
      state: 'guardado',
      description: 'todo guardado',
    });
  });
  it('with changes to confirm: saving, and how many', () => {
    expect(accountStatusBadge({ receivingProgress: true, syncStatus: { ...baseStatus, unconfirmedCount: 1 } })).toEqual(
      {
        state: 'pendiente',
        description: 'guardando, 1 cambio espera',
      },
    );
    const threePending = accountStatusBadge({
      receivingProgress: true,
      syncStatus: { ...baseStatus, unconfirmedCount: 3 },
    });
    expect(threePending?.description).toBe('guardando, 3 cambios esperan');
  });
  it('offline it never says saved, even without changes', () => {
    expect(accountStatusBadge({ receivingProgress: true, syncStatus: { ...baseStatus, offline: true } })).toEqual({
      state: 'problema',
      description: 'sin conexión',
    });
    const offlineWithChanges = accountStatusBadge({
      receivingProgress: true,
      syncStatus: { ...baseStatus, offline: true, unconfirmedCount: 2 },
    });
    expect(offlineWithChanges?.description).toBe('sin conexión, 2 cambios esperan en este navegador');
  });
  it('conflicts and a stopped account take priority', () => {
    const withConflicts = accountStatusBadge({
      receivingProgress: true,
      syncStatus: { ...baseStatus, conflictCount: 2, unconfirmedCount: 1 },
    });
    expect(withConflicts?.description).toBe('2 láminas cambiaron en otro dispositivo');
    const stopped = accountStatusBadge({
      receivingProgress: true,
      syncStatus: { ...baseStatus, stoppedMessage: 'x', conflictCount: 1, offline: true },
    });
    expect(stopped).toEqual({ state: 'problema', description: 'no se está guardando en tu cuenta' });
  });
});
