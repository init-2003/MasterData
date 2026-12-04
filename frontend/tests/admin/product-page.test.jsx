import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { ProductPage } from '../../admin/src/pages/ProductPage.jsx';
import { ProductDetail } from '../../admin/src/components/product/ProductDetail.jsx';

afterEach(() => vi.unstubAllGlobals());

it('requests product images only when the saved display preference is enabled', () => {
  const app = {
    items: [{ id: 'A&B', code: 'A&B', name: 'สินค้า', category: '', unit: '', price: null }],
    types: [], units: [], selectedType: '', selectedUnit: '', searchInput: '',
    display: (value) => value || '—', price: () => '—', detailLabel: () => 'ดูรายละเอียด',
    catalogImageVersion: 123, $refs: {},
  };
  vi.stubGlobal('sessionStorage', { getItem: () => null });
  const hidden = renderToStaticMarkup(<ProductPage app={app} />);
  expect(hidden).toContain('แสดงรูปสินค้า');
  expect(hidden).not.toContain('/admin/product-image');
  vi.stubGlobal('sessionStorage', { getItem: () => 'true' });
  const shown = renderToStaticMarkup(<ProductPage app={app} />);
  expect(shown).toContain('/admin/product-image?id=A%26B&amp;slot=1&amp;v=123');
  expect(shown).toContain('checked=""');
});

it('restores grid view with the same product, price and detail action', () => {
  vi.stubGlobal('sessionStorage', { getItem: (key) => key === 'sptc.product-view' ? 'grid' : null });
  const app = {
    items: [{ id: 'P1', code: 'P1', name: 'สินค้าไทย', price: '12' }],
    types: [], units: [], selectedType: '', selectedUnit: '', searchInput: '',
    display: (value) => value || '—', price: (value) => `${value} บาท`, detailLabel: () => 'ดูรายละเอียด สินค้าไทย',
    catalogImageVersion: 1, $refs: {},
  };
  const markup = renderToStaticMarkup(<ProductPage app={app} />);
  expect(markup).toContain('class="product-grid"');
  expect(markup).toContain('สินค้าไทย');
  expect(markup).toContain('12 บาท');
  expect(markup).toContain('data-product-id="P1"');
  expect(markup).toContain('/admin/product-image?id=P1');
  expect(markup).not.toContain('class="product-table"');
});

it('uses pre-resolved thumbnail URLs and avoids image requests when a product has no images', () => {
  vi.stubGlobal('sessionStorage', { getItem: (key) => key === 'sptc.product-view' ? 'grid' : null });
  const app = {
    items: [
      { id: 'P1', code: 'P1', name: 'มีรูป', price: '10', images: [{ slot: 1, url: 'http://api.localhost:8094/product-images/P1/photo.png', external: false }] },
      { id: 'P2', code: 'P2', name: 'ไม่มีรูป', price: '20', images: [] },
      { id: 'P3', code: 'P3', name: 'ลิงก์นอก', price: '30', images: [{ slot: 1, url: 'https://cdn.example.com/product-images/p3.jpg', external: true }] },
    ],
    types: [], units: [], selectedType: '', selectedUnit: '', searchInput: '',
    display: (value) => value || '—', price: (value) => `${value} บาท`, detailLabel: () => 'ดูรายละเอียด',
    catalogImageVersion: 1, $refs: {},
  };
  const markup = renderToStaticMarkup(<ProductPage app={app} />);
  expect(markup).toContain('http://api.localhost:8094/product-images/P1/photo.png?w=480');
  expect(markup).toContain('https://cdn.example.com/product-images/p3.jpg');
  expect(markup).not.toContain('https://cdn.example.com/product-images/p3.jpg?w=');
  expect(markup).not.toContain('/admin/product-image');
});

it('renders multi-level prices (1-4) in ProductDetail view and edit modes', () => {
  const baseApp = {
    detailOpen: true,
    editingDetail: false,
    savingDetail: false,
    detailSaveError: '',
    selectedProduct: { id: 'P1', code: 'SP-0001', name: 'กระเบื้อง', category: 'กระเบื้อง', unit: 'กล่อง', price: '100.00' },
    imageSlots: [],
    imagesLoading: false,
    imagesError: false,
    pricesLoading: false,
    pricesError: '',
    priceMultiLevel: true,
    priceLevels: [
      { level: 1, label: 'ขายปลีก', price: '100.00' },
      { level: 2, label: 'ขายส่ง 1', price: '90.00' },
      { level: 3, label: 'ขายส่ง 2', price: null },
      { level: 4, label: null, price: '75.00' },
    ],
    priceInput: '100.00',
    priceError: '',
    levelPriceInputs: { 2: '90.00', 3: '', 4: '75.00' },
    levelPriceErrors: { 2: '', 3: '', 4: '' },
    note: '',
    noteLoading: false,
    noteError: '',
    noteInput: '',
    shortNote: '',
    shortNoteLoading: false,
    shortNoteError: '',
    shortNoteInput: '',
    shortNoteLimit: 255,
    display: (value) => value || '—',
    price: (value) => (value ? `฿${value}` : '—'),
    priceLevelLabel: (level, label) => (label ? `ระดับ ${level} · ${label}` : `ระดับ ${level}`),
    $refs: {},
  };
  const viewHtml = renderToStaticMarkup(<ProductDetail app={baseApp} />);
  for (const text of ['ระดับ 1 · ขายปลีก', '฿100.00', 'ระดับ 2 · ขายส่ง 1', '฿90.00', 'ระดับ 3 · ขายส่ง 2', 'ระดับ 4', '฿75.00']) {
    expect(viewHtml).toContain(text);
  }
  const editHtml = renderToStaticMarkup(<ProductDetail app={{ ...baseApp, editingDetail: true }} />);
  for (const attr of ['id="detail-price"', 'id="detail-price-2"', 'id="detail-price-3"', 'id="detail-price-4"', 'placeholder="ยังไม่ตั้งราคา"']) {
    expect(editHtml).toContain(attr);
  }
});
