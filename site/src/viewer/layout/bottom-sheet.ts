// Bottom sheet on the phone: three heights (minima, asomada, abierta) cycled with the handle.
// STATE VALUES: 'minima' | 'asomada' | 'abierta' are also written to data-hoja attributes that the CSS reads.
import { requireElement } from '../core/dom';
import { reducedMotionQuery, sideBySideLayoutQuery } from '../core/media-queries';
import { viewerState, type SheetPosition } from '../state/viewer-state';
import { text } from '../core/i18n';

const albumElement = requireElement('#album');
const pageElement = requireElement('#pagina');
const handleButton = requireElement<HTMLButtonElement>('#asa');
const stageElement = requireElement('.escenario');
const mapFrameElement = requireElement('.mapa-marco');

const SHEET_POSITIONS: SheetPosition[] = ['minima', 'asomada', 'abierta'];

// A single computation of the three heights, for CSS and JS. It starts from the height that is really visible
// (visualViewport subtracts the keyboard) minus the bar and the safe area at the top.
// Asomada leaves at least half to the map. If three distinct heights do not fit, the sheet uses two.
const MINIMUM_SHEET_HEIGHT = 118;
const MINIMUM_HEIGHT_GAP = 60;
const DRAG_THRESHOLD_PX = 6;

export interface SheetHeights {
  minima: number;
  asomada: number;
  abierta: number;
  /** Only two heights fit: asomada equals abierta. */
  compact: boolean;
}

// Kept until the usable height changes: reading .escenario's edge on every map move forced the browser to recompute
// the layout right after markercluster changed the pins (Codex review 10).
let cachedHeights: SheetHeights | null = null;
const forgetCachedHeights = (): void => {
  cachedHeights = null;
};
// In capture: they are forgotten before any other handler of the same event asks for them again.
window.visualViewport?.addEventListener('resize', forgetCachedHeights, { capture: true });
window.addEventListener('resize', forgetCachedHeights, { capture: true });
window.addEventListener('orientationchange', forgetCachedHeights, { capture: true });

function measureSheetHeights(): SheetHeights {
  const visibleHeight = window.visualViewport?.height ?? window.innerHeight;
  const usableHeight = Math.max(0, visibleHeight - stageElement.getBoundingClientRect().top);
  // The link to the guessing game is above the map: the open sheet stops below it.
  const heightBelowGame = Math.max(0, visibleHeight - mapFrameElement.getBoundingClientRect().top);
  const openHeight = Math.max(heightBelowGame - 16, 44);
  const minimumHeight = Math.min(MINIMUM_SHEET_HEIGHT, openHeight);
  const peekHeight = Math.min(Math.round(usableHeight / 2), openHeight);
  const compact = peekHeight - minimumHeight < MINIMUM_HEIGHT_GAP || openHeight - peekHeight < MINIMUM_HEIGHT_GAP;
  return { minima: minimumHeight, asomada: compact ? openHeight : peekHeight, abierta: openHeight, compact };
}

export function getSheetHeights(): SheetHeights {
  return (cachedHeights ??= measureSheetHeights());
}

function applySheetHeights(): SheetHeights {
  const heights = getSheetHeights();
  albumElement.style.setProperty('--alto-minima', `${heights.minima}px`);
  albumElement.style.setProperty('--alto-asomada', `${heights.asomada}px`);
  albumElement.style.setProperty('--alto-abierta', `${heights.abierta}px`);
  return heights;
}

// Tapping the handle cycles asomada → abierta → minima → asomada. Its name says what the next tap will do.
const NEXT_POSITION: Record<SheetPosition, SheetPosition> = {
  asomada: 'abierta',
  abierta: 'minima',
  minima: 'asomada',
};
const HANDLE_LABEL_FOR_TARGET: Record<SheetPosition, string> = {
  abierta: text.layout.openFullPage,
  minima: text.layout.minimizePage,
  asomada: text.layout.showPage,
};

function nextSheetPosition(position: SheetPosition): SheetPosition {
  const next = NEXT_POSITION[position];
  return getSheetHeights().compact && next === 'asomada' ? 'abierta' : next;
}

// When the sheet changes height (and is not minimized), the visible part of the map changes and so does its centre: the
// nearby missing list catches up, including what was not updated while the sheet was minimized. This module does not
// know the page: main.ts registers what to do (Codex review 10).
let onVisibleHeightChange: (() => void) | null = null;
let lastNotifiedHeight = -1;
export function setSheetHeightChangeListener(listener: () => void): void {
  onVisibleHeightChange = listener;
}

