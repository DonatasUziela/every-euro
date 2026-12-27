import { cents } from '../../lib/utils.js';
export const loadPeople = async (client, household, userId) => {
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
};
export const loadExpenses = async (client, household) => {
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
};
const check = async (request) => {
  const { data, error } = await request;
  if (error) throw error;
  return data;
};
const one = async (request) => {
  const data = await check(request.select('id'));
  if (!data?.length) throw new Error('No matching record was updated.');
};

export const createExpense = (client, household, expense) =>
  check(
    client.from('transactions').insert({
      household_id: household,
      monthly_envelope_id: expense.envelopeId ?? null,
      user_id: expense.personId,
      amount: expense.amount / 100,
      date: expense.date,
      comment: expense.comment ?? null,
    }),
  );
export const updateExpense = (client, household, id, changes) =>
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
  );
export const deleteExpense = (client, household, id) =>
  one(client.from('transactions').delete().eq('household_id', household).eq('id', id));
