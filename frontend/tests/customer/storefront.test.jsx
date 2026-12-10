import { ProductPage } from '../../customer/src/pages/ProductPage.jsx';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { CarouselSection } from '../../customer/src/components/home/CarouselSection.jsx';
import { ProductInfo } from '../../customer/src/components/product/ProductInfo.jsx';
import { Toast } from '../../customer/src/components/common/Toast.jsx';
import { Breadcrumb } from '../../customer/src/components/common/Breadcrumb.jsx';
import { WelcomePopup } from '../../customer/src/components/home/WelcomePopup.jsx';
import { CampaignRail } from '../../customer/src/components/home/CampaignRail.jsx';
import { ProductCard } from '../../customer/src/components/product/ProductCard.jsx';
import { CategoryDrawer } from '../../customer/src/layouts/CategoryDrawer.jsx';
import { Highlight, SearchPanel, suggestedTypes } from '../../customer/src/components/search/SearchPanel.jsx';
import { ProductTabs, descriptionBlocks } from '../../customer/src/components/product/ProductTabs.jsx';
import { SocialIcons } from '../../customer/src/components/common/SocialIcons.jsx';
import { ImageViewer, pointIn } from '../../customer/src/components/product/ImageViewer.jsx';
import { Loader, loaderFrame } from '../../customer/src/components/common/Loader.jsx';
import { CategoryNav } from '../../customer/src/layouts/CategoryNav.jsx';
import { ProductRow, productRowQuery } from '../../customer/src/components/product/ProductRow.jsx';
import { productRowTypes } from '../../customer/src/utils/storefront.js';
import { createStorefrontPoller } from '../../customer/src/services/use-storefront.js';
import { homeRoute, listRoute, pageTitle, parseRoute, productRoute, routeHref } from '../../customer/src/routes/route.js';
import { App } from '../../customer/src/App.jsx';

const account = { customer: { id: 'C-1', name: 'ร้านหนึ่ง' }, store: {}, signOut: () => {} };
const cart = { items: [], status: 'ready', saving: false, error: '' };

it('renders active storefront slides and customer product details with no-referrer images', () => {
  const carousel = renderToStaticMarkup(
    <CarouselSection slides={[
      { id: '1', title: 'โปรเปิดร้าน', imageUrl: './website-images/carousel/hero.jpg' },
      { id: '2', title: 'ลดพิเศษ', imageUrl: 'https://cdn.example.com/sale.webp' },
    ]} />
  );
  expect(carousel).toContain('โปรเปิดร้าน');
  expect(carousel).toContain('./website-images/carousel/hero.jpg');
  expect(carousel).toContain('สไลด์ถัดไป');

  const detail = renderToStaticMarkup(
    <ProductInfo
      item={{
        id: '1',
        code: 'SP-0001',
        name: 'กระเบื้องพอร์ซเลน',
        category: 'กระเบื้อง',
        unit: 'กล่อง',
        price: '329.00',
        shortNote: 'ลายหินอ่อน',
        note: 'รายละเอียดเต็ม',
        images: ['./product-images/SP-0001/tile.jpg'],
      }}
    />
  );
  expect(detail).toContain('SP-0001');
  expect(detail).toContain('กระเบื้องพอร์ซเลน');
  expect(detail).toContain('ลายหินอ่อน');
  expect(detail).toContain('referrerPolicy="no-referrer"');
  expect(detail).toContain('฿329.00');
  expect(detail).toContain('เพิ่มลงตะกร้า');
});

it('offers a quantity and the cart button on a product page, but not for a product without a price', () => {
  const item = { id: '1', code: 'SP-1', name: 'สบู่', category: 'สบู่', unit: 'ก้อน', price: '35', images: [] };
  const render = (price) => renderToStaticMarkup(<ProductInfo item={{ ...item, price }} onAddToCart={() => ''} />);

  const priced = render('35');
  expect(priced).toContain('aria-label="เพิ่มจำนวน"');
  expect(priced).toMatch(/<button type="button" class="primary-button"[^>]*>.*เพิ่มลงตะกร้า/);
  expect(priced).toMatch(/<button type="button" class="product-buy-now">ซื้อเลย/);

  for (const missing of ['0.0000', null]) {
    const unpriced = render(missing);
    // The price shows as 0, and the product is not open for ordering.
    expect(unpriced).toContain('฿0.00');
    expect(unpriced).not.toContain('ยังไม่เปิดให้สั่งซื้อ');
    expect(unpriced).not.toContain('aria-label="เพิ่มจำนวน"');
    expect(unpriced).toMatch(/class="primary-button" disabled=""/);
    expect(unpriced).toMatch(/class="product-buy-now" disabled=""/);
  }
});

