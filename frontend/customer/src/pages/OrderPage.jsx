import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { Check, Copy, Printer } from 'lucide-react';
import { homeRoute, ordersRoute } from '../routes/route.js';
import { useCustomerData } from '../services/use-customer-data.js';
import { Loading } from '../components/common/Loading.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { OrderDocument } from '../components/order/OrderDocument.jsx';
import { OrderDone } from '../components/order/OrderDone.jsx';
import { OrderProgress } from '../components/order/OrderProgress.jsx';

const toPage = { type: 'top', focus: 'heading' };
const toShop = { type: 'top', focus: 'brand' };

// The number of the order with a button to copy it. It says so for a moment after, and says nothing where the
// browser does not let a page copy.
function CopyNumber({ id }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(id).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, () => {});
  return <button type="button" className="order-done-copy" onClick={copy} aria-label={t('orderPage.copyLabel', { id })}>
    {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? t('orderPage.copied') : t('orderPage.copy')}
  </button>;
}

// The page the customer lands on after placing an order, on its own without the account menu.
// It keeps saying the order was sent when it is refreshed or opened again, unless the order was cancelled
// or is not found. The formal document stands beside it for printing.
export function OrderPage({ id, placed = false, navigate }) {
  const { t } = useTranslation();
  const view = useCustomerData('order', { id });
  const buyer = useCustomerData('account', {});
  const missing = view.error === 'order_not_found' || view.error === 'invalid_input';
  // Just placed, it shows at once. Later it waits for the order, to know that there is one.
  const sent = placed || Boolean(view.data && view.data.status !== '4');

  return <section className="store-section order-done" aria-labelledby="catalog-heading">
    <div className={sent ? 'order-done-head is-placed' : 'order-done-head'} role={placed ? 'status' : undefined}>
      {sent && <span className="order-done-badge" aria-hidden="true"><Check /></span>}
      <div className="order-done-title">
        <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{sent ? t('orderPage.placed') : t('orderPage.order', { id })}</h2>
        {sent && <p>{t('orderPage.received')}</p>}
      </div>
      {sent && <p className="order-done-number"><span>{t('orderPage.number')}</span><strong>{id}</strong><CopyNumber id={id} /></p>}
    </div>
    {view.data && <OrderProgress order={view.data} />}
    {missing ? <div className="store-empty">{t('orderPage.notFound')}</div> : <Loading view={view} failure={t('orderPage.loadFailed')} />}
    {view.data && <OrderDone order={view.data} />}
    <div className="order-done-actions">
      <RouteLink to={homeRoute} navigate={navigate} after={toShop} className="primary-button">{t('orderPage.continue')}</RouteLink>
      <RouteLink to={ordersRoute} navigate={navigate} after={toPage} className="secondary-button">{t('orderPage.mine')}</RouteLink>
      {view.data && <button type="button" className="secondary-button order-done-print" onClick={() => window.print()}><Printer aria-hidden="true" />{t('orderPage.print')}</button>}
    </div>
    {view.data && typeof document !== 'undefined' && createPortal(
      <div className="order-document-print"><OrderDocument order={view.data} buyer={buyer.data} /></div>, document.body)}
  </section>;
}
