import { CartDropdown, CartPreview } from '../../customer/src/layouts/CartDropdown.jsx';
import { ConfirmRemove } from '../../customer/src/components/cart/ConfirmRemove.jsx';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../../customer/src/App.jsx';
import { LoginPage, loginError, loginGreeting, loginProblems, rememberUser, rememberedUser } from '../../customer/src/pages/LoginPage.jsx';
import { OrderDone } from '../../customer/src/components/order/OrderDone.jsx';
import { inTab, orderGroup } from '../../customer/src/utils/order-format.js';
import { OrderDocument } from '../../customer/src/components/order/OrderDocument.jsx';
import { AddedToCartDialog } from '../../customer/src/components/cart/AddedToCartDialog.jsx';
import { EmptyOrders } from '../../customer/src/components/order/EmptyOrders.jsx';
import { OrderView } from '../../customer/src/components/order/OrderView.jsx';
import { OrderPage } from '../../customer/src/pages/OrderPage.jsx';
import { PurchaseOrderPage, PurchaseOrderViewer } from '../../customer/src/pages/PurchaseOrderPage.jsx';
import { OrderList } from '../../customer/src/components/order/OrderList.jsx';
import { CheckoutPage, SavedAddress, checkoutProblems, confirmedDetails, orderError, sameDelivery } from '../../customer/src/pages/CheckoutPage.jsx';
import { AccountLayout } from '../../customer/src/layouts/AccountLayout.jsx';
import { AccountDropdown } from '../../customer/src/layouts/AccountDropdown.jsx';
import { CategoryDrawer } from '../../customer/src/layouts/CategoryDrawer.jsx';
import { AccountPage } from '../../customer/src/pages/AccountPage.jsx';
import { AccountOverview } from '../../customer/src/components/account/AccountOverview.jsx';
import { AddressCard } from '../../customer/src/components/account/AddressCard.jsx';
import { addressError } from '../../customer/src/components/account/AddressDialog.jsx';
import { cartTotal, createCartStore } from '../../customer/src/store/cart-store.js';
import { accountRoute, addressRoute, cartRoute, orderRoute, ordersRoute, pageTitle, parseRoute, routeHref } from '../../customer/src/routes/route.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};
const soap = { id: '1', name: 'สบู่', unit: 'ก้อน', price: '35.25', images: ['a.jpg'] };
const serverCart = (items) => ({ items: items.map(({ id, qty }) => ({ id, qty, name: 'สบู่', price: '35.25', orderable: true, image: null })) });

function testStore(overrides = {}) {
  const saved = [];
  const storage = memoryStorage();
  const store = createCartStore({
    load: async () => serverCart([]),
    save: async (items) => { saved.push(items); return serverCart(items); },
    storage,
    storageKey: 'sptc.cart.C-1',
    ...overrides,
  });
  return { store, saved, storage };
}

it('saves the whole cart once after quick changes and keeps a copy in the browser', async () => {
  vi.useFakeTimers();
  const { store, saved, storage } = testStore();
  expect(store.add(soap)).toContain('กำลังโหลดตะกร้า');
  await store.reload();

  expect(store.add(soap)).toBe('เพิ่ม สบู่ ลงตะกร้าแล้ว');
  store.add(soap);
  store.add({ ...soap, id: '2' });
  expect(saved).toEqual([]);
  expect(store.getState().saving).toBe(true);
  await vi.advanceTimersByTimeAsync(250);

  expect(saved).toEqual([[{ id: '1', qty: 2 }, { id: '2', qty: 1 }]]);
  expect(store.getState().saving).toBe(false);
  expect(JSON.parse(storage.getItem('sptc.cart.C-1'))).toHaveLength(2);
});

it('sends changes made during a save afterwards, never two at once', async () => {
  const calls = [];
  const { store } = testStore({
    save: (items) => new Promise((resolve) => calls.push({ items, finish: () => resolve(serverCart(items)) })),
  });
  await store.reload();
  store.add(soap);
  const done = store.flush();
  store.setQuantity('1', 5);
  expect(store.flush()).toBe(done);
  expect(calls).toHaveLength(1);
  calls[0].finish();
  await vi.waitFor(() => expect(calls).toHaveLength(2));
  calls[1].finish();

  expect(await done).toBe(true);
  expect(calls.map((call) => call.items[0].qty)).toEqual([1, 5]);
  expect(store.getState().items[0].qty).toBe(5);
});

it('goes back to the server cart when a save is refused', async () => {
  const { store } = testStore({
    load: async () => serverCart([{ id: '9', qty: 1 }]),
    save: async () => { throw Object.assign(new Error('refused'), { code: 'product_unavailable' }); },
  });
  await store.reload();
  store.add(soap);

  expect(await store.flush()).toBe(false);
  expect(store.getState().items.map((item) => item.id)).toEqual(['9']);
  expect(store.getState().error).toContain('สั่งซื้อไม่ได้');
});

