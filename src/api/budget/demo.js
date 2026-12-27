import { nextId } from '../demoId.js';
import { budgets } from './demoData.js';
import { expenses } from '../expenses/demoData.js';
import { plansFor } from '../yearlyPlan/demoData.js';
import { monthlyShare } from '../../lib/yearlyPlans.js';

export const loadBudgets = () => structuredClone(budgets);

const originalBudget = (budget) => Array.from(budgets.values()).find((b) => b.id === budget.id);

export const createBudget = async (month, previous) => {
  const envelopes = new Map();
  const yearlyPlans = plansFor(month);
  if (previous)
    for (const e of previous.envelopes.values()) {
      const id = nextId();
      if (e.yearlyPlanId) {
        const plan = yearlyPlans.find((p) => p.id === e.yearlyPlanId);
        if (!plan) continue;
        envelopes.set(id, {
          ...e,
          id,
          description: null,
          limit: monthlyShare(plan.target, month),
        });
      } else envelopes.set(id, { ...e, id, description: null });
    }
  budgets.set(month, {
    id: nextId(),
    income: previous?.income ?? 0,
    yearlyPlans,
    envelopes,
  });
};
export const saveBudgetDescription = async (budget, description) => {
  originalBudget(budget).description = description;
};
export const saveIncome = async (budget, income) => {
  originalBudget(budget).income = income;
};
export const saveEnvelope = async (budget, id, envelope) => {
  const key = id ?? nextId();
  originalBudget(budget).envelopes.set(key, { id: key, ...envelope });
};
export const deleteEnvelope = async (budget, id) => {
  if (expenses.some((e) => e.envelopeId === id)) throw new Error('Envelope in use');
  originalBudget(budget).envelopes.delete(id);
};
