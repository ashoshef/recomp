/* A small per-account document store over the app_documents table.
 * Little Bowls and Little Plops keep each meal, log entry, etc. as one JSON document.
 * Row-level security limits every query to the signed-in user's own rows. */
const PAGE = 1000;   // Supabase returns at most 1000 rows per request

export function createDocs(client, app, userId) {
  let writes = 0, pending = 0;   // used to discard a read that overlapped a write

  async function readAll() {
    const docs = new Map();
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client.from("app_documents").select("id,data")
        .eq("user_id", userId).eq("app", app).order("id").range(from, from + PAGE - 1);
      if (error) throw error;
      for (const row of data) docs.set(row.id, row.data);
      if (data.length < PAGE) return docs;
    }
  }

  async function write(run) {
    writes++; pending++;
    try { const { error } = await run(); if (error) throw error; }
    finally { pending--; }
  }

  return {
    userId,
    set: (id, data) => write(() => client.from("app_documents")
      .upsert({ user_id: userId, app, id, data, updated_at: new Date().toISOString() }, { onConflict: "user_id,app,id" })),
    del: (id) => write(() => client.from("app_documents").delete().eq("user_id", userId).eq("app", app).eq("id", id)),
    /** Load everything. Resolves false, without calling onData, if a write overlapped the read. */
    async load(onData, onError) {
      const before = writes;
      try {
        const docs = await readAll();
        if (pending || writes !== before) return false;
        onData(docs);
        return true;
      } catch (err) { console.error(err); onError(err); return false; }
    },
  };
}
