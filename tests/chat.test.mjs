import test from "node:test";
import assert from "node:assert/strict";
import { handleChat, todayInNY, buildInstructions } from "../netlify/functions/chat.mjs";
import { makeDb, makeOpenAI, call, say, req } from "./fakes.mjs";

const A = "user-a", B = "user-b";
function setup(steps) {
  const db = makeDb();
  db.users["tok-a"] = A; db.users["tok-b"] = B;
  const openai = makeOpenAI(steps);
  const deps = { openai, model: "gpt-6-luna", createSupabase: (t) => db.client(t) };
  return { db, openai, deps };
}
const body = (message, id = "req-00000001") => ({ message, request_id: id });
const chicken = { date: null, meal: "Lunch", description: "6 oz grilled chicken", calories: 280, protein_g: 52, carbs_g: 0, fat_g: 6 };

test("1. normal food logging saves for the authenticated user and verifies from the DB", async () => {
  const { db, deps, openai } = setup([[call("log_food_entry", chicken)], [say("Logged. TL;DR: ...")]]);
  const res = await handleChat(req(body("6oz grilled chicken for lunch")), deps);
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.equal(out.mutated, true);
  assert.equal(db.tables.food_entries.length, 1);
  const row = db.tables.food_entries[0];
  assert.equal(row.user_id, A);
  assert.equal(row.consumed_on, todayInNY());
  assert.equal(row.source, "chat");
  // the tool result the model saw came from a DB re-read and says verified
  const toolOut = JSON.parse(openai.calls[1].input.at(-1).output);
  assert.equal(toolOut.verified, true);
  assert.equal(toolOut.day.totals.protein_g, 52);
});

test("1b. invalid macros are rejected and never saved", async () => {
  const bad = { ...chicken, protein_g: -5 };
  const { db, deps, openai } = setup([[call("log_food_entry", bad)], [say("Sorry, that failed.")]]);
  const out = await (await handleChat(req(body("x")), deps)).json();
  assert.equal(db.tables.food_entries.length, 0);
  assert.equal(out.mutated, false);
  assert.equal(JSON.parse(openai.calls[1].input.at(-1).output).ok, false);
});

test("2. daily totals are computed from DB rows", async () => {
  const { db, deps, openai } = setup([[call("get_daily_totals", {})], [say("You're at 400 kcal.")]]);
  const d = todayInNY();
  db.tables.food_entries.push(
    { id: "x1", user_id: A, consumed_on: d, meal: "Breakfast", description: "eggs", calories: 150, protein_g: 12, carbs_g: 1, fat_g: 10, created_at: "1" },
    { id: "x2", user_id: A, consumed_on: d, meal: "Lunch", description: "rice", calories: 250, protein_g: 5, carbs_g: 55, fat_g: 1, created_at: "2" },
    { id: "x3", user_id: B, consumed_on: d, meal: "Lunch", description: "other user", calories: 999, protein_g: 99, carbs_g: 9, fat_g: 9, created_at: "3" },
  );
  await handleChat(req(body("how am I doing?")), deps);
  const t = JSON.parse(openai.calls[1].input.at(-1).output);
  assert.deepEqual(t.totals, { calories: 400, protein_g: 17, carbs_g: 56, fat_g: 11 });
  assert.equal(t.remaining.calories, 1850);
  assert.equal(t.entries.length, 2);
});

test("3. a correction updates the original row without inserting a duplicate", async () => {
  const { db, deps } = setup([
    [call("log_food_entry", chicken)], [say("ok")],
    (p) => [call("update_food_entry", { entry_id: db.tables.food_entries[0].id, meal: null, description: null, calories: 420, protein_g: 78, carbs_g: null, fat_g: null, date: null })],
    [say("Corrected.")],
  ]);
  await handleChat(req(body("chicken", "req-00000001")), deps);
  const res = await handleChat(req(body("actually it was 9 oz", "req-00000002")), deps);
  assert.equal((await res.json()).mutated, true);
  assert.equal(db.tables.food_entries.length, 1);
  assert.equal(db.tables.food_entries[0].calories, 420);
  assert.equal(db.tables.food_entries[0].protein_g, 78);
  assert.equal(db.tables.food_entries[0].carbs_g, 0);
  assert.ok(db.tables.food_entries[0].updated_at);
});

