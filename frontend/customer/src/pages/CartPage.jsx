import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Lock, RefreshCw, Trash2 } from 'lucide-react';
import { display, price, shownPrice } from '../../../shared/utils/format.js';
import { productThumbUrl } from '../../../shared/utils/image-url.js';
import { cartTotal } from '../store/cart-store.js';
import { leaveMs, prefersReducedMotion } from '../utils/motion.js';
import { homeRoute } from '../routes/route.js';
import { ConfirmRemove } from '../components/cart/ConfirmRemove.jsx';
import { EmptyCart } from '../components/cart/EmptyCart.jsx';
import { QuantityStepper } from '../components/cart/QuantityStepper.jsx';
import { ProductImage } from '../components/product/ProductImage.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { Loader } from '../components/common/Loader.jsx';

const toList = { type: 'top', focus: 'heading' };
const known = (value) => (value && value !== '-' ? value : '');

// A line total with a small currency sign beside large digits.
function BigPrice({ value }) {
  const text = price(value);
  return text.startsWith('฿') ? <><small>฿</small>{text.slice(1)}</> : text;
}

function CartLine({ item, store }) {
  const { t } = useTranslation();
  const name = display(item.name);
  const brand = known(item.brand);
  const unit = known(item.unit);
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState(false);
  // The line folds away first. The timer is left running if the page changes, so the product still goes.
  const remove = () => {
    if (prefersReducedMotion() || store.getState().status !== 'ready') {
      store.remove(item.id);
      return;
    }
    setLeaving(true);
    setTimeout(() => {
      store.remove(item.id);
      setLeaving(false);
    }, leaveMs);
  };
  return <li className={leaving ? 'cart-line is-leaving' : 'cart-line'}>
    <span className="cart-line-image"><ProductImage src={productThumbUrl(item.image, 480)} /></span>
    <div className="cart-line-info">
      {brand && <p className="cart-line-brand">{brand}</p>}
      <p className="cart-line-name">{name}</p>
      <p className="cart-line-price"><span className="sr-only">{t('cartPage.price')}</span>{shownPrice(item.price)}{unit && <span> / {unit}</span>}</p>
      {!item.orderable && <p className="cart-line-warning">{t('cartPage.noPrice')}</p>}
    </div>
    <button type="button" className="cart-line-remove" onClick={() => setAsking(true)} disabled={leaving}
      aria-haspopup="dialog" aria-label={t('miniLine.remove', { name })} title={t('miniLine.removeTitle')}><Trash2 aria-hidden="true" /></button>
    {asking && <ConfirmRemove name={name} onClosed={(confirmed) => {
      setAsking(false);
      if (confirmed) remove();
    }} />}
    <div className="cart-line-buy">
      <p className="cart-line-total">
        <span className="sr-only">{t('cartPage.total')}</span>{item.orderable
          ? <span key={cartTotal([item])} className="flash"><BigPrice value={cartTotal([item])} /></span> : <BigPrice value={0} />}
      </p>
      <QuantityStepper item={item} name={name} store={store} />
    </div>
  </li>;
}

const refreshTurnMs = 700;

export function CartPage({ cart, store, navigate, checkoutRoute, announce }) {
  const { t } = useTranslation();
  // Another device may have changed the cart since it was loaded.
  useEffect(() => { store.reload(); }, [store]);
  const [updating, setUpdating] = useState(false);

  const blocked = cart.items.some((item) => !item.orderable);
  const total = price(cartTotal(cart.items));
  const pieceCount = cart.items.reduce((sum, item) => sum + item.qty, 0);
  const piecesText = t('cartPage.pieces', { count: pieceCount });
  const empty = cart.status === 'ready' && cart.items.length === 0;
  const filled = cart.items.length > 0;

  // Sends changes still waiting, then reads the latest cart and prices. The arrows turn while it works,
  // and for at least one full turn, so that a quick answer still shows that something happened.
  const update = async () => {
    setUpdating(true);
    const turn = prefersReducedMotion() ? Promise.resolve() : new Promise((done) => { setTimeout(done, refreshTurnMs); });
    const [ok] = await Promise.all([store.flush().then((sent) => sent && store.reload()), turn]);
    setUpdating(false);
    if (ok) announce(t('cartPage.updated'));
    else announce(t('cartPage.updateFailed'), 'error');
  };

  return <section className="store-section cart-page" aria-labelledby="catalog-heading">
    <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('cartPage.title')}</h2>
    {cart.error && <p className="store-alert" role="alert">{cart.error}</p>}
    {cart.status === 'loading' && !filled && <div className="store-loading" aria-busy="true">
      <Loader />
    </div>}
    {cart.status === 'error' && <div className="store-alert" role="alert">
      {t('cartPage.loadFailed')} <button type="button" onClick={() => store.reload()}>{t('common.tryAgain')}</button>
    </div>}
    {empty && <EmptyCart navigate={navigate} />}

    {filled && <div className="cart-board">
      <div className="cart-main">
        <div className="cart-card">
          <ul className="cart-lines">
            {cart.items.map((item) => <CartLine key={item.id} item={item} store={store} />)}
          </ul>
        </div>
        <div className="cart-footer">
          <RouteLink to={homeRoute} navigate={navigate} after={{ type: 'top' }} className="cart-footer-action">
            <ChevronLeft aria-hidden="true" />{t('cartPage.continue')}
          </RouteLink>
          <button type="button" className={updating ? 'cart-footer-action is-updating' : 'cart-footer-action'} onClick={update} disabled={updating}>
            <RefreshCw aria-hidden="true" />{t('cartPage.update')}
          </button>
          <p role="status">{cart.saving ? t('cartPage.saving') : ''}</p>
        </div>
      </div>
      <aside className="cart-side" aria-label={t('cartPage.sideLabel')}>
        <div className="cart-card cart-mine">
          <div className="cart-delivery">
            <h3>{t('cartPage.mine')}</h3>
          </div>
          <p className="cart-total">{t('cartPage.summaryPieces', { pieces: piecesText })} <strong key={total} className="flash">{total}</strong></p>
        </div>
        {cart.status === 'ready' && !blocked
          ? <RouteLink to={checkoutRoute} navigate={navigate} after={toList} className="next-button">
            <Lock aria-hidden="true" />{t('cartPage.next')}
          </RouteLink>
          : <button type="button" className="next-button" disabled><Lock aria-hidden="true" />{t('cartPage.next')}</button>}
        {/* Only the amounts the order really has: there are no discounts, delivery fee or tax lines. */}
        <div className="cart-card cart-summary">
          <header className="cart-summary-head">
            <h3>{t('cartPage.summary')}</h3>
            <span>{piecesText}</span>
          </header>
          <dl>
            <div><dt>{t('cartPage.subtotal')}</dt><dd>{total}</dd></div>
            <div className="cart-summary-total"><dt>{t('cartPage.all', { pieces: piecesText })}</dt><dd key={total} className="flash">{total}</dd></div>
          </dl>
        </div>
      </aside>
    </div>}
  </section>;
}
