import { useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiContext } from '../provider.jsx';
import { loaders, mutations } from './supabase.js';
import { demoMutations } from './demo.js';
import { expenses, people } from './demoData.js';

export function useExpenses() {
  const { client, household, userId } = useContext(ApiContext);
  return useQuery({
    queryKey: ['expenses'],
    queryFn: () =>
      client ? loaders(client, household, userId).expenses() : structuredClone(expenses),
  });
}
export function usePeople() {
  const { client, household, userId } = useContext(ApiContext);
  return useQuery({
    queryKey: ['people'],
    queryFn: () => (client ? loaders(client, household, userId).people() : structuredClone(people)),
  });
}

export function useCreateExpense() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      (client ? mutations(client, household) : demoMutations()).createExpense(...args),
    onSuccess: () =>
      Promise.all(
        ['expenses', 'people'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}

export function useUpdateExpense() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      (client ? mutations(client, household) : demoMutations()).updateExpense(...args),
    onSuccess: () =>
      Promise.all(['expenses'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useDeleteExpense() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      (client ? mutations(client, household) : demoMutations()).deleteExpense(...args),
    onSuccess: () =>
      Promise.all(['expenses'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}
