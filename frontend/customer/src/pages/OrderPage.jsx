import React from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, FileText } from 'lucide-react';
import { homeRoute, ordersRoute, purchaseOrderRoute } from '../routes/route.js';
import { useCustomerData } from '../services/use-customer-data.js';
import { Loading } from '../components/common/Loading.jsx';
import placedCheck from '../assets/order-placed-check.avif';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { OrderDone } from '../components/order/OrderDone.jsx';
import { OrderProgress } from '../components/order/OrderProgress.jsx';

const toPage = { type: 'top', focus: 'heading' };
const toShop = { type: 'top', focus: 'brand' };

// The number of the order with a button to copy it. The toast says it was copied, and nothing is said where the
// browser does not let a page copy.
function CopyNumber({ id, announce }) {
  const { t } = useTranslation();
  const copy = () => navigator.clipboard?.writeText(id).then(() => announce?.(t('orderPage.copied')), () => {});
  return <button type="button" className="order-done-copy" onClick={copy} aria-label={t('orderPage.copyLabel', { id })}>
    <Copy aria-hidden="true" />{t('orderPage.copy')}
  </button>;
}

// The page the customer lands on after placing an order, on its own without the account menu.
// It keeps saying the order was sent when it is refreshed or opened again, unless the order was cancelled
// or is not found.
export function OrderPage({ id, placed = false, navigate, announce }) {
  const { t } = useTranslation();
  const view = useCustomerData('order', { id });
  const missing = view.error === 'order_not_found' || view.error === 'invalid_input';
  // Just placed, it shows at once. Later it waits for the order, to know that there is one.
  const sent = placed || Boolean(view.data && view.data.status !== '4');

  return <section className="store-section order-done" aria-labelledby="catalog-heading">
    <div className={sent ? 'order-done-head is-placed' : 'order-done-head'} role={placed ? 'status' : undefined}>
      {sent && <span className="order-done-badge" aria-hidden="true"><img src={placedCheck} alt="" /></span>}
      <div className="order-done-title">
        <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{sent ? t('orderPage.placed') : t('orderPage.order', { id })}</h2>
        {sent && <p>{t('orderPage.received')}</p>}
      </div>
      {sent && <p className="order-done-number"><span>{t('orderPage.number')}</span><strong>{id}</strong><CopyNumber id={id} announce={announce} /></p>}
    </div>
    {view.data && <OrderProgress order={view.data} />}
    {missing ? <div className="store-empty">{t('orderPage.notFound')}</div> : <Loading view={view} failure={t('orderPage.loadFailed')} />}
    {view.data && <OrderDone order={view.data} />}
    <div className="order-done-actions">
      <RouteLink to={homeRoute} navigate={navigate} after={toShop} className="primary-button">{t('orderPage.continue')}</RouteLink>
      <RouteLink to={ordersRoute} navigate={navigate} after={toPage} className="secondary-button">{t('orderPage.mine')}</RouteLink>
      {view.data && view.data.status !== '4' && <RouteLink to={purchaseOrderRoute(id)} navigate={navigate} after={toPage} className="secondary-button order-done-document"><FileText aria-hidden="true" />{t('purchaseOrder.open')}</RouteLink>}
    </div>
  </section>;
}
