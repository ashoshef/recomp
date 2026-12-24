import { supabase as realDb } from "/shared/supabase.js";
import { hasPrivateApps } from "/shared/access.js";
import { readPlan, removePlanned, planRequestId } from "/shared/plan.js";
import { initChat } from "./chat.js";
import { createDemoBackend, demoCoachReply, DEMO_USER } from "./demo.js";
import { leafBurst, replay, pick, SAVED, enterApp } from "./whimsy.js";

/* ------------------------------------------------------------------
 * Data access
 * The Supabase client is shared with the start screen, Little Bowls and
 * Little Plops (shared/supabase.js), so one sign-in covers all of them.
 * ------------------------------------------------------------------ */
// Every data call goes through `db`; demo mode swaps the backend for an in-memory one.
let backend = realDb;
const db = { from: (table) => backend.from(table), get auth() { return backend.auth; } };

/* ------------------------------------------------------------------
 * Constants & state
 * ------------------------------------------------------------------ */
const DEFAULT_SETTINGS = { calorie_target: 2250, protein_target_g: 150, carbs_target_g: 255, fat_target_g: 70, body_weight_lb: 175 };
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const HISTORY_DAYS = 30;
const CHART_DAYS = 14;

const state = {
  user: null,
  settings: { ...DEFAULT_SETTINGS },
  entries: [],
  weights: [],        // weight_entries rows, ascending by measured_on
  weightError: null,
  selectedDate: localDate(),
  requestMode: false,     // sign-in screen is showing the "request an account" form
  demo: false,
  loaded: false,          // false until the first data load finishes
  fresh: new Set(),       // entry ids that just appeared (for the slide-in)
  metSeen: {},            // date -> was the protein target met on the last render
  tab: "coach",
  planned: [],        // meals sent over from Little Bowls (only for accounts with the private apps)
  privateApps: false,
};

/* ------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
function localDate(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, "0"), d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
const toDate = (iso) => new Date(iso + "T12:00:00");
const addDays = (iso, n) => { const d = toDate(iso); d.setDate(d.getDate() + n); return localDate(d); };
const today = () => localDate();
const num = (n) => Number(n) || 0;
const fmt = (n) => Math.round(num(n) * 10) / 10;
const round = (n) => Math.round(num(n));
const kcal = (n) => round(n).toLocaleString();
const pct = (v, g) => Math.min(100, Math.max(0, (num(v) / (num(g) || 1)) * 100));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sums = (items) => items.reduce((s, x) => {
  s.cal += num(x.calories); s.p += num(x.protein_g); s.c += num(x.carbs_g); s.f += num(x.fat_g); return s;
}, { cal: 0, p: 0, c: 0, f: 0 });
const entriesOn = (iso) => state.entries.filter((x) => x.consumed_on === iso);
const longDate = (iso) => toDate(iso).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

let toastTimer;
function toast(msg, isError = false) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.toggle("error", isError);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), isError ? 3500 : 1800);
}
async function busy(button, fn) {
  if (button) button.disabled = true;
  try { return await fn(); } finally { if (button) button.disabled = false; }
}

/* ------------------------------------------------------------------
 * Auth
 * ------------------------------------------------------------------ */
function showStatus(message, isError = false) {
  const el = $("authStatus");
  el.textContent = message;
  el.classList.toggle("error", isError);
  el.classList.remove("hidden");
}
function showAuth() { $("auth").classList.remove("hidden"); $("app").classList.add("hidden"); }
function toggleAuthMode() {
  state.requestMode = !state.requestMode;
  const r = state.requestMode;
  $("authTitle").textContent = r ? "Want to be a tester?" : "Welcome back.";
  $("authSubtitle").textContent = r
    ? "Wellfed is in private testing. Leave your email and we'll set you up with an account. We'll only use it to contact you about testing."
    : "Sign in to access your private, synced food log.";
  $("authSubmit").textContent = r ? "Request an account" : "Sign in";
  $("switchPrompt").textContent = r ? "Already have an account?" : "Want to be a tester?";
  $("switchAuth").textContent = r ? "Sign in" : "Request an account";
  $("passwordField").classList.toggle("hidden", r);
  $("authStatus").classList.add("hidden");
}
$("switchAuth").addEventListener("click", toggleAuthMode);

// Tester requests: saved to Supabase (table tester_requests, insert-only for the public) and also posted to
// Netlify Forms, which emails the site owner once a notification is configured. Either one succeeding counts.
async function requestAccount(email) {
  const [saved, emailed] = await Promise.allSettled([
    db.from("tester_requests").insert({ email }),
    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ "form-name": "tester-request", email, "bot-field": "" }).toString(),
    }),
  ]);
  const savedOk = saved.status === "fulfilled" && (!saved.value.error || saved.value.error.code === "23505");   // 23505: already on the list
  const emailedOk = emailed.status === "fulfilled" && emailed.value.ok;
  if (!savedOk && !emailedOk) throw new Error("We couldn't send your request. Please try again in a moment.");
  $("authEmail").value = "";
  leafBurst(document.querySelector(".auth .brand-mark"), { count: 14 });
  showStatus("Thanks! You're on the list. We'll email you when your account is ready.");
}