test("4. ambiguous portion: prompt demands clarification and nothing is saved when the model asks", async () => {
  const { db, deps, openai } = setup([[say("How big was the bowl — about 1 cup or 2 cups?")]]);
  const out = await (await handleChat(req(body("I had a bowl of pasta")), deps)).json();
  assert.equal(out.mutated, false);
  assert.equal(db.tables.food_entries.length, 0);
  assert.match(openai.calls[0].instructions, /ambiguous.*ONE concise clarification/s);
  // NOTE: whether the live model actually asks is verified manually (see README).
});

test("5. unauthenticated or invalid-token requests are rejected before any model/DB work", async () => {
  const { db, deps, openai } = setup([[say("should not run")]]);
  assert.equal((await handleChat(req(body("hi"), null), deps)).status, 401);
  assert.equal((await handleChat(req(body("hi"), "forged"), deps)).status, 401);
  assert.equal((await handleChat(new Request("https://x.test", { method: "GET" }), deps)).status, 405);
  assert.equal(openai.calls.length, 0);
  assert.equal(db.log.filter((l) => l.table !== undefined).length, 0);
});

test("6. users cannot read or modify each other's records (app-level scoping; fake DB has no RLS)", async () => {
  const { db, deps, openai } = setup([
    (p) => [call("update_food_entry", { entry_id: "bobs", meal: null, description: "hacked", calories: 1, protein_g: null, carbs_g: null, fat_g: null, date: null }),
      call("list_food_entries", { date: todayInNY() })],
    [say("done")],
  ]);
  db.tables.food_entries.push({ id: "bobs", user_id: B, consumed_on: todayInNY(), meal: "Lunch", description: "bob's lunch", calories: 500, protein_g: 40, carbs_g: 50, fat_g: 10, created_at: "1" });
  // user A also tries to smuggle a user_id inside args — the schema has none and it is ignored
  await handleChat(req(body("edit it")), deps);
  assert.equal(db.tables.food_entries[0].description, "bob's lunch");
  assert.equal(db.tables.food_entries[0].calories, 500);
  const outs = openai.calls[1].input.filter((i) => i.type === "function_call_output").map((i) => JSON.parse(i.output));
  assert.equal(outs[0].ok, false);
  assert.equal(outs[1].entries.length, 0);
  // every statement touching food_entries carried a user_id filter equal to the token's user
  for (const l of db.log.filter((l) => l.table === "food_entries")) {
    assert.ok(l.filters.some(([c, v]) => c === "user_id" && v === A) || l.op === "insert", `unscoped ${l.op}`);
  }
});

test("idempotency: the same request_id replays the stored answer and never double-logs", async () => {
  const { db, deps, openai } = setup([[call("log_food_entry", chicken)], [say("Logged.")]]);
  const r1 = await (await handleChat(req(body("chicken")), deps)).json();
  const res2 = await handleChat(req(body("chicken")), deps);
  assert.equal(res2.headers.get("x-idempotent-replay"), "true");
  assert.deepEqual(await res2.json(), r1);
  assert.equal(db.tables.food_entries.length, 1);
  assert.equal(openai.calls.length, 2);
});

test("idempotency: a re-run after a failure (same request_id, same args) does not duplicate the entry", async () => {
  const { db, deps } = setup([
    [call("log_food_entry", chicken)], () => { throw new Error("openai down"); }, // first attempt dies after saving
    [call("log_food_entry", chicken)], [say("Logged.")],                         // retry
  ]);
  assert.equal((await handleChat(req(body("chicken")), deps)).status, 502);
  assert.equal(db.tables.food_entries.length, 1);
  const res = await handleChat(req(body("chicken")), deps);
  assert.equal(res.status, 200);
  assert.equal(db.tables.food_entries.length, 1);
});

test("two genuinely identical items in one request are both kept", async () => {
  const { db, deps } = setup([[call("log_food_entry", chicken), call("log_food_entry", chicken)], [say("two logged")]]);
  await handleChat(req(body("two chicken")), deps);
  assert.equal(db.tables.food_entries.length, 2);
});

