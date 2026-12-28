import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
const { moneyError, parseMoney } = await server
  .ssrLoadModule('/src/features/MoneyInput/utils.jsx')
  .finally(() => server.close());

test('localized euro amounts convert to integer cents', () => {
  for (const separator of [',', '.', '٫']) {
    assert.equal(parseMoney('12' + separator + '34'), 1234);
    assert.equal(parseMoney('1' + separator + '2'), 120);
    assert.equal(parseMoney(separator + '01'), 1);
    assert.equal(parseMoney('12' + separator), 1200);
  }
  assert.equal(parseMoney('29'), 2900);
});

test('rejects invalid amounts without rounding or guessing grouping', () => {
  for (const value of ['', '.', ',', '1.234', '1,234', '1,2.3', '1,,2', '1e2', '-1', 'abc']) {
    assert.ok(moneyError(value), value);
  }
});

test('only spending requires a positive amount and all fields enforce the maximum', () => {
  assert.equal(moneyError('0,00'), '');
  assert.ok(moneyError('0,00', true));
  assert.equal(moneyError('0,01', true), '');
  assert.equal(moneyError('999999999'), '');
  assert.ok(moneyError('999999999,01'));
});
