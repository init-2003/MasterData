import { expect, it } from 'vitest';
import { bahtTextEn } from '../../shared/utils/baht-text-en.js';

it('writes an amount in English words', () => {
  const words = {
    0: 'Zero baht only', 1: 'One baht only', 11: 'Eleven baht only', 21: 'Twenty-one baht only', 20: 'Twenty baht only', 101: 'One hundred one baht only',
    1833: 'One thousand eight hundred thirty-three baht only', 1000000: 'One million baht only', 1000001: 'One million one baht only',
    '346.75': 'Three hundred forty-six baht and seventy-five satang', '0.5': 'Fifty satang', '2500000.25': 'Two million five hundred thousand baht and twenty-five satang',
  };
  for (const [amount, text] of Object.entries(words)) expect(bahtTextEn(amount)).toBe(text);
  expect(bahtTextEn('x')).toBe('');
  expect(bahtTextEn('-5')).toBe('');
});
