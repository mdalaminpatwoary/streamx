/* Pass a changed account password on to the customers running on that login: their subscription login (shown in My account),
   the Track Accounts sheet, a bell notice and an email. The email never contains the password, it points to My account.
   Used by Admin > Account log and Admin > Vault (shared Netflix / HBO accounts). */
const db = require("./_db");
const lc = (x) => String(x || "").trim().toLowerCase();

/* Running customers on one login (OTP customers have no password, so they are left out). */
async function members(service, acctEmail, share) {
  const today = require("./_subs").dhakaToday();
  const rows = (await db.rest("GET", `subscriptions?service=eq.${db.q(service)}&acct_email=not.is.null&end_date=gte.${today}${share ? "&plan=ilike.*share*" : ""}&select=id,email,name,plan,end_date,acct_email,acct_mode&order=end_date.asc&limit=2000`)) || [];
  return rows.filter((r) => lc(r.acct_email) === lc(acctEmail) && r.acct_mode !== "email_otp");
}

/* encPass is the already-encrypted password (from _cred.enc). Returns the counts; never throws. */
async function push(req, o) {
  const out = { customers: 0, updated: 0, emailed: 0, failed: 0, synced: 0 };
  try {
    const mine = await members(o.service, o.acctEmail, o.share);
    out.customers = mine.length;
    if (!mine.length) return out;
    const ids = `subscriptions?id=in.(${mine.map((r) => parseInt(r.id, 10)).join(",")})`;
    /* also raise the "your login details changed" note on the subscription card (shown until the customer has seen it) */
    try { await db.rest("PATCH", ids, { acct_pass: o.encPass, acct_seen_at: null, acct_changed_at: new Date().toISOString(), acct_change: "Your password was updated\nThe new login details are shown below" }, "return=minimal"); }
    catch (e) { await db.rest("PATCH", ids, { acct_pass: o.encPass }, "return=minimal"); }
    out.updated = mine.length;
    const byMail = new Map(); mine.forEach((r) => { const k = lc(r.email); if (k && !byMail.has(k)) byMail.set(k, r); });
    const list = [...byMail.values()];
    await require("./_alerts").add(list.map((r) => ({ email: r.email, title: "Your " + o.service + " login was updated", message: "We updated the password for your " + o.service + " account. Open this subscription in My account to see the new login." })));
    const mail = require("./_mail");
    for (let i = 0; i < list.length; i += 5) {
      const res = await Promise.allSettled(list.slice(i, i + 5).map((r) => { const m = mail.loginUpdated(req, { email: r.email, name: r.name, service: o.service }); return mail.send({ to: r.email, subject: m.subject, html: m.html, text: m.text, idem: "login-" + (o.key || "x") + "-" + lc(r.email) + "-" + Date.now() }); }));
      res.forEach((x) => { if (x.status === "fulfilled") out.emailed++; else out.failed++; });
    }
    /* keep the Track Accounts sheet in step (optional: it is skipped when the sheet is not set up) */
    const sheet = require("./_sheet");
    if (!sheet.enabled() && !sheet.trackOn()) out.synced = null;   // no sheet connected: nothing to report
    else for (let i = 0; i < mine.length; i += 3) {
      const res = await Promise.allSettled(mine.slice(i, i + 3).map((r) => sheet.syncSub(r.id)));
      res.forEach((x) => { if (x.status === "fulfilled" && x.value !== false) out.synced++; });
    }
  } catch (e) { out.error = String((e && e.message) || e).slice(0, 120); }
  return out;
}

const summary = (n) => n.customers + " customer(s) updated, " + n.emailed + " emailed" + (n.failed ? ", " + n.failed + " email(s) failed" : "") + (n.error ? ", error: " + n.error : "");
module.exports = { members, push, summary };
