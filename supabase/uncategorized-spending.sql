-- Apply once to an existing database before deploying the application changes.
begin;
alter table public.transactions alter column category_id drop not null;
alter table public.transactions drop constraint transactions_category_id_household_id_fkey;
alter table public.transactions add constraint transactions_category_id_household_id_fkey
  foreign key (category_id, household_id) references public.categories(id, household_id) on delete set null (category_id);
alter table public.envelope_categories drop constraint envelope_categories_category_id_household_id_fkey;
alter table public.envelope_categories add constraint envelope_categories_category_id_household_id_fkey
  foreign key (category_id, household_id) references public.categories(id, household_id) on delete cascade;
alter table public.monthly_envelopes add column includes_unknown boolean not null default false;
create unique index monthly_envelopes_unknown_per_budget_idx
  on public.monthly_envelopes (budget_id) where includes_unknown;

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
