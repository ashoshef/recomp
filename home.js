import { supabase } from "/shared/supabase.js";
import { requirePrivateAccess } from "/shared/session.js";

const user = await requirePrivateAccess();   // testers and signed-out visitors go to Wellfed
document.getElementById("who").textContent = user.email || "";
document.getElementById("signOut").addEventListener("click", () => supabase.auth.signOut());
