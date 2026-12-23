// Sticking from the lists without opening the card: the check on each empty slot of "Te faltan cerca" and of the
// category index.
import { findElement, requireElement } from '../core/dom';
import { replayAnimation } from '../core/animation';
import { catalog } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { refreshStuckMarkers } from '../map/point-markers';
import { showToast } from '../ui/toast';
import { renderAlbumPage } from './album-page';
import { renderMissingNearby } from './missing-nearby';
import { announceStuck, recordSticker } from './stick-actions';
import { renderSlot } from './sticker-html';
import { text } from '../core/i18n';

/** How long the sticker stays in "Te faltan cerca" after sticking it, so it is seen landing before the list moves on. */
const STUCK_SLOT_SHOWN_MS = 700;

const missingListElement = requireElement('#faltan-lista');
let missingListTimer: ReturnType<typeof setTimeout> | undefined;

/** Rebuilds "Te faltan cerca" without the sticker just stuck; keyboard focus stays in the same position of the list. */
function advanceMissingList(): void {
  const focusedSlot = document.activeElement?.closest('#faltan-lista > li');
  const focusedIndex = focusedSlot ? [...missingListElement.children].indexOf(focusedSlot) : -1;
  renderMissingNearby();
  if (focusedIndex < 0) return;
  const slotToFocus = missingListElement.children[focusedIndex] ?? missingListElement.lastElementChild;
  slotToFocus?.querySelector<HTMLElement>('.pegar-directo, .casillero')?.focus({ preventScroll: true });
}

function undoStickFromList(point: MapPoint): void {
  clearTimeout(missingListTimer);
  recordSticker(point, false);
  renderAlbumPage();
  refreshStuckMarkers([point]);
  findElement(`[data-pegar-directo="${CSS.escape(point.id)}"]`)?.focus({ preventScroll: true });
  showToast(text.card.undoneToast);
}

export function stickFromList(button: HTMLElement): void {
  const point = catalog.pointsById.get(button.dataset['pegarDirecto'] ?? '');
  const slotItem = button.closest('li');
  if (!point || !slotItem) return;
  const isInMissingList = missingListElement.contains(slotItem);
  recordSticker(point, true);
  if (isInMissingList) {
    slotItem.innerHTML = renderSlot(point);
    clearTimeout(missingListTimer);
    missingListTimer = setTimeout(advanceMissingList, STUCK_SLOT_SHOWN_MS);
  }
  renderAlbumPage({ bounceCounter: true, keepMissingList: isInMissingList });
  const listSelector = isInMissingList ? '#faltan-lista' : '#indice';
  const stuckSlot = findElement(`${listSelector} .casillero[data-punto="${CSS.escape(point.id)}"]`);
  stuckSlot?.focus({ preventScroll: true });
  replayAnimation(stuckSlot?.querySelector('.lamina'), 'pegando');
  refreshStuckMarkers([point], { justStuck: true });
  announceStuck(point, () => undoStickFromList(point));
}
