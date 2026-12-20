-- Run in the Supabase SQL Editor before deploying the expense comment feature.
-- Existing transactions and their row-level security policies are preserved.
alter table public.transactions add column if not exists comment text;
