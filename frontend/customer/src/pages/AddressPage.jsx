import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCustomerData } from '../services/use-customer-data.js';
import { Loading } from '../components/common/Loading.jsx';
import { AddressCard } from '../components/account/AddressCard.jsx';
import { AddressDialog } from '../components/account/AddressDialog.jsx';

export function AddressPage() {
  const { t } = useTranslation();
  const view = useCustomerData('account', {});
  // The details being edited, kept while the page behind reloads.
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState(false);

  return <section className="store-section account-page" aria-labelledby="catalog-heading">
    <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('titles.address')}</h2>
    {saved && <p className="order-placed" role="status">{t('accountPage.saved')}</p>}
    <Loading view={view} failure={t('accountPage.loadFailed')} />
    {view.data && <AddressCard profile={view.data} onEdit={() => { setSaved(false); setEditing(view.data); }} />}
    {editing && <AddressDialog profile={editing} onClose={() => setEditing(null)}
      onSaved={(ok = true) => { setSaved(ok); view.retry(); }} />}
  </section>;
}
