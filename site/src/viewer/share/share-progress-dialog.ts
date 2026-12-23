// The "Compartir mi avance" dialog: shows the image before it goes anywhere, then shares it, saves it or copies the link.
import { requireElement } from '../core/dom';
import { pagePath, text } from '../core/i18n';
import { LEONIDA_ZONE_ID } from '../data/points-catalog';
import { copyLink } from '../ui/copy-link';
import { showToast } from '../ui/toast';
import { drawProgressImage, summaryTitle } from './progress-image';
import { summarizeProgress, type ProgressSummary } from './progress-summary';

const dialog = requireElement<HTMLDialogElement>('#compartir-avance');
const previewElement = requireElement<HTMLImageElement>('#avance-imagen');
const statusElement = requireElement('#avance-estado');
const shareButton = requireElement<HTMLButtonElement>('#avance-compartir');
const saveLink = requireElement<HTMLAnchorElement>('#avance-guardar');
const copyButton = requireElement<HTMLButtonElement>('#avance-copiar');

let imageFile: File | null = null;
let shareText = '';
let shareUrl = '';
/** Grows with each opening: a slow image of a previous one is dropped. */
let openingCount = 0;

const canShareImage = (file: File): boolean => 'canShare' in navigator && navigator.canShare({ files: [file] });

/** Opens the map on what the image counts. */
function linkTo({ zoneId, categoryId }: ProgressSummary): string {
  const url = new URL(pagePath(zoneId === LEONIDA_ZONE_ID ? '/' : `/${zoneId}`), location.origin);
  if (categoryId) url.searchParams.set('cat', categoryId);
  return url.href;
}

function clearImage(): void {
  if (previewElement.src) URL.revokeObjectURL(previewElement.src);
  previewElement.removeAttribute('src');
  previewElement.hidden = true;
  saveLink.removeAttribute('href');
  saveLink.hidden = true;
  shareButton.hidden = true;
  imageFile = null;
}

export async function openShareProgress(zoneId: string, categoryId: string | null): Promise<void> {
  const summary = summarizeProgress(zoneId, categoryId);
  const opening = (openingCount += 1);
  shareText = text.shareProgress.message(summary.stuck, summary.total, summaryTitle(summary));
  shareUrl = linkTo(summary);
  clearImage();
  statusElement.textContent = text.shareProgress.drawing;
  dialog.showModal();
  try {
    const blob = await drawProgressImage(summary);
    if (opening !== openingCount || !dialog.open) return;
    imageFile = new File([blob], text.shareProgress.fileName, { type: blob.type });
    previewElement.src = URL.createObjectURL(blob);
    previewElement.alt = shareText;
    previewElement.hidden = false;
    saveLink.href = previewElement.src;
    saveLink.download = text.shareProgress.fileName;
    saveLink.hidden = false;
    const canShare = canShareImage(imageFile);
    shareButton.hidden = !canShare;
    // Where the system shares no files (most computers), saving is the main action.
    saveLink.classList.toggle('boton-principal', !canShare);
    saveLink.classList.toggle('boton-secundario', canShare);
    statusElement.textContent = '';
  } catch {
    if (opening === openingCount) statusElement.textContent = text.shareProgress.drawFailed;
  }
}

async function shareImage(): Promise<void> {
  if (!imageFile) return;
  try {
    // The link goes inside the text: several apps drop "url" when there is a file.
    await navigator.share({ files: [imageFile], text: `${shareText} ${shareUrl}` });
    dialog.close();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
    showToast(text.shareProgress.shareFailed);
  }
}

export function installShareProgressDialog(): void {
  shareButton.addEventListener('click', () => void shareImage());
  copyButton.addEventListener('click', () => {
    dialog.close(); // the notice shows under an open dialog
    void copyLink(shareUrl);
  });
  dialog.addEventListener('close', clearImage);
}
