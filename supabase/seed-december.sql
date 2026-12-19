-- Run after schema.sql in the Supabase SQL Editor.
-- Replace the UUID below with an existing user ID from Authentication > Users.
-- This adds a new sample household; running it again adds another one.
begin;
do $$
declare
  member_id uuid := '00000000-0000-0000-0000-000000000000'; -- REPLACE ME
  home_id uuid;
  budget_id uuid;
  food_id uuid;
  monthly_food_id uuid;
  groceries_id uuid;
  restaurants_id uuid;
  person_id uuid;
begin
  if not exists (select 1 from auth.users where id = member_id) then
    raise exception 'Replace member_id with an existing Supabase Auth user ID';
  end if;
  insert into public.households (name) values ('Example household') returning id into home_id;
  insert into public.household_members values (home_id, member_id);
  insert into public.monthly_budgets (household_id, month, income)
    values (home_id, '2026-12-01', 3000) returning id into budget_id;
  insert into public.envelopes (household_id, type) values (home_id, 'expense') returning id into food_id;
  insert into public.monthly_envelopes (household_id, budget_id, envelope_id, name, planned_amount)
    values (home_id, budget_id, food_id, 'Food', 650) returning id into monthly_food_id;
  insert into public.categories (household_id, name) values (home_id, 'Groceries') returning id into groceries_id;
  insert into public.categories (household_id, name) values (home_id, 'Restaurants') returning id into restaurants_id;
  insert into public.people (household_id, name) values (home_id, 'Alex') returning id into person_id;
  insert into public.envelope_categories (household_id, budget_id, monthly_envelope_id, category_id)
    values (home_id, budget_id, monthly_food_id, groceries_id), (home_id, budget_id, monthly_food_id, restaurants_id);
  insert into public.transactions (household_id, category_id, person_id, amount, date)
    values (home_id, groceries_id, person_id, 85.50, '2026-12-03'),
           (home_id, restaurants_id, person_id, 40, '2026-12-06');
end $$;
commit;
