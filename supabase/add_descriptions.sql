-- Run after manage_yearly_plans.sql, before deploying the updated app.
begin;
alter table public.monthly_budgets add column if not exists description text;
alter table public.yearly_plans add column if not exists description text;
alter table public.monthly_envelopes add column if not exists description text;
grant update (description) on public.monthly_budgets, public.yearly_plans, public.monthly_envelopes to authenticated;

-- Linked envelopes now use the same direct writes as monthly-only envelopes.
drop function if exists public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric);
drop function if exists public.save_yearly_envelope(uuid, uuid, uuid, text, numeric, numeric, numeric, text);

commit;
