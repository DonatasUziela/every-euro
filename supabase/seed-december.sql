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
begin
  if not exists (select 1 from auth.users where id = member_id) then
    raise exception 'Replace member_id with an existing Supabase Auth user ID';
  end if;
  insert into public.households (name) values ('Example household') returning id into home_id;
  insert into public.household_members values (home_id, member_id);
  insert into public.monthly_budgets (household_id, month, income)
    values (home_id, '2026-12-01', 3000) returning id into budget_id;
  insert into public.monthly_envelopes (household_id, budget_id, name, planned_amount)
    values (home_id, budget_id, 'Food', 650) returning id into food_id;
  insert into public.transactions (household_id, monthly_envelope_id, user_id, amount, date, comment)
    values (home_id, food_id, member_id, 85.50, '2026-12-03', 'Groceries'),
           (home_id, food_id, member_id, 40, '2026-12-06', 'Restaurants');
end $$;
commit;
