import { expect, it } from 'vitest';
import {
  accountRoute, addressRoute, afterLoginHref, cartRoute, checkoutRoute, historyOrderRoute, homeRoute, listRoute, loginHref, orderRoute, ordersRoute,
  orderLinkHref, parseRoute, productRoute, productSlug, purchaseOrderRoute, readOrderLink, routeHref,
} from '../../customer/src/routes/route.js';

it('creates an API link and reads credentials from older shop links', () => {
  const link = { id: 'ORD69000001', user: 'buyer+1', code: 'a'.repeat(128) };
  const url = new URL(orderLinkHref(link, 'https://api.example.com/sptc'));
  expect(url.pathname).toBe('/sptc/orders/purchase-order-viewer/ORD69000001/');
  expect(url.searchParams.get('cususer')).toBe(link.user);
  expect(url.searchParams.get('cuspass')).toBe(link.code);
  const viewer = new URL('/orders/ORD69000001/purchase-order-viewer/', 'https://shop.example.com');
  viewer.hash = new URLSearchParams({ user: link.user, code: link.code }).toString();
  expect(readOrderLink(viewer)).toEqual(link);
  expect(readOrderLink(new URL(viewer.hash, 'https://shop.example.com/cart/'))).toBeNull();
});

it('gives every page its own path, with and without a subfolder', () => {
  const pages = [
    [homeRoute, ''], [listRoute({ type: 'a' }), 'a/c/'], [cartRoute, 'cart/'], [checkoutRoute, 'checkout/'], [accountRoute, 'customer/account/'],
    [addressRoute, 'customer/account/address/'], [ordersRoute, 'orders/history/'], [orderRoute('ORD69000001'), 'orders/ORD69000001/'],
    [historyOrderRoute('ORD69000001'), 'orders/view/ORD69000001/'],
    [purchaseOrderRoute('ORD69000001'), 'orders/purchase-order-viewer/ORD69000001/'],
  ];
  for (const base of ['/', '/sptc/']) {
    for (const [route, path] of pages) {
      expect(routeHref(route, base)).toBe(base + path);
      expect(parseRoute(base + path, base)).toEqual(route);
      // The last slash is optional.
      expect(parseRoute((base + path).replace(/(.)\/$/, '$1'), base)).toEqual(route);
    }
  }
  const filtered = listRoute({ type: 'สบู่', q: 'ส้ม', page: 2 });
  expect(routeHref(filtered)).toMatch(/^\/[^/?]+\/c\/\?q=.+&page=2$/);
  expect(parseRoute(routeHref(filtered))).toEqual(filtered);
  // A product code stays in the query, so any character in it survives.
  for (const code of ['000001', 'A/1 #2&x', 'สบู่-01']) {
    expect(routeHref(productRoute(code), '/sptc/')).toMatch(/^\/sptc\/product\/\?id=[^/#]+$/);
    expect(parseRoute(routeHref(productRoute(code)))).toEqual(productRoute(code));
  }
  expect(parseRoute('/product?id=7')).toEqual(productRoute('7'));
  expect(parseRoute('/product/')).toEqual(homeRoute);
  // The list can also be asked for as its history.
  expect(parseRoute('/orders/history/')).toEqual(ordersRoute);
  expect(parseRoute('/orders/')).toEqual(ordersRoute);
  // The open tab of the order list is in the address, and an unknown one is left out.
  expect(parseRoute('/orders/history/?status=doing')).toEqual({ ...ordersRoute, status: 'doing' });
  expect(parseRoute('/orders/history/?status=pay')).toEqual(ordersRoute);
  expect(routeHref({ ...ordersRoute, status: 'cancelled' })).toBe('/orders/history/?status=cancelled');
  expect(parseRoute('/orders/history/?status=all')).toEqual(ordersRoute);
  expect(parseRoute('/orders/history/?status=x')).toEqual(ordersRoute);
  expect(routeHref(ordersRoute)).toBe('/orders/history/');
  // The older addresses of the account pages still open them.
  expect(parseRoute('/account/')).toEqual(accountRoute);
  expect(parseRoute('/account/address/')).toEqual(addressRoute);
  expect(parseRoute('/orders/view/ORD69000001/')).toEqual(historyOrderRoute('ORD69000001'));
  for (const unknown of ['/nothing/', '/orders/a/b/', '/orders/purchase-order-viewer/', '/orders/purchase-order-viewer/%3Cx%3E/', '/orders/purchase-order-viewer/1/extra/', '/orders/%3Cx%3E/purchase-order-viewer/', '/orders/1/purchase-order-viewer/extra/', '/orders/%3Cx%3E/', '/history/', '/history/orders/ORD69000001/', '/orders/view/', '/orders/view/a/b/', '/orders/view/%3Cx%3E/', '/orders/history/ORD69000001/', '/cart/extra']) expect(parseRoute(unknown)).toEqual(homeRoute);
});

it('moves links saved before the new paths to the same page', () => {
  const moved = (address) => routeHref(parseRoute(address));
  expect(moved('/?view=cart')).toBe('/cart/');
  expect(moved('/?view=order&order=ORD69000001')).toBe('/orders/ORD69000001/');
  expect(moved('/orders/ORD69000001/purchase-order-viewer/')).toBe('/orders/purchase-order-viewer/ORD69000001/');
  expect(moved('/?view=all&page=3')).toBe('/');
  expect(moved('/?type=a&product=7')).toBe('/product/?id=7');
  expect(moved('/products/?q=a&page=2&product=7')).toBe('/product/?id=7');
  expect(moved('/?product=7')).toBe('/product/?id=7');
  expect(moved('/index.html')).toBe('/');
});

it('remembers the wanted page through sign-in without leaving the shop', () => {
  expect(loginHref('/')).toBe('/login/');
  expect(loginHref('/cart/')).toBe('/login/?next=%2Fcart%2F');
  expect(loginHref('/login/?next=%2Fcart%2F')).toBe('/login/?next=%2Fcart%2F');
  expect(afterLoginHref(loginHref('/orders/ORD69000001/'))).toBe('/orders/ORD69000001/');
  const viewer = '/orders/purchase-order-viewer/ORD69000001/';
  expect(afterLoginHref(loginHref(viewer))).toBe(viewer);
  expect(afterLoginHref(loginHref('/products/?q=a'))).toBe('/search/?q=a');
  expect(afterLoginHref(loginHref('/?product=7'))).toBe('/product/?id=7');
  expect(afterLoginHref('/login/')).toBe('/');
  for (const next of ['https://evil.example/', '//evil.example/cart/', 'javascript:alert(1)', '/\\evil.example', '/login/?next=%2Fcart%2F']) {
    const target = afterLoginHref(`/login/?next=${encodeURIComponent(next)}`);
    expect(target.startsWith('/') && !target.startsWith('//')).toBe(true);
    expect(target).not.toContain('evil');
  }
  expect(loginHref('/sptc/cart/', '/sptc/')).toBe('/sptc/login/?next=%2Fsptc%2Fcart%2F');
  expect(afterLoginHref('/sptc/login/?next=%2Fsptc%2Fcart%2F', '/sptc/')).toBe('/sptc/cart/');
});

it('puts the name and then the code of a product in its address', () => {
  const name = 'น้ำหอม คอสโม่ สีเหลือง กลิ่นคล้ายบริทนี่ (1*12)';
  const slug = 'น้ำหอม-คอสโม่-สีเหลือง-กลิ่นคล้ายบริทนี่-1-12';
  expect(productSlug(name)).toBe(slug);
  const href = routeHref(productRoute('0010001', name));
  expect(href).toBe(`/${encodeURIComponent(slug)}/p/0010001/`);
  // The code names the product; the name read back is only what the link said.
  expect(parseRoute(href)).toEqual({ ...productRoute('0010001'), slug });
  expect(parseRoute(href).product).toBe('0010001');
  // A link with the name of the day before, or with none, still opens the product.
  expect(parseRoute('/ชื่อเก่า/p/0010001/').product).toBe('0010001');
  // The way a product was written before is still read, and is written the new way once it is open.
  expect(parseRoute('/product/ชื่อเก่า/0010001/').product).toBe('0010001');
  expect(routeHref(parseRoute(`/product/${encodeURIComponent(slug)}/0010001/`))).toBe(href);
  expect(parseRoute('/product/?id=0010001')).toEqual(productRoute('0010001'));
  expect(routeHref(productRoute('0010001'))).toBe('/product/?id=0010001');
  expect(routeHref(productRoute('0010001', name), '/sptc/')).toBe(`/sptc/${encodeURIComponent(slug)}/p/0010001/`);
});

it('keeps a code a path cannot carry in the query, and rejects a broken address', () => {
  for (const code of ['JN000042/1', 'TF 2581', 'อัพ0001', '..']) {
    const href = routeHref(productRoute(code, 'สบู่'));
    expect(href).toMatch(/^\/product\/\?id=/);
    expect(parseRoute(href).product).toBe(code);
  }
  for (const bad of ['/product/a/', '/product/a/b/c/', '/product/a/%E0%A4%A/', '/product//', '/a/p/', '/p/0010001/', '/%E0%A4%A/p/1/', '//p/1/']) expect(parseRoute(bad)).toEqual(homeRoute);
});

it('makes the readable part of an address from a name', () => {
  expect(productSlug('')).toBe('');
  expect(productSlug('.')).toBe('');
  expect(productSlug('  สบู่  /  สมุนไพร  ')).toBe('สบู่-สมุนไพร');
  expect(productSlug('A&B 50%')).toBe('A-B-50');
  const long = productSlug(Array.from({ length: 30 }, (_, i) => `คำ${i}`).join(' '));
  expect([...long].length).toBeLessThanOrEqual(80);
  expect(long.endsWith('-')).toBe(false);
});

it('puts the type of a list in the path and keeps the search and the page in the query', () => {
  const type = 'เครื่องสำอาง';
  expect(routeHref(listRoute({ type }))).toBe(`/${encodeURIComponent(type)}/c/`);
  expect(routeHref(listRoute({ type, q: 'น้ำหอม', page: 2 }))).toBe(`/${encodeURIComponent(type)}/c/?${new URLSearchParams({ q: 'น้ำหอม', page: '2' })}`);
  // A search with no type is at `search`.
  expect(routeHref(listRoute({ q: 'a' }))).toBe('/search/?q=a');
  expect(parseRoute('/search/?q=a')).toEqual(listRoute({ q: 'a' }));
  expect(parseRoute('/search/')).toEqual(homeRoute);
  expect(routeHref(listRoute({ type }), '/sptc/')).toBe(`/sptc/${encodeURIComponent(type)}/c/`);
  for (const route of [listRoute({ type }), listRoute({ type, q: 'น้ำหอม', page: 2 }), listRoute({ type: 'ว่าง สบู่' })]) expect(parseRoute(routeHref(route))).toEqual(route);
  // The older address, with the type in the query, opens the same list and is written the new way.
  expect(parseRoute(`/products/?type=${encodeURIComponent(type)}`)).toEqual(listRoute({ type }));
  expect(routeHref(parseRoute(`/products/?type=${encodeURIComponent(type)}&page=3`))).toBe(`/${encodeURIComponent(type)}/c/?page=3`);
  expect(parseRoute(`/products/${encodeURIComponent(type)}/`)).toEqual(listRoute({ type }));
  expect(routeHref(parseRoute(`/products/${encodeURIComponent(type)}/`))).toBe(`/${encodeURIComponent(type)}/c/`);
  // A type a path cannot carry stays in the query, and a broken address is the home page.
  for (const odd of ['A/B', 'A\\B', '..']) {
    expect(routeHref(listRoute({ type: odd }))).toMatch(/^\/search\/\?type=/);
    expect(parseRoute(routeHref(listRoute({ type: odd }))).type).toBe(odd);
  }
  for (const bad of ['/products/%E0%A4%A/', '/products/a/b/', '/products//', '/%E0%A4%A/c/', '/a/b/c/', '//c/']) expect(parseRoute(bad)).toEqual(homeRoute);
});
