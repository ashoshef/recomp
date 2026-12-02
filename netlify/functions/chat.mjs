import { randomUUID } from "node:crypto";
import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";

/* ------------------------------------------------------------------
 * Recomp Coach — Netlify Function (Functions v2 signature)
 *
 * Secrets come from Netlify environment variables only:
 *   OPENAI_API_KEY            (required)
 *   SUPABASE_URL              (optional, defaults to the Recomp project)
 *   SUPABASE_PUBLISHABLE_KEY  (optional, defaults to the publishable key already in the dashboard)
 *   OPENAI_MODEL              (optional, defaults to gpt-6-luna)
 * No service-role key is used anywhere: every query runs as the signed-in
 * user, so existing Row Level Security policies apply.
 * ------------------------------------------------------------------ */

const DEFAULT_SUPABASE_URL = "https://bqfivshbxtirmgrvphlz.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_agv0XcUYpLxnrzQDRmmA6w_FqUizAnY";
const DEFAULT_MODEL = "gpt-6-luna";
const TZ = "America/New_York";
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const DEFAULT_TARGETS = { calories: 2250, protein_g: 150, carbs_g: 255, fat_g: 70 };
const MAX_TOOL_ROUNDS = 6;
// A request still "processing" after this long is presumed dead (serverless timeout/crash) and may be recovered.
// Must exceed the function timeout (Netlify sync max is 26s).
const LEASE_MS = 45 * 1000;

const LIMITS = { calories: 5000, protein_g: 500, carbs_g: 1000, fat_g: 500 };

/* ---------- small helpers ---------- */

export const todayInNY = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

class UserError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
/** Tool-level failure that is reported back to the model (and never as a success). */
class ToolError extends Error {}

function validDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function checkNumber(name, v, max, { integer = false } = {}) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ToolError(`${name} must be a finite number.`);
  if (v < 0) throw new ToolError(`${name} cannot be negative.`);
  if (v > max) throw new ToolError(`${name} is implausibly large (max ${max}).`);
  return integer ? Math.round(v) : Math.round(v * 10) / 10;
}

function checkText(name, v) {
  if (typeof v !== "string") throw new ToolError(`${name} must be text.`);
  const t = v.trim().replace(/\s+/g, " ");
  if (!t || t.length > 200) throw new ToolError(`${name} must be 1-200 characters.`);
  return t;
}

function checkDate(v, fallback) {
  if (v === null || v === undefined || v === "") return fallback;
  if (!validDate(v)) throw new ToolError("date must be a real date formatted YYYY-MM-DD.");
  if (v > todayInNY()) throw new ToolError("date cannot be in the future.");
  return v;
}

