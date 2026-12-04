import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { number } from '../../../shared/utils/format.js';
import { homeRoute, ordersRoute } from '../routes/route.js';
import { useCustomerData } from '../services/use-customer-data.js';
import { Loading } from '../components/common/Loading.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { EmptyOrders } from '../components/order/EmptyOrders.jsx';
import { OrderList } from '../components/order/OrderList.jsx';
import { inTab, orderTabs } from '../utils/order-format.js';

const toShop = { type: 'top', focus: 'brand' };
const pageSizes = [10, 20, 50];

export function OrdersPage({ route, navigate }) {
  const { t } = useTranslation();
  const view = useCustomerData('orders', {});
  // The open tab is kept in the address, so a refresh or a shared link has it too.
  const tab = route.status || 'all';
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const [page, setPage] = useState(1);
  const orders = view.data?.items ?? [];
  // Where the line under the open tab lies. It slides there, but not on the first showing.
  const listRef = useRef(null);
  const [line, setLine] = useState(null);
  const hasTabs = orders.length > 0;
  const inThisTab = orders.filter((order) => inTab(order, tab));
  const pages = Math.max(1, Math.ceil(inThisTab.length / pageSize));
  const current = Math.min(page, pages);
  const shown = inThisTab.slice((current - 1) * pageSize, current * pageSize);

  useLayoutEffect(() => {
    const place = () => {
      const open = listRef.current?.querySelector('[aria-selected="true"]');
      if (open) setLine({ left: open.offsetLeft, width: open.offsetWidth });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [tab, hasTabs]);

  const pick = (key) => {
    setPage(1);
    navigate({ ...ordersRoute, status: key === 'all' ? '' : key }, { replace: true });
  };
  // Left and right move between the tabs, as they do in any set of tabs.
  const move = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = orderTabs[(orderTabs.findIndex((item) => item.key === tab) + step + orderTabs.length) % orderTabs.length];
    pick(next.key);
    document.getElementById(`orders-tab-${next.key}`)?.focus();
  };

  return <section className="store-section account-page" aria-labelledby="catalog-heading">
    <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('titles.orders')}</h2>
    <Loading view={view} failure={t('accountPage.ordersFailed')} />
    {view.data && orders.length === 0 && <EmptyOrders title={t('accountPage.noOrders')}>
      <RouteLink to={homeRoute} navigate={navigate} after={toShop} className="primary-button">{t('accountPage.shop')}</RouteLink>
    </EmptyOrders>}
    {orders.length > 0 && <>
      <div ref={listRef} className={line ? 'order-tabs is-placed' : 'order-tabs'} role="tablist" aria-label={t('ordersPage.tabs')} onKeyDown={move}>
        {orderTabs.map((item) => <button key={item.key} type="button" role="tab" id={`orders-tab-${item.key}`}
          aria-selected={item.key === tab} aria-controls="orders-panel" tabIndex={item.key === tab ? 0 : -1}
          onClick={() => pick(item.key)}>{t(item.label)}</button>)}
        {line && <span className="order-tab-line" aria-hidden="true" style={{ '--tab-left': `${line.left}px`, '--tab-width': `${line.width}px` }} />}
      </div>
      <div id="orders-panel" role="tabpanel" aria-labelledby={`orders-tab-${tab}`}>
        {/* A new key each time the tab or the page changes, so the list fades in again. */}
        <div key={`${tab}-${current}-${pageSize}`} className="order-panel-body">
          {shown.length === 0
            ? <EmptyOrders title={t('ordersPage.noInTab')} />
            : <OrderList orders={shown} navigate={navigate} />}
        </div>
      </div>
      <footer className="order-footer">
        <span>{t('ordersPage.count', { count: inThisTab.length })}</span>
        <div className="order-footer-controls">
          <label>{t('ordersPage.show')}
            <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>
              {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
            {t('ordersPage.perPage')}
          </label>
          {pages > 1 && <div className="pagination-controls">
            <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)} aria-label={t('list.previousPage')}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <span>{t('list.page', { page: number.format(current), total: number.format(pages) })}</span>
            <button type="button" disabled={current >= pages} onClick={() => setPage(current + 1)} aria-label={t('list.nextPage')}>
              <ChevronRight aria-hidden="true" />
            </button>
          </div>}
        </div>
      </footer>
    </>}
  </section>;
}
