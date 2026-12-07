import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingBag } from 'lucide-react';
import { AccountDropdown } from './AccountDropdown.jsx';
import { CartDropdown } from './CartDropdown.jsx';

function CartFace({ count }) {
  const { t } = useTranslation();
  return <>
    <span className="store-cart-icon" aria-hidden="true">
      <ShoppingBag />
      {/* A new key makes the count bump when it changes. */}
      <span key={count} className="store-cart-count">{count > 999 ? '999+' : count}</span>
    </span>
    <span>{t('header.cart')}</span>
  </>;
}

// The account and the cart of the signed-in customer.
export function HeaderActions({ account, cart, count, navigate }) {
  const { t } = useTranslation();
  const cartLabel = t('header.cartLabel', { count });
  return <div className="store-actions">
    <AccountDropdown customer={account.customer} navigate={navigate} onSignOut={account.signOut} />
    <CartDropdown cart={cart} store={account.store} label={cartLabel} navigate={navigate} onOpen={() => account.store.reload()}>
      <CartFace count={count} />
    </CartDropdown>
  </div>;
}
