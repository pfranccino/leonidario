// The "Acerca" dialog: credits for the data sources and the glyphs, and erasing the progress.
import { requireElement } from '../core/dom';
import { escapeHtml, safeHttpsUrl } from '../core/html';
import { formatNumber } from '../core/format';
import { catalog, getPoint } from '../data/points-catalog';
import { renderAlbumPage } from '../album/album-page';
import { refreshPointMarker } from '../map/point-markers';
import { browserProgressStore } from '../progress/browser-progress-store';
import { saveBrowserProgress } from '../progress/save-progress-notice';
import { viewerState } from '../state/viewer-state';
import { isSyncingWithAccount, resetAccountAlbum } from '../sync/progress-sync';
import { showToast } from './toast';

const GLYPH_AUTHOR_NAMES: Record<string, string> = {
  lorc: 'Lorc',
  delapouite: 'Delapouite',
  'john-colburn': 'John Colburn',
  skoll: 'Skoll',
  andymeneely: 'Andy Meneely',
};
const CONFIRMATION_WINDOW_MS = 5000;
const ERASE_BUTTON_LABEL = 'Borrar mi progreso';

const externalLink = (url: string, text: string): string =>
  `<a href="${safeHttpsUrl(url)}" target="_blank" rel="noopener">${escapeHtml(text)}</a>`;

function renderSourceCredits(): string {
  return catalog.sources
    .map((source) => {
      const license = source.licenseUrl ? externalLink(source.licenseUrl, source.license) : escapeHtml(source.license);
      const notice = source.notice ? ` Aviso de la fuente: “${escapeHtml(source.notice)}”.` : '';
      return `<li>${externalLink(source.url, source.name)},
      de ${escapeHtml(source.author)}. Licencia ${license}. ${escapeHtml(source.usage)}${notice}</li>`;
    })
    .join('');
}

// Record of each glyph: title, author and link to the original on game-icons.net.
function renderGlyphCredits(): string {
  const usedGlyphs = [
    ...catalog.groups.map((group) => [group.name, group.glyphPath]),
    ...catalog.categories.map((category) => [category.name, category.glyphPath]),
  ];
  return usedGlyphs
    .map(([name = '', glyphPath = '']) => {
      const [author = '', fileName = ''] = glyphPath.split('/');
      const title = fileName.replace(/-/g, ' ').replace(/^./, (letter) => letter.toUpperCase());
      const link = externalLink(`https://game-icons.net/1x1/${author}/${fileName}.html`, title);
      return `<li>${escapeHtml(name)}: ${link}, de ${escapeHtml(GLYPH_AUTHOR_NAMES[author] ?? author)}</li>`;
    })
    .join('');
}

export function renderAboutCredits(): void {
  requireElement('#acerca-cuantos').textContent = formatNumber(catalog.points.length);
  requireElement('#acerca-misiones').textContent = formatNumber(
    catalog.points.filter((point) => point.isMission).length,
  );
  requireElement('#fuentes-lista').innerHTML = renderSourceCredits();
  requireElement('#glifos-lista').innerHTML = renderGlyphCredits();
}

async function eraseAllProgress(): Promise<void> {
  // With a session, the account album is reset too. If that fails, nothing is erased.
  if (isSyncingWithAccount() && !(await resetAccountAlbum())) {
    showToast('No pudimos borrar el progreso de tu cuenta. Revisa tu conexión y vuelve a intentar.');
    return;
  }
  const previouslyStuckIds = [...viewerState.stuckIds];
  viewerState.stuckIds = new Set();
  browserProgressStore.idsWithoutPoint = [];
  saveBrowserProgress();
  renderAlbumPage();
  previouslyStuckIds.forEach((id) => refreshPointMarker(getPoint(id)));
  requireElement<HTMLDialogElement>('#acerca').close();
  showToast(
    browserProgressStore.hasUnsavedChanges
      ? 'Álbum en blanco en esta página, pero no pudimos guardarlo.'
      : 'Progreso borrado. Álbum en blanco otra vez.',
  );
}

export function installAboutDialog(): void {
  // Erasing progress asks for a second tap: it cannot be undone.
  const eraseButton = requireElement('#reiniciar');
  let confirmationTimer: ReturnType<typeof setTimeout> | null = null;
  eraseButton.addEventListener('click', async () => {
    if (!confirmationTimer) {
      eraseButton.textContent = 'Toca otra vez para borrar todo';
      confirmationTimer = setTimeout(() => {
        eraseButton.textContent = ERASE_BUTTON_LABEL;
        confirmationTimer = null;
      }, CONFIRMATION_WINDOW_MS);
      return;
    }
    clearTimeout(confirmationTimer);
    confirmationTimer = null;
    eraseButton.textContent = ERASE_BUTTON_LABEL;
    await eraseAllProgress();
  });
}
