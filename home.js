import { supabase } from "/shared/supabase.js";

const $ = (id) => document.getElementById(id);
const PRIVATE = [...document.querySelectorAll("[data-private]")].map((a) => a.getAttribute("href"));
let user = null, next = null;

function show(session) {
  user = session?.user || null;
  $("who").textContent = user?.email || "";
  $("signIn").hidden = !!user;
  $("signOut").hidden = !user;
}
function openSignIn(to) {
  next = PRIVATE.includes(to) ? to : null;   // only ever continue to one of our own apps
  $("err").hidden = true;
  if (!$("dlg").open) $("dlg").showModal();
}
const fail = (message) => { $("err").textContent = message; $("err").hidden = false; };

// Little Bowls and Little Plops need an account. Wellfed has its own sign-in page with a demo.
const ready = supabase.auth.getSession().then(({ data }) => show(data.session)).catch(() => show(null));
document.querySelector("main").addEventListener("click", async (e) => {
  const app = e.target.closest("[data-private]");
  if (!app || user || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  await ready;
  if (user) location.href = app.href; else openSignIn(app.getAttribute("href"));
});

$("signIn").addEventListener("click", () => openSignIn(null));
$("close").addEventListener("click", () => $("dlg").close());
$("signOut").addEventListener("click", async () => { await supabase.auth.signOut(); show(null); });
supabase.auth.onAuthStateChange((_event, session) => show(session));

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("email").value.trim(), password = $("password").value;
  if (!email || !$("email").checkValidity()) return fail("Enter a valid email address.");
  if (!password) return fail("Enter your password.");
  $("submit").disabled = true;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    show(data.session);
    $("password").value = "";
    if (next) location.href = next; else $("dlg").close();
  } catch (err) {
    fail(err.message || "Could not sign in. Please try again.");
  } finally { $("submit").disabled = false; }
});

// Sent here by an app because nobody was signed in.
const wanted = new URLSearchParams(location.search).get("next");
if (wanted) {
  history.replaceState(null, "", "/");
  ready.then(() => { if (!PRIVATE.includes(wanted)) return; if (user) location.replace(wanted); else openSignIn(wanted); });
}
