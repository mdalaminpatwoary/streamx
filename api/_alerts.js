/* Bell notices for one customer (table customer_alerts, supabase/schema.sql). Shown in My account for 30 days. */
const db = require("./_db");
const missing = (e) => /42P01|does not exist|schema cache|PGRST205/.test(String((e && e.message) || e));
const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

async function add(rows) {
  const list = (rows || []).filter((r) => r && r.email).map((r) => ({ email: String(r.email).trim().toLowerCase(), title: clean(r.title, 120), message: clean(r.message, 400), kind: r.kind || "important" }));
  if (!list.length) return 0;
  try { await db.rest("POST", "customer_alerts", list, "return=minimal"); return list.length; }
  catch (e) { if (missing(e)) return 0; throw e; }
}

async function forEmail(email) {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  try {
    return ((await db.rest("GET", `customer_alerts?email=eq.${db.q(String(email || "").trim().toLowerCase())}&created_at=gte.${db.q(since)}&select=id,title,message,kind,created_at&order=created_at.desc&limit=20`)) || [])
      .map((r) => ({ id: "ca" + r.id, title: r.title, message: r.message || "", kind: r.kind || "important", at: r.created_at }));
  } catch (e) { if (missing(e)) return []; throw e; }
}

module.exports = { add, forEmail };