$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("authEmail").value.trim(), password = $("authPassword").value;
  if (!email || !$("authEmail").checkValidity()) return showStatus("Enter a valid email address.", true);
  if (state.requestMode) {
    if ($("authHp").value) return showStatus("Thanks! You're on the list. We'll email you when your account is ready.");   // honeypot: bots fill it in
    return busy($("authSubmit"), async () => {
      try { await requestAccount(email); } catch (err) { showStatus(err.message, true); }
    });
  }
  if (password.length < 8) return showStatus("Password must be at least 8 characters.", true);
  await busy($("authSubmit"), async () => {
    try {
      const result = await db.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (result.data.session) {
        state.user = result.data.user;
        // Accounts with the private apps land on the start screen, or back on the page that asked them to sign in.
        if (await canOpenPrivateApps()) {
          const next = new URLSearchParams(location.search).get("next");
          location.href = ["/little-bowls/", "/little-plops/"].includes(next) ? next : "/";
          return;
        }
        await enterApp(startApp, document.querySelector(".auth .brand-mark"));
      }
    } catch (err) {
      showStatus(err.message || "Unable to sign in. Please try again.", true);
    }
  });
});

$("signOut").addEventListener("click", async () => {
  if (state.demo) { location.href = location.pathname; return; }   // leave demo mode
  await db.auth.signOut(); location.reload();
});
function replayIntro() {
  $("accountMenu").open = false;
  if (state.demo) backend.resetIntro();   // let the scripted intro run again
  switchTab("coach");
  chat.beginIntro({ fresh: true });
}
$("redoIntro").addEventListener("click", replayIntro);
$("targetsIntro").addEventListener("click", replayIntro);
$("demoBtn").addEventListener("click", () => startDemo(document.querySelector(".auth .brand-mark")));
$("exitDemo").addEventListener("click", () => { location.href = location.pathname; });
$("copyAccount").addEventListener("click", async () => {
  $("accountMenu").open = false;
  try { await navigator.clipboard.writeText(state.user.id); toast("Account ID copied"); }
  catch { prompt("Copy your account ID:", state.user.id); }
});
document.addEventListener("click", (e) => {
  const menu = $("accountMenu");
  if (menu.open && !menu.contains(e.target)) menu.open = false;
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("accountMenu").open = false; });

/* ------------------------------------------------------------------
 * Data
 * ------------------------------------------------------------------ */
async function refresh() {
  // Load a 30-day window ending today (or extending back to cover the selected day).
  const end = today();
  const start = addDays(state.selectedDate < end ? state.selectedDate : end, -HISTORY_DAYS);
  document.body.classList.add("loading");
  try {
    const [food, weights, planned] = await Promise.all([
      db.from("food_entries").select("*")
        .eq("user_id", state.user.id)
        .gte("consumed_on", start).lte("consumed_on", end)
        .order("consumed_on").order("created_at"),
      // A week of extra weigh-ins so the 7-day average is complete at the window start.
      db.from("weight_entries").select("*")
        .eq("user_id", state.user.id)
        .gte("measured_on", addDays(start, -7)).lte("measured_on", end)
        .order("measured_on"),
      // A plan problem should never take down the food log either.
      state.privateApps ? readPlan(db, state.user.id, start, end).catch((err) => { console.warn("meal_plan:", err); return state.planned; }) : [],
    ]);
    if (food.error) throw food.error;
    const known = new Set(state.entries.map((e) => String(e.id)));
    state.entries = food.data || [];
    state.fresh = state.loaded ? new Set(state.entries.filter((e) => !known.has(String(e.id))).map((e) => String(e.id))) : new Set();
    state.loaded = true;
    state.planned = planned;
    // A weight problem should never take down the food log.
    state.weights = weights.error ? [] : (weights.data || []);
    state.weightError = weights.error ? weights.error.message : null;
    if (weights.error) console.warn("weight_entries:", weights.error);
    render();
  } finally {
    document.body.classList.remove("loading");
  }
}

async function startDemo(fromEl) {
  const sample = new URLSearchParams(location.search).get("demo") === "sample";   // /?demo=sample starts with 30 days of data
  backend = createDemoBackend({ sample });
  state.demo = true;
  state.user = { ...DEMO_USER };
  $("demoBannerText").innerHTML = sample ? "<b>Demo mode</b> · sample data, nothing is saved. Refresh to reset." : "<b>Demo mode</b> · a blank slate to play with. Nothing is saved; refresh to reset.";
  $("demoBanner").classList.remove("hidden");
  $("signOut").textContent = "Exit demo";
  await enterApp(startApp, fromEl);
}

// False for testers and the demo, and when the check itself fails: Wellfed must never depend on it.
async function canOpenPrivateApps() {
  if (state.demo) return false;
  try { return await hasPrivateApps(realDb, state.user.id); } catch (err) { console.warn("app_access:", err); return false; }
}

