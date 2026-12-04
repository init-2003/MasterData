import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, X } from 'lucide-react';
import { display, number, price } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { cartPieces, cartTotal } from '../../store/cart-store.js';
import { useFadingDialog } from '../../services/use-fading-dialog.js';
import { ProductImage } from '../product/ProductImage.jsx';
import { CartMiniLine } from './CartMiniLine.jsx';

// Shown after a product has gone into the cart: that product, the whole cart with its amounts, and
// what it comes to. `onClosed(true)` means the customer chose to go to the cart.
export function AddedToCartDialog({ added, cart, store, onClosed }) {
  const { t } = useTranslation();
  const { dialogRef, close } = useFadingDialog();
  const goRef = useRef(null);
  const toCart = useRef(false);
  const items = cart?.items ?? [];
  const latest = items.find((item) => item.id === added.item.id);
  const name = display(added.item.name);
  const image = latest?.image || added.item.images?.[0] || '';
  const goToCart = () => {
    toCart.current = true;
    close();
  };

  // Focus on the way to the cart, which is what most customers press next.
  useEffect(() => { goRef.current?.focus(); }, []);
  // With the last product taken out there is nothing left to show.
  useEffect(() => { if (cart?.status === 'ready' && items.length === 0) close(); }, [cart?.status, items.length, close]);

  // The box that asks before a product goes lies inside this dialog, and React passes its close and
  // cancel events up to this one. Only the events of this dialog itself count.
  return <dialog ref={dialogRef} className="added-dialog" aria-label={t('addedDialog.label')}
    onClose={(event) => { if (event.target === event.currentTarget) onClosed(toCart.current); }}
    onCancel={(event) => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      close();
    }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <button type="button" className="added-close" onClick={close} aria-label={t('addedDialog.close')}><X aria-hidden="true" /></button>
    <div className="added-panel">
    <p className="sr-only" role="status">{t('addedDialog.status', { name })}</p>
    <div className="added-grid">
      <section className="added-latest" aria-labelledby="added-latest-title">
        <h2 id="added-latest-title">{t('addedDialog.latest')}</h2>
        <div className="added-latest-body">
          <span className="added-latest-image"><ProductImage src={productThumbUrl(image, 480)} /></span>
          <div>
            <p className="added-latest-name">{name}</p>
            <p className="added-latest-price">{added.item.price ? price(added.item.price) : ''}</p>
          </div>
        </div>
      </section>

      <section className="added-lines" aria-labelledby="added-lines-title">
        <h2 id="added-lines-title">
          <span>{t('addedDialog.inCart', { count: items.length })}</span>
          <button type="button" className="added-open" onClick={goToCart} aria-label={t('addedDialog.toCart')} title={t('addedDialog.toCart')}>
            <ExternalLink aria-hidden="true" />
          </button>
        </h2>
        <ul>{items.map((item) => <CartMiniLine key={item.id} item={item} store={store} />)}</ul>
      </section>

      <section className="added-total" aria-labelledby="added-total-title">
        <h2 id="added-total-title">{t('addedDialog.total')}</h2>
        <dl>
          <div><dt>{t('addedDialog.pieces')}</dt><dd>{number.format(cartPieces(items))}</dd></div>
          <div className="added-total-sum"><dt>{t('addedDialog.sum')}</dt><dd>{price(cartTotal(items))}</dd></div>
        </dl>
        <button type="button" className="added-continue" onClick={close}>{t('addedDialog.continue')}</button>
        <button ref={goRef} type="button" className="added-go" onClick={goToCart}>{t('addedDialog.toCart')}</button>
      </section>
    </div>
    </div>
  </dialog>;
}
