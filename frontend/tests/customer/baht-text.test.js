import { expect, it } from 'vitest';
import { bahtText } from '../../shared/utils/baht-text.js';

it('writes an amount in Thai words', () => {
  const words = {
    0: 'ศูนย์บาทถ้วน', 1: 'หนึ่งบาทถ้วน', 11: 'สิบเอ็ดบาทถ้วน', 21: 'ยี่สิบเอ็ดบาทถ้วน', 20: 'ยี่สิบบาทถ้วน', 101: 'หนึ่งร้อยเอ็ดบาทถ้วน',
    1833: 'หนึ่งพันแปดร้อยสามสิบสามบาทถ้วน', 1000000: 'หนึ่งล้านบาทถ้วน', 1000001: 'หนึ่งล้านเอ็ดบาทถ้วน',
    '346.75': 'สามร้อยสี่สิบหกบาทเจ็ดสิบห้าสตางค์', '0.5': 'ห้าสิบสตางค์', '2500000.25': 'สองล้านห้าแสนบาทยี่สิบห้าสตางค์',
  };
  for (const [amount, text] of Object.entries(words)) expect(bahtText(amount)).toBe(text);
  expect(bahtText('x')).toBe('');
  expect(bahtText('-5')).toBe('');
});
