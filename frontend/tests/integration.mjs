import assert from 'node:assert/strict';
import http from 'node:http';

const origin = process.env.TEST_BASE_URL;
if (!origin || !/^http:\/\/sptc-test-[a-f0-9]+:8094$/.test(origin)) {
  throw new Error('A disposable test server is required');
}
const target = new URL(origin);
const API_HOST = 'api.localhost:8094';
const ADMIN_HOST = 'admin.localhost:8094';
const SHOP_HOST = 'shop.localhost:8094';
const WWW_SHOP_HOST = 'www.shop.localhost:8094';
const ADMIN_ORIGIN = 'http://admin.localhost:8094';
const SHOP_ORIGIN = 'http://shop.localhost:8094';

async function encodeBody(body) {
  if (body == null) return { buffer: undefined, contentType: undefined };
  if (body instanceof FormData) {
    const serialized = new Response(body);
    return {
      buffer: Buffer.from(await serialized.arrayBuffer()),
      contentType: serialized.headers.get('content-type') ?? undefined,
    };
  }
  if (Buffer.isBuffer(body)) return { buffer: body, contentType: undefined };
  return { buffer: Buffer.from(String(body), 'utf8'), contentType: undefined };
}

async function rawRequest({ host, path, method = 'GET', headers = {}, body }) {
  const { buffer, contentType } = await encodeBody(body);
  const reqHeaders = { Host: host, ...headers };
  if (contentType && !Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'content-type')) {
    reqHeaders['Content-Type'] = contentType;
  }
  if (buffer !== undefined) {
    reqHeaders['Content-Length'] = String(buffer.length);
  }
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: target.hostname,
      port: Number(target.port || 80),
      path,
      method,
      headers: reqHeaders,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const bytes = Buffer.concat(chunks);
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          bytes,
          text: () => bytes.toString('utf8'),
          json: () => JSON.parse(bytes.toString('utf8')),
        });
      });
    });
    req.on('error', reject);
    if (buffer !== undefined) req.write(buffer);
    req.end();
  });
}

function createScopeClient(prefix, scopeOrigin) {
  let cookie = '';
  return {
    async request(action, { query = '', method = 'GET', headers = {}, body, sendOrigin = true } = {}) {
      const merged = { ...(cookie ? { Cookie: cookie } : {}), ...headers };
      if (sendOrigin && !Object.keys(merged).some((k) => k.toLowerCase() === 'origin')) {
        merged.Origin = scopeOrigin;
      }
      const res = await rawRequest({
        host: API_HOST,
        path: `/${prefix}/${action}${query ? `?${query}` : ''}`,
        method,
        headers: merged,
        body,
      });
      const setCookie = res.headers['set-cookie'];
      if (Array.isArray(setCookie) && setCookie.length > 0) {
        cookie = setCookie[setCookie.length - 1].split(';')[0];
      }
      return res;
    },
    clearCookie() { cookie = ''; },
  };
}

const admin = createScopeClient('admin', ADMIN_ORIGIN);
const customer = createScopeClient('customer', SHOP_ORIGIN);
const jsonHeaders = (csrf) => ({ 'Content-Type': 'application/json', 'X-CSRF-Token': csrf });