it('sends the last cart revision, handles cart_changed conflicts, and syncs changes across tabs', async () => {
  const rev0 = 'a'.repeat(64);
  const rev1 = 'b'.repeat(64);
  const rev2 = 'c'.repeat(64);
  const syncListeners = new Map();
  const syncTarget = {
    addEventListener: (name, fn) => syncListeners.set(name, fn),
    removeEventListener: (name) => syncListeners.delete(name),
  };
  const visListeners = new Map();
  const visibilityTarget = {
    hidden: false,
    addEventListener: (name, fn) => visListeners.set(name, fn),
    removeEventListener: (name) => visListeners.delete(name),
  };
  const calls = [];
  let serverItems = [];
  let serverRev = rev0;
  let loadCount = 0;

  const { store, storage } = testStore({
    syncTarget,
    visibilityTarget,
    load: async () => { loadCount += 1; return { ...serverCart(serverItems), revision: serverRev }; },
    save: async (items, expectedRevision) => {
      calls.push({ items, expectedRevision });
      if (expectedRevision !== serverRev) throw Object.assign(new Error('conflict'), { code: 'cart_changed' });
      serverItems = items;
      serverRev = serverRev === rev0 ? rev1 : rev2;
      return { ...serverCart(serverItems), revision: serverRev };
    },
  });

  await store.reload();
  store.add(soap);
  expect(await store.flush()).toBe(true);
  expect(calls[0].expectedRevision).toBe(rev0);

  // Another tab updates the cart on the server without notifying this tab yet -> 409 cart_changed reloads latest cart.
  serverItems = [{ id: '1', qty: 1 }, { id: '2', qty: 3 }];
  serverRev = rev2;
  store.setQuantity('1', 4);
  expect(await store.flush()).toBe(false);
  expect(store.getState().error).toContain('หน้าอื่น');
  expect(store.getState().items.map((item) => [item.id, item.qty])).toEqual([['1', 1], ['2', 3]]);

  // Same-browser tab sync via storage event updates items and revision immediately without overwriting.
  const syncedItems = [{ id: '2', qty: 5, name: 'สบู่', price: '35.25', orderable: true, image: '' }];
  storage.setItem('sptc.cart.C-1.rev', rev1);
  syncListeners.get('storage')({ key: 'sptc.cart.C-1', newValue: JSON.stringify(syncedItems) });
  expect(store.getState().items).toEqual(syncedItems);

  // Returning to the tab triggers a background reload when idle.
  const loadsBefore = loadCount;
  visListeners.get('visibilitychange')();
  await vi.waitFor(() => expect(loadCount).toBe(loadsBefore + 1));

  store.discard();
  expect(syncListeners.size).toBe(0);
  expect(visListeners.size).toBe(0);
  expect(storage.getItem('sptc.cart.C-1.rev')).toBeNull();
});

it('keeps quantities in range, refuses products without a price and forgets the copy on sign-out', async () => {
  const { store, saved, storage } = testStore();
  await store.reload();
  expect(store.add({ ...soap, price: null })).toContain('ยังไม่มีราคา');
  expect(store.add({ ...soap, price: '0' })).toContain('ยังไม่มีราคา');
  store.add(soap);
  store.setQuantity('1', 5000);
  expect(store.getState().items[0].qty).toBe(999);
  store.setQuantity('1', 0);
  expect(store.getState().items[0].qty).toBe(1);
  store.setQuantity('1', Number.NaN);
  expect(store.getState().items[0].qty).toBe(1);

  await store.close();
  expect(saved.at(-1)).toEqual([{ id: '1', qty: 1 }]);
  expect(storage.getItem('sptc.cart.C-1')).toBeNull();
  expect(cartTotal([{ price: '0.10', qty: 3, orderable: true }, { price: '9', qty: 1, orderable: false }])).toBe(0.3);
});

it('adds a chosen quantity without going past the limit of a line', async () => {
  const { store } = testStore();
  await store.reload();
  expect(store.add(soap, 3)).toBe('เพิ่ม สบู่ ลงตะกร้าแล้ว');
  store.add(soap, 2);
  expect(store.getState().items[0].qty).toBe(5);

  // "Buy now" opens the cart only when the product went in.
  expect(store.tryAdd(soap, 995).added).toBe(false);
  expect(store.tryAdd({ ...soap, price: '0' }).added).toBe(false);
  expect(store.tryAdd({ ...soap, id: '2' }).added).toBe(true);
  expect(store.add(soap, 995)).toBe('ใส่ได้ไม่เกิน 999 ต่อรายการ (ในตะกร้ามีแล้ว 5)');
  expect(store.getState().items[0].qty).toBe(5);
  store.add(soap, 994);
  expect(store.add(soap)).toBe('ใส่ได้ไม่เกิน 999 ต่อรายการ');
  expect(store.getState().items[0].qty).toBe(999);
  await store.close();
});

