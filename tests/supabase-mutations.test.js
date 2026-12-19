import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supabaseMutations } from '../src/api/supabase.js';

function fakeClient(result = { data: [{ id: 'row' }], error: null }) {
  const calls = [];
  const builder = {
    insert(value) {
      calls.push(['insert', value]);
      return Promise.resolve(result);
    },
    update(value) {
      calls.push(['update', value]);
      return this;
    },
    delete() {
      calls.push(['delete']);
      return this;
    },
    eq(key, value) {
      calls.push(['eq', key, value]);
      return this;
    },
    select(value) {
      calls.push(['select', value]);
      return Promise.resolve(result);
    },
  };
  return {
    calls,
    from(table) {
      calls.push(['from', table]);
      return builder;
    },
    rpc(name, args) {
      calls.push(['rpc', name, args]);
      return Promise.resolve(result);
    },
  };
}
test('spending records selected household member and converts cents', async () => {
  const client = fakeClient();
  await supabaseMutations(client, 'house').createExpense({
    category: 'cat',
    personId: 'other-user',
    amount: 1234,
    date: '2026-12-19',
  });
  assert.deepEqual(client.calls, [
    ['from', 'transactions'],
    [
      'insert',
      {
        household_id: 'house',
        category_id: 'cat',
        user_id: 'other-user',
        amount: 12.34,
        date: '2026-12-19',
      },
    ],
  ]);
});
test('envelope and budget operations send household and relationship IDs', async () => {
  const client = fakeClient();
  const mutations = supabaseMutations(client, 'house');
  await mutations.saveEnvelope({ id: 'budget' }, 'monthly', {
    name: 'Food',
    limit: 1050,
    categoryIds: ['cat'],
  });
  assert.deepEqual(client.calls[0], [
    'rpc',
    'save_month_envelope',
    {
      p_household: 'house',
      p_budget: 'budget',
      p_id: 'monthly',
      p_name: 'Food',
      p_amount: 10.5,
      p_categories: ['cat'],
    },
  ]);
  await mutations.createBudget('2027-01-01', { id: 'previous' });
  assert.deepEqual(client.calls[1], [
    'rpc',
    'create_month_budget',
    { p_household: 'house', p_month: '2027-01-01', p_copy_from: 'previous' },
  ]);
});
test('writes surface errors and updates must match a visible row', async () => {
  await assert.rejects(
    supabaseMutations(fakeClient({ data: null, error: new Error('denied') }), 'h').createCategory(
      'Food',
    ),
    /denied/,
  );
  await assert.rejects(
    supabaseMutations(fakeClient({ data: [], error: null }), 'h').saveIncome({ id: 'b' }, 500),
    /No matching record/,
  );
});
