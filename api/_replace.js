/* Replace an account: the customer keeps the subscription (dates, price, plan) but gets a new account.
   The old login details are overwritten everywhere (database, Track Accounts sheet, forwarder) and no password or PIN is kept.
   A history row (table "replacements", supabase/schema.sql) keeps only the date, the reason and the two account names with the middle hidden. */
const db = require("./_db");
const access = require("./_access");

const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const missing = (e) => /42P01|does not exist|schema cache|PGRST205/.test(String((e && e.message) || e));

/* "freefire6m@fldubai.com" -> "fr***@fldubai.com", "+8801795840362" -> "+880•••••362" */
function mask(v) {
  v = String(v || "").trim(); if (!v) return "";
  const at = v.indexOf("@");
  if (at > 0) { const l = v.slice(0, at); return l.slice(0, Math.min(2, Math.max(1, l.length - 1))) + "***" + v.slice(at); }
  const d = v.replace(/\D/g, ""); if (d.length >= 6) return (v.startsWith("+") ? "+" + d.slice(0, 3) : d.slice(0, 2)) + "•••••" + d.slice(-3);
  return v.slice(0, 2) + "***";
}
const who = (r) => r.acct_email || r.acct_phone || r.acct_family || "";

/* Everything the old account had. The vpn_* and gift_* columns are about the plan, not the account, so they stay. */
const CLEAR = { acct_email: null, acct_pass: null, acct_otp: false, acct_profile: null, acct_pin: null, acct_mode: null, acct_phone: null, acct_family: null };   // acct_devices stays: the customer's device list is theirs, not the account's

async function history(sub) {
  if (!sub) return [];
  try {
    return ((await db.rest("GET", `replacements?email=eq.${db.q(sub.email)}&service=eq.${db.q(sub.service)}&select=id,sub_id,reason,note,old_account,new_account,created_at&order=created_at.desc&limit=50`)) || [])
      .map((r) => ({ id: r.id, sub_id: r.sub_id, reason: r.reason || "", note: r.note || "", from: r.old_account || "", to: r.new_account || "", at: r.created_at }));
  } catch (e) { if (missing(e)) return []; throw e; }
}

/* Customer view: every replacement on their subscriptions, newest first. */
async function forCustomer(email) {
  try {
    return ((await db.rest("GET", `replacements?email=eq.${db.q(String(email).trim().toLowerCase())}&select=sub_id,service,plan,reason,old_account,new_account,created_at&order=created_at.desc&limit=100`)) || [])
      .map((r) => ({ sub_id: r.sub_id, service: r.service, plan: r.plan || "", reason: r.reason || "", from: r.old_account || "", to: r.new_account || "", at: r.created_at }));
  } catch (e) { if (missing(e)) return []; throw e; }
}

async function replace(req, id, body, by) {
  const cur = ((await db.rest("GET", `subscriptions?id=eq.${db.q(id)}&select=*`)) || [])[0];
  if (!cur) throw new Error("That subscription was not found.");
  const row = access.toRow(body) || {};
  if (!row.acct_devices && cur.acct_devices) row.acct_devices = cur.acct_devices;   // no devices typed in the form: the customer keeps theirs
  const nu = row.acct_email || row.acct_phone || "";
  if (!nu) throw new Error("Enter the new account's email or number.");
  const reason = clean(body.reason, 80) || "Account replaced", note = clean(body.note, 200);
  const oldWho = who(cur), newWho = who(row) || nu;
  // 1. the history row first: if the table is missing nothing is lost, the old details stay until the SQL is run
  try {
    await db.rest("POST", "replacements", [{ sub_id: cur.id, email: String(cur.email || "").toLowerCase(), service: cur.service, plan: cur.plan || null, reason, note: note || null, old_account: mask(oldWho) || null, new_account: mask(newWho), by_admin: clean(by, 40) || "admin" }], "return=minimal");
  } catch (e) {
    if (missing(e)) throw new Error("The history table is missing. Run the new lines at the bottom of supabase/schema.sql in Supabase (SQL Editor) once, then try again.");
    throw e;
  }
  // 2. old details out, new details in, and a "what changed" pop-up for the customer
  const upd = Object.assign({}, CLEAR, row, { acct_seen_at: null, acct_changed_at: new Date().toISOString(), acct_change: ["Your account was replaced", "Reason: " + reason, "New login details are shown below"].join("\n") });
  let out;
  try { out = await db.rest("PATCH", `subscriptions?id=eq.${db.q(id)}`, upd, "return=representation"); }
  catch (e) { const u2 = Object.assign({}, upd); delete u2.acct_seen_at; delete u2.acct_changed_at; delete u2.acct_change; out = await db.rest("PATCH", `subscriptions?id=eq.${db.q(id)}`, u2, "return=representation"); } // notice columns not added yet
  // 3. Track Accounts sheet: the customer moves from the old account's slot to a free slot on the new account
  try { await require("./_sheet").syncSub(cur.id); } catch (e) { console.error("replace sheet sync", e && e.message); }
  // 4. tell the customer (no login details in the email)
  let mailed = false;
  try {
    if (process.env.RESEND_API_KEY && cur.email) {
      const mail = require("./_mail"), S = mail.site(req), first = String(cur.name || "").trim().split(/\s+/)[0];
      const html = mail.layout({ req, preheader: "We replaced your " + cur.service + " account.", eyebrow: "Account replaced", title: first ? mail.esc(first) + ", your " + mail.esc(cur.service) + " account is replaced" : "Your " + mail.esc(cur.service) + " account is replaced",
        intro: "We have replaced the account behind your " + mail.esc(cur.service) + " subscription" + (reason && reason !== "Account replaced" ? " (" + mail.esc(reason.toLowerCase()) + ")" : "") + ". Your plan, price and expiry date have not changed. Your new login details are in My account, and the old account no longer works.",
        body: "", cta: [S + "/account/", "See my new login"] });
      await mail.send({ to: cur.email, subject: "Your " + cur.service + " account was replaced", html, text: "Your " + cur.service + " account was replaced. Your plan and expiry date are unchanged. See your new login details in My account: " + S + "/account/", idem: "replace-" + cur.id + "-" + Date.now() });
      mailed = true;
    }
  } catch (e) { console.error("replace email", e && e.message); }
  return { ok: true, row: out && out[0], history: await history(cur), mailed };
}

