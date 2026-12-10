import { t } from '../i18n/index.js';
// The page address holds what the customer is looking at, so refresh, back and shared links work.
// Each page has its own path. The web server answers every one of these paths with the same page,
// so a new path must also be added to deploy/router.php, web.config, .htaccess and the Apache example.
export const appBase = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');

export const homeRoute = Object.freeze({ view: 'home', q: '', type: '', page: 1, product: '', slug: '', order: '', status: '' });

// The list is of one type or of a search. There is no list of every product, so with neither it
// is the home page, and so is an old link to `/products/`. A type is in the path, `<type>/c/`, and the
// search and the page stay in the query: `<type>/c/?q=…&page=2`. A search with no type is `search/?q=…`.
export function listRoute(fields = {}) {
  const route = { ...homeRoute, view: 'list', ...fields };
  return route.type || route.q ? route : { ...homeRoute };
}

// The name of a product as a part of an address: its words joined by dashes, so that `น้ำหอม (1*12)` is
// `น้ำหอม-1-12`. It is for people to read; the system finds the product by its code.
export function productSlug(name) {
  const slug = String(name ?? '').normalize('NFC').split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean).join('-');
  const letters = [...slug];
  if (letters.length <= 80) return slug;
  // A long name is cut at a dash when there is one far enough in.
  const cut = letters.slice(0, 80).join('');
  const dash = cut.lastIndexOf('-');
  return dash > 40 ? cut.slice(0, dash) : cut;
}

// A code that can stand in a path as it is. Any other code, or a code of dots only, goes in the query.
const pathCode = /^(?!\.+$)[A-Za-z0-9._~-]{1,128}$/;

// One product: `<name>/p/<code>/`. The `p` says that it is a product, and the code is what names it, so the name
// may change or repeat without harm. A code that a path cannot carry stays in the query: `product/?id=<code>`.
export const productRoute = (product, name = '') => ({ ...homeRoute, view: 'product', product, slug: productSlug(name) });

// The customer's own pages.
export const accountViews = ['cart', 'checkout', 'orders', 'order', 'historyOrder', 'account', 'address'];
export const accountRoute = Object.freeze({ ...homeRoute, view: 'account' });
export const addressRoute = Object.freeze({ ...homeRoute, view: 'address' });
export const cartRoute = Object.freeze({ ...homeRoute, view: 'cart' });
export const checkoutRoute = Object.freeze({ ...homeRoute, view: 'checkout' });
export const ordersRoute = Object.freeze({ ...homeRoute, view: 'orders' });
// `order` is the page after placing an order; `historyOrder` is the same order opened from the list.
export const orderRoute = (order) => ({ ...homeRoute, view: 'order', order });
export const historyOrderRoute = (order) => ({ ...homeRoute, view: 'historyOrder', order });
export const purchaseOrderRoute = (order) => ({ ...homeRoute, view: 'purchaseOrder', order });

export function readOrderLink(location) {
  const route = parseRoute(location.pathname);
  if (route.view !== 'purchaseOrder') return null;
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('user') && !params.has('code')) return null;
  return { id: route.order, user: params.get('user') ?? '', code: params.get('code') ?? '' };
}

export function orderLinkHref({ id, user, code }, apiBase) {
  const url = new URL(apiBase + routeHref(purchaseOrderRoute(id), '/'));
  url.search = new URLSearchParams({ cususer: user, cuspass: code }).toString();
  return url.href;
}

// The tabs of the order list other than the first, which is the list with no status. The list's tab is in the address so that a refresh keeps it.
export const orderStatuses = ['doing', 'done', 'cancelled'];
const accountPaths = { cart: 'cart', checkout: 'checkout', account: 'customer/account', address: 'customer/account/address', orders: 'orders/history' };
// These words after `orders/` are pages, so they are never order numbers.
const orderWords = ['history', 'view'];
const orderNumber = /^[A-Za-z0-9-]{1,20}$/;
const loginPath = 'login';

