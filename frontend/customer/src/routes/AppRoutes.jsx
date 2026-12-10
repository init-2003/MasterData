import React from 'react';
import { AccountLayout } from '../layouts/AccountLayout.jsx';
import { AccountPage } from '../pages/AccountPage.jsx';
import { AddressPage } from '../pages/AddressPage.jsx';
import { CartPage } from '../pages/CartPage.jsx';
import { CheckoutPage } from '../pages/CheckoutPage.jsx';
import { HistoryOrderPage } from '../pages/HistoryOrderPage.jsx';
import { HomePage } from '../pages/HomePage.jsx';
import { OrderPage } from '../pages/OrderPage.jsx';
import { OrdersPage } from '../pages/OrdersPage.jsx';
import { ProductPage } from '../pages/ProductPage.jsx';
import { ProductListPage } from '../pages/ProductListPage.jsx';
import { cartRoute, checkoutRoute } from './route.js';

// These views share the account menu. One order opened from the list belongs to the order list.
const accountMenuKeys = { account: 'account', address: 'address', orders: 'orders', historyOrder: 'orders' };

// Shows the page for the current address. `accountView` is empty unless the customer is on
// one of their own pages; `home`, `list` and `product` carry what the catalog pages need.
export function AppRoutes({ route, navigate, account, cart, accountView, placedOrder, onPlaced, announce, home, list, product }) {
  if (route.view === 'product') {
    return <ProductPage key={route.product} id={route.product} navigate={navigate} {...product} />;
  }
  if (accountView === 'cart') {
    return <CartPage cart={cart} store={account.store} navigate={navigate} checkoutRoute={checkoutRoute} announce={announce} />;
  }
  if (accountView === 'checkout') {
    return <CheckoutPage customerId={account.customer.id} cart={cart} store={account.store} navigate={navigate} cartRoute={cartRoute} onPlaced={onPlaced} announce={announce} />;
  }
  // The page after placing an order stands on its own, without the account menu.
  if (accountView === 'order') {
    return <OrderPage key={route.order} id={route.order} placed={placedOrder === route.order} navigate={navigate} announce={announce} />;
  }
  const menuKey = accountMenuKeys[accountView];
  if (menuKey) {
    return <AccountLayout active={menuKey} navigate={navigate} onSignOut={account.signOut}>
      {accountView === 'account' && <AccountPage navigate={navigate} />}
      {accountView === 'address' && <AddressPage />}
      {accountView === 'orders' && <OrdersPage route={route} navigate={navigate} />}
      {accountView === 'historyOrder' && <HistoryOrderPage key={route.order} id={route.order} navigate={navigate} />}
    </AccountLayout>;
  }
  return route.view === 'list'
    ? <ProductListPage route={route} navigate={navigate} {...list} />
    : <HomePage navigate={navigate} {...home} />;
}