it('lists the short description by its lines and keeps a single line as a sentence', () => {
  const render = (shortNote) => renderToStaticMarkup(<ProductInfo item={{ id: '1', code: 'SP-1', price: '35', shortNote }} />);

  const list = render('• เบาและบาง\r\n- ยืดหยุ่น\n\n-5°C ก็ใช้ได้');
  expect(list).toContain('<ul><li>เบาและบาง</li><li>ยืดหยุ่น</li><li>-5°C ก็ใช้ได้</li></ul>');
  expect(render('สว่านพร้อมดอก')).toContain('<p>สว่านพร้อมดอก</p>');
  expect(render(' \n ')).not.toContain('สรุปรายละเอียดสินค้า');
});

it('frames the similar products with the number its list holds', () => {
  const boxed = renderToStaticMarkup(<ProductRow index="related" type="สบู่" title="สินค้าในประเภทเดียวกัน" boxed count={1200} navigate={() => {}} />);
  expect(boxed).toContain('product-row is-boxed');
  expect(boxed).toContain('สินค้าในประเภทเดียวกัน (1,200)');
  expect(boxed).toContain('สินค้าอื่นในหมวด สบู่');
  expect(boxed).not.toContain('product-row-bar');
  const plain = renderToStaticMarkup(<ProductRow index={0} type="สบู่" navigate={() => {}} />);
  expect(plain).toContain('product-row-bar');
  expect(plain).not.toContain('is-boxed');
});

it('asks the product rows for pictured products first, without one-baht placeholders', () => {
  expect(productRowQuery('สบู่')).toEqual({ type: 'สบู่', pageSize: '12', sort: 'images-first' });
  expect(productRowTypes).toEqual(['เครื่องสำอาง', 'บำรุงผม', 'ครีมซอง', 'โลชั่น', 'สบู่', 'ลิป']);
  const row = renderToStaticMarkup(<ProductRow index={0} type="สบู่" navigate={() => {}} onSelect={() => {}} />);
  expect(row).toContain('id="product-row-0"');
  expect(row).toContain('aria-label="ดูทั้งหมดในประเภทสบู่"');
  expect(row).toContain('aria-busy="true"');
});

it('shows a product card with its details and a placeholder when there is no photo', () => {
  const item = { id: '7', code: 'A-7', name: 'สบู่สมุนไพร', category: 'สบู่', unit: '-', price: '35', images: [] };
  const without = renderToStaticMarkup(<ProductCard item={item} onSelect={() => {}} />);
  for (const value of ['สบู่สมุนไพร', '฿35.00', 'ยังไม่มีรูปสินค้า', 'ดูรายละเอียดสินค้า']) expect(without).toContain(value);
  expect(without).not.toContain('A-7');
  // The card is a link to the product with its address, and the cart button is its own control after it, never inside it.
  expect(without).toMatch(/<a class="product-tile" href="[^"]*\/p\/7\/"/);
  expect(without).toContain('aria-label="เพิ่มลงตะกร้า สบู่สมุนไพร"');
  expect(without).toContain('<span>เพิ่มลงตะกร้า</span>');
  expect(without.indexOf('</a>')).toBeLessThan(without.indexOf('class="product-tile-cart"'));
  expect(without).not.toContain('product-tile-type');
  expect(without).not.toContain('<b>');

  const named = (name, brand) => renderToStaticMarkup(<ProductCard item={{ ...item, name, brand }} onSelect={() => {}} />);
  expect(named('นีเวีย ครีมบำรุง', 'นีเวีย')).toContain('<b>นีเวีย</b> ครีมบำรุง');
  expect(named('ครีมบำรุง', 'นีเวีย')).toContain('<b>นีเวีย</b> ครีมบำรุง');
  expect(named('ครีม นีเวีย 30 มล.', 'นีเวีย')).not.toContain('<b>');
  expect(without).not.toContain('product-tile-unit');

  const withPhoto = renderToStaticMarkup(
    <ProductCard item={{ ...item, unit: 'ก้อน', images: ['https://cdn.example.com/a.webp'] }} onSelect={() => {}} />
  );
  expect(withPhoto).toContain('src="https://cdn.example.com/a.webp"');
  expect(withPhoto).toContain('referrerPolicy="no-referrer"');
  expect(withPhoto).toContain('ก้อน');
  expect(withPhoto).not.toContain('ยังไม่มีรูปสินค้า');
});

