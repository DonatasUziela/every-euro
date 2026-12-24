begin;

create table public.yearly_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  year integer not null check (year between 1 and 9999),
  name text not null check (btrim(name) <> ''),
  target_amount numeric(12,2) not null check (target_amount >= 0),
  initial_balance numeric(12,2) not null default 0 check (initial_balance >= 0),
  unique (id, household_id),
  unique (household_id, year, name)
);
alter table public.yearly_plans enable row level security;
grant select, insert on public.yearly_plans to authenticated;
revoke update, delete on public.yearly_plans from authenticated;
grant update (target_amount, initial_balance) on public.yearly_plans to authenticated;
create policy "Members manage household plans" on public.yearly_plans for all to authenticated
  using (household_id in (select household_id from public.household_members where user_id = (select auth.uid())))
  with check (household_id in (select household_id from public.household_members where user_id = (select auth.uid())));

alter table public.monthly_envelopes
  add column yearly_plan_id uuid,
  add foreign key (yearly_plan_id, household_id) references public.yearly_plans(id, household_id),
  add unique (budget_id, yearly_plan_id);
grant update (yearly_plan_id) on public.monthly_envelopes to authenticated;

create or replace function public.check_plan_year()
returns trigger language plpgsql security invoker set search_path = '' as $fn$
begin
  if not exists (
    select 1 from public.monthly_budgets b
    join public.yearly_plans y on y.household_id = b.household_id and y.year = extract(year from b.month)
    where b.id = new.budget_id and y.id = new.yearly_plan_id
  ) then
    raise exception 'Choose a plan from the budget year';
  end if;
  return new;
end;
$fn$;
create trigger check_plan_year before insert or update of yearly_plan_id, budget_id
  on public.monthly_envelopes for each row when (new.yearly_plan_id is not null)
  execute function public.check_plan_year();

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
