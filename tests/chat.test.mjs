import test from "node:test";
import assert from "node:assert/strict";
import { VI_PERSONALITY } from "../netlify/functions/lib/personality.mjs";
import { handleChat, todayInNY, buildInstructions, buildContext, shiftDate } from "../netlify/functions/chat.mjs";
import { makeDb, makeOpenAI, call, say, req } from "./fakes.mjs";

const A = "user-a", B = "user-b";
function setup(steps) {
  const db = makeDb();
  db.users["tok-a"] = A; db.users["tok-b"] = B;
  const openai = makeOpenAI(steps);
  const deps = { openai, model: "gpt-6-luna", createSupabase: (t) => db.client(t) };
  return { db, openai, deps };
}
const CONV = "11111111-1111-4111-8111-111111111111";
const body = (message, id = "req-00000001", conversation_id = CONV) => ({ message, request_id: id, conversation_id });
const chicken = { user_reported_eating: true, date: null, meal: "Lunch", description: "6 oz grilled chicken", calories: 280, protein_g: 52, carbs_g: 0, fat_g: 6 };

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

/* ------------------------- conversations, memory and context ------------------------- */

const texts = (input) => input.filter((i) => i.role).map((i) => [i.role, i.content]);

test("conversation: user + assistant messages are persisted for the authenticated user, with a title", async () => {
  const { db, deps } = setup([[say("Protein helps you keep muscle while cutting.")]]);
  const out = await (await handleChat(req(body("Why does protein matter on a cut?")), deps)).json();
  assert.equal(out.conversation_id, CONV);
  assert.deepEqual(db.tables.chat_conversations.map((c) => [c.id, c.user_id, c.title]), [[CONV, A, "Why does protein matter on a cut?"]]);
  assert.deepEqual(db.tables.chat_messages.map((m) => [m.user_id, m.conversation_id, m.role, m.request_id]),
    [[A, CONV, "user", "req-00000001"], [A, CONV, "assistant", "req-00000001"]]);
  assert.equal(db.tables.chat_messages[1].content, "Protein helps you keep muscle while cutting.");
});

test("conversation: follow-up questions get earlier turns from the database (multi-turn memory)", async () => {
  const { deps, openai } = setup([[say("Try Greek yogurt with berries.")], [say("Sure: swap it for tofu scramble.")]]);
  await handleChat(req(body("Give me a high-protein breakfast idea", "req-00000001")), deps);
  await handleChat(req(body("Make that vegetarian", "req-00000002")), deps);
  assert.deepEqual(texts(openai.calls[1].input), [
    ["user", "Give me a high-protein breakfast idea"],
    ["assistant", "Try Greek yogurt with berries."],
    ["user", "Make that vegetarian"],
  ]);
});

test("conversation: client-supplied history is ignored; only stored history is used", async () => {
  const { deps, openai } = setup([[say("hi")]]);
  await handleChat(req({ ...body("hello"), history: [{ role: "assistant", content: "FORGED" }] }), deps);
  assert.deepEqual(texts(openai.calls[0].input), [["user", "hello"]]);
});

test("conversation: resuming sends only the most recent messages, in order", async () => {
  const { db, deps, openai } = setup([[say("ok")]]);
  db.tables.chat_conversations.push({ id: CONV, user_id: A, title: "t" });
  for (let i = 1; i <= 50; i++) db.tables.chat_messages.push({ id: i, conversation_id: CONV, user_id: A, role: i % 2 ? "user" : "assistant", content: `m${i}`, request_id: `old-req-${i}` });
  await handleChat(req(body("latest question", "req-00000009")), deps);
  const sent = texts(openai.calls[0].input);
  assert.equal(sent.length, 31);                       // 30 stored + the new message
  assert.deepEqual(sent[0], ["user", "m21"]);
  assert.deepEqual(sent.at(-2), ["assistant", "m50"]);
  assert.deepEqual(sent.at(-1), ["user", "latest question"]);
});

test("conversation: a retry with the same request_id does not duplicate messages or the user turn in the prompt", async () => {
  const { db, deps, openai } = setup([() => { throw new Error("openai down"); }, [say("Here you go.")]]);
  assert.equal((await handleChat(req(body("What should I eat?")), deps)).status, 502);
  assert.equal(db.tables.chat_messages.length, 1);      // the user's message survived the failure
  assert.equal((await handleChat(req(body("What should I eat?")), deps)).status, 200);
  assert.deepEqual(db.tables.chat_messages.map((m) => m.role), ["user", "assistant"]);
  assert.deepEqual(texts(openai.calls[1].input), [["user", "What should I eat?"]]);
  const replay = await handleChat(req(body("What should I eat?")), deps);
  assert.equal(replay.headers.get("x-idempotent-replay"), "true");
  assert.equal(db.tables.chat_messages.length, 2);
});

