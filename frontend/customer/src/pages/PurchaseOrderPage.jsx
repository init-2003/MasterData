import React, { useEffect, useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Loader } from '../components/common/Loader.jsx';
import { Loading } from '../components/common/Loading.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { OrderDocument } from '../components/order/OrderDocument.jsx';
import { historyOrderRoute, ordersRoute } from '../routes/route.js';
import { openOrderLink } from '../services/api.js';
import { useCustomerData } from '../services/use-customer-data.js';

const toHeading = { type: 'top', focus: 'heading' };

export function PurchaseOrderPage({ id, navigate }) {
  const { t } = useTranslation();
  const order = useCustomerData('order', { id });
  const buyer = useCustomerData('account', {});
  const missing = order.error === 'order_not_found' || order.error === 'invalid_input';
  // A cancelled order has no purchase order.
  const cancelled = order.data?.status === '4';
  const loading = order.loading || Boolean(order.data && buyer.loading);
  const ready = order.data && !loading && !cancelled;

  const back = <RouteLink to={missing ? ordersRoute : historyOrderRoute(id)} navigate={navigate} after={toHeading}
    className="secondary-button purchase-order-back" aria-label={t('purchaseOrder.back')}>
    <ArrowLeft aria-hidden="true" />
  </RouteLink>;

  return <PurchaseOrderViewer id={id} loading={loading} document={ready ? { order: order.data, buyer: buyer.data } : null} back={back}>
    {missing ? <p className="store-empty" role="status">{t('orderPage.notFound')}</p>
      : cancelled ? <p className="store-empty" role="status">{t('orderProgress.cancelled')}</p>
      : <Loading view={order} failure={t('orderPage.loadFailed')} />}
  </PurchaseOrderViewer>;
}

export function SharedPurchaseOrderPage({ link }) {
  const { t } = useTranslation();
  const [view, setView] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    window.document.title = `SPTC-PO-${link.id}`;
    openOrderLink(link, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setView({ data }); })
      .catch((error) => { if (!controller.signal.aborted) setView({ error: error.code || 'failed' }); });
    return () => controller.abort();
  }, [link, attempt]);
  const missing = ['order_link_unavailable', 'invalid_input'].includes(view.error);
  const retry = () => {
    setView({ loading: true });
    setAttempt((current) => current + 1);
  };
  return <PurchaseOrderViewer id={link.id} loading={view.loading} document={view.data}>
    {missing ? <p className="store-empty" role="status">{t('orderShare.unavailable')}</p>
      : <Loading view={{ ...view, retry }} failure={t('orderPage.loadFailed')} />}
  </PurchaseOrderViewer>;
}

export function PurchaseOrderViewer({ id, document, back, children, loading = false, documentOnly = false }) {
  const { t } = useTranslation();
  return <main className="purchase-order-viewer" aria-labelledby="catalog-heading">
    <header className={documentOnly ? 'sr-only' : 'purchase-order-toolbar'}>
      {!documentOnly && back}
      <h1 id="catalog-heading" tabIndex={-1}>{t('purchaseOrder.heading', { id })}</h1>
      {!documentOnly && document && <button type="button" className="primary-button" onClick={() => window.print()}>
        <Printer aria-hidden="true" />{t('purchaseOrder.print')}
      </button>}
    </header>
    <div className="purchase-order-notice">
      {loading ? <div className="purchase-order-loading" role="status">
        <Loader silent />
        <p>{t('purchaseOrder.loading')}</p>
      </div> : children}
    </div>
    {document && <div className="purchase-order-paper"><OrderDocument {...document} /></div>}
  </main>;
}
