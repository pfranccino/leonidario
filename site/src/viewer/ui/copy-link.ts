import { text } from '../core/i18n';
import { showToast } from './toast';

export async function copyLink(url: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
    showToast(text.card.linkCopied);
  } catch {
    showToast(text.card.linkCopyFailed);
  }
}
