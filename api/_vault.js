/* Account vault: single-slot accounts (e.g. Netflix Single Slot) wait here between customers.
   - Deleting an expired single-slot customer in Admin puts the account here as "needs password" (it still holds the old password so you can sign in and change it).
   - After you set the new password it becomes "ready".
   - When a customer pays for a single-slot plan, the oldest ready account is delivered automatically (login saved on their subscription).
   Passwords and PINs are encrypted with the same key as delivered logins (_cred). */
const { rest, q } = require("./_db");
const cred = require("./_cred");

const isSingle = (plan) => /single/i.test(String(plan || ""));
const lc = (s) => String(s || "").trim().toLowerCase();
const now = () => new Date().toISOString();

/* Row -> what the admin sees (secrets decrypted). */
function view(r) {
  return {
    id: r.id, service: r.service, plan: r.plan, email: r.acct_email, password: cred.dec(r.acct_pass), profile: r.acct_profile || "", pin: cred.dec(r.acct_pin),
    status: r.status, note: r.note || "", prev_customer: r.prev_customer || "", assigned_email: r.assigned_email || "", assigned_order: r.assigned_order || "",
    assigned_at: r.assigned_at || null, created_at: r.created_at, updated_at: r.updated_at,
  };
}

/* Called when a single-slot subscription is deleted in Admin: keep its account for the next customer.
   Skipped when the same customer still has a running row for that service (a renewal) or another row uses the same account. */
async function archive(sub) {
  if (!sub || !sub.acct_email || !isSingle(sub.plan)) return { state: "none" };
  const email = lc(sub.email), svc = sub.service;
  try {
    const others = (await rest("GET", `subscriptions?service=eq.${q(svc)}&id=neq.${sub.id}&select=email,acct_email,end_date,plan&limit=500`)) || [];
    const today = now().slice(0, 10);
    // Kept only when someone ELSE still uses this login, or the same customer has a later single-slot plan. The customer's own older (renewed) rows never block it.
    if (others.some((o) => (lc(o.acct_email) === lc(sub.acct_email) && lc(o.email) !== email && String(o.end_date) >= today) || (lc(o.email) === email && isSingle(o.plan) && String(o.end_date) > String(sub.end_date)))) return { state: "kept" };
  } catch (e) { /* if the check fails, still keep the account: better a duplicate than a lost login */ }
  const fields = { acct_pass: sub.acct_pass || "", acct_pin: sub.acct_pin || "", acct_profile: sub.acct_profile || "", status: "needs_password", prev_customer: lc(sub.email), assigned_email: null, assigned_order: null, assigned_sub: null, assigned_at: null, updated_at: now() };
  const ex = ((await rest("GET", `vault_accounts?service=eq.${q(svc)}&select=id,acct_email&limit=500`)) || []).find((v) => lc(v.acct_email) === lc(sub.acct_email));
  if (ex) await rest("PATCH", `vault_accounts?id=eq.${ex.id}`, fields);
  else await rest("POST", "vault_accounts", [Object.assign({ service: svc, plan: sub.plan, acct_email: sub.acct_email }, fields)], "return=minimal");
  return { state: "archived" };
}

/* Called after a paid single-slot purchase created a new subscription row. Returns the account, or null when none is ready. */
async function claim({ service, plan, subId, email, mtid }) {
  if (!isSingle(plan) || !subId) return null;
  for (let t = 0; t < 4; t++) {
    const c = ((await rest("GET", `vault_accounts?status=eq.ready&service=ilike.${q(service)}&order=updated_at.asc,id.asc&limit=1`)) || [])[0];
    if (!c) return null;
    // The status check inside the update makes the claim atomic: if another order took it first, this returns nothing and we try the next one.
    const got = (await rest("PATCH", `vault_accounts?id=eq.${c.id}&status=eq.ready`, { status: "used", assigned_email: lc(email), assigned_order: String(mtid || ""), assigned_sub: subId, assigned_at: now(), updated_at: now() }, "return=representation")) || [];
    if (!got.length) continue;
    const base = { acct_email: c.acct_email, acct_pass: c.acct_pass || "", acct_pin: c.acct_pin || "", acct_profile: c.acct_profile || "", acct_mode: "email_pass", acct_otp: false };
    let saved = false;
    for (const extra of [{ acct_changed_at: now(), acct_change: "Your login details are now available" }, {}]) {
      try { await rest("PATCH", `subscriptions?id=eq.${subId}`, Object.assign({}, base, extra)); saved = true; break; } catch (e) { console.error("vault login not saved", e && e.message); }
    }
    if (!saved) { try { await rest("PATCH", `vault_accounts?id=eq.${c.id}&status=eq.used`, { status: "ready", assigned_email: null, assigned_order: null, assigned_sub: null, assigned_at: null, updated_at: now() }); } catch (e) { /* admin can fix it by hand */ } return null; }
    return view(c);
  }
  return null;
}

module.exports = { isSingle, view, archive, claim };
