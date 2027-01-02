/* Account vault: single-slot accounts (e.g. Netflix Single Slot) wait here between customers.
   - Deleting an expired single-slot customer in Admin puts the account here as "needs password" (it still holds the old password so you can sign in and change it).
   - After you set the new password it becomes "ready".
   - When a customer pays for a single-slot plan, the oldest ready account is delivered automatically (login saved on their subscription).
   Passwords and PINs are encrypted with the same key as delivered logins (_cred). */
const { rest, q } = require("./_db");
const cred = require("./_cred");

const isSingle = (plan) => /single/i.test(String(plan || ""));
/* A single-slot Netflix login: a "Single Slot" plan, or the Netflix half of Entertainment Combo Pack 3 (its plan name has no "single" in it). */
const isSlot = (plan) => isSingle(plan) || /^pack\s*3\b.*netflix/i.test(String(plan || ""));
const lc = (s) => String(s || "").trim().toLowerCase();
const now = () => new Date().toISOString();

/* Row -> what the admin sees (secrets decrypted). */
function view(r) {
  return {
    id: r.id, service: r.service, plan: r.plan, email: r.acct_email, password: cred.dec(r.acct_pass), locked: !!(r.acct_pass && !cred.dec(r.acct_pass)), profile: r.acct_profile || "", pin: cred.dec(r.acct_pin),
    status: r.status, auto: r.auto_deliver !== false, note: r.note || "", prev_customer: r.prev_customer || "", assigned_email: r.assigned_email || "", assigned_order: r.assigned_order || "",
    assigned_at: r.assigned_at || null, created_at: r.created_at, updated_at: r.updated_at,
  };
}

/* Called when a single-slot subscription is deleted in Admin: keep its account for the next customer.
   Skipped when the same customer still has a running row for that service (a renewal) or another row uses the same account. */
async function archive(sub) {
  if (!sub || !sub.acct_email || !isSlot(sub.plan)) return { state: "none" };
  const combo = !isSingle(sub.plan), email = lc(sub.email), svc = combo ? "Netflix" : sub.service, vplan = combo ? "Single Slot" : sub.plan;
  try {
    const others = (await rest("GET", `subscriptions?service=in.(${q(svc)},Entertainment%20Combo)&id=neq.${sub.id}&select=email,acct_email,end_date,plan&limit=500`)) || [];
    const today = now().slice(0, 10);
    // Kept only when someone ELSE still uses this login, or the same customer has a later single-slot plan on this same login (or one with no login saved). A later plan on a different login never blocks it.
    if (others.some((o) => (lc(o.acct_email) === lc(sub.acct_email) && lc(o.email) !== email && String(o.end_date) >= today) || (lc(o.email) === email && isSlot(o.plan) && String(o.end_date) > String(sub.end_date) && (!o.acct_email || lc(o.acct_email) === lc(sub.acct_email))))) return { state: "kept" };
  } catch (e) { /* if the check fails, still keep the account: better a duplicate than a lost login */ }
  const fields = { acct_pass: sub.acct_pass || "", acct_pin: sub.acct_pin || "", acct_profile: sub.acct_profile || "", status: "needs_password", prev_customer: lc(sub.email), assigned_email: null, assigned_order: null, assigned_sub: null, assigned_at: null, updated_at: now() };
  const ex = ((await rest("GET", `vault_accounts?service=eq.${q(svc)}&select=id,acct_email&limit=500`)) || []).find((v) => lc(v.acct_email) === lc(sub.acct_email));
  if (ex) await rest("PATCH", `vault_accounts?id=eq.${ex.id}`, fields);
  else await rest("POST", "vault_accounts", [Object.assign({ service: svc, plan: vplan, acct_email: sub.acct_email }, fields)], "return=minimal");
  return { state: "archived" };
}

/* A ChatGPT customer was deleted: the account is flagged in the vault (ChatGPT tab) as "needs sign-out", so the old customer's devices get signed out.
   Uses the existing "needs_password" status with a note, so no database change is needed. Never blocks the delete. */
