import React, { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import logoUrl from '../../../../shared/assets/sidebar-logo.jpg';
import { display, number, price } from '../../../../shared/utils/format.js';
import { amountWords, orderDate } from '../../utils/order-format.js';

const documentAmount = (value) => price(value).replace('฿', '');

// The formal document shared by the on-screen preview and the print layout.
export function OrderDocument({ order, buyer }) {
  const { t } = useTranslation();
  const documentRef = useRef(null);
  const fillerRef = useRef(null);
  const footerRef = useRef(null);
  const { company, delivery } = order;
  const companyAddress = company?.address?.replace(/[ \t]+(?=(?:ตำบล|แขวง))/, '\n');
  const buyerName = buyer?.businessName || delivery?.name;
  const taxLine = buyer?.tax && `${t('orderDocument.tax', { id: buyer.tax })}${buyer.branch ? t('orderDocument.branch', { branch: buyer.branch }) : ''}`;
  const address = [delivery?.address, delivery?.zip].filter(Boolean).join(' ');
  const remark = order.remark?.trim();

  useLayoutEffect(() => {
    const article = documentRef.current;
    const filler = fillerRef.current;
    const footer = footerRef.current;

    const fitTable = () => {
      const style = getComputedStyle(article);
      const pageHeight = parseFloat(style.minHeight);
      const bounds = article.getBoundingClientRect();
      if (!pageHeight || !bounds.width) return;

      // The preview is zoomed on narrow screens. Use unscaled dimensions for A4 printing.
      const unscale = parseFloat(style.width) / bounds.width;
      const contentHeight = (footer.getBoundingClientRect().bottom - bounds.top - filler.getBoundingClientRect().height) * unscale;
      // Allow for the browser rounding page dimensions and table borders during printing.
      const remaining = Math.floor(pageHeight - contentHeight - parseFloat(style.paddingBottom) - 3);
      const height = remaining > 0 ? remaining : 0;
      filler.style.height = `${height}px`;
      filler.hidden = height === 0;
    };

    fitTable();
    const observer = new ResizeObserver(fitTable);
    for (const section of article.children) observer.observe(section);
    return () => observer.disconnect();
  }, [order]);

  return <article ref={documentRef} className="order-document">
    <header className="doc-head">
      <div className="doc-seller">
        <img src={logoUrl} alt="" />
        {company && <div>
          {company.name && <strong>{company.name}</strong>}
          {companyAddress && <p className="doc-seller-address">{t('orderDocument.companyAddress', { address: companyAddress })}</p>}
          {company.taxId && <p>{t('orderDocument.tax', { id: company.taxId })}</p>}
          {company.phone && <p>{t('orderDocument.phone', { tel: company.phone })}</p>}
        </div>}
      </div>
      <h2 className="doc-title">{t('orderDocument.title')}</h2>
    </header>

    <div className="doc-details">
      <section>
        <h3>{t('orderDocument.customerDetails')}</h3>
        <dl>
          <div><dt>{t('orderDocument.customerName')}</dt>{' '}<dd>{buyerName}</dd></div>
          {delivery?.name && delivery.name !== buyerName && <div><dt>{t('orderDocument.recipient')}</dt>{' '}<dd>{delivery.name}</dd></div>}
          <div><dt>{t('orderDocument.place')}</dt>{' '}<dd>{address}</dd></div>
          <div><dt>{t('orderDocument.tel')}</dt>{' '}<dd>{delivery?.tel}</dd></div>
          <div><dt>{t('orderDocument.email')}</dt>{' '}<dd>{delivery?.email}</dd></div>
        </dl>
        {taxLine && <p>{taxLine}</p>}
      </section>
      <section>
        <h3>{t('orderDocument.orderDetails')}</h3>
        <dl>
          <div><dt>{t('orderDocument.number')}</dt>{' '}<dd>{order.id}</dd></div>
          <div><dt>{t('orderDocument.date')}</dt>{' '}<dd>{orderDate(order.date)}</dd></div>
        </dl>
      </section>
    </div>

    <table className="doc-lines">
      <colgroup>
        <col className="doc-col-sequence" />
        <col />
        <col className="doc-col-quantity-unit" span={2} />
        <col className="doc-col-money" span={2} />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">{t('orderDocument.seq')}</th><th scope="col">{t('orderDocument.item')}</th>
          <th scope="col">{t('orderDocument.qty')}</th><th scope="col">{t('orderDocument.unit')}</th><th scope="col">{t('orderDocument.unitPrice')}</th><th scope="col">{t('orderDocument.amount')}</th>
        </tr>
      </thead>
      <tbody className="doc-items">
        {order.items.map((item, index) => <tr key={`${item.id}-${index}`}>
          <td>{index + 1}</td>
          <td>{display(item.name)}</td>
          <td>{number.format(item.qty)}</td>
          <td>{item.unit && item.unit !== '-' ? item.unit : ''}</td>
          <td>{documentAmount(item.price)}</td>
          <td>{documentAmount(item.total)}</td>
        </tr>)}
      </tbody>
      <tbody className="doc-lines-filler" aria-hidden="true">
        <tr ref={fillerRef} hidden><td /><td /><td /><td /><td /><td /></tr>
      </tbody>
      <tbody className="doc-summary">
        <tr className="doc-total">
          <th scope="row" colSpan={5}>
            <div className="doc-total-label">
              <span className="doc-words">({amountWords(order.total)})</span>
              <strong>{t('orderDocument.total')}</strong>
            </div>
          </th>
          <td className="doc-total-amount">{documentAmount(order.total)}</td>
        </tr>
        <tr>
          <td className="doc-remark" colSpan={6}><strong>{t('orderDocument.remark')}</strong>{remark && ` ${remark}`}</td>
        </tr>
      </tbody>
    </table>

    <div className="doc-signs">
      <div><span /><p>{t('orderDocument.signBuyer')}</p><p>{t('orderDocument.dateLine')}</p></div>
      <div><span /><p>{t('orderDocument.signReceiver')}</p><p>{t('orderDocument.dateLine')}</p></div>
    </div>

    <footer ref={footerRef} className="doc-foot">
      {t('orderDocument.footer')}
    </footer>
  </article>;
}
