import { cents } from '../../lib/utils.js';
export async function loadYearlyPlans(client, household) {
  const { data, error } = await client
    .from('yearly_plans')
    .select('id,year,name,description,target_amount,initial_balance')
    .eq('household_id', household);
  if (error) throw error;
  return data.map((p) => ({
    id: p.id,
    year: p.year,
    name: p.name,
    description: p.description,
    target: cents(p.target_amount),
    initial: cents(p.initial_balance),
  }));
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
  };
}
