import React from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, MapPin, Phone } from 'lucide-react';
import { display, number, price } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { ProductImage } from '../product/ProductImage.jsx';
import { lineTotal, orderDate, paymentName, statusName } from '../../utils/order-format.js';

// What the shop does next, by how the order is paid. It says nothing of accounts or amounts the order does not hold.
const nextStep = { T: 'orderDone.nextT', M: 'orderDone.nextM' };

// The order just placed: its lines at the left, and at the right what it comes to, where it goes and what happens next.
export function OrderDone({ order }) {
  const { t } = useTranslation();
  const items = order.items ?? [];
  const delivery = order.delivery;
  const place = delivery && [delivery.address, delivery.zip].filter(Boolean).join(' ');
  const contact = delivery && [delivery.tel, delivery.email].filter(Boolean);
  const shown = delivery && (delivery.name || place || contact.length);

  return <div className="order-done-body">
    <section className="order-view-card order-done-lines" aria-labelledby="order-done-lines">
      <h4 id="order-done-lines">{t('orderDone.lines')}</h4>
      <ul className="order-card-lines">
        {items.map((item, index) => <li key={`${item.id}-${index}`}>
          <span className="order-card-image"><ProductImage src={productThumbUrl(item.image, 240)} /></span>
          <span className="order-card-name">{display(item.name)}<small>x{number.format(item.qty)}{item.unit && item.unit !== '-' ? ` ${item.unit}` : ''}</small></span>
          <strong className="order-card-price">{price(lineTotal(item))}</strong>
        </li>)}
      </ul>
      <p className="order-done-total"><span>{t('orderDone.total')}</span><strong>{price(order.total)}</strong></p>
    </section>

    <aside className="order-done-side">
      <section className="order-view-card" aria-labelledby="order-done-summary">
        <h4 id="order-done-summary">{t('orderDone.summary')}</h4>
        <div className="order-done-rows">
          <p className="order-done-row"><span>{t('orderDone.status')}</span><span className="order-status" data-status={order.status}>{statusName(order)}</span></p>
          <p className="order-done-row"><span>{t('orderDone.payment')}</span><span className="order-card-payment">{paymentName(order.payment)}</span></p>
          <p className="order-done-date"><Clock aria-hidden="true" />{orderDate(order.date)}</p>
        </div>
      </section>
      {shown && <section className="order-view-card" aria-labelledby="order-done-ship">
        <h4 id="order-done-ship">{t('orderDone.ship')}</h4>
        {(delivery.name || place) && <div className="order-done-place"><MapPin aria-hidden="true" />
          <p className="order-done-text">{[delivery.name && <strong key="n">{delivery.name}</strong>, place].filter(Boolean).flatMap((part, i) => i ? ['\n', part] : [part])}</p></div>}
        {contact.length > 0 && <div className="order-done-place"><Phone aria-hidden="true" /><p className="order-done-text">{contact.join('\n')}</p></div>}
      </section>}
      {order.remark && <section className="order-view-card" aria-labelledby="order-done-remark">
        <h4 id="order-done-remark">{t('orderDone.remark')}</h4>
        <p className="order-done-text">{order.remark}</p>
      </section>}
      {nextStep[order.payment] && <p className="order-done-next">{t(nextStep[order.payment])}</p>}
    </aside>
  </div>;
}
