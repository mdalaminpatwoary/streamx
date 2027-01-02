/* Shared subscription logic: dates in Dhaka time, renewals stack after the current expiry. */
const { rest, q } = require("./_db");

const dhakaToday = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);

function addMonths(iso, m) {
  const [y, mo, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, mo - 1 + m, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}
/* Days in one "month" for services sold on a fixed 28-day month (Zoom Pro: 14 days = 0.5, 1 month = 28 days, 1 year = 336 days).
   Any other service: whole months are calendar months, and a part month (0.5, 0.25) is counted as 28 days a month (14 / 7 days). */
const MONTH_DAYS = { "Zoom Pro": 28 };
function addDaysIso(iso, n) { return new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10); }
function endFor(service, iso, m) {
  m = Number(m);
  const per = MONTH_DAYS[service];
  if (per) return addDaysIso(iso, Math.round(m * per));
  if (m > 0 && m < 1) return addDaysIso(iso, Math.round(m * 28));
  return addMonths(iso, m);
}
const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const normEmail = (e) => String(e || "").trim().toLowerCase();

/* Latest end date of this customer's plan for a service: found by login email, or by mobile number when the email differs (the same person paying with another email). */
async function latestEnd(email, phone, service) {
  let best = null;
  const eq = normEmail(email), ph = require("./_phone").cleanPhone(phone);
  const qs = [`subscriptions?email=eq.${q(eq)}&service=eq.${q(service)}&select=end_date&order=end_date.desc&limit=1`];
  if (ph) qs.push(`subscriptions?phone=eq.${q(ph)}&service=eq.${q(service)}&select=end_date&order=end_date.desc&limit=1`);
  for (const u of qs) { try { const r = await rest("GET", u); if (r && r[0] && r[0].end_date && (!best || String(r[0].end_date) > best)) best = String(r[0].end_date); } catch (e) { /* phone column missing: email match only */ } }
  return best;
}

/* If the customer already has this service running, the new period starts when it ends (a renewal never loses days; one expired up to 7 days ago still continues from its expiry date). */
async function addSub(s) {
  const email = normEmail(s.email);
  let start = s.start && validDate(s.start) ? s.start : null;
  if (!start) {
    start = dhakaToday();
    const curEnd = s.nostack ? null : await latestEnd(email, s.phone, s.service);
    // Still running, or expired within the 7-day renewal window: the new period continues from the old expiry (30 Nov + 1 month = 30 Dec), whenever the customer pays.
    if (curEnd && Math.round((Date.parse(start + "T00:00:00Z") - Date.parse(curEnd + "T00:00:00Z")) / 86400000) <= 7) start = curEnd;
  }
  const row = {
    email, name: s.name || null, phone: s.phone || null, service: s.service, plan: s.plan, months: s.months,
    start_date: start, end_date: endFor(s.service, start, s.months), source: s.source || "admin", order_ref: s.order_ref || null, line_idx: s.line_idx == null ? null : s.line_idx, notes: s.notes || null,
  };
  if (s.reseller) { row.reseller_email = email; if (s.price > 0) row.price = s.price; }   // a reseller's purchase keeps the price it was sold at (renewals charge it again)
  const url = "subscriptions" + (row.order_ref ? "?on_conflict=order_ref,line_idx" : ""), pref = row.order_ref ? "return=representation,resolution=ignore-duplicates" : "return=representation";
  // Hand-added purchases get a Manual ID: 1, 2, 3, ... (needs the manual_id column; without it the purchase is still saved, just without the ID)
  let mid = null;
  if (s.manual_id) mid = String(s.manual_id);   // the 2nd+ row of one pack/order shares the first row's ID
  else if (row.source === "admin") {
    try { const last = await rest("GET", "subscriptions?manual_id=not.is.null&select=manual_id&order=id.desc&limit=1"); const n = last && last[0] ? parseInt(String(last[0].manual_id).replace(/\D/g, ""), 10) || 0 : 0; mid = String(n + 1); } catch (e) { mid = null; }
  }
  let out;
  if (mid) {
    // Two hand-added purchases saved at the same moment can pick the same next number: on that clash (and only for a freshly numbered purchase) take the next free number, up to 3 times.
    for (let tries = 0; tries < (s.manual_id ? 1 : 4) && !out; tries++) {
      try { out = await rest("POST", url, [Object.assign({}, row, { manual_id: mid })], pref); }
      catch (e) {
        const clash = /23505|manual_id/.test(String(e && e.message));
        if (!s.manual_id && clash && /^\d+$/.test(mid)) { mid = String(Number(mid) + 1); continue; }
        console.error("manual id not saved", e && e.message); break;
      }
    }
  }
  if (!out) out = await rest("POST", url, [row], pref);
  return (out && out[0]) || null;
}

