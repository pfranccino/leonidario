// Asks the service worker (public/sw.js) to keep a copy of the site, so the map opens without a connection.
import { localizedPath } from '../../i18n/locale';
import { locale, text } from '../core/i18n';
import { catalog } from '../data/points-catalog';
import { TILES_BASE_URL } from '../data/tiles-inventory';
import { noteTextsUrls } from '../data/note-texts';
import { showToast } from '../ui/toast';

const BUILD_VERSION = import.meta.env['PUBLIC_VERSION'] as string | undefined;

/** The home page, which shows all of Leonida and is where the installed app opens, and one page per zone. */
const mapPages = (): string[] =>
  ['/', ...catalog.zones.map((zone) => `/${zone.id}`)].map((path) => localizedPath(path, locale));

const loadedUrls = (): string[] => performance.getEntriesByType('resource').map((entry) => entry.name);

/** Files this visit used that no page names in its HTML: the notes and, with a session, the account's code. */
function filesOutsideTheHtml(): string[] {
  const siteFilesPrefix = `${location.origin}/_astro/`;
  const usedFiles = loadedUrls()
    .filter((url) => url.startsWith(siteFilesPrefix))
    .map((url) => new URL(url).pathname);
  return [...usedFiles, ...noteTextsUrls(locale)];
}

const isSavingData = (): boolean =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

async function requestSiteCopy(): Promise<void> {
  await navigator.serviceWorker.register('/sw.js');
  const { active } = await navigator.serviceWorker.ready;
  // With data saver on nothing extra is downloaded: only a copy already saved is used.
  if (isSavingData()) return;
  active?.postMessage({
    type: 'guardar-copia',
    version: BUILD_VERSION,
    locale,
    pages: mapPages(),
    files: filesOutsideTheHtml(),
    tiles: loadedUrls().filter((url) => url.startsWith(TILES_BASE_URL)),
  });
}

/** Called with the map already on screen: the copy never competes with the first load. */
export function installOfflineCopy(): void {
  if (!import.meta.env.PROD || !BUILD_VERSION || !('serviceWorker' in navigator)) return;
  if (!navigator.onLine) showToast(text.app.offline);
  // Some private windows do not allow service workers: the site works the same, only with a connection.
  requestSiteCopy().catch(() => {});
}
