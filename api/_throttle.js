/* Failed-login limiter for the admin API: 8 wrong keys from one address in 15 minutes locks that address out for the rest of the window.
   Uses the admin_attempts table when it exists (shared by every server instance); falls back to memory per instance if the SQL has not been run yet. */
const db = require("./_db");
const MAX = 8, WINDOW = 15 * 60 * 1000;
const mem = new Map();
let tableOk = true;

/* The site sits behind Cloudflare, so the connecting address Vercel sees is a Cloudflare server, shared by many visitors. The real visitor is in cf-connecting-ip,
   but anyone could send that header themselves, so it is trusted only when the request really came through Cloudflare (peer address inside Cloudflare's published ranges). */
const CF4 = ["173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22"];
const v4 = (ip) => { const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip); return m ? ((+m[1] << 24) >>> 0) + (+m[2] << 16) + (+m[3] << 8) + +m[4] : null; };
const fromCloudflare = (ip) => {
  if (/^(2400:cb00|2606:4700|2803:f800|2405:b500|2405:8100|2a06:98c0|2c0f:f248):/i.test(ip)) return true;
  const n = v4(ip); if (n === null) return false;
  return CF4.some((c) => { const [b, l] = c.split("/"), base = v4(b), size = Math.pow(2, 32 - +l); return n >= base && n < base + size; });
};
const ipOf = (req) => {
  const peer = String(req.headers["x-real-ip"] || String(req.headers["x-forwarded-for"] || "").split(",")[0] || "").trim();
  const cf = String(req.headers["cf-connecting-ip"] || "").trim();
  const ip = cf && fromCloudflare(peer) ? cf : String(req.headers["x-vercel-forwarded-for"] || peer || "unknown").split(",")[0].trim();
  return ip.slice(0, 64) || "unknown";
};

async function load(ip) {
  if (tableOk) {
    try { const r = await db.rest("GET", `admin_attempts?ip=eq.${db.q(ip)}&select=n,first_at`); return r && r[0] ? { n: r[0].n, t: Date.parse(r[0].first_at) } : null; }
    catch (e) { if (/admin_attempts|42P01|PGRST205/.test(String(e && e.message))) tableOk = false; }
  }
  return mem.get(ip) || null;
}
/* Returns seconds left if this address is locked out, otherwise 0. */
const OK = new Map();   // addresses seen as "not locked" a moment ago: a page that fires a dozen calls at once asks the database once, not a dozen times
async function locked(ip) {
  const seen = OK.get(ip);
  if (seen && Date.now() - seen < 4000) return 0;
  const r = await load(ip);
  if (!r || Date.now() - r.t >= WINDOW || r.n < MAX) { OK.set(ip, Date.now()); if (OK.size > 2000) OK.clear(); return 0; }
  return Math.ceil((r.t + WINDOW - Date.now()) / 1000);
}
async function fail(ip) {
  OK.delete(ip);
  const r = await load(ip), fresh = !r || Date.now() - r.t >= WINDOW, n = fresh ? 1 : r.n + 1, t = fresh ? Date.now() : r.t;
  if (tableOk) {
    try { await db.rest("POST", "admin_attempts?on_conflict=ip", [{ ip, n, first_at: new Date(t).toISOString() }], "resolution=merge-duplicates,return=minimal"); return; }
    catch (e) { if (/admin_attempts|42P01|PGRST205/.test(String(e && e.message))) tableOk = false; }
  }
  mem.set(ip, { n, t });
}
async function clear(ip) {
  mem.delete(ip);
  if (tableOk) { try { await db.rest("DELETE", `admin_attempts?ip=eq.${db.q(ip)}`); } catch (e) { /* optional */ } }
}
/* Counts one request for `key` (e.g. "login:1.2.3.4") and returns the seconds to wait if more than `max` came in `windowMs`, otherwise 0.
   Shares the admin_attempts table; falls back to memory per instance. It never blocks a request because of its own error. */
async function hit(key, max, windowMs) {
  try {
    const r = await load(key), fresh = !r || Date.now() - r.t >= windowMs, n = fresh ? 1 : r.n + 1, t = fresh ? Date.now() : r.t;
    if (!fresh && r.n >= max) return Math.ceil((r.t + windowMs - Date.now()) / 1000);
    if (tableOk) {
      try { await db.rest("POST", "admin_attempts?on_conflict=ip", [{ ip: key, n, first_at: new Date(t).toISOString() }], "resolution=merge-duplicates,return=minimal"); return 0; }
      catch (e) { if (/admin_attempts|42P01|PGRST205/.test(String(e && e.message))) tableOk = false; }
    }
    mem.set(key, { n, t }); if (mem.size > 5000) mem.clear();
  } catch (e) { console.error("throttle fell back (limit not enforced)", key.split(":")[0], e && e.message); /* fail open */ }
  return 0;
}
module.exports = { ipOf, locked, fail, clear, hit };