it('counts every piece on the header cart, not the number of lines', () => {
  const render = (quantities) => renderToStaticMarkup(<App account={{ customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} }}
    cart={{ items: quantities.map((qty, index) => ({ id: String(index), qty })), status: 'ready', saving: false, error: '' }} />);
  expect(render([3, 2])).toContain('aria-label="ตะกร้า มีสินค้า 5 ชิ้น"');
  expect(render([3, 2])).toContain('class="store-cart-count">5</span>');
  const many = render([999, 2]);
  expect(many).toContain('class="store-cart-count">999+</span>');
  expect(many).toContain('aria-label="ตะกร้า มีสินค้า 1001 ชิ้น"');
});

it('asks for each missing sign-in field and remembers only the name', () => {
  expect(loginProblems('  ', '')).toEqual({ username: 'กรุณากรอกรหัสลูกค้า', password: 'กรุณากรอกรหัสผ่าน' });
  expect(loginProblems('C-1', ' ')).toEqual({});

  const storage = memoryStorage();
  vi.stubGlobal('window', { localStorage: storage });
  expect(rememberedUser()).toBe('');
  rememberUser('C-1');
  expect(rememberedUser()).toBe('C-1');
  const returning = renderToStaticMarkup(<LoginPage onLogin={() => {}} />);
  expect(returning).toContain('value="C-1"');
  expect(returning).toMatch(/type="checkbox" checked=""/);
  rememberUser('');
  expect(rememberedUser()).toBe('');
  vi.unstubAllGlobals();

  const fresh = renderToStaticMarkup(<LoginPage onLogin={() => {}} />);
  expect(fresh).toContain('type="password"');
  expect(fresh).toContain('aria-label="แสดงรหัสผ่าน"');
  expect(fresh).not.toMatch(/type="checkbox" checked/);
  // Nothing the shop cannot do is offered.
  const signIn = fresh.slice(0, fresh.indexOf('<footer'));
  for (const missing of ['Facebook', 'สร้างบัญชี', 'สมัครสมาชิก', 'ส่วนลด']) expect(signIn).not.toContain(missing);
});

it('checks the delivery details and shows only what the shop can take', () => {
  expect(Object.keys(checkoutProblems({ name: ' ', tel: '', address: '', email: 'x', zip: '' }))).toEqual(['name', 'tel', 'email', 'address']);
  expect(checkoutProblems({ name: 'ก', tel: '1', address: 'บ้าน', email: '', zip: '', remark: '' })).toEqual({});

  vi.stubGlobal('window', { location: { pathname: '/checkout/', search: '' }, matchMedia: () => ({ matches: false }) });
  const page = renderToStaticMarkup(<App account={{ customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} }}
    cart={{ items: [{ id: '1', name: 'สบู่', price: '35.25', qty: 2, image: '', orderable: true }], status: 'ready', saving: false, error: '' }} />);
  vi.unstubAllGlobals();
  for (const value of ['class="checkout-header"', 'กลับไปตะกร้า', 'ข้อมูลผู้รับ', 'ที่อยู่จัดส่ง', 'สินค้าที่เลือก (2 ชิ้น)', 'ยืนยันคำสั่งซื้อ', '฿70.50']) {
    expect(page).toContain(value);
  }
  // The button under the form only confirms the address: one button sends the order.
  expect(page.match(/<button type="submit"/g)).toHaveLength(1);
  expect(page).toMatch(/<button type="button" class="primary-button checkout-form-confirm"/);
  // No search or product types here, and nothing the order does not have.
  for (const value of ['store-search', 'category-drawer', 'store-footer', 'ส่วนลด', 'คูปอง', 'ค่าจัดส่ง', 'ภาษีมูลค่าเพิ่ม', 'ชำระเงิน', 'โอนผ่านบัญชี', 'เก็บเงินปลายทาง', 'LINE Pay', 'เครดิตการ์ด', 'คิวอาร์']) {
    expect(page).not.toContain(value);
  }
});

it('ticks the address on the account while the form says the same', () => {
  const saved = { name: 'ผู้รับ', tel: '000', address: 'ที่อยู่ในบัญชี', zip: '10000' };
  expect(sameDelivery({ ...saved, email: 'a@b', remark: 'x' }, saved)).toBe(true);
  expect(sameDelivery({ ...saved, address: 'ที่อื่น' }, saved)).toBe(false);
  const card = renderToStaticMarkup(<SavedAddress saved={saved} checked onChange={() => {}} />);
  for (const value of ['ใช้ที่อยู่ในบัญชี', 'ผู้รับ', 'ที่อยู่ในบัญชี 10000', '000', 'checked=""']) expect(card).toContain(value);
});

it('keeps confirmed delivery details through a refresh, for that customer only', () => {
  const memory = new Map();
  vi.stubGlobal('sessionStorage', { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: (key) => memory.delete(key) });
  confirmedDetails.write('C-1', { form: { name: 'ผู้รับ', address: 'ที่อยู่ที่ยืนยัน' }, keepAddress: true });
  expect(confirmedDetails.read('C-2')).toBeNull();
  const page = renderToStaticMarkup(<CheckoutPage customerId="C-1" navigate={() => {}} cartRoute={cartRoute}
    cart={{ items: [{ id: '1', name: 'สบู่', price: '1.00', qty: 1, image: '', orderable: true }], status: 'ready' }} />);
  for (const value of ['ที่อยู่ที่ยืนยัน', 'disabled=""', 'แก้ไขที่อยู่']) expect(page).toContain(value);
  confirmedDetails.write('C-1', null);
  expect(confirmedDetails.read('C-1')).toBeNull();
  vi.unstubAllGlobals();
});

