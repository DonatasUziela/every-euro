-- Read-only preflight for remove-categories.sql. No transaction details are returned.
select date_trunc('month', t.date)::date as month,
       count(*) as transactions,
       count(*) filter (where coalesce(a.monthly_envelope_id, u.id) is null) as unassigned
from public.transactions t
left join public.monthly_budgets b
  on b.household_id = t.household_id and b.month = date_trunc('month', t.date)::date
left join public.envelope_categories a
  on a.budget_id = b.id and a.category_id = t.category_id
left join public.monthly_envelopes u
  on u.budget_id = b.id and t.category_id is null and u.includes_unknown
group by 1 order by 1;