// 1. Wait for disposable demo server to be ready and check domain routing + static pages.
let ready = false;
let lastProbeError = '';
for (let attempt = 0; attempt < 60; attempt++) {
  try {
    const probe = await rawRequest({ host: ADMIN_HOST, path: '/' });
    if (probe.status === 200) { ready = true; break; }
    lastProbeError = `HTTP ${probe.status}`;
  } catch (error) {
    lastProbeError = error.message;
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
assert.ok(ready, `Demo server did not start (${lastProbeError})`);

const adminHtml = await rawRequest({ host: ADMIN_HOST, path: '/' });
assert.equal(adminHtml.status, 200);
assert.match(adminHtml.text(), /id="root"/);
assert.equal(adminHtml.headers['x-frame-options'], 'DENY');
assert.equal(adminHtml.headers['x-robots-tag'], 'noindex, nofollow');
assert.equal((await rawRequest({ host: ADMIN_HOST, path: '/theme-init.js' })).status, 200);

const shopHtml = await rawRequest({ host: SHOP_HOST, path: '/' });
assert.equal(shopHtml.status, 200);
assert.match(shopHtml.text(), /id="root"/);
assert.equal(shopHtml.headers['x-frame-options'], 'SAMEORIGIN');
assert.equal((await rawRequest({ host: SHOP_HOST, path: '/cart/' })).status, 200);

const wwwRedirect = await rawRequest({ host: WWW_SHOP_HOST, path: '/cart/' });
assert.equal(wwwRedirect.status, 301);
assert.equal(wwwRedirect.headers.location, 'http://shop.localhost:8094/cart/');

assert.equal((await rawRequest({ host: 'unknown.localhost:8094', path: '/admin/session' })).status, 404);
assert.equal((await rawRequest({ host: API_HOST, path: '/admin/unknown-action' })).status, 404);
const apiRoot = await rawRequest({ host: API_HOST, path: '/' });
assert.equal(apiRoot.status, 200);
assert.deepEqual(JSON.parse(apiRoot.text()), { service: 'API', status: 'ok' });

// 2. Admin unauthenticated rejection, CORS, CSRF, and login.
assert.equal((await admin.request('products')).status, 401);
assert.equal((await admin.request('product-types')).status, 401);
assert.equal((await admin.request('product-units')).status, 401);
assert.equal((await admin.request('product-note', { query: 'id=1' })).status, 401);
assert.equal((await admin.request('product-short-note', { query: 'id=1' })).status, 401);
assert.equal((await admin.request('product-image', { query: 'id=1' })).status, 401);

let session = (await admin.request('session')).json();
assert.equal(session.demo, true);
assert.equal(session.user, null);

// CORS: missing Origin or wrong scope Origin on POST must be rejected.
assert.equal((await admin.request('login', { method: 'POST', sendOrigin: false, headers: jsonHeaders(session.csrf), body: '{}' })).status, 403);
assert.equal((await admin.request('login', { method: 'POST', headers: { ...jsonHeaders(session.csrf), Origin: SHOP_ORIGIN }, body: '{}' })).status, 403);
// Invalid CSRF must be rejected.
assert.equal((await admin.request('login', { method: 'POST', headers: jsonHeaders('invalid'), body: '{}' })).status, 403);

let response = await admin.request('login', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ username: 'integration.test', password: 'integration-demo-password' }),
});
assert.equal(response.status, 200);
session = response.json();
assert.equal(session.user.username, 'integration.test');

// 3. Legacy migrated product image, types/units, Thai search, sorting, pagination.
const legacyProduct = (await admin.request('products', { query: 'q=SP-0018' })).json().items[0];
const migrated = (await admin.request('product-images', { query: `id=${encodeURIComponent(legacyProduct.id)}` })).json().images[0].path;
assert.match(migrated, /^SP-0018\/image-1-[a-f0-9]{24}\.png$/);
const migratedPublic = await rawRequest({ host: API_HOST, path: `/product-images/${migrated}` });
assert.equal(migratedPublic.status, 200);
assert.ok(migratedPublic.headers.etag, 'Public image must return ETag');
assert.equal((await rawRequest({ host: API_HOST, path: `/product-images/${migrated}`, headers: { 'If-None-Match': migratedPublic.headers.etag } })).status, 304);
assert.equal((await rawRequest({ host: API_HOST, path: `/?${new URLSearchParams({ path: migrated })}` })).status, 200);
assert.equal((await rawRequest({ host: API_HOST, path: `/?${new URLSearchParams({ path: `storage/product-images/${migrated}` })}` })).status, 200);

