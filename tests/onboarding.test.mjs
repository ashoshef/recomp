import test from "node:test";
import assert from "node:assert/strict";
import { handleChat, buildInstructions, todayInNY } from "../netlify/functions/chat.mjs";
import { estimateEnergy } from "../netlify/functions/lib/tdee.mjs";
import { makeDb, makeOpenAI, call, say, req } from "./fakes.mjs";

const A = "user-a", B = "user-b";
const CONV = "11111111-1111-4111-8111-111111111111";
const T = { calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 };
function setup(steps) {
  const db = makeDb();
  db.users["tok-a"] = A; db.users["tok-b"] = B;
  const openai = makeOpenAI(steps);
  return { db, openai, deps: { openai, model: "gpt-6-luna", createSupabase: (t) => db.client(t) } };
}
const body = (message, id = "req-00000001", extra = {}) => ({ message, request_id: id, conversation_id: CONV, ...extra });
const person = { height_in: 66, weight_lb: 160, sex_at_birth: "female", age_years: 30, activity_level: "moderate", goal_type: "recomp", goal_notes: "lose fat and keep my muscle" };

/* ---------- the estimate itself ---------- */

test("tdee: Mifflin-St Jeor numbers for a known example", () => {
  const e = estimateEnergy(person);
  assert.equal(e.ok, true);
  assert.equal(e.bmr, 1462);          // 10*72.575 + 6.25*167.64 - 5*30 - 161 = 1462.5 before rounding
  assert.equal(e.tdee, 2267);         // x 1.55
  assert.equal(e.calories, 2040);     // recomp: -10%
  assert.equal(e.protein_g, 160);     // ~1 g per lb
  const kcal = e.calories, macros = e.protein_g * 4 + e.carbs_g * 4 + e.fat_g * 9;
  assert.ok(Math.abs(kcal - macros) < 120, `macros (${macros}) should land near the calories (${kcal})`);
});

test("tdee: sex assigned at birth changes the result; unspecified sits in between", () => {
  const f = estimateEnergy({ ...person, sex_at_birth: "female" }).bmr;
  const m = estimateEnergy({ ...person, sex_at_birth: "male" }).bmr;
  const u = estimateEnergy({ ...person, sex_at_birth: "unspecified" }).bmr;
  assert.ok(m - f === 166 || m - f === 167);
  assert.ok(f < u && u < m);
});

test("tdee: under 18 gets no numbers at all", () => {
  const e = estimateEnergy({ ...person, age_years: 16 });
  assert.equal(e.ok, false);
  assert.equal(e.minor, true);
  assert.equal(e.calories, undefined);
});

test("tdee: a cut never goes below the safety floor, and never above maintenance", () => {
  const small = estimateEnergy({ height_in: 60, weight_lb: 110, sex_at_birth: "female", age_years: 40, activity_level: "sedentary", goal_type: "lose_fat" });
  assert.equal(small.calories, 1200);
  assert.equal(small.floor_applied, true);
  const tiny = estimateEnergy({ height_in: 48, weight_lb: 70, sex_at_birth: "female", age_years: 90, activity_level: "sedentary", goal_type: "lose_fat" });
  assert.ok(tiny.calories <= tiny.tdee, "a 'cut' must not exceed maintenance");
});

test("tdee: implausible or invalid inputs are rejected with a helpful message", () => {
  assert.equal(estimateEnergy({ ...person, height_in: 5.5 }).ok, false);      // feet typed as inches
  assert.equal(estimateEnergy({ ...person, weight_lb: 12 }).ok, false);
  assert.equal(estimateEnergy({ ...person, activity_level: "couch" }).ok, false);
  assert.equal(estimateEnergy({ ...person, goal_type: "get_huge_fast" }).ok, false);
});

/* ---------- the coach flow ---------- */

test("intro: a brand-new user gets the intro rules; an onboarded user does not; the client flag forces it", async () => {
  const fresh = setup([[say("hi")]]);
  await handleChat(req(body("hello")), fresh.deps);
  assert.match(fresh.openai.calls[0].instructions, /FIRST-TIME INTRO/);

  const done = setup([[say("hi")]]);
  done.db.tables.coach_profiles.push({ user_id: A, onboarded_at: new Date().toISOString() });
  await handleChat(req(body("hello")), done.deps);
  assert.doesNotMatch(done.openai.calls[0].instructions, /FIRST-TIME INTRO/);

  const redo = setup([[say("hi")]]);
  redo.db.tables.coach_profiles.push({ user_id: A, onboarded_at: new Date().toISOString() });
  await handleChat(req(body("hello", "req-00000002", { onboarding: true })), redo.deps);
  assert.match(redo.openai.calls[0].instructions, /FIRST-TIME INTRO/);
});

