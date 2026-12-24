import { supabase } from "./supabase.js";
import { createDocs } from "./docs.js";
import { hasPrivateApps } from "./access.js";

/* Confirms who is signed in and that this account may use the private apps. The page stays
 * hidden (<body hidden>) until that is settled; everyone else is sent to Wellfed. */
export async function requirePrivateAccess() {
  const leave = (to) => { location.replace(to); return new Promise(() => {}); };   // stop while the browser navigates
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!session) return leave(location.pathname === "/" ? "/well-fed/" : "/well-fed/?next=" + encodeURIComponent(location.pathname));
    if (!(await hasPrivateApps(supabase, session.user.id))) return leave("/well-fed/");
    // Signed out (here or in another tab), or switched account: do not leave the old data on screen.
    supabase.auth.onAuthStateChange((event, now) => {
      if (event === "SIGNED_OUT" || (now && now.user.id !== session.user.id)) location.replace("/well-fed/");
    });
    document.body.hidden = false;
    return session.user;
  } catch (err) {
    console.error(err);
    document.body.textContent = "Could not connect. Check your connection and reload.";
    document.body.style.padding = "24px";
    document.body.hidden = false;
    return new Promise(() => {});
  }
}

/** Opens the signed-in user's documents for one app. */
export async function openDocs(app) {
  const user = await requirePrivateAccess();
  const docs = createDocs(supabase, app, user.id);
  const load = docs.load;
  docs.load = (onData, onError) => {
    // Pick up changes made on another device whenever the page comes back into view.
    document.addEventListener("visibilitychange", () => { if (!document.hidden) load(onData, onError); });
    return load(onData, onError);
  };
  return docs;
}
