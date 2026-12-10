import './i18n/index.js';
import './styles/global.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Root } from './Root.jsx';
import { PurchaseOrderViewer } from './pages/PurchaseOrderPage.jsx';

const mount = document.getElementById('root');
const purchaseOrder = mount.dataset.purchaseOrder;
const root = createRoot(mount);
if (purchaseOrder) {
  const data = JSON.parse(purchaseOrder);
  mount.removeAttribute('data-purchase-order');
  document.title = `SPTC-PO-${data.order.id}`;
  root.render(<PurchaseOrderViewer id={data.order.id} document={data} documentOnly />);
} else {
  root.render(<Root />);
}
