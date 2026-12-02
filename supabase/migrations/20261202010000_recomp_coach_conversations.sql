-- Recomp Coach: persistent conversations + curated coaching profile. Additive only.
-- Every table is owned by a user and protected by Row Level Security: a signed-in user can only
-- see and change their own rows, and `anon` has no access at all.

-- 1) Conversation sessions -------------------------------------------------------------------
create table if not exists public.chat_conversations (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  title       text        not null default 'New chat' check (char_length(title) between 1 and 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)   -- lets messages prove they belong to the same user as their conversation
);

create index if not exists chat_conversations_user_updated_idx
  on public.chat_conversations (user_id, updated_at desc);

-- 2) Individual messages ---------------------------------------------------------------------
create table if not exists public.chat_messages (
  id              bigint generated always as identity primary key,   -- also the stable ordering key
  conversation_id uuid        not null,
  user_id         uuid        not null references auth.users (id) on delete cascade,
  role            text        not null check (role in ('user', 'assistant')),
  content         text        not null check (char_length(content) between 1 and 20000),
  request_id      text        check (request_id is null or char_length(request_id) between 8 and 100),
  created_at      timestamptz not null default now(),
  -- Composite FK: a message can never point at another user's conversation.
  foreign key (conversation_id, user_id)
    references public.chat_conversations (id, user_id) on delete cascade
);

create index if not exists chat_messages_conversation_idx
  on public.chat_messages (conversation_id, id);

-- A retried chat request can never store its user message or its reply twice.
create unique index if not exists chat_messages_request_role_uidx
  on public.chat_messages (conversation_id, request_id, role)
  where request_id is not null;

-- 3) Curated coaching profile (one row per user, short structured facts, not a chat dump) -----
create table if not exists public.coach_profiles (
  user_id              uuid        primary key references auth.users (id) on delete cascade,
  goal                 text        check (goal is null or char_length(goal) <= 500),
  training_summary     text        check (training_summary is null or char_length(training_summary) <= 500),
  dietary_preferences  text        check (dietary_preferences is null or char_length(dietary_preferences) <= 500),
  restrictions         text        check (restrictions is null or char_length(restrictions) <= 500),
  notes                text        check (notes is null or char_length(notes) <= 1000),
  updated_at           timestamptz not null default now()
);

-- 4) Row Level Security ----------------------------------------------------------------------
alter table public.chat_conversations enable row level security;
alter table public.chat_messages      enable row level security;
alter table public.coach_profiles     enable row level security;

drop policy if exists "chat_conversations_select_own" on public.chat_conversations;
drop policy if exists "chat_conversations_insert_own" on public.chat_conversations;
drop policy if exists "chat_conversations_update_own" on public.chat_conversations;
drop policy if exists "chat_conversations_delete_own" on public.chat_conversations;
create policy "chat_conversations_select_own" on public.chat_conversations
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "chat_conversations_insert_own" on public.chat_conversations
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "chat_conversations_update_own" on public.chat_conversations
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "chat_conversations_delete_own" on public.chat_conversations
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "chat_messages_select_own" on public.chat_messages;
drop policy if exists "chat_messages_insert_own" on public.chat_messages;
drop policy if exists "chat_messages_delete_own" on public.chat_messages;
create policy "chat_messages_select_own" on public.chat_messages
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "chat_messages_insert_own" on public.chat_messages
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "chat_messages_delete_own" on public.chat_messages
  for delete to authenticated using ((select auth.uid()) = user_id);
-- Messages are append-only: no UPDATE policy and no UPDATE grant.

drop policy if exists "coach_profiles_select_own" on public.coach_profiles;
drop policy if exists "coach_profiles_insert_own" on public.coach_profiles;
drop policy if exists "coach_profiles_update_own" on public.coach_profiles;
drop policy if exists "coach_profiles_delete_own" on public.coach_profiles;
create policy "coach_profiles_select_own" on public.coach_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "coach_profiles_insert_own" on public.coach_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "coach_profiles_update_own" on public.coach_profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "coach_profiles_delete_own" on public.coach_profiles
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 5) Grants: signed-in users only; nothing for anon ------------------------------------------
revoke all on public.chat_conversations from anon;
revoke all on public.chat_messages      from anon;
revoke all on public.coach_profiles     from anon;

grant select, insert, update, delete on public.chat_conversations to authenticated;
grant select, insert, delete          on public.chat_messages      to authenticated;
grant select, insert, update, delete on public.coach_profiles     to authenticated;
-- chat_messages.id is a GENERATED ALWAYS identity column, so inserts need no separate sequence grant.
