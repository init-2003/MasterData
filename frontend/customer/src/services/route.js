// The page address holds what the customer is looking at, so refresh, back and shared links work.
// It uses the query string only, which any static web server can serve.
export const homeRoute = Object.freeze({ view: 'home', q: '', type: '', page: 1, product: '' });

export function listRoute(fields = {}) {
  return { ...homeRoute, view: 'list', ...fields };
}

export function parseRoute(search) {
  const params = new URLSearchParams(search);
  // Lengths match what the customer API accepts.
  const text = (name, maxLength) => (params.get(name) ?? '').trim().slice(0, maxLength);
  const q = text('q', 100);
  const type = text('type', 255);
  const product = text('product', 128);
  if (params.get('view') !== 'all' && !q && !type) return { ...homeRoute, product };
  const rawPage = params.get('page') ?? '';
  const page = /^[1-9]\d{0,5}$/.test(rawPage) ? Number(rawPage) : 1;
  return listRoute({ q, type, page, product });
}

export function routeHref(route) {
  const params = new URLSearchParams();
  if (route.view === 'list') {
    for (const name of ['type', 'q']) if (route[name]) params.set(name, route[name]);
    if (params.size === 0) params.set('view', 'all');
    if (route.page > 1) params.set('page', String(route.page));
  }
  if (route.product) params.set('product', route.product);
  const query = params.toString();
  return query ? `?${query}` : './';
}

export function pageTitle(route, productName) {
  if (productName) return `${productName} | SPTC.`;
  if (route.view !== 'list') return 'SPTC. สินค้าและโปรโมชัน';
  if (route.q) return `ผลการค้นหา "${route.q}" | SPTC.`;
  return `${route.type || 'สินค้าทั้งหมด'} | SPTC.`;
}
