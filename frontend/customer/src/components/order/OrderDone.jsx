import React from 'react';
import { OrderLines } from './OrderLines.jsx';
import { OrderSide } from './OrderSide.jsx';

// The order just placed: its lines at the left, and at the right what it comes to, where it goes and what happens next.
export function OrderDone({ order }) {
  const items = order.items ?? [];

  return <div className="order-done-body">
    <OrderLines items={items} total={order.total} />

    <OrderSide order={order} />
  </div>;
}
