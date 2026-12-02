/* Recomp Coach chat panel. Talks to /.netlify/functions/chat with the Supabase access token. */
const ENDPOINT = "/.netlify/functions/chat";
const STORE_KEY = "recomp-coach-chat-v1";
const MAX_HISTORY = 20;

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

export function initChat({ getToken, onDataChanged }) {
  const log = $("chatLog"), input = $("chatInput"), send = $("chatSend");
  let messages = [];   // {role, content}
  let busy = false;

  try { messages = JSON.parse(sessionStorage.getItem(STORE_KEY) || "[]"); } catch { messages = []; }
  const save = () => { try { sessionStorage.setItem(STORE_KEY, JSON.stringify(messages.slice(-60))); } catch { /* storage unavailable */ } };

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
    if (!messages.length) bubble("assistant", "Hi! Tell me what you ate and I'll estimate the macros, save it to your log, and keep you on track for protein.");
    messages.forEach((m) => bubble(m.role, m.content));
    $("chatSuggest").classList.toggle("hidden", messages.length > 0);
  }

  function autosize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; }
  function setBusy(v) { busy = v; send.disabled = v; input.disabled = v; if (!v) input.focus(); }

  async function request(text, requestId) {
    const token = await getToken();
    if (!token) throw new Error("Please sign in again to use Recomp Coach.");
    const history = messages.slice(0, -1).slice(-MAX_HISTORY);
    let res;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: text, request_id: requestId, history }),
      });
    } catch { throw new Error("Couldn't reach the server. Check your connection and retry."); }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON */ }
    if (!res.ok) throw new Error(data?.error || `Something went wrong (${res.status}).`);
    return data;
  }

  async function submit(text, requestId = newId()) {
    if (busy) return;
    setBusy(true);
    const typing = bubble("assistant", "", "typing");
    typing.innerHTML = '<span class="dots" aria-label="Coach is thinking"><i></i><i></i><i></i></span>';
    try {
      const data = await request(text, requestId);
      typing.remove();
      messages.push({ role: "assistant", content: data.reply });
      save();
      bubble("assistant", data.reply);
      if (data.mutated) onDataChanged?.();
    } catch (err) {
      typing.remove();
      const el = bubble("assistant", err.message, "error");
      const retry = document.createElement("button");
      retry.type = "button"; retry.className = "btn small"; retry.textContent = "Retry";
      // Same request id: if the first attempt actually completed, the server replays it instead of logging twice.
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
    save();
    $("chatSuggest").classList.add("hidden");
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
  $("chatClear").addEventListener("click", () => { if (busy) return; messages = []; save(); renderAll(); });

  renderAll();
}
