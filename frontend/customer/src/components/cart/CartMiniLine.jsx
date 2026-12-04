import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { display, price, shownPrice } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { cartTotal } from '../../store/cart-store.js';
import { ProductImage } from '../product/ProductImage.jsx';
import { ConfirmRemove } from './ConfirmRemove.jsx';
import { QuantityStepper } from './QuantityStepper.jsx';

// A line of the cart in a small place: the picture with a small button to take it out, the name,
// and at the right what it comes to with its amount. The dialog after adding and the header's look at the cart use it.
export function CartMiniLine({ item, store }) {
  const { t } = useTranslation();
  const name = display(item.name);
  const [asking, setAsking] = useState(false);
  return <li className="added-line">
    <span className="added-line-image">
      <ProductImage src={productThumbUrl(item.image, 160)} />
      <button type="button" className="added-line-remove" onClick={() => setAsking(true)} aria-haspopup="dialog"
        aria-label={t('miniLine.remove', { name })} title={t('miniLine.removeTitle')}><X aria-hidden="true" /></button>
    </span>
    <span className="added-line-name">{name}</span>
    <span className="added-line-buy">
      <strong className="added-line-total">{item.orderable ? price(cartTotal([item])) : shownPrice(0)}</strong>
      <QuantityStepper item={item} name={name} store={store} />
    </span>
    {asking && <ConfirmRemove name={name} onClosed={(confirmed) => {
      setAsking(false);
      if (confirmed) store.remove(item.id);
    }} />}
  </li>;
}
