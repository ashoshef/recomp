/* Demo mode: an in-memory stand-in for the slice of the Supabase client the app uses.
 * Nothing here touches the network or the real database. Data is seeded relative to
 * today, lives in memory only, and resets on refresh. */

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

function seed() {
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
  return { food_entries, weight_entries, recomp_settings, nextId: { food_entries: id, weight_entries: wid } };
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

export function createDemoBackend() {
  const store = seed();
  const user = { ...DEMO_USER };
  return {
    store,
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
    const p = sum("protein_g"), c = sum("calories");
    const pLeft = Math.max(0, s.protein_target_g - p), cLeft = Math.max(0, s.calorie_target - c);
    return { reply: `You're at **${c.toLocaleString()}** of **${s.calorie_target.toLocaleString()}** kcal and **${p} g** of **${s.protein_target_g} g** protein.\n- **${cLeft.toLocaleString()}** kcal and **${pLeft} g** protein left\n- ${pLeft > 0 ? `Dinner is your best shot at closing the protein gap. Aim for about ${Math.min(pLeft, 50)} g.` : "Protein target is met, so the rest of the day is about enjoying dinner."}${note}` };
  }
  if (/dinner|recipe|meal|plan|protein/i.test(text)) {
    return { reply: `Here's a high-protein dinner that fits what you have left today:\n- **Lemon-herb chicken thighs** with roasted potatoes and green beans\n- About **620** kcal, **48 g** protein, **52 g** carbs, **22 g** fat\n- 35 minutes, one sheet pan\n\nWant a swap? Salmon or lean steak land in the same range.${note}` };
  }
  return { reply: `Good question. In the full app I'd answer that using your own food log, weigh-ins and targets.\n\nTry one of the suggestion chips to see the coach log a meal or plan your day.${note}` };
}
