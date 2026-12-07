/**
 * About dialog: a short case study of the concept. Opens from the header,
 * or straight away when the page is visited as `#about`, so a printed QR
 * code or a slide link can land on it.
 */

const HASH = '#about';

/** @param {HTMLDialogElement} dialog */
export function createAboutDialog(dialog) {
  const open = () => {
    if (!dialog.open) dialog.showModal();
  };

  dialog.querySelector('[data-action="close"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (window.location.hash === HASH) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });

  if (window.location.hash === HASH) open();
  return { open };
}
