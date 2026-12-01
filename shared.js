const CFG = window.SI_CONFIG || {};
const configured = !!(CFG.url && CFG.key);
const $ = s => document.querySelector(s), app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
const auth = window.supabase && CFG.url && CFG.key
  ? window.supabase.createClient(CFG.url, CFG.key)
  : null;
async function rpc(fn, args = {}) {
  const session = auth ? (await auth.auth.getSession()).data.session : null;
  const h = { apikey: CFG.key, "Content-Type": "application/json" };
  h.Authorization = "Bearer " + (session ? session.access_token : CFG.key);
  const r = await fetch(CFG.url.replace(/\/$/, "") + "/rest/v1/rpc/" + fn, { method: "POST", headers: h, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.message || j.hint)) || "Request failed");
  return j;
}
function notConnected() {
  app.innerHTML = `<h1>Signal <em>Intercept</em></h1><div class="panel"><b>Not connected to a database.</b><p style="margin:8px 0 0">Add your Supabase URL and key to config.js. See README.md.</p></div>`;
}
