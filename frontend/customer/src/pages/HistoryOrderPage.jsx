import React from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { ordersRoute } from '../routes/route.js';
import { useCustomerData } from '../services/use-customer-data.js';
import { Loading } from '../components/common/Loading.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { OrderDocument } from '../components/order/OrderDocument.jsx';
import { OrderView } from '../components/order/OrderView.jsx';

const toPage = { type: 'top', focus: 'heading' };

// One order opened from the list, inside the account pages. The page's title is the order's number
// once it has loaded. Beside the page there is the formal document, which only printing shows; it
// stands directly under the body so that printing can leave out everything else.
export function HistoryOrderPage({ id, navigate }) {
  const { t } = useTranslation();
  const view = useCustomerData('order', { id });
  const buyer = useCustomerData('account', {});
  const missing = view.error === 'order_not_found' || view.error === 'invalid_input';

  return <section className="store-section account-page order-view" aria-labelledby="catalog-heading">
    {view.data
      ? <OrderView order={view.data} onPrint={() => window.print()} />
      : <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('historyOrder.title', { id })}</h2>}
    {missing ? <div className="store-empty">{t('orderPage.notFound')}</div> : <Loading view={view} failure={t('orderPage.loadFailed')} />}
    <p><RouteLink to={ordersRoute} navigate={navigate} after={toPage} className="secondary-button">{t('historyOrder.back')}</RouteLink></p>
    {view.data && typeof document !== 'undefined' && createPortal(
      <div className="order-document-print"><OrderDocument order={view.data} buyer={buyer.data} /></div>, document.body)}
  </section>;
}
