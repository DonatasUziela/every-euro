begin;

create table public.persistence_demo_notes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null check (char_length(note) <= 500)
);

alter table public.persistence_demo_notes enable row level security;

revoke all on table public.persistence_demo_notes from public, anon, authenticated;
grant select, insert, update on table public.persistence_demo_notes to authenticated;

create policy "Read own note" on public.persistence_demo_notes
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Insert own note" on public.persistence_demo_notes
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Update own note" on public.persistence_demo_notes
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
