-- Little Bowls and Little Plops: one private JSON document per meal, batch, log entry, etc.
-- Additive only: no existing table, policy or row is touched. Safe to run more than once.
-- Each row belongs to one account. A signed-in user can only see and change their own rows;
-- signed-out visitors have no access at all.

create table if not exists public.app_documents (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  app         text        not null check (app in ('little_bowls', 'little_plops')),
  id          text        not null check (char_length(id) between 1 and 100),
  data        jsonb       not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 200000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, app, id)
);

alter table public.app_documents enable row level security;

drop policy if exists "app_documents_select_own" on public.app_documents;
drop policy if exists "app_documents_insert_own" on public.app_documents;
drop policy if exists "app_documents_update_own" on public.app_documents;
drop policy if exists "app_documents_delete_own" on public.app_documents;
create policy "app_documents_select_own" on public.app_documents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "app_documents_insert_own" on public.app_documents
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "app_documents_update_own" on public.app_documents
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "app_documents_delete_own" on public.app_documents
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.app_documents from anon;
grant select, insert, update, delete on public.app_documents to authenticated;