const types = (await admin.request('product-types')).json().items;
const units = (await admin.request('product-units')).json().items;
assert.ok(units.includes('กล่อง'));
assert.ok(units.includes('หน่วยตัวอย่างที่ยังไม่มีสินค้า'));
assert.ok(types.includes('กระเบื้อง'));
assert.ok(types.includes('ประเภทตัวอย่างที่ยังไม่มีสินค้า'));
assert.equal((await admin.request('products', { query: `type=${encodeURIComponent('ประเภทตัวอย่างที่ยังไม่มีสินค้า')}` })).json().total, 0);

const search = (await admin.request('products', { query: `q=${encodeURIComponent('กระเบื้อง')}` })).json();
assert.ok(search.items.length > 0);
const item = search.items[0];

// Notes and short notes with optimistic concurrency.
const noteBody = (expectedNote, note) => JSON.stringify({ id: item.id, expectedNote, note });
assert.equal((await admin.request('product-note', { query: `id=${encodeURIComponent(item.id)}` })).json().note, null);
assert.equal((await admin.request('update-product-note', { method: 'POST', headers: jsonHeaders('invalid'), body: noteBody(null, 'คำอธิบายสินค้า') })).status, 403);
assert.equal((await admin.request('update-product-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody(null, 'คำอธิบายสินค้า\nบรรทัดที่สอง') })).status, 200);
assert.equal((await admin.request('update-product-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody(null, 'ข้อมูลเก่า') })).status, 409);
assert.equal((await admin.request('product-note', { query: `id=${encodeURIComponent(item.id)}` })).json().note, 'คำอธิบายสินค้า\nบรรทัดที่สอง');
assert.equal((await admin.request('update-product-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody('คำอธิบายสินค้า\nบรรทัดที่สอง', '') })).status, 200);
assert.equal((await admin.request('update-product-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody('', 'ก'.repeat(4001)) })).status, 422);

const shortNote = (await admin.request('product-short-note', { query: `id=${encodeURIComponent(item.id)}` })).json();
assert.equal(shortNote.note, null);
assert.equal(shortNote.maxLength, 255);
assert.equal((await admin.request('update-product-short-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody(null, 'สรุปสั้น') })).status, 200);
assert.equal((await admin.request('update-product-short-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody(null, 'ชนกัน') })).status, 409);
assert.equal((await admin.request('update-product-short-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody('สรุปสั้น', 'ก'.repeat(256)) })).status, 422);
assert.equal((await admin.request('update-product-short-note', { method: 'POST', headers: jsonHeaders(session.csrf), body: noteBody('สรุปสั้น', '') })).status, 200);

// Filtering, pagination, and sorting.
const filtered = (await admin.request('products', { query: `q=${encodeURIComponent('กระเบื้อง')}&type=${encodeURIComponent('กระเบื้อง')}` })).json();
assert.ok(filtered.items.length > 0 && filtered.items.every((entry) => entry.category === 'กระเบื้อง'));
const combined = (await admin.request('products', { query: `q=${encodeURIComponent('กระเบื้อง')}&type=${encodeURIComponent('กระเบื้อง')}&unit=${encodeURIComponent('กล่อง')}` })).json();
assert.ok(combined.items.length > 0 && combined.items.every((entry) => entry.category === 'กระเบื้อง' && entry.unit === 'กล่อง'));
assert.equal((await admin.request('products', { query: `unit=${encodeURIComponent('หน่วยตัวอย่างที่ยังไม่มีสินค้า')}` })).json().total, 0);
assert.equal((await admin.request('products', { query: 'page=2&pageSize=10' })).json().page, 2);
assert.equal((await admin.request('products', { query: 'sort=price&dir=desc' })).status, 200);
assert.equal((await admin.request('products', { query: 'sort=invalid' })).status, 422);

// Price update & conflict check (levels 1 to 4).
const pricesBefore = (await admin.request('product-prices', { query: `id=${encodeURIComponent(item.id)}` })).json();
assert.equal(pricesBefore.multiLevel, true);
assert.equal(pricesBefore.levels.length, 4);
response = await admin.request('update-price', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ id: item.id, expectedPrice: item.price, price: '19.50' }),
});
assert.equal(response.status, 200);
response = await admin.request('update-price', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ id: item.id, expectedPrice: item.price, price: '20.00' }),
});
assert.equal(response.status, 409);
// Update level 3 price, reject stale level 3, and clear level 4 price to null.
const level3Before = pricesBefore.prices['3'];
const level4Before = pricesBefore.prices['4'];
assert.equal((await admin.request('update-price', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ id: item.id, level: 3, expectedPrice: level3Before, price: '17.25' }),
})).status, 200);
assert.equal((await admin.request('update-price', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ id: item.id, level: 3, expectedPrice: level3Before, price: '18.00' }),
})).status, 409);
assert.equal((await admin.request('update-price', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ id: item.id, level: 4, expectedPrice: level4Before, price: null }),
})).status, 200);
const pricesAfter = (await admin.request('product-prices', { query: `id=${encodeURIComponent(item.id)}` })).json();
assert.equal(pricesAfter.prices['3'], '17.25');
assert.equal(pricesAfter.prices['4'], null);

// 4. Product images: upload (full URL), replace, external URL, delete, and public serving.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAC0lEQVQImWNgQAYAAA4AAbGa6gYAAAAASUVORK5CYII=', 'base64');
const imageForm = (content, slot = '1', expected = '') => {
  const data = new FormData();
  data.append('id', item.id);
  data.append('slot', slot);
  data.append('expected', expected);
  data.append('image', new Blob([content], { type: 'image/png' }), 'image.png');
  return data;
};
const publicPathOf = (fullUrl) => new URL(fullUrl).pathname;

let images = (await admin.request('product-images', { query: `id=${encodeURIComponent(item.id)}` })).json().images;
assert.deepEqual(images.map((entry) => entry.path), [null, null]);

response = await admin.request('upload-product-image', { method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: imageForm(png) });
assert.equal(response.status, 200);
const firstUrl = response.json().path;
assert.equal(firstUrl, 'http://api.localhost:8094/product-images/SP-0001/image.png');

const publicImage = await rawRequest({ host: API_HOST, path: publicPathOf(firstUrl) });
assert.equal(publicImage.status, 200);
assert.equal(publicImage.headers['content-type'], 'image/png');
assert.equal(publicImage.headers['set-cookie'], undefined);
assert.ok(publicImage.headers.etag);
assert.equal((await rawRequest({ host: API_HOST, path: `/?${new URLSearchParams({ path: 'SP-0001/image.png' })}` })).status, 200);
assert.equal((await rawRequest({ host: API_HOST, path: `/?${new URLSearchParams({ path: '../.env' })}` })).status, 404);
assert.equal((await rawRequest({ host: API_HOST, path: '/product-images/SP-0001/image-1-000000000000000000000000.png' })).status, 404);

response = await admin.request('upload-product-image', { method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: imageForm(png, '2') });
assert.equal(response.status, 200);
const secondUrl = response.json().path;
assert.equal(secondUrl, 'http://api.localhost:8094/product-images/SP-0001/image-1.png');
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(secondUrl) })).status, 200);

images = (await admin.request('product-images', { query: `id=${encodeURIComponent(item.id)}` })).json().images;
assert.deepEqual(images.map((entry) => entry.path), [firstUrl, secondUrl]);
assert.equal((await admin.request('upload-product-image', { method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: imageForm(png, '3') })).status, 422);
assert.equal((await admin.request('upload-product-image', { method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: imageForm(png) })).status, 409);

response = await admin.request('product-image', { query: `id=${encodeURIComponent(item.id)}&slot=1` });
assert.equal(response.status, 200);
assert.equal(response.headers['content-type'], 'image/png');
const savedImage = response.bytes;
assert.equal((await admin.request('upload-product-image', { method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: imageForm('invalid', '1', firstUrl) })).status, 422);
assert.deepEqual((await admin.request('product-image', { query: `id=${encodeURIComponent(item.id)}&slot=1` })).bytes, savedImage);
assert.equal((await admin.request('product-image', { query: `id=${encodeURIComponent(item.id)}&slot=2` })).status, 200);

response = await admin.request('upload-product-image', { method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: imageForm(png, '1', firstUrl) });
assert.equal(response.status, 200);
const replacementUrl = response.json().path;
assert.notEqual(replacementUrl, firstUrl);
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(firstUrl) })).status, 404);
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(replacementUrl) })).status, 200);