it('keeps the account pages in the page address', () => {
  for (const route of [cartRoute, ordersRoute, orderRoute('ORD69000001'), accountRoute, addressRoute]) expect(parseRoute(routeHref(route))).toEqual(route);
  expect(routeHref(orderRoute('ORD69000001'))).toBe('/orders/ORD69000001/');
  expect(parseRoute('?view=order').view).toBe('home');
  expect(pageTitle(cartRoute, '')).toBe('ตะกร้าสินค้า | SPTC');
  expect(pageTitle(orderRoute('ORD1'), '')).toBe('คำสั่งซื้อ ORD1 | SPTC');
});

it('shows a signed-in customer their cart', () => {
  vi.stubGlobal('window', { location: { search: '?view=cart' }, matchMedia: () => ({ matches: false }) });

  const items = [{ id: '1', name: 'สบู่', unit: 'ก้อน', price: '35.25', qty: 2, image: '', orderable: true }];
  const signedIn = renderToStaticMarkup(<App account={{ customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} }}
    cart={{ items, status: 'ready', saving: false, error: '' }} />);
  for (const value of ['ตะกร้าสินค้า</h2>', 'ร้านหนึ่ง', 'ออกจากระบบ', '฿70.50', 'ตะกร้า มีสินค้า 2 ชิ้น', 'href="/customer/account/"', 'href="/checkout/"']) {
    expect(signedIn).toContain(value);
  }
  expect(signedIn).toContain('<h2 id="catalog-heading" class="section-heading" tabindex="-1">ตะกร้าสินค้า</h2>');
  for (const value of ['ตะกร้าของฉัน', 'ทั้งหมด (2 ชิ้น)', 'class="cart-card cart-summary"']) expect(signedIn).toContain(value);
  // Nothing the shop cannot promise is shown beside the total.
  for (const value of ['จัดส่งถึงบ้าน', 'ส่งฟรี', '1 - 4 วัน', 'รับสินค้าที่ร้าน', 'ส่วนลด']) expect(signedIn).not.toContain(value);
  for (const value of ['2 ชิ้น', 'ถัดไป', 'สรุปคำสั่งซื้อ (2 ชิ้น)', '<small>฿</small>70.50', 'aria-label="นำ สบู่ ออก"']) expect(signedIn).toContain(value);
  // Without a brand there is no brand line. No line links to similar products.
  expect(signedIn).not.toContain('cart-line-brand');
  expect(signedIn).not.toContain('ค้นหาสินค้าใกล้เคียง');
  const branded = renderToStaticMarkup(<App account={{ customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} }}
    cart={{ items: [{ ...items[0], brand: 'ตราตัวอย่าง', category: 'สบู่', orderable: false }], status: 'ready', saving: false, error: '' }} />);
  expect(branded).toContain('<p class="cart-line-brand">ตราตัวอย่าง</p>');
  expect(branded).not.toContain('ค้นหาสินค้าใกล้เคียง');
  // A product without a price blocks the next step.
  expect(branded).toContain('class="next-button" disabled=""');
  expect(branded).not.toContain('href="/checkout/"');
});

it('shows an invitation to shop when the cart is empty', () => {
  vi.stubGlobal('window', { location: { search: '?view=cart' }, matchMedia: () => ({ matches: false }) });
  const render = (status) => renderToStaticMarkup(<App account={{ customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} }}
    cart={{ items: [], status, saving: false, error: '' }} />);
  const empty = render('ready');
  for (const value of ['ไม่มีสินค้าในตะกร้า', 'คุณไม่มีสินค้าในตะกร้า โปรดเลือกหยิบสินค้าที่ต้องการซื้อลงตะกร้า', 'เลือกซื้อสินค้าต่อ', 'class="primary-button" href="/"']) expect(empty).toContain(value);
  expect(empty).not.toContain('cart-board');
  // Not while the cart is still loading.
  expect(render('loading')).not.toContain('ว่างเปล่า');
});

it('offers the product types from a header button that opens a panel', () => {
  const markup = renderToStaticMarkup(<CategoryDrawer route={{ view: 'list', type: 'ลิป' }} navigate={() => {}} hasPromotions
    account={{ customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} }}
    types={['สบู่', 'ลิป']} typeCounts={[{ name: 'สบู่', count: 3 }, { name: 'ลิป', count: 2 }, { name: 'ว่าง', count: 0 }]} />);
  expect(markup).toContain('aria-expanded="false"');
  for (const value of ['aria-label="เปิดเมนูประเภทสินค้า"', 'Promotions', 'สบู่', '(3)', 'href="/"']) expect(markup).toContain(value);
  expect(markup).toMatch(/aria-current="page" href="[^"]+"><span>ลิป</);
  expect(markup).not.toContain('ว่าง');
});

