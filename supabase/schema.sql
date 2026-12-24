-- Destructive reset of the budgeting tables. Run in Supabase SQL Editor.
-- This does not drop auth users or the persistence demo table.
begin;

drop table if exists public.transactions;
drop table if exists public.monthly_envelopes;
drop table if exists public.yearly_plans;
drop table if exists public.monthly_budgets;
-- The household read policy queries household_members. Remove that policy
-- before dropping its referenced table when resetting an existing schema.
do $reset$
begin
  if to_regclass('public.households') is not null then
    drop policy if exists "Read member households" on public.households;
  end if;
end;
$reset$;
drop table if exists public.household_members;
drop table if exists public.households;
drop function if exists public.is_household_member(uuid);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (household_id, user_id)
);
create index household_members_user_id_idx on public.household_members (user_id);

create table public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  month date not null check (extract(day from month) = 1),
  description text,
  income numeric(12,2) not null default 0 check (income >= 0),
  unique (household_id, month),
  unique (id, household_id)
);
create table public.monthly_envelopes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  budget_id uuid not null,
  name text not null,
  planned_amount numeric(12,2) not null default 0 check (planned_amount >= 0),
  foreign key (budget_id, household_id) references public.monthly_budgets(id, household_id) on delete cascade,
  unique (id, household_id)
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  monthly_envelope_id uuid,
  user_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  date date not null default current_date,
  comment text,
  foreign key (monthly_envelope_id, household_id)
    references public.monthly_envelopes(id, household_id) on delete restrict,
  foreign key (household_id, user_id) references public.household_members(household_id, user_id)
);
create index transactions_household_date_envelope_idx
  on public.transactions (household_id, date, monthly_envelope_id);

alter table public.households enable row level security;
alter table public.household_members enable row level security;
-- Avoid recursive RLS when checking membership. The owner must be able to
-- read household_members without RLS; the function only returns a boolean.
create function public.is_household_member(target_household_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.household_members
    where household_id = target_household_id and user_id = (select auth.uid())
  );
$function$;
revoke all on function public.is_household_member(uuid) from public;
grant execute on function public.is_household_member(uuid) to authenticated;

-- Members can see other member IDs in their households; SQL editor manages membership.
create policy "Read household memberships" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
create policy "Read member households" on public.households
  for select to authenticated using (
    id in (select household_id from public.household_members where user_id = (select auth.uid()))
  );

grant select on public.households, public.household_members to authenticated;
revoke insert, update, delete on public.households, public.household_members from anon, authenticated;

-- All members have equal access to their household's budgeting data.
do $$
declare table_name text;
begin
  foreach table_name in array array['monthly_budgets', 'monthly_envelopes', 'transactions'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format(
      'create policy "Members manage household data" on public.%I for all to authenticated '
      'using (household_id in (select household_id from public.household_members where user_id = (select auth.uid()))) '
      'with check (household_id in (select household_id from public.household_members where user_id = (select auth.uid())))',
      table_name
    );
  end loop;
end $$;

-- A budget and its envelopes stay in the month they were created for.
revoke update on public.monthly_budgets, public.monthly_envelopes from authenticated;
grant update (income, description) on public.monthly_budgets to authenticated;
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

create table public.yearly_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  year integer not null check (year between 1 and 9999),
  name text not null check (btrim(name) <> ''),
  description text,
  target_amount numeric(12,2) not null check (target_amount >= 0),
  initial_balance numeric(12,2) not null default 0 check (initial_balance >= 0),
  unique (id, household_id),
  unique (household_id, year, name)
);
alter table public.yearly_plans enable row level security;
grant select, insert, delete on public.yearly_plans to authenticated;
revoke update on public.yearly_plans from authenticated;
grant update (name, description, target_amount, initial_balance) on public.yearly_plans to authenticated;
create policy "Members manage household plans" on public.yearly_plans for all to authenticated
  using (household_id in (select household_id from public.household_members where user_id = (select auth.uid())))
  with check (household_id in (select household_id from public.household_members where user_id = (select auth.uid())));

alter table public.monthly_envelopes
  add column yearly_plan_id uuid,
  add foreign key (yearly_plan_id, household_id) references public.yearly_plans(id, household_id) on delete set null (yearly_plan_id),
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