async function startApp() {
  const access = canOpenPrivateApps();
  $("auth").classList.add("hidden");
  $("app").classList.remove("hidden");
  $("accountEmail").textContent = state.user.email || "Signed in";
  const { data: row, error } = await db.from("recomp_settings").select("*").eq("user_id", state.user.id).maybeSingle();
  if (error) throw error;
  if (row) {
    state.settings = { ...DEFAULT_SETTINGS, ...stripNulls(row) };
  } else {
    const { data: created, error: insertError } = await db.from("recomp_settings").insert({ user_id: state.user.id }).select().single();
    if (insertError) throw insertError;
    state.settings = { ...DEFAULT_SETTINGS, ...stripNulls(created) };
  }
  state.privateApps = await access;
  $("homeBtn").classList.toggle("hidden", !state.privateApps);
  if (state.privateApps && location.hash === "#today") switchTab("today");   // arriving from Little Bowls
  fillTargetsForm();
  startCoach().catch(() => {});   // resume the latest coach conversation / first-time intro; never blocks the dashboard
  await refresh();
}
// First login: resume the latest chat, then have the coach introduce itself if the user has never finished (or skipped) the intro.
async function startCoach() {
  await chat.start();
  const { data, error } = await db.from("coach_profiles").select("onboarded_at").eq("user_id", state.user.id).maybeSingle();
  if (error) return;                       // e.g. the migration has not been applied yet: never block the app
  if (!data || !data.onboarded_at) { switchTab("coach"); chat.beginIntro(); }
}
async function reloadSettings() {
  const { data } = await db.from("recomp_settings").select("*").eq("user_id", state.user.id).maybeSingle();
  if (data) { state.settings = { ...DEFAULT_SETTINGS, ...stripNulls(data) }; fillTargetsForm(); }
}
function stripNulls(o) { return Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== null && v !== undefined)); }

async function deleteEntry(id) {
  if (!confirm("Delete this food entry?")) return;
  const { error } = await db.from("food_entries").delete().eq("id", id).eq("user_id", state.user.id);
  if (error) return toast(error.message, true);
  await refresh();
  toast("Poof. Gone.");
}

function celebrate() {
  const card = $("pBar").closest(".macro");
  const onToday = !$("todayView").classList.contains("hidden");
  // On the Today tab the protein card cheers; from the Coach tab the logo does.
  const origin = onToday ? card : document.querySelector(".topbar .brand-mark");
  requestAnimationFrame(() => { leafBurst(origin, { count: 18 }); if (onToday) replay(card, "celebrate"); });
  setTimeout(() => toast("Protein target hit. Look at you 🌱"), 1900);   // after the "saved" toast has gone
}
document.addEventListener("click", (e) => {
  const mark = e.target.closest(".brand-mark");
  if (!mark) return;
  replay(mark, "boing");
  leafBurst(mark, { count: 10 });
});

/* ------------------------------------------------------------------
 * Rendering
 * ------------------------------------------------------------------ */
function render() {
  renderDatebar();
  renderSummary();
  renderPlanned();
  renderLog();
  renderWeightCard();
  renderHistory();
  renderWeightChart();
  state.fresh = new Set();   // the slide-in only plays once
}

function renderDatebar() {
  const isToday = state.selectedDate === today();
  $("dateLabel").textContent = isToday ? `Today · ${toDate(state.selectedDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : longDate(state.selectedDate);
  $("goToday").classList.toggle("hidden", isToday);
  $("nextDay").disabled = state.selectedDate >= today();
  $("addDayLabel").textContent = isToday ? "today's" : toDate(state.selectedDate).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function setMacro(prefix, value, goal, name) {
  $(prefix + "Now").textContent = fmt(value);
  $(prefix + "Goal").textContent = round(goal);
  $(prefix + "Bar").style.width = pct(value, goal) + "%";
  const left = fmt(goal - value);
  const card = $(prefix + "Bar").closest(".macro");
  const met = value >= goal && goal > 0;
  card.classList.toggle("met", met);
  $(prefix + "Left").textContent = met
    ? (name === "protein" ? "Target met ✓ nailed it" : `${fmt(value - goal)} g over target`)
    : `${Math.max(0, left)} g ${name} remaining`;
}

function renderSummary() {
  const st = state.settings, s = sums(entriesOn(state.selectedDate));
  const calPct = s.cal / (num(st.calorie_target) || 1) * 100;
  const over = s.cal > st.calorie_target;

  $("calNow").textContent = kcal(s.cal);
  $("calGoal").textContent = kcal(st.calorie_target);
  $("calPercent").textContent = Math.round(calPct) + "%";
  $("calRing").setAttribute("stroke-dasharray", `${Math.min(100, calPct)} 100`);
  $("calLeft").textContent = over
    ? `${kcal(s.cal - st.calorie_target)} kcal over. Tomorrow's a fresh bowl.`
    : s.cal === 0 ? `${kcal(st.calorie_target)} kcal ready and waiting`
    : `${kcal(st.calorie_target - s.cal)} kcal left in the bowl`;
  document.querySelector(".hero").classList.toggle("over", over);

  // Calorie split by macro (4/4/9 kcal per gram)
  const parts = [["protein", s.p * 4, "--protein"], ["carbs", s.c * 4, "--carbs"], ["fat", s.f * 9, "--fat"]];
  const total = parts.reduce((a, p) => a + p[1], 0);
  $("macroSplit").innerHTML = total ? parts.map(([, v, c]) => `<span style="flex:${v};background:var(${c})"></span>`).join("") : "";
  $("macroLegend").innerHTML = total
    ? parts.map(([n, v, c]) => `<span><i style="background:var(${c})"></i>${n[0].toUpperCase() + n.slice(1)} ${Math.round(v / total * 100)}%</span>`).join("")
    : "";

  setMacro("p", s.p, st.protein_target_g, "protein");
  const proteinMet = s.p >= st.protein_target_g && st.protein_target_g > 0;
  const wasMet = state.metSeen[state.selectedDate];
  state.metSeen[state.selectedDate] = proteinMet;
  if (wasMet === false && proteinMet) celebrate();   // only on the not-met -> met transition
  setMacro("c", s.c, st.carbs_target_g, "carbs");
  setMacro("f", s.f, st.fat_target_g, "fat");

  const entries = entriesOn(state.selectedDate);
  const rem = Math.max(0, st.protein_target_g - s.p);
  const loggedProtein = Math.round(s.p);

  let recommendation;
  if (entries.length === 0) {
    recommendation = "Log your first meal and I'll help you spread your protein across the day.";
  } else if (rem <= 0) {
    recommendation = "You've reached your protein goal for today. No need to chase extra protein. Just eat normally and focus on recovery.";
  } else if (rem <= 15) {
    recommendation = `You've had ${loggedProtein}g of protein so far. You're only about ${fmt(rem)}g away from your goal. A protein-rich snack or part of your next meal should get you there.`;
  } else {
    const hasDinner = entries.some((e) => e.meal === "Dinner");
    if (!hasDinner) {
      const dinnerProtein = Math.round((rem * 2 / 3) / 5) * 5;
      const snackProtein = Math.round((rem - dinnerProtein) / 5) * 5;
      recommendation = `You've had ${loggedProtein}g of protein so far, with about ${fmt(rem)}g left today. Aim for around ${dinnerProtein}g at dinner and ${snackProtein}g with an evening snack.`;
    } else {
      recommendation = `You've had ${loggedProtein}g of protein so far, with about ${fmt(rem)}g left. Dinner is logged, so spread the rest across anything else you eat. No need to force it all into one snack.`;
    }
  }

  $("tldr").textContent = recommendation;
}

