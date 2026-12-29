import { copyLink } from './copy-link';

/** Opens the system's share menu or, where there is none, copies the link. */
export async function shareLink({ title, text, url }: { title: string; text: string; url: string }): Promise<void> {
  if ('share' in navigator) {
    try {
      await navigator.share({ title: `${title} | Leonidario`, text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
      // If the system does not allow sharing, the link is copied.
    }
  }
  await copyLink(url);
}