export function setSheetPosition(requestedPosition: SheetPosition): void {
  const heights = applySheetHeights();
  const position = heights.compact && requestedPosition === 'asomada' ? 'abierta' : requestedPosition;
  const previousPosition = viewerState.sheetPosition;
  const previousHeight = lastNotifiedHeight;
  lastNotifiedHeight = heights[position];
  viewerState.sheetPosition = position;
  albumElement.dataset['hoja'] = position;
  document.body.dataset['hoja'] = sideBySideLayoutQuery.matches ? 'al-lado' : position;
  pageElement.inert = !sideBySideLayoutQuery.matches && position === 'minima';
  handleButton.setAttribute('aria-expanded', String(position !== 'minima'));
  handleButton.setAttribute('aria-label', HANDLE_LABEL_FOR_TARGET[nextSheetPosition(position)]);
  document.documentElement.style.setProperty('--alto-hoja', `${heights[position]}px`);
  // Also when only the height changes (keyboard, browser bars, rotation), with the same position (N9).
  const heightChanged = previousPosition !== position || previousHeight !== lastNotifiedHeight;
  if (position !== 'minima' && heightChanged) onVisibleHeightChange?.();
}

/** Visible height of the sheet according to its target position, not the one of the running animation. */
export function getCoveredMapHeight(): number {
  return sideBySideLayoutQuery.matches ? 0 : getSheetHeights()[viewerState.sheetPosition];
}

function installHandleDrag(): void {
  let dragStart: { pointerY: number; sheetHeight: number } | null = null;
  let didDrag = false;
  // Dragging only moves the sheet with transform: visible height = open page height minus what was moved.
  const currentVisibleHeight = (): number => window.innerHeight - albumElement.getBoundingClientRect().top;
  const resetDragStyles = (): void => {
    albumElement.classList.remove('arrastrando');
    albumElement.style.transform = '';
  };

  handleButton.addEventListener('pointerdown', (event) => {
    if (sideBySideLayoutQuery.matches) return;
    dragStart = { pointerY: event.clientY, sheetHeight: currentVisibleHeight() };
    didDrag = false;
    handleButton.setPointerCapture(event.pointerId);
  });
  handleButton.addEventListener('pointermove', (event) => {
    if (!dragStart) return;
    const deltaY = event.clientY - dragStart.pointerY;
    if (Math.abs(deltaY) > DRAG_THRESHOLD_PX) didDrag = true;
    if (!didDrag) return;
    const { minima, abierta } = getSheetHeights();
    const height = Math.min(abierta, Math.max(minima, dragStart.sheetHeight - deltaY));
    albumElement.classList.add('arrastrando');
    albumElement.style.transform = `translateY(${abierta - height}px)`;
  });
  handleButton.addEventListener('pointerup', () => {
    if (!dragStart) return;
    const releasedHeight = currentVisibleHeight();
    dragStart = null;
    resetDragStyles();
    if (!didDrag) return;
    const heights = getSheetHeights();
    const nearestPosition = SHEET_POSITIONS.reduce((best, candidate) =>
      Math.abs(heights[candidate] - releasedHeight) < Math.abs(heights[best] - releasedHeight) ? candidate : best,
    );
    setSheetPosition(nearestPosition);
  });
  // If the system cancels the gesture (a call, a browser gesture), the sheet goes back to where it was.
  const cancelDrag = (): void => {
    if (!dragStart) return;
    dragStart = null;
    didDrag = false;
    resetDragStyles();
  };
  handleButton.addEventListener('pointercancel', cancelDrag);
  handleButton.addEventListener('lostpointercapture', cancelDrag);
  handleButton.addEventListener('click', () => {
    if (didDrag) {
      didDrag = false;
      return;
    }
    setSheetPosition(nextSheetPosition(viewerState.sheetPosition));
  });
}

/** With a mouse, the vertical wheel scrolls the tab and filter rows horizontally. */
function installHorizontalWheelScroll(row: HTMLElement): void {
  row.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || row.scrollWidth <= row.clientWidth) return;
      row.scrollLeft += event.deltaY;
      event.preventDefault();
    },
    { passive: false },
  );
}

export function installBottomSheet({ onLayoutChange }: { onLayoutChange: () => void }): void {
  // The keyboard, rotation and browser bars change the usable height.
  const refit = (): void => {
    if (!sideBySideLayoutQuery.matches) setSheetPosition(viewerState.sheetPosition);
  };
  window.visualViewport?.addEventListener('resize', refit);
  // The map grows when the link to the guessing game goes away (a route).
  new ResizeObserver(() => {
    forgetCachedHeights();
    refit();
  }).observe(mapFrameElement);
  window.addEventListener('resize', refit);

  installHandleDrag();

  // "Ver por categoría" opens the sheet and goes to the index.
  const zonesSection = requireElement('#zonas');
  requireElement('#faltan-ver').addEventListener('click', () => {
    setSheetPosition('abierta');
    const behavior = reducedMotionQuery.matches ? 'auto' : 'smooth';
    pageElement.scrollTo({ top: zonesSection.offsetTop - 8, behavior });
    zonesSection.focus({ preventScroll: true });
  });

  for (const row of [requireElement('#zonas-lista'), requireElement('#filtros-lista')])
    installHorizontalWheelScroll(row);

  sideBySideLayoutQuery.addEventListener('change', () => {
    setSheetPosition(viewerState.sheetPosition);
    onLayoutChange();
  });
}
