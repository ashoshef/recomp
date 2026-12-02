RECOMP FOOD LOG — NETLIFY DEPLOY

This is a static web app that uses your Supabase project for authentication and data storage.

DEPLOY (Git-connected or Netlify CLI; drag-and-drop does NOT deploy functions)
1. Apply supabase/migrations/20261202000000_recomp_coach.sql in the Supabase SQL editor.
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
- Recomp Coach: AI chat that logs/corrects food via Netlify Function (OpenAI Responses API)
- Responsive layout for phone/desktop, automatic light/dark theme
- Data persists in Supabase and syncs across devices

BACKEND
Supabase project: bqfivshbxtirmgrvphlz
Region: us-east-1

No database password or Supabase secret/service-role key is included. The frontend contains only the project URL and publishable key, which is intended for client apps and is constrained by the database's row-level security policies.

NOTE
This site hosts the dashboard. ChatGPT-to-database food logging still needs a separately authenticated write workflow; do not share your password or secret API keys.
