-- Wellfed: "Want to be a tester? Request an account" email collection.
-- The public (anon) may INSERT a request and nothing else: no reading, editing or deleting.
-- View requests in the Supabase dashboard (Table Editor > tester_requests), which bypasses RLS.

create table if not exists public.tester_requests (
  id          bigint      generated always as identity primary key,
  email       text        not null check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at  timestamptz not null default now()
);

-- One row per address (case-insensitive); a repeat request is a harmless no-op for the visitor.
create unique index if not exists tester_requests_email_uidx on public.tester_requests (lower(email));

alter table public.tester_requests enable row level security;

drop policy if exists "tester_requests_insert_public" on public.tester_requests;
create policy "tester_requests_insert_public" on public.tester_requests
  for insert to anon, authenticated with check (true);

revoke all on public.tester_requests from anon, authenticated;
grant insert on public.tester_requests to anon, authenticated;
