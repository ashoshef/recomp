-- Recomp Coach: idempotency support. Additive only; no existing rows are modified or removed.

-- 1) Per-entry idempotency key so a retried/repeated tool call cannot insert a duplicate.
alter table public.food_entries
  add column if not exists client_request_id text;

create unique index if not exists food_entries_user_client_request_uidx
  on public.food_entries (user_id, client_request_id)
  where client_request_id is not null;

-- 2) Per-request ledger so a retried chat request replays the stored answer
--    instead of re-running the model and its tools.
create table if not exists public.chat_requests (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  request_id  text        not null check (char_length(request_id) between 8 and 100),
  status      text        not null default 'processing' check (status in ('processing', 'done')),
  response    jsonb,
  lease_token uuid        not null default gen_random_uuid(), -- ownership of the current processing attempt
  locked_at   timestamptz not null default now(),   -- lease expiry basis; a stale 'processing' row can be reclaimed
  created_at  timestamptz not null default now(),
  primary key (user_id, request_id)
);

alter table public.chat_requests enable row level security;

drop policy if exists "chat_requests_select_own" on public.chat_requests;
drop policy if exists "chat_requests_insert_own" on public.chat_requests;
drop policy if exists "chat_requests_update_own" on public.chat_requests;
drop policy if exists "chat_requests_delete_own" on public.chat_requests;  -- removed: ledger is not user-deletable

create policy "chat_requests_select_own" on public.chat_requests
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "chat_requests_insert_own" on public.chat_requests
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "chat_requests_update_own" on public.chat_requests
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update on public.chat_requests to authenticated;
revoke all on public.chat_requests from anon;
revoke delete on public.chat_requests from authenticated;
