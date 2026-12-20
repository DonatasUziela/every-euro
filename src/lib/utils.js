export const localDate = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
export const monthKey = (date) => date.slice(0, 7) + '-01';
export const monthLabel = (key) =>
  new Date(key + 'T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
export function adjacentMonth(key, offset) {
  const date = new Date(key + 'T12:00:00');
  date.setMonth(date.getMonth() + offset);
  return localDate(date);
}
export const money = (cents) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
export const cents = (value) => Math.round(Number(value) * 100);
export const sum = (values) => values.reduce((a, b) => a + b, 0);
