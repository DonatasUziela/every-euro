import { useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiContext } from '../provider.jsx';
import { loadYearlyPlans, mutations } from './supabase.js';
import { demoMutations } from './demo.js';
import { demoPlans } from './demoData.js';
export function useYearlyPlans() {
  const { client, household } = useContext(ApiContext);
  return useQuery({
    queryKey: ['yearlyPlans'],
    queryFn: () =>
      client
        ? loadYearlyPlans(client, household)
        : Array.from(demoPlans, ([year, plans]) =>
            plans.map((plan) => ({ ...plan, year: Number(year) })),
          ).flat(),
  });
}

export function useSaveYearlyPlan() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      (client ? mutations(client, household) : demoMutations()).saveYearlyPlan(...args),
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
      (client ? mutations(client, household) : demoMutations()).deleteYearlyPlan(...args),
    onSuccess: () =>
      Promise.all(
        ['yearlyPlans', 'budgets'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}
