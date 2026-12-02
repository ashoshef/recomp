// Live check that RLS isolates users. Needs two real, confirmed test accounts:
//   TEST_A_EMAIL TEST_A_PASSWORD TEST_B_EMAIL TEST_B_PASSWORD   (node scripts/rls-check.mjs)
// It inserts ONE labelled row as user A and deletes only that row at the end.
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
} finally {
  await A.c.from("food_entries").delete().eq("id", id).eq("user_id", A.id);
}
process.exit(fails.length ? 1 : 0);
