import { supabase } from "./supabase.js";
import { createDocs } from "./docs.js";

/* Opens the signed-in user's documents for one app. Signed-out visitors go to the
 * start screen, which brings them back here after they sign in. */
export async function openDocs(app) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.replace("/?next=" + encodeURIComponent(location.pathname));
    return new Promise(() => {});   // stop here while the browser navigates
  }
  // Signed out (here or in another tab), or switched account: do not leave the old data on screen.
  supabase.auth.onAuthStateChange((event, now) => {
    if (event === "SIGNED_OUT" || (now && now.user.id !== session.user.id)) location.replace("/");
  });

  const docs = createDocs(supabase, app, session.user.id);
  const load = docs.load;
  docs.load = (onData, onError) => {
    // Pick up changes made on another device whenever the page comes back into view.
    document.addEventListener("visibilitychange", () => { if (!document.hidden) load(onData, onError); });
    return load(onData, onError);
  };
  return docs;
}