// External image URL save on slot 1 removes the old uploaded file.
response = await admin.request('save-product-image-url', {
  method: 'POST',
  headers: jsonHeaders(session.csrf),
  body: JSON.stringify({ id: item.id, slot: 1, expected: replacementUrl, imageUrl: 'https://example.com/demo-tile.png' }),
});
assert.equal(response.status, 200);
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(replacementUrl) })).status, 404);

const deleteBody = (slot, expected) => JSON.stringify({ id: item.id, slot, expected });
assert.equal((await admin.request('delete-product-image', { method: 'POST', headers: jsonHeaders('invalid'), body: deleteBody(1, 'https://example.com/demo-tile.png') })).status, 403);
assert.equal((await admin.request('delete-product-image', { method: 'POST', headers: jsonHeaders(session.csrf), body: deleteBody(1, firstUrl) })).status, 409);
assert.equal((await admin.request('delete-product-image', { method: 'POST', headers: jsonHeaders(session.csrf), body: deleteBody(3, 'https://example.com/demo-tile.png') })).status, 422);
assert.equal((await admin.request('delete-product-image', { method: 'POST', headers: jsonHeaders(session.csrf), body: deleteBody(1, 'https://example.com/demo-tile.png') })).status, 200);
assert.equal((await admin.request('delete-product-image', { method: 'POST', headers: jsonHeaders(session.csrf), body: deleteBody(2, secondUrl) })).status, 200);
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(secondUrl) })).status, 404);

