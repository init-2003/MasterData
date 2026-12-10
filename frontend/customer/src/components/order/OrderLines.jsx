import React from 'react';
import { useTranslation } from 'react-i18next';
import { display, number, price } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { ProductImage } from '../product/ProductImage.jsx';
import { lineTotal } from '../../utils/order-format.js';

// The lines of an order as a card: the picture, the name with the quantity, and what the line comes to. The page after
// ordering and the order opened from the list show them the same way. With `total` the card ends with what the lines come to.
export function OrderLines({ items, total }) {
  const { t } = useTranslation();
  return (
    <section className="order-view-card order-done-lines" aria-labelledby="order-done-lines">
      <h4 id="order-done-lines">{t('orderDone.lines')}</h4>
      <ul className="order-card-lines">
        {items.map((item, index) => <li key={`${item.id}-${index}`}>
          <span className="order-card-image"><ProductImage src={productThumbUrl(item.image, 240)} /></span>
          <span className="order-card-name">{display(item.name)}<small>x{number.format(item.qty)}{item.unit && item.unit !== '-' ? ` ${item.unit}` : ''}</small></span>
          <strong className="order-card-price">{price(lineTotal(item))}</strong>
        </li>)}
      </ul>
      {total !== undefined && <p className="order-view-total"><strong>{t('orderDone.grandTotal')}</strong><span>{price(total)}</span></p>}
    </section>
  );
}
