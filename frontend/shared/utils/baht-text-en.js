// An amount in English words, as written on a document: 1,833.00 is "One thousand eight hundred thirty-three baht only".
const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const scales = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];

// A whole number below a thousand, from 1 to 999.
function belowThousand(number) {
  const parts = [];
  if (number >= 100) {
    parts.push(`${ones[Math.floor(number / 100)]} hundred`);
    number %= 100;
  }
  if (number >= 20) {
    const unit = number % 10;
    parts.push(unit ? `${tens[Math.floor(number / 10)]}-${ones[unit]}` : tens[Math.floor(number / 10)]);
  } else if (number > 0) {
    parts.push(ones[number]);
  }
  return parts.join(' ');
}

function wholeNumber(number) {
  if (number === 0) return ones[0];
  const parts = [];
  for (const [size, name] of scales) {
    if (number >= size) {
      parts.push(`${belowThousand(Math.floor(number / size))} ${name}`);
      number %= size;
    }
  }
  if (number > 0) parts.push(belowThousand(number));
  return parts.join(' ');
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function bahtTextEn(amount) {
  const satangTotal = Math.round(Number(amount) * 100);
  if (!Number.isFinite(satangTotal) || satangTotal < 0) return '';
  const baht = Math.floor(satangTotal / 100);
  const satang = satangTotal % 100;
  const bahtWords = baht > 0 || satang === 0 ? `${wholeNumber(baht)} baht` : '';
  const satangWords = satang > 0 ? `${wholeNumber(satang)} satang` : '';
  if (!satangWords) return capital(`${bahtWords} only`);
  return capital(bahtWords ? `${bahtWords} and ${satangWords}` : satangWords);
}
