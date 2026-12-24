import test from "node:test";
import assert from "node:assert/strict";
import { createDocs } from "../shared/docs.js";

// Just enough of the Supabase client for createDocs. `gate` delays reads so a write can overlap one.
function fakeClient(rows, { gate, error } = {}) {
  const calls = [];
  class Q {
    constructor() { this.f = {}; }
    select() { this.op = "select"; return this; }
    upsert(row, opts) { this.op = "upsert"; this.row = row; this.opts = opts; return this; }
    delete() { this.op = "delete"; return this; }
    eq(k, v) { this.f[k] = v; return this; }
    order() { return this; }
    range(a, b) { this.r = [a, b]; return this; }
    async run() {
      calls.push(this);
      if (error) return { data: null, error };
      if (this.op === "select") {
        if (gate) await gate;
        const all = rows.filter((x) => Object.entries(this.f).every(([k, v]) => x[k] === v));
        return { data: all.slice(this.r[0], this.r[1] + 1), error: null };
      }
      return { error: null };
    }
    then(a, b) { return this.run().then(a, b); }
  }
  return { calls, from: (t) => { assert.equal(t, "app_documents"); return new Q(); } };
}
const row = (id, over = {}) => ({ user_id: "u1", app: "little_plops", id, data: { id }, ...over });

test("load returns only this account's documents for this app, past the 1000-row page limit", async () => {
  const rows = Array.from({ length: 2300 }, (_, i) => row("e" + i));
  rows.push(row("other-user", { user_id: "u2" }), row("other-app", { app: "little_bowls" }));
  let docs;
  assert.equal(await createDocs(fakeClient(rows), "little_plops", "u1").load((d) => { docs = d; }), true);
  assert.equal(docs.size, 2300);
  assert.ok(!docs.has("other-user") && !docs.has("other-app"));
});

test("a read that overlaps a write is discarded so it cannot undo the newer value", async () => {
  let open; const gate = new Promise((r) => { open = r; });
  const store = createDocs(fakeClient([row("a")], { gate }), "little_plops", "u1");
  let applied = false;
  const read = store.load(() => { applied = true; });
  await store.set("a", { v: 2 });
  open();
  assert.equal(await read, false);
  assert.equal(applied, false);
});

test("writes are stamped with the account and app; errors reach the caller", async () => {
  const c = fakeClient([]);
  await createDocs(c, "little_bowls", "u1").set("m-1", { k: "meal" });
  assert.equal(c.calls[0].row.user_id, "u1");
  assert.equal(c.calls[0].row.app, "little_bowls");
  assert.equal(c.calls[0].opts.onConflict, "user_id,app,id");
  const bad = createDocs(fakeClient([], { error: new Error("offline") }), "little_bowls", "u1");
  await assert.rejects(bad.set("m-1", {}), /offline/);
  await assert.rejects(bad.del("m-1"), /offline/);
});
