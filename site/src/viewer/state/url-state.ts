import { viewerState } from './viewer-state';

/** The address reflects the view: the open point, or the zone and category. The query names are public URLs. */
export function syncUrlWithView(): void {
  const url = new URL(location.href);
  url.search = '';
  if (viewerState.selectedPointId) {
    url.searchParams.set('punto', viewerState.selectedPointId);
  } else {
    url.searchParams.set('zona', viewerState.zoneId);
    if (viewerState.openCategoryId) url.searchParams.set('cat', viewerState.openCategoryId);
  }
  history.replaceState(null, '', url);
}
