// In-memory stand-ins for Supabase and OpenAI. The fake DB deliberately does NOT enforce
// row-level security, so tests prove the function itself scopes every query by user id.
let seq = 0;
export function makeDb() {
  const tables = { food_entries: [], chat_requests: [], recomp_settings: [], chat_conversations: [], chat_messages: [], coach_profiles: [], weight_entries: [] };
  // Unique constraints (a NULL in any column never conflicts, like Postgres).
  const unique = {
    food_entries: ["user_id", "client_request_id"], chat_requests: ["user_id", "request_id"],
    chat_conversations: ["id"], chat_messages: ["conversation_id", "request_id", "role"], coach_profiles: ["user_id"],
  };
  const users = {}; // token -> user id
  const log = []; // every statement: {table, op, filters}

  function client(token) {
    return {
      auth: { getUser: async (t) => (users[t] ? { data: { user: { id: users[t] } }, error: null } : { data: { user: null }, error: { message: "bad jwt" } }) },
      from(table) {
        const q = { op: "select", filters: [], patch: null, row: null, one: null, order: null, limit: null, upsert: false };
        const run = () => {
          log.push({ table, op: q.op, filters: [...q.filters], token });
          let rows = tables[table];
          const cmp = { lt: (a, b) => a < b, gte: (a, b) => a >= b, lte: (a, b) => a <= b };
          const match = (r) => q.filters.every(([c, v, op]) => op ? cmp[op](String(r[c]), String(v)) : String(r[c]) === String(v));
          if (q.op === "insert") {
            const cols = unique[table];
            const clash = cols && cols.every((c) => q.row[c] != null) ? rows.find((r) => cols.every((c) => r[c] === q.row[c])) : null;
            if (clash && q.upsert) { Object.assign(clash, q.row); return finish([clash]); }
            if (clash) return { data: null, error: { code: "23505", message: "duplicate" } };
            const autoId = table === "food_entries" ? `e${++seq}` : table === "chat_messages" ? ++seq : undefined;
            const row = { id: autoId, created_at: new Date().toISOString(), ...q.row };
            rows.push(row);
            return { data: q.one ? row : [row], error: null };
          }
          if (q.op === "update") {
            const hit = rows.filter(match);
            hit.forEach((r) => Object.assign(r, q.patch));
            return finish(hit);
          }
          if (q.op === "delete") { tables[table] = rows.filter((r) => !match(r)); return { data: null, error: null }; }
          return finish(rows.filter(match));
        };
        const finish = (hit) => {
          if (q.order) hit = [...hit].sort((a, b) => (a[q.order.c] < b[q.order.c] ? -1 : a[q.order.c] > b[q.order.c] ? 1 : 0) * (q.order.asc ? 1 : -1));
          if (q.limit != null) hit = hit.slice(0, q.limit);
          return finish2(hit);
        };
        const finish2 = (hit) => q.one === "single" ? (hit[0] ? { data: hit[0], error: null } : { data: null, error: { message: "no rows" } })
          : q.one === "maybe" ? { data: hit[0] ?? null, error: null } : { data: hit, error: null };
        const b = {
          select: () => { return b; },
          insert: (row) => { q.op = "insert"; q.row = row; return b; },
          update: (patch) => { q.op = "update"; q.patch = patch; return b; },
          delete: () => { q.op = "delete"; return b; },
          eq: (c, v) => { q.filters.push([c, v]); return b; },
          lt: (c, v) => { q.filters.push([c, v, "lt"]); return b; },
          gte: (c, v) => { q.filters.push([c, v, "gte"]); return b; },
          lte: (c, v) => { q.filters.push([c, v, "lte"]); return b; },
          upsert: (row) => { q.op = "insert"; q.row = row; q.upsert = true; return b; },
          order: (c, o = {}) => { q.order = { c, asc: o.ascending !== false }; return b; },
          limit: (n) => { q.limit = n; return b; },
          single: () => { q.one = "single"; return b; },
          maybeSingle: () => { q.one = "maybe"; return b; },
          then: (res, rej) => Promise.resolve(run()).then(res, rej),
        };
        return b;
      },
    };
  }
  return { tables, users, log, client };
}

/** Scripted model: each step is a list of output items, or a function of the input. */
export function makeOpenAI(steps) {
  const calls = [];
  return {
    calls,
    responses: {
      create: async (params) => {
        calls.push(params);
        const step = steps.shift();
        if (!step) throw new Error("script exhausted");
        const output = typeof step === "function" ? step(params) : step;
        return { output, output_text: output.filter((o) => o.type === "message").map((o) => o.text).join("") };
      },
    },
  };
}
export const call = (name, args, id = `c${++seq}`) => ({ type: "function_call", name, call_id: id, arguments: JSON.stringify(args) });
export const say = (text) => ({ type: "message", text });

export const req = (body, token = "tok-a", extra = {}) => new Request("https://x.test/.netlify/functions/chat", {
  method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body), ...extra,
});