// 5. Admin Website Images (carousel upload, public ETag, toggle active).
const carouselForm = new FormData();
carouselForm.append('title', 'สไลด์ทดสอบ');
carouselForm.append('active', '1');
carouselForm.append('source', 'upload');
carouselForm.append('linkUrl', 'https://example.com/sale');
carouselForm.append('image', new Blob([png], { type: 'image/png' }), 'slide.png');
response = await admin.request('save-website-image', { query: 'collection=carousel', method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: carouselForm });
assert.equal(response.status, 200);
let slides = (await admin.request('website-images', { query: 'collection=carousel' })).json().items;
assert.equal(slides.length, 1);
const slide = slides[0];
assert.equal(slide.linkUrl, 'https://example.com/sale');
const slidePublic = await rawRequest({ host: API_HOST, path: publicPathOf(slide.imageUrl) });
assert.equal(slidePublic.status, 200);
assert.ok(slidePublic.headers.etag);
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(slide.imageUrl), headers: { 'If-None-Match': slidePublic.headers.etag } })).status, 304);

const toggleForm = (id, expected, active) => {
  const data = new FormData();
  data.append('id', id);
  data.append('expected', expected);
  data.append('active', active);
  return data;
};
response = await admin.request('set-website-image-active', { query: 'collection=carousel', method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: toggleForm(slide.id, slide.revision, '0') });
assert.equal(response.status, 200);
const hiddenSlide = response.json().item;
assert.equal((await rawRequest({ host: API_HOST, path: publicPathOf(slide.imageUrl) })).status, 404);
response = await admin.request('set-website-image-active', { query: 'collection=carousel', method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: toggleForm(hiddenSlide.id, hiddenSlide.revision, '1') });
assert.equal(response.status, 200);

// 6. Customer Shop: auth, multi-level price, storefront, catalog, cart, order, account.
assert.equal((await customer.request('catalog')).status, 401);
let customerSession = (await customer.request('session')).json();
assert.equal(customerSession.customer, null);
assert.equal((await customer.request('login', { method: 'POST', sendOrigin: false, headers: jsonHeaders(customerSession.csrf), body: '{}' })).status, 403);

