/* The weekly plan that Little Bowls sends to Wellfed: one app_documents row per meal per day.
 * A planned meal is not a food entry. It only counts in Wellfed once it is logged there. */
const APP = "meal_plan";
const inRange = (query, userId, from, to) =>
  query.eq("user_id", userId).eq("app", APP).gte("data->>date", from).lte("data->>date", to);

export const planId = (date, mealId) => `${date}_${mealId}`;
/** Stored on the food entry, so a planned meal can be logged only once and "logged" survives a re-send. */
export const planRequestId = (id) => `plan-${id}`;

export async function readPlan(client, userId, from, to) {
  const { data, error } = await inRange(client.from("app_documents").select("id,data"), userId, from, to);
  if (error) throw error;
  return (data || []).map((row) => ({ ...row.data, id: row.id }));
}

/** Make the plan for these dates exactly `items` ({id, date, meal, name, kcal, protein, carbs, fat}). */
export async function sendPlan(client, userId, from, to, items) {
  const old = await readPlan(client, userId, from, to);
  if (items.length) {
    const updated_at = new Date().toISOString();
    const { error } = await client.from("app_documents").upsert(
      items.map(({ id, ...data }) => ({ user_id: userId, app: APP, id, data, updated_at })), { onConflict: "user_id,app,id" });
    if (error) throw error;
  }
  // Only after the new plan is safely stored: remove meals that are no longer in it.
  const keep = new Set(items.map((i) => i.id));
  const stale = old.map((i) => i.id).filter((id) => !keep.has(id));
  if (stale.length) await removePlanned(client, userId, stale);
}

export async function removePlanned(client, userId, ids) {
  const { error } = await client.from("app_documents").delete().eq("user_id", userId).eq("app", APP).in("id", ids);
  if (error) throw error;
}
