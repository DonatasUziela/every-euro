import { nextId } from '../demoId.js';
import { people, expenses } from './demoData.js';
export function demoMutations() {
  return {
    createExpense: async (expense) => {
      if (expense.personId === undefined) {
        expense.personId = nextId();
        people.set(expense.personId, expense.personName);
      }
      expenses.unshift({ id: nextId(), ...expense });
      expenses.sort((a, b) => b.date.localeCompare(a.date));
    },
    updateExpense: async (id, changes) => {
      const expense = expenses.find((e) => e.id === id);
      if (!expense) throw new Error('No matching record was updated.');
      Object.assign(expense, changes);
    },
    deleteExpense: async (id) => {
      const index = expenses.findIndex((e) => e.id === id);
      if (index >= 0) expenses.splice(index, 1);
    },
  };
}
