import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { createServer } from 'vite';

test('demo queries refresh after writes and propagate write errors', async () => {
  const server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  let renderer;
  try {
    const { DataProvider, useBudgets, useExpenses, usePeople, useMutations } =
      await server.ssrLoadModule('/src/api/queries.jsx');
    let state;
    function Probe() {
      state = {
        budgets: useBudgets(),
        expenses: useExpenses(),
        people: usePeople(),
        ...useMutations(),
      };
      return null;
    }
    await act(async () => {
      renderer = TestRenderer.create(
        React.createElement(DataProvider, null, React.createElement(Probe)),
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    assert.ok(state.budgets.data);
    const budget = state.budgets.data.values().next().value;
    await act(async () => {
      await state.mutate('saveIncome', budget, 12345);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(state.budgets.data.values().next().value.income, 12345);
    const count = state.expenses.data.length;
    await act(async () => {
      await state.mutate('createExpense', {
        date: '2026-12-01',
        personName: 'New person',
        amount: 100,
      });
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(state.expenses.data.length, count + 1);
    assert.ok([...state.people.data.values()].includes('New person'));
    await assert.rejects(state.mutate('updateExpense', -1, {}), /No matching record/);
  } finally {
    if (renderer) renderer.unmount();
    await server.close();
  }
});
