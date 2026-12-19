import React, { createContext, useContext, useEffect, useState } from 'react';
import * as demo from './demoData.js';

const DataContext = createContext(null);

// The demo API loads the same initial data for each browser session.
const loadDemoData = async () => ({ budgets: demo.budgets, expenses: demo.expenses, categories: demo.categories, people: demo.people });

export function DataProvider({ children }) {
  const [state, setState] = useState({ data: undefined, isLoading: true, error: null });
  const [, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    loadDemoData().then(data => { if (active) setState({ data, isLoading: false, error: null }); }, error => { if (active) setState({ data: undefined, isLoading: false, error }); });
    return () => { active = false; };
  }, []);
  const refresh = () => setVersion(version => version + 1);
  return <DataContext.Provider value={{ ...state, refresh }}>{children}</DataContext.Provider>;
}

function useQuery(name) {
  const context = useContext(DataContext);
  if (!context) throw new Error('DataProvider is required');
  return { ...context, data: context.data?.[name] };
}
export const useBudgets = () => useQuery('budgets');
export const useExpenses = () => useQuery('expenses');
export const useCategories = () => useQuery('categories');
export const usePeople = () => useQuery('people');
