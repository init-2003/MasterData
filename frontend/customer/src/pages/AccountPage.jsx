import React from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { addressRoute, homeRoute, ordersRoute } from '../routes/route.js';
import { useCustomerData } from '../services/use-customer-data.js';
import { Loading } from '../components/common/Loading.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { AccountCard } from '../components/account/AccountCard.jsx';
import { AccountOverview } from '../components/account/AccountOverview.jsx';
import { AddressCard } from '../components/account/AddressCard.jsx';
import { EmptyOrders } from '../components/order/EmptyOrders.jsx';
import { OrderList } from '../components/order/OrderList.jsx';

const toPage = { type: 'top', focus: 'heading' };
const toShop = { type: 'top', focus: 'brand' };
const recentOrders = 5;

// The account at a glance: who the customer is, where orders go, and the latest orders. Each card
// has a button to the page that has all of it.
export function AccountPage({ navigate }) {
  const { t } = useTranslation();
  const view = useCustomerData('account', {});
  const orders = useCustomerData('orders', {});
  const recent = (orders.data?.items ?? []).slice(0, recentOrders);
  const open = (to, label) => <RouteLink to={to} navigate={navigate} after={toPage} className="card-button">
    {label}<ExternalLink aria-hidden="true" />
  </RouteLink>;

  return <section className="store-section account-page" aria-labelledby="catalog-heading">
    <h2 id="catalog-heading" className="section-heading" tabIndex={-1}>{t('accountMenu.mine')}</h2>
    <Loading view={view} failure={t('accountPage.loadFailed')} />
    {view.data && <>
      <AccountOverview profile={view.data} />
      <AddressCard profile={view.data} action={view.data.editable && open(addressRoute, t('accountPage.manage'))} />
    </>}
    <AccountCard title={t('accountPage.recent')} action={recent.length > 0 && open(ordersRoute, t('accountPage.showAll'))}>
      <Loading view={orders} failure={t('accountPage.ordersFailed')} />
      {orders.data && recent.length === 0 && <EmptyOrders title={t('accountPage.noOrders')}>
        <RouteLink to={homeRoute} navigate={navigate} after={toShop} className="primary-button">{t('accountPage.shop')}</RouteLink>
      </EmptyOrders>}
      {recent.length > 0 && <OrderList orders={recent} navigate={navigate} />}
    </AccountCard>
  </section>;
}