it('gives campaign images a scrollable region and the slides a stop button', () => {
  expect(renderToStaticMarkup(<CampaignRail id="sale" title="โปรโมชันลดราคา" items={[]} onImageError={() => {}} />)).toBe('');
  const rail = renderToStaticMarkup(
    <CampaignRail id="sale" title="โปรโมชันลดราคา" items={[{ id: '1', title: '', imageUrl: 'https://cdn.example.com/s.jpg' }]} onImageError={() => {}} />
  );
  expect(rail).toContain('id="sale"');
  expect(rail).toContain('role="region"');
  expect(rail).toContain('tabindex="0"');

  const named = renderToStaticMarkup(
    <CampaignRail id="sale" title="โปรโมชันลดราคา" items={[{ id: '2', title: 'sale02', imageUrl: 'https://cdn.example.com/t.jpg' }]} onImageError={() => {}} />
  );
  expect(named).toContain('alt="sale02"');
  expect(named).not.toContain('figcaption');
  expect(named).not.toContain('<a ');

  const slides = [{ id: '1', title: 'หนึ่ง', imageUrl: 'a.jpg' }, { id: '2', title: 'สอง', imageUrl: 'b.jpg' }];
  expect(renderToStaticMarkup(<CarouselSection slides={slides} />)).toContain('หยุดเลื่อนภาพอัตโนมัติ');
  expect(renderToStaticMarkup(<CarouselSection slides={slides.slice(0, 1)} />)).not.toContain('carousel-play');

  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  const reduced = renderToStaticMarkup(<CarouselSection slides={slides} />);
  vi.unstubAllGlobals();
  expect(reduced).toContain('aria-label="เลื่อนภาพอัตโนมัติ"');
});

it('opens a linked slide or campaign image in a new tab and ignores unsafe links', () => {
  const image = { id: '1', title: 'โปร', imageUrl: 'https://cdn.example.com/s.jpg', linkUrl: 'https://example.com/sale' };
  for (const markup of [
    renderToStaticMarkup(<CampaignRail id="sale" title="โปรโมชันลดราคา" items={[image]} onImageError={() => {}} />),
    renderToStaticMarkup(<CarouselSection slides={[image]} />),
  ]) {
    expect(markup).toContain('href="https://example.com/sale"');
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain('เปิดในแท็บใหม่');
  }
  for (const linkUrl of [null, '', 'javascript:alert(1)', '/relative']) {
    expect(renderToStaticMarkup(<CarouselSection slides={[{ ...image, linkUrl }]} />)).not.toContain('<a ');
  }
});