response = await customer.request('login', {
  method: 'POST',
  headers: jsonHeaders(customerSession.csrf),
  body: JSON.stringify({ username: 'C-0002', password: 'integration-customer-2' }),
});
assert.equal(response.status, 200);
customerSession = response.json();
assert.equal(customerSession.customer.id, 'C-0002');

const storefrontRes = await customer.request('storefront');
assert.equal(storefrontRes.status, 200);
assert.ok(storefrontRes.headers.etag, 'Storefront must return ETag');
assert.equal(storefrontRes.headers['cache-control'], 'private, no-cache');
const storefront = storefrontRes.json();
assert.equal(storefront.carousel.length, 1);
assert.equal(storefront.carousel[0].title, 'สไลด์ทดสอบ');
// Unchanged storefront returns 304 Not Modified.
assert.equal((await customer.request('storefront', { headers: { 'If-None-Match': storefrontRes.headers.etag } })).status, 304);
// Admin hiding the slide clears server-side storefront cache immediately (no stale cached data).
const liveSlide = (await admin.request('website-images', { query: 'collection=carousel' })).json().items[0];
const hideAgain = await admin.request('set-website-image-active', { query: 'collection=carousel', method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: toggleForm(liveSlide.id, liveSlide.revision, '0') });
assert.equal(hideAgain.status, 200);
const invalidatedRes = await customer.request('storefront', { headers: { 'If-None-Match': storefrontRes.headers.etag } });
assert.equal(invalidatedRes.status, 200);
assert.notEqual(invalidatedRes.headers.etag, storefrontRes.headers.etag);
assert.equal(invalidatedRes.json().carousel.length, 0);
const restored = await admin.request('set-website-image-active', { query: 'collection=carousel', method: 'POST', headers: { 'X-CSRF-Token': session.csrf }, body: toggleForm(hideAgain.json().item.id, hideAgain.json().item.revision, '1') });
assert.equal(restored.status, 200);

// C-0002 is level 2 (90% of retail price in demo seed). SP-0002 retail is 245.00 -> level 2 is 220.50.
const customerCatalog = (await customer.request('catalog', { query: 'q=SP-0002' })).json();
assert.equal(customerCatalog.items.length, 1);
const level2Product = customerCatalog.items[0];
assert.equal(level2Product.price, '220.50');
assert.equal('price2' in level2Product, false);
assert.equal((await customer.request('catalog/filters')).status, 200);
assert.equal((await customer.request('catalog/item', { query: `id=${encodeURIComponent(level2Product.id)}` })).json().price, '220.50');

// Cart & Order placement + stale cart revision rejection + duplicate submission rejection.
const initialCart = (await customer.request('cart')).json();
assert.deepEqual(initialCart.items, []);
assert.match(initialCart.revision, /^[a-f0-9]{64}$/);
response = await customer.request('save-cart', {
  method: 'POST',
  headers: jsonHeaders(customerSession.csrf),
  body: JSON.stringify({ items: [{ id: level2Product.id, qty: 2 }], expectedRevision: initialCart.revision }),
});
assert.equal(response.status, 200);
const savedCart = response.json();
assert.equal(savedCart.total, '441.00');
assert.notEqual(savedCart.revision, initialCart.revision);
// Stale expectedRevision from another tab must be rejected with 409 cart_changed without overwriting.
const staleCart = await customer.request('save-cart', {
  method: 'POST',
  headers: jsonHeaders(customerSession.csrf),
  body: JSON.stringify({ items: [{ id: level2Product.id, qty: 1 }], expectedRevision: initialCart.revision }),
});
assert.equal(staleCart.status, 409);
assert.equal(staleCart.json().error, 'cart_changed');