function renderLog() {
  const items = entriesOn(state.selectedDate);
  let html = "";
  for (const meal of MEALS) {
    const group = items.filter((x) => x.meal === meal);
    if (group.length) html += mealBlock(meal, group);
  }
  // Entries with a meal value outside the standard four (e.g. written by another client) still show up.
  const other = items.filter((x) => !MEALS.includes(x.meal));
  if (other.length) html += mealBlock("Other", other);

  $("meals").innerHTML = html || `<div class="empty"><svg class="empty-bowl" viewBox="0 0 64 64" width="72" height="72" aria-hidden="true"><path d="M10 34H54A22 22 0 0 1 10 34Z" style="fill:var(--surface-2);stroke:var(--line)" stroke-width="2"/><path class="leaf-bob" d="M32 33C31 25 26 20 19 20 19 27 24 33 32 33Z" fill="#f6c453"/></svg><p>${state.selectedDate === today() ? "Nothing in the bowl yet. What are we eating?" : "Nothing logged this day. Empty bowl energy."}</p></div>`;
  $("clearDay").classList.toggle("hidden", !items.length);
}

/* ---------- Planned meals (sent from Little Bowls) ---------- */
const plannedOn = (iso) => {
  const logged = new Set(state.entries.map((e) => e.client_request_id).filter(Boolean));
  return state.planned.filter((p) => p.date === iso && !logged.has(planRequestId(p.id)))
    .sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
};
function renderPlanned() {
  const items = plannedOn(state.selectedDate);
  $("plannedCard").classList.toggle("hidden", !items.length);
  $("logPlanned").classList.toggle("hidden", items.length < 2);
  $("planned").innerHTML = items.map((p) => `<div class="entry">
    <div class="entry-main">
      <div class="entry-name">${esc(p.name)}</div>
      <div class="entry-details">${esc(p.meal)} · <b>${kcal(p.kcal)} kcal</b> · P ${fmt(p.protein)} · C ${fmt(p.carbs)} · F ${fmt(p.fat)}</div>
    </div>
    <div class="entry-actions">
      <button class="btn primary small" data-log="${esc(p.id)}" type="button" aria-label="Log ${esc(p.name)}">Log</button>
      <button class="icon-btn sm" data-skip="${esc(p.id)}" type="button" aria-label="Skip ${esc(p.name)}" title="Skip">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    </div>
  </div>`).join("");
}
async function logPlanned(items) {
  let failed = null;
  for (const p of items) {
    const row = {
      user_id: state.user.id, consumed_on: p.date, meal: p.meal, description: p.name,
      calories: p.kcal, protein_g: p.protein, carbs_g: p.carbs, fat_g: p.fat,
      source: "little bowls", client_request_id: planRequestId(p.id),
    };
    let { error } = await db.from("food_entries").insert(row);
    if (error?.code === "23514") ({ error } = await db.from("food_entries").insert({ ...row, source: "dashboard" }));   // source limited to known values
    if (error && error.code !== "23505") { failed = error; break; }   // 23505: already logged (double tap, other device)
  }
  await refresh();
  if (failed) toast(failed.message, true); else toast(pick(SAVED));
}
$("planned").addEventListener("click", (e) => {
  const button = e.target.closest("[data-log],[data-skip]");
  const p = button && state.planned.find((x) => x.id === (button.dataset.log || button.dataset.skip));
  if (!p) return;
  busy(button, async () => {
    if (button.dataset.log) return logPlanned([p]);
    await removePlanned(db, state.user.id, [p.id]);
    await refresh();
    toast("Skipped");
  }).catch((err) => toast(err.message, true));
});
$("logPlanned").addEventListener("click", (e) => busy(e.currentTarget, () => logPlanned(plannedOn(state.selectedDate))).catch((err) => toast(err.message, true)));

function mealBlock(name, group) {
  const z = sums(group);
  return `<div class="meal">
    <div class="meal-head"><div class="meal-name">${esc(name)}</div><div class="meal-meta">${kcal(z.cal)} kcal · ${fmt(z.p)} g protein</div></div>
    ${group.map(entryRow).join("")}
  </div>`;
}

