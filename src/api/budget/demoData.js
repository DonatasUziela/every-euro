import { localDate, monthKey } from '../../lib/utils.js';
import { nextId } from '../demoId.js';
const currentMonth = monthKey(localDate());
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
export { budgets };
