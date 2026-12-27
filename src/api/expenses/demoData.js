import { localDate } from '../../lib/utils.js';
import { nextId } from '../demoId.js';
const people = new Map([
  [0, 'Alex'],
  [1, 'Sam'],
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
export { people, expenses };
