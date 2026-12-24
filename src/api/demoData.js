import { localDate, monthKey } from '../lib/utils.js';

let id = 10;
export const nextId = () => ++id;
const currentMonth = monthKey(localDate());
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
        [0, { id: 0, name: 'Housing', limit: 110000 }],
        [1, { id: 1, name: 'Food', limit: 55000 }],
        [2, { id: 2, name: 'Transport', limit: 25000 }],
        [3, { id: 3, name: 'Leisure', limit: 20000 }],
        [4, { id: 4, name: 'Savings', limit: 50000 }],
      ]),
    },
  ],
]);
const expenses = [
  [1, 0, 3250, 'Dining out'],
  [1, 1, 18640, 'Groceries'],
  [2, 0, 7000, 'Fuel'],
  [3, 1, 4800, 'Entertainment'],
  [0, 0, 90000, 'Rent'],
].map(([envelopeId, personId, amount, comment]) => ({
  id: nextId(),
  date: localDate(),
  envelopeId,
  comment,
  personId,
  amount,
}));

export { currentMonth, people, budgets, expenses };
