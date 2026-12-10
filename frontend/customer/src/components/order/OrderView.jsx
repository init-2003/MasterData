import React from 'react';
import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import { RouteLink } from '../common/RouteLink.jsx';
import { OrderProgress } from './OrderProgress.jsx';
import { statusName } from '../../utils/order-format.js';
import { OrderLines } from './OrderLines.jsx';
import { OrderSide } from './OrderSide.jsx';
import { purchaseOrderRoute } from '../../routes/route.js';

// One order opened from the list: the number and status, a table of its lines with the total, and
// where it goes. Only what the order records is shown.
export function OrderView({ order, navigate }) {
  const { t } = useTranslation();

  return <>
    <header className="order-view-head">
      <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('historyOrder.title', { id: order.id })}<span className="order-status" data-status={order.status}>{statusName(order)}</span></h2>
      {order.status !== '4' && <RouteLink to={purchaseOrderRoute(order.id)} navigate={navigate} after={{ type: 'top', focus: 'heading' }} className="order-view-document"><FileText aria-hidden="true" />{t('purchaseOrder.open')}</RouteLink>}
    </header>

    <OrderProgress order={order} />

    <OrderLines items={order.items} total={order.total} />

    <OrderSide order={order} className="order-view-side" />
  </>;
}