/* A renewal keeps the customer's account: copy the login (email/number, password, profile, PIN, devices) from their latest earlier purchase of the same plan onto the new row.
   Returns true when the new row now has an account, so the order needs no hand delivery. */
const ACCT_COPY = "acct_email,acct_pass,acct_otp,acct_profile,acct_pin,acct_mode,acct_phone,acct_family,acct_devices,first_slot,vpn_required,vpn_country";
async function carryAccount(row, email, phone, opts) {
  try {
    if (!row || !row.id) return false;
    // opts.active: a gift for someone who already has a running plan of the same kind (e.g. Single Slot, any length) keeps their current account
    const planF = opts && opts.active ? `plan=like.${q(String(row.plan).split(" \u00b7 ")[0])}*&end_date=gte.${dhakaToday()}` : `plan=eq.${q(row.plan)}`;
    const find = async (pf) => {
      const base = `subscriptions?service=eq.${q(row.service)}&${pf}&id=neq.${row.id}&select=${ACCT_COPY},end_date&order=end_date.desc&limit=5`;
      const lists = [await rest("GET", base + `&email=eq.${q(normEmail(email))}`)];
      const ph = require("./_phone").cleanPhone(phone);
      if (ph && !(lists[0] || []).length) { try { lists.push(await rest("GET", base + `&phone=eq.${q(ph)}`)); } catch (e) { /* no phone column */ } }
      return [].concat(...lists.map((x) => x || [])).find((p) => p.acct_email || p.acct_phone || p.acct_family);
    };
    let prev = await find(planF);
    // The length in a plan name follows the latest extension ("… · 6 Months" then +1 month = "… · 1 Month"), so a renewal also looks for the same plan type in any length (Netflix and Prime Video lines stay apart).
    if (!prev && !(opts && opts.active)) {
      const m = /\d+(?:\.\d+)?\s+Months?\b|\b1 Year\b|\b1 Week\b|\b14 Days\b/.exec(String(row.plan || ""));
      if (m) { const from = new Date(Date.parse(dhakaToday() + "T00:00:00Z") - 45 * 86400000).toISOString().slice(0, 10); prev = await find(`plan=like.${q(String(row.plan).slice(0, m.index))}*${q(String(row.plan).slice(m.index + m[0].length))}&end_date=gte.${from}`); }   // only a plan that is running or ended recently, so an old login is never brought back
    }
    if (!prev) return false;
    const patch = {}; ACCT_COPY.split(",").forEach((k) => { if (prev[k] != null && prev[k] !== "") patch[k] = prev[k]; });
    await rest("PATCH", `subscriptions?id=eq.${row.id}`, patch);
    return true;
  } catch (e) { console.error("renewal account not copied", e && e.message); return false; }
}

