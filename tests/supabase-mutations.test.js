import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  loaders as budgetLoaders,
  mutations as budgetMutations,
} from '../src/api/budget/supabase.js';
import {
  loaders as expenseLoaders,
  mutations as expenseMutations,
} from '../src/api/expenses/supabase.js';
import { mutations as planMutations, loadYearlyPlans } from '../src/api/yearlyPlan/supabase.js';
const supabaseLoaders = (...args) => ({ ...budgetLoaders(...args), ...expenseLoaders(...args) });
const supabaseMutations = (...args) => ({
  ...budgetMutations(...args),
  ...expenseMutations(...args),
  ...planMutations(...args),
});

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
    envelopeId: 'env',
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
        monthly_envelope_id: 'env',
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
    envelopeId: 'env',
    personId: 'user',
    amount: 100,
    date: '2026-12-19',
  });
  assert.equal(client.calls[1][1].comment, null);
});
test('spending edits update envelope, amount and comment within the household', async () => {
  const client = fakeClient();
  await supabaseMutations(client, 'house').updateExpense('expense', {
    amount: 1234,
    envelopeId: 'env',
    comment: null,
  });
  assert.deepEqual(client.calls, [
    ['from', 'transactions'],
    ['update', { monthly_envelope_id: 'env', amount: 12.34, comment: null }],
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
      monthly_envelope_id: 'env',
      user_id: 'user',
      amount: 12.34,
      comment: 'Books',
    },
    {
      id: '2',
      date: '2026-12-18',
      monthly_envelope_id: 'env',
      user_id: 'user',
      amount: 1,
      comment: null,
    },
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
  assert.equal(expenses[0].envelopeId, 'env');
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
  });
  assert.deepEqual(client.calls, [
    ['from', 'monthly_envelopes'],
    ['update', { name: 'Food', planned_amount: 10.5, yearly_plan_id: null, description: null }],
    ['eq', 'household_id', 'house'],
    ['eq', 'budget_id', 'budget'],
    ['eq', 'id', 'monthly'],
    ['select', 'id'],
  ]);
  await mutations.createBudget('2027-01-01', { id: 'previous' });
  assert.deepEqual(client.calls.at(-1), [
    'rpc',
    'create_month_budget',
    { p_household: 'house', p_month: '2027-01-01', p_copy_from: 'previous' },
  ]);
});
test('writes surface errors and updates must match a visible row', async () => {
  await assert.rejects(
    supabaseMutations(fakeClient({ data: null, error: new Error('denied') }), 'h').saveEnvelope(
      { id: 'b' },
      null,
      { name: 'Food', limit: 500 },
    ),
    /denied/,
  );
  await assert.rejects(
    supabaseMutations(fakeClient({ data: [], error: null }), 'h').saveIncome({ id: 'b' }, 500),
    /No matching record/,
  );
});

test('spending can be created without an envelope and unassigned later', async () => {
  const client = fakeClient();
  const mutations = supabaseMutations(client, 'house');
  await mutations.createExpense({ personId: 'user', amount: 100, date: '2026-12-19' });
  assert.equal(client.calls[1][1].monthly_envelope_id, null);
  await mutations.updateExpense('expense', { amount: 100, envelopeId: null });
  assert.equal(client.calls[3][1].monthly_envelope_id, null);
});

test('budget loader keys envelopes by their monthly ID', async () => {
  const rows = {
    monthly_budgets: [
      { id: 'b', month: '2026-12-01', income: 100, description: 'December\nGifts' },
    ],
    yearly_plans: [
      {
        id: 'p',
        year: 2026,
        name: 'Trip',
        description: 'Train\nHotel',
        target_amount: 500,
        initial_balance: 0,
      },
    ],
    monthly_envelopes: [
      {
        id: 'e',
        yearly_plan_id: 'p',
        description: 'December\nTickets',
        budget_id: 'b',
        name: 'Other',
        planned_amount: 10,
      },
    ],
  };
  const client = {
    from: (table) => ({ select: () => ({ eq: async () => ({ data: rows[table], error: null }) }) }),
  };
  const budgets = await supabaseLoaders(client, 'house', 'user').budgets();
  assert.equal((await loadYearlyPlans(client, 'house'))[0].description, 'Train\nHotel');
  assert.equal(budgets.get('2026-12-01').description, 'December\nGifts');
  assert.deepEqual(budgets.get('2026-12-01').envelopes.get('e'), {
    id: 'e',
    name: 'Other',
    limit: 1000,
    yearlyPlanId: 'p',
    description: 'December\nTickets',
  });
});

test('monthly descriptions are saved and cleared independently of income', async () => {
  for (const description of ['Rent\nUtilities', null]) {
    const client = fakeClient();
    await supabaseMutations(client, 'house').saveBudgetDescription({ id: 'b' }, description);
    assert.deepEqual(client.calls, [
      ['from', 'monthly_budgets'],
      ['update', { description }],
      ['eq', 'household_id', 'house'],
      ['eq', 'id', 'b'],
      ['select', 'id'],
    ]);
  }
});

test('yearly descriptions can be created and cleared on the plan', async () => {
  const client = fakeClient();
  const mutations = supabaseMutations(client, 'house');
  const plan = { name: 'Trip', target: 12000, initial: 0, description: 'Train\nHotel' };
  await mutations.saveYearlyPlan(null, 2026, plan);
  assert.equal(client.calls[1][1].description, plan.description);
  await mutations.saveYearlyPlan('p', 2026, { ...plan, description: null });
  assert.equal(client.calls[3][1].description, null);
});

test('linked envelope edits only write to the monthly envelope', async () => {
  for (const description of ['Local\nnotes', null]) {
    const client = fakeClient();
    const envelope = { name: 'Tickets', limit: 1000, yearlyPlanId: 'p', description };
    await supabaseMutations(client, 'house').saveEnvelope({ id: 'b' }, 'e', envelope);
    assert.deepEqual(client.calls, [
      ['from', 'monthly_envelopes'],
      ['update', { name: 'Tickets', planned_amount: 10, yearly_plan_id: 'p', description }],
      ['eq', 'household_id', 'house'],
      ['eq', 'budget_id', 'b'],
      ['eq', 'id', 'e'],
      ['select', 'id'],
    ]);
  }
});
