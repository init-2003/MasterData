import React, { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n/index.js';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { postCustomer } from '../../services/api.js';

export function addressError(error) {
  if (error.code === 'profile_changed') return t('addressDialog.changed');
  if (error.code === 'invalid_input') return t('addressDialog.invalid');
  if (error.code === 'profile_edit_disabled') return t('addressDialog.disabled');
  return t('addressDialog.failed');
}

// Field sizes follow what the API accepts.
export function AddressDialog({ profile, onClose, onSaved }) {
  const { t: translate } = useTranslation();
  const dialogRef = useRef(null);
  const [form, setForm] = useState(() => ({
    name: profile.name.slice(0, 200), address: profile.address, zip: profile.zip, tel: profile.tel,
  }));
  const [state, setState] = useState({ busy: false, error: '' });

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const update = (name) => (event) => {
    const { value } = event.currentTarget;
    setForm((current) => ({ ...current, [name]: value }));
  };
  const close = () => dialogRef.current.close();

  const submit = async (event) => {
    event.preventDefault();
    if (state.busy) return;
    setState({ busy: true, error: '' });
    try {
      await postCustomer('save-address', { revision: profile.revision, ...form });
      onSaved();
      close();
    } catch (error) {
      setState({ busy: false, error: addressError(error) });
      // Shows the latest details behind the dialog.
      if (error.code === 'profile_changed') onSaved(false);
    }
  };

  return <dialog ref={dialogRef} className="form-dialog" aria-labelledby="address-dialog-heading" onClose={onClose}>
    <form onSubmit={submit}>
      <header>
        <h3 id="address-dialog-heading">{translate('addressDialog.title')}</h3>
        <button type="button" className="icon-button" onClick={close} aria-label={translate('addressDialog.close')}><X aria-hidden="true" /></button>
      </header>
      {state.error && <p className="store-alert" role="alert">{state.error}</p>}
      <label className="field"><span>{translate('addressDialog.name')}</span>
        <input value={form.name} onChange={update('name')} maxLength={200} required autoComplete="name" /></label>
      <label className="field"><span>{translate('addressDialog.address')}</span>
        <textarea rows={3} value={form.address} onChange={update('address')} maxLength={255} required autoComplete="street-address" /></label>
      <div className="field-pair">
        <label className="field"><span>{translate('addressDialog.zip')} <em>{translate('addressDialog.optional')}</em></span>
          <input value={form.zip} onChange={update('zip')} maxLength={5} inputMode="numeric" autoComplete="postal-code" /></label>
        <label className="field"><span>{translate('addressDialog.tel')}</span>
          <input type="tel" value={form.tel} onChange={update('tel')} maxLength={255} required autoComplete="tel" /></label>
      </div>
      <footer>
        <button type="button" className="secondary-button" onClick={close} disabled={state.busy}>{translate('addressDialog.cancel')}</button>
        <button type="submit" className="primary-button" disabled={state.busy}>{state.busy ? translate('addressDialog.saving') : translate('addressDialog.save')}</button>
      </footer>
    </form>
  </dialog>;
}
