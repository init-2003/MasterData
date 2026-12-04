import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { price } from '../../../shared/utils/format.js';
import { cartRoute } from '../routes/route.js';
import { cartTotal } from '../store/cart-store.js';
import { useDismiss } from '../services/use-dismiss.js';
import { useHoverOpen } from '../services/use-hover-open.js';
import { CartMiniLine } from '../components/cart/CartMiniLine.jsx';
import { CartArt } from '../components/cart/EmptyCart.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';

const toPage = { type: 'top', focus: 'heading' };

// A look at the cart from the header: what is in it, with the amount of each line to change or take out, what it
// all comes to, and the way to the cart page.
export function CartPreview({ cart, store, navigate }) {
  const { t } = useTranslation();
  const items = cart?.items ?? [];
  // Until the cart has loaded, an empty list does not mean the cart is empty.
  const waiting = items.length === 0 && cart?.status !== 'ready';

  return <>
    <div className="cart-preview-head">
      <p><strong>{t('cartPreview.title')}</strong><span>{t('cartPreview.count', { count: items.length })}</span></p>
      <RouteLink to={cartRoute} navigate={navigate} after={toPage} className="cart-preview-open" aria-label={t('cartPreview.toCart')} title={t('cartPreview.toCart')}>
        <ExternalLink aria-hidden="true" />
      </RouteLink>
    </div>
    {cart?.error && <p className="cart-preview-note is-error" role="alert">{cart.error}</p>}
    {waiting && <p className="cart-preview-note">
      {cart?.status === 'error' ? t('cartPreview.failed') : t('cartPreview.loading')}
    </p>}
    {!waiting && items.length === 0 && <div className="cart-preview-empty">
      <CartArt className="cart-preview-art" />
      <strong>{t('cartPreview.emptyTitle')}</strong>
      <p>{t('cartPreview.emptyText')}</p>
    </div>}
    {items.length > 0 && <>
      <ul className="cart-preview-lines">
        {items.map((item) => <CartMiniLine key={item.id} item={item} store={store} />)}
      </ul>
      <p className="cart-preview-total"><span>{t('cartPreview.total')}</span><strong>{price(cartTotal(items))}</strong></p>
    </>}
    <RouteLink to={cartRoute} navigate={navigate} after={toPage} className="cart-preview-go">{t('cartPreview.toCart')}</RouteLink>
  </>;
}

// The cart button of a signed-in customer and the look at the cart that drops from it.
// `onOpen` reads the latest cart and prices.
export function CartDropdown({ cart, store, label, navigate, onOpen, children }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useDismiss(open, setOpen, rootRef, buttonRef);
  const { pointAt, pointAway, press } = useHoverOpen(open, setOpen, onOpen);

  return <div ref={rootRef} className={open ? 'cart-dropdown is-open' : 'cart-dropdown'} onPointerEnter={pointAt} onPointerLeave={pointAway}>
    <button ref={buttonRef} type="button" className="store-action store-action-cart" aria-label={label}
      aria-expanded={open} aria-controls="cart-dropdown-panel"
      onClick={press}>
      {children}
    </button>
    <div id="cart-dropdown-panel" className="cart-dropdown-panel" hidden={!open}
      // Following the link closes it.
      onClick={(event) => { if (event.target.closest('a')) setOpen(false); }}>
      {open && <CartPreview cart={cart} store={store} navigate={navigate} />}
    </div>
  </div>;
}
