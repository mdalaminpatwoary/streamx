/* Reads the shared inbox through a read-only Google Apps Script (scripts/mail-inbox.gs).
   Needs INBOX_WEBHOOK_URL and INBOX_WEBHOOK_SECRET.
   Mail is never written to a database or logged. To make Mail fast, answers are kept in this server instance's memory
   for a few seconds (lists 15 s, opened mails 3 min), and identical requests that arrive together share one call to Google. */
const on = () => !!process.env.INBOX_WEBHOOK_URL && !!process.env.INBOX_WEBHOOK_SECRET;

const MEM = new Map(), INF = new Map(), MAX = 80;
const ttl = (p) => (p.action === "get" ? 180000 : p.action === "list" ? 15000 : 0);
const keyOf = (p) => [p.action, p.id || "", p.q || "", p.start || 0, p.limit || 0].join("\u0001");

async function raw(payload) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(process.env.INBOX_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ secret: process.env.INBOX_WEBHOOK_SECRET }, payload)), redirect: "follow", signal: ctl.signal });
    const txt = await r.text();
    let j = null; try { j = JSON.parse(txt); } catch (e) { /* not JSON */ }
    if (j && j.ok) return j;
    if (j && j.error) return { error: "The inbox script said: " + j.error };
    if (r.status === 403 || /Authorization needed|Sign in|accounts\.google\.com/i.test(txt.slice(0, 4000))) return { error: "Google refused the request (HTTP " + r.status + "). Open the web app URL once while signed in as the inbox, authorise the script, and check the deployment says Who has access: Anyone." };
    if (r.status === 404) return { error: "The inbox script URL was not found (HTTP 404). Copy the Web app URL ending in /exec into INBOX_WEBHOOK_URL and redeploy." };
    return { error: "The inbox script did not answer (HTTP " + r.status + "). Check the web app URL and that access is set to Anyone." };
  } catch (e) { return { error: e && e.name === "AbortError" ? "The inbox script took too long to answer. Try again." : "Could not reach the inbox script: " + String((e && e.message) || "unknown").slice(0, 80) }; }
  finally { clearTimeout(t); }
}

async function call(payload, opt) {
  if (!on()) return { setup: true };
  const fresh = !!(opt && opt.fresh), life = ttl(payload), k = keyOf(payload);
  if (life && !fresh) {
    const hit = MEM.get(k);
    if (hit && Date.now() - hit.t < life) return hit.v;
    if (INF.has(k)) return INF.get(k);
  }
  const p = raw(fresh ? Object.assign({ fresh: 1 }, payload) : payload).then((v) => {
    INF.delete(k);
    if (life && v && v.ok) {
      MEM.set(k, { t: Date.now(), v });
      if (MEM.size > MAX) { const old = [...MEM.keys()][0]; MEM.delete(old); }
    }
    return v;
  }, (e) => { INF.delete(k); throw e; });
  if (life) INF.set(k, p);
  return p;
}
module.exports = { call, on };
