-- Restrict Little Bowls and Little Plops to chosen accounts, and allow Little Bowls to send a
-- week of planned meals to Wellfed. Changes no Wellfed table. Safe to run more than once.

-- Accounts allowed to use the private apps. Users can see whether they are on the list, nothing
-- else. Only the project owner can change it (Supabase dashboard / SQL editor).
create table if not exists public.app_access (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.app_access enable row level security;
drop policy if exists "app_access_select_own" on public.app_access;
create policy "app_access_select_own" on public.app_access
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.app_access from anon, authenticated;
grant select on public.app_access to authenticated;

-- 'meal_plan' holds one document per planned meal per day (sent by Little Bowls, read by Wellfed).
alter table public.app_documents drop constraint if exists app_documents_app_check;
alter table public.app_documents add constraint app_documents_app_check
  check (app in ('little_bowls', 'little_plops', 'meal_plan'));

-- Every policy now needs both: the row is yours, and your account is on the list.
drop policy if exists "app_documents_select_own" on public.app_documents;
drop policy if exists "app_documents_insert_own" on public.app_documents;
drop policy if exists "app_documents_update_own" on public.app_documents;
drop policy if exists "app_documents_delete_own" on public.app_documents;
create policy "app_documents_select_own" on public.app_documents
  for select to authenticated using ((select auth.uid()) = user_id
    and exists (select 1 from public.app_access a where a.user_id = (select auth.uid())));
create policy "app_documents_insert_own" on public.app_documents
  for insert to authenticated with check ((select auth.uid()) = user_id
    and exists (select 1 from public.app_access a where a.user_id = (select auth.uid())));
create policy "app_documents_update_own" on public.app_documents
  for update to authenticated using ((select auth.uid()) = user_id
    and exists (select 1 from public.app_access a where a.user_id = (select auth.uid())))
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.app_access a where a.user_id = (select auth.uid())));
create policy "app_documents_delete_own" on public.app_documents
  for delete to authenticated using ((select auth.uid()) = user_id
    and exists (select 1 from public.app_access a where a.user_id = (select auth.uid())));
