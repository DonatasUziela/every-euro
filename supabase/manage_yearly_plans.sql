-- Run after add_yearly_plans.sql. Keep monthly allocations and spending on plan deletion.
begin;
grant delete, update (name) on public.yearly_plans to authenticated;
alter table public.monthly_envelopes
  drop constraint monthly_envelopes_yearly_plan_id_household_id_fkey,
  add foreign key (yearly_plan_id, household_id)
    references public.yearly_plans(id, household_id) on delete set null (yearly_plan_id);
commit;