function entryRow(x) {
  const src = x.source && x.source !== "dashboard" ? `<span class="tag">${esc(x.source)}</span>` : "";
  return `<div class="entry${state.fresh.has(String(x.id)) ? " fresh" : ""}">
    <div class="entry-main">
      <div class="entry-name">${esc(x.description)}${src}</div>
      <div class="entry-details"><b>${kcal(x.calories)} kcal</b> · P ${fmt(x.protein_g)} · C ${fmt(x.carbs_g)} · F ${fmt(x.fat_g)}</div>
    </div>
    <div class="entry-actions">
      <button class="icon-btn sm" data-edit="${esc(x.id)}" aria-label="Edit ${esc(x.description)}" title="Edit">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
      </button>
      <button class="icon-btn sm danger" data-delete="${esc(x.id)}" aria-label="Delete ${esc(x.description)}" title="Delete">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  </div>`;
}

// Event delegation for log actions (no re-binding on each render).
$("meals").addEventListener("click", (e) => {
  const edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-delete]");
  if (edit) openEdit(edit.dataset.edit);
  else if (del) deleteEntry(del.dataset.delete);
});

/* ---------- History ---------- */
function dailyTotals() {
  const byDay = new Map();
  for (const x of state.entries) {
    if (!byDay.has(x.consumed_on)) byDay.set(x.consumed_on, []);
    byDay.get(x.consumed_on).push(x);
  }
  return byDay;
}

function renderHistory() {
  const st = state.settings, byDay = dailyTotals();
  const days = [...byDay.keys()].sort().reverse();

  // Stats over logged days in the loaded window
  const totals = days.map((d) => sums(byDay.get(d)));
  const n = totals.length;
  const avg = (k) => n ? totals.reduce((a, t) => a + t[k], 0) / n : 0;
  const proteinHits = totals.filter((t) => t.p >= st.protein_target_g).length;
  $("stats").innerHTML = [
    ["Days logged", `${n}<small> / ${HISTORY_DAYS}</small>`],
    ["Avg calories", n ? `${kcal(avg("cal"))}<small> kcal</small>` : "—"],
    ["Avg protein", n ? `${Math.round(avg("p"))}<small> g</small>` : "—"],
    ["Protein target hit", n ? `${proteinHits}<small> of ${n} days</small>` : "—"],
  ].map(([l, v]) => `<div class="stat"><div class="stat-label">${l}</div><div class="stat-value">${v}</div></div>`).join("");

  // Charts: last CHART_DAYS days ending today
  const end = today();
  const range = Array.from({ length: CHART_DAYS }, (_, i) => addDays(end, i - CHART_DAYS + 1));
  const series = range.map((d) => ({ d, ...sums(byDay.get(d) || []) }));
  $("calChart").innerHTML = barChart(series, "cal", st.calorie_target, "kcal", true);
  $("proteinChart").innerHTML = barChart(series, "p", st.protein_target_g, "g", false);

  // Day list
  $("history").innerHTML = days.map((d) => {
    const z = sums(byDay.get(d)), count = byDay.get(d).length;
    const hit = z.p >= st.protein_target_g ? `<span class="badge">Protein ✓</span>` : "";
    const label = toDate(d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    return `<button class="day" data-day="${d}" type="button">
      <div><div class="day-date">${esc(label)}${hit}</div><div class="day-sub">Carbs ${fmt(z.c)} g · Fat ${fmt(z.f)} g · ${count} ${count === 1 ? "entry" : "entries"}</div></div>
      <div class="day-right"><div class="day-kcal">${kcal(z.cal)} kcal</div><div class="day-sub">${fmt(z.p)} g protein</div></div>
      <div class="bar day-bar"><div class="bar-fill" style="width:${pct(z.cal, st.calorie_target)}%;${z.cal > st.calorie_target ? "background:var(--over)" : ""}"></div></div>
    </button>`;
  }).join("") || `<div class="empty">No history yet. Entries you log will appear here.</div>`;
}

function barChart(series, key, target, unit, overIsWarning) {
  const max = Math.max(num(target) * 1.25, ...series.map((s) => s[key])) || 1;
  const targetPct = (num(target) / max) * 100;
  const cols = series.map((s) => {
    const v = s[key], h = (v / max) * 100;
    const cls = v === 0 ? "" : v > target && overIsWarning ? "over" : v >= target ? "met" : "under";
    const day = toDate(s.d);
    const label = `${day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}: ${unit === "kcal" ? kcal(v) : fmt(v)} ${unit}`;
    const classes = ["col", s.d === today() && "today", s.d === state.selectedDate && "selected"].filter(Boolean).join(" ");
    return `<button type="button" class="${classes}" data-day="${s.d}" title="${esc(label)}" aria-label="${esc(label)}">
      <span class="col-track"><span class="col-bar ${cls}" style="height:${h}%"></span></span>
      <span class="col-label">${day.getDate()}</span>
    </button>`;
  }).join("");
  // Target line sits inside the bar area (height --h) measured from the bottom.
  return `${cols}<div class="target" style="bottom:calc(24px + (var(--h) * ${targetPct / 100}))"><span>${unit === "kcal" ? kcal(target) : round(target)} ${unit}</span></div>`;
}

// Clicking a day in history or a chart bar opens that day.
$("historyView").addEventListener("click", (e) => {
  const el = e.target.closest("[data-day]");
  if (!el) return;
  setDate(el.dataset.day);
  switchTab("today");
});

$("export").addEventListener("click", () => {
  const rows = [["Date", "Meal", "Food", "Calories", "Protein", "Carbs", "Fat"],
    ...state.entries.map((x) => [x.consumed_on, x.meal, x.description, x.calories, x.protein_g, x.carbs_g, x.fat_g])];
  const csv = rows.map((row) => row.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" }), url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "recomp-food-log.csv"; a.click(); URL.revokeObjectURL(url);
});

/* ------------------------------------------------------------------
 * Date navigation & tabs
 * ------------------------------------------------------------------ */
async function setDate(iso) {
  if (iso > today()) iso = today();
  const prev = state.selectedDate;
  state.selectedDate = iso;
  // Re-fetch only if the selected day falls outside the loaded window.
  const loadedStart = addDays(prev < today() ? prev : today(), -HISTORY_DAYS);
  if (iso < loadedStart) {
    try { await refresh(); } catch (err) { toast(err.message, true); }
  } else {
    render();
  }
}
$("prevDay").addEventListener("click", () => setDate(addDays(state.selectedDate, -1)));
$("nextDay").addEventListener("click", () => setDate(addDays(state.selectedDate, 1)));
$("goToday").addEventListener("click", () => setDate(today()));

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((t) => {
    const on = t.dataset.tab === tab;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", on);
  });
  $("todayView").classList.toggle("hidden", tab !== "today");
  $("historyView").classList.toggle("hidden", tab !== "history");
  $("targetsView").classList.toggle("hidden", tab !== "targets");
  $("coachView").classList.toggle("hidden", tab !== "coach");
  $("datebar").classList.toggle("hidden", tab !== "today");
  window.scrollTo({ top: 0 });
}
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

// If the tab is left open overnight, roll "today" forward when it becomes visible again.
let lastToday = today();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !state.user) return;
  const now = today();
  if (now !== lastToday) {
    const wasOnToday = state.selectedDate === lastToday;
    lastToday = now;
    if (wasOnToday) state.selectedDate = now;
    refresh().catch((err) => toast(err.message, true));
  }
});

