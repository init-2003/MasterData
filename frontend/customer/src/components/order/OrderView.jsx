import React from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Printer } from 'lucide-react';
import { display, number, price } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { ProductImage } from '../product/ProductImage.jsx';
import { OrderProgress } from './OrderProgress.jsx';
import { orderDate, paymentName, statusName } from '../../utils/order-format.js';

// One order opened from the list: the number and status, a table of its lines with the total, and
// where it goes and how it is paid. Only what the order records is shown.
export function OrderView({ order, onPrint }) {
  const { t } = useTranslation();
  const delivery = order.delivery;
  const address = delivery && [delivery.name, delivery.address && [delivery.address, delivery.zip].filter(Boolean).join(' '),
    delivery.tel && t('orderView.phone', { tel: delivery.tel }), delivery.email].filter(Boolean);

  return <>
    <header className="order-view-head">
      <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('historyOrder.title', { id: order.id })}<span className="order-status" data-status={order.status}>{statusName(order)}</span></h2>
      <p><CalendarDays aria-hidden="true" />{t('orderView.date', { date: orderDate(order.date) })}</p>
      {onPrint && <button type="button" className="order-view-print" onClick={onPrint}><Printer aria-hidden="true" />{t('orderView.print')}</button>}
    </header>

    <OrderProgress order={order} />

    <section className="order-view-card" aria-labelledby="order-lines-title">
      <h4 id="order-lines-title">{t('orderView.lines')}</h4>
      <div className="order-view-scroll">
        <table className="order-lines">
          <thead>
            <tr>
              <th scope="col">{t('orderView.name')}</th><th scope="col">{t('orderView.code')}</th><th scope="col">{t('orderView.price')}</th>
              <th scope="col">{t('orderView.qty')}</th><th scope="col">{t('orderView.sum')}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, index) => <tr key={`${item.id}-${index}`}>
              <th scope="row" data-label={t('orderView.name')}>
                <span className="order-line-name">
                  <span className="order-line-image"><ProductImage src={productThumbUrl(item.image, 120)} /></span>
                  <span>{display(item.name)}</span>
                </span>
              </th>
              <td data-label={t('orderView.code')}>{display(item.id)}</td>
              <td data-label={t('orderView.price')}>{price(item.price)}</td>
              <td data-label={t('orderView.qty')}>{number.format(item.qty)}{item.unit && item.unit !== '-' ? ` ${item.unit}` : ''}</td>
              <td data-label={t('orderView.sum')}>{price(item.total)}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="order-view-total"><span>{t('orderView.total')}</span><strong>{price(order.total)}</strong></p>
    </section>

    <section className="order-view-card" aria-labelledby="order-info-title">
      <h4 id="order-info-title">{t('orderView.info')}</h4>
      <div className="order-view-info">
        {address && <div>
          <h5>{t('orderView.ship')}</h5>
          <p>{address.join('\n')}</p>
        </div>}
        <div>
          <h5>{t('orderView.payment')}</h5>
          <p>{paymentName(order.payment)}</p>
        </div>
        {order.remark && <div>
          <h5>{t('orderView.remark')}</h5>
          <p>{order.remark}</p>
        </div>}
      </div>
    </section>
  </>;
}
