import { cents } from '../../lib/utils.js';

export function parseMoney(value) {
  const normalized = value.replace(/[,٫]/g, '.');
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) return NaN;
  return cents(normalized);
}

export function moneyError(value, positive = false) {
  const amount = parseMoney(value);
  if (!Number.isFinite(amount)) return 'Enter a euro amount with up to two decimal places.';
  if (positive && amount === 0) return 'Enter at least €0.01.';
  if (amount > 99999999900) return 'Enter at most €999,999,999.';
  return '';
}
