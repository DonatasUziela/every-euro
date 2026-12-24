-- Budget creation and copying run as one operation under the caller’s RLS policies.
begin;
create or replace function public.create_month_budget(p_household uuid, p_month date, p_copy_from uuid default null)
returns uuid language plpgsql security invoker set search_path = '' as $fn$
declare new_id uuid; old_income numeric;
begin
  if p_copy_from is not null then
    select income into strict old_income from public.monthly_budgets where id = p_copy_from and household_id = p_household for update;
  end if;
  insert into public.monthly_budgets (household_id, month, income) values (p_household, p_month, coalesce(old_income, 0)) returning id into new_id;
  if p_copy_from is not null then
    insert into public.monthly_envelopes (household_id, budget_id, name, planned_amount, yearly_plan_id)
      select p_household, new_id, e.name,
        case when y.id is null then e.planned_amount
          -- Spread leftover cents over the first months of the year.
          else (floor(y.target_amount * 100 / 12) +
            case when extract(month from p_month) <= mod(y.target_amount * 100, 12) then 1 else 0 end) / 100
        end, y.id
      from public.monthly_envelopes e
      left join public.yearly_plans y on y.id = e.yearly_plan_id
      where e.household_id = p_household and e.budget_id = p_copy_from
        and (e.yearly_plan_id is null or y.year = extract(year from p_month));
  end if;
  return new_id;
end;
$fn$;

revoke all on function public.create_month_budget(uuid, date, uuid) from public;
grant execute on function public.create_month_budget(uuid, date, uuid) to authenticated;

-- Save the annual settings and monthly allocation atomically.
create or replace function public.save_yearly_envelope(
  p_budget uuid, p_envelope uuid, p_plan uuid, p_name text,
  p_amount numeric, p_target numeric, p_initial numeric
) returns void language plpgsql security invoker set search_path = '' as $fn$
declare
  household uuid;
  plan_year integer;
begin
  select household_id, extract(year from month) into strict household, plan_year
    from public.monthly_budgets where id = p_budget;
  if p_plan is null then
    insert into public.yearly_plans (household_id, year, name, target_amount, initial_balance)
      values (household, plan_year, p_name, p_target, p_initial) returning id into p_plan;
  elsif p_target is not null then
    update public.yearly_plans set target_amount = p_target, initial_balance = p_initial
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
revoke all on function public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric) from public;
grant execute on function public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric) to authenticated;

commit;
