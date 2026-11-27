import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { CarouselSection } from '../../customer/src/components/CarouselSection.jsx';
import { ProductDetailModal } from '../../customer/src/components/ProductDetailModal.jsx';
import { Breadcrumb } from '../../customer/src/components/Breadcrumb.jsx';
import { WelcomePopup } from '../../customer/src/components/WelcomePopup.jsx';
import { CampaignRail } from '../../customer/src/components/CampaignRail.jsx';
import { ProductCard } from '../../customer/src/components/ProductCard.jsx';
import { ProductRow, productRowQuery } from '../../customer/src/components/ProductRow.jsx';
import { productRowTypes } from '../../customer/src/config/storefront.js';
import { homeRoute, listRoute, pageTitle, parseRoute, routeHref } from '../../customer/src/services/route.js';
import { App } from '../../customer/src/App.jsx';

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
    <ProductDetailModal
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
      loading={false}
      error={false}
      onClose={() => {}}
      onRetry={() => {}}
    />
  );
  expect(detail).toContain('SP-0001');
  expect(detail).toContain('กระเบื้องพอร์ซเลน');
  expect(detail).toContain('ลายหินอ่อน');
  expect(detail).toContain('referrerPolicy="no-referrer"');
});

it('asks the product rows for pictured products first, without one-baht placeholders', () => {
  expect(productRowQuery('สบู่')).toEqual({ type: 'สบู่', pageSize: '12', sort: 'images-first', excludeLowPrice: '1' });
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
  // The cart button is its own control after the card button, never inside it.
  expect(without).toContain('aria-label="หยิบใส่ตะกร้า สบู่สมุนไพร"');
  expect(without.indexOf('</button>')).toBeLessThan(without.indexOf('class="product-tile-cart"'));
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
  const trail = (type, search) => {
    const markup = renderToStaticMarkup(<Breadcrumb type={type} search={search} navigate={() => {}} />);
    return {
      links: [...markup.matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((match) => match[1]),
      current: markup.match(/aria-current="page">(.*?)<\/span>/)[1],
    };
  };
  expect(trail('', '')).toEqual({ links: ['หน้าแรก'], current: 'สินค้าทั้งหมด' });
  expect(trail('สบู่', '')).toEqual({ links: ['หน้าแรก'], current: 'สบู่' });
  expect(trail('', 'นีเวีย')).toEqual({ links: ['หน้าแรก'], current: 'ผลการค้นหา &quot;นีเวีย&quot;' });
  expect(trail('สบู่', 'นีเวีย')).toEqual({ links: ['หน้าแรก', 'สบู่'], current: 'ผลการค้นหา &quot;นีเวีย&quot;' });
});

it('stacks campaign images with the first card in front', () => {
  const items = [1, 2, 3].map((n) => ({ id: String(n), title: `โปร ${n}`, imageUrl: `https://cdn.example.com/${n}.jpg` }));
  const markup = renderToStaticMarkup(<CampaignRail id="sale" title="โปรโมชันลดราคา" items={items} onImageError={() => {}} />);
  expect(markup.match(/class="campaign-tile[^"]*"/g)).toEqual(['class="campaign-tile is-front"', 'class="campaign-tile"', 'class="campaign-tile"']);
  // The front card is above the rest, which descend from left to right.
  expect([...markup.matchAll(/z-index:(\d+)/g)].map((match) => Number(match[1]))).toEqual([4, 2, 1]);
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
  expect(parseRoute('?view=all')).toEqual(listRoute());
  // There is no unit filter, so an old link with only a unit opens the home page.
  expect(parseRoute('?unit=box')).toEqual(homeRoute);
  expect(parseRoute('?product=A-1')).toEqual({ ...homeRoute, product: 'A-1' });
  for (const page of ['0', '-1', '2.5', 'abc', '']) expect(parseRoute(`?view=all&page=${page}`).page).toBe(1);
  expect(parseRoute(`?q=${'a'.repeat(150)}`).q).toHaveLength(100);

  expect(routeHref(homeRoute)).toBe('./');
  expect(routeHref(listRoute())).toBe('?view=all');
  const full = listRoute({ type: 'บำรุงผม & สปา', q: 'นีเวีย #1', page: 3, product: '0010035' });
  expect(parseRoute(routeHref(full))).toEqual(full);
  expect(routeHref(listRoute({ type: 'สบู่' }))).not.toContain('view=');

  expect(pageTitle(homeRoute, '')).toBe('SPTC. สินค้าและโปรโมชัน');
  expect(pageTitle(listRoute(), '')).toBe('สินค้าทั้งหมด | SPTC.');
  expect(pageTitle(listRoute({ type: 'สบู่' }), '')).toBe('สบู่ | SPTC.');
  expect(pageTitle(listRoute({ type: 'สบู่', q: 'ส้ม' }), '')).toBe('ผลการค้นหา "ส้ม" | SPTC.');
  expect(pageTitle(listRoute(), 'สบู่ส้ม')).toBe('สบู่ส้ม | SPTC.');
});

it('shows the product list on its own page and leaves it off the home page', () => {
  vi.stubGlobal('window', { location: { search: '?type=%E0%B8%AA%E0%B8%9A%E0%B8%B9%E0%B9%88' }, matchMedia: () => ({ matches: false }) });
  const list = renderToStaticMarkup(<App />);
  vi.unstubAllGlobals();
  expect(list).toContain('id="catalog"');
  expect(list).not.toContain('<select');
  expect(list).toContain('aria-label="เส้นทางนำทาง"');
  expect(list).not.toContain('ดูสินค้าทั้งหมด');
});

it('renders the home page with the announcement and a link to every product', () => {
  const page = renderToStaticMarkup(<App />);
  expect(page).toContain('store-announcement');
  expect(page).toContain('เข้าสู่ระบบ');
  expect(page).toContain('aria-label="ตะกร้า มีสินค้า 0 รายการ"');
  expect(page).toContain('class="store-action-notice" role="status"></p>');
  expect(page).not.toContain('id="catalog"');
  expect(page).not.toContain('เส้นทางนำทาง');
  expect(page).toContain('href="?view=all"');
  expect(page).toContain('ดูสินค้าทั้งหมด');
});
