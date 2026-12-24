import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyShare, openingBalances, planTotals } from '../src/lib/yearlyPlans.js';

test('monthly shares distribute every cent of the yearly target', () => {
  const shares = Array.from({ length: 12 }, (_, i) =>
    monthlyShare(240002, '2027-' + String(i + 1).padStart(2, '0') + '-01'),
  );
  assert.deepEqual(shares, [20001, 20001, ...Array(10).fill(20000)]);
});

test('opening balance follows earlier linked spending and allocations only', () => {
  const plans = [
    { id: 'trip', initial: 30000 },
    { id: 'car', initial: 0 },
  ];
  const budget = (id, limit) => ({
    envelopes: new Map([
      [id, { id, limit, yearlyPlanId: 'trip' }],
      ['food', { id: 'food', limit: 5000 }],
    ]),
  });
  const budgets = new Map([
    ['2027-01-01', budget('jan', 20000)],
    ['2027-02-01', budget('feb', 15000)],
    ['2027-03-01', budget('mar', 20000)],
  ]);
  const expenses = [
    { date: '2027-02-15', envelopeId: 'feb', amount: 10000 },
    { date: '2027-03-02', envelopeId: 'mar', amount: 45000 },
    { date: '2027-01-03', envelopeId: 'food', amount: 2000 },
  ];
  const opening = (month) => openingBalances(budgets, expenses, month, plans);
  assert.equal(opening('2027-01-01').get('trip'), 30000);
  assert.equal(opening('2027-03-01').get('trip'), 55000);
  assert.equal(opening('2027-03-01').get('car'), 0);
  expenses[0].amount = 70000;
  assert.equal(opening('2027-03-01').get('trip'), -5000);
  expenses.shift();
  assert.equal(opening('2027-03-01').get('trip'), 65000);
});

test('yearly overview includes future allocations and standalone plans', () => {
  const plans = [{ id: 'trip' }, { id: 'car' }];
  const budget = (id) => ({
    envelopes: new Map([[id, { id, yearlyPlanId: 'trip', limit: 20000 }]]),
  });
  const budgets = new Map([
    ['2027-01-01', budget('jan')],
    ['2027-12-01', budget('dec')],
    ['2028-01-01', budget('next')],
  ]);
  const expenses = [
    { date: '2027-01-02', envelopeId: 'jan', amount: 1500 },
    { date: '2027-02-01', envelopeId: null, amount: 200 },
  ];
  const totals = planTotals(budgets, expenses, plans, 2027);
  assert.deepEqual(totals.get('trip'), { allocated: 40000, spent: 1500, months: 2 });
  assert.deepEqual(totals.get('car'), { allocated: 0, spent: 0, months: 0 });
});
