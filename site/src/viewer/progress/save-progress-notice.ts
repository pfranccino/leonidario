// Saving progress and warning when it cannot be saved. The storage logic lives in browser-progress-store.ts.
import { requireElement } from '../core/dom';
import { catalog, getPoint, resolveCurrentId } from '../data/points-catalog';
import { setSheetPosition } from '../layout/bottom-sheet';
import { renderAlbumPage } from '../album/album-page';
import { refreshPointMarker } from '../map/point-markers';
import { viewerState } from '../state/viewer-state';
import { renderIcon } from '../ui/icons';
import { showToast } from '../ui/toast';
import { browserProgressStore, type PointIdResolver } from './browser-progress-store';

const albumElement = requireElement('#album');
const noticeElement = requireElement('#aviso-guardado');

export const catalogIdResolver: PointIdResolver = {
  exists: (id) => catalog.pointsById.has(id),
  resolveCurrentId: (id) => resolveCurrentId(id),
};

export function saveBrowserProgress(): void {
  browserProgressStore.save(viewerState.stuckIds);
  renderSaveProgressNotice();
}

function noticeContent(): { message: string; actions: string } {
  const retryButton = `<button class="boton boton-secundario" type="button" data-guardado="reintentar">${renderIcon('arrow-clockwise')} Volver a intentar</button>`;
  if (browserProgressStore.mode === 'protected') {
    return {
      message:
        'No pudimos leer tu progreso guardado ni hacer una copia, así que lo dejamos como estaba. Lo que marques ahora no se va a guardar.',
      actions: `${retryButton}<button class="boton boton-secundario" type="button" data-guardado="cero">Empezar de cero</button>`,
    };
  }
  if (browserProgressStore.mode === 'no-access') {
    return {
      message:
        'Este navegador no nos deja leer ni guardar tu progreso. Puedes marcar láminas, pero se pierden al recargar o cerrar la página.',
      actions: retryButton,
    };
  }
  if (browserProgressStore.lastWriteFailed) {
    return {
      message:
        'No pudimos guardar tu progreso en este navegador. Hay cambios sin guardar que pueden perderse al recargar o cerrar esta página.',
      actions: retryButton,
    };
  }
  if (browserProgressStore.unreadableProgressBackedUp) {
    return {
      message: 'No pudimos leer tu progreso guardado. Guardamos una copia del original y empezamos de cero.',
      actions: '<button class="boton boton-secundario" type="button" data-guardado="entendido">Entendido</button>',
    };
  }
  return { message: '', actions: '' };
}

export function renderSaveProgressNotice(): void {
  const { message, actions } = noticeContent();
  const wasVisible = !noticeElement.hidden;
  noticeElement.hidden = !message;
  if (!message) {
    noticeElement.innerHTML = '';
    return;
  }
  noticeElement.innerHTML = `${renderIcon('warning')}<p>${message}</p><div class="aviso-guardado-acciones">${actions}</div>`;
  // If the sheet was almost closed, it rises so the notice can be seen.
  if (!wasVisible && viewerState.sheetPosition === 'minima') setSheetPosition('asomada');
}

function retrySaving(): void {
  const outcome = browserProgressStore.retry(viewerState.stuckIds, catalogIdResolver, (addedIds) =>
    addedIds.forEach((id) => refreshPointMarker(getPoint(id))),
  );
  renderSaveProgressNotice();
  if (outcome === 'still-no-access') return showToast('El navegador sigue sin dejarnos guardar.');
  if (outcome === 'backup-failed')
    return showToast('Todavía no pudimos hacer la copia. Tu progreso guardado sigue intacto.');
  if (outcome === 'save-failed') return showToast('Todavía no pudimos guardar. Tus cambios siguen en esta página.');
  renderAlbumPage();
  showToast('Listo. Tu progreso quedó guardado.');
}

// Protected mode only: replaces the saved progress that could not be read. It asks for a second tap.
const CONFIRMATION_WINDOW_MS = 5000;
let startOverConfirmationTimer: ReturnType<typeof setTimeout> | null = null;

function startOver(button: HTMLElement): void {
  if (!startOverConfirmationTimer) {
    button.textContent = 'Toca otra vez para reemplazarlo';
    startOverConfirmationTimer = setTimeout(() => {
      startOverConfirmationTimer = null;
      renderSaveProgressNotice();
    }, CONFIRMATION_WINDOW_MS);
    return;
  }
  clearTimeout(startOverConfirmationTimer);
  startOverConfirmationTimer = null;
  browserProgressStore.startOver(viewerState.stuckIds);
  renderSaveProgressNotice();
  if (!browserProgressStore.lastWriteFailed) showToast('Empezamos de cero. Lo que marques se guarda desde ahora.');
}

export function installSaveProgressNotice(): void {
  noticeElement.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-guardado]');
    if (!button) return;
    const action = button.dataset['guardado'];
    if (action === 'reintentar') retrySaving();
    else if (action === 'cero') startOver(button);
    else if (action === 'entendido') {
      browserProgressStore.unreadableProgressBackedUp = false;
      renderSaveProgressNotice();
      albumElement.focus();
    }
  });

  // With unsaved changes, the browser asks before reloading or closing.
  addEventListener('beforeunload', (event) => {
    if (!browserProgressStore.hasUnsavedChanges) return;
    event.preventDefault();
    event.returnValue = '';
  });
}