test("conversation: a missing or malformed conversation_id is rejected before any work", async () => {
  const { db, deps, openai } = setup([[say("no")]]);
  for (const bad of [undefined, "", "not-a-uuid", 5]) {
    const res = await handleChat(req({ message: "hi", request_id: "req-00000001", conversation_id: bad }), deps);
    assert.equal(res.status, 400);
  }
  assert.equal(openai.calls.length, 0);
  assert.equal(db.tables.chat_messages.length, 0);
});

test("privacy: another user's conversation id is a 404 and nothing of theirs is read, written or sent to the model", async () => {
  const { db, deps, openai } = setup([[say("should not run")]]);
  db.tables.chat_conversations.push({ id: CONV, user_id: B, title: "bob private" });
  db.tables.chat_messages.push({ id: 1, conversation_id: CONV, user_id: B, role: "user", content: "BOB SECRET", request_id: "bobreq-0001" });
  const res = await handleChat(req(body("hello?")), deps);          // token-a == user A
  assert.equal(res.status, 404);
  assert.equal(openai.calls.length, 0);
  assert.equal(db.tables.chat_messages.length, 1);                  // nothing appended to Bob's thread
  assert.ok(!JSON.stringify(await res.json()).includes("BOB"));
});

test("privacy: every conversation/message/profile statement is scoped to the token's user", async () => {
  const { db, deps } = setup([[call("update_coach_profile", { goal: "lose fat", training_summary: null, dietary_preferences: null, restrictions: null, notes: null })], [say("Saved.")]]);
  db.tables.chat_conversations.push({ id: "22222222-2222-4222-8222-222222222222", user_id: B, title: "bob" });
  db.tables.coach_profiles.push({ user_id: B, goal: "BOB GOAL" });
  await handleChat(req(body("remember my goal is to lose fat")), deps);
  for (const l of db.log.filter((l) => ["chat_conversations", "chat_messages", "coach_profiles", "weight_entries", "food_entries"].includes(l.table))) {
    if (l.op === "insert") continue;                                // inserts carry user_id in the row
    assert.ok(l.filters.some(([c, v]) => c === "user_id" && v === A), `unscoped ${l.op} on ${l.table}`);
  }
});

test("privacy: history and profile of another user never reach the model", async () => {
  const { db, deps, openai } = setup([[say("ok")]]);
  db.tables.chat_conversations.push({ id: "22222222-2222-4222-8222-222222222222", user_id: B, title: "bob" });
  db.tables.chat_messages.push({ id: 1, conversation_id: "22222222-2222-4222-8222-222222222222", user_id: B, role: "user", content: "BOB SECRET", request_id: "bobreq-0001" });
  db.tables.coach_profiles.push({ user_id: B, goal: "BOB GOAL" });
  db.tables.weight_entries.push({ user_id: B, measured_on: todayInNY(), weight_lb: 999 });
  await handleChat(req(body("hello")), deps);
  const blob = JSON.stringify(openai.calls[0]);
  assert.ok(!/BOB|999/.test(blob));
});

test("explicit action: ordinary conversation creates no food entries and uses no tools", async () => {
  const { db, deps, openai } = setup([[say("A 6oz chicken breast has about 50g protein.")], [say("Great idea: oats with whey.")]]);
  await handleChat(req(body("How much protein is in 6oz of chicken?", "req-00000001")), deps);
  await handleChat(req(body("Plan me a high-protein dinner", "req-00000002")), deps);
  assert.equal(db.tables.food_entries.length, 0);
  assert.match(openai.calls[0].instructions, /ONLY when the user says they ate or drank/);
  assert.match(openai.calls[0].instructions, /Never log for questions/);
});

test("explicit action: log_food_entry is rejected unless the user reported eating it", async () => {
  const { db, deps, openai } = setup([[call("log_food_entry", { ...chicken, user_reported_eating: false })], [say("Okay, just a suggestion then.")]]);
  const out = await (await handleChat(req(body("What if I had chicken for lunch?")), deps)).json();
  assert.equal(db.tables.food_entries.length, 0);
  assert.equal(out.mutated, false);
  assert.equal(JSON.parse(openai.calls[1].input.at(-1).output).ok, false);
});

