import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleUserRound, LogOut } from 'lucide-react';
import { accountRoute, addressRoute, ordersRoute } from '../routes/route.js';
import { useDismiss } from '../services/use-dismiss.js';
import { useHoverOpen } from '../services/use-hover-open.js';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { AddressArt, OrdersArt, ProfileArt } from '../components/account/MenuArt.jsx';

const toPage = { type: 'top', focus: 'heading' };
const shortcuts = [
  { to: accountRoute, label: 'accountMenu.mine', Art: ProfileArt },
  { to: addressRoute, label: 'accountMenu.address', Art: AddressArt },
  { to: ordersRoute, label: 'accountMenu.orders', Art: OrdersArt },
];

// The account button of a signed-in customer and the menu that drops from it.
export function AccountDropdown({ customer, navigate, onSignOut }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useDismiss(open, setOpen, rootRef, buttonRef);
  const { pointAt, pointAway, press } = useHoverOpen(open, setOpen);

  return <div ref={rootRef} className={open ? 'account-dropdown is-open' : 'account-dropdown'} onPointerEnter={pointAt} onPointerLeave={pointAway}>
    <button ref={buttonRef} type="button" className="store-action" aria-expanded={open} aria-controls="account-dropdown-panel"
      onClick={press}>
      <CircleUserRound aria-hidden="true" />
      <span>{t('header.account')}</span>
    </button>
    <div id="account-dropdown-panel" className="account-dropdown-panel" hidden={!open}
      // Choosing anything in the menu closes it.
      onClick={(event) => { if (event.target.closest('a, button')) setOpen(false); }}>
      <AccountMenuContent customer={customer} navigate={navigate} onSignOut={onSignOut} />
    </div>
  </div>;
}

export function AccountMenuContent({ customer, navigate, onSignOut }) {
  const { t } = useTranslation();
  return <>
    <p className="account-dropdown-who">
      {customer.name
        ? <><strong>{customer.name}</strong><span>{t('accountMenu.customerId', { id: customer.id })}</span></>
        : <strong>{customer.id}</strong>}
    </p>
    <nav aria-label={t('accountMenu.label')}>
      <ul>
        {shortcuts.map(({ to, label, Art }) => <li key={label}>
          <RouteLink to={to} navigate={navigate} after={toPage}><Art /><span>{t(label)}</span></RouteLink>
        </li>)}
      </ul>
    </nav>
    <button type="button" className="account-dropdown-signout" onClick={onSignOut}>
      <LogOut aria-hidden="true" />{t('accountMenu.signOut')}
    </button>
  </>;
}
