import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { setLanguage } from '../../customer/src/i18n/index.js';
import { StoreFooter } from '../../customer/src/layouts/StoreFooter.jsx';

afterEach(() => { setLanguage('th'); });

const company = { name: 'Example Co.', address: '1 Example Road', taxId: '0000000000000', phone: '000-0000' };
const render = (props) => renderToStaticMarkup(<StoreFooter navigate={() => {}} {...props} />);

it('shows the shop, its contact and the language in the foot', () => {
  const foot = render({ company });
  for (const value of ['<footer class="store-footer"', 'Example Co.', '1 Example Road', 'เลขประจำตัวผู้เสียภาษี 0000000000000', 'โทร 000-0000',
    'ช่องทางติดต่อ', 'ข้อมูลร้าน', 'สงวนลิขสิทธิ์', 'language-switch-up', 'title="Facebook"', 'title="LINE"']) expect(foot).toContain(value);
  // The marks are light on the dark foot.
  expect(foot).toContain('fill="#d1d5db"');
});

it('links to the account pages', () => {
  const foot = render({ company: null });
  for (const value of ['บัญชีผู้ใช้งาน', 'href="/customer/account/"', 'href="/orders/history/"', 'href="/customer/account/address/"']) expect(foot).toContain(value);
});

it('gives a guest no way into the shop and no second language button', () => {
  const foot = render({ guest: true });
  for (const value of ['ช่องทางติดต่อ', 'สงวนลิขสิทธิ์', 'title="LINE"']) expect(foot).toContain(value);
  for (const value of ['href="/', 'บัญชีผู้ใช้งาน', 'language-switch']) expect(foot).not.toContain(value);
});

it('leaves out the parts the shop has nothing to show for', () => {
  const bare = render({ company: null });
  expect(bare).not.toContain('ข้อมูลร้าน');
  expect(bare).not.toContain('โทร ');
  const nameOnly = render({ company: { name: 'Example Co.', address: '', taxId: '', phone: '' } });
  expect(nameOnly).toContain('Example Co.');
  expect(nameOnly).not.toContain('เลขประจำตัวผู้เสียภาษี');
});

it('speaks English when the page does', () => {
  setLanguage('en');
  const foot = render({ company });
  for (const value of ['Your account', 'About the shop', 'Tax ID 0000000000000', 'Tel. 000-0000', 'Contact us', 'All rights reserved']) expect(foot).toContain(value);
});
