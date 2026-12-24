import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";

/* One Supabase client for every app on this site, so one sign-in covers all of them.
 * Only the project URL and the *publishable* key belong here. All data access is
 * constrained by row-level security. Never put a secret / service-role key in this file. */
const SUPABASE_URL = "https://bqfivshbxtirmgrvphlz.supabase.co";
const SUPABASE_KEY = "sb_publishable_agv0XcUYpLxnrzQDRmmA6w_FqUizAnY";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
