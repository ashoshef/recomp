// In-memory stand-ins for Supabase and OpenAI. The fake DB deliberately does NOT enforce
// row-level security, so tests prove the function itself scopes every query by user id.
let seq = 0;
export function makeDb() {
  const tables = { food_entries: [], chat_requests: [], recomp_settings: [] };
  const unique = { food_entries: ["user_id", "client_request_id"], chat_requests: ["user_id", "request_id"] };
  const users = {}; // token -> user id
  const log = []; // every statement: {table, op, filters}

  function client(token) {
    return {
      auth: { getUser: async (t) => (users[t] ? { data: { user: { id: users[t] } }, error: null } : { data: { user: null }, error: { message: "bad jwt" } }) },
      from(table) {
        const q = { op: "select", filters: [], patch: null, row: null, one: null };
        const run = () => {
          log.push({ table, op: q.op, filters: [...q.filters], token });
          let rows = tables[table];
          const match = (r) => q.filters.every(([c, v, op]) => op === "lt" ? String(r[c]) < String(v) : String(r[c]) === String(v));
          if (q.op === "insert") {
            const cols = unique[table];
            if (cols && q.row[cols[1]] != null && rows.some((r) => cols.every((c) => r[c] === q.row[c]))) {
              return { data: null, error: { code: "23505", message: "duplicate" } };
            }
            const row = { id: table === "food_entries" ? `e${++seq}` : undefined, created_at: new Date().toISOString(), ...q.row };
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
        const finish = (hit) => q.one === "single" ? (hit[0] ? { data: hit[0], error: null } : { data: null, error: { message: "no rows" } })
          : q.one === "maybe" ? { data: hit[0] ?? null, error: null } : { data: hit, error: null };
        const b = {
          select: () => { return b; },
          insert: (row) => { q.op = "insert"; q.row = row; return b; },
          update: (patch) => { q.op = "update"; q.patch = patch; return b; },
          delete: () => { q.op = "delete"; return b; },
          eq: (c, v) => { q.filters.push([c, v]); return b; },
          lt: (c, v) => { q.filters.push([c, v, "lt"]); return b; },
          order: () => b,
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
