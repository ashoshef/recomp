WELLFED, LITTLE BOWLS, LITTLE PLOPS — NETLIFY DEPLOY

THREE APPS, ONE SITE, ONE SIGN-IN
  /               start screen (index.html, home.css, home.js), private
  /well-fed/      Wellfed food log and coach (well-fed/index.html + app.js, chat.js, styles.css ... in the repo root)
  /little-bowls/  meal prep planner, private
  /little-plops/  poop and helper log, private
  shared/         Supabase client, session check and document store used by all of them
Little Bowls and Little Plops store one JSON document per item in the app_documents table, private to each account.
PRIVATE means only accounts listed in the app_access table; the database enforces it. Everyone else is sent to /well-fed/.
To add an account: insert into public.app_access (user_id) select id from auth.users where email = 'them@example.com';
Little Bowls > Week > "Send week to Wellfed" stores planned meals (app_documents, app = 'meal_plan'). Wellfed lists them
under Today > Planned; logging one creates a normal food entry.
Old demo links (/?demo, /?demo=sample) forward to /well-fed/.

This is a static web app that uses your Supabase project for authentication and data storage.

DEPLOY (Git-connected or Netlify CLI; drag-and-drop does NOT deploy functions)
1. Apply, in order, in the Supabase SQL editor (or `supabase db push`):
   supabase/migrations/20261202000000_recomp_coach.sql
   supabase/migrations/20261202010000_recomp_coach_conversations.sql
   supabase/migrations/20261216000000_wellfed_onboarding.sql
   supabase/migrations/20261216010000_tester_requests.sql
   supabase/migrations/20261224000000_app_documents.sql
   supabase/migrations/20261224010000_private_apps_and_meal_plan.sql
2. Push this repo and connect it in Netlify (Add new project > Import from Git), or run
   `npm i -g netlify-cli && netlify login && netlify deploy --prod`.
   netlify.toml publishes the repo root and bundles netlify/functions/chat.mjs (npm install runs automatically).
3. Netlify > Site configuration > Environment variables: set OPENAI_API_KEY (mark as secret).
   Optional: OPENAI_MODEL (default gpt-6-luna), SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY.
4. Open the site, sign in, and use the Coach tab.

LOCAL DEV: copy .env.example to .env, then `netlify dev`.
TESTS: `npm test` (mocked OpenAI/Supabase). Live isolation check: `node scripts/rls-check.mjs` (see header for env vars).

FEATURES
- Email/password authentication via Supabase Auth
- Per-user private food entries and recomp targets (RLS protected)
- Add, edit (dialog), delete, clear day, daily macro dashboard with calorie ring
- Day-by-day navigation (log or review any past day)
- 30-day history with 14-day calorie/protein charts and summary stats, CSV export
- Daily weigh-ins (weight_entries table) with 7-day average and 30-day weight trend chart
- Editable daily targets (calories, protein, carbs, fat, body weight) saved to recomp_settings
- Wellfed Coach: conversational AI coach (OpenAI Responses API via a Netlify Function)
  * Multi-turn: nutrition, meal planning, training/recovery, recomp strategy
  * Conversations and messages persist in Supabase (chat_conversations, chat_messages), resume from the
    History button, and can be deleted one at a time or all at once; RLS limits every row to its owner
  * The last ~30 stored messages are sent to the model each turn, plus fresh context: today's totals,
    targets, the previous 6 days, 4 weeks of weigh-ins and a curated profile (coach_profiles)
  * Food is logged/corrected only through explicit function calls; questions and plans never create entries
- Responsive layout for phone/desktop, automatic light/dark theme
- Data persists in Supabase and syncs across devices

BACKEND
Supabase project: bqfivshbxtirmgrvphlz
Region: us-east-1

No database password or Supabase secret/service-role key is included. The frontend contains only the project URL and publishable key, which is intended for client apps and is constrained by the database's row-level security policies.

NOTE
This site hosts the dashboard. ChatGPT-to-database food logging still needs a separately authenticated write workflow; do not share your password or secret API keys.
