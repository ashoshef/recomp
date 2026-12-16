/* Wellfed Coach chat panel.
 * - Sending a message goes through /.netlify/functions/chat (it stores both turns and reads memory itself).
 * - Listing, resuming and deleting conversations use the signed-in Supabase client directly;
 *   Row Level Security limits every one of those queries to the current user's own rows. */
const ENDPOINT = "/.netlify/functions/chat";
const SHOW_MESSAGES = 200;
const LIST_LIMIT = 30;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Minimal, safe formatting: escape first, then **bold**, "- " bullets and line breaks.
function format(text) {
  const lines = esc(text).split("\n");
  let out = "", inList = false;
  for (const raw of lines) {
    const line = raw.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    const bullet = /^\s*[-•*]\s+(.*)$/.exec(line);
    if (bullet) { if (!inList) { out += "<ul>"; inList = true; } out += `<li>${bullet[1]}</li>`; continue; }
    if (inList) { out += "</ul>"; inList = false; }
    out += line.trim() ? `<p>${line}</p>` : "";
  }
  return out + (inList ? "</ul>" : "");
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
const newUuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16);
}));

export function initChat({ db, getToken, getUserId, onDataChanged, demoReply, onSkipIntro, onProfileSaved }) {
  const log = $("chatLog"), input = $("chatInput"), send = $("chatSend"), panel = $("chatHistory");
  let conversationId = newUuid();   // a brand-new chat only exists in the database after its first message
  let messages = [];                // {role, content}
  let busy = false;
  let intro = false;                // first-time intro in progress (also started from the account menu)

  const hr = new Date().getHours();
  const hello = hr < 5 ? "Burning the midnight oil?" : hr < 12 ? "Good morning!" : hr < 18 ? "Good afternoon!" : "Good evening!";
  const WELCOME = hello + " Ask me anything about nutrition, meal planning, training or recovery, or just tell me what you ate and I'll estimate the macros and log it.";

  const INTRO_WELCOME = "Welcome to **Wellfed**! I'm your coach. Let's get you set up so I can estimate how many calories you burn in a day (your TDEE).\n\nTell me a bit about yourself:\n- Your height and current weight\n- Your age and sex assigned at birth (only used for the metabolism math)\n- How active you are\n- What you're hoping to achieve\n\nShare it all at once or one piece at a time. This is general information, not medical advice. You can skip with the button below and set it up later from the Targets page.";

  function bubble(role, content, extraClass = "") {
    const el = document.createElement("div");
    el.className = `msg ${role} ${extraClass}`.trim();
    if (role === "assistant") el.innerHTML = format(content); else el.textContent = content;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }
  function renderAll() {
    log.innerHTML = "";
    if (!messages.length) bubble("assistant", intro ? INTRO_WELCOME : WELCOME);
    messages.forEach((m) => bubble(m.role, m.content));
    $("chatSuggest").classList.toggle("hidden", messages.length > 0 || intro);
    $("chatIntro").classList.toggle("hidden", !intro);
  }

  function autosize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; }
  function setBusy(v) { busy = v; send.disabled = v; input.disabled = v; if (!v) input.focus(); }
  const notice = (text) => { const el = bubble("assistant", text, "error"); return el; };

  /* ----- conversations ----- */
  function newChat() {
    conversationId = newUuid(); messages = [];
    renderAll(); closeHistory();
  }

  async function openConversation(id) {
    const { data, error } = await db.from("chat_messages").select("role,content")
      .eq("conversation_id", id).order("id", { ascending: false }).limit(SHOW_MESSAGES);
    if (error) { notice("Couldn't load that conversation. Please try again."); return; }
    conversationId = id;
    messages = (data || []).reverse();
    renderAll(); closeHistory();
  }

  async function listConversations() {
    const { data, error } = await db.from("chat_conversations").select("id,title,updated_at")
      .order("updated_at", { ascending: false }).limit(LIST_LIMIT);
    if (error) throw error;
    return data || [];
  }

  async function renderHistory() {
    panel.innerHTML = '<p class="muted chat-hist-empty">Loading…</p>';
    let rows;
    try { rows = await listConversations(); } catch { panel.innerHTML = '<p class="muted chat-hist-empty">Couldn\'t load your conversations.</p>'; return; }
    panel.innerHTML = "";
    if (!rows.length) { panel.innerHTML = '<p class="muted chat-hist-empty">No saved conversations yet.</p>'; return; }
    const list = document.createElement("ul"); list.className = "chat-hist-list";
    for (const c of rows) {
      const li = document.createElement("li");
      li.className = c.id === conversationId ? "current" : "";
      const open = document.createElement("button");
      open.type = "button"; open.className = "chat-hist-open";
      open.innerHTML = `<span class="chat-hist-title">${esc(c.title)}</span><span class="chat-hist-date">${esc(new Date(c.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }))}</span>`;
      open.addEventListener("click", () => { if (!busy) openConversation(c.id); });
      const del = document.createElement("button");
      del.type = "button"; del.className = "icon-btn chat-hist-del"; del.textContent = "✕";
      del.setAttribute("aria-label", `Delete conversation: ${c.title}`);
      del.addEventListener("click", async () => {
        if (busy || !confirm("Delete this conversation? This can't be undone.")) return;
        const { error } = await db.from("chat_conversations").delete().eq("id", c.id).eq("user_id", getUserId());
        if (error) { notice("Couldn't delete that conversation."); return; }
        if (c.id === conversationId) { conversationId = newUuid(); messages = []; renderAll(); }
        renderHistory();
      });
      li.append(open, del); list.appendChild(li);
    }
    const clear = document.createElement("button");
    clear.type = "button"; clear.className = "btn ghost small chat-hist-clear"; clear.textContent = "Clear all history";
    clear.addEventListener("click", async () => {
      if (busy || !confirm("Delete ALL your Wellfed Coach conversations? This can't be undone. Your food log and profile are not affected.")) return;
      const { error } = await db.from("chat_conversations").delete().eq("user_id", getUserId());
      if (error) { notice("Couldn't clear your history."); return; }
      conversationId = newUuid(); messages = []; renderAll(); renderHistory();
    });
    panel.append(list, clear);
  }

  function closeHistory() { panel.classList.add("hidden"); $("chatHistoryBtn").setAttribute("aria-expanded", "false"); }
  function toggleHistory() {
    const open = panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !open);
    $("chatHistoryBtn").setAttribute("aria-expanded", String(open));
    if (open) renderHistory();
  }

  /* ----- sending ----- */
  async function request(text, requestId) {
    if (demoReply?.()) return demoReply()(text);   // demo mode: scripted, no server
    const token = await getToken();
    if (!token) throw new Error("Please sign in again to use Wellfed Coach.");
    let res;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: text, request_id: requestId, conversation_id: conversationId, onboarding: intro }),
      });
    } catch { throw new Error("Couldn't reach the server. Check your connection and retry."); }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON */ }
    if (!res.ok) throw new Error(data?.error || `Something went wrong (${res.status}).`);
    return data;
  }

  async function submit(text, requestId = newId()) {
    if (busy) return;
    const convoAtSend = conversationId;
    setBusy(true);
    const typing = bubble("assistant", "", "typing");
    typing.innerHTML = '<span class="dots" aria-label="Coach is thinking"><i></i><i></i><i></i></span>';
    try {
      const data = await request(text, requestId);
      typing.remove();
      if (convoAtSend !== conversationId) return;   // the user switched chats meanwhile; it is saved server-side
      messages.push({ role: "assistant", content: data.reply });
      bubble("assistant", data.reply);
      if (data.mutated) onDataChanged?.();
      if (data.profile_saved) { intro = false; $("chatIntro").classList.add("hidden"); onProfileSaved?.(); }
    } catch (err) {
      typing.remove();
      const el = bubble("assistant", err.message, "error");
      const retry = document.createElement("button");
      retry.type = "button"; retry.className = "btn small"; retry.textContent = "Retry";
      // Same request id: if the first attempt actually completed, the server replays it instead of repeating it.
      retry.addEventListener("click", () => { el.remove(); setBusy(false); submit(text, requestId); });
      el.appendChild(retry);
    } finally {
      if (busy) setBusy(false);
    }
  }

  function post() {
    const text = input.value.trim();
    if (!text || busy) return;
    input.value = ""; autosize();
    messages.push({ role: "user", content: text });
    $("chatSuggest").classList.add("hidden");
    closeHistory();
    bubble("user", text);
    submit(text);
  }

  $("chatForm").addEventListener("submit", (e) => { e.preventDefault(); post(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); post(); }
  });
  input.addEventListener("input", autosize);
  $("chatSuggest").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    input.value = b.textContent.replace(/^Log: /, ""); autosize(); post();
  });
  $("chatNew").addEventListener("click", () => { if (!busy) newChat(); });
  $("chatHistoryBtn").addEventListener("click", toggleHistory);
  $("chatSkipIntro").addEventListener("click", async () => {
    if (busy) return;
    try { await onSkipIntro?.(); } catch { notice("Couldn't skip just now. Please try again."); return; }
    intro = false;
    if (!messages.length) renderAll(); else $("chatIntro").classList.add("hidden");
  });

  renderAll();

  return {
    /** Start the first-time intro. fresh=true opens a brand-new chat for it (used from the account menu). */
    beginIntro({ fresh = false } = {}) {
      if (busy) return;
      if (fresh) { conversationId = newUuid(); messages = []; closeHistory(); }
      intro = true;
      renderAll();
    },
    /** Call after sign-in: resume the most recent conversation, if there is one. */
    async start() {
      try {
        const [latest] = await db.from("chat_conversations").select("id").order("updated_at", { ascending: false }).limit(1)
          .then(({ data, error }) => { if (error) throw error; return data || []; });
        if (latest && !messages.length) await openConversation(latest.id);
      } catch { /* start with a fresh chat; history can still be opened manually */ }
    },
  };
}
