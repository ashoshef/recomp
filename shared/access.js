/* Little Bowls, Little Plops and the start screen are limited to accounts in the app_access table.
 * This check only decides what to show. The database enforces the same rule on every read and write. */
export async function hasPrivateApps(client, userId) {
  const { data, error } = await client.from("app_access").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return !!data;
}
