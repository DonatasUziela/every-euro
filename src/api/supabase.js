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
      const [budgetResult, envelopeResult] = await Promise.all([
        client.from('monthly_budgets').select('id,month,income').eq('household_id', household),
        client
          .from('monthly_envelopes')
          .select('id,budget_id,name,planned_amount')
          .eq('household_id', household),
      ]);
      if (budgetResult.error) throw budgetResult.error;
      if (envelopeResult.error) throw envelopeResult.error;
      const budgets = budgetResult.data;
      const envelopes = envelopeResult.data;
      return new Map(
        budgets.map((b) => [
          b.month,
          {
            id: b.id,
            income: cents(b.income),
            envelopes: new Map(
              envelopes
                .filter((e) => e.budget_id === b.id)
                .map((e) => [
                  e.id,
                  {
                    id: e.id,
                    name: e.name,
                    limit: cents(e.planned_amount),
                  },
                ]),
            ),
          },
        ]),
      );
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
    saveIncome: (budget, income) =>
      one(
        client
          .from('monthly_budgets')
          .update({ income: income / 100 })
          .eq('household_id', household)
          .eq('id', budget.id),
      ),
    saveEnvelope: (budget, id, envelope) => {
      const fields = { name: envelope.name, planned_amount: envelope.limit / 100 };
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
