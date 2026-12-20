import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supabaseLoaders, supabaseMutations } from '../src/api/supabase.js';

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
    comment: 'School supplies',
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
        comment: 'School supplies',
      },
    ],
  ]);
});
test('spending can be saved without a comment', async () => {
  const client = fakeClient();
  await supabaseMutations(client, 'house').createExpense({
    category: 'cat',
    personId: 'user',
    amount: 100,
    date: '2026-12-19',
  });
  assert.equal(client.calls[1][1].comment, null);
});
test('spending edits update only amount and comment within the household', async () => {
  const client = fakeClient();
  await supabaseMutations(client, 'house').updateExpense('expense', {
    amount: 1234,
    comment: null,
  });
  assert.deepEqual(client.calls, [
    ['from', 'transactions'],
    ['update', { amount: 12.34, comment: null }],
    ['eq', 'household_id', 'house'],
    ['eq', 'id', 'expense'],
    ['select', 'id'],
  ]);
  await assert.rejects(
    supabaseMutations(fakeClient({ data: [], error: null }), 'house').updateExpense('missing', {
      amount: 100,
      comment: 'Updated',
    }),
    /No matching record/,
  );
});
test('spending loader returns comments and preserves older empty comments', async () => {
  const rows = [
    {
      id: '1',
      date: '2026-12-19',
      category_id: 'cat',
      user_id: 'user',
      amount: 12.34,
      comment: 'Books',
    },
    { id: '2', date: '2026-12-18', category_id: 'cat', user_id: 'user', amount: 1, comment: null },
  ];
  const client = {
    from(table) {
      assert.equal(table, 'transactions');
      return {
        select(columns) {
          assert.ok(columns.split(',').includes('comment'));
          return { eq: async () => ({ data: rows, error: null }) };
        },
      };
    },
  };
  const expenses = await supabaseLoaders(client, 'house', 'user').expenses();
  assert.deepEqual(
    expenses.map((expense) => expense.comment),
    ['Books', null],
  );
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

test('uncategorized spending and category deletion use household-scoped writes', async () => {
  const client = fakeClient();
  const mutations = supabaseMutations(client, 'house');
  await mutations.createExpense({ personId: 'user', amount: 100, date: '2026-12-19' });
  assert.equal(client.calls[1][1].category_id, null);
  await mutations.deleteCategory('cat');
  assert.deepEqual(client.calls.slice(2), [
    ['from', 'categories'],
    ['delete'],
    ['eq', 'household_id', 'house'],
    ['eq', 'id', 'cat'],
    ['select', 'id'],
  ]);
});

test('category rename updates the matching household record and reports missing records', async () => {
  const client = fakeClient();
  await supabaseMutations(client, 'house').updateCategory('cat', 'Groceries');
  assert.deepEqual(client.calls, [
    ['from', 'categories'],
    ['update', { name: 'Groceries' }],
    ['eq', 'household_id', 'house'],
    ['eq', 'id', 'cat'],
    ['select', 'id'],
  ]);
  await assert.rejects(
    supabaseMutations(fakeClient({ data: [], error: null }), 'house').updateCategory('missing', 'Food'),
    /No matching record/,
  );
});

test('unknown category is sent as null when saving an envelope', async () => {
  const client = fakeClient();
  await supabaseMutations(client, 'house').saveEnvelope({ id: 'budget' }, null, {
    name: 'Other',
    limit: 500,
    categoryIds: [null, 'cat'],
  });
  assert.deepEqual(client.calls[0][2].p_categories, [null, 'cat']);
});

test('budget loader includes unknown category assignment', async () => {
  const rows = {
    monthly_budgets: [{ id: 'b', month: '2026-12-01', income: 100 }],
    monthly_envelopes: [
      { id: 'e', budget_id: 'b', name: 'Other', planned_amount: 10, includes_unknown: true },
    ],
    envelope_categories: [{ monthly_envelope_id: 'e', category_id: 'cat' }],
  };
  const client = {
    from: (table) => ({ select: () => ({ eq: async () => ({ data: rows[table], error: null }) }) }),
  };
  const budgets = await supabaseLoaders(client, 'house', 'user').budgets();
  assert.deepEqual([...budgets.get('2026-12-01').envelopes.get('e').categoryIds], [null, 'cat']);
});