/* ------------------------------------------------------------------
 * Add entry
 * ------------------------------------------------------------------ */
$("entryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const description = $("food").value.trim();
  if (!description) return $("food").focus();
  const meal = form.querySelector('input[name="meal"]:checked')?.value || "Snack";
  const payload = {
    user_id: state.user.id,
    consumed_on: state.selectedDate,
    meal,
    description,
    calories: Number($("kcal").value || 0),
    protein_g: Number($("protein").value || 0),
    carbs_g: Number($("carbs").value || 0),
    fat_g: Number($("fat").value || 0),
    source: "dashboard",
  };
  await busy($("addBtn"), async () => {
    const { error } = await db.from("food_entries").insert(payload);
    if (error) return toast(error.message, true);
    form.reset();
    form.querySelector(`input[name="meal"][value="${meal}"]`).checked = true; // keep last-used meal
    await refresh();
    toast(pick(SAVED));
    $("food").focus();
  });
});

// Default the meal picker to a sensible meal for the time of day.
(function presetMeal() {
  const h = new Date().getHours();
  const meal = h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 21 ? "Dinner" : "Snack";
  const input = document.querySelector(`input[name="meal"][value="${meal}"]`);
  if (input) input.checked = true;
})();

$("clearDay").addEventListener("click", async () => {
  if (!confirm("Remove all entries for this day?")) return;
  const { error } = await db.from("food_entries").delete().eq("user_id", state.user.id).eq("consumed_on", state.selectedDate);
  if (error) return toast(error.message, true);
  await refresh();
  toast("Fresh bowl, fresh start.");
});

/* ------------------------------------------------------------------
 * Edit dialog
 * ------------------------------------------------------------------ */
let editingId = null;
function openEdit(id) {
  const x = state.entries.find((e) => String(e.id) === String(id));
  if (!x) return;
  editingId = x.id;
  $("eFood").value = x.description ?? "";
  // Keep non-standard meal values selectable so editing never silently changes them.
  const sel = $("eMeal");
  sel.querySelectorAll("option[data-extra]").forEach((o) => o.remove());
  if (x.meal && !MEALS.includes(x.meal)) {
    const o = new Option(x.meal, x.meal); o.dataset.extra = "1"; sel.add(o);
  }
  sel.value = x.meal || "Snack";
  $("eKcal").value = x.calories ?? 0;
  $("eProtein").value = x.protein_g ?? 0;
  $("eCarbs").value = x.carbs_g ?? 0;
  $("eFat").value = x.fat_g ?? 0;
  $("editDialog").showModal();
  $("eFood").focus();
}
$("editCancel").addEventListener("click", () => $("editDialog").close());
$("editDialog").addEventListener("click", (e) => { if (e.target === $("editDialog")) $("editDialog").close(); });
$("editForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const description = $("eFood").value.trim();
  if (!description) return $("eFood").focus();
  const payload = {
    description,
    meal: $("eMeal").value,
    calories: Number($("eKcal").value || 0),
    protein_g: Number($("eProtein").value || 0),
    carbs_g: Number($("eCarbs").value || 0),
    fat_g: Number($("eFat").value || 0),
    updated_at: new Date().toISOString(),
  };
  await busy($("editSave"), async () => {
    const { error } = await db.from("food_entries").update(payload).eq("id", editingId).eq("user_id", state.user.id);
    if (error) return toast(error.message, true);
    $("editDialog").close();
    await refresh();
    toast("Entry updated");
  });
});

/* ------------------------------------------------------------------
 * Weight (weight_entries)
 * ------------------------------------------------------------------ */
