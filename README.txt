RECOMP FOOD LOG — NETLIFY DEPLOY

This is a static web app that uses your Supabase project for authentication and data storage.

DEPLOY
1. Sign into your Netlify account.
2. Open https://app.netlify.com/drop (or choose Add new project > Deploy manually in your team).
3. Upload this folder, Recomp_Netlify_Site, or the ZIP containing it.
   The site is three static files: index.html, styles.css, app.js (no build step).
4. Open the generated *.netlify.app URL.
5. Create an account in the app. Verify your email if Supabase asks for it, then sign in.

FEATURES
- Email/password authentication via Supabase Auth
- Per-user private food entries and recomp targets (RLS protected)
- Add, edit (dialog), delete, clear day, daily macro dashboard with calorie ring
- Day-by-day navigation (log or review any past day)
- 30-day history with 14-day calorie/protein charts and summary stats, CSV export
- Daily weigh-ins (weight_entries table) with 7-day average and 30-day weight trend chart
- Editable daily targets (calories, protein, carbs, fat, body weight) saved to recomp_settings
- Responsive layout for phone/desktop, automatic light/dark theme
- Data persists in Supabase and syncs across devices

BACKEND
Supabase project: bqfivshbxtirmgrvphlz
Region: us-east-1

No database password or Supabase secret/service-role key is included. The frontend contains only the project URL and publishable key, which is intended for client apps and is constrained by the database's row-level security policies.

NOTE
This site hosts the dashboard. ChatGPT-to-database food logging still needs a separately authenticated write workflow; do not share your password or secret API keys.
