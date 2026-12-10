import i18n, { t } from '../i18n/index.js';
import { bahtTextEn } from '../../../shared/utils/baht-text-en.js';
import { bahtText } from '../../../shared/utils/baht-text.js';

// Use the Gregorian calendar with the date format of the page language.
const dateLocales = { th: 'th-TH', en: 'en-GB' };
const formats = {};
const formatter = (options, locale = dateLocales[i18n.language] ?? 'th-TH') => (formats[locale + JSON.stringify(options)] ??= new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory' }));

// Order times come without a time zone and are shown as written.
export function orderDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : formatter({ dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

// The name of the state of an order: the known states in the language of the page, any other state as the shop saved it.
export function statusName(order) {
  const { status } = order;
  if (status === '3') return t('orderStatus.receipt');
  if (status === '4') return t('orderStatus.cancelled');
  if (status === '2') return t('orderStatus.preparingReceipt');
  // The shop takes no payment here, so an order other programs left waiting for it reads as in progress.
  if (['', '0', '1'].includes(status)) return t('orderStatus.doing');
  return order.statusName;
}

// The tabs of the order list. An order falls in at most one, following the names the server gives
// (OrderStatus::label); a status with a name of its own shows under "all" only.
export const orderTabs = [
  { key: 'all', label: 'ordersPage.tabAll' },
  { key: 'doing', label: 'ordersPage.tabDoing' },
  { key: 'done', label: 'ordersPage.tabDone' },
  { key: 'cancelled', label: 'ordersPage.tabCancelled' },
];

export function orderGroup({ status }) {
  if (status === '3') return 'done';
  if (status === '4') return 'cancelled';
  if (['', '0', '1', '2'].includes(status)) return 'doing';
  return null;
}

export const inTab = (order, key) => key === 'all' || orderGroup(order) === key;

// The price of a line: its unit price times the quantity, in whole satang.
export const lineTotal = (item) => Math.round(Number(item.price) * 100 * Number(item.qty)) / 100;

// A numeric date for the table, such as 14/9/2026.
export function orderDay(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : formatter({ day: 'numeric', month: 'numeric', year: 'numeric' }).format(date);
}

// An amount in words, in the language of the page.
export const amountWords = (value) => (i18n.language === 'en' ? bahtTextEn(value) : bahtText(value));
