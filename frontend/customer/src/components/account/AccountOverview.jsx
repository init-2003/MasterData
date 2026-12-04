import React from 'react';
import { useTranslation } from 'react-i18next';
import { display } from '../../../../shared/utils/format.js';
import { AccountCard } from './AccountCard.jsx';

function Rows({ title, rows }) {
  return <section className="account-rows">
    <h4>{title}</h4>
    <dl>
      {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{display(value)}</dd></div>)}
    </dl>
  </section>;
}

// The customer's account in one card: who they are and how to reach them, and the tax details.
export function AccountOverview({ profile }) {
  const { t } = useTranslation();
  return <AccountCard title={t('accountOverview.title')}>
    <div className="account-columns">
      <Rows title={t('accountOverview.contact')} rows={[
        [t('accountOverview.customerName'), profile.businessName || t('accountOverview.noName')],
        [t('accountOverview.customerId'), profile.customerId],
        [t('accountOverview.contactPerson'), profile.contact],
        [t('accountOverview.tel'), profile.tel],
        [t('accountOverview.email'), profile.email],
        [t('accountOverview.fax'), profile.fax],
      ]} />
      <Rows title={t('accountOverview.tax')} rows={[
        [t('accountOverview.taxId'), profile.tax],
        [t('accountOverview.branch'), profile.branch],
        [t('accountOverview.invoiceName'), profile.businessName],
        [t('accountOverview.type'), profile.type],
      ]} />
    </div>
  </AccountCard>;
}
