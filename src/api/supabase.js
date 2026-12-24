import { cents } from '../lib/utils.js';

// A household must be selected explicitly before data can be combined.
export async function householdFor(client, userId) {
  const { data, error } = await client
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId);
  if (error) throw error;
  if (data.length !== 1)
    throw new Error(
      data.length
        ? 'This account belongs to multiple households; household selection is not supported yet.'
        : 'No household is linked to this account. Add a membership in the database.',
    );
  return data[0].household_id;
}

export function supabaseLoaders(client, household, userId) {
  return {
    people: async () => {
      const { data, error } = await client
        .from('household_members')
        .select('user_id')
        .eq('household_id', household);
      if (error) throw error;
      return new Map(
        data.map(({ user_id }) => [
          user_id,
          user_id === userId ? 'You' : `Member ${user_id.slice(0, 8)}`,
        ]),
      );
    },
    expenses: async () => {
      const { data, error } = await client
        .from('transactions')
        .select('id,date,monthly_envelope_id,user_id,amount,comment')
        .eq('household_id', household);
      if (error) throw error;
      return data
        .map((t) => ({
          id: t.id,
          date: t.date,
          envelopeId: t.monthly_envelope_id,
          personId: t.user_id,
          amount: cents(t.amount),
          comment: t.comment,
        }))
        .sort((a, b) => b.date.localeCompare(a.date));
    },
    budgets: async () => {
      const [budgetResult, envelopeResult, planResult] = await Promise.all([
        client
          .from('monthly_budgets')
          .select('id,month,income,description')
          .eq('household_id', household),
        client
          .from('monthly_envelopes')
          .select('id,budget_id,name,planned_amount,yearly_plan_id')
          .eq('household_id', household),
        client
          .from('yearly_plans')
          .select('id,year,name,description,target_amount,initial_balance')
          .eq('household_id', household),
      ]);
      if (planResult.error) throw planResult.error;
      const plans = planResult.data.map((p) => ({
        id: p.id,
        year: p.year,
        name: p.name,
        description: p.description,
        target: cents(p.target_amount),
        initial: cents(p.initial_balance),
      }));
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
            yearlyPlans: plans.filter((p) => p.year === Number(b.month.slice(0, 4))),
            envelopes: new Map(
              envelopes
                .filter((e) => e.budget_id === b.id)
                .map((e) => [
                  e.id,
                  {
                    id: e.id,
                    name: e.name,
                    limit: cents(e.planned_amount),
                    yearlyPlanId: e.yearly_plan_id,
                  },
                ]),
            ),
          },
        ]),
      );
      return { monthly, yearlyPlans: plans };
    },
  };
}

export function supabaseMutations(client, household) {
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
    saveYearlyPlan: (id, year, plan) => {
      const fields = {
        name: plan.name,
        description: plan.description ?? null,
        target_amount: plan.target / 100,
        initial_balance: plan.initial / 100,
      };
      const table = client.from('yearly_plans');
      return id == null
        ? check(table.insert({ ...fields, household_id: household, year }))
        : one(table.update(fields).eq('household_id', household).eq('id', id));
    },
    deleteYearlyPlan: (id) =>
      one(client.from('yearly_plans').delete().eq('household_id', household).eq('id', id)),
    createExpense: (expense) =>
      check(
        client.from('transactions').insert({
          household_id: household,
          monthly_envelope_id: expense.envelopeId ?? null,
          user_id: expense.personId,
          amount: expense.amount / 100,
          date: expense.date,
          comment: expense.comment ?? null,
        }),
      ),
    updateExpense: (id, changes) =>
      one(
        client
          .from('transactions')
          .update({
            monthly_envelope_id: changes.envelopeId ?? null,
            amount: changes.amount / 100,
            comment: changes.comment ?? null,
          })
          .eq('household_id', household)
          .eq('id', id),
      ),
    deleteExpense: (id) =>
      one(client.from('transactions').delete().eq('household_id', household).eq('id', id)),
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
    saveEnvelope: (budget, id, envelope, settings) => {
      if (envelope.yearlyPlanId || settings)
        return check(
          client.rpc('save_yearly_envelope', {
            p_budget: budget.id,
            p_envelope: id ?? null,
            p_plan: envelope.yearlyPlanId,
            p_name: envelope.name,
            p_amount: envelope.limit / 100,
            p_target: settings ? settings.target / 100 : null,
            p_initial: settings ? settings.initial / 100 : null,
            // An omitted description keeps the existing value. An empty string clears it.
            p_description:
              settings && 'description' in settings ? (settings.description ?? '') : null,
          }),
        );
      const fields = {
        yearly_plan_id: null,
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
