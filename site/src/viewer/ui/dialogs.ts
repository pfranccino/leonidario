// Opening and closing the page's <dialog> elements from [data-abre] and [data-cierra] links and buttons.
import { openSearch } from './search-dialog';

export function installDialogs(): void {
  document.addEventListener('click', (event) => {
    const target = event.target as Element;
    const opener = target.closest<HTMLElement>('[data-abre]');
    if (opener) {
      event.preventDefault();
      const dialog = document.getElementById(opener.dataset['abre'] ?? '');
      if (dialog instanceof HTMLDialogElement) {
        dialog.showModal();
        if (dialog.id === 'buscador') openSearch();
      }
    }
    if (target.closest('[data-cierra]')) target.closest('dialog')?.close();
  });
  // A click on the backdrop closes the dialog.
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
}