const lb = (n) => (Math.round(num(n) * 10) / 10).toFixed(1);
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "±") + lb(Math.abs(n));
const shortDate = (iso) => toDate(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const weightOn = (iso) => state.weights.find((w) => w.measured_on === iso);

// Mean of weigh-ins in the 7 days ending on `iso` (inclusive), or null if none.
function avg7(iso) {
  const from = addDays(iso, -6);
  const vals = state.weights.filter((w) => w.measured_on >= from && w.measured_on <= iso).map((w) => num(w.weight_lb));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

function renderWeightCard() {
  const d = state.selectedDate, isToday = d === today();
  const entry = weightOn(d);
  const prev = [...state.weights].reverse().find((w) => w.measured_on < d);
  const status = $("weightStatus");

  $("weightLabel").textContent = isToday ? "Today's weigh-in (lb)" : `Weigh-in for ${shortDate(d)} (lb)`;
  $("wSave").textContent = entry ? "Update" : "Save";
  $("wDelete").classList.toggle("hidden", !entry);
  // Don't clobber what the user is typing.
  if (document.activeElement !== $("wValue")) $("wValue").value = entry ? lb(entry.weight_lb) : "";
  $("wValue").placeholder = prev ? `Last: ${lb(prev.weight_lb)}` : "e.g. 175.0";

  const a = avg7(d);
  $("weightAvg").textContent = a !== null ? `7-day avg ${lb(a)} lb` : "";

  status.classList.toggle("error", !!state.weightError);
  if (state.weightError) {
    status.textContent = `Couldn't load weigh-ins: ${state.weightError}`;
  } else if (entry && prev) {
    status.innerHTML = `Logged <b>${lb(entry.weight_lb)} lb</b> · ${signed(entry.weight_lb - prev.weight_lb)} lb vs ${esc(shortDate(prev.measured_on))}`;
  } else if (entry) {
    status.innerHTML = `Logged <b>${lb(entry.weight_lb)} lb</b>`;
  } else {
    status.textContent = isToday ? "Not logged yet today." : "No weigh-in for this day.";
  }
}

function renderWeightChart() {
  const box = $("weightChart"), summary = $("weightSummary");
  const end = today(), n = HISTORY_DAYS;
  const range = Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
  const points = range.map((d, i) => ({ d, i, w: weightOn(d), a: avg7(d) }));
  const logged = points.filter((p) => p.w);

  if (state.weightError) { summary.innerHTML = ""; box.innerHTML = `<div class="empty">Couldn't load weigh-ins: ${esc(state.weightError)}</div>`; return; }
  if (!logged.length) { summary.innerHTML = ""; box.innerHTML = `<div class="empty">No weigh-ins in the last ${n} days. Log one from the Today tab.</div>`; return; }

  // Summary: latest, current 7-day average, change in the average across the window.
  const latest = logged[logged.length - 1];
  const avgs = points.filter((p) => p.a !== null);
  const change = avgs.length > 1 ? avgs[avgs.length - 1].a - avgs[0].a : null;
  summary.innerHTML = [
    `<span>Latest <b>${lb(latest.w.weight_lb)} lb</b> · ${esc(shortDate(latest.d))}</span>`,
    avgs.length ? `<span>7-day avg <b>${lb(avgs[avgs.length - 1].a)} lb</b></span>` : "",
    change !== null ? `<span>Trend <b>${signed(change)} lb</b> since ${esc(shortDate(avgs[0].d))}</span>` : "",
    `<span><b>${logged.length}</b> weigh-ins</span>`,
  ].join("");

  // Scale with a little headroom; at least a 4 lb span so small noise doesn't look dramatic.
  const vals = [...logged.map((p) => num(p.w.weight_lb)), ...avgs.map((p) => p.a)];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max(0.5, (4 - (hi - lo)) / 2);
  lo -= pad; hi += pad;
  const x = (i) => (i / (n - 1)) * 100;
  const y = (v) => 100 - ((v - lo) / (hi - lo)) * 100;

  const avgLine = avgs.map((p) => `${x(p.i).toFixed(2)},${y(p.a).toFixed(2)}`).join(" ");
  const dots = logged.map((p) => {
    const cx = x(p.i).toFixed(2), cy = y(num(p.w.weight_lb)).toFixed(2);
    const sel = p.d === state.selectedDate ? " sel" : "";
    return `<line class="wchart-dot${sel}" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy}"><title>${esc(shortDate(p.d))}: ${lb(p.w.weight_lb)} lb</title></line>`;
  }).join("");

  box.className = "wchart";
  box.innerHTML = `
    <div class="wchart-y" aria-hidden="true"><span style="top:0">${lb(hi)}</span><span style="top:50%">${lb((hi + lo) / 2)}</span><span style="top:100%">${lb(lo)}</span></div>
    <div class="wchart-plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Weight over the last ${n} days">
        ${avgs.length > 1 ? `<polyline class="wchart-avg" points="${avgLine}"/>` : ""}
        ${dots}
      </svg>
    </div>
    <div class="wchart-x" aria-hidden="true"><span>${esc(shortDate(range[0]))}</span><span>${esc(shortDate(range[Math.floor(n / 2)]))}</span><span>Today</span></div>`;
}

$("weightForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!e.target.reportValidity()) return;
  const weight_lb = Math.round(num($("wValue").value) * 10) / 10;
  await busy($("wSave"), async () => {
    const { error } = await db.from("weight_entries").upsert(
      { user_id: state.user.id, measured_on: state.selectedDate, weight_lb, updated_at: new Date().toISOString() },
      { onConflict: "user_id,measured_on" },
    );
    if (error) return toast(error.message, true);
    $("wValue").blur();
    await refresh();
    toast("Weighed in. Showing up counts.");
    syncBodyWeight();
  });
});

$("wDelete").addEventListener("click", async () => {
  const entry = weightOn(state.selectedDate);
  if (!entry || !confirm("Remove this weigh-in?")) return;
  const { error } = await db.from("weight_entries").delete().eq("id", entry.id).eq("user_id", state.user.id);
  if (error) return toast(error.message, true);
  await refresh();
  toast("Weigh-in removed");
});

// Keep recomp_settings.body_weight_lb in step with the most recent weigh-in,
// so protein-per-lb on the Targets tab stays current. Best-effort only.
async function syncBodyWeight() {
  const latest = state.weights[state.weights.length - 1];
  if (!latest || num(latest.weight_lb) === num(state.settings.body_weight_lb)) return;
  const { data, error } = await db.from("recomp_settings")
    .update({ body_weight_lb: num(latest.weight_lb) }).eq("user_id", state.user.id).select().maybeSingle();
  if (error || !data) { if (error) console.warn("body_weight_lb sync:", error); return; }
  state.settings = { ...DEFAULT_SETTINGS, ...stripNulls(data) };
  fillTargetsForm();
}

/* ------------------------------------------------------------------
 * Targets (recomp_settings)
 * ------------------------------------------------------------------ */
function fillTargetsForm() {
  const st = state.settings;
  $("tCal").value = round(st.calorie_target);
  $("tProtein").value = round(st.protein_target_g);
  $("tCarbs").value = round(st.carbs_target_g);
  $("tFat").value = round(st.fat_target_g);
  $("tWeight").value = st.body_weight_lb ?? "";
  updateTargetsSummary();
}
function updateTargetsSummary() {
  const cal = num($("tCal").value), p = num($("tProtein").value), c = num($("tCarbs").value), f = num($("tFat").value), w = num($("tWeight").value);
  const macroCal = p * 4 + c * 4 + f * 9;
  const diff = macroCal - cal;
  const lines = [
    `Macros add up to <b>${kcal(macroCal)} kcal</b>${cal ? ` (${diff === 0 ? "matches" : `${diff > 0 ? "+" : ""}${kcal(diff)} vs`} calorie target)` : ""}.`,
  ];
  if (macroCal) lines.push(`Split: protein <b>${Math.round(p * 4 / macroCal * 100)}%</b> · carbs <b>${Math.round(c * 4 / macroCal * 100)}%</b> · fat <b>${Math.round(f * 9 / macroCal * 100)}%</b>`);
  if (w && p) lines.push(`Protein: <b>${fmt(p / w)} g per lb</b> of body weight.`);
  $("targetsSummary").innerHTML = lines.map((l) => `<div>${l}</div>`).join("");
}
$("targetsForm").addEventListener("input", updateTargetsSummary);
$("targetsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!e.target.reportValidity()) return;
  const payload = {
    calorie_target: Math.round(num($("tCal").value)),
    protein_target_g: Math.round(num($("tProtein").value)),
    carbs_target_g: Math.round(num($("tCarbs").value)),
    fat_target_g: Math.round(num($("tFat").value)),
  };
  if ($("tWeight").value !== "") payload.body_weight_lb = num($("tWeight").value);
  await busy($("saveTargets"), async () => {
    const { data, error } = await db.from("recomp_settings").update(payload).eq("user_id", state.user.id).select().maybeSingle();
    if (error) return toast(error.message, true);
    if (!data) return toast("Targets could not be saved for this account.", true);
    state.settings = { ...DEFAULT_SETTINGS, ...stripNulls(data) };
    fillTargetsForm();
    render();
    toast("Targets saved. New game plan.");
  });
});