async function flagSignout(sub) {
  try {
    if (!sub || !sub.acct_email || !/chatgpt/i.test(String(sub.service || ""))) return { state: "none" };
    const today = now().slice(0, 10), em = lc(sub.acct_email);
    const others = (await rest("GET", `subscriptions?service=ilike.chatgpt&id=neq.${sub.id}&acct_email=not.is.null&select=email,acct_email,end_date&limit=3000`)) || [];
    const still = others.filter((o) => lc(o.acct_email) === em && String(o.end_date) >= today).length;
    const note = "Sign out of all devices (" + (sub.email || "a customer") + " left" + (still ? "; " + still + " other customer" + (still === 1 ? " is" : "s are") + " still on this account" : "") + ")";
    const plan = /ready-?made|non-?renew/i.test(String(sub.plan || "")) ? "Ready-made" : "Renewable";
    const ex = ((await rest("GET", `vault_accounts?service=ilike.chatgpt&select=id,acct_email&limit=500`)) || []).find((v) => lc(v.acct_email) === em);
    const fields = { status: "needs_password", note, prev_customer: lc(sub.email), updated_at: now() };
    if (ex) await rest("PATCH", `vault_accounts?id=eq.${ex.id}`, fields);
    else await rest("POST", "vault_accounts", [Object.assign({ service: "ChatGPT", plan, acct_email: sub.acct_email, acct_pass: sub.acct_pass || "", acct_pin: "", acct_profile: "" }, fields)], "return=minimal");
    return { state: "signout" };
  } catch (e) { console.error("chatgpt sign-out not flagged", e && e.message); return { state: "none" }; }
}

/* ChatGPT shared accounts (12 customers each). Auto-delivery is opt-in per account: the account needs a vault row with status "ready" and auto_deliver = true.
   A new "Share" ChatGPT purchase gets the fullest such account that still has a free slot and matches the plan (Ready-made = password, Renewable = email code). */
const CHAT_SLOTS = 12;
const chatKind = (plan) => (/ready-?made|non-?renew/i.test(String(plan || "")) ? "ready" : /renew/i.test(String(plan || "")) ? "renewable" : "ready");
async function chatUsage() {
  const today = now().slice(0, 10), out = {};
  ((await rest("GET", "subscriptions?service=ilike.chatgpt&acct_email=not.is.null&select=acct_email,end_date&limit=5000")) || []).forEach((r) => { if (String(r.end_date) >= today) out[lc(r.acct_email)] = (out[lc(r.acct_email)] || 0) + 1; });
  return out;
}
async function claimChatgpt({ service, plan, subId }) {
  if (!/chatgpt/i.test(String(service || "")) || !/^share/i.test(String(plan || "")) || !subId) return null;
  const kind = chatKind(plan);
  let rows; try { rows = (await rest("GET", "vault_accounts?service=ilike.chatgpt&status=eq.ready&auto_deliver=eq.true&select=*&limit=200")) || []; } catch (e) { console.error("chatgpt delivery skipped", e && e.message); return null; }
  const use = await chatUsage();
  const pick = rows.filter((a) => chatKind(a.plan) === kind && (use[lc(a.acct_email)] || 0) < CHAT_SLOTS).sort((a, b) => (use[lc(b.acct_email)] || 0) - (use[lc(a.acct_email)] || 0) || a.id - b.id)[0];
  if (!pick) return null;
  const base = kind === "renewable" ? { acct_email: pick.acct_email, acct_pass: "", acct_pin: "", acct_profile: "", acct_mode: "email_otp", acct_otp: true } : { acct_email: pick.acct_email, acct_pass: pick.acct_pass || "", acct_pin: "", acct_profile: "", acct_mode: "email_pass", acct_otp: false };
  for (const extra of [{ acct_changed_at: now(), acct_change: "Your login details are now available" }, {}]) {
    try { await rest("PATCH", `subscriptions?id=eq.${subId}`, Object.assign({}, base, extra)); break; } catch (e) { console.error("chatgpt login not saved", e && e.message); if (extra.acct_change === undefined) return null; }
  }
  const again = await chatUsage();   // two orders racing for the last slot: the later one is sent back to manual delivery
  if ((again[lc(pick.acct_email)] || 0) > CHAT_SLOTS) { try { await rest("PATCH", `subscriptions?id=eq.${subId}`, { acct_email: null, acct_pass: "", acct_mode: null, acct_otp: false }); } catch (e) { /* admin can fix it */ } return null; }
  return { email: pick.acct_email };
}