it('keeps the header account menu closed until asked, with only the pages the shop has', () => {
  const markup = renderToStaticMarkup(<AccountDropdown customer={{ id: 'C-1', name: 'ร้านหนึ่ง' }} navigate={() => {}} onSignOut={() => {}} />);
  expect(markup).toContain('aria-expanded="false"');
  expect(markup).toContain('hidden=""');
  for (const value of ['ร้านหนึ่ง', 'รหัสลูกค้า: ', 'ประวัติการสั่งซื้อ', 'ที่อยู่จัดส่ง', 'บัญชีของฉัน', 'ออกจากระบบ']) expect(markup).toContain(value);
  expect([...markup.matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual(['/customer/account/', '/customer/account/address/', '/orders/history/']);
});

it('shows the account menu, the customer details and the delivery address', () => {
  const menu = renderToStaticMarkup(<AccountLayout active="address" navigate={() => {}} onSignOut={() => {}}><p>เนื้อหา</p></AccountLayout>);
  for (const value of ['href="/customer/account/"', 'href="/orders/history/"', 'href="/customer/account/address/"', 'ออกจากระบบ', 'เนื้อหา']) expect(menu).toContain(value);
  expect(menu).toContain('<a aria-current="page" href="/customer/account/address/">');

  const profile = { customerId: 'C-1', businessName: 'ร้านหนึ่ง', contact: 'คุณหนึ่ง', tel: '000', email: '', fax: '', tax: '123', branch: '', type: 'ขายส่ง',
    name: 'คุณหนึ่ง', address: 'ที่อยู่หนึ่ง', zip: '10000' };
  const overview = renderToStaticMarkup(<AccountOverview profile={profile} />);
  for (const value of ['ร้านหนึ่ง', 'C-1', 'คุณหนึ่ง', 'ข้อมูลการติดต่อ', 'ข้อมูลภาษีและการออกเอกสาร', '123', 'ขายส่ง']) expect(overview).toContain(value);

  expect(renderToStaticMarkup(<AddressCard profile={profile} onEdit={() => {}} />)).toContain('แก้ไขที่อยู่จัดส่งสินค้า');
  // On the account page the button to the address page is at the top right instead.
  const glance = renderToStaticMarkup(<AddressCard profile={profile} action={<a>จัดการข้อมูลที่อยู่</a>} />);
  expect(glance).toContain('จัดการข้อมูลที่อยู่');
  expect(glance).not.toContain('<button');
  expect(addressError({ code: 'profile_changed' })).toContain('ถูกแก้จากที่อื่น');
});

it('changes the sign-in greeting at each Bangkok time boundary', () => {
  for (const [time, period] of [
    ['00:00', 'night'], ['04:59', 'night'], ['05:00', 'morning'], ['11:59', 'morning'],
    ['12:00', 'afternoon'], ['16:59', 'afternoon'], ['17:00', 'evening'], ['20:59', 'evening'], ['21:00', 'night'],
  ]) {
    expect(loginGreeting(new Date(`2026-12-12T${time}:00+07:00`))).toBe(`login.greeting.${period}`);
  }
});

it('has a sign-in form and clear messages', () => {
  const page = renderToStaticMarkup(<LoginPage onLogin={() => {}} />);
  expect(page).toContain('autoComplete="current-password"');
  expect(page).toContain('type="password"');
  expect(loginError({ code: 'invalid_credentials' })).toBe('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  expect(orderError({ status: 409, code: 'price_changed' })).toContain('ราคาสินค้าเปลี่ยน');
  expect(orderError(new TypeError('network'))).toContain('ตรวจประวัติคำสั่งซื้อก่อน');
});

it('lists orders and shows one order', () => {
  const order = { id: 'ORD69000001', date: '2026-11-28T10:30:00', status: '1', statusName: 'กำลังดำเนินการ', total: '346.75', itemCount: 2, firstItem: 'ค้อน', shipTo: 'ผู้รับ' };
  const list = renderToStaticMarkup(<OrderList orders={[order]} navigate={() => {}} />);
  // One row: the number, the day, who it goes to, the total, the status and the way to the order.
  for (const value of ['รายการสั่งซื้อ #', 'ORD69000001', '28/11/2026', 'ผู้รับ', '฿346.75', 'กำลังดำเนินการ', 'ดูรายการสั่งซื้อ']) expect(list).toContain(value);
  // The way in goes to the order opened from the list, not to the page after placing it.
  expect(list).toContain('href="/orders/view/ORD69000001/"');

  const detail = renderToStaticMarkup(<OrderDone order={{
    ...order,
    remark: '',
    items: [{ id: '1', name: 'ค้อน', qty: 2, unit: 'ด้าม', price: '120.50', total: '241.00' }],
    delivery: { name: 'ผู้รับ', tel: '000', address: 'ที่อยู่', zip: '10000', email: '' },
  }} />);
  for (const value of ['ค้อน', '฿241.00', 'จัดส่งถึง', 'ผู้รับ', 'ที่อยู่ 10000', 'สรุปคำสั่งซื้อ']) expect(detail).toContain(value);
  for (const value of ['ชำระ', 'โอน', 'เก็บเงินปลายทาง']) expect(detail).not.toContain(value);
});

it('asks before a product leaves the cart', () => {
  const box = renderToStaticMarkup(<ConfirmRemove name="สบู่" onClosed={() => {}} />);
  for (const value of ['คุณต้องการจะลบสินค้านี้ใช่หรือไม่', 'ยกเลิก', '>ลบ</button>', 'สบู่']) expect(box).toContain(value);
});

it('keeps the header cart closed until asked', () => {
  const markup = renderToStaticMarkup(<CartDropdown cart={{ items: [], status: 'ready' }} label="ตะกร้า มีสินค้า 0 ชิ้น" navigate={() => {}}><span>ตะกร้า</span></CartDropdown>);
  expect(markup).toContain('aria-expanded="false"');
  expect(markup).toContain('hidden=""');
  expect(markup).not.toContain('ไปที่ตะกร้า');
});

it('shows what the cart holds, what it comes to and the way to the cart page', () => {
  const render = (cart) => renderToStaticMarkup(<CartPreview cart={cart} store={{ setQuantity() {}, remove() {} }} navigate={() => {}} />);
  const full = render({ status: 'ready', items: [
    { id: '1', name: 'สบู่', price: '35.25', qty: 2, image: '', orderable: true },
    { id: '2', name: 'แชมพู', price: '0', qty: 1, image: '', orderable: false },
  ] });
  // The title and the count of lines, each line with its amount and the way to take it out, the total, and the way on.
  for (const value of ['ตะกร้าของคุณ', '2 สินค้า', 'สบู่', '฿70.50', 'แชมพู', 'aria-label="นำ สบู่ ออก"', 'aria-label="เพิ่มจำนวน สบู่"', 'รวม :', 'href="/cart/">ไปที่ตะกร้า</a>', 'aria-label="ไปที่ตะกร้า"']) expect(full).toContain(value);
  // A line with no price shows 0, and is not counted in the total.
  expect(full).toContain('฿0.00');
  expect(render({ status: 'ready', items: [] })).toContain('ไม่มีสินค้าในตะกร้า');
  // An empty list is not yet an empty cart.
  const loading = render({ status: 'loading', items: [] });
  expect(loading).toContain('กำลังโหลดตะกร้า');
  expect(loading).not.toContain('ว่างเปล่า');
  expect(render({ status: 'error', items: [] })).toContain('โหลดตะกร้าไม่สำเร็จ');
});

it('sorts orders into the tabs by the names the server gives them', () => {
  const group = (status) => orderGroup({ status });
  // Nothing waits for payment, as OrderStatus::label names it.
  for (const status of ['', '0', '1', '2']) expect(group(status)).toBe('doing');
  expect(group('3')).toBe('done');
  expect(group('4')).toBe('cancelled');
  // A status with a name of its own shows under "all" only.
  expect(group('9')).toBeNull();
  expect(inTab({ status: '9' }, 'all')).toBe(true);
  expect(inTab({ status: '9' }, 'doing')).toBe(false);
});

it('shows the page after placing an order on its own, and the same order later without the notice', () => {
  const placed = renderToStaticMarkup(<OrderPage id="ORD69000001" placed navigate={() => {}} />);
  for (const value of ['ส่งคำสั่งซื้อเรียบร้อยแล้ว', 'role="status"', 'เลือกซื้อต่อ', 'href="/orders/history/"', 'หมายเลขคำสั่งซื้อ', 'ORD69000001', 'คัดลอก']) expect(placed).toContain(value);
  expect(placed).not.toContain('account-menu');
  const later = renderToStaticMarkup(<OrderPage id="ORD69000001" navigate={() => {}} />);
  expect(later).toContain('คำสั่งซื้อ ORD69000001');
  expect(later).not.toContain('ส่งคำสั่งซื้อเรียบร้อยแล้ว');
});

it('opens an order as a table of its lines with where it goes', () => {
  const order = {
    id: 'ORD69000001', date: '2026-11-28T10:30:00', status: '1', statusName: 'กำลังดำเนินการ', total: '241.00', remark: 'ฝากไว้หน้าร้าน',
    items: [{ id: 'SP-1', name: 'ค้อน', qty: 2, unit: 'ด้าม', price: '120.50', total: '241.00', image: null }],
    delivery: { name: 'ผู้รับ', tel: '0000000009', address: 'ที่อยู่จัดส่ง', zip: '10000', email: '' },
  };
  const page = renderToStaticMarkup(<OrderView order={order} />);
  for (const value of ['รายการสั่งซื้อ # ORD69000001', 'กำลังดำเนินการ', 'วันที่สั่งซื้อ', 'รายการสินค้า', 'ค้อน', 'x2 ด้าม', 'ราคารวมทั้งหมด', '฿241.00',
    'สรุปคำสั่งซื้อ', 'จัดส่งถึง', 'ผู้รับ', 'ที่อยู่จัดส่ง 10000', '0000000009', 'หมายเหตุ', 'ดูใบสั่งซื้อ', 'href="/orders/purchase-order-viewer/ORD69000001/"']) expect(page).toContain(value);
  // What the order does not record is not shown.
  for (const value of ['สั่งซื้อใหม่', 'จัดส่งสินค้าและการจัดการ', 'เรียกเก็บเงิน', 'ชำระ']) expect(page).not.toContain(value);
  // Three steps: placed, in progress, then done.
  expect(page.match(/class="order-progress-step"/g)).toHaveLength(3);

  // A cancelled order has no purchase order to open.
  expect(renderToStaticMarkup(<OrderView order={{ ...order, status: '4', statusName: 'ยกเลิก' }} />)).not.toContain('ดูใบสั่งซื้อ');
  expect(page).toContain('ดูใบสั่งซื้อ');

  // Production status '2' ("ส่งเตรียมใบเสร็จ") displays its translated label on the active step.
  const preparing = renderToStaticMarkup(<OrderView order={{ ...order, status: '2', statusName: 'ส่งเตรียมใบเสร็จ' }} />);
  expect(preparing).toContain('<strong>ส่งเตรียมใบเสร็จ</strong>');

  // Custom status codes written by the external program display their own name on the active step.
  const custom = renderToStaticMarkup(<OrderView order={{ ...order, status: '9', statusName: 'กำลังจัดส่ง' }} />);
  expect(custom).toContain('<strong>กำลังจัดส่ง</strong>');
});

it('writes the order as a formal document with the seller, the parties, the lines and the total in words', () => {
  const order = {
    id: 'ORD69000001', date: '2026-11-28T10:30:00', status: '1', statusName: 'กำลังดำเนินการ', total: '1833.00', remark: 'ฝากไว้หน้าร้าน\nโทรก่อนส่ง',
    items: [{ id: 'SP-1', name: 'ค้อน', qty: 2, unit: 'ด้าม', price: '916.50', total: '1833.00', image: null }],
    delivery: { name: 'ผู้รับ', tel: '0000000009', address: 'ที่อยู่จัดส่ง', zip: '10000', email: '' },
    company: { name: 'บริษัท ตัวอย่าง จำกัด', address: '1 ถนนตัวอย่าง ตำบลตัวอย่าง อำเภอตัวอย่าง', taxId: '0000000000000', phone: '02-000-0000' },
  };
  const buyer = { customerId: 'C-0001', businessName: 'ร้านตัวอย่าง', tax: '1111111111111', branch: '00000' };
  const page = renderToStaticMarkup(<OrderDocument order={order} buyer={buyer} />);
  expect(page).toContain('<dt>วันที่สั่งซื้อ:</dt> <dd>28 พ.ย. 2026 10:30</dd>');
  expect(page).toContain('<td>916.50</td><td>1,833.00</td>');
  expect(page).toContain('<strong>ยอดรวมทั้งสิ้น</strong></div></th><td class="doc-total-amount">1,833.00</td>');
  expect(page).toContain('<td class="doc-remark" colSpan="6"><strong>หมายเหตุ :</strong> ฝากไว้หน้าร้าน\nโทรก่อนส่ง</td>');
  for (const value of ['ใบสั่งซื้อ', 'ข้อมูลลูกค้า', 'ข้อมูลคำสั่งซื้อ', 'เลขที่คำสั่งซื้อ:',
    'ORD69000001', 'วันที่สั่งซื้อ:', 'บริษัท ตัวอย่าง จำกัด', 'เลขประจำตัวผู้เสียภาษี 0000000000000', 'ร้านตัวอย่าง',
    'เลขประจำตัวผู้เสียภาษี 1111111111111 สาขา 00000', 'ที่อยู่จัดส่ง:', 'ที่อยู่จัดส่ง 10000', 'ลำดับ', 'ค้อน',
    '(หนึ่งพันแปดร้อยสามสิบสามบาทถ้วน)', 'หมายเหตุ', 'ผู้รับสินค้า', 'ไม่ใช่ใบเสร็จรับเงินหรือใบกำกับภาษี']) expect(page).toContain(value);
  expect(page).not.toContain(buyer.customerId);
  expect(page).not.toContain(order.statusName);
  expect(page).toContain('<dt>อีเมล:</dt> <dd></dd>');
  expect(page).toContain('ที่อยู่: 1 ถนนตัวอย่าง\nตำบลตัวอย่าง อำเภอตัวอย่าง');
  expect(page).not.toMatch(/รหัสสินค้า|SP-1/);
  expect(page).not.toMatch(/Purchase Order|Customer Details|Order Details|Shipping Address/);
  // With no seller details set, the document has the logo only, and nothing is made up.
  const bare = renderToStaticMarkup(<OrderDocument order={{ ...order, company: null, remark: '' }} />);
  expect(bare).not.toContain('doc-seller"><img src="/assets/sidebar-logo');
  for (const value of ['เลขประจำตัวผู้เสียภาษี', 'รหัสลูกค้า']) expect(bare).not.toContain(value);
  expect(bare).toContain('<td class="doc-remark" colSpan="6"><strong>หมายเหตุ :</strong></td>');
  expect(bare).toContain('ใบสั่งซื้อ');
});

it('shows a loading status and an icon-only back link while the purchase order loads', () => {
  const page = renderToStaticMarkup(<PurchaseOrderPage id="ORD69000001" navigate={() => {}} />);
  expect(page).toContain('class="purchase-order-loading" role="status"');
  expect(page).toContain('กำลังโหลดใบสั่งซื้อ…');
  expect(page).toContain('aria-label="กลับไปคำสั่งซื้อ"');
  expect(page).not.toContain('>กลับไปคำสั่งซื้อ<');
  expect(page).not.toContain('class="order-document"');
  expect(page).not.toContain('พิมพ์ / บันทึก');
});

it('shows the order document without the toolbar when served by the API', () => {
  const order = { id: 'ORD69000001', total: '0.00', items: [] };
  const render = (documentOnly) => renderToStaticMarkup(
    <PurchaseOrderViewer id={order.id} document={{ order }} documentOnly={documentOnly} />,
  );
  const customerPage = render(false);
  const apiPage = render(true);
  expect(customerPage).toContain('purchase-order-toolbar');
  expect(customerPage).toContain('พิมพ์ / บันทึก</button>');
  expect(customerPage).not.toContain('class="purchase-order-loading"');
  expect(apiPage).toContain('class="order-document"');
  expect(apiPage).toContain('<td class="doc-remark" colSpan="6"><strong>หมายเหตุ :</strong></td>');
  expect(apiPage).not.toContain('purchase-order-toolbar');
  expect(apiPage).not.toContain('พิมพ์ / บันทึก');
});

it('shows the account as three cards, with the latest orders last', () => {
  const page = renderToStaticMarkup(<AccountPage navigate={() => {}} />);
  // Before anything has loaded only the card of orders is there, with its own title.
  expect(page).toContain('บัญชีของฉัน');
  expect(page).toContain('รายการสั่งซื้อล่าสุด');
  expect(page).not.toContain('แสดงทั้งหมด');
  const overview = renderToStaticMarkup(<AccountOverview profile={{ customerId: 'C-1', businessName: 'ร้านหนึ่ง', contact: '', tel: '', email: '', fax: '', tax: '', branch: '', type: '' }} />);
  expect(overview).toContain('ข้อมูลบัญชี');
  expect(overview).toContain('ข้อมูลภาษีและการออกเอกสาร');
  expect(overview).toContain('—');
});

it('says there are no orders with a drawing, and a way to the shop when asked', () => {
  const empty = renderToStaticMarkup(<EmptyOrders title="ยังไม่มีการสั่งซื้อ"><a href="/">เลือกซื้อสินค้า</a></EmptyOrders>);
  for (const value of ['<svg', 'aria-hidden="true"', 'ยังไม่มีการสั่งซื้อ', 'เลือกซื้อสินค้า']) expect(empty).toContain(value);
});

it('shows the cart with its lines and the way on, without a separate block for the product just added', () => {
  const item = { id: 'a', name: 'สบู่', price: '35.00', images: [] };
  const cart = { status: 'ready', error: '', saving: false, items: [
    { id: 'a', name: 'สบู่', price: '35.00', qty: 2, orderable: true, image: '' },
    { id: 'b', name: 'แชมพู', price: '120.00', qty: 1, orderable: true, image: '' },
  ] };
  const store = { setQuantity() {}, remove() {} };
  const page = renderToStaticMarkup(<AddedToCartDialog added={{ item, quantity: 2 }} cart={cart} store={store} onClosed={() => {}} />);
  expect(page).not.toContain('สินค้าล่าสุด');
  for (const value of ['เพิ่ม สบู่ ลงตะกร้าแล้ว', 'สบู่', '2 สินค้าในตะกร้า', 'แชมพู', '฿70.00', 'สินค้ารวม', 'จำนวนสินค้า', '฿190.00',
    'เลือกดูสินค้าต่อ', 'ไปที่ตะกร้า', 'aria-label="ปิด"', 'aria-label="นำ แชมพู ออก"', 'aria-label="ไปที่ตะกร้า"', 'aria-label="เพิ่มจำนวน แชมพู"']) expect(page).toContain(value);
});

it('offers to keep the recipient on the account, unticked', () => {
  const items = [{ id: 'A1', name: 'สบู่', price: '10', qty: 1, orderable: true }];
  const page = renderToStaticMarkup(<CheckoutPage cart={{ status: 'ready', items }} store={{}} navigate={() => {}}
    cartRoute={{ view: 'cart' }} onPlaced={() => {}} announce={() => {}} />);
  expect(page).toContain('เพิ่มข้อมูลผู้รับใหม่ไปยังที่อยู่ของฉัน');
  expect(page).not.toMatch(/type="checkbox" checked/);
});
