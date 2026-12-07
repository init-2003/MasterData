import React, { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n/index.js';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { postCustomer } from '../../services/api.js';
import { LineField } from '../common/LineField.jsx';

export function addressError(error) {
  if (error.code === 'profile_changed') return t('addressDialog.changed');
  if (error.code === 'invalid_input') return t('addressDialog.invalid');
  return t('addressDialog.failed');
}

// Field sizes follow what the API accepts. They stand and look as on the order form.
const fields = [
  { name: 'name', label: 'addressDialog.name', maxLength: 200, missing: 'checkout.missingName', autoComplete: 'name' },
  { name: 'address', label: 'addressDialog.address', maxLength: 255, missing: 'checkout.missingAddress', autoComplete: 'street-address', multiline: true },
  { name: 'zip', label: 'addressDialog.zip', maxLength: 5, autoComplete: 'postal-code', inputMode: 'numeric' },
  { name: 'tel', label: 'addressDialog.tel', maxLength: 255, missing: 'checkout.missingTel', autoComplete: 'tel', type: 'tel' },
];

export function AddressDialog({ profile, onClose, onSaved }) {
  const { t: translate } = useTranslation();
  const dialogRef = useRef(null);
  const [form, setForm] = useState(() => ({
    name: profile.name.slice(0, 200), address: profile.address, zip: profile.zip, tel: profile.tel,
  }));
  const [state, setState] = useState({ busy: false, error: '' });
  const [problems, setProblems] = useState({});
  const inputs = useRef({});

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const update = (name) => (event) => {
    const { value } = event.currentTarget;
    setForm((current) => ({ ...current, [name]: value }));
    setProblems((current) => ({ ...current, [name]: undefined }));
  };
  const close = () => dialogRef.current.close();

  const submit = async (event) => {
    event.preventDefault();
    if (state.busy) return;
    const wrong = fields.filter(({ name, missing }) => missing && !form[name].trim());
    setProblems(Object.fromEntries(wrong.map(({ name, missing }) => [name, translate(missing)])));
    if (wrong.length) {
      inputs.current[wrong[0].name]?.focus();
      return;
    }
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
    <form onSubmit={submit} noValidate>
      <header>
        <h3 id="address-dialog-heading">{translate('addressDialog.title')}</h3>
        <button type="button" className="icon-button" onClick={close} aria-label={translate('addressDialog.close')}><X aria-hidden="true" /></button>
      </header>
      {state.error && <p className="store-alert" role="alert">{state.error}</p>}
      {fields.map(({ name, label, missing, ...field }) => <LineField key={name} id={`address-${name}`} {...field}
        label={missing ? translate(label) : `${translate(label)} ${translate('addressDialog.optional')}`} required={Boolean(missing)}
        problem={problems[name]} value={form[name]} onChange={update(name)} inputRef={(node) => { inputs.current[name] = node; }} />)}
      <footer>
        <button type="button" className="secondary-button" onClick={close} disabled={state.busy}>{translate('addressDialog.cancel')}</button>
        <button type="submit" className="primary-button" disabled={state.busy}>{state.busy ? translate('addressDialog.saving') : translate('addressDialog.save')}</button>
      </footer>
    </form>
  </dialog>;
}
