import React from 'react';
import { useTranslation } from 'react-i18next';
import { display } from '../../../../shared/utils/format.js';
import { AccountCard } from './AccountCard.jsx';

// The delivery address. `onEdit` adds the button that edits it, and `action` goes at the top right.
export function AddressCard({ profile, onEdit, action }) {
  const { t } = useTranslation();
  return <AccountCard title={t('addressCard.title')} action={action} className="address-card">
    <div>
      <p className="address-name">{display(profile.name)}</p>
      <p>{profile.address || t('addressCard.none')}</p>
      {profile.zip && <p>{t('addressCard.zip', { zip: profile.zip })}</p>}
      {profile.tel && <p>{profile.tel}</p>}
      {profile.email && <p>{profile.email}</p>}
      {profile.editable
        ? onEdit && <button type="button" className="text-button" onClick={onEdit}>{t('addressCard.edit')}</button>
        : <p className="address-note">{t('addressCard.note')}</p>}
    </div>
  </AccountCard>;
}