// Splits an address into the page path inside the shop and its query.
function split(address, base) {
  const mark = address.indexOf('?');
  let path = mark < 0 ? address : address.slice(0, mark);
  if (path.startsWith(base)) path = path.slice(base.length);
  else if (`${path}/` === base) path = '';
  return { path: path.replace(/^\/+|\/+$/g, ''), params: new URLSearchParams(mark < 0 ? '' : address.slice(mark)) };
}

export function parseRoute(address, base = appBase) {
  const { path, params } = split(address, base);
  // Lengths match what the customer API accepts.
  const text = (name, maxLength) => (params.get(name) ?? '').trim().slice(0, maxLength);
  const q = text('q', 100);
  const type = text('type', 255);
  const parts = path.split('/');
  const status = orderStatuses.includes(params.get('status') ?? '') ? params.get('status') : '';
  const pageOf = () => {
    const rawPage = params.get('page') ?? '';
    return /^[1-9]\d{0,5}$/.test(rawPage) ? Number(rawPage) : 1;
  };
  const list = () => listRoute({ q, type, page: pageOf() });

  // A product: the name, `p`, and the code.
  if (parts.length === 3 && parts[1] === 'p') {
    try {
      const code = decodeURIComponent(parts[2]).trim();
      return code && code.length <= 128 ? { ...productRoute(code), slug: productSlug(decodeURIComponent(parts[0])) } : { ...homeRoute };
    } catch {
      return { ...homeRoute };
    }
  }
  // A type: the name and `c`. A search with no type is `search`.
  if (parts.length === 2 && parts[1] === 'c') {
    try {
      const named = decodeURIComponent(parts[0]).trim().slice(0, 255);
      return named ? listRoute({ q, type: named, page: pageOf() }) : { ...homeRoute };
    } catch {
      return { ...homeRoute };
    }
  }
  if (path === 'search') return list();
  // The way a product was written before: `product/<name>/<code>/`.
  if (parts[0] === 'product' && parts.length === 3) {
    try {
      const code = decodeURIComponent(parts[2]).trim();
      return code && code.length <= 128 ? { ...productRoute(code), slug: productSlug(decodeURIComponent(parts[1])) } : { ...homeRoute };
    } catch {
      return { ...homeRoute };
    }
  }
  if (path === 'product') {
    const id = text('id', 128);
    return id ? productRoute(id) : { ...homeRoute };
  }
  // Links from when details opened over the shop: `?product=` on the home page or the list.
  const linked = text('product', 128);
  if (linked && (path === '' || path === 'index.html' || path === 'products')) return productRoute(linked);
  // Older addresses of a type: in the path after `products/`, or in the query. Each is written the new way once it is open.
  if (parts[0] === 'products' && parts.length === 2) {
    try {
      const named = decodeURIComponent(parts[1]).trim().slice(0, 255);
      return named ? listRoute({ q, type: named, page: pageOf() }) : { ...homeRoute };
    } catch {
      return { ...homeRoute };
    }
  }
  if (path === 'products') return list();
  const view = Object.keys(accountPaths).find((name) => accountPaths[name] === path);
  if (view) return { ...homeRoute, view, status: view === 'orders' ? status : '' };
  // The list is `orders/history`; `orders` alone is the older address of it. An order opened from the list is `orders/view/<number>`.
  if (path === 'orders') return { ...homeRoute, view: 'orders', status };
  // The account pages used to be at `account` and `account/address`.
  if (path === 'account') return { ...homeRoute, view: 'account' };
  if (path === 'account/address') return { ...homeRoute, view: 'address' };
  // Accept the old order-first address as well as the canonical viewer-first address.
  if (parts.length === 3 && parts[0] === 'orders' && (parts[1] === 'purchase-order-viewer' || parts[2] === 'purchase-order-viewer')) {
    const number = parts[1] === 'purchase-order-viewer' ? parts[2] : parts[1];
    return orderNumber.test(number) ? purchaseOrderRoute(number) : { ...homeRoute };
  }
  if (path.startsWith('orders/view/')) {
    const number = path.slice('orders/view/'.length);
    return orderNumber.test(number) ? historyOrderRoute(number) : { ...homeRoute };
  }
  if (path.startsWith('orders/')) {
    const number = path.slice('orders/'.length);
    return orderNumber.test(number) && !orderWords.includes(number) ? orderRoute(number) : { ...homeRoute };
  }
  if (path !== '' && path !== 'index.html') return { ...homeRoute };

  // Links from before each page had its own path: the query on the home path said which page.
  const old = params.get('view') ?? '';
  if (accountViews.includes(old)) {
    const order = old === 'order' ? text('order', 20) : '';
    if (old !== 'order' || orderNumber.test(order)) return { ...homeRoute, view: old, order };
  }
  return list();
}

