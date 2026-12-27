import { useContext, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiContext } from '../provider.jsx';
import * as supabase from './supabase.js';
import * as demo from './demo.js';
import { budgets } from './demoData.js';
import { useYearlyPlans } from '../yearlyPlan/index.js';

export function useBudgets() {
  const { client, household } = useContext(ApiContext);
  const plans = useYearlyPlans();
  const query = useQuery({
    queryKey: ['budgets'],
    queryFn: () => (client ? supabase.loadBudgets(client, household) : structuredClone(budgets)),
  });
  const data = useMemo(() => {
    if (!query.data || !plans.data) return undefined;
    return new Map(
      Array.from(query.data, ([month, budget]) => [
        month,
        {
          ...budget,
          yearlyPlans: plans.data.filter((plan) => plan.year === Number(month.slice(0, 4))),
        },
      ]),
    );
  }, [query.data, plans.data]);
  return {
    ...query,
    data,
    error: query.error || plans.error,
    isLoading: query.isLoading || plans.isLoading,
  };
}

export function useCreateBudget() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.createBudget(client, household, ...args) : demo.createBudget(...args),
    onSuccess: () =>
      Promise.all(['budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useSaveBudgetDescription() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client
        ? supabase.saveBudgetDescription(client, household, ...args)
        : demo.saveBudgetDescription(...args),
    onSuccess: () =>
      Promise.all(['budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useSaveIncome() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.saveIncome(client, household, ...args) : demo.saveIncome(...args),
    onSuccess: () =>
      Promise.all(['budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useSaveEnvelope() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.saveEnvelope(client, household, ...args) : demo.saveEnvelope(...args),
    onSuccess: () =>
      Promise.all(['budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useDeleteEnvelope() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.deleteEnvelope(client, household, ...args) : demo.deleteEnvelope(...args),
    onSuccess: () =>
      Promise.all(['budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}
