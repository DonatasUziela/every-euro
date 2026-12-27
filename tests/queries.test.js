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
    const { DataProvider } = await server.ssrLoadModule('/src/api/provider.jsx');
    const { useBudgets, useSaveIncome } = await server.ssrLoadModule('/src/api/budget/index.js');
    const { useExpenses, usePeople, useCreateExpense, useUpdateExpense } =
      await server.ssrLoadModule('/src/api/expenses/index.js');
    const { useYearlyPlans, useSaveYearlyPlan, useDeleteYearlyPlan } = await server.ssrLoadModule(
      '/src/api/yearlyPlan/index.js',
    );
    let state;
    function Probe() {
      state = {
        budgets: useBudgets(),
        expenses: useExpenses(),
        people: usePeople(),
        saveIncome: useSaveIncome(),
        createExpense: useCreateExpense(),
        updateExpense: useUpdateExpense(),
        yearlyPlans: useYearlyPlans(),
        savePlan: useSaveYearlyPlan(),
        deletePlan: useDeleteYearlyPlan(),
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
      await state.saveIncome.mutateAsync([budget, 12345]);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(state.budgets.data.values().next().value.income, 12345);
    const count = state.expenses.data.length;
    await act(async () => {
      await state.createExpense.mutateAsync([
        {
          date: '2026-12-01',
          personName: 'New person',
          amount: 100,
        },
      ]);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(state.expenses.data.length, count + 1);
    assert.ok([...state.people.data.values()].includes('New person'));
    const year = Number(state.budgets.data.keys().next().value.slice(0, 4));
    await act(async () => {
      await state.savePlan.mutateAsync([null, year, { name: 'Trip', target: 1200, initial: 0 }]);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const plan = state.yearlyPlans.data.find((item) => item.name === 'Trip');
    assert.ok(plan);
    assert.ok(
      state.budgets.data
        .values()
        .next()
        .value.yearlyPlans.some((item) => item.id === plan.id),
    );
    await act(async () => {
      await state.deletePlan.mutateAsync([plan.id, year]);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.ok(!state.yearlyPlans.data.some((item) => item.id === plan.id));
    assert.ok(
      !state.budgets.data
        .values()
        .next()
        .value.yearlyPlans.some((item) => item.id === plan.id),
    );
    await assert.rejects(state.updateExpense.mutateAsync([-1, {}]), /No matching record/);
  } finally {
    if (renderer) renderer.unmount();
    await server.close();
  }
});
