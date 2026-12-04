import React from 'react';
import { useTranslation } from 'react-i18next';
import { display, price } from '../../../../shared/utils/format.js';
import { historyOrderRoute } from '../../routes/route.js';
import { RouteLink } from '../common/RouteLink.jsx';
import { orderDay, statusName } from '../../utils/order-format.js';

const toPage = { type: 'top', focus: 'heading' };

// The orders as a table: number, date, who it goes to, the total, the status and the way to open it.
// On a narrow screen each row becomes a block, and the labels come from `data-label`.
export function OrderList({ orders, navigate }) {
  const { t } = useTranslation();
  return <div className="order-table-wrap">
    <table className="order-table">
      <thead>
        <tr>
          <th scope="col">{t('orderList.number')}</th>
          <th scope="col">{t('orderList.date')}</th>
          <th scope="col">{t('orderList.shipTo')}</th>
          <th scope="col">{t('orderList.total')}</th>
          <th scope="col">{t('orderList.status')}</th>
          <th scope="col">{t('orderList.action')}</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => <tr key={order.id}>
          <th scope="row" data-label={t('orderList.number')}>{order.id}</th>
          <td data-label={t('orderList.date')}>{orderDay(order.date)}</td>
          <td data-label={t('orderList.shipTo')}>{display(order.shipTo)}</td>
          <td data-label={t('orderList.total')}>{price(order.total)}</td>
          <td data-label={t('orderList.status')}><span className="order-status" data-status={order.status}>{statusName(order)}</span></td>
          <td data-label={t('orderList.action')}>
            <RouteLink to={historyOrderRoute(order.id)} navigate={navigate} after={toPage} className="order-table-link">{t('orderList.view')}</RouteLink>
          </td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}
