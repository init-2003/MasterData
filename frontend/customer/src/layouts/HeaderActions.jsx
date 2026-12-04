import React from 'react';
import { useTranslation } from 'react-i18next';
import { CircleUserRound, ShoppingBag } from 'lucide-react';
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

// The account and the cart for a signed-in customer. While customer accounts are off,
// both buttons only say that the system is not open yet and the cart count stays at zero.
export function HeaderActions({ announce, account = null, cart = null, count = 0, navigate }) {
  const { t } = useTranslation();
  const signedIn = Boolean(account);
  const cartLabel = t('header.cartLabel', { count });
  return <div className="store-actions">
    {signedIn
      ? <AccountDropdown customer={account.customer} navigate={navigate} onSignOut={account.signOut} />
      : <button type="button" className="store-action" onClick={() => announce(t('header.signInNotice'), 'error')}>
        <CircleUserRound aria-hidden="true" />
        <span>{t('header.signIn')}</span>
      </button>}
    {signedIn
      ? <CartDropdown cart={cart} store={account.store} label={cartLabel} navigate={navigate} onOpen={() => account.store.reload()}>
        <CartFace count={count} />
      </CartDropdown>
      : <button type="button" className="store-action store-action-cart" aria-label={cartLabel}
        onClick={() => announce(t('header.cartNotice'), 'error')}>
        <CartFace count={count} />
      </button>}
  </div>;
}
