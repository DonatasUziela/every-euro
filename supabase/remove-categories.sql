-- One-time upgrade for existing budgets. Run before deploying the new client.
-- The final result shows the number of unassigned transactions per month.
begin;
lock table public.transactions, public.monthly_budgets, public.monthly_envelopes,
  public.envelope_categories, public.categories, public.envelopes in access exclusive mode;

alter table public.transactions add column monthly_envelope_id uuid;

-- Preserve nonblank comments verbatim, even when the category has no assignment.
update public.transactions t
set comment = c.name
from public.categories c
where c.id = t.category_id and c.household_id = t.household_id
  and (t.comment is null or t.comment ~ '^[[:space:]]*$');

-- Match the existing budget view, including its optional [Unknown] assignment.
-- Missing budgets or assignments simply leave the new column null.
update public.transactions t
set monthly_envelope_id = e.id
from public.monthly_budgets b
join public.monthly_envelopes e on e.budget_id = b.id
left join public.envelope_categories a on a.monthly_envelope_id = e.id
where b.household_id = t.household_id and b.month = date_trunc('month', t.date)::date
  and (a.category_id = t.category_id or (t.category_id is null and e.includes_unknown));

drop function if exists public.save_month_envelope(uuid, uuid, uuid, text, numeric, uuid[]);
drop table public.envelope_categories;
alter table public.transactions drop column category_id;
alter table public.monthly_envelopes
  drop column envelope_id,
  drop column includes_unknown,
  drop constraint if exists monthly_envelopes_id_budget_id_household_id_key,
  add unique (id, household_id);
alter table public.transactions add foreign key (monthly_envelope_id, household_id)
    references public.monthly_envelopes(id, household_id) on delete restrict;
create index transactions_household_date_envelope_idx
  on public.transactions (household_id, date, monthly_envelope_id);
drop table public.categories, public.envelopes;

-- A budget and its envelopes stay in the month they were created for.
revoke update on public.monthly_budgets, public.monthly_envelopes from authenticated;
grant update (income) on public.monthly_budgets to authenticated;
grant update (name, planned_amount) on public.monthly_envelopes to authenticated;

create or replace function public.check_spending_month()
returns trigger language plpgsql security invoker set search_path = '' as $fn$
begin
  if not exists (
    select 1 from public.monthly_envelopes e
    join public.monthly_budgets b on b.id = e.budget_id
    where e.id = new.monthly_envelope_id and e.household_id = new.household_id
      and b.month = date_trunc('month', new.date)::date
  ) then
    raise exception 'Choose an envelope from the spending month';
  end if;
  return new;
end;
$fn$;
create trigger check_spending_month
  before insert or update of date, household_id, monthly_envelope_id on public.transactions
  for each row when (new.monthly_envelope_id is not null)
  execute function public.check_spending_month();

create or replace function public.create_month_budget(p_household uuid, p_month date, p_copy_from uuid default null)
returns uuid language plpgsql security invoker set search_path = '' as $fn$
declare new_id uuid; old_income numeric;
begin
  if p_copy_from is not null then
    select income into strict old_income from public.monthly_budgets where id = p_copy_from and household_id = p_household for update;
  end if;
  insert into public.monthly_budgets (household_id, month, income) values (p_household, p_month, coalesce(old_income, 0)) returning id into new_id;
  if p_copy_from is not null then
    insert into public.monthly_envelopes (household_id, budget_id, name, planned_amount)
      select p_household, new_id, name, planned_amount
      from public.monthly_envelopes
      where household_id = p_household and budget_id = p_copy_from;
  end if;
  return new_id;
end;
$fn$;

revoke all on function public.create_month_budget(uuid, date, uuid) from public;
grant execute on function public.create_month_budget(uuid, date, uuid) to authenticated;

select date_trunc('month', date)::date as month, count(*) as transactions,
       count(*) filter (where monthly_envelope_id is null) as unassigned
from public.transactions group by 1 order by 1;
commit;
