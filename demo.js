/* Demo mode: an in-memory stand-in for the slice of the Supabase client the app uses.
 * Nothing here touches the network or the real database. Data is seeded relative to
 * today, lives in memory only, and resets on refresh. */

import { estimateEnergy } from "./tdee.js";

export const DEMO_USER = { id: "demo-user", email: "demo@wellfed.app" };

/* ---------- seed data ---------- */
function localDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return localDate(d); };

// Small deterministic PRNG so the demo looks the same every visit.
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// [description, kcal, protein, carbs, fat]
const FOODS = {
  Breakfast: [
    ["Greek yogurt with berries and granola", 290, 24, 34, 6],
    ["Scrambled eggs (3) with sourdough toast", 420, 25, 28, 22],
    ["Protein oats with banana", 410, 32, 58, 8],
    ["Cottage cheese with peaches", 240, 26, 24, 4],
  ],
  Lunch: [
    ["Chicken burrito bowl", 680, 48, 72, 18],
    ["Turkey and avocado wrap", 520, 38, 44, 20],
    ["Tuna salad sandwich", 480, 36, 40, 18],
    ["Chicken Caesar salad", 450, 40, 18, 24],
  ],
  Dinner: [
    ["Salmon, rice and broccoli", 650, 45, 58, 26],
    ["Steak, roasted potatoes and green beans", 720, 52, 55, 30],
    ["Turkey chili with beans", 540, 46, 50, 16],
    ["Chicken stir-fry over rice", 610, 48, 66, 15],
  ],
  Snack: [
    ["Whey protein shake", 160, 30, 6, 2],
    ["Apple with peanut butter", 230, 7, 28, 12],
    ["Handful of almonds", 170, 6, 6, 15],
    ["Beef jerky", 110, 20, 4, 2],
  ],
};
const CHEAT = ["Pepperoni pizza night (3 slices)", 900, 36, 100, 36];

function seed(sample) {
  const rnd = mulberry32(20261216);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const food_entries = [];
  let id = 1;
  const add = (day, meal, [description, c, p, cb, f], scale = 1, source = "dashboard", minute = 0) => {
    const s = scale;
    food_entries.push({
      id: id++, user_id: DEMO_USER.id, consumed_on: day, meal, description,
      calories: Math.round(c * s), protein_g: Math.round(p * s * 10) / 10,
      carbs_g: Math.round(cb * s * 10) / 10, fat_g: Math.round(f * s * 10) / 10,
      source, created_at: new Date(new Date(`${day}T08:00:00`).getTime() + minute * 60000).toISOString(),
    });
  };
  for (let n = 30; n >= 1; n--) {
    const day = daysAgo(n);
    const scale = () => 0.9 + rnd() * 0.25;
    add(day, "Breakfast", pick(FOODS.Breakfast), scale(), "dashboard", 0);
    add(day, "Lunch", pick(FOODS.Lunch), scale(), "dashboard", 240);
    if (rnd() < 0.12) add(day, "Dinner", CHEAT, 1, "dashboard", 600);
    else add(day, "Dinner", pick(FOODS.Dinner), scale(), rnd() < 0.3 ? "coach" : "dashboard", 600);
    const snacks = rnd() < 0.25 ? 0 : rnd() < 0.5 ? 1 : 2;
    for (let i = 0; i < snacks; i++) add(day, "Snack", pick(FOODS.Snack), 1, "dashboard", 120 + i * 300);
  }
  // Today: a realistic mid-day snapshot.
  const t = daysAgo(0);
  add(t, "Breakfast", FOODS.Breakfast[2], 1, "dashboard", 0);
  add(t, "Lunch", FOODS.Lunch[0], 1, "coach", 240);
  add(t, "Snack", FOODS.Snack[0], 1, "dashboard", 360);

  const weight_entries = [];
  let wid = 1;
  for (let n = 37; n >= 1; n--) {
    if (rnd() < 0.22) continue;                         // skipped weigh-ins look real
    const trend = 177.4 - (37 - n) * 0.115;             // slow cut / recomp drift
    const noise = (rnd() - 0.5) * 1.6;
    weight_entries.push({
      id: wid++, user_id: DEMO_USER.id, measured_on: daysAgo(n),
      weight_lb: Math.round((trend + noise) * 10) / 10, updated_at: new Date().toISOString(),
    });
  }
  const recomp_settings = [{
    user_id: DEMO_USER.id, calorie_target: 2250, protein_target_g: 150,
    carbs_target_g: 255, fat_target_g: 70, body_weight_lb: 173.2,
  }];
  // Blank demo: no profile yet, so the first-login intro plays like it does for a new tester.
  // Sample demo (/?demo=sample) is pre-onboarded so it opens straight onto the data.
  const coach_profiles = sample ? [{ user_id: DEMO_USER.id, onboarded_at: new Date().toISOString() }] : [];
  // Blank by default: visitors start with an empty log and add their own. Sample data is opt-in (/?demo=sample).
  if (!sample) { food_entries.length = 0; weight_entries.length = 0; id = 1; wid = 1; }
  return { food_entries, weight_entries, recomp_settings, coach_profiles, nextId: { food_entries: id, weight_entries: wid } };
}

