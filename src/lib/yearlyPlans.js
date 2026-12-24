import { monthKey } from './utils.js';

export function monthlyShare(target, month) {
  const number = Number(month.slice(5, 7));
  return Math.floor(target / 12) + (number <= target % 12 ? 1 : 0);
}

// Only earlier months contribute to opening balances. The current month is handled as usual.
export function openingBalances(budgets, expenses, month, plans) {
  const balances = new Map(plans.map((plan) => [plan.id, plan.initial]));
  const links = new Map();
  for (const [date, budget] of budgets) {
    if (date >= month || date.slice(0, 4) !== month.slice(0, 4)) continue;
    for (const { id, yearlyPlanId, limit } of budget.envelopes.values()) {
      if (!balances.has(yearlyPlanId)) continue;
      links.set(id, yearlyPlanId);
      balances.set(yearlyPlanId, balances.get(yearlyPlanId) + limit);
    }
  }
  for (const expense of expenses) {
    const id = links.get(expense.envelopeId);
    if (id != null && monthKey(expense.date) < month)
      balances.set(id, balances.get(id) - expense.amount);
  }
  return balances;
}
