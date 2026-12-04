// An amount in Thai words, as written on a document: 1,833.00 is หนึ่งพันแปดร้อยสามสิบสามบาทถ้วน.
const digits = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const places = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

// A number from 1 to 999,999. A last 1 after other digits is เอ็ด, and so it is after a million.
function belowMillion(n, afterHigher) {
  const text = String(n);
  let words = '';
  for (let i = 0; i < text.length; i += 1) {
    const digit = Number(text[i]);
    const place = text.length - i - 1;
    if (digit === 0) continue;
    if (place === 0 && digit === 1 && (text.length > 1 || afterHigher)) words += 'เอ็ด';
    else if (place === 1 && digit === 1) words += 'สิบ';
    else if (place === 1 && digit === 2) words += 'ยี่สิบ';
    else words += digits[digit] + places[place];
  }
  return words;
}

function wholeNumber(n) {
  if (n === 0) return digits[0];
  const higher = Math.floor(n / 1000000);
  const low = n % 1000000;
  return (higher > 0 ? wholeNumber(higher) + 'ล้าน' : '') + (low > 0 ? belowMillion(low, higher > 0) : '');
}

export function bahtText(amount) {
  const satangTotal = Math.round(Number(amount) * 100);
  if (!Number.isFinite(satangTotal) || satangTotal < 0) return '';
  const baht = Math.floor(satangTotal / 100);
  const satang = satangTotal % 100;
  const bahtWords = baht > 0 || satang === 0 ? `${wholeNumber(baht)}บาท` : '';
  return bahtWords + (satang > 0 ? `${belowMillion(satang, false)}สตางค์` : 'ถ้วน');
}
