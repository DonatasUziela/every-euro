import { monthKey } from './utils.js';

export function monthlyShare(target, month) {
  const number = Number(month.slice(5, 7));
  return Math.floor(target / 12) + (number <= target % 12 ? 1 : 0);
}

// Only earlier months contribute to opening balances. The current month is handled as usual.
export function openingBalances(budgets, expenses, month, plans) {
  const totals = planTotals(budgets, expenses, plans, Number(month.slice(0, 4)), month);
  return new Map(
    plans.map(({ id, initial }) => {
      const { allocated, spent } = totals.get(id);
      return [id, initial + allocated - spent];
    }),
  );
}

export function planTotals(budgets, expenses, plans, year, beforeMonth) {
  const totals = new Map(plans.map(({ id }) => [id, { allocated: 0, spent: 0, months: 0 }]));
  const links = new Map();
  for (const [date, budget] of budgets) {
    if ((beforeMonth && date >= beforeMonth) || Number(date.slice(0, 4)) !== year) continue;
    for (const { id, yearlyPlanId, limit } of budget.envelopes.values()) {
      const total = totals.get(yearlyPlanId);
      if (!total) continue;
      links.set(id, yearlyPlanId);
      total.allocated += limit;
      total.months++;
    }
  }
  for (const expense of expenses) {
    const id = links.get(expense.envelopeId);
    if (id != null && (!beforeMonth || monthKey(expense.date) < beforeMonth))
      totals.get(id).spent += expense.amount;
  }
  return totals;
}