/* ---------- query builder (just what app.js and chat.js call) ---------- */
class Query {
  constructor(store, table) { this.store = store; this.table = table; this.filters = []; this.orders = []; }
  select() { if (this.op) this.returning = true; else this.op = "select"; return this; }
  insert(p) { this.op = "insert"; this.payload = p; return this; }
  update(p) { this.op = "update"; this.payload = p; return this; }
  delete() { this.op = "delete"; return this; }
  upsert(p, opts = {}) { this.op = "upsert"; this.payload = p; this.conflict = (opts.onConflict || "").split(",").filter(Boolean); return this; }
  eq(c, v) { this.filters.push((r) => String(r[c]) === String(v)); return this; }
  gte(c, v) { this.filters.push((r) => r[c] >= v); return this; }
  lte(c, v) { this.filters.push((r) => r[c] <= v); return this; }
  order(c, { ascending = true } = {}) { this.orders.push([c, ascending ? 1 : -1]); return this; }
  limit(n) { this.max = n; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }

  run() {
    const rows = (this.store[this.table] ||= []);
    const match = (r) => this.filters.every((f) => f(r));
    const hasId = this.table in this.store.nextId;
    let out = [];
    if (this.op === "select") {
      out = rows.filter(match);
      if (this.orders.length) out.sort((a, b) => { for (const [c, d] of this.orders) { if (a[c] < b[c]) return -d; if (a[c] > b[c]) return d; } return 0; });
      if (this.max) out = out.slice(0, this.max);
    } else if (this.op === "insert") {
      for (const p of [].concat(this.payload)) {
        const row = { created_at: new Date().toISOString(), ...p };
        if (hasId) row.id = this.store.nextId[this.table]++;
        rows.push(row); out.push(row);
      }
    } else if (this.op === "update") {
      out = rows.filter(match);
      out.forEach((r) => Object.assign(r, this.payload));
    } else if (this.op === "delete") {
      out = rows.filter(match);
      this.store[this.table] = rows.filter((r) => !match(r));
    } else if (this.op === "upsert") {
      for (const p of [].concat(this.payload)) {
        let row = rows.find((r) => this.conflict.every((c) => String(r[c]) === String(p[c])));
        if (row) Object.assign(row, p);
        else { row = { ...p }; if (hasId) row.id = this.store.nextId[this.table]++; rows.push(row); }
        out.push(row);
      }
    }
    const clone = (v) => JSON.parse(JSON.stringify(v));
    const wantsData = this.op === "select" || this.returning;
    if (!wantsData) return { data: null, error: null };
    if (this.mode === "single") return out.length === 1 ? { data: clone(out[0]), error: null } : { data: null, error: { message: "Row not found" } };
    if (this.mode === "maybe") return { data: out[0] ? clone(out[0]) : null, error: null };
    return { data: clone(out), error: null };
  }
}

