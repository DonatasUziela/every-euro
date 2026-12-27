import { cents } from '../../lib/utils.js';
export function loaders(client, household) {
  return {
    budgets: async () => {
      const [budgetResult, envelopeResult] = await Promise.all([
        client
          .from('monthly_budgets')
          .select('id,month,income,description')
          .eq('household_id', household),
        client
          .from('monthly_envelopes')
          .select('id,budget_id,name,description,planned_amount,yearly_plan_id')
          .eq('household_id', household),
      ]);
      if (budgetResult.error) throw budgetResult.error;
      if (envelopeResult.error) throw envelopeResult.error;
      const budgets = budgetResult.data;
      const envelopes = envelopeResult.data;
      const monthly = new Map(
        budgets.map((b) => [
          b.month,
          {
            id: b.id,
            income: cents(b.income),
            description: b.description,
            envelopes: new Map(
              envelopes
                .filter((e) => e.budget_id === b.id)
                .map((e) => [
                  e.id,
                  {
                    id: e.id,
                    name: e.name,
                    limit: cents(e.planned_amount),
                    description: e.description,
                    yearlyPlanId: e.yearly_plan_id,
                  },
                ]),
            ),
          },
        ]),
      );
      return monthly;
    },
  };
}
export function mutations(client, household) {
  const check = async (request) => {
    const { data, error } = await request;
    if (error) throw error;
    return data;
  };
  const one = async (request) => {
    const data = await check(request.select('id'));
    if (!data?.length) throw new Error('No matching record was updated.');
  };
  return {
    createBudget: (month, previous) =>
      check(
        client.rpc('create_month_budget', {
          p_household: household,
          p_month: month,
          p_copy_from: previous?.id ?? null,
        }),
      ),
    saveBudgetDescription: (budget, description) =>
      one(
        client
          .from('monthly_budgets')
          .update({ description })
          .eq('household_id', household)
          .eq('id', budget.id),
      ),
    saveIncome: (budget, income) =>
      one(
        client
          .from('monthly_budgets')
          .update({ income: income / 100 })
          .eq('household_id', household)
          .eq('id', budget.id),
      ),
    saveEnvelope: (budget, id, envelope) => {
      const fields = {
        yearly_plan_id: envelope.yearlyPlanId ?? null,
        description: envelope.description ?? null,
        name: envelope.name,
        planned_amount: envelope.limit / 100,
      };
      const table = client.from('monthly_envelopes');
      return id == null
        ? check(table.insert({ household_id: household, budget_id: budget.id, ...fields }))
        : one(
            table
              .update(fields)
              .eq('household_id', household)
              .eq('budget_id', budget.id)
              .eq('id', id),
          );
    },
    deleteEnvelope: (budget, id) =>
      one(
        client
          .from('monthly_envelopes')
          .delete()
          .eq('household_id', household)
          .eq('budget_id', budget.id)
          .eq('id', id),
      ),
  };
}