test("intro: buildInstructions includes the medical-safety guardrails for everyone", () => {
  const s = buildInstructions(T, "2026-12-16", "CTX");
  assert.match(s, /not medical advice/i);
  assert.match(s, /1,200/);
  assert.match(s, /pregnan/i);
  assert.match(s, /disordered eating/i);
  assert.match(s, /Don't call them Ash/);
  assert.doesNotMatch(s, /FIRST-TIME INTRO/);
  assert.match(buildInstructions(T, "2026-12-16", "CTX", { intro: true }), /call save_body_profile exactly once/);
});

test("save_body_profile: saves the profile, marks onboarding done, seeds weight, and reports server-side numbers", async () => {
  const { db, deps, openai } = setup([[call("save_body_profile", person)], [say("Here's your estimate")]]);
  db.tables.recomp_settings.push({ user_id: A, body_weight_lb: 175 });
  const res = await handleChat(req(body("66 inches, 160 lb, 30, female, lifting 4x a week, lose fat")), deps);
  const out = await res.json();
  assert.equal(out.profile_saved, true);
  assert.equal(out.mutated, true);

  const row = db.tables.coach_profiles.find((r) => r.user_id === A);
  assert.equal(row.tdee_estimate, 2267);
  assert.equal(row.sex_at_birth, "female");
  assert.ok(row.onboarded_at);
  assert.equal(row.goal, "lose fat and keep my muscle");
  assert.equal(db.tables.recomp_settings[0].body_weight_lb, 160);
  assert.equal(db.tables.weight_entries[0].user_id, A);
  assert.equal(db.tables.weight_entries[0].measured_on, todayInNY());
  // The model got the verified estimate, plus the instruction to ask before applying targets.
  const toolOut = JSON.parse(openai.calls[1].input.at(-1).output);
  assert.equal(toolOut.verified, true);
  assert.equal(toolOut.estimate.tdee, 2267);
  assert.match(toolOut.instructions, /ASK whether/);
  // Saving a profile must not change targets by itself.
  assert.equal(db.tables.recomp_settings[0].calorie_target, undefined);
});

test("save_body_profile: a minor ends the intro without storing body stats or giving targets", async () => {
  const { db, deps, openai } = setup([[call("save_body_profile", { ...person, age_years: 16 })], [say("Let's chat habits")]]);
  await handleChat(req(body("I'm 16")), deps);
  const toolOut = JSON.parse(openai.calls[1].input.at(-1).output);
  assert.equal(toolOut.ok, false);
  assert.match(toolOut.error, /Under 18/);
  const row = db.tables.coach_profiles.find((r) => r.user_id === A);
  assert.ok(row.onboarded_at);
  assert.equal(row.height_in, undefined);
  assert.equal(row.tdee_estimate, undefined);
  assert.equal(db.tables.weight_entries.length, 0);
});

test("save_body_profile: bad input is reported as NOT saved", async () => {
  const { db, deps, openai } = setup([[call("save_body_profile", { ...person, height_in: 5.5 })], [say("That height looks off")]]);
  await handleChat(req(body("5.5")), deps);
  assert.equal(JSON.parse(openai.calls[1].input.at(-1).output).ok, false);
  assert.equal(db.tables.coach_profiles.find((r) => r.height_in), undefined);
});

test("set_daily_targets: requires the user's confirmation, enforces a calorie floor, then saves and verifies", async () => {
  const ok = { confirmed_by_user: true, calories: 2040, protein_g: 160, carbs_g: 205, fat_g: 60 };
  const { db, deps, openai } = setup([
    [call("set_daily_targets", { ...ok, confirmed_by_user: false })], [say("Want me to set these?")],
    [call("set_daily_targets", { ...ok, calories: 900 })], [say("That's too low")],
    [call("set_daily_targets", ok)], [say("Done")],
  ]);
  db.tables.recomp_settings.push({ user_id: A, calorie_target: 2250, protein_target_g: 150, carbs_target_g: 255, fat_target_g: 70 });

  await handleChat(req(body("maybe", "req-00000001")), deps);
  assert.equal(JSON.parse(openai.calls[1].input.at(-1).output).ok, false);
  assert.equal(db.tables.recomp_settings[0].calorie_target, 2250);

  await handleChat(req(body("set it to 900", "req-00000002")), deps);
  assert.match(JSON.parse(openai.calls[3].input.at(-1).output).error, /1200/);
  assert.equal(db.tables.recomp_settings[0].calorie_target, 2250);

  const res = await handleChat(req(body("yes, set them", "req-00000003")), deps);
  const out = await res.json();
  assert.equal(out.settings_changed, true);
  assert.equal(db.tables.recomp_settings[0].calorie_target, 2040);
  assert.equal(db.tables.recomp_settings[0].protein_target_g, 160);
  assert.equal(JSON.parse(openai.calls[5].input.at(-1).output).verified, true);
});

test("privacy: onboarding writes only ever touch the authenticated user's rows", async () => {
  const { db, deps } = setup([[call("save_body_profile", person)], [say("ok")]]);
  db.tables.recomp_settings.push({ user_id: B, body_weight_lb: 200 }, { user_id: A, body_weight_lb: 175 });
  await handleChat(req(body("go")), deps);
  assert.equal(db.tables.recomp_settings.find((r) => r.user_id === B).body_weight_lb, 200);
  assert.equal(db.tables.coach_profiles.filter((r) => r.user_id === B).length, 0);
  for (const s of db.log.filter((l) => ["coach_profiles", "recomp_settings", "weight_entries"].includes(l.table) && l.op !== "insert")) {
    assert.ok(s.filters.some(([c, v]) => c === "user_id" && v === A), `${s.table} ${s.op} must filter by user_id`);
  }
});
