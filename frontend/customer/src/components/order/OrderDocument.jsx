import React from 'react';
import { useTranslation } from 'react-i18next';
import logoUrl from '../../../../shared/assets/sidebar-logo.jpg';
import { display, number, price } from '../../../../shared/utils/format.js';
import { amountWords, orderDate, paymentName, statusName } from '../../utils/order-format.js';

// The order as a formal A4 document, for printing or saving as a PDF. It is not shown on screen. It
// says only what the order and the customer's record hold, and what the seller put in the .env.
export function OrderDocument({ order, buyer }) {
  const { t } = useTranslation();
  const { company, delivery } = order;
  const buyerName = buyer?.businessName || delivery?.name;
  const taxLine = buyer?.tax && `${t('orderDocument.tax', { id: buyer.tax })}${buyer.branch ? t('orderDocument.branch', { branch: buyer.branch }) : ''}`;
  const place = delivery && [delivery.name, [delivery.address, delivery.zip].filter(Boolean).join(' '),
    delivery.tel && t('orderDocument.phone', { tel: delivery.tel }), delivery.email].filter(Boolean);

  return <article className="order-document" aria-hidden="true">
    <header className="doc-head">
      <div className="doc-seller">
        <img src={logoUrl} alt="" />
        {company && <div>
          {company.name && <strong>{company.name}</strong>}
          {company.address && <p>{company.address}</p>}
          {company.taxId && <p>{t('orderDocument.tax', { id: company.taxId })}</p>}
          {company.phone && <p>{t('orderDocument.phone', { tel: company.phone })}</p>}
        </div>}
      </div>
      <div className="doc-title">
        <h1>{t('orderDocument.title')}</h1>
        <p>PURCHASE ORDER</p>
        <dl>
          <div><dt>{t('orderDocument.number')}</dt><dd>{order.id}</dd></div>
          <div><dt>{t('orderDocument.date')}</dt><dd>{orderDate(order.date)}</dd></div>
          <div><dt>{t('orderDocument.status')}</dt><dd>{statusName(order)}</dd></div>
          <div><dt>{t('orderDocument.payment')}</dt><dd>{paymentName(order.payment)}</dd></div>
        </dl>
      </div>
    </header>

    <div className="doc-parties">
      <section>
        <h2>{t('orderDocument.buyer')}</h2>
        <p>
          {buyerName && <strong>{buyerName}</strong>}
          {buyer?.customerId && <span>{t('orderDocument.customerId', { id: buyer.customerId })}</span>}
          {taxLine && <span>{taxLine}</span>}
        </p>
      </section>
      {place && <section>
        <h2>{t('orderDocument.place')}</h2>
        <p>{place.map((line, index) => <span key={index}>{line}</span>)}</p>
      </section>}
    </div>

    <table className="doc-lines">
      <thead>
        <tr>
          <th scope="col">{t('orderDocument.seq')}</th><th scope="col">{t('orderDocument.code')}</th><th scope="col">{t('orderDocument.item')}</th>
          <th scope="col">{t('orderDocument.qty')}</th><th scope="col">{t('orderDocument.unit')}</th><th scope="col">{t('orderDocument.unitPrice')}</th><th scope="col">{t('orderDocument.amount')}</th>
        </tr>
      </thead>
      <tbody>
        {order.items.map((item, index) => <tr key={`${item.id}-${index}`}>
          <td>{index + 1}</td>
          <td>{display(item.id)}</td>
          <td>{display(item.name)}</td>
          <td>{number.format(item.qty)}</td>
          <td>{item.unit && item.unit !== '-' ? item.unit : ''}</td>
          <td>{price(item.price)}</td>
          <td>{price(item.total)}</td>
        </tr>)}
      </tbody>
    </table>

    <div className="doc-total">
      <p className="doc-words">({amountWords(order.total)})</p>
      <p className="doc-sum"><span>{t('orderDocument.total')}</span><strong>{price(order.total)}</strong></p>
    </div>

    {order.remark && <p className="doc-remark"><strong>{t('orderDocument.remark')}</strong> {order.remark}</p>}

    <div className="doc-signs">
      <div><span /><p>{t('orderDocument.signBuyer')}</p><p>{t('orderDocument.dateLine')}</p></div>
      <div><span /><p>{t('orderDocument.signReceiver')}</p><p>{t('orderDocument.dateLine')}</p></div>
    </div>

    <footer className="doc-foot">
      {t('orderDocument.footer')}
    </footer>
  </article>;
}
