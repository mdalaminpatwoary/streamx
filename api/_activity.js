/* Admin activity log: one line per change made from the admin panel (never passwords, PINs or codes). Best effort: a failed log never blocks the change itself. */
const db = require("./_db");
const cred = require("./_cred");
const t = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
async function log(action, o) {
  try {
    o = o || {};
    await db.rest("POST", "admin_activity", [{ action: t(action, 40), email: t(o.email, 120) || null, name: t(o.name, 80) || null, service: t(o.service, 80) || null, sub_id: o.sub_id > 0 ? o.sub_id : null, detail: t(o.detail, 600) || null }], "return=minimal");
  } catch (e) { console.error("activity not logged", e && e.message); }
}
/* Readable list of what changed between a purchase row and the update (login details are named, never shown). */
const LABEL = { name: "Name", email: "Email", phone: "Mobile", service: "Service", plan: "Plan", months: "Months", start_date: "Start", end_date: "Expiry", price: "Total paid", pay_method: "Paid with", txn_id: "Transaction ID", channel: "Sold through", notes: "Note", first_slot: "First slot", unpaid: "Unpaid", pay_due: "Pay by", source: "Source", refund_amount: "Refund" };
function diff(before, upd) {
  const out = [];
  Object.keys(LABEL).forEach((k) => {
    if (upd[k] === undefined) return;
    const a = before ? before[k] : null, b = upd[k];
    if (String(a == null ? "" : a) === String(b == null ? "" : b)) return;
    out.push(LABEL[k] + ": " + (a == null || a === "" ? "empty" : t(a, 140)) + " → " + (b == null || b === "" ? "empty" : t(b, 140)));
  });
  /* Login details: say WHICH part changed. The login email, phone, profile name and family mail are shown (they are identifiers, not secrets); a password or PIN is only named as changed, never shown. */
  const lg = [], was = (k) => (before ? before[k] : null), same = (k) => String(was(k) == null ? "" : was(k)) === String(upd[k] == null ? "" : upd[k]);
  [["acct_email", "Login email"], ["acct_phone", "Login phone"], ["acct_profile", "Profile"], ["acct_family", "Family mail"]].forEach(([k, lab]) => {
    if (upd[k] === undefined || same(k)) return;
    lg.push(lab + ": " + (was(k) ? t(was(k), 80) : "empty") + " → " + (upd[k] ? t(upd[k], 80) : "empty"));
  });
  /* Stored secrets are encrypted with a fresh random value each time, so the two texts always differ: compare what they hold once decrypted. */
  const sec = (k) => (upd[k] !== undefined && String(upd[k]) !== "" && cred.dec(upd[k]) !== cred.dec(was(k)));
  if (sec("acct_pass")) lg.push("Password changed");
  if (sec("acct_pin")) lg.push("PIN changed");
  if (lg.length) lg.forEach((x) => out.push(x));
  else if (Object.keys(upd).some((k) => /^acct_/.test(k) && k !== "acct_changed_at")) out.push("Login details saved again, nothing new");
  return out;
}
function actionOf(before, upd, d) {
  if (upd.unpaid === false && before && before.unpaid) return "Marked paid";
  if (upd.refund_amount !== undefined && Number(upd.refund_amount) > 0) return "Refund";
  if (upd.end_date !== undefined && before && upd.end_date !== before.end_date && d.length === 1) return upd.end_date > before.end_date ? "Expiry extended" : "Expiry shortened";
  if (upd.plan !== undefined && before && upd.plan !== before.plan) return "Plan changed";
  if (upd.service !== undefined && before && upd.service !== before.service) return "Service changed";
  return "Edited";
}
module.exports = { log, diff, actionOf };