export function routeHref(route, base = appBase) {
  if (route.view === 'order') return `${base}orders/${encodeURIComponent(route.order)}/`;
  if (route.view === 'historyOrder') return `${base}orders/view/${encodeURIComponent(route.order)}/`;
  if (route.view === 'purchaseOrder') return `${base}orders/purchase-order-viewer/${encodeURIComponent(route.order)}/`;
  if (route.view === 'orders' && route.status) return `${base}${accountPaths.orders}/?${new URLSearchParams({ status: route.status })}`;
  if (accountPaths[route.view]) return `${base}${accountPaths[route.view]}/`;
  if (route.view === 'product') {
    if (route.slug && pathCode.test(route.product)) return `${base}${encodeURIComponent(route.slug)}/p/${route.product}/`;
    return `${base}product/?${new URLSearchParams({ id: route.product })}`;
  }
  const params = new URLSearchParams();
  const listing = route.view === 'list';
  // A type that a path can carry is in the path; any other stays in the query of `search`.
  const typeInPath = listing && route.type && !/[/\\]/.test(route.type) && !/^\.+$/.test(route.type);
  if (listing) {
    if (route.type && !typeInPath) params.set('type', route.type);
    if (route.q) params.set('q', route.q);
    if (route.page > 1) params.set('page', String(route.page));
  }
  const query = params.toString();
  const where = listing ? (typeInPath ? `${encodeURIComponent(route.type)}/c/` : 'search/') : '';
  return `${base}${where}${query ? `?${query}` : ''}`;
}

// Where a visitor is sent to sign in. It remembers the page they asked for.
export function loginHref(address, base = appBase) {
  if (split(address, base).path === loginPath) return address;
  const wanted = routeHref(parseRoute(address, base), base);
  return `${base}${loginPath}/${wanted === base ? '' : `?next=${encodeURIComponent(wanted)}`}`;
}

// Where to go after signing in. The remembered page is read as one of the shop's own pages,
// so a crafted link cannot send the customer to another site.
export function afterLoginHref(address, base = appBase) {
  const { path, params } = split(address, base);
  const wanted = path === loginPath ? params.get('next') ?? '' : address;
  return routeHref(parseRoute(wanted, base), base);
}

// The pages with a title of their own; the words are in the language files, under titles.
const accountTitles = ['cart', 'checkout', 'orders', 'account', 'address'];

export function pageTitle(route, productName) {
  if (productName) return `${productName} | SPTC`;
  if (route.view === 'purchaseOrder') return `SPTC-PO-${route.order}`;
  if (route.view === 'order' || route.view === 'historyOrder') return t('titles.order', { id: route.order });
  if (route.view === 'product') return t('titles.product');
  if (accountTitles.includes(route.view)) return `${t('titles.' + route.view)} | SPTC`;
  if (route.view !== 'list') return t('titles.home');
  if (route.q) return t('titles.search', { q: route.q });
  return `${route.type} | SPTC`;
}
