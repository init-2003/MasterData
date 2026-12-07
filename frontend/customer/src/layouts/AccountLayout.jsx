import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogOut, Menu, X } from 'lucide-react';
import { accountRoute, addressRoute, ordersRoute } from '../routes/route.js';
import { RouteLink } from '../components/common/RouteLink.jsx';

export const accountMenu = [
  { key: 'account', label: 'accountMenu.mine', to: accountRoute },
  { key: 'address', label: 'titles.address', to: addressRoute },
  { key: 'orders', label: 'titles.orders', to: ordersRoute },
];

// The account pages: a menu beside the page. On narrow screens a button opens the menu above it.
export function AccountLayout({ active, navigate, onSignOut, children }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [active]);
  const current = accountMenu.find((item) => item.key === active) ?? accountMenu[0];

  return <div className="account-layout">
    <button type="button" className="account-menu-toggle" aria-expanded={open} aria-controls="account-menu"
      onClick={() => setOpen((value) => !value)}>
      <span>{t('accountLayout.menuOf', { name: t(current.label) })}</span>
      {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
    </button>
    <nav id="account-menu" className={open ? 'account-menu is-open' : 'account-menu'} aria-label={t('accountLayout.label')}>
      <ul>
        {accountMenu.map((item) => <li key={item.key}>
          <RouteLink to={item.to} navigate={navigate} after={{ type: 'top', focus: 'heading' }}
            aria-current={item.key === active ? 'page' : undefined}>{t(item.label)}</RouteLink>
        </li>)}
        <li>
          <button type="button" className="account-menu-signout" onClick={onSignOut}>
            <LogOut aria-hidden="true" />{t('accountMenu.signOut')}
          </button>
        </li>
      </ul>
    </nav>
    <div className="account-content">{children}</div>
  </div>;
}
