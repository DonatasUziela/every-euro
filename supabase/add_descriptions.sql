-- Run after manage_yearly_plans.sql, before deploying the updated app.
begin;
alter table public.monthly_budgets add column if not exists description text;
alter table public.yearly_plans add column if not exists description text;
grant update (description) on public.monthly_budgets, public.yearly_plans to authenticated;

-- NULL keeps the current description for callers that only edit amounts.
-- An empty string explicitly clears it.
drop function if exists public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric);
-- Save the annual settings and monthly allocation atomically.
create or replace function public.save_yearly_envelope(
  p_budget uuid, p_envelope uuid, p_plan uuid, p_name text,
  p_amount numeric, p_target numeric, p_initial numeric, p_description text default null
) returns void language plpgsql security invoker set search_path = '' as $fn$
declare
  household uuid;
  plan_year integer;
begin
  select household_id, extract(year from month) into strict household, plan_year
    from public.monthly_budgets where id = p_budget;
  if p_plan is null then
    insert into public.yearly_plans (household_id, year, name, target_amount, initial_balance, description)
      values (household, plan_year, p_name, p_target, p_initial, nullif(p_description, '')) returning id into p_plan;
  elsif p_target is not null then
    update public.yearly_plans set target_amount = p_target, initial_balance = p_initial,
      description = case when p_description is null then description else nullif(p_description, '') end
      where id = p_plan and household_id = household and year = plan_year;
    if not found then raise exception 'Plan not found'; end if;
  end if;
  if p_envelope is null then
    insert into public.monthly_envelopes (household_id, budget_id, name, planned_amount, yearly_plan_id)
      values (household, p_budget, p_name, p_amount, p_plan);
  else
    update public.monthly_envelopes set name = p_name, planned_amount = p_amount, yearly_plan_id = p_plan
      where id = p_envelope and budget_id = p_budget;
    if not found then raise exception 'Envelope not found'; end if;
  end if;
end;
$fn$;
revoke all on function public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric, text) from public;
grant execute on function public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric, text) to authenticated;

commit;
