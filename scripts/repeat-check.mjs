// Live idempotency check against a DEPLOYED site (run after the migration + deploy).
//   SITE_URL=https://<site>.netlify.app TEST_EMAIL=... TEST_PASSWORD=... node scripts/repeat-check.mjs
// Sends the SAME request_id twice for one meal dated 2000-01-01, then asserts exactly one food entry exists.
// Cleans up only the entry it created (matched by its client_request_id prefix, for the signed-in test user).
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
const { SITE_URL, TEST_EMAIL, TEST_PASSWORD } = process.env;
if (!SITE_URL || !TEST_EMAIL || !TEST_PASSWORD) { console.error("Set SITE_URL, TEST_EMAIL, TEST_PASSWORD"); process.exit(2); }
const URL = process.env.SUPABASE_URL || "https://bqfivshbxtirmgrvphlz.supabase.co";
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_agv0XcUYpLxnrzQDRmmA6w_FqUizAnY";
const db = createClient(URL, KEY, { auth: { persistSession: false } });
const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMAIL, password: TEST_PASSWORD });
if (error) { console.error("login failed:", error.message); process.exit(1); }
const token = data.session.access_token, uid = data.user.id;
const requestId = randomUUID();
const post = async () => {
  const r = await fetch(`${SITE_URL}/.netlify/functions/chat`, { method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ request_id: requestId, message: "Log for date 2000-01-01 as a Snack: exactly one medium banana (105 kcal, 1.3g protein, 27g carbs, 0.4g fat). Don't ask questions." }) });
  return { status: r.status, replay: r.headers.get("x-idempotent-replay"), body: await r.json() };
};
let ok = true;
const check = (c, m) => { console.log(c ? "PASS" : "FAIL", m); ok &&= c; };
try {
  const r1 = await post(), r2 = await post();
  console.log("1st:", r1.status, "| 2nd:", r2.status, "replay:", r2.replay);
  check(r1.status === 200, "first request succeeded");
  check(r2.status === 200 && r2.replay === "true", "second request replayed the stored answer");
  const { data: rows } = await db.from("food_entries").select("id,description,client_request_id,source")
    .eq("user_id", uid).like("client_request_id", `${requestId}:%`);
  check(rows.length === 1, `exactly one entry created (found ${rows.length})`);
  check(rows[0]?.source === "chat", 'source is "chat"');
} finally {
  await db.from("food_entries").delete().eq("user_id", uid).like("client_request_id", `${requestId}:%`);
}
process.exit(ok ? 0 : 1);