it('shows where the product list stands and keeps the last step as plain text', () => {
  const trail = (type, search, product) => {
    const markup = renderToStaticMarkup(<Breadcrumb type={type} search={search} product={product} navigate={() => {}} />);
    return {
      links: [...markup.matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((match) => match[1]),
      current: markup.match(/aria-current="page">(.*?)<\/span>/)?.[1] ?? null,
    };
  };
  // The list of all products adds no step, so home stays the way back.
  expect(trail('', '')).toEqual({ links: ['หน้าแรก'], current: null });
  expect(trail('สบู่', '')).toEqual({ links: ['หน้าแรก'], current: 'สบู่' });
  expect(trail('', 'นีเวีย')).toEqual({ links: ['หน้าแรก'], current: 'ผลการค้นหา &quot;นีเวีย&quot;' });
  expect(trail('สบู่', 'นีเวีย')).toEqual({ links: ['หน้าแรก', 'สบู่'], current: 'ผลการค้นหา &quot;นีเวีย&quot;' });
  expect(trail('สบู่', '', 'สบู่ส้ม')).toEqual({ links: ['หน้าแรก', 'สบู่'], current: 'สบู่ส้ม' });
  expect(trail('', '', 'สบู่ส้ม')).toEqual({ links: ['หน้าแรก'], current: 'สบู่ส้ม' });
});

it('shows campaign images side by side with equal treatment', () => {
  const items = [1, 2, 3].map((n) => ({ id: String(n), title: `โปร ${n}`, imageUrl: `https://cdn.example.com/${n}.jpg` }));
  const markup = renderToStaticMarkup(<CampaignRail id="sale" title="โปรโมชันลดราคา" items={items} onImageError={() => {}} />);
  expect(markup.match(/<li class="campaign-tile">/g)).toHaveLength(3);
  expect(markup.match(/data-rail-copy="(?:before|after)" aria-hidden="true"/g)).toHaveLength(6);
  // The cards do not lie over one another, so none needs a place above the rest.
  expect(markup).not.toContain('z-index');
});

it('shows welcome banners one at a time and skips the ones already closed', () => {
  const banners = [
    { id: '1', title: 'ต้อนรับหนึ่ง', imageUrl: 'https://cdn.example.com/1.jpg', linkUrl: 'https://example.com/a' },
    { id: '2', title: 'ต้อนรับสอง', imageUrl: 'https://cdn.example.com/2.jpg', linkUrl: null },
  ];
  const render = (seen) => {
    vi.stubGlobal('sessionStorage', { getItem: () => JSON.stringify(seen), setItem: () => {} });
    const markup = renderToStaticMarkup(<WelcomePopup banners={banners} />);
    vi.unstubAllGlobals();
    return markup;
  };

  const first = render([]);
  expect(first).toContain('ต้อนรับหนึ่ง');
  expect(first).not.toContain('ต้อนรับสอง');
  expect(first).toContain('แบนเนอร์ต้อนรับ 1 จาก 2');
  expect(first).toContain('aria-label="ปิดแบนเนอร์"');
  expect(first).toContain('href="https://example.com/a"');

  const second = render(['1|https://cdn.example.com/1.jpg']);
  expect(second).toContain('ต้อนรับสอง');
  expect(second).not.toContain('<a ');

  expect(render(['1|https://cdn.example.com/1.jpg', '2|https://cdn.example.com/2.jpg'])).toBe('');
  // A new picture on the same row is shown again.
  expect(render(['1|https://cdn.example.com/old.jpg'])).toContain('ต้อนรับหนึ่ง');
  expect(renderToStaticMarkup(<WelcomePopup banners={[]} />)).toBe('');
});

it('keeps what the customer is looking at in the page address', () => {
  expect(parseRoute('')).toEqual(homeRoute);
  expect(parseRoute('?utm=1&page=3')).toEqual(homeRoute);
  // There is no list of every product, so old links to it open the home page.
  for (const old of ['?view=all', '/products/', '/products/?page=3']) expect(parseRoute(old)).toEqual(homeRoute);
  // There is no unit filter, so an old link with only a unit opens the home page.
  expect(parseRoute('?unit=box')).toEqual(homeRoute);
  expect(parseRoute('?product=A-1')).toEqual(productRoute('A-1'));
  for (const page of ['0', '-1', '2.5', 'abc', '']) expect(parseRoute(`?view=all&page=${page}`).page).toBe(1);
  expect(parseRoute(`?q=${'a'.repeat(150)}`).q).toHaveLength(100);

  expect(routeHref(homeRoute)).toBe('/');
  expect(routeHref(listRoute())).toBe('/');
  const full = listRoute({ type: 'บำรุงผม & สปา', q: 'นีเวีย #1', page: 3 });
  expect(parseRoute(routeHref(full))).toEqual(full);
  expect(routeHref(listRoute({ type: 'สบู่' }))).not.toContain('view=');

  expect(pageTitle(homeRoute, '')).toBe('SPTC');
  expect(pageTitle(listRoute({ type: 'สบู่' }), '')).toBe('สบู่ | SPTC');
  expect(pageTitle(listRoute({ type: 'สบู่', q: 'ส้ม' }), '')).toBe('ผลการค้นหา "ส้ม" | SPTC');
  expect(pageTitle(productRoute('7'), '')).toBe('รายละเอียดสินค้า | SPTC');
  expect(pageTitle(productRoute('7'), 'สบู่ส้ม')).toBe('สบู่ส้ม | SPTC');
});

it('shows the product list on its own page and leaves it off the home page', () => {
  vi.stubGlobal('window', { location: { search: '?type=%E0%B8%AA%E0%B8%9A%E0%B8%B9%E0%B9%88' }, matchMedia: () => ({ matches: false }) });
  const list = renderToStaticMarkup(<App account={account} cart={cart} />);
  vi.unstubAllGlobals();
  expect(list).toContain('id="catalog"');
  expect(list).not.toContain('<select');
  expect(list).toContain('aria-label="เส้นทางนำทาง"');
  expect(list).not.toContain('ดูสินค้าทั้งหมด');
});

it('renders the home page with the announcement and no way to a list of every product', () => {
  const page = renderToStaticMarkup(<App account={account} cart={cart} />);
  expect(page).toContain('store-announcement');
  // The message bar heads the header; the sample-data badge shows only in demo mode.
  expect(page).toMatch(/class="store-utility"><p class="store-announcement">/);
  expect(page).not.toContain('store-demo-badge');
  expect(page).toContain('ออกจากระบบ');
  expect(page).toContain('aria-label="ตะกร้า มีสินค้า 0 ชิ้น"');
  expect(page).toContain('class="store-toast-region" role="status"></div>');
  expect(page).not.toContain('id="catalog"');
  expect(page).not.toContain('เส้นทางนำทาง');
  expect(page).not.toContain('href="/products/"');
  expect(page).not.toContain('สินค้าทั้งหมด');
});

it('shows the category bar: home first, then types with counts, with the selected one marked', () => {
  const counts = [
    { name: 'บำรุงผม', count: 12 },
    { name: 'สบู่', count: 3 },
    { name: 'ยังไม่มีสินค้า', count: 0 },
  ];
  const all = renderToStaticMarkup(
    <CategoryNav types={counts.map((c) => c.name)} typeCounts={counts} route={{ view: "list" }} navigate={() => {}} />
  );
  expect(all).toContain('href="/"><span>หน้าแรก</span>');
  // No headings over the list and no entry for all products.
  for (const value of ['>หมวดหมู่สินค้า<', '<span>ประเภทสินค้า</span>', '<span>สินค้าทั้งหมด</span>', 'href="/products/"']) expect(all).not.toContain(value);
  expect(all).toContain('บำรุงผม');
  expect(all).toContain('(12)');
  expect(all).not.toContain('ยังไม่มีสินค้า');
  expect(all).not.toContain('aria-current');

  const selected = renderToStaticMarkup(
    <CategoryNav types={counts.map((c) => c.name)} typeCounts={counts} route={{ view: "list", type: "ยังไม่มีสินค้า" }} navigate={() => {}} />
  );
  expect(selected).toContain('ยังไม่มีสินค้า');
  expect(selected).toContain('(0)');
  expect(selected).toMatch(/aria-current="page"[^>]*><span>ยังไม่มีสินค้า<\/span>/);
  expect(renderToStaticMarkup(<CategoryNav types={[]} typeCounts={[]} route={{ view: "home" }} navigate={() => {}} />)).toBe('');
});

it('shows a short result in the toast and keeps its region on the page', () => {
  const empty = renderToStaticMarkup(<Toast text="" tone="success" />);
  expect(empty).toBe('<div class="store-toast-region" role="status"></div>');
  const done = renderToStaticMarkup(<Toast text="อัปเดตตะกร้าเรียบร้อยแล้ว" tone="success" />);
  expect(done).toContain('data-tone="success"');
  expect(done).toContain('อัปเดตตะกร้าเรียบร้อยแล้ว');
  expect(renderToStaticMarkup(<Toast text="อัปเดตตะกร้าไม่สำเร็จ" tone="error" />)).toContain('data-tone="error"');
});

it('offers the product types in a drawer for phones, with the current one marked', () => {
  const counts = [{ name: 'สบู่', count: 3 }, { name: 'ว่าง', count: 0 }];
  const markup = renderToStaticMarkup(<CategoryDrawer route={listRoute({ type: 'สบู่' })} navigate={() => {}} account={account}
    hasPromotions types={['สบู่', 'ว่าง']} typeCounts={counts} />);
  expect(markup).toContain('aria-label="เปิดเมนูประเภทสินค้า"');
  expect(markup).toContain('aria-expanded="false"');
  for (const value of ['<dialog', 'role="tablist"', 'บัญชีผู้ใช้', 'Promotions', 'ปิดเมนูประเภทสินค้า', '(3)']) expect(markup).toContain(value);
  expect(markup).not.toContain('หน้าแรก');
  expect(markup).not.toContain('ว่าง');
  expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
});

it('marks the searched words and suggests each matching product type once', () => {
  expect(renderToStaticMarkup(<p><Highlight text="Case ใส case" term="CASE" /></p>)).toBe('<p><mark>Case</mark> ใส <mark>case</mark></p>');
  expect(renderToStaticMarkup(<p><Highlight text="<b> สบู่" term="ครีม" /></p>)).toBe('<p>&lt;b&gt; สบู่</p>');

  const types = ['สบู่', 'บำรุงผิว', 'ว่าง สบู่', 'ลิป'];
  const counts = [{ name: 'สบู่', count: 5 }, { name: 'บำรุงผิว', count: 12 }, { name: 'ว่าง สบู่', count: 0 }];
  const items = [{ category: 'บำรุงผิว' }, { category: 'สบู่' }, { category: 'ไม่มีในร้าน' }, { category: null }];
  expect(suggestedTypes('สบู่', types, counts, items)).toEqual([{ name: 'สบู่', count: 5 }, { name: 'บำรุงผิว', count: 12 }]);

  const waiting = renderToStaticMarkup(<SearchPanel term="สบู่" types={types} typeCounts={counts} navigate={() => {}} onPick={() => {}} />);
  expect(waiting).toContain('กำลังค้นหา');
  expect(waiting).toContain(`href="/${encodeURIComponent('สบู่')}/c/"`);
  expect(waiting).not.toContain('แสดงทั้งหมด');
});

it('draws a loader that goes from a spin to a smile and joins up with its next round', () => {
  const start = loaderFrame(0);
  const smile = loaderFrame(0.999);
  expect(smile.length).toBe(start.length);
  // The spin ends where the smile rests, whole turns later.
  expect(Math.cos(((loaderFrame(0.6199).start - smile.start) * Math.PI) / 180)).toBeCloseTo(1, 5);
  expect(smile.eyes).toBeCloseTo(1, 5);
  expect(loaderFrame(0.3).eyes).toBe(0);

  const tile = renderToStaticMarkup(<><Loader /><Loader /></>);
  expect(tile).toContain('role="status"');
  expect(tile).toContain('กำลังโหลด');
  const ids = [...tile.matchAll(/<linearGradient id="([^"]+)"/g)].map((match) => match[1]);
  expect(new Set(ids).size).toBe(2);
  const quiet = renderToStaticMarkup(<Loader small silent />);
  expect(quiet).toContain('class="loader is-small"');
  expect(quiet).not.toContain('กำลังโหลด');
});

it('shows the brand above the name only when the product has one, and nothing the shop cannot back', () => {
  const render = (brand) => renderToStaticMarkup(<ProductInfo item={{ id: '1', code: 'SP-1', name: 'สบู่', brand, price: '35' }} />);
  expect(render('ตราตัวอย่าง')).toContain('<p class="product-brand">ตราตัวอย่าง</p>');
  for (const none of [null, '', '-']) expect(render(none)).not.toContain('product-brand');
  for (const value of ['รีวิว', 'ขายไปแล้ว', 'โค้ดส่วนลด', 'ส่งฟรี', 'สาขา', 'Save']) expect(render('ก')).not.toContain(value);
});

it('heads the order box with the name and code, with the summary after the box', () => {
  const item = { id: '1', code: 'SP-1', name: 'สบู่', price: '35' };
  const plain = renderToStaticMarkup(<ProductInfo item={item} />);
  expect(plain).toMatch(/<div class="product-order"><div class="product-heading">.*<h2 [^>]*>สบู่<\/h2><p class="product-code">.*<\/div><p class="product-price">/);
  expect(plain).toContain('class="product-view"');
  // The summary comes after the order box, as it is read and as it stands on the page.
  const withNote = renderToStaticMarkup(<ProductInfo item={{ ...item, shortNote: 'สรุป' }} />);
  expect(withNote.indexOf('product-about')).toBeGreaterThan(withNote.indexOf('product-order'));
  expect(plain).not.toContain('product-about');
});

it('turns "name: value" lines of a description into a table and keeps the rest as text', () => {
  const note = 'สบู่ก้อน\n\nประเทศผู้ผลิต: ประเทศไทย\nวิธีใช้ : ถูแล้วล้างออก\nดูที่ https://example.com\nเปิด 12:30 น.';
  expect(descriptionBlocks(note)).toEqual([
    { text: 'สบู่ก้อน' },
    { rows: [['ประเทศผู้ผลิต', 'ประเทศไทย'], ['วิธีใช้', 'ถูแล้วล้างออก']] },
    { text: 'ดูที่ https://example.com\nเปิด 12:30 น.' },
  ]);
  expect(descriptionBlocks(null)).toEqual([]);

  const open = renderToStaticMarkup(<ProductTabs note={note} />);
  for (const value of ['รายละเอียดสินค้า</h3>', '<dt>ประเทศผู้ผลิต</dt>']) expect(open).toContain(value);
  // Only the details: no promotion or payment tab.
  for (const value of ['role="tab"', 'โปรโมช', 'ชำระเงินและการจัดส่ง', 'ซ่อน', '<button']) expect(open).not.toContain(value);
  expect(renderToStaticMarkup(<ProductTabs note="" />)).toContain('ยังไม่มีรายละเอียดสินค้า');
});

it('opens a large view from the product picture, and only when there is one', () => {
  const item = { id: '1', code: 'SP-1', name: 'สบู่', price: '35' };
  expect(renderToStaticMarkup(<ProductInfo item={{ ...item, images: ['/a.jpg'] }} />)).toContain('aria-label="ดูรูป สบู่ ขนาดใหญ่"');
  expect(renderToStaticMarkup(<ProductInfo item={item} />)).not.toContain('product-zoom');

  const viewer = renderToStaticMarkup(<ImageViewer name="สบู่" images={['/a.jpg', '/b.jpg']} selected={1} />);
  for (const value of ['<h2 id="image-viewer-title">สบู่</h2>', 'aria-label="ปิดรูปสินค้า"', 'aria-label="ขยายรูป"', 'คลิกเพื่อขยาย']) expect(viewer).toContain(value);
  const photo = viewer.match(/<img[^>]*class="product-photo fade-img"[^>]*>/)?.[0] ?? '';
  expect(photo).toContain('src="/b.jpg"');
});

it('marks one picture in the viewer even when two places hold the same file', () => {
  const viewer = renderToStaticMarkup(<ImageViewer name="สบู่" images={['/a.jpg', '/a.jpg']} selected={1} />);
  expect(viewer.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(viewer.match(/class="is-active"/g)).toHaveLength(1);
  expect(viewer).toMatch(/is-active"[^>]*aria-label="ดูรูปที่ 2"/);
});

it('reads where a picture was pressed as a share of its frame', () => {
  const box = { left: 100, top: 50, width: 200, height: 100 };
  expect(pointIn(box, { clientX: 150, clientY: 125 })).toEqual({ x: 0.25, y: 0.75 });
  expect(pointIn(box, { clientX: 0, clientY: 900 })).toEqual({ x: 0, y: 1 });
  expect(pointIn({ left: 0, top: 0, width: 0, height: 0 }, { clientX: 5, clientY: 5 })).toEqual({ x: 0.5, y: 0.5 });
});

it('shows every category in a scrollable bar and offers all categories in a collapsed panel', () => {
  const types = ['กาแฟ', 'สบู่', 'ลิป', 'แชมพู', 'ครีม'];
  const html = renderToStaticMarkup(<CategoryNav types={types} route={{ view: 'list', type: 'ครีม' }} navigate={() => {}} />);
  const panelStart = html.indexOf('class="category-nav-panel"');
  const row = html.slice(0, panelStart);
  expect(row).toMatch(/aria-current="page"[^>]*><span>ครีม<\/span>/);
  expect(row).toContain('แชมพู');
  expect(row).toContain('เลื่อนหมวดหมู่สินค้าถัดไป');
  expect(row).toContain('aria-expanded="false"');
  expect(html.slice(panelStart)).toContain('hidden=""');
  expect(html.slice(panelStart)).toContain('ค้นหาหมวดหมู่');
  expect(html.slice(panelStart)).toContain('class="category-panel-grid"');
  expect(html.slice(panelStart)).toContain('แชมพู');
});


it('gives the product page the whole width, with no list of types beside it', () => {
  const page = renderToStaticMarkup(<ProductPage id="1" navigate={() => {}} onName={() => {}} />);
  expect(page).toContain('class="product-page"');
  expect(page).not.toContain('catalog-sidebar');
});

it('names the first line after the promotions, with a bolt, only while there are some', () => {
  const render = (hasPromotions) => renderToStaticMarkup(<CategoryNav types={['สบู่']} route={{ view: 'home' }} hasPromotions={hasPromotions} navigate={() => {}} />);
  expect(render(true)).toContain('category-nav-promo');
  expect(render(true)).toMatch(/<img class="bolt-icon" src="[^"]*promo-bolt[^"]*" alt=""\/><span>Promotions<\/span>/);
  expect(render(true)).not.toContain('หน้าแรก');
  expect(render(false)).toContain('<span>หน้าแรก</span>');
  expect(render(false)).not.toContain('Promotions');
});

it('shows the neighboring slides and marks the current slide in the pagination', () => {
  const slides = [1, 2, 3].map((n) => ({ id: String(n), title: `ภาพ ${n}`, imageUrl: `https://cdn.example.com/${n}.jpg` }));
  const markup = renderToStaticMarkup(<CarouselSection slides={slides} />);
  const peek = (n) => markup.match(new RegExp(String.raw`<img[^>]*src="https://cdn\.example\.com/${n}\.jpg"[^>]*>`))?.[0] ?? '';
  expect(peek(3)).toContain('carousel-peek fade-img');
  expect(peek(3)).toContain('data-offset="-1"');
  expect(peek(2)).toContain('carousel-peek fade-img');
  expect(peek(2)).toContain('data-offset="1"');
  expect(markup.match(/aria-label="สไลด์ที่ \d+/g)).toHaveLength(3);
  expect(markup.match(/aria-current="true"/g)).toHaveLength(1);
  // The dots are plain round ones; the shown slide's is marked, and none carries a bar.
  expect(markup).not.toContain('carousel-progress');
  const single = renderToStaticMarkup(<CarouselSection slides={slides.slice(0, 1)} />);
  expect(single).not.toContain('carousel-peek');
  expect(single).not.toContain('carousel-dots');
});

it('shows the promotion images of the level in the same rail as the sale promotions', () => {
  const image = (id) => ({ id, title: 'โปร ' + id, imageUrl: 'https://cdn.example.com/' + id + '.jpg', linkUrl: null });
  const render = (n) => renderToStaticMarkup(<CampaignRail id="level-promotions" title="โปรโมชันตามระดับ" items={Array.from({ length: n }, (_, i) => image(String(i + 1)))} onImageError={() => {}} />);
  expect(render(0)).toBe('');
  expect(render(1)).toContain('id="level-promotions"');
  expect(render(1)).toContain('โปรโมชันตามระดับ');
  expect(render(5).match(/<img /g)?.length).toBeGreaterThanOrEqual(5);
});

it('shows the marks of Facebook and LINE, as links only where their addresses are set', () => {
  // No address is set in the repository, so the marks stand without links.
  const marks = renderToStaticMarkup(<SocialIcons />);
  expect(marks.match(/<svg /g)).toHaveLength(2);
  for (const value of ['title="Facebook"', 'title="LINE"', 'aria-hidden="true"']) expect(marks).toContain(value);
  expect(marks).not.toContain('<a ');
});

it('polls storefront only while on the home page, pauses offline, and shares updates across tabs', async () => {
  vi.useFakeTimers();
  try {
    const makeEmitter = () => {
      const listeners = new Map();
      return {
        addEventListener: (name, fn) => {
          if (!listeners.has(name)) listeners.set(name, new Set());
          listeners.get(name).add(fn);
        },
        removeEventListener: (name, fn) => listeners.get(name)?.delete(fn),
        emit: (name) => listeners.get(name)?.forEach((fn) => fn()),
      };
    };
    const doc = { hidden: false, ...makeEmitter() };
    const win = makeEmitter();
    const nav = { onLine: true };
    const peers = [];
    const createChannel = () => {
      const ch = {
        onmessage: null,
        postMessage(data) {
          for (const other of peers) if (other !== ch) other.onmessage?.({ data });
        },
        close() {
          const index = peers.indexOf(ch);
          if (index >= 0) peers.splice(index, 1);
        },
      };
      peers.push(ch);
      return ch;
    };

    let fetchCountA = 0;
    let fetchCountB = 0;
    const seenA = [];
    const seenB = [];
    const sample = (title) => ({ carousel: [{ id: '1', title, position: 1, imageUrl: '/website-images/carousel/a.png', linkUrl: null }], promoBanner: [], promoSale: [], promoLevel: [], company: null, demo: true });

    const pollerA = createStorefrontPoller({
      fetchData: async () => sample(`slide-${++fetchCountA}`),
      onData: (data) => seenA.push(data.carousel[0].title),
      intervalMs: 60000,
      jitterMs: 0,
      doc,
      win,
      nav,
      createChannel,
    });
    const pollerB = createStorefrontPoller({
      fetchData: async () => sample(`b-${++fetchCountB}`),
      onData: (data) => seenB.push(data.carousel[0].title),
      intervalMs: 60000,
      jitterMs: 0,
      doc,
      win,
      nav,
      createChannel,
    });

    // Landing on a non-home page loads once for footer/header, then does NOT poll.
    pollerA.setActive(false);
    await vi.advanceTimersByTimeAsync(180000);
    expect(fetchCountA).toBe(1);
    expect(seenB).toEqual(['slide-1']);

    // Entering home page refreshes immediately and starts the 60s schedule.
    pollerA.setActive(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchCountA).toBe(2);

    // Offline pauses scheduled polling; coming back online refreshes.
    nav.onLine = false;
    await vi.advanceTimersByTimeAsync(60000);
    expect(fetchCountA).toBe(2);
    nav.onLine = true;
    win.emit('online');
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchCountA).toBe(3);

    // Sibling tab enters home (loads once and broadcasts), so Tab A skips its next scheduled poll.
    pollerB.setActive(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchCountB).toBe(1);
    await vi.advanceTimersByTimeAsync(60000);
    expect(fetchCountA + fetchCountB).toBe(5);

    pollerA.dispose();
    pollerB.dispose();
    expect(peers).toHaveLength(0);
  } finally {
    vi.useRealTimers();
  }
});
