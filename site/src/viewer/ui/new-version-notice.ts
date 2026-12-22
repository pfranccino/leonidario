// New-version notice. The version is computed at build time from the contents of src/ and public/
// (astro.config.mjs) and published at /version.json. When the tab comes back, if it changed, a reload is offered;
// with unsaved changes the browser asks first (beforeunload).
import { showToast } from './toast';
import { text } from '../core/i18n';

const BUILD_VERSION = import.meta.env['PUBLIC_VERSION'] as string | undefined;
const MIN_CHECK_INTERVAL_MS = 5 * 60 * 1000;

let lastCheckMs = 0;

async function checkForNewVersion(): Promise<void> {
  if (!BUILD_VERSION || Date.now() - lastCheckMs < MIN_CHECK_INTERVAL_MS) return;
  lastCheckMs = Date.now();
  try {
    const response = await fetch('/version.json', { cache: 'no-store' });
    const { version } = (await response.json()) as { version?: string };
    if (version && version !== BUILD_VERSION) {
      showToast(text.app.newVersion, { action: { label: text.app.reload, run: () => location.reload() } });
    }
  } catch {
    /* offline: try again next time */
  }
}

export function installNewVersionNotice(): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForNewVersion();
  });
}
