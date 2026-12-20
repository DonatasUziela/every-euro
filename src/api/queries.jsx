import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as demo from './demoData.js';
import { supabaseLoaders, supabaseMutations } from './supabase.js';

const loaders = Object.fromEntries(
  ['budgets', 'expenses', 'categories', 'people'].map((name) => [name, async () => demo[name]]),
);
const DataContext = createContext(null);
const pending = { data: undefined, isLoading: true, error: null };

function demoMutations() {
  return {
    createCategory: async (name) => demo.categories.set(demo.nextId(), name),
    updateCategory: async (id, name) => {
      if (!demo.categories.has(id)) throw new Error('No matching record was updated.');
      demo.categories.set(id, name);
    },
    deleteCategory: async (id) => {
      demo.categories.delete(id);
      for (const expense of demo.expenses) if (expense.category === id) expense.category = null;
      for (const budget of demo.budgets.values())
        for (const envelope of budget.envelopes.values()) envelope.categoryIds.delete(id);
    },
    createExpense: async (expense) => {
      if (expense.personId === undefined) {
        expense.personId = demo.nextId();
        demo.people.set(expense.personId, expense.personName);
      }
      demo.expenses.unshift({ id: demo.nextId(), ...expense });
      demo.expenses.sort((a, b) => b.date.localeCompare(a.date));
    },
    updateExpense: async (id, changes) => {
      const expense = demo.expenses.find((e) => e.id === id);
      if (!expense) throw new Error('No matching record was updated.');
      Object.assign(expense, changes);
    },
    deleteExpense: async (id) => {
      const index = demo.expenses.findIndex((e) => e.id === id);
      if (index >= 0) demo.expenses.splice(index, 1);
    },
    createBudget: async (month, previous) => {
      const envelopes = new Map();
      if (previous)
        for (const [id, e] of previous.envelopes)
          envelopes.set(id, { ...e, id: demo.nextId(), categoryIds: new Set(e.categoryIds) });
      demo.budgets.set(month, { id: demo.nextId(), income: previous?.income ?? 0, envelopes });
    },
    saveIncome: async (budget, income) => {
      budget.income = income;
    },
    saveEnvelope: async (budget, id, envelope) => {
      for (const e of budget.envelopes.values())
        for (const category of envelope.categoryIds) e.categoryIds.delete(category);
      const key = id ?? demo.nextId();
      budget.envelopes.set(key, {
        id: budget.envelopes.get(key)?.id ?? demo.nextId(),
        ...envelope,
        categoryIds: new Set(envelope.categoryIds),
      });
    },
    deleteEnvelope: async (budget, id) => budget.envelopes.delete(id),
  };
}
const resources = {
  createCategory: 'categories',
  updateCategory: 'categories',
  createExpense: 'expenses',
  updateExpense: 'expenses',
  deleteExpense: 'expenses',
  deleteCategory: ['categories', 'expenses', 'budgets'],
  createBudget: 'budgets',
  saveIncome: 'budgets',
  saveEnvelope: 'budgets',
  deleteEnvelope: 'budgets',
};

export function DataProvider({ children, client, household, userId }) {
  const source = useMemo(
    () => (client ? supabaseLoaders(client, household, userId) : loaders),
    [client, household, userId],
  );
  const mutations = client ? supabaseMutations(client, household) : demoMutations();
  const [queries, setQueries] = useState({});
  const requests = useRef({});
  const ensureLoaded = useCallback(
    (name) => {
      if (requests.current[name]) return;
      requests.current[name] = Promise.resolve()
        .then(source[name])
        .then(
          (data) =>
            setQueries((current) => ({
              ...current,
              [name]: { data, isLoading: false, error: null },
            })),
          (error) =>
            setQueries((current) => ({
              ...current,
              [name]: { data: undefined, isLoading: false, error },
            })),
        );
    },
    [source],
  );
  async function mutate(name, ...args) {
    await mutations[name](...args);
    const affected = [resources[name]].flat();
    // Keep the last data visible while refreshing; a failed refresh is not a failed write.
    try {
      const results = await Promise.all(
        affected.map(async (resource) => [resource, await source[resource]()]),
      );
      setQueries((current) => ({
        ...current,
        ...Object.fromEntries(
          results.map(([resource, data]) => [resource, { data, isLoading: false, error: null }]),
        ),
      }));
    } catch (error) {
      setQueries((current) => ({
        ...current,
        ...Object.fromEntries(
          affected.map((resource) => [resource, { data: undefined, isLoading: false, error }]),
        ),
      }));
    }
  }
  return (
    <DataContext.Provider value={{ queries, ensureLoaded, mutate, isDemo: !client, userId }}>
      {children}
    </DataContext.Provider>
  );
}
function useQuery(name) {
  const context = useContext(DataContext);
  if (!context) throw new Error('DataProvider is required');
  const { queries, ensureLoaded } = context;
  useEffect(() => {
    ensureLoaded(name);
  }, [ensureLoaded, name]);
  return queries[name] || pending;
}
export function useMutations() {
  const context = useContext(DataContext);
  if (!context) throw new Error('DataProvider is required');
  return context;
}
export const useBudgets = () => useQuery('budgets');
export const useExpenses = () => useQuery('expenses');
export const useCategories = () => useQuery('categories');
export const usePeople = () => useQuery('people');
