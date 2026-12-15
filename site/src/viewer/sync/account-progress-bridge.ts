// Connects the sync (progress-sync.ts) with the screen: with a session, what shows is the account progress; the
// browser copy (leonidario:encontrados) is kept in step, so nothing is lost on sign-out.
// It also shows the conflicts notice, which does not block: closing it keeps what the account has.
import type { Conflict } from '../../domain/progress/local-sync-record';
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { padTwoDigits } from '../core/format';
import { catalog, getCategory, getPoint, getZone, pointsDataReady } from '../data/points-catalog';
import { renderAlbumPage } from '../album/album-page';
import { refreshPointMarker } from '../map/point-markers';
import { saveBrowserProgress } from '../progress/save-progress-notice';
import { viewerState } from '../state/viewer-state';
import { INITIAL_SYNC_STATUS, type AccountSyncStatus } from './account-sync-status';
import {
  chooseConflictState,
  dismissAllConflicts,
  installProgressSync,
  startProgressSync,
  stopProgressSync,
  type AccountSession,
  type ProgressSyncCallbacks,
  type SyncStopReason,
} from './progress-sync';

const conflictsNoticeElement = requireElement('#aviso-conflictos');

export { INITIAL_SYNC_STATUS, type AccountSyncStatus };

let onStatusChange: (status: AccountSyncStatus) => void = () => {};
const syncStatus: AccountSyncStatus = { ...INITIAL_SYNC_STATUS };

/** Replaces what shows with the account's stuck stickers and refreshes only the pins that changed. */
function showAccountStuckIds(accountStuckIds: string[]): void {
  const newStuckIds = new Set(accountStuckIds.filter((id) => catalog.pointsById.has(id)));
  const changedIds = [...newStuckIds].filter((id) => !viewerState.stuckIds.has(id));
  for (const id of viewerState.stuckIds) if (!newStuckIds.has(id)) changedIds.push(id);
  if (changedIds.length === 0) return;
  viewerState.stuckIds = newStuckIds;
  saveBrowserProgress();
  renderAlbumPage();
  for (const id of changedIds) refreshPointMarker(getPoint(id));
}

function conflictExplanation(conflict: Conflict | undefined): string {
  if (conflict?.alias) return 'Quedó pegada con su nombre anterior y despegada con el actual.';
  if (conflict?.pedido === 1) return 'La pegaste aquí y se despegó en otro dispositivo.';
  return 'La despegaste aquí y sigue pegada en otro dispositivo.';
}

function renderConflictsNotice(conflicts: Record<string, Conflict>): void {
  const conflictIds = Object.keys(conflicts).filter((id) => catalog.pointsById.has(id));
  conflictsNoticeElement.hidden = conflictIds.length === 0;
  if (conflictIds.length === 0) {
    conflictsNoticeElement.innerHTML = '';
    return;
  }
  const rows = conflictIds
    .map((id) => {
      const point = getPoint(id);
      const description = `${getCategory(point.categoryId).name} ${padTwoDigits(point.number)}: ${point.name}, ${getZone(point.zoneId).name}`;
      return `<li><p><strong>${escapeHtml(description)}</strong>. ${conflictExplanation(conflicts[id])}</p>
        <div class="aviso-conflictos-acciones">
          <button class="boton boton-secundario" type="button" data-conflicto="${escapeHtml(id)}" data-estado="1">Pegada</button>
          <button class="boton boton-secundario" type="button" data-conflicto="${escapeHtml(id)}" data-estado="0">Despegada</button>
        </div></li>`;
    })
    .join('');
  const title =
    conflictIds.length === 1
      ? 'Esta lámina cambió en otro dispositivo. ¿Cómo la dejamos?'
      : `Estas ${conflictIds.length} láminas cambiaron en otro dispositivo. ¿Cómo las dejamos?`;
  conflictsNoticeElement.innerHTML = `<p class="aviso-conflictos-titulo">${title}</p><ul>${rows}</ul>
    <button class="boton-texto" type="button" data-conflicto-cerrar>Dejarlas como están en mi cuenta</button>`;
}

const STOP_MESSAGES: Record<SyncStopReason, string> = {
  cuenta: 'Tu cuenta no está aceptando progreso. Lo que marques se guarda solo en este navegador.',
  sesion: 'Tu sesión venció. Vuelve a entrar para guardar tu progreso en la cuenta.',
};

const syncCallbacks: ProgressSyncCallbacks = {
  getBrowserStuckIds: () => [...viewerState.stuckIds],
  getCurrentIdByOldId: () => catalog.currentIdByOldId,
  onChange: ({ stuckIds, unconfirmedCount, conflicts }) => {
    showAccountStuckIds(stuckIds);
    renderConflictsNotice(conflicts);
    syncStatus.unconfirmedCount = unconfirmedCount;
    syncStatus.conflictCount = Object.keys(conflicts).filter((id) => catalog.pointsById.has(id)).length;
    onStatusChange(syncStatus);
  },
  onConnectivityChange: (failing) => {
    syncStatus.offline = failing;
    onStatusChange(syncStatus);
  },
  onStop: (reason) => {
    syncStatus.stoppedMessage = STOP_MESSAGES[reason];
    onStatusChange(syncStatus);
  },
};

export async function onAccountSignedIn(session: AccountSession): Promise<void> {
  syncStatus.stoppedMessage = null;
  await pointsDataReady;
  await startProgressSync(session, syncCallbacks);
}

export function onAccountSignedOut(): void {
  stopProgressSync();
  renderConflictsNotice({});
  Object.assign(syncStatus, INITIAL_SYNC_STATUS);
  onStatusChange(syncStatus);
}

export function installAccountProgressBridge(statusListener: (status: AccountSyncStatus) => void): void {
  onStatusChange = statusListener;
  installProgressSync();
  conflictsNoticeElement.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-conflicto], [data-conflicto-cerrar]');
    if (!button) return;
    if (button.hasAttribute('data-conflicto-cerrar')) void dismissAllConflicts();
    else void chooseConflictState(button.dataset['conflicto'] ?? '', button.dataset['estado'] === '1' ? 1 : 0);
  });
}
