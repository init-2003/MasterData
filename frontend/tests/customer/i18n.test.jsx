import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import i18n, { languages, setLanguage, t } from '../../customer/src/i18n/index.js';
import th from '../../customer/src/i18n/th.json';
import en from '../../customer/src/i18n/en.json';
import { loginError, loginProblems } from '../../customer/src/pages/LoginPage.jsx';
import { pageTitle, listRoute } from '../../customer/src/routes/route.js';
import { cartMessages } from '../../customer/src/store/cart-store.js';
import { amountWords, orderDate, statusName } from '../../customer/src/utils/order-format.js';
import { EmptyCart } from '../../customer/src/components/cart/EmptyCart.jsx';
import { LanguageSwitch } from '../../customer/src/components/common/LanguageSwitch.jsx';
import { ProductListPage } from '../../customer/src/pages/ProductListPage.jsx';

afterEach(() => { setLanguage('th'); });

// The keys of a language file, as paths such as `header.cart`. A plural is counted as one key.
const keys = (tree, prefix = '') => Object.entries(tree).flatMap(([name, value]) => (value && typeof value === 'object'
  ? keys(value, `${prefix}${name}.`)
  : [`${prefix}${name}`.replace(/_(zero|one|two|few|many|other)$/, '')]));

it('has the same words in both languages', () => {
  const thai = new Set(keys(th));
  const english = new Set(keys(en));
  expect([...thai].filter((key) => !english.has(key))).toEqual([]);
  expect([...english].filter((key) => !thai.has(key))).toEqual([]);
  expect(languages).toEqual(['th', 'en']);
});

it('has no Thai in the English file', () => {
  expect(JSON.stringify(en)).not.toMatch(/[ก-๙]/);
});

it('starts in Thai and changes every page at once', () => {
  expect(i18n.language).toBe('th');
  expect(renderToStaticMarkup(<EmptyCart navigate={() => {}} />)).toContain('ไม่มีสินค้าในตะกร้า');
  setLanguage('en');
  expect(renderToStaticMarkup(<EmptyCart navigate={() => {}} />)).toContain('Your cart is empty');
});

it('follows the language in messages, titles and formats that are not components', () => {
  setLanguage('en');
  expect(loginError({ code: 'invalid_credentials' })).toBe('The username or password is not correct');
  expect(loginProblems('', '')).toEqual({ username: 'Please enter your username or customer ID', password: 'Please enter your password' });
  expect(cartMessages.save).toBe('Could not save the cart. The latest cart has been loaded');
  expect(pageTitle(listRoute({ q: 'soap' }))).toBe('Search results for "soap" | SPTC');
  expect(statusName({ status: '3', statusName: 'ออกใบเสร็จแล้ว' })).toBe('Receipt issued');
  // A state with no name of ours keeps the name the shop saved.
  expect(statusName({ status: '9', statusName: 'รอตรวจสอบ' })).toBe('รอตรวจสอบ');
  expect(amountWords('346.75')).toBe('Three hundred forty-six baht and seventy-five satang');
  expect(orderDate('2026-12-02T15:31:00')).toContain('2026');
  setLanguage('th');
  expect(statusName({ status: '1', statusName: '' })).toBe('กำลังดำเนินการ');
  expect(amountWords('1833')).toBe('หนึ่งพันแปดร้อยสามสิบสามบาทถ้วน');
  expect(orderDate('2026-12-02T15:31:00')).toBe('2 ธ.ค. 2026 15:31');
});

it('says one item and many items in English, and one form in Thai', () => {
  setLanguage('en');
  expect(t('header.cartLabel', { count: 1 })).toBe('Cart, 1 item');
  expect(t('header.cartLabel', { count: 3 })).toBe('Cart, 3 items');
  setLanguage('th');
  expect(t('header.cartLabel', { count: 1 })).toBe('ตะกร้า มีสินค้า 1 ชิ้น');
  expect(t('header.cartLabel', { count: 3 })).toBe('ตะกร้า มีสินค้า 3 ชิ้น');
});

it('shows the language in use, and the list of languages with that one marked', () => {
  const marks = renderToStaticMarkup(<LanguageSwitch />);
  expect(marks).toContain('<span>Thai</span>');
  expect(marks).toContain('>English</button>');
  expect(marks.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(marks).toMatch(/lang="th" aria-pressed="true"/);
  // The list stays closed until it is asked for.
  expect(marks).toContain('aria-expanded="false"');
  setLanguage('en');
  expect(renderToStaticMarkup(<LanguageSwitch />)).toContain('<span>English</span>');
});

it('counts the listed products in the language of the page', () => {
  const catalog = { items: [{ id: 'A1', name: 'Soap', price: '10' }], page: 1, pageSize: 24, total: 1, totalPages: 1 };
  const list = () => renderToStaticMarkup(<ProductListPage route={listRoute()} navigate={() => {}} catalog={catalog}
    onSelect={() => {}} onAddToCart={() => {}} />);
  expect(list()).toContain('1–1 จาก 1 รายการ');
  setLanguage('en');
  expect(list()).toContain('1–1 of 1 item');
  expect(list()).not.toContain('จาก');
});
