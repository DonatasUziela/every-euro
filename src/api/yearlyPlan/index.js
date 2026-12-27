import { useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiContext } from '../provider.jsx';
import * as supabase from './supabase.js';
import * as demo from './demo.js';
export function useYearlyPlans() {
  const { client, household } = useContext(ApiContext);
  return useQuery({
    queryKey: ['yearlyPlans'],
    queryFn: () => (client ? supabase.loadYearlyPlans(client, household) : demo.loadYearlyPlans()),
  });
}

export function useSaveYearlyPlan() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.saveYearlyPlan(client, household, ...args) : demo.saveYearlyPlan(...args),
    onSuccess: () =>
      Promise.all(
        ['yearlyPlans', 'budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}

export function useDeleteYearlyPlan() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client
        ? supabase.deleteYearlyPlan(client, household, ...args)
        : demo.deleteYearlyPlan(...args),
    onSuccess: () =>
      Promise.all(
        ['yearlyPlans', 'budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}