const orderPayload = JSON.stringify({
  name: 'ผู้รับทดสอบ',
  tel: '0800000001',
  address: '123 ถนนทดสอบ',
  zip: '10110',
  email: 'test@example.com',
  remark: 'ทดสอบระบบ',
  items: [{ id: level2Product.id, qty: 2, price: '220.50' }],
});
response = await customer.request('place-order', { method: 'POST', headers: jsonHeaders(customerSession.csrf), body: orderPayload });
assert.equal(response.status, 200);
const placed = response.json();
assert.match(placed.id, /^ORD\d{8}$/);
assert.equal(placed.total, '441.00');
// Re-submitting the same order fails because the cart was already consumed.
assert.equal((await customer.request('place-order', { method: 'POST', headers: jsonHeaders(customerSession.csrf), body: orderPayload })).status, 409);

const history = (await customer.request('orders')).json().items;
assert.equal(history.length, 1);
assert.equal(history[0].id, placed.id);
const detail = (await customer.request('order', { query: `id=${encodeURIComponent(placed.id)}` })).json();
assert.equal(detail.items.length, 1);
assert.equal(detail.items[0].price, '220.50');

// A viewing link can be issued or revoked by the owner and grants the recipient only that document.
const visitor = createScopeClient('customer', SHOP_ORIGIN);
const visitorSession = (await visitor.request('session')).json();
const postOrderLink = (client, action, csrf, body) => client.request(action, {
  method: 'POST', headers: jsonHeaders(csrf), body: JSON.stringify(body),
});
const issueLink = () => postOrderLink(customer, 'share-order', customerSession.csrf, { id: placed.id });
const openLink = (body) => postOrderLink(visitor, 'open-order-link', visitorSession.csrf, body);
assert.equal((await postOrderLink(visitor, 'share-order', visitorSession.csrf, { id: placed.id })).status, 401);
assert.equal((await postOrderLink(customer, 'share-order', customerSession.csrf, { id: 'MISSING' })).status, 404);
const issued = await issueLink();
assert.equal(issued.status, 200);
const link = issued.json();
assert.match(link.code, /^[0-9a-f]{128}$/);
assert.ok(link.expiresAt > Math.floor(Date.now() / 1000));
const viewerPath = `/orders/purchase-order-viewer/${placed.id}/`;
const legacyViewerPath = `/orders/${placed.id}/purchase-order-viewer/`;
const viewerQuery = new URLSearchParams({ cususer: link.user, cuspass: link.code });
for (const path of [viewerPath, legacyViewerPath]) {
  assert.equal((await rawRequest({ host: SHOP_HOST, path })).status, 200);
}
const viewer = await rawRequest({ host: API_HOST, path: `${viewerPath}?${viewerQuery}` });
assert.equal(viewer.status, 200);
assert.equal(viewer.headers.location, undefined);
assert.equal(viewer.headers['referrer-policy'], 'no-referrer');
assert.match(viewer.headers['cache-control'], /\bno-store\b/);
assert.match(viewer.headers['content-type'], /text\/html/);
assert.ok(viewer.text().includes('data-purchase-order="'));
assert.ok(viewer.text().includes(placed.id));
assert.ok(!viewer.text().includes(link.code));
const legacyViewer = await rawRequest({ host: API_HOST, path: `${legacyViewerPath}?${viewerQuery}` });
assert.equal(legacyViewer.status, 200);
assert.equal(legacyViewer.text(), viewer.text());
const [, viewerScript] = viewer.text().match(/<script[^>]*src="([^"]+\.js)"/) ?? [];
assert.ok(viewerScript);
const scriptAsset = await rawRequest({ host: API_HOST, path: viewerScript });
assert.equal(scriptAsset.status, 200);
assert.match(scriptAsset.headers['content-type'], /javascript/);
assert.equal((await rawRequest({ host: API_HOST, path: `${viewerPath}?cususer=&cuspass=` })).status, 404);
const passwordQuery = new URLSearchParams({ cususer: 'C-0002', cuspass: 'integration-customer-2' });
const passwordViewer = await rawRequest({ host: API_HOST, path: `${viewerPath}?${passwordQuery}` });
assert.equal(passwordViewer.status, 200);
assert.equal(passwordViewer.headers.location, undefined);
assert.equal(passwordViewer.headers['set-cookie'], undefined);
assert.ok(passwordViewer.text().includes(placed.id));
assert.ok(!passwordViewer.text().includes('integration-customer-2'));
passwordQuery.set('cuspass', 'wrong-password');
assert.equal((await rawRequest({ host: API_HOST, path: `${viewerPath}?${passwordQuery}` })).status, 404);
const otherPassword = new URLSearchParams({ cususer: 'C-0001', cuspass: 'integration-customer-1' });
assert.equal((await rawRequest({ host: API_HOST, path: `${viewerPath}?${otherPassword}` })).status, 404);
const opened = await openLink(link);
assert.equal(opened.status, 200);
assert.match(opened.headers['cache-control'], /\bno-store\b/);
assert.equal(opened.json().order.id, placed.id);
assert.equal(opened.json().order.total, detail.total);
assert.equal('customerId' in opened.json().buyer, false);
assert.equal((await openLink({ ...link, id: 'OTHER-ORDER' })).status, 404);
assert.equal((await openLink({ ...link, user: 'other-user' })).status, 404);
assert.equal((await openLink({ ...link, code: link.code.slice(0, -1) + (link.code.endsWith('a') ? 'b' : 'a') })).status, 404);
assert.equal((await visitor.request('account')).status, 401);
assert.equal((await visitor.request('order', { query: `id=${encodeURIComponent(placed.id)}` })).status, 401);
const otherCustomer = createScopeClient('customer', SHOP_ORIGIN);
const otherSession = (await otherCustomer.request('session')).json();
const otherLogin = await postOrderLink(otherCustomer, 'login', otherSession.csrf, {
  username: 'C-0001', password: 'integration-customer-1',
});
assert.equal(otherLogin.status, 200);
assert.equal((await postOrderLink(otherCustomer, 'revoke-order-link', otherLogin.json().csrf, { id: placed.id })).status, 404);
const replacement = (await issueLink()).json();
assert.notEqual(replacement.code, link.code);
assert.equal((await openLink(link)).status, 404);
assert.equal((await openLink(replacement)).status, 200);
assert.equal((await postOrderLink(customer, 'revoke-order-link', customerSession.csrf, { id: placed.id })).status, 200);
assert.equal((await openLink(replacement)).status, 404);
const revokedQuery = new URLSearchParams({ cususer: replacement.user, cuspass: replacement.code });
assert.equal((await rawRequest({ host: API_HOST, path: `${viewerPath}?${revokedQuery}` })).status, 404);

// Customer account & address save with optimistic revision check.
const account = (await customer.request('account')).json();
const addrBody = (revision, address) => JSON.stringify({ revision, name: 'ผู้ติดต่อใหม่', tel: '0811111111', address, zip: '10200' });
assert.equal((await customer.request('save-address', { method: 'POST', headers: jsonHeaders(customerSession.csrf), body: addrBody(account.revision, '99 ถนนใหม่') })).status, 200);
assert.equal((await customer.request('save-address', { method: 'POST', headers: jsonHeaders(customerSession.csrf), body: addrBody(account.revision, '99 ถนนเก่า') })).status, 409);

// Customer logout.
assert.equal((await customer.request('logout', { method: 'POST', headers: jsonHeaders(customerSession.csrf), body: '{}' })).status, 200);
assert.equal((await customer.request('cart')).status, 401);

// 7. Admin logout.
assert.equal((await admin.request('logout', { method: 'POST', headers: jsonHeaders(session.csrf), body: '{}' })).status, 200);
assert.equal((await admin.request('products')).status, 401);

console.log('Integration checks passed: routing, CORS/HostGuard, admin catalog/notes/price/images/website-images, customer shop/cart/order/account, and logout.');