/* ------------------------------------------------------------------
 * Boot
 * ------------------------------------------------------------------ */
db.auth.onAuthStateChange((event) => {
  // Session expired or signed out in another tab.
  if (event === "SIGNED_OUT" && state.user) location.reload();
});

const chat = initChat({
  db,
  getUserId: () => state.user?.id,
  demoReply: () => (state.demo ? (text) => demoCoachReply(backend, text) : null),
  getToken: async () => (await db.auth.getSession()).data.session?.access_token || null,
  // The coach changed data server-side: reload from Supabase so the dashboard shows verified rows.
  // The coach may also have changed targets or body weight, so reload settings too.
  onDataChanged: () => reloadSettings().then(refresh).catch((err) => toast(err.message, true)),
  // "Skip for now": remember it so the intro does not come back at the next login.
  onSkipIntro: async () => {
    const { error } = await db.from("coach_profiles").upsert({ user_id: state.user.id, onboarded_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw error;
    toast("No problem. You can set up your profile any time from the Targets page.");
  },
  onProfileSaved: () => { leafBurst(document.querySelector(".topbar .brand-mark"), { count: 16 }); toast("You're all set. Welcome aboard!"); },
});

async function init() {
  if (new URLSearchParams(location.search).has("demo")) return startDemo();   // portfolio link: /?demo
  const { data: { session }, error } = await db.auth.getSession();
  if (error) throw error;
  if (session) { state.user = session.user; await startApp(); }
  else showAuth();
}
init().catch((err) => {
  console.error(err);
  showAuth();
  showStatus(err.message || "Could not connect to the food log.", true);
});
