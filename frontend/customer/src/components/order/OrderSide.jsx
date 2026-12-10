import React from 'react';
import { useTranslation } from 'react-i18next';
import { price } from '../../../../shared/utils/format.js';
import { orderDate, statusName } from '../../utils/order-format.js';

// What an order comes to, where it goes and its remark, as cards. The page after ordering and the order opened from the
// list show them the same way. `className` is the layout the page gives them.
export function OrderSide({ order, className = 'order-done-side' }) {
  const { t } = useTranslation();
  const delivery = order.delivery;
  const place = delivery && [delivery.address, delivery.zip].filter(Boolean).join(' ');
  const contact = delivery && [delivery.tel, delivery.email].filter(Boolean);
  const shown = delivery && (delivery.name || place || contact.length);

  return <aside className={className}>
    <section className="order-view-card" aria-labelledby="order-done-summary">
      <h4 id="order-done-summary">{t('orderDone.summary')}</h4>
      <div className="order-done-rows">
        <p className="order-done-row"><span>{t('orderDone.status')}</span><span className="order-status" data-status={order.status}>{statusName(order)}</span></p>
        <p className="order-done-row"><span>{t('orderDone.orderedAt')}</span><span>{orderDate(order.date)}</span></p>
        <p className="order-done-row order-done-grand"><span>{t('orderDone.total')}</span><strong>{price(order.total)}</strong></p>
      </div>
    </section>
    {shown && <section className="order-view-card" aria-labelledby="order-done-ship">
      <h4 id="order-done-ship">{t('orderDone.ship')}</h4>
      {(delivery.name || place) && <div className="order-done-place">
        <p className="order-done-text">{[delivery.name && <strong key="n">{delivery.name}</strong>, place].filter(Boolean).flatMap((part, i) => i ? ['\n', part] : [part])}</p></div>}
      {contact.length > 0 && <div className="order-done-place"><p className="order-done-text">{contact.join('\n')}</p></div>}
    </section>}
    {order.remark && <section className="order-view-card" aria-labelledby="order-done-remark">
      <h4 id="order-done-remark">{t('orderDone.remark')}</h4>
      <p className="order-done-text">{order.remark}</p>
    </section>}
  </aside>;
}
