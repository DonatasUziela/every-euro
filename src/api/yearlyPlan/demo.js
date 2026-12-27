import { nextId } from '../demoId.js';
import { budgets } from '../budget/demoData.js';
import { plansFor } from './demoData.js';
export function demoMutations() {
  return {
    saveYearlyPlan: async (id, year, plan) => {
      const plans = plansFor(String(year));
      if (id == null) plans.push({ id: nextId(), ...plan });
      else
        Object.assign(
          plans.find((p) => p.id === id),
          plan,
        );
    },
    deleteYearlyPlan: async (id, year) => {
      const plans = plansFor(String(year));
      const index = plans.findIndex((p) => p.id === id);
      if (index === -1) throw new Error('Plan not found');
      plans.splice(index, 1);
      for (const budget of budgets.values())
        for (const envelope of budget.envelopes.values())
          if (envelope.yearlyPlanId === id) envelope.yearlyPlanId = null;
    },
  };
}