const sum = (rows) => {
  const t = rows.reduce((a, r) => ({
    calories: a.calories + (Number(r.calories) || 0),
    protein_g: a.protein_g + (Number(r.protein_g) || 0),
    carbs_g: a.carbs_g + (Number(r.carbs_g) || 0),
    fat_g: a.fat_g + (Number(r.fat_g) || 0),
  }), { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
  for (const k of Object.keys(t)) t[k] = Math.round(t[k] * 10) / 10;
  return t;
};

const publicEntry = (r) => ({
  id: r.id, date: r.consumed_on, meal: r.meal, description: r.description,
  calories: r.calories, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g,
});

/* ---------- data layer (every query is filtered by the validated user id) ---------- */

function makeStore(db, userId) {
  async function dayReport(date, targets) {
    const { data, error } = await db.from("food_entries").select("*")
      .eq("user_id", userId).eq("consumed_on", date).order("created_at");
    if (error) throw new ToolError("Could not read food entries from the database.");
    const totals = sum(data || []);
    return {
      date,
      entries: (data || []).map(publicEntry),
      totals,
      targets,
      remaining: {
        calories: Math.round((targets.calories - totals.calories) * 10) / 10,
        protein_g: Math.round((targets.protein_g - totals.protein_g) * 10) / 10,
        carbs_g: Math.round((targets.carbs_g - totals.carbs_g) * 10) / 10,
        fat_g: Math.round((targets.fat_g - totals.fat_g) * 10) / 10,
      },
    };
  }

  async function loadTargets() {
    const { data } = await db.from("recomp_settings").select("*").eq("user_id", userId).maybeSingle();
    return {
      calories: Number(data?.calorie_target) || DEFAULT_TARGETS.calories,
      protein_g: Number(data?.protein_target_g) || DEFAULT_TARGETS.protein_g,
      carbs_g: Number(data?.carbs_target_g) || DEFAULT_TARGETS.carbs_g,
      fat_g: Number(data?.fat_target_g) || DEFAULT_TARGETS.fat_g,
    };
  }

  return { dayReport, loadTargets };
}

/* ---------- tools ---------- */

const nullable = (schema) => ({ ...schema, type: [schema.type, "null"] });

export const TOOLS = [
  {
    type: "function", name: "get_daily_totals", strict: true,
    description: "Get today's (America/New_York) food entries and verified macro totals, targets and remaining amounts from the database.",
    parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
  {
    type: "function", name: "list_food_entries", strict: true,
    description: "List the food entries and verified totals for one specific date.",
    parameters: {
      type: "object", additionalProperties: false, required: ["date"],
      properties: { date: { type: "string", description: "Date as YYYY-MM-DD." } },
    },
  },
  {
    type: "function", name: "log_food_entry", strict: true,
    description: "Save ONE new food entry with estimated nutrition. Call once per distinct food/meal item. Never use this to correct an existing entry; use update_food_entry.",
    parameters: {
      type: "object", additionalProperties: false,
      required: ["date", "meal", "description", "calories", "protein_g", "carbs_g", "fat_g"],
      properties: {
        date: nullable({ type: "string", description: "YYYY-MM-DD, or null for today in America/New_York." }),
        meal: { type: "string", enum: MEALS },
        description: { type: "string", description: "Short description including portion, e.g. '6 oz grilled chicken breast'." },
        calories: { type: "number" }, protein_g: { type: "number" }, carbs_g: { type: "number" }, fat_g: { type: "number" },
      },
    },
  },
  {
    type: "function", name: "update_food_entry", strict: true,
    description: "Correct an existing food entry in place (never creates a new row). Get entry_id from get_daily_totals or list_food_entries. Pass null for fields that should stay unchanged.",
    parameters: {
      type: "object", additionalProperties: false,
      required: ["entry_id", "meal", "description", "calories", "protein_g", "carbs_g", "fat_g", "date"],
      properties: {
        entry_id: { type: "string" },
        meal: nullable({ type: "string", enum: [...MEALS, null] }),
        description: nullable({ type: "string" }),
        calories: nullable({ type: "number" }), protein_g: nullable({ type: "number" }),
        carbs_g: nullable({ type: "number" }), fat_g: nullable({ type: "number" }),
        date: nullable({ type: "string", description: "Move the entry to this YYYY-MM-DD date, or null." }),
      },
    },
  },
];

function makeToolRunner({ db, userId, requestId, targets }) {
  const store = makeStore(db, userId);
  let logSeq = 0; // n-th log_food_entry call in this request = stable action id (independent of AI-generated args)
  const touchedDates = new Set();
  let mutated = false;

  const handlers = {
    async get_daily_totals() {
      return { ok: true, ...(await store.dayReport(todayInNY(), targets)) };
    },

    async list_food_entries(a) {
      if (!validDate(a.date)) throw new ToolError("date must be a real date formatted YYYY-MM-DD.");
      return { ok: true, ...(await store.dayReport(a.date, targets)) };
    },

    async log_food_entry(a) {
      const row = {
        consumed_on: checkDate(a.date, todayInNY()),
        meal: MEALS.includes(a.meal) ? a.meal : (() => { throw new ToolError(`meal must be one of ${MEALS.join(", ")}.`); })(),
        description: checkText("description", a.description),
        calories: checkNumber("calories", a.calories, LIMITS.calories, { integer: true }),
        protein_g: checkNumber("protein_g", a.protein_g, LIMITS.protein_g),
        carbs_g: checkNumber("carbs_g", a.carbs_g, LIMITS.carbs_g),
        fat_g: checkNumber("fat_g", a.fat_g, LIMITS.fat_g),
      };
      // Key = original chat request id + stable action id. Deliberately NOT derived from description/macros,
      // so a retry whose AI-generated arguments differ still resolves to the original entry.
      const clientRequestId = `${requestId}:log:${++logSeq}`;

      const { data, error } = await db.from("food_entries")
        .insert({ ...row, user_id: userId, source: "chat", client_request_id: clientRequestId })
        .select().single();

      let saved = data, deduplicated = false;
      if (error) {
        if (error.code !== "23505") throw new ToolError("The database rejected the entry; nothing was saved.");
        // Same key already stored: a retry/repeat. Return the original row rather than a duplicate.
        const existing = await db.from("food_entries").select("*")
          .eq("user_id", userId).eq("client_request_id", clientRequestId).maybeSingle();
        if (existing.error || !existing.data) throw new ToolError("Could not confirm the entry was saved.");
        saved = existing.data; deduplicated = true;
      }
      if (!saved?.id) throw new ToolError("The database did not confirm the save.");
      mutated = true; touchedDates.add(row.consumed_on);
      // Re-read from the database; this is the verified state.
      const day = await store.dayReport(row.consumed_on, targets);
      if (!day.entries.some((e) => String(e.id) === String(saved.id))) throw new ToolError("Saved entry could not be verified in the database.");
      return { ok: true, verified: true, deduplicated, saved_entry: publicEntry(saved), day };
    },

    async update_food_entry(a) {
      if (typeof a.entry_id !== "string" || !a.entry_id.trim() || a.entry_id.length > 64) throw new ToolError("entry_id is required.");
      const patch = {};
      if (a.meal != null) { if (!MEALS.includes(a.meal)) throw new ToolError(`meal must be one of ${MEALS.join(", ")}.`); patch.meal = a.meal; }
      if (a.description != null) patch.description = checkText("description", a.description);
      if (a.calories != null) patch.calories = checkNumber("calories", a.calories, LIMITS.calories, { integer: true });
      if (a.protein_g != null) patch.protein_g = checkNumber("protein_g", a.protein_g, LIMITS.protein_g);
      if (a.carbs_g != null) patch.carbs_g = checkNumber("carbs_g", a.carbs_g, LIMITS.carbs_g);
      if (a.fat_g != null) patch.fat_g = checkNumber("fat_g", a.fat_g, LIMITS.fat_g);
      if (a.date != null && a.date !== "") patch.consumed_on = checkDate(a.date);
      if (!Object.keys(patch).length) throw new ToolError("No fields to change were provided.");
      patch.updated_at = new Date().toISOString();

      // user_id filter is mandatory on every statement, in addition to RLS.
      const { data, error } = await db.from("food_entries").update(patch)
        .eq("id", a.entry_id).eq("user_id", userId).select().maybeSingle();
      if (error) throw new ToolError("The database rejected the correction; nothing was changed.");
      if (!data) throw new ToolError("No entry with that id was found for this user; nothing was changed.");
      mutated = true; touchedDates.add(data.consumed_on);
      const day = await store.dayReport(data.consumed_on, targets);
      const verified = day.entries.find((e) => String(e.id) === String(data.id));
      if (!verified) throw new ToolError("Updated entry could not be verified in the database.");
      return { ok: true, verified: true, updated_entry: verified, day };
    },
  };

  return {
    get mutated() { return mutated; },
    get dates() { return [...touchedDates]; },
    async run(name, rawArgs) {
      try {
        const fn = handlers[name];
        if (!fn) throw new ToolError(`Unknown tool ${name}.`);
        let args;
        try { args = rawArgs ? JSON.parse(rawArgs) : {}; } catch { throw new ToolError("Tool arguments were not valid JSON."); }
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new ToolError("Tool arguments must be an object.");
        return await fn(args);
      } catch (err) {
        if (err instanceof ToolError) return { ok: false, error: err.message };
        console.error(`tool ${name} failed:`, err?.message);
        return { ok: false, error: "Unexpected database error; nothing was confirmed saved." };
      }
    },
  };
}

/* ---------- prompt ---------- */

export function buildInstructions(targets, today) {
  return `You are Recomp Coach, the user's personal body-recomposition nutrition coach inside their food-log dashboard.

Daily targets: ${targets.calories} calories, ${targets.protein_g}g protein, ${targets.carbs_g}g carbohydrates, ${targets.fat_g}g fat.
Today's date in America/New_York is ${today}. Use it unless the user names another date.

Behavior:
- Understand natural-language food descriptions and estimate calories, protein, carbs and fat. State your estimates and the portion assumptions you used so they can be checked.
- If a portion is materially ambiguous (it would change the calories by roughly 100+ or the protein by 10g+), ask ONE concise clarification question and do NOT log anything yet. For small uncertainty, make a reasonable estimate and say so.
- Be conversational, warm and nonjudgmental. Never shame food choices.
- Avoid aggressive deficit recommendations; never suggest eating far below the calorie target. Prioritize consistent protein distribution across meals.
- Log each distinct item with log_food_entry. To fix a mistake, find the entry with get_daily_totals/list_food_entries and use update_food_entry. Never log a replacement for an entry that should be corrected.
- Only tell the user something was saved or changed if the tool result has ok=true and verified=true. If a tool returns ok=false, say plainly that it was NOT saved and why, in plain language.
- After logging or correcting, report the totals from the tool result (the database re-read), never your own arithmetic.
- You can only use the provided tools. You cannot run SQL or touch other users' data.
- Keep replies compact. End responses that involved food with a short "TL;DR:" line: where the day stands versus targets and one practical recommendation for the rest of the day (for example a protein-forward next meal).`;
}

/* ---------- request handling ---------- */

function parseBody(body) {
  if (!body || typeof body !== "object") throw new UserError("Invalid request body.");
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) throw new UserError("Message is required.");
  if (message.length > 2000) throw new UserError("Message is too long (2000 character limit).");
  const requestId = body.request_id;
  if (typeof requestId !== "string" || !/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new UserError("A valid request_id is required.");
  const history = [];
  if (body.history !== undefined) {
    if (!Array.isArray(body.history)) throw new UserError("history must be an array.");
    for (const m of body.history.slice(-20)) {
      if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") throw new UserError("Invalid history item.");
      history.push({ role: m.role, content: m.content.slice(0, 4000) });
    }
  }
  return { message, requestId, history };
}

async function claimRequest(db, userId, requestId) {
  const token = randomUUID();
  const ins = await db.from("chat_requests").insert({
    user_id: userId, request_id: requestId, status: "processing", lease_token: token, locked_at: new Date().toISOString(),
  });
  if (!ins.error) return { state: "claimed", token };
  if (ins.error.code !== "23505") throw new Error("Could not record request");
  const { data, error } = await db.from("chat_requests").select("*").eq("user_id", userId).eq("request_id", requestId).maybeSingle();
  if (error || !data) throw new Error("Could not read request ledger");
  // A completed request is never re-run.
  if (data.status === "done" && data.response) return { state: "replay", response: data.response };
  // Still "processing": running, or abandoned by a timed-out invocation. Reclaim atomically, only if the
  // lease has expired, and install a NEW lease token so the previous owner can no longer write the result.
  const cutoff = new Date(Date.now() - LEASE_MS).toISOString();
  const take = await db.from("chat_requests").update({ lease_token: token, locked_at: new Date().toISOString() })
    .eq("user_id", userId).eq("request_id", requestId).eq("status", "processing").lt("locked_at", cutoff).select();
  if (take.error) throw new Error("Could not recover request");
  // Entry-level keys make the re-run safe: already-saved entries are returned, not re-inserted.
  return take.data?.length ? { state: "claimed", token } : { state: "in_flight" };
}

export async function handleChat(req, deps) {
  if (req.method !== "POST") return json(405, { error: "Use POST." }, { allow: "POST" });

  const auth = req.headers.get("authorization") || "";
  const m = /^Bearer\s+(\S+)$/i.exec(auth);
  if (!m) return json(401, { error: "Please sign in to use Recomp Coach." });
  const token = m[1];

  let db;
  try { db = deps.createSupabase(token); } catch { return json(500, { error: "Server is not configured." }); }

  // Validate the access token with Supabase Auth; the user id comes only from here.
  let userId;
  try {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data?.user?.id) return json(401, { error: "Your session has expired. Please sign in again." });
    userId = data.user.id;
  } catch {
    return json(503, { error: "Could not verify your session. Please try again." });
  }

  let parsed;
  try { parsed = parseBody(await req.json().catch(() => null)); }
  catch (e) { return json(e.status || 400, { error: e.message }); }
  const { message, requestId, history } = parsed;

  let claim;
  try { claim = await claimRequest(db, userId, requestId); }
  catch (e) { console.error("claim failed:", e?.message); return json(500, { error: "Could not start the request. Please try again." }); }
  if (claim.state === "replay") return json(200, claim.response, { "x-idempotent-replay": "true" });
  if (claim.state === "in_flight") return json(409, { error: "That message is still being processed. Please wait a moment." });

  // No DELETE on the ledger: on failure, expire our own lease (token-checked) so an immediate retry can reclaim it.
  const release = () => db.from("chat_requests").update({ locked_at: new Date(0).toISOString() })
    .eq("user_id", userId).eq("request_id", requestId).eq("status", "processing").eq("lease_token", claim.token);

  try {
    const store = makeStore(db, userId);
    const targets = await store.loadTargets();
    const runner = makeToolRunner({ db, userId, requestId, targets });
    const instructions = buildInstructions(targets, todayInNY());
    const model = deps.model || DEFAULT_MODEL;

    const input = [...history, { role: "user", content: message }];
    let reply = "";
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const response = await deps.openai.responses.create({
        model, instructions, input, tools: TOOLS, parallel_tool_calls: false, store: false,
      });
      const calls = (response.output || []).filter((o) => o.type === "function_call");
      if (!calls.length) { reply = response.output_text || ""; break; }
      if (round === MAX_TOOL_ROUNDS) throw new Error("Too many tool rounds");
      input.push(...response.output);
      for (const call of calls) {
        const result = await runner.run(call.name, call.arguments);
        input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
      }
    }
    if (!reply.trim()) throw new Error("Empty model reply");

    const payload = { reply, mutated: runner.mutated, dates: runner.dates, request_id: requestId };
    // Only the current lease holder may complete the request; a stale process cannot overwrite a newer result.
    const done = await db.from("chat_requests").update({ status: "done", response: payload })
      .eq("user_id", userId).eq("request_id", requestId).eq("status", "processing").eq("lease_token", claim.token).select();
    if (done.error) console.error("could not store response ledger");
    else if (!done.data?.length) {
      const cur = await db.from("chat_requests").select("*").eq("user_id", userId).eq("request_id", requestId).maybeSingle();
      if (cur.data?.status === "done" && cur.data.response) return json(200, cur.data.response, { "x-idempotent-replay": "true" });
    }
    return json(200, payload);
  } catch (err) {
    console.error("chat failed:", err?.status || "", err?.code || "", err?.message);
    try { await release(); } catch { /* best effort */ }
    // OpenAI uses HTTP 429 for BOTH temporary rate limits and an exhausted quota/billing; tell them apart.
    if (err?.status === 429 && err?.code === "insufficient_quota") {
      return json(503, { error: "The OpenAI account behind Recomp Coach is out of credit or has no billing set up. Check the OpenAI billing page." });
    }
    if (err?.status === 429) return json(429, { error: "The assistant is rate-limited right now. Please try again in a moment." });
    if (err?.status === 404 || err?.code === "model_not_found") {
      return json(502, { error: "The configured AI model isn't available to this API key. Check OPENAI_MODEL." });
    }
    if (err?.status === 401) return json(502, { error: "The OpenAI API key was rejected. Check OPENAI_API_KEY in Netlify." });
    return json(502, { error: "The assistant couldn't finish that request. Anything already saved was kept; please try again." });
  }
}

/* ---------- Netlify entry point ---------- */

export default async (req) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return json(500, { error: "Recomp Coach is not configured yet (missing OPENAI_API_KEY)." });
  const url = process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_KEY;
  return handleChat(req, {
    openai: new OpenAI({ apiKey }),
    model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
    createSupabase: (token) => createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    }),
  });
};