/* Called when EPS confirms a payment: turns the saved order into subscription records (safe to call many times). */
async function activateOrder(mtid, info) {
  const o = await rest("GET", `orders?mtid=eq.${q(mtid)}&select=*`);
  if (!o || !o[0]) return 0;
  const ord = o[0];
  const isRsl = await require("./_resellers").isReseller(ord.email);   // false for everyone else (and until the Resellers SQL is run)
  if (info && !ord.eps_txn && (info.txn || info.method)) { try { await rest("PATCH", `orders?mtid=eq.${q(mtid)}`, { pay_method: String(info.method || "").slice(0, 60), eps_txn: String(info.txn || "").slice(0, 60) }); } catch (e) { /* receipt shows "Paid online" without them */ } }   // what EPS reports for this payment (shown on the receipt)
  if (!ord.paid) { try { await rest("PATCH", `orders?mtid=eq.${q(mtid)}`, { paid: true, paid_at: new Date().toISOString() }); } catch (e) { console.error("mark paid failed", e && e.message); } }
  let n = 0, allCarried = true, subLines = 0, wasRenewal = false;
  const lines = Array.isArray(ord.lines) ? ord.lines : [];
  // A cashback coupon (e.g. YEAR27): the percent of the order goes to the customer's balance. The ledger ignores a repeated ref, so it is credited once.
  if (ord.coupon && !isRsl && ord.email) {
    try {
      const cr = ((await rest("GET", `coupons?code=eq.${q(ord.coupon)}&kind=eq.cashback&select=*&limit=1`)) || [])[0];
      /* The limits are checked when the code is applied, but several checkouts can be opened before any is paid. So they are checked again here, in the order the orders were paid: an order past the limit keeps its payment but gets no cashback. */
      let over = false;
      if (cr && (cr.per_email || cr.max_uses > 0)) {
        const paidOrders = (await rest("GET", `orders?coupon=eq.${q(ord.coupon)}&paid=eq.true&select=mtid,email,paid_at&order=paid_at.asc.nullslast,mtid.asc&limit=5000`)) || [];
        const at = paidOrders.findIndex((x) => x.mtid === mtid), before = at < 0 ? paidOrders.filter((x) => x.mtid !== mtid) : paidOrders.slice(0, at);
        over = (cr.max_uses > 0 && before.length >= cr.max_uses) || (!!cr.per_email && before.some((x) => String(x.email || "").toLowerCase() === String(ord.email).toLowerCase()));
        if (over) { try { await require("./_activity").log("Coupon limit reached", { email: ord.email, name: ord.name, service: "Balance", detail: cr.code + " already used up its limit before order " + mtid + ", so no cashback was added" }); } catch (e) { /* log only */ } }
      }
      if (cr && !over) { const cb = require("./_coupon").cashback(cr, lines); if (cb > 0) { const w = await require("./_wallet").post(ord.email, cb, "cashback", "coupon-" + mtid, cr.code + " coupon cashback"); if (w && w.ok && !w.dup) { try { await require("./_activity").log("Coupon cashback", { email: ord.email, name: ord.name, service: "Balance", detail: "\u09f3" + cb + " cashback from " + cr.code + " \u00b7 order " + mtid }); } catch (e) { /* log is optional */ } } } }
    } catch (e) { console.error("coupon cashback not added", e && e.message); }
  }
  // "Balance top-up" lines add to the customer's balance (the ledger ignores a repeated order number, so refreshing the result page never credits twice).
  for (const l of lines) {
    if (l && l.name === "Balance top-up" && l.price > 0) {
      try {
        const amt = l.price * (l.q || 1), w = await require("./_wallet").post(ord.email, amt, "topup", "order-" + mtid, "Online top-up");
        // Shown in Admin > Activity once per order (a repeated confirmation is a duplicate and is not logged again).
        if (w && w.ok && !w.dup) await require("./_activity").log("Balance top-up", { email: ord.email, name: ord.name, service: "Balance", detail: "\u09f3" + amt + " added online \u00b7 order " + mtid + (w.balance != null ? " \u00b7 balance now \u09f3" + w.balance : "") });
      } catch (e) { console.error("balance not added", e && e.message); }
    }
  }
  // "Payment due" lines (pay later): the customer paid what they owed online, so those subscriptions stop being unpaid everywhere. Safe to run again: a row that is already paid is skipped.
  for (const l of lines) {
    if (!(l && l.name === "Payment due" && Array.isArray(l.subs))) continue;
    let cleared = 0;
    for (const sid of l.subs) {
      try {
        const sr = ((await rest("GET", `subscriptions?id=eq.${Number(sid) || 0}&email=eq.${q(normEmail(ord.email))}&select=id,service,plan,unpaid&limit=1`)) || [])[0];
        if (!sr || !sr.unpaid) continue;
        await rest("PATCH", `subscriptions?id=eq.${sr.id}`, { unpaid: false, pay_due: null, due_amount: null, pay_method: ord.paid_with === "balance" ? "StreamX balance" : "Online payment", txn_id: String(mtid).slice(0, 60) });
        cleared++;
        try { await require("./_sheet").syncSub(sr.id); } catch (e) { /* the sheet is optional */ }
      } catch (e) { console.error("due not cleared", e && e.message); }
    }
    if (cleared) { try { await require("./_activity").log("Marked paid", { email: ord.email, name: ord.name, service: l.plan, detail: "\u09f3" + l.price + " paid " + (ord.paid_with === "balance" ? "from balance" : "online") + " \u00b7 order " + mtid }); } catch (e) { /* activity log is optional */ }
      try { await rest("PATCH", `orders?mtid=eq.${q(mtid)}`, { delivery: "delivered", delivered_at: new Date().toISOString() }); } catch (e) { /* not important */ } }
  }
  if (!isRsl) { try { await require("./_gift").bonus(ord, lines, mtid); } catch (e) { console.error("bonus gift not made", e && e.message); } }   // New Year buy 1 get 1 free
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l) continue;
    // A subscription bought as a gift: the buyer gets no subscription here. The gift becomes claimable now, and the recipient's account gets it when they claim it (api/_gift.js).
    if (l.gift_code) { try { await require("./_gift").paid(l.gift_code, mtid); await rest("PATCH", `orders?mtid=eq.${q(mtid)}&delivery=eq.pending`, { delivery: "delivered", delivered_at: new Date().toISOString() }); } catch (e) { console.error("gift not marked paid", e && e.message); } continue; }   // nothing to hand over for a gift: the recipient claims it, so the order is done once paid
    const gift = /gift card$/i.test(String(l.name || ""));
    if (!gift && !(l.months > 0)) continue;
    for (let k = 0; k < (l.q || 1); k++) {
      // Renewing on time (the plan is still running, or ends today) earns 2% of the plan price back as balance.
      let onTime = false;
      if (!gift && l.price > 0) { try { const ce = await latestEnd(ord.email, ord.phone, l.name); onTime = !!(ce && ce >= dhakaToday()); if (ce && k === 0) wasRenewal = true; } catch (e) { /* no cashback if this cannot be checked */ } }
      // A gift card is valid for 6 months from purchase and never stacks on an earlier one.
      const combo = l.name === "Entertainment Combo";   // two accounts (Netflix + Prime Video): one row each, same dates
      const row = await addSub({ email: ord.email, name: ord.name, phone: ord.phone, service: l.name, plan: combo ? l.plan + " · Netflix" : l.plan, months: gift ? 6 : l.months, nostack: gift, source: "online", order_ref: mtid, line_idx: i * 20 + k, reseller: isRsl, price: isRsl && !gift ? l.price : 0 });
      if (combo && row) { try { const r2 = await addSub({ email: ord.email, name: ord.name, phone: ord.phone, service: l.name, plan: l.plan + " · Prime Video", months: l.months, nostack: true, start: row.start_date, source: "online", order_ref: mtid, line_idx: 1000 + i * 20 + k, reseller: isRsl }); if (r2 && r2.id) { if (!(await carryAccount(r2, ord.email, ord.phone))) { allCarried = false; if (l.prof && l.prof.n) { try { await rest("PATCH", `subscriptions?id=eq.${r2.id}`, { acct_profile: String(l.prof.n).slice(0, 60), acct_pin: l.prof.p || "" }); } catch (e) { console.error("requested profile not saved", e && e.message); } } } try { await require("./_sheet").syncSub(r2.id); } catch (e) { /* optional */ } } } catch (e) { console.error("combo second row not saved", e && e.message); } }
      if (gift && row && row.id) {
        const m = /\$\s?(\d+)/.exec(String(l.plan || ""));
        try { await rest("PATCH", `subscriptions?id=eq.${row.id}`, { gift_region: "US", gift_amount: m ? "$" + m[1] : null }); } catch (e) { console.error("gift details not saved", e && e.message); }
      }
      if (row && row.id && onTime) {   // a repeated call finds the row already there (row is empty) and the ledger ignores a repeated ref, so it is credited once
        const pct = await require("./_level").pctFor(ord.email, { exclude: mtid });   // 2% Starter, 3% Pro, 5% Elite: the level from the customer's spend in the last 365 days on earlier orders (this order does not lift its own rate)
        const bonus = Math.round(Number(l.price) * pct) / 100;   // to the paisa (250 at 2% -> 5)
        if (bonus > 0) { try { await require("./_wallet").post(ord.email, bonus, "cashback", "ontime-" + mtid + "-" + i + "-" + k, pct + "% cashback for renewing " + l.name + " on time"); } catch (e) { console.error("cashback not added", e && e.message); } }
      }
      // Renewal streak: counts one-month renewals paid on time, a late renewal or a multi-month payment resets it (api/_rewards.js). First purchases start it from zero.
      if (row && row.id && !gift && !isRsl && l.price > 0) { try { await require("./_rewards").streakRenewal(ord.email, l.name, { months: l.months, onTime, price: l.price, ref: mtid + "-" + i + "-" + k, end: row.end_date }); } catch (e) { /* rewards not set up yet */ } }
      // Single-slot plans: hand over a ready account from the vault (skipped for renewals, which keep their account, and when the vault is empty: you deliver by hand as before)
      if (row && row.id && !gift && !combo && require("./_vault").isSingle(l.plan)) {
        try {
          const prior = await rest("GET", `subscriptions?email=eq.${q(normEmail(ord.email))}&service=eq.${q(l.name)}&id=neq.${row.id}&select=plan,end_date&limit=50`);
          const renewal = (prior || []).some((p) => /single/i.test(String(p.plan || "")) && Math.round((Date.parse(dhakaToday() + "T00:00:00Z") - Date.parse(String(p.end_date) + "T00:00:00Z")) / 86400000) <= 7);
          if (!renewal) await require("./_vault").claim({ service: l.name, plan: l.plan, subId: row.id, email: ord.email, mtid });
        } catch (e) { console.error("vault delivery skipped", e && e.message); }   // not set up yet or a hiccup: the order is still delivered by hand
      }
      if (row && row.id) {
        if (!gift) { subLines++; if (!(await carryAccount(row, ord.email, ord.phone))) { let shared = false; if (!combo && /chatgpt/i.test(String(l.name || ""))) { try { shared = !!(await require("./_vault").claimChatgpt({ service: l.name, plan: l.plan, subId: row.id })); } catch (e) { console.error("chatgpt delivery skipped", e && e.message); } } else if (!combo && require("./_vault").isShare(l.name, l.plan)) { try { shared = !!(await require("./_vault").claimShare({ service: l.name, plan: l.plan, subId: row.id })); } catch (e) { console.error("share delivery skipped", e && e.message); } } else if (combo && /^pack\s*1\b/i.test(String(l.plan || ""))) { try { shared = !!(await require("./_vault").claimShare({ service: "Netflix", plan: "Share Profile", subId: row.id })); } catch (e) { console.error("combo share delivery skipped", e && e.message); } } else if (combo && /^pack\s*3\b/i.test(String(l.plan || ""))) { try { shared = !!(await require("./_vault").claim({ service: "Netflix", plan: "Single Slot", subId: row.id, email: ord.email, mtid })); } catch (e) { console.error("combo vault delivery skipped", e && e.message); } } if (!shared && l.prof && l.prof.n && (!combo || /^pack\s*[24]\b/i.test(String(l.plan || "")))) { try { await rest("PATCH", `subscriptions?id=eq.${row.id}`, { acct_profile: String(l.prof.n).slice(0, 60), acct_pin: l.prof.p || "" }); } catch (e) { console.error("requested profile not saved", e && e.message); } } const v = await rest("GET", `subscriptions?id=eq.${row.id}&select=acct_email,acct_phone,acct_family`).catch(() => []); if (!(v && v[0] && (v[0].acct_email || v[0].acct_phone || v[0].acct_family))) allCarried = false; } }
        else allCarried = false;
        try { await require("./_sheet").syncSub(row.id); } catch (e) { /* the sheet is optional */ }
      }
      n++;
    }
  }
  // First paid order of a referred friend: 5% (up to 50) goes to whoever referred them.
  if (n > 0) { try { const tot = lines.reduce((t, l) => t + (l && l.price > 0 && (l.months > 0 || /gift card$/i.test(String(l.name || ""))) ? Number(l.price) * (l.q || 1) : 0), 0); await require("./_rewards").referralPaid(ord.email, tot); } catch (e) { /* rewards not set up yet */ } }
  // Every purchase in this order was a renewal that kept its account (or got one from the vault): nothing to deliver by hand, so the order is marked delivered.
  if (n > 0 && subLines > 0 && allCarried && (ord.delivery || "pending") === "pending") {
    try { await rest("PATCH", `orders?mtid=eq.${q(mtid)}`, { delivery: "delivered", delivered_at: new Date().toISOString() }); } catch (e) { console.error("auto-delivery not saved", e && e.message); }
  }
  // One line in Admin > Activity per paid online order (n counts only newly created plans, so a refreshed result page never logs it twice).
  if (n > 0 && subLines > 0) {
    try {
      const real = lines.filter((l) => l && !l.gift_code && l.months > 0), rn = wasRenewal;
      const tot = Math.max(0, real.reduce((t, l) => t + (l.price > 0 ? Number(l.price) * (l.q || 1) : 0), 0) - (Number(ord.discount) || 0));
      const paidBy = ((lines.find((l) => l && l.paid_by) || {}).paid_by) || "";   // a family payer paid this renewal for the account owner
      await require("./_activity").log(paidBy ? "Family renewal" : rn ? "Online renewal" : "Online order", { email: ord.email, name: ord.name, service: real.map((l) => l.name).filter((v, i, a) => a.indexOf(v) === i).join(", "), detail: real.map((l) => l.plan + (l.q > 1 ? " x" + l.q : "")).join(", ") + " \u00b7 \u09f3" + Math.round(tot) + " " + (ord.paid_with === "balance" ? "from balance" : "online") + (paidBy ? " \u00b7 paid by " + paidBy : "") + " \u00b7 order " + mtid });
    } catch (e) { /* activity log is optional */ }
  }
  return n;
}
module.exports = { dhakaToday, addMonths, endFor, validDate, normEmail, addSub, activateOrder, latestEnd, carryAccount };
