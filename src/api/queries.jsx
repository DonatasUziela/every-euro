import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { monthlyShare } from '../lib/yearlyPlans.js';
import * as demo from './demoData.js';
import { supabaseLoaders, supabaseMutations } from './supabase.js';

const demoPlans = new Map();
function plansFor(month) {
  const year = month.slice(0, 4);
  if (!demoPlans.has(year)) demoPlans.set(year, []);
  return demoPlans.get(year);
}
for (const [month, budget] of demo.budgets) budget.yearlyPlans = plansFor(month);

const loaders = Object.fromEntries(
  ['budgets', 'expenses', 'people'].map((name) => [name, async () => demo[name]]),
);
const DataContext = createContext(null);
const pending = { data: undefined, isLoading: true, error: null };

function demoMutations() {
  return {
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
      const yearlyPlans = plansFor(month);
      if (previous)
        for (const e of previous.envelopes.values()) {
          const id = demo.nextId();
          if (e.yearlyPlanId) {
            const plan = yearlyPlans.find((p) => p.id === e.yearlyPlanId);
            if (!plan) continue;
            envelopes.set(id, { ...e, id, limit: monthlyShare(plan.target, month) });
          } else envelopes.set(id, { ...e, id });
        }
      demo.budgets.set(month, {
        id: demo.nextId(),
        income: previous?.income ?? 0,
        yearlyPlans,
        envelopes,
      });
    },
    saveIncome: async (budget, income) => {
      budget.income = income;
    },
    saveEnvelope: async (budget, id, envelope, settings) => {
      if (settings) {
        const plans = budget.yearlyPlans;
        if (envelope.yearlyPlanId)
          Object.assign(
            plans.find((p) => p.id === envelope.yearlyPlanId),
            settings,
          );
        else {
          envelope.yearlyPlanId = demo.nextId();
          plans.push({ id: envelope.yearlyPlanId, name: envelope.name, ...settings });
        }
      }
      const key = id ?? demo.nextId();
      budget.envelopes.set(key, { id: key, ...envelope });
    },
    deleteEnvelope: async (budget, id) => {
      if (demo.expenses.some((e) => e.envelopeId === id)) throw new Error('Envelope in use');
      budget.envelopes.delete(id);
    },
  };
}
const resources = {
  createExpense: 'expenses',
  updateExpense: 'expenses',
  deleteExpense: 'expenses',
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
    const resource = resources[name];
    // Keep the last data visible while refreshing; a failed refresh is not a failed write.
    try {
      const data = await source[resource]();
      setQueries((current) => ({
        ...current,
        [resource]: { data, isLoading: false, error: null },
      }));
    } catch (error) {
      setQueries((current) => ({
        ...current,
        [resource]: { data: undefined, isLoading: false, error },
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
export const usePeople = () => useQuery('people');
