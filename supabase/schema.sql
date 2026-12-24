-- Destructive reset of the budgeting tables. Run in Supabase SQL Editor.
-- This does not drop auth users or the persistence demo table.
begin;

drop table if exists public.transactions;
drop table if exists public.monthly_envelopes;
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

commit;
