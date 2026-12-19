import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as demo from './demoData.js';
import { supabaseLoaders } from './supabase.js';

// Each resource has its own mock request. The provider caches both pending and
// completed requests, so consumers share data even across page navigation.
const loaders = {
  budgets: async () => demo.budgets,
  expenses: async () => demo.expenses,
  categories: async () => demo.categories,
  people: async () => demo.people,
};
const DataContext = createContext(null);
const pending = { data: undefined, isLoading: true, error: null };

export function DataProvider({ children, client, household, userId }) {
  const source = client ? supabaseLoaders(client, household, userId) : loaders;
  const [queries, setQueries] = useState({});
  const requests = useRef({});
  const ensureLoaded = useCallback(name => {
    if (requests.current[name]) return;
    requests.current[name] = Promise.resolve().then(source[name]).then(
      data => setQueries(current => ({ ...current, [name]: { data, isLoading: false, error: null } })),
      error => setQueries(current => ({ ...current, [name]: { data: undefined, isLoading: false, error } })),
    );
  }, [client, household, userId]);
  const refresh = useCallback(() => setQueries(current => ({ ...current })), []);
  return <DataContext.Provider value={{ queries, ensureLoaded, refresh }}>{children}</DataContext.Provider>;
}

function useQuery(name) {
  const context = useContext(DataContext);
  if (!context) throw new Error('DataProvider is required');
  const { queries, ensureLoaded, refresh } = context;
  useEffect(() => { ensureLoaded(name); }, [ensureLoaded, name]);
  return { ...(queries[name] || pending), refresh };
}
export const useBudgets = () => useQuery('budgets');
export const useExpenses = () => useQuery('expenses');
export const useCategories = () => useQuery('categories');
export const usePeople = () => useQuery('people');
