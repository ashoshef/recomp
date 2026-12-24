// Live check that RLS isolates users. Needs two real, confirmed test accounts:
// Account A must be listed in app_access and account B must not be.
//   TEST_A_EMAIL TEST_A_PASSWORD TEST_B_EMAIL TEST_B_PASSWORD   (node scripts/rls-check.mjs)
// It inserts labelled rows as user A (food entry, conversation, message, profile) and removes only those at the end.
// Run it AFTER applying the supabase/migrations.
import { createClient } from "@supabase/supabase-js";
const URL = process.env.SUPABASE_URL || "https://bqfivshbxtirmgrvphlz.supabase.co";
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_agv0XcUYpLxnrzQDRmmA6w_FqUizAnY";
const need = ["TEST_A_EMAIL", "TEST_A_PASSWORD", "TEST_B_EMAIL", "TEST_B_PASSWORD"];
if (need.some((k) => !process.env[k])) { console.error("Missing env: " + need.filter((k) => !process.env[k]).join(", ")); process.exit(2); }
const login = async (e, p) => {
  const c = createClient(URL, KEY, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email: e, password: p });
  if (error) throw error; return { c, id: data.user.id };
};
const A = await login(process.env.TEST_A_EMAIL, process.env.TEST_A_PASSWORD);
const B = await login(process.env.TEST_B_EMAIL, process.env.TEST_B_PASSWORD);
const fails = [];
const check = (ok, msg) => { console.log(ok ? "PASS" : "FAIL", msg); if (!ok) fails.push(msg); };

const ins = await A.c.from("food_entries").insert({ user_id: A.id, consumed_on: "2000-01-01", meal: "Snack", description: "RLS check (safe to delete)", calories: 1, protein_g: 0, carbs_g: 0, fat_g: 0, source: "rls-check" }).select().single();
if (ins.error) { console.error(ins.error); process.exit(1); }
const id = ins.data.id;
const convId = crypto.randomUUID();
const docId = "rls-" + convId;
try {
  const read = await B.c.from("food_entries").select("*").eq("id", id);
  check(!read.error && read.data.length === 0, "B cannot read A's entry");
  const upd = await B.c.from("food_entries").update({ description: "hacked" }).eq("id", id).select();
  check(!upd.data?.length, "B cannot update A's entry");
  await B.c.from("food_entries").delete().eq("id", id);
  const still = await A.c.from("food_entries").select("description").eq("id", id).single();
  check(still.data?.description === "RLS check (safe to delete)", "A's entry is intact after B's attempts");
  const forged = await B.c.from("food_entries").insert({ user_id: A.id, consumed_on: "2000-01-01", meal: "Snack", description: "forged", calories: 1, source: "rls-check" });
  check(!!forged.error, "B cannot insert a row owned by A");
  const led = await B.c.from("chat_requests").select("*").eq("user_id", A.id);
  check(!led.error && led.data.length === 0, "B cannot read A's chat_requests");

  // --- Coach conversations (tables from 20261202010000_recomp_coach_conversations.sql) ---
  const conv = await A.c.from("chat_conversations").insert({ id: convId, user_id: A.id, title: "RLS check (safe to delete)" });
  check(!conv.error, "A can create a conversation");
  const msg = await A.c.from("chat_messages").insert({ conversation_id: convId, user_id: A.id, role: "user", content: "secret" });
  check(!msg.error, "A can add a message to it");
  const rc = await B.c.from("chat_conversations").select("*").eq("id", convId);
  check(!rc.error && rc.data.length === 0, "B cannot read A's conversation");
  const rm = await B.c.from("chat_messages").select("*").eq("conversation_id", convId);
  check(!rm.error && rm.data.length === 0, "B cannot read A's messages");
  const injectA = await B.c.from("chat_messages").insert({ conversation_id: convId, user_id: A.id, role: "user", content: "forged as A" });
  check(!!injectA.error, "B cannot add a message as A");
  const injectB = await B.c.from("chat_messages").insert({ conversation_id: convId, user_id: B.id, role: "user", content: "into A's thread" });
  check(!!injectB.error, "B cannot attach their own message to A's conversation");
  const updM = await A.c.from("chat_messages").update({ content: "edited" }).eq("conversation_id", convId).select();
  check(!!updM.error || !updM.data?.length, "messages are append-only (no update)");
  await B.c.from("chat_conversations").delete().eq("id", convId);
  const stillC = await A.c.from("chat_messages").select("id").eq("conversation_id", convId);
  check(stillC.data?.length === 1, "A's conversation survives B's delete attempt");
  const profile = await A.c.from("coach_profiles").upsert({ user_id: A.id, goal: "rls check" }, { onConflict: "user_id" });
  check(!profile.error, "A can save a coaching profile");
  const rp = await B.c.from("coach_profiles").select("*").eq("user_id", A.id);
  check(!rp.error && rp.data.length === 0, "B cannot read A's coaching profile");

  // --- Little Bowls / Little Plops (table from 20261224000000_app_documents.sql) ---
  const doc = { user_id: A.id, app: "little_plops", id: docId, data: { k: "rls-check" } };
  const d1 = await A.c.from("app_documents").insert(doc);
  check(!d1.error, "A can save an app document");
  const d2 = await B.c.from("app_documents").select("*").eq("id", docId);
  check(!d2.error && d2.data.length === 0, "B cannot read A's app document");
  const d3 = await B.c.from("app_documents").insert({ ...doc, id: docId + "-forged" });
  check(!!d3.error, "B cannot insert an app document owned by A");
  const d5 = await B.c.from("app_documents").insert({ ...doc, user_id: B.id });
  check(!!d5.error, "B (not in app_access) cannot save app documents at all");
  const d6 = await B.c.from("app_access").insert({ user_id: B.id });
  check(!!d6.error, "B cannot add themselves to app_access");
  await B.c.from("app_documents").delete().eq("id", docId);
  const d4 = await A.c.from("app_documents").select("id").eq("id", docId);
  check(d4.data?.length === 1, "A's app document survives B's delete attempt");
  const anon = createClient(URL, KEY, { auth: { persistSession: false } });
  const anonRead = await anon.from("chat_messages").select("*");
  check(!!anonRead.error || anonRead.data.length === 0, "signed-out users read nothing from chat_messages");
  // Clearing history: deleting the conversation cascades to its messages.
  const clear = await A.c.from("chat_conversations").delete().eq("user_id", A.id).eq("id", convId);
  const gone = await A.c.from("chat_messages").select("id").eq("conversation_id", convId);
  check(!clear.error && gone.data?.length === 0, "A can delete a conversation and its messages go with it");
} finally {
  await A.c.from("app_documents").delete().eq("id", docId).eq("user_id", A.id);
  await A.c.from("chat_conversations").delete().eq("id", convId).eq("user_id", A.id);
  await A.c.from("coach_profiles").delete().eq("user_id", A.id).eq("goal", "rls check");
  await A.c.from("food_entries").delete().eq("id", id).eq("user_id", A.id);
}
process.exit(fails.length ? 1 : 0);
