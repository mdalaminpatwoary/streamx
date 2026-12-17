/* Reads the shared inbox through a read-only Google Apps Script (scripts/mail-inbox.gs).
   Needs INBOX_WEBHOOK_URL and INBOX_WEBHOOK_SECRET. Mail contents are never stored or logged here. */
const on = () => !!process.env.INBOX_WEBHOOK_URL && !!process.env.INBOX_WEBHOOK_SECRET;

async function call(payload) {
  if (!on()) return { setup: true };
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(process.env.INBOX_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ secret: process.env.INBOX_WEBHOOK_SECRET }, payload)), redirect: "follow", signal: ctl.signal });
    const txt = await r.text();
    let j = null; try { j = JSON.parse(txt); } catch (e) { /* not JSON */ }
    if (j && j.ok) return j;
    return { error: j && j.error ? "The inbox script said: " + j.error : "The inbox script did not answer (HTTP " + r.status + "). Check the web app URL and that access is set to Anyone." };
  } catch (e) { return { error: "Could not reach the inbox script: " + String((e && e.message) || "unknown").slice(0, 80) }; }
  finally { clearTimeout(t); }
}
module.exports = { call, on };