/* Called after a paid single-slot purchase created a new subscription row. Returns the account, or null when none is ready. */
async function claim({ service, plan, subId, email, mtid }) {
  if (!isSingle(plan) || !subId) return null;
  for (let t = 0; t < 4; t++) {
    /* Accounts switched to manual-only (auto_deliver = false) are skipped here; they can still be given by hand. If the column is missing the plain query runs, so delivery never stops. */
    let c;
    try { c = ((await rest("GET", `vault_accounts?status=eq.ready&auto_deliver=eq.true&service=ilike.${q(service)}&order=updated_at.asc,id.asc&limit=1`)) || [])[0]; }
    catch (e) {
      /* Only a missing column may fall back to the plain query. Any other failure (a timeout, say) must not hand out an account you held back: the customer simply waits and you deliver by hand. */
      if (!/auto_deliver|42703|column/i.test(String((e && e.message) || ""))) { console.error("vault claim skipped", e && e.message); return null; }
      c = ((await rest("GET", `vault_accounts?status=eq.ready&service=ilike.${q(service)}&order=updated_at.asc,id.asc&limit=1`)) || [])[0];
    }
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

/* Admin adding a user by hand picked one ready account: take exactly that one (atomic, like claim) so two admins or an online order can never get the same login.
   Returns the vault row, or null when it is no longer ready. Pair it with deliver() once the subscription row exists, or giveBack() when adding the user failed. */
async function takeById(id, { email, service }) {
  const vid = parseInt(id, 10); if (!(vid > 0)) return null;
  const c = ((await rest("GET", `vault_accounts?id=eq.${vid}&select=*&limit=1`)) || [])[0];
  if (!c || c.status !== "ready" || !isSingle(c.plan) || (service && lc(c.service) !== lc(service))) return null;
  const got = (await rest("PATCH", `vault_accounts?id=eq.${vid}&status=eq.ready`, { status: "used", assigned_email: lc(email), assigned_order: "admin", assigned_at: now(), updated_at: now() }, "return=representation")) || [];
  return got[0] || null;
}
async function giveBack(id) {
  try { await rest("PATCH", `vault_accounts?id=eq.${id}&status=eq.used`, { status: "ready", assigned_email: null, assigned_order: null, assigned_sub: null, assigned_at: null, updated_at: now() }); } catch (e) { console.error("vault account not released", e && e.message); }
}
/* Writes the vault login onto the new subscription (same fields an online delivery writes) and links the vault row to it. Returns true when saved. */
async function deliver(c, subId) {
  const base = { acct_email: c.acct_email, acct_pass: c.acct_pass || "", acct_pin: c.acct_pin || "", acct_profile: c.acct_profile || "", acct_mode: "email_pass", acct_otp: false };
  let saved = false;
  for (const extra of [{ acct_changed_at: now(), acct_change: "Your login details are now available" }, {}]) {
    try { await rest("PATCH", `subscriptions?id=eq.${subId}`, Object.assign({}, base, extra)); saved = true; break; } catch (e) { console.error("vault login not saved", e && e.message); }
  }
  if (saved) { try { await rest("PATCH", `vault_accounts?id=eq.${c.id}`, { assigned_sub: subId, updated_at: now() }); } catch (e) { /* the link is only for the vault list */ } }
  return saved;
}

/* A user added by hand with a login that is sitting in the vault as "ready" (typed in without using the vault card): mark that account as taken so an online order cannot hand it to someone else too. */
async function claimByLogin({ service, acctEmail, email, subId }) {
  try {
    const em = lc(acctEmail); if (!em || !service || !subId) return null;
    const m = ((await rest("GET", `vault_accounts?status=eq.ready&service=ilike.${q(service)}&select=id,acct_email&limit=500`)) || []).find((v) => lc(v.acct_email) === em);
    if (!m) return null;
    const got = (await rest("PATCH", `vault_accounts?id=eq.${m.id}&status=eq.ready`, { status: "used", assigned_email: lc(email), assigned_order: "admin", assigned_sub: subId, assigned_at: now(), updated_at: now() }, "return=representation")) || [];
    return got[0] || null;
  } catch (e) { console.error("vault login not matched", e && e.message); return null; }
}

/* ---- Share Profile accounts: one Netflix account holds several customers (slots), all with the same profile name and PIN. ----
   A slot stays booked until the customer is deleted from Admin (an expired customer still holds it, so you can renew them), and is counted live from subscriptions (Netflix Share Profile, and Entertainment Combo Pack 1, which also uses a shared slot),
   so a customer you add by hand with this login counts automatically and deleting one frees the slot. */
const isShare = (service, plan) => /netflix|hbo/i.test(String(service || "")) && /share/i.test(String(plan || ""));
const shareSvc = (service) => (/hbo/i.test(String(service || "")) ? "HBO Max" : "Netflix");   // the two services that have Share Profile accounts
const today = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);   // Dhaka date
const SHARE_PLANS = "or=(and(service.ilike.netflix,plan.ilike.*share*),and(service.ilike.hbo%20max,plan.ilike.*share*),and(service.eq.Entertainment%20Combo,plan.ilike.*pack%201*netflix*))";   // Netflix and HBO Max only: other services also have "Share" plans

const pinOf = (v) => { const t = String(v || ""); return t.startsWith("enc1:") ? cred.dec(t) : t; };

/* Accounts add themselves: every login already used by a Netflix Share Profile (or Combo Pack 1) customer becomes a vault account, with the profile name and PIN those customers have.
   Runs whenever the vault is opened and before every automatic delivery, so a login you start using by hand shows up without any setup. */
async function syncShare() {
  try {
    const all = (await rest("GET", `subscriptions?${SHARE_PLANS}&acct_email=not.is.null&select=service,acct_email,acct_pin,acct_profile&limit=3000`)) || [];
    const have = new Set(((await rest("GET", "share_accounts?select=acct_email&limit=1000")) || []).map((a) => lc(a.acct_email)));
    const top = (arr) => { const c = {}; arr.filter(Boolean).forEach((x) => { c[x] = (c[x] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || ""; };
    const dPin = (svc) => top(all.filter((x) => shareSvc(x.service) === svc).map((x) => x.acct_pin)), dProf = (svc) => top(all.filter((x) => shareSvc(x.service) === svc).map((x) => x.acct_profile));
    const by = {};
    all.forEach((x) => { const k = lc(x.acct_email); if (k && /^\S+@\S+\.\S+$/.test(k)) (by[k] = by[k] || []).push(x); });
    const fresh = Object.keys(by).filter((k) => !have.has(k));
    for (const k of fresh) {
      const mine = by[k], svc = shareSvc(mine[0].service);
      /* A login found on Netflix customers starts switched on, as before. An HBO Max login found on existing customers starts switched OFF, so no new buyer gets it until you turn it on. */
      try { await rest("POST", "share_accounts", [{ service: svc, acct_email: mine[0].acct_email.trim(), acct_pass: "", acct_pin: top(mine.map((x) => x.acct_pin)) || dPin(svc), acct_profile: top(mine.map((x) => x.acct_profile)) || dProf(svc), slots: 6, active: svc === "Netflix" }], "return=minimal"); } catch (e) { /* already added in the meantime */ }
    }
    return fresh.length;
  } catch (e) { console.error("share accounts not synced", e && e.message); return 0; }
}

async function shareSubs() {
  return (await rest("GET", `subscriptions?${SHARE_PLANS}&acct_email=not.is.null&select=id,email,name,plan,service,end_date,acct_email,acct_pin,acct_profile&order=end_date.asc&limit=3000`)) || [];
}
async function shareUsage(service, exceptId) {
  const m = {};
  (await shareSubs()).forEach((r) => { if (r.id !== exceptId && String(r.acct_email || "").trim()) { const k = lc(r.acct_email); m[k] = (m[k] || 0) + 1; } });
  return m;
}
function shareView(r, used, customers) {
  return { id: r.id, service: r.service, key: shareSvc(r.service), email: r.acct_email, profile: r.acct_profile || "", pin: pinOf(r.acct_pin), slots: r.slots || 6, used: used || 0, active: r.active !== false, note: r.note || "", created_at: r.created_at, customers: customers || [] };
}
async function shareList() {
  await syncShare();
  const rows = (await rest("GET", "share_accounts?select=*&order=id.asc&limit=500")) || [], subs = await shareSubs();
  return rows.map((r) => {
    const mine = subs.filter((x) => lc(x.acct_email) === lc(r.acct_email));
    return shareView(r, mine.length, mine.map((x) => ({ id: x.id, email: x.email, name: x.name || "", plan: x.plan, end_date: x.end_date })));
  });
}
/* Paid Share Profile customers that have no account yet (all accounts were full, or none were added). */
async function shareWaiting() {
  const rows = (await rest("GET", `subscriptions?or=(plan.ilike.*share*,and(service.eq.Entertainment%20Combo,plan.ilike.*pack%201*netflix*))&and=(or(service.ilike.*netflix*,service.ilike.*hbo*,service.eq.Entertainment%20Combo),or(acct_email.is.null,acct_email.eq.))&end_date=gte.${today()}&select=id,email,name,phone,plan,service,end_date,order_ref&order=id.asc&limit=200`)) || [];
  return rows.filter((r) => isShare(r.service, r.plan) || (r.service === "Entertainment Combo" && /^pack\s*1\b.*netflix/i.test(String(r.plan || ""))));   // a Combo Pack 1 Netflix half also waits for a shared slot
}

/* Puts one account's login on one subscription. */
async function giveShare(a, subId) {
  // Share Profile accounts sign in with an emailed code (no password): the customer enters the login email and the code arrives in their account page.
  const base = { acct_email: a.acct_email, acct_pass: "", acct_pin: a.acct_pin || "", acct_profile: a.acct_profile || "", acct_mode: "email_otp", acct_otp: true };
  for (const extra of [{ acct_changed_at: now(), acct_change: "Your login details are now available" }, {}]) {
    try { await rest("PATCH", `subscriptions?id=eq.${subId}`, Object.assign({}, base, extra)); return true; } catch (e) { console.error("share login not saved", e && e.message); }
  }
  return false;
}

/* Called after a paid Share Profile purchase from a NEW customer. Gives them the first account with a free slot; null when all are full. */
async function claimShare({ service, plan, subId }) {
  if (!isShare(service, plan) || !subId) return null;
  await syncShare();
  const accts = (await rest("GET", `share_accounts?service=ilike.${q(service)}&active=eq.true&order=id.asc&limit=200`)) || [];
  if (!accts.length) return null;
  const usage = await shareUsage(service, subId);
  for (const a of accts) {
    if ((usage[lc(a.acct_email)] || 0) >= (a.slots || 6)) continue;
    if (!(await giveShare(a, subId))) return null;
    // If two orders raced for the last slot, the later one moves on to the next account.
    const again = await shareUsage(service, 0);
    if ((again[lc(a.acct_email)] || 0) > (a.slots || 6)) { usage[lc(a.acct_email)] = a.slots || 6; try { await rest("PATCH", `subscriptions?id=eq.${subId}`, { acct_email: null, acct_pass: "", acct_pin: "", acct_profile: "", acct_mode: null, acct_otp: false }); } catch (e) { /* admin can fix it */ } continue; }
    return shareView(a, again[lc(a.acct_email)]);
  }
  return null;
}

/* Admin delivers a waiting customer from the vault. Refuses a full account. Marks the order delivered once every line of it has a login. */
async function deliverShare(accountId, subId) {
  const a = ((await rest("GET", `share_accounts?id=eq.${accountId}&select=*&limit=1`)) || [])[0];
  if (!a) return { error: "Account not found.", code: 404 };
  const sub = ((await rest("GET", `subscriptions?id=eq.${subId}&select=id,service,plan,order_ref,acct_email&limit=1`)) || [])[0];
  if (!sub) return { error: "Customer not found.", code: 404 };
  if (String(sub.acct_email || "").trim()) return { error: "This customer already has an account.", code: 409 };
  if (shareSvc(sub.service) !== shareSvc(a.service)) return { error: "That is a " + shareSvc(a.service) + " account and this customer bought " + shareSvc(sub.service) + ". Pick one of the " + shareSvc(sub.service) + " accounts.", code: 409 };
  const used = (await shareUsage(a.service, subId))[lc(a.acct_email)] || 0;
  if (used >= (a.slots || 6)) return { error: "That account is full (" + used + " / " + (a.slots || 6) + ").", code: 409 };
  if (!(await giveShare(a, subId))) return { error: "Could not save the login. Try again.", code: 500 };
  let delivered = false;
  if (sub.order_ref) {
    try {
      const lines = (await rest("GET", `subscriptions?order_ref=eq.${q(sub.order_ref)}&select=id,acct_email&limit=50`)) || [];
      if (lines.length && lines.every((x) => String(x.acct_email || "").trim())) { await rest("PATCH", `orders?mtid=eq.${q(sub.order_ref)}`, { delivery: "delivered", delivered_at: now() }); delivered = true; }
    } catch (e) { console.error("order not marked delivered", e && e.message); }
  }
  return { ok: true, used: used + 1, slots: a.slots || 6, delivered };
}

module.exports = { claimChatgpt, chatKind, flagSignout, shareSvc, isSingle, isSlot, view, archive, claim, takeById, giveBack, deliver, claimByLogin, isShare, shareView, shareList, shareUsage, shareWaiting, claimShare, deliverShare };