export function createDemoBackend({ sample = false } = {}) {
  const store = seed(sample);
  const user = { ...DEMO_USER };
  return {
    store,
    introState: { data: {}, asked: null, pending: null },
    // "Set up my profile" from the account menu: forget the demo profile so the intro can run again.
    resetIntro() { store.coach_profiles.length = 0; this.introState = { data: {}, asked: null, pending: null }; },
    from: (table) => new Query(store, table),
    auth: {
      getSession: async () => ({ data: { session: { user, access_token: "demo" } }, error: null }),
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  };
}

/* ---------- canned coach (no server, no OpenAI) ---------- */
export async function demoCoachReply(backend, text) {
  await new Promise((r) => setTimeout(r, 700 + Math.random() * 500));   // feel like a real round trip
  const onboarded = backend.store.coach_profiles.some((p) => p.user_id === DEMO_USER.id && p.onboarded_at);
  if (!onboarded || backend.introState.pending) return introReply(backend, text);
  const s = backend.store.recomp_settings[0];
  const day = daysAgo(0);
  const mine = backend.store.food_entries.filter((e) => e.consumed_on === day);
  const sum = (k) => Math.round(mine.reduce((a, e) => a + Number(e[k] || 0), 0));
  const note = "\n\nDemo mode: replies are scripted. The real coach answers anything.";

  if (/\begg/i.test(text)) {
    const [description, calories, protein_g, carbs_g, fat_g] = ["2 eggs and toast", 280, 17, 22, 13];
    await backend.from("food_entries").insert({
      user_id: DEMO_USER.id, consumed_on: day, meal: "Breakfast", description, calories, protein_g, carbs_g, fat_g, source: "coach",
    });
    return { mutated: true, reply: `Logged to **Breakfast**: ${description}\n- **${calories}** kcal\n- **${protein_g} g** protein, **${carbs_g} g** carbs, **${fat_g} g** fat\n\nThat's an estimate. Tell me if you want it adjusted.${note}` };
  }
  if (/how am i|doing|progress|status|today/i.test(text)) {
    if (!mine.length) return { reply: `Nothing logged yet today, so you've got all **${s.calorie_target.toLocaleString()}** kcal and **${s.protein_target_g} g** protein to work with.\n- Tell me what you ate and I'll log it, or use the form on the Today tab\n- Try "2 eggs and toast for breakfast"${note}` };
    const p = sum("protein_g"), c = sum("calories");
    const pLeft = Math.max(0, s.protein_target_g - p), cLeft = Math.max(0, s.calorie_target - c);
    return { reply: `You're at **${c.toLocaleString()}** of **${s.calorie_target.toLocaleString()}** kcal and **${p} g** of **${s.protein_target_g} g** protein.\n- **${cLeft.toLocaleString()}** kcal and **${pLeft} g** protein left\n- ${pLeft > 0 ? `Dinner is your best shot at closing the protein gap. Aim for about ${Math.min(pLeft, 50)} g.` : "Protein target is met, so the rest of the day is about enjoying dinner."}${note}` };
  }
  if (/dinner|recipe|meal|plan|protein/i.test(text)) {
    return { reply: `Here's a high-protein dinner that fits what you have left today:\n- **Lemon-herb chicken thighs** with roasted potatoes and green beans\n- About **620** kcal, **48 g** protein, **52 g** carbs, **22 g** fat\n- 35 minutes, one sheet pan\n\nWant a swap? Salmon or lean steak land in the same range.${note}` };
  }
  return { reply: `Good question. In the full app I'd answer that using your own food log, weigh-ins and targets.\n\nTry one of the suggestion chips to see the coach log a meal or plan your day.${note}` };
}


/* ---------- scripted first-time intro ----------
 * The real coach (an LLM) runs the intro through tools. The demo plays the same conversation with simple
 * parsing: it pulls what it can out of each message, asks for what's missing, then shows a real estimate
 * from the same tdee.js the server uses. */
const num = (v) => (v == null ? null : Number(v));
const NEED = [
  { keys: ["height_in", "weight_lb"], ask: (d) => d.height_in == null && d.weight_lb == null ? "How tall are you, and what do you weigh right now? Any units are fine."
      : d.height_in == null ? "And how tall are you? Feet and inches or centimeters both work." : "And what do you weigh right now? Pounds or kilograms both work." },
  { keys: ["age_years", "sex_at_birth"], ask: (d) => d.age_years == null && d.sex_at_birth == null ? "How old are you, and what's your sex assigned at birth? That's only used for the metabolism math. \"Prefer not to say\" works too, the estimate just gets a little less precise."
      : d.age_years == null ? "And how old are you?" : "And your sex assigned at birth? It's only used for the metabolism math, and \"prefer not to say\" works too." },
  { keys: ["activity_level"], ask: () => "How active are you in a typical week? For example: desk job and no workouts, 3 to 5 gym sessions, or a very physical job." },
  { keys: ["goal_type"], ask: () => "And what are you hoping to achieve? Lose fat, build muscle, both at once (that's a recomp), or maintain?" },
];

function parseIntro(text, asked, known = {}) {
  const t = text.toLowerCase(), out = {};
  let m;
  // height
  if ((m = t.match(/(\d)\s*(?:'|’|ft\b|feet\b|foot\b)\s*(\d{1,2})?/))) out.height_in = +m[1] * 12 + (+m[2] || 0);
  else if ((m = t.match(/(\d{3}(?:\.\d+)?)\s*cm/))) out.height_in = +m[1] / 2.54;
  else if ((m = t.match(/(\d{2}(?:\.\d+)?)\s*(?:inches|inch|in\b|")/))) out.height_in = +m[1];
  // weight
  if ((m = t.match(/(\d{2,3}(?:\.\d+)?)\s*(?:lbs?\b|pounds?)/))) out.weight_lb = +m[1];
  else if ((m = t.match(/(\d{2,3}(?:\.\d+)?)\s*kg/))) out.weight_lb = +m[1] * 2.20462;
  else if ((m = t.match(/\bweigh(?:ing|s)?\s*(?:about|around)?\s*(\d{2,3}(?:\.\d+)?)/))) out.weight_lb = +m[1];
  // age
  if ((m = t.match(/\b(\d{2})\s*(?:y\/?o\b|yo\b|years?\s*old|yrs?\b)/)) || (m = t.match(/\bage[d]?\s*:?\s*(\d{2})\b/)) ||
      (m = t.match(/\bi'?m\s+(\d{2})\b(?!\s*(?:in\b|inch|lb|kg|cm|"|'))/))) out.age_years = +m[1];
  // A lone 2-digit number left over after removing heights, weights and counts is most likely the age.
  if (out.age_years == null && known.age_years == null) {
    const rest = t.replace(/\d+(?:\.\d+)?\s*(?:lbs?|pounds?|kg|cm|inches|inch|in\b|ft\b|feet|foot|x\b|times|days|sessions)/g, " ").replace(/\d\s*(?:'|’|")\s*\d{0,2}\s*"?/g, " ").replace(/\d\s*(?:-|to|–)\s*\d/g, " ");
    const nums = [...rest.matchAll(/\b(\d{2})\b/g)].map((x) => +x[1]).filter((n) => n >= 13 && n <= 100);
    if (nums.length === 1) out.age_years = nums[0];
  }
  // sex assigned at birth (check "female" before "male", which it contains)
  if (/prefer not|rather not|don'?t want to say/.test(t)) out.sex_at_birth = "unspecified";
  else if (/\b(female|woman|girl)\b/.test(t)) out.sex_at_birth = "female";
  else if (/\b(male|man|guy|boy)\b/.test(t)) out.sex_at_birth = "male";
  // activity
  if (/sedentary|desk|barely|not (?:very )?active|don'?t (?:really )?(?:exercise|work out)/.test(t)) out.activity_level = "sedentary";
  else if (/(?:very|extremely) active|6\s*(?:-|to|–)?\s*7|every day|daily|athlete|physical job/.test(t)) out.activity_level = "very_active";
  else if (/light|1\s*(?:-|to|–)\s*3|once or twice|a couple|twice a week/.test(t)) out.activity_level = "light";
  else if (/moderate|3\s*(?:-|to|–)\s*5|[3-5]\s*(?:x|times|days|sessions)|lift|gym|run|train|workout|exercise/.test(t)) out.activity_level = "moderate";
  // goal
  const lose = /lose|cut\b|cutting|slim|drop|leaner|fat loss|weight loss|burn fat/.test(t);
  const build = /build|gain|bulk|stronger|muscle|strength/.test(t);
  if (/recomp|body comp/.test(t) || (lose && build)) out.goal_type = "recomp";
  else if (build) out.goal_type = "build_muscle";
  else if (lose || /\bfat\b/.test(t)) out.goal_type = "lose_fat";
  else if (/maintain|stay (?:the same|where)|keep my weight/.test(t)) out.goal_type = "maintain";

  // A bare number answers whatever we just asked.
  if ((m = t.trim().match(/^(\d{2,3}(?:\.\d+)?)$/))) {
    const n = +m[1];
    if (asked === "age_years" && n >= 13 && n <= 100) out.age_years = n;
    else if (asked === "weight_lb" && n >= 70 && n <= 700) out.weight_lb = n;
    else if (asked === "height_in") out.height_in = n >= 100 ? n / 2.54 : n;
  }
  return out;
}

const fmtIn = (n) => `${Math.floor(n / 12)}'${Math.round(n % 12)}"`;
const k = (n) => Math.round(n).toLocaleString();
const GOAL_NAME = { lose_fat: "fat loss", recomp: "a recomp (lose fat, keep muscle)", build_muscle: "building muscle", maintain: "maintenance" };

async function introReply(backend, text) {
  const st = backend.introState;
  const disclaimer = "\n\nThis is a general estimate, not medical advice. Demo mode: replies are scripted.";

  // After the estimate: waiting for a yes/no on applying the targets.
  if (st.pending) {
    if (/\b(yes|yep|yeah|sure|ok|okay|please|do it|set (?:them|it)|go ahead)\b/i.test(text)) {
      const e = st.pending; st.pending = null;
      await backend.from("recomp_settings").update({ calorie_target: e.calories, protein_target_g: e.protein_g, carbs_target_g: e.carbs_g, fat_target_g: e.fat_g }).eq("user_id", DEMO_USER.id);
      return { mutated: true, settings_changed: true, reply: `Done. Your daily targets are now **${k(e.calories)}** kcal, **${e.protein_g} g** protein, **${e.carbs_g} g** carbs and **${e.fat_g} g** fat.\n\nThey're on your Today tab. Tell me what you ate and I'll log it.\n\nDemo mode: replies are scripted.` };
    }
    if (/\b(no|nope|nah|not now|later|skip)\b/i.test(text)) {
      st.pending = null;
      return { reply: "No problem. Your current targets stay as they are, and you can change them any time on the Targets tab.\n\nDemo mode: replies are scripted." };
    }
    return { reply: "Want me to set those as your daily targets? Just say yes or no." };
  }

  const found = parseIntro(text, st.asked, st.data);
  Object.assign(st.data, found);
  const next = NEED.find((n) => n.keys.some((key) => st.data[key] == null));
  if (next) {
    st.asked = next.keys.find((key) => st.data[key] == null);
    const got = [];
    if (found.height_in) got.push(fmtIn(found.height_in));
    if (found.weight_lb) got.push(`${Math.round(found.weight_lb)} lb`);
    if (found.age_years) got.push(`${found.age_years} y/o`);
    if (found.sex_at_birth) got.push(found.sex_at_birth === "unspecified" ? "prefer not to say" : found.sex_at_birth);
    const lead = got.length ? `Got it: ${got.join(", ")}.\n\n` : Object.keys(found).length ? "Thanks.\n\n" : "I didn't quite catch that.\n\n";
    return { reply: lead + next.ask(st.data) };
  }

  const est = estimateEnergy({ ...st.data, height_in: num(st.data.height_in), weight_lb: num(st.data.weight_lb) });
  if (!est.ok) {
    if (est.minor) {
      await backend.from("coach_profiles").upsert({ user_id: DEMO_USER.id, onboarded_at: new Date().toISOString() }, { onConflict: "user_id" });
      return { profile_saved: true, reply: "Thanks for telling me. Under 18, your body is still growing, so I won't give calorie or macro numbers. A parent or guardian and a pediatrician or registered dietitian are the right people for that. I'm still happy to chat about healthy habits and to help you log meals.\n\nDemo mode: replies are scripted." };
    }
    st.data = {}; st.asked = null;
    return { reply: `Something looks off (${est.error.split(".")[0]}). Could you double-check your numbers and send your height, weight, age and sex again?` };
  }

  const now = new Date().toISOString();
  await backend.from("coach_profiles").upsert({ user_id: DEMO_USER.id, ...st.data, bmr_estimate: est.bmr, tdee_estimate: est.tdee, onboarded_at: now }, { onConflict: "user_id" });
  await backend.from("recomp_settings").update({ body_weight_lb: Math.round(st.data.weight_lb * 10) / 10 }).eq("user_id", DEMO_USER.id);
  await backend.from("weight_entries").upsert({ user_id: DEMO_USER.id, measured_on: localDate(new Date()), weight_lb: Math.round(st.data.weight_lb * 10) / 10, updated_at: now }, { onConflict: "user_id,measured_on" });
  st.pending = est;
  return {
    mutated: true, profile_saved: true,
    reply: `Thanks, that's everything. Here's your rough estimate:\n- **Resting burn (BMR):** about **${k(est.bmr)}** kcal\n- **Maintenance (TDEE):** about **${k(est.tdee)}** kcal (range ${k(est.tdee_range.low)} to ${k(est.tdee_range.high)})\n\nFor ${GOAL_NAME[est.goal_type]}, I'd start with:\n- **${k(est.calories)}** kcal\n- **${est.protein_g} g** protein, **${est.carbs_g} g** carbs, **${est.fat_g} g** fat\n\nTreat it as a starting point and adjust after 2 to 3 weeks of logging and weigh-ins.${disclaimer}\n\nWant me to set these as your daily targets?`,
  };
}
