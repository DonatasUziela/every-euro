import { cents } from '../../lib/utils.js';
export function loaders(client, household, userId) {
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
  };
}
