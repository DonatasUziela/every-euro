import { localDate, monthKey } from '../../lib/utils.js';

let id = 10;
export const nextId = () => ++id;
const currentMonth = monthKey(localDate());
const categories = new Map(
  [
    'Rent',
    'Utilities',
    'Groceries',
    'Dining out',
    'Fuel',
    'Public transport',
    'Entertainment',
    'Savings',
  ].map((name, id) => [id, name]),
);
const people = new Map([
  [0, 'Alex'],
  [1, 'Sam'],
]);
const budgets = new Map([
  [
    currentMonth,
    {
      id: nextId(),
      income: 260000,
      envelopes: new Map([
        [0, { id: nextId(), name: 'Housing', limit: 110000, categoryIds: new Set([0, 1]) }],
        [1, { id: nextId(), name: 'Food', limit: 55000, categoryIds: new Set([2, 3]) }],
        [2, { id: nextId(), name: 'Transport', limit: 25000, categoryIds: new Set([4, 5]) }],
        [3, { id: nextId(), name: 'Leisure', limit: 20000, categoryIds: new Set([6]) }],
        [4, { id: nextId(), name: 'Savings', limit: 50000, categoryIds: new Set([7]) }],
      ]),
    },
  ],
]);
const expenses = [
  [3, 0, 3250],
  [2, 1, 18640],
  [4, 0, 7000],
  [6, 1, 4800],
  [0, 0, 90000],
].map(([category, personId, amount]) => ({
  id: nextId(),
  date: localDate(),
  category,
  personId,
  amount,
}));

export { currentMonth, categories, people, budgets, expenses };
