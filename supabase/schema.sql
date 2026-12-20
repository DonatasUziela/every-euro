-- Destructive reset of the budgeting tables. Run in Supabase SQL Editor.
-- This does not drop auth users or the persistence demo table.
begin;

drop table if exists public.envelope_categories;
drop table if exists public.transactions;
drop table if exists public.monthly_envelopes;
drop table if exists public.monthly_budgets;
drop table if exists public.envelopes;
drop table if exists public.categories;
drop table if exists public.people;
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
create table public.envelopes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  type text not null,
  archived boolean not null default false,
  unique (id, household_id)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  name text not null,
  unique (id, household_id)
);
create table public.monthly_envelopes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  budget_id uuid not null,
  envelope_id uuid not null,
  name text not null,
  planned_amount numeric(12,2) not null default 0 check (planned_amount >= 0),
  includes_unknown boolean not null default false,
  foreign key (budget_id, household_id) references public.monthly_budgets(id, household_id) on delete cascade,
  foreign key (envelope_id, household_id) references public.envelopes(id, household_id),
  unique (budget_id, envelope_id),
  unique (id, budget_id, household_id)
);
create unique index monthly_envelopes_unknown_per_budget_idx
  on public.monthly_envelopes (budget_id) where includes_unknown;
create table public.envelope_categories (
  household_id uuid not null references public.households(id),
  budget_id uuid not null,
  monthly_envelope_id uuid not null,
  category_id uuid not null,
  primary key (monthly_envelope_id, category_id),
  unique (budget_id, category_id),
  foreign key (monthly_envelope_id, budget_id, household_id)
    references public.monthly_envelopes(id, budget_id, household_id) on delete cascade,
  foreign key (category_id, household_id) references public.categories(id, household_id) on delete cascade
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id),
  category_id uuid,
  user_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  date date not null default current_date,
  comment text,
  foreign key (category_id, household_id) references public.categories(id, household_id) on delete set null (category_id),
  foreign key (household_id, user_id) references public.household_members(household_id, user_id)
);
create index transactions_household_date_category_idx on public.transactions (household_id, date, category_id);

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
  foreach table_name in array array['monthly_budgets', 'envelopes', 'categories',
                                    'monthly_envelopes', 'envelope_categories', 'transactions'] loop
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

create or replace function public.create_month_budget(p_household uuid, p_month date, p_copy_from uuid default null)
returns uuid language plpgsql security invoker set search_path = '' as $fn$
declare new_id uuid; old_income numeric; e record; new_envelope uuid;
begin
  if p_copy_from is not null then
    select income into strict old_income from public.monthly_budgets where id = p_copy_from and household_id = p_household for update;
  end if;
  insert into public.monthly_budgets (household_id, month, income) values (p_household, p_month, coalesce(old_income, 0)) returning id into new_id;
  if p_copy_from is not null then
    for e in select * from public.monthly_envelopes where household_id = p_household and budget_id = p_copy_from loop
      insert into public.monthly_envelopes (household_id, budget_id, envelope_id, name, planned_amount, includes_unknown)
        values (p_household, new_id, e.envelope_id, e.name, e.planned_amount, e.includes_unknown) returning id into new_envelope;
      insert into public.envelope_categories (household_id, budget_id, monthly_envelope_id, category_id)
        select p_household, new_id, new_envelope, category_id from public.envelope_categories where household_id = p_household and monthly_envelope_id = e.id;
    end loop;
  end if;
  return new_id;
end;
$fn$;

create or replace function public.save_month_envelope(p_household uuid, p_budget uuid, p_id uuid, p_name text, p_amount numeric, p_categories uuid[])
returns uuid language plpgsql security invoker set search_path = '' as $fn$
declare envelope_id uuid; monthly_id uuid;
begin
  -- Serialize assignment changes for the same budget.
  perform 1 from public.monthly_budgets where id = p_budget and household_id = p_household for update;
  if not found then raise exception 'Budget not found'; end if;
  if nullif(btrim(p_name), '') is null or p_amount is null or p_amount < 0 or coalesce(cardinality(p_categories), 0) = 0 then
    raise exception 'Invalid envelope';
  end if;
  if array_position(p_categories, null) is not null then
    update public.monthly_envelopes set includes_unknown = false
      where household_id = p_household and budget_id = p_budget and includes_unknown;
  end if;
  if p_id is null then
    insert into public.envelopes (household_id, type) values (p_household, 'expense') returning id into envelope_id;
    insert into public.monthly_envelopes (household_id, budget_id, envelope_id, name, planned_amount, includes_unknown)
      values (p_household, p_budget, envelope_id, btrim(p_name), p_amount, array_position(p_categories, null) is not null) returning id into monthly_id;
  else
    update public.monthly_envelopes set name = btrim(p_name), planned_amount = p_amount,
      includes_unknown = array_position(p_categories, null) is not null
      where household_id = p_household and budget_id = p_budget and id = p_id returning id into monthly_id;
    if not found then raise exception 'Envelope not found'; end if;
  end if;
  delete from public.envelope_categories where household_id = p_household and budget_id = p_budget
    and (monthly_envelope_id = monthly_id or category_id = any(p_categories));
  insert into public.envelope_categories (household_id, budget_id, monthly_envelope_id, category_id)
    select p_household, p_budget, monthly_id, category_id from unnest(p_categories) as category_id
      where category_id is not null;
  return monthly_id;
end;
$fn$;
revoke all on function public.create_month_budget(uuid, date, uuid) from public;
revoke all on function public.save_month_envelope(uuid, uuid, uuid, text, numeric, uuid[]) from public;
grant execute on function public.create_month_budget(uuid, date, uuid) to authenticated;
grant execute on function public.save_month_envelope(uuid, uuid, uuid, text, numeric, uuid[]) to authenticated;

commit;