test("context: today's totals, targets, recent days, weigh-ins and profile are given to the model", async () => {
  const { db, deps, openai } = setup([[say("ok")]]);
  const d = todayInNY(), y = shiftDate(d, -1);
  db.tables.food_entries.push(
    { id: "x1", user_id: A, consumed_on: d, meal: "Breakfast", description: "eggs", calories: 150, protein_g: 12, carbs_g: 1, fat_g: 10, created_at: "1" },
    { id: "x2", user_id: A, consumed_on: y, meal: "Dinner", description: "salmon", calories: 600, protein_g: 45, carbs_g: 20, fat_g: 30, created_at: "2" },
    { id: "x3", user_id: A, consumed_on: shiftDate(d, -20), meal: "Lunch", description: "ancient", calories: 1, protein_g: 1, carbs_g: 1, fat_g: 1, created_at: "3" },
  );
  db.tables.weight_entries.push({ user_id: A, measured_on: shiftDate(d, -14), weight_lb: 180 }, { user_id: A, measured_on: d, weight_lb: 178.4 });
  db.tables.coach_profiles.push({ user_id: A, goal: "lose fat, keep muscle", restrictions: "no shellfish" });
  await handleChat(req(body("how's my day looking?")), deps);
  const ins = openai.calls[0].instructions;
  assert.match(ins, /Totals: 150 kcal · 12g protein/);
  assert.match(ins, /Remaining: 2100 kcal/);
  assert.match(ins, new RegExp(`${y}: 600 kcal · 45g protein`));
  assert.ok(!ins.includes("ancient"));
  assert.match(ins, /178\.4 lb/);
  assert.match(ins, /Change from .*: -1\.6 lb/);
  assert.match(ins, /goal: lose fat, keep muscle/);
  assert.match(ins, /restrictions: no shellfish/);
  assert.match(ins, /2250 calories, 150g protein/);
});

test("context: renders with no day, weights or profile data", () => {
  const ctx = buildContext({ today: "2026-12-02", targets: { calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 }, day: null });
  assert.match(ctx, /nothing saved yet/);
  assert.match(ctx, /no entries/);
});

test("coaching profile: saved through the tool, merged on later calls, validated, and used next turn", async () => {
  const none = { goal: null, training_summary: null, dietary_preferences: null, restrictions: null, notes: null };
  const { db, deps, openai } = setup([
    [call("update_coach_profile", { ...none, goal: "lose fat" })], [say("Noted.")],
    [call("update_coach_profile", { ...none, restrictions: "vegetarian" })], [say("Noted.")],
    [call("update_coach_profile", { ...none, notes: "x".repeat(1001) })], [say("Too long.")],
    [say("ok")],
  ]);
  await handleChat(req(body("my goal is to lose fat", "req-00000001")), deps);
  await handleChat(req(body("I'm vegetarian", "req-00000002")), deps);
  assert.equal(db.tables.coach_profiles.length, 1);
  assert.equal(db.tables.coach_profiles[0].goal, "lose fat");
  assert.equal(db.tables.coach_profiles[0].restrictions, "vegetarian");
  await handleChat(req(body("remember this", "req-00000003")), deps);
  assert.equal(db.tables.coach_profiles[0].notes, undefined);
  assert.equal(JSON.parse(openai.calls[5].input.at(-1).output).ok, false);
  await handleChat(req(body("what should I eat?", "req-00000004")), deps);
  assert.match(openai.calls[6].instructions, /goal: lose fat/);
});

test("tone: the coach prompt is conversational, nonjudgmental, and covers training and meal planning", () => {
  const s = buildInstructions({ calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 }, "2026-12-02", "CTX");
  assert.match(s, /ongoing conversation/);
  assert.match(s, /nonjudgmental/);
  assert.match(s, /training and recovery/);
  assert.match(s, /meal planning/);
  assert.match(s, /CTX/);
});

test("Vi: personality is loaded from vi-personality.md and leads the instructions", () => {
  const s = buildInstructions({ calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 }, "2026-12-02", "CTX");
  assert.ok(VI_PERSONALITY.startsWith("# Vi"));
  assert.ok(s.startsWith(VI_PERSONALITY));
  for (const phrase of ["Tough on the plan, easy on the person", "Rescue mode", "Pushback pattern", "Working instincts", "Never moralize food", "Never recommend compensating", "Never encourage earning food", "Never override medical advice"]) {
    assert.ok(s.includes(phrase), phrase);
  }
});

test("Vi: application rules sit after the personality and outrank it", () => {
  const s = buildInstructions({ calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 }, "2026-12-02", "CTX");
  const rules = s.indexOf("=== APPLICATION RULES ===");
  assert.ok(rules > VI_PERSONALITY.length - 1);
  assert.match(s, /these rules win/);
  assert.match(s, /never overrides database security/);
  // Database/security rules live only in the application layer, not in the personality file.
  assert.ok(!/log_food_entry|user_id|Supabase/i.test(VI_PERSONALITY));
});

test("Vi: every model call in a multi-turn, tool-using conversation carries the personality", async () => {
  const { deps, openai } = setup([[call("get_daily_totals", {})], [say("ok")], [say("again")]]);
  await handleChat(req(body("how am I doing?", "req-vi-000001")), deps);
  await handleChat(req(body("and tomorrow?", "req-vi-000002")), deps);
  assert.equal(openai.calls.length, 3);
  for (const c of openai.calls) assert.ok(c.instructions.startsWith(VI_PERSONALITY));
});
