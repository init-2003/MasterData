import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useFadingDialog } from '../../services/use-fading-dialog.js';

// Asks before a product leaves the cart. `onClosed(true)` means the customer chose to remove it.
export function ConfirmRemove({ name, onClosed }) {
  const { t } = useTranslation();
  const { dialogRef, close } = useFadingDialog();
  const cancelRef = useRef(null);
  const confirmed = useRef(false);
  // Runs after the dialog has opened, so Enter pressed at once keeps the product.
  useEffect(() => { cancelRef.current.focus(); }, []);

  return <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby="confirm-remove-title"
    aria-describedby="confirm-remove-name" onClose={(event) => { if (event.target === event.currentTarget) onClosed(confirmed.current); }}
    onCancel={(event) => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      close();
    }}
    // The panel fills the dialog, so a press on the dialog itself is on the dark page around it.
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="confirm-dialog-panel">
      <h3 id="confirm-remove-title">{t('confirmRemove.title')}</h3>
      <p id="confirm-remove-name" className="sr-only">{name}</p>
      <div className="confirm-dialog-actions">
        <button ref={cancelRef} type="button" className="confirm-dialog-cancel" onClick={close}>{t('confirmRemove.cancel')}</button>
        <button type="button" className="confirm-dialog-accept"
          onClick={() => {
            confirmed.current = true;
            close();
          }}>
          {t('confirmRemove.confirm')}
        </button>
      </div>
    </div>
  </dialog>;
}