/* Everyone currently on one account (by its login email or number): used by "Replace whole account". Expired plans past the 7-day grace are left out. */
async function members(oldAcct, service) {
  const key = String(oldAcct || "").trim().toLowerCase();
  if (!key) throw new Error("Enter the old account's email or number.");
  const min = new Date(Date.now() + 6 * 3600000 - 7 * 86400000).toISOString().slice(0, 10);
  let rows;
  try { rows = (await db.rest("GET", `subscriptions?end_date=gte.${min}&select=*&order=id.asc&limit=3000`)) || []; } catch (e) { throw e; }
  const norm = (x) => String(x || "").trim().toLowerCase(), dg = (x) => String(x || "").replace(/\D/g, "").replace(/^(880|0)/, "");
  const hit = rows.filter((r) => norm(r.acct_email) === key || (dg(key).length >= 7 && dg(r.acct_phone) === dg(key)));
  const sv = (Array.isArray(service) ? service : [service]).map(norm).filter(Boolean);
  return hit.filter((r) => !sv.length || sv.includes(norm(r.service))).map((r) => { const a = access.fromRow(r); return { id: r.id, name: r.name || "", email: r.email || "", service: r.service, plan: r.plan || "", end_date: r.end_date, first_slot: !!r.first_slot, profile: a.profile || "", pin: a.pin || "", mode: a.mode, acct: r.acct_email || r.acct_phone || "" }; });
}

/* Moves every customer on the old account to the new one. body = {old, acct_* (shared new login), reason, note, members:[{id, profile, pin}]}.
   Each customer is replaced one by one (own history row, own email), first-slot customers first so they land in slot 1. */
async function replaceAccount(req, body, by) {
  if (!(Array.isArray(body.service) ? body.service.length : String(body.service || "").trim())) throw new Error("Choose which service to replace.");
  const list = Array.isArray(body.members) ? body.members.slice(0, 12) : [];
  if (!list.length) throw new Error("There are no customers to move.");
  const found = await members(body.old, body.service), ok = new Set(found.map((m) => String(m.id)));
  const order = list.filter((m) => ok.has(String(m.id))).sort((a, b) => (found.find((x) => String(x.id) === String(b.id)).first_slot ? 1 : 0) - (found.find((x) => String(x.id) === String(a.id)).first_slot ? 1 : 0));
  if (!order.length) throw new Error("Those customers are not on that account any more.");
  const shared = Object.assign({}, body); delete shared.members; delete shared.old; delete shared.service;
  const done = [], failed = [];
  for (const m of order) {
    try { await replace(req, m.id, Object.assign({}, shared, { acct_profile: clean(m.profile, 60), acct_pin: clean(m.pin, 20) }), by); done.push(m.id); }
    catch (e) { failed.push({ id: m.id, error: String(e.message || "failed").slice(0, 160) }); if (/history table is missing/.test(e.message)) break; }
  }
  return { ok: !failed.length, done: done.length, failed };
}

module.exports = { replace, history, forCustomer, mask, members, replaceAccount };