test("errors never leak credentials", async () => {
  const { deps } = setup([() => { throw Object.assign(new Error("Incorrect API key sk-secret"), { status: 401 }); }]);
  const res = await handleChat(req(body("hi")), deps);
  assert.ok(!(await res.text()).includes("sk-secret"));
});

test("instructions carry targets and date", () => {
  const s = buildInstructions({ calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 }, "2026-12-02");
  assert.match(s, /2250 calories, 150g protein, 255g carbohydrates, 70g fat/);
  assert.match(s, /2026-12-02/);
});

test("idempotency: retry with CHANGED AI args resolves to the original entry (key is request id + action id)", async () => {
  const changed = { ...chicken, description: "grilled chicken breast, 6oz", calories: 300, protein_g: 55 };
  const { db, deps } = setup([
    [call("log_food_entry", chicken)], () => { throw new Error("timeout"); },
    [call("log_food_entry", changed)], [say("Logged.")],
  ]);
  await handleChat(req(body("chicken")), deps);
  const res = await handleChat(req(body("chicken")), deps);
  assert.equal(res.status, 200);
  assert.equal(db.tables.food_entries.length, 1);
  assert.equal(db.tables.food_entries[0].calories, 280); // original preserved, not overwritten or duplicated
  assert.equal(db.tables.food_entries[0].client_request_id, "req-00000001:log:1");
});

test("recovery: a request stuck in 'processing' past its lease is recovered; a fresh one returns 409", async () => {
  const { db, deps } = setup([[call("log_food_entry", chicken)], [say("Logged.")]]);
  const old = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  db.tables.chat_requests.push({ user_id: A, request_id: "req-00000001", status: "processing", locked_at: old, created_at: old });
  db.tables.food_entries.push({ id: "orig", user_id: A, consumed_on: todayInNY(), meal: "Lunch", description: "6 oz grilled chicken", calories: 280, protein_g: 52, carbs_g: 0, fat_g: 6, client_request_id: "req-00000001:log:1", created_at: "1" });
  const res = await handleChat(req(body("chicken")), deps);
  assert.equal(res.status, 200);
  assert.equal(db.tables.food_entries.length, 1);          // original entry reused
  assert.equal(db.tables.chat_requests[0].status, "done");

  const fresh = setup([[say("unused")]]);
  const now = new Date().toISOString();
  fresh.db.tables.chat_requests.push({ user_id: A, request_id: "req-00000002", status: "processing", locked_at: now, created_at: now });
  assert.equal((await handleChat(req(body("x", "req-00000002")), fresh.deps)).status, 409);
});

test("lease token: a timed-out process cannot overwrite the result written by the process that reclaimed the request", async () => {
  const { db, deps } = setup([
    () => { // while "process 1" is mid-run, "process 2" reclaims (new token) and completes
      Object.assign(db.tables.chat_requests[0], { lease_token: "other-token", status: "done", response: { reply: "NEWER", mutated: false, dates: [] } });
      return [say("OLDER")];
    },
  ]);
  const res = await handleChat(req(body("hi")), deps);
  assert.equal((await res.json()).reply, "NEWER");
  assert.equal(db.tables.chat_requests[0].response.reply, "NEWER");
});

test("reclaim installs a new lease token; failure expires the lease (no deletes) so a retry can reclaim immediately", async () => {
  const { db, deps } = setup([() => { throw new Error("boom"); }, [say("ok")]]);
  assert.equal((await handleChat(req(body("hi")), deps)).status, 502);
  const first = db.tables.chat_requests[0].lease_token;
  assert.equal(db.tables.chat_requests.length, 1);          // row kept, not deleted
  assert.equal(db.log.some((l) => l.table === "chat_requests" && l.op === "delete"), false);
  assert.equal((await handleChat(req(body("hi")), deps)).status, 200);
  assert.notEqual(db.tables.chat_requests[0].lease_token, first);
  assert.equal(db.tables.chat_requests[0].status, "done");
});
