import { nextId } from '../demoId.js';
import { budgets } from '../budget/demoData.js';
import { demoPlans, plansFor } from './demoData.js';

export const loadYearlyPlans = () =>
  Array.from(demoPlans, ([year, plans]) =>
    plans.map((plan) => ({ ...plan, year: Number(year) })),
  ).flat();

export const saveYearlyPlan = async (id, year, plan) => {
  const plans = plansFor(String(year));
  if (id == null) plans.push({ id: nextId(), ...plan });
  else
    Object.assign(
      plans.find((p) => p.id === id),
      plan,
    );
};
export const deleteYearlyPlan = async (id, year) => {
  const plans = plansFor(String(year));
  const index = plans.findIndex((p) => p.id === id);
  if (index === -1) throw new Error('Plan not found');
  plans.splice(index, 1);
  for (const budget of budgets.values())
    for (const envelope of budget.envelopes.values())
      if (envelope.yearlyPlanId === id) envelope.yearlyPlanId = null;
};
