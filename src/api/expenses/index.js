import { useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiContext } from '../provider.jsx';
import * as supabase from './supabase.js';
import * as demo from './demo.js';
import { expenses, people } from './demoData.js';

export function useExpenses() {
  const { client, household } = useContext(ApiContext);
  return useQuery({
    queryKey: ['expenses'],
    queryFn: () => (client ? supabase.loadExpenses(client, household) : structuredClone(expenses)),
  });
}
export function usePeople() {
  const { client, household, userId } = useContext(ApiContext);
  return useQuery({
    queryKey: ['people'],
    queryFn: () =>
      client ? supabase.loadPeople(client, household, userId) : structuredClone(people),
  });
}

export function useCreateExpense() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.createExpense(client, household, ...args) : demo.createExpense(...args),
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
      client ? supabase.updateExpense(client, household, ...args) : demo.updateExpense(...args),
    onSuccess: () =>
      Promise.all(['expenses'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useDeleteExpense() {
  const { client, household } = useContext(ApiContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      client ? supabase.deleteExpense(client, household, ...args) : demo.deleteExpense(...args),
    onSuccess: () =>
      Promise.all(['expenses'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}
