// The share button of a guide's page. The address it shares is the canonical one, without what the visitor arrived with.
const shareButton = document.querySelector<HTMLButtonElement>('#compartir-guia');
const statusElement = document.querySelector<HTMLElement>('#compartir-guia-aviso');

async function shareGuide(button: HTMLButtonElement): Promise<void> {
  const url = `${location.origin}${location.pathname}`;
  const { titulo: title = '', texto: text = '', copiado: copied = '', fallo: failed = '' } = button.dataset;
  if ('share' in navigator) {
    try {
      await navigator.share({ title: `${title} | Leonidario`, text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
    }
  }
  const wasCopied = await navigator.clipboard.writeText(url).then(
    () => true,
    () => false,
  );
  if (statusElement) statusElement.textContent = wasCopied ? copied : failed;
}

if (shareButton) {
  shareButton.hidden = false;
  shareButton.addEventListener('click', () => void shareGuide(shareButton));
}
