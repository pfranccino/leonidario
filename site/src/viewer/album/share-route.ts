// Sharing the route in progress. The stops travel in the link itself, so nothing is stored or published anywhere; a
// guide is shared with its own address, which is short and explains the steps.
import { locale, pagePath, text } from '../core/i18n';
import { ROUTE_ID_SEPARATOR } from '../state/route-link';
import { viewerState } from '../state/viewer-state';
import { shareLink } from '../ui/share-link';
import { getRouteGuide } from './route-stops';

export async function shareRoute(): Promise<void> {
  const stopIds = viewerState.routeStopIds;
  if (!stopIds.length) return;
  const guide = getRouteGuide();
  if (guide) {
    const shareText = text.route.shareGuide(guide.names[locale], stopIds.length);
    return shareLink({ title: guide.names[locale], text: shareText, url: `${location.origin}${guide.paths[locale]}` });
  }
  const url = `${location.origin}${pagePath('/')}?recorrido=${stopIds.join(ROUTE_ID_SEPARATOR)}`;
  const shareText = text.route.shareRoute(stopIds.length);
  return shareLink({ title: shareText, text: shareText, url });
}
