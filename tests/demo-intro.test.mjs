import test from "node:test";
import assert from "node:assert/strict";
import { createDemoBackend, demoCoachReply, DEMO_USER } from "../demo.js";
import { estimateEnergy } from "../tdee.js";

// The scripted reply has an artificial delay; run it with timers collapsed.
const origTimeout = global.setTimeout;
global.setTimeout = (fn) => origTimeout(fn, 0);
const row = (b, t) => b.store[t].find((r) => r.user_id === DEMO_USER.id);

test("demo: a blank demo starts un-onboarded; the sample demo starts onboarded", () => {
  assert.equal(row(createDemoBackend(), "coach_profiles"), undefined);
  assert.ok(row(createDemoBackend({ sample: true }), "coach_profiles").onboarded_at);
  assert.equal(createDemoBackend().store.food_entries.length, 0);
});

test("demo intro: one message with everything gives the same estimate as the server code", async () => {
  const b = createDemoBackend();
  const r = await demoCoachReply(b, "I'm 5'6, 160 lbs, 30, female, lift 4x a week and want to lose fat but keep my muscle");
  const want = estimateEnergy({ height_in: 66, weight_lb: 160, sex_at_birth: "female", age_years: 30, activity_level: "moderate", goal_type: "recomp" });
  assert.equal(r.profile_saved, true);
  assert.match(r.reply, new RegExp(want.tdee.toLocaleString().replace(",", ",")));
  assert.match(r.reply, /not medical advice/i);
  assert.ok(row(b, "coach_profiles").onboarded_at);
  assert.equal(row(b, "recomp_settings").calorie_target, 2250, "targets are NOT changed until the user says yes");

  const yes = await demoCoachReply(b, "yes please");
  assert.equal(yes.settings_changed, true);
  assert.equal(row(b, "recomp_settings").calorie_target, want.calories);
});

test("demo intro: answers can arrive piece by piece, and only missing things are asked", async () => {
  const b = createDemoBackend();
  assert.match((await demoCoachReply(b, "hi")).reply, /How tall/);
  assert.match((await demoCoachReply(b, "170 cm and 82 kg")).reply, /how old/i);
  assert.doesNotMatch((await demoCoachReply(b, "34")).reply, /how old are you/i);
  assert.match((await demoCoachReply(b, "male")).reply, /How active/);
  assert.match((await demoCoachReply(b, "desk job, barely exercise")).reply, /hoping to achieve/);
  const done = await demoCoachReply(b, "build muscle");
  assert.equal(done.profile_saved, true);
  assert.match(done.reply, /building muscle/);
});

test("demo intro: \"I'm\" is not read as a sex, and a decline is accepted", async () => {
  const b = createDemoBackend();
  const r = await demoCoachReply(b, "I'm 28, 5'10, 175 lb, rather not say, running 3-5 days, maintain");
  assert.equal(r.profile_saved, true);
  assert.equal(b.store.coach_profiles[0].sex_at_birth, "unspecified");
});

test("demo intro: under 18 gets no numbers", async () => {
  const b = createDemoBackend();
  const r = await demoCoachReply(b, "5'4 120 lb 16 yo female light activity lose weight");
  assert.doesNotMatch(r.reply, /kcal/);
  assert.match(r.reply, /Under 18/);
  assert.equal(b.store.coach_profiles[0].height_in, undefined);
});

test("demo intro: replaying from the account menu resets the profile", async () => {
  const b = createDemoBackend({ sample: true });
  assert.ok(row(b, "coach_profiles"));
  b.resetIntro();
  assert.equal(row(b, "coach_profiles"), undefined);
  assert.match((await demoCoachReply(b, "hello")).reply, /How tall/);
});
