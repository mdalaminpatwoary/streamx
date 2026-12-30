/* Rewards: every reward is paid as store credit through the balance ledger (api/_wallet.js), so each one is counted once (the ledger ignores a repeated kind+ref).
   Automatic: on-time renewal cashback and refer a friend. Claimed by the customer (one tap in My account -> Rewards, kept 3 months): renewal streak and birthday gift.
   Those three are first stored in reward_vouchers as 'open'; rw-take pays them into the balance.
   - Facebook review 50 and video review 200: the customer sends a link, the admin approves it (Admin -> Reviews).
   - Refer a friend: 5% of the friend's first paid order, up to 50, to the person who referred.
   - Birthday gift 100: customers who have been with us 11+ months and have a running plan (daily job).
   - Renewal streak: 12 one-month renewals in a row, each paid on time, pay 50% of one month's price; then the streak starts again from zero.
   Needs the SQL block "Rewards" in supabase/schema.sql; until it is run every call here fails quietly and the site works as before. */
const crypto = require("crypto");
const db = require("./_db");
const wallet = require("./_wallet");
const norm = (e) => String(e || "").trim().toLowerCase();

const AMOUNT = { fb_review: 50, video_review: 200 };
const LABEL = { fb_review: "Facebook review", video_review: "Video review" };
const ONTIME_PCT = 2, REFER_PCT = 5, REFER_MAX = 50, BDAY = 100, STREAK_PCT = 50, STREAK_MONTHS = 12;
const AB = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const dhakaToday = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const money = (n) => Math.round(Number(n) * 100) / 100;
const CLAIM_DAYS = 92;   // a reward waits this long (3 months) to be claimed
const VKIND = { streak: "Renewal streak", birthday: "Birthday gift", top: "Top top-up user" };
const untilTxt = (d) => { const x = new Date(new Date(d).getTime() + 6 * 3600000); return x.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][x.getUTCMonth()] + " " + x.getUTCFullYear(); };
/* Put a reward in the customer's "ready to claim" list (once per ref). Returns { ok, dup }. */
async function grant(email, kind, amount, ref, label) {
  try {
    const r = await db.rest("POST", "reward_vouchers?on_conflict=ref", [{ email: norm(email), kind, amount: money(amount), ref, label, status: "open", expires_at: new Date(Date.now() + CLAIM_DAYS * 86400000).toISOString() }], "resolution=ignore-duplicates,return=representation");
    const dup = !(r && r.length);
    if (!dup && kind !== "top") {   // tell the customer it is waiting (the top prize has its own email); a mail failure never undoes the reward
      try {
        const mail = require("./_mail"), ps = (await db.rest("GET", `profiles?email=eq.${db.q(norm(email))}&select=name&limit=1`).catch(() => [])) || [];
        const m = mail.rewardReady(null, { email: norm(email), name: ps[0] && ps[0].name, label, amount: money(amount), until: untilTxt(r[0].expires_at) });
        await mail.send({ to: norm(email), subject: m.subject, html: m.html, text: m.text, idem: "vready-" + ref });
      } catch (er) { console.error("reward email skipped", er && er.message); }
    }
    return { ok: true, dup };
  } catch (e) { console.error("reward grant failed", e && e.message); return { ok: false }; }
}
async function openVouchers(e) {
  const now = new Date().toISOString();
  return ((await db.rest("GET", `reward_vouchers?email=eq.${db.q(e)}&status=eq.open&expires_at=gt.${db.q(now)}&select=id,kind,amount,label,created_at,expires_at&order=id.asc&limit=50`).catch(() => [])) || []);
}


/* Anti-abuse for referrals: the same person must not be able to refer themselves with a second email or number. */
const canon = (e) => { e = norm(e); const i = e.indexOf("@"); if (i < 1) return e; let l = e.slice(0, i).split("+")[0], d = e.slice(i + 1); if (d === "googlemail.com") d = "gmail.com"; if (d === "gmail.com") l = l.replace(/\./g, ""); return l + "@" + d; };   // a.b+x@gmail.com = ab@gmail.com
const REFER_MONTH_MAX = 10;   // paid referral rewards one person can earn in 30 days
async function phonesOf(email) {
  const e = db.q(norm(email)), set = new Set();
  for (const t of ["subscriptions", "orders", "profiles"]) {
    const rows = (await db.rest("GET", `${t}?email=eq.${e}&select=phone&limit=200`).catch(() => [])) || [];
    rows.forEach((r) => { const c = require("./_phone").cleanPhone(r && r.phone); if (c) set.add(c); });
  }
  return [...set];
}
/* Returns why this friend cannot count as a new person for this referrer, or "" when it is fine. */
async function selfReason(friend, referrer) {
  if (canon(friend) === canon(referrer)) return "same email as the referrer";
  const [fp, rp] = await Promise.all([phonesOf(friend), phonesOf(referrer)]);
  if (fp.some((x) => rp.includes(x))) return "same mobile number as the referrer";
  return "";
}
/* A friend is new only when none of their numbers already belongs to another email that has bought or ordered. */
async function usedElsewhere(friend, phones) {
  if (!phones.length) return false;
  const list = phones.map((x) => encodeURIComponent('"' + x.replace(/"/g, "") + '"')).join(",");
  for (const t of ["subscriptions", "orders"]) {
    const r = (await db.rest("GET", `${t}?phone=in.(${list})&email=neq.${db.q(norm(friend))}&select=email&limit=1`).catch(() => [])) || [];
    if (r.length) return true;
  }
  return false;
}

async function codeFor(email) {
  const e = norm(email);
  const have = ((await db.rest("GET", `reward_codes?email=eq.${db.q(e)}&select=code&limit=1`)) || [])[0];
  if (have) return have.code;
  for (let i = 0; i < 6; i++) {
    let c = "SX"; const b = crypto.randomBytes(5);
    for (let k = 0; k < 5; k++) c += AB[b[k] % AB.length];
    try { await db.rest("POST", "reward_codes", [{ email: e, code: c }], "return=minimal"); return c; }
    catch (er) { const again = ((await db.rest("GET", `reward_codes?email=eq.${db.q(e)}&select=code&limit=1`).catch(() => [])) || [])[0]; if (again) return again.code; }
  }
  throw new Error("Could not make a code.");
}

async function info(email) {
  const e = norm(email), out = { code: "", claims: [], referred_by: "", friends: 0, friends_paid: 0, earned: 0, amounts: AMOUNT, refer: { pct: REFER_PCT, max: REFER_MAX }, total: 0, birthday: BDAY, streak: { pct: STREAK_PCT, months: STREAK_MONTHS }, ontime: { pct: ONTIME_PCT }, can_refer: false };
  try { const lv = await require("./_level").of(email); out.level = lv; out.ontime.pct = lv.pct; } catch (er) { /* the level is optional: the page shows 2% */ }
  out.code = await codeFor(e);
  try { out.total = money(((await db.rest("GET", `wallet_ledger?email=eq.${db.q(e)}&kind=eq.reward&select=amount&limit=1000`)) || []).reduce((t, x) => t + (Number(x.amount) || 0), 0)); } catch (er) { out.total = 0; }   // everything earned so far
  out.claims = ((await db.rest("GET", `reward_claims?email=eq.${db.q(e)}&select=id,kind,link,status,amount,created_at&order=id.desc&limit=20`).catch(() => [])) || []);
  const fr = (await db.rest("GET", `referrals?referrer_email=eq.${db.q(e)}&select=paid,reward&limit=500`).catch(() => [])) || [];
  out.friends = fr.length; out.friends_paid = fr.filter((x) => x.paid).length; out.earned = money(fr.reduce((s, x) => s + (Number(x.reward) || 0), 0));
  try {   // renewal streak progress: the longest running streak among this customer's services (a streak whose plan has already ended is not shown)
    const st = (await db.rest("GET", `renewal_streaks?email=eq.${db.q(e)}&streak=gt.0&select=service,streak,last_end&order=streak.desc&limit=20`).catch(() => [])) || [], today = dhakaToday();
    const best = st.find((x) => !x.last_end || String(x.last_end).slice(0, 10) >= today);
    if (best) out.streak.progress = { service: best.service, total: Number(best.streak), into: Number(best.streak), of: STREAK_MONTHS };
  } catch (er) { /* progress is optional */ }
  out.vouchers = await openVouchers(e);
  const me = ((await db.rest("GET", `referrals?friend_email=eq.${db.q(e)}&select=referrer_email,paid&limit=1`).catch(() => [])) || [])[0];
  if (me) out.referred_by = "yes";
  else { const subs = (await db.rest("GET", `subscriptions?email=eq.${db.q(e)}&select=id&limit=1`).catch(() => [])) || []; out.can_refer = !subs.length; }
  return out;
}

async function handle(a, res, body, email) {
  try {
    if (a === "rw-info") return res.status(200).json(await info(email));
    if (a === "rw-claim") {
      const kind = String(body.kind || ""), link = String(body.link || "").trim();
      if (!AMOUNT[kind]) return res.status(400).json({ error: "Choose a reward." });
      if (!/^https:\/\/[^\s]{4,280}$/i.test(link)) return res.status(400).json({ error: "Paste the full link (starting with https://) of your " + LABEL[kind].toLowerCase() + "." });
      const subs = (await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&select=id&limit=1`)) || [];
      if (!subs.length) return res.status(400).json({ error: "Rewards are for customers with a StreamX purchase." });
      const dup = (await db.rest("GET", `reward_claims?email=eq.${db.q(email)}&kind=eq.${kind}&status=neq.rejected&select=id,status&limit=1`)) || [];
      if (dup.length) return res.status(409).json({ error: dup[0].status === "approved" ? "You already received this reward." : "Your link is already waiting for approval." });
      await db.rest("POST", "reward_claims", [{ email, kind, link, status: "pending", amount: AMOUNT[kind] }], "return=minimal");
      return res.status(200).json({ ok: true });
    }
    if (a === "rw-take") {
      const v = ((await db.rest("GET", `reward_vouchers?id=eq.${Number(body.id) || 0}&email=eq.${db.q(email)}&select=id,kind,amount,ref,label,status,expires_at&limit=1`)) || [])[0];
      if (!v) return res.status(404).json({ error: "That reward was not found." });
      if (v.status === "claimed") return res.status(409).json({ error: "You already claimed this reward." });
      if (v.status !== "open" || new Date(v.expires_at) < new Date()) { await db.rest("PATCH", `reward_vouchers?id=eq.${v.id}&status=eq.open`, { status: "expired" }).catch(() => {}); return res.status(410).json({ error: "This reward has expired." }); }
      const l = await db.rest("PATCH", `reward_vouchers?id=eq.${v.id}&status=eq.open`, { status: "claimed", claimed_at: new Date().toISOString() }, "return=representation");   // take it first so a double tap pays once
      if (!l || !l.length) return res.status(409).json({ error: "You already claimed this reward." });
      const r = await wallet.post(email, v.amount, "reward", v.ref, v.label);
      if (!r || r.ok === false) { await db.rest("PATCH", `reward_vouchers?id=eq.${v.id}`, { status: "open", claimed_at: null }).catch(() => {}); return res.status(500).json({ error: "Could not add the balance. Please try again." }); }
      return res.status(200).json({ ok: true, amount: Number(v.amount) });
    }
    if (a === "rw-ref") {
      const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length < 6) return res.status(400).json({ error: "Enter the referral code." });
      const own = ((await db.rest("GET", `reward_codes?code=eq.${db.q(code)}&select=email&limit=1`)) || [])[0];
      if (!own) return res.status(404).json({ error: "That code was not found." });
      if (norm(own.email) === email) return res.status(400).json({ error: "You cannot use your own code." });
      if (await selfReason(email, own.email)) return res.status(400).json({ error: "This code cannot be used on your account." });
      if (((await db.rest("GET", `referrals?friend_email=eq.${db.q(email)}&select=friend_email&limit=1`)) || []).length) return res.status(409).json({ error: "A referral code is already saved on your account." });
      if (((await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&select=id&limit=1`)) || []).length) return res.status(400).json({ error: "A referral code works on your first order only." });
      await db.rest("POST", "referrals", [{ friend_email: email, referrer_email: norm(own.email), code }], "return=minimal");
      return res.status(200).json({ ok: true });
    }
    return res.status(404).json({ error: "Unknown request." });
  } catch (e) {
    console.error("rewards", a, e && e.message);
    return res.status(503).json({ error: "Rewards are not available yet." });
  }
}

/* Admin: waiting links, and approve / reject. Approving pays the reward once (ref claim-<id>). */
async function adminList() {
  return (await db.rest("GET", "reward_claims?select=id,email,kind,link,status,amount,created_at&status=eq.pending&order=id.asc&limit=100")) || [];
}
async function decide(id, approve) {
  const row = ((await db.rest("GET", `reward_claims?id=eq.${Number(id)}&select=id,email,kind,status,amount&limit=1`)) || [])[0];
  if (!row) return { error: "Not found.", code: 404 };
  if (row.status !== "pending") return { error: "Already " + row.status + ".", code: 409 };
  if (!approve) { await db.rest("PATCH", `reward_claims?id=eq.${row.id}`, { status: "rejected", decided_at: new Date().toISOString() }); return { ok: true, email: row.email, status: "rejected" }; }
  const r = await wallet.post(row.email, row.amount, "reward", "claim-" + row.id, LABEL[row.kind] + " reward");
  if (!r || r.ok === false) return { error: "Could not add the balance.", code: 500 };
  await db.rest("PATCH", `reward_claims?id=eq.${row.id}`, { status: "approved", decided_at: new Date().toISOString() });
  return { ok: true, email: row.email, status: "approved", amount: row.amount };
}

/* The friend's first paid order: 5% (up to 50) goes to whoever referred them, once. */
async function referralPaid(friendEmail, total) {
  try {
    const e = norm(friendEmail), t = Number(total) || 0;
    if (!(t > 0)) return null;
    const r = ((await db.rest("GET", `referrals?friend_email=eq.${db.q(e)}&paid=eq.false&select=referrer_email&limit=1`)) || [])[0];
    if (!r) return null;
    // Checks so one person cannot reward themselves: any failure closes this referral with no reward (and is shown in the admin Activity log).
    const block = async (why) => { try { await db.rest("PATCH", `referrals?friend_email=eq.${db.q(e)}`, { paid: true, reward: 0 }); } catch (x) { /* best effort */ } try { await require("./_activity").log("Referral blocked", { email: e, detail: why + " (referrer " + r.referrer_email + ")" }); } catch (x) { /* optional */ } return null; };
    let why = await selfReason(e, r.referrer_email);
    if (!why) { const fp = await phonesOf(e); if (!fp.length) why = "no mobile number on the order"; else if (await usedElsewhere(e, fp)) why = "this number already belongs to another customer, so not a new customer"; }
    if (!why) { const rs = (await db.rest("GET", `subscriptions?email=eq.${db.q(norm(r.referrer_email))}&select=id&limit=1`).catch(() => [])) || []; if (!rs.length) why = "the referrer has no purchase yet"; }
    if (!why) { const since = new Date(Date.now() - 30 * 86400000).toISOString(); const n = (await db.rest("GET", `referrals?referrer_email=eq.${db.q(norm(r.referrer_email))}&paid=eq.true&reward=gt.0&created_at=gte.${encodeURIComponent(since)}&select=friend_email&limit=${REFER_MONTH_MAX + 1}`).catch(() => [])) || []; if (n.length >= REFER_MONTH_MAX) why = "the referrer reached " + REFER_MONTH_MAX + " rewards in 30 days"; }
    if (why) return await block(why);
    const amt = money(Math.min(REFER_MAX, t * REFER_PCT / 100));
    if (!(amt > 0)) return null;
    const p = await wallet.post(r.referrer_email, amt, "reward", "refer-" + e, "Referral reward: your friend's first order");
    if (p && p.ok !== false) await db.rest("PATCH", `referrals?friend_email=eq.${db.q(e)}`, { paid: true, reward: amt });
    return amt;
  } catch (err) { console.error("referral reward skipped", err && err.message); return null; }
}

/* Renewal streak. Only one-month renewals paid on time (before the plan ended, or on its last day) count. A late renewal, or a payment for more than one month at once
   (6 or 12 months), breaks the streak. The 12th renewal in a row pays 50% of that month's price as balance and the count starts again from zero.
   The count is kept in renewal_streaks (one row per customer and service); last_ref makes a repeated call for the same renewal count once, and the ledger ignores a repeated ref.
   o = { months, onTime, price, ref, end }: months paid in this renewal, on time or not, the amount paid, a reference unique to this renewal, and the plan's new end date. */
async function streakRenewal(email, service, o) {
  try {
    const e = norm(email), sv = String(service || ""), ref = String((o && o.ref) || "");
    if (!e || !sv || !ref) return null;
    const cur = ((await db.rest("GET", `renewal_streaks?email=eq.${db.q(e)}&service=eq.${db.q(sv)}&select=streak,last_ref&limit=1`)) || [])[0];
    if (cur && cur.last_ref === ref) return null;   // this renewal was already counted
    const price = Number(o.price) || 0, counts = !!o.onTime && Number(o.months) === 1 && price > 0;
    let n = counts ? (cur ? Number(cur.streak) || 0 : 0) + 1 : 0, reward = null;
    if (n >= STREAK_MONTHS) {
      const amt = money(price * STREAK_PCT / 100);
      if (amt > 0) {
        const p = await grant(e, "streak", amt, "streak-" + e + "-" + sv + "-" + ref, STREAK_PCT + "% back: " + STREAK_MONTHS + " monthly renewals in a row on time");
        if (p && p.ok === false) return null;   // not paid: leave the count as it was so the next call can try again
        reward = amt;
      }
      n = 0;   // the streak starts again
    }
    await db.rest("POST", "renewal_streaks?on_conflict=email,service", [{ email: e, service: sv, streak: n, last_ref: ref, last_end: o.end ? String(o.end).slice(0, 10) : null, updated_at: new Date().toISOString() }], "resolution=merge-duplicates");
    return reward;
  } catch (err) { console.error("streak skipped", err && err.message); return null; }
}

/* Daily job: birthday gift for customers who have stayed 11+ months and still have a running plan. */
async function runDaily() {
  const today = dhakaToday(), md = today.slice(5), yr = today.slice(0, 4), leap = (+yr % 4 === 0 && +yr % 100 !== 0) || +yr % 400 === 0;
  const cutoff = new Date(Date.now() - 335 * 86400000).toISOString();
  const out = { checked: 0, paid: 0, top: 0 };
  try {   // one reminder, about a week before an unclaimed reward expires
    const now = new Date(), soon = new Date(Date.now() + 7 * 86400000).toISOString();
    const due = (await db.rest("GET", `reward_vouchers?status=eq.open&reminded=eq.false&expires_at=gt.${db.q(now.toISOString())}&expires_at=lt.${db.q(soon)}&select=id,email,amount,label,expires_at&limit=200`).catch(() => [])) || [];
    for (const v of due) {
      const done = await db.rest("PATCH", `reward_vouchers?id=eq.${v.id}&reminded=eq.false`, { reminded: true }, "return=representation").catch(() => []);
      if (!done || !done.length) continue;
      try {
        const mail = require("./_mail"), pr = (await db.rest("GET", `profiles?email=eq.${db.q(norm(v.email))}&select=name&limit=1`).catch(() => [])) || [];
        const m = mail.rewardExpiring(null, { email: norm(v.email), name: pr[0] && pr[0].name, label: v.label, amount: money(v.amount), until: untilTxt(v.expires_at) });
        await mail.send({ to: norm(v.email), subject: m.subject, html: m.html, text: m.text, idem: "vexp-" + v.id });
        out.reminded = (out.reminded || 0) + 1;
      } catch (er) { console.error("reward reminder skipped", er && er.message); }
    }
  } catch (er) { console.error("reward reminders skipped", er && er.message); }
  const ps = (await db.rest("GET", "profiles?birth_date=not.is.null&select=email,birth_date&limit=5000").catch(() => [])) || [];
  for (const p of ps) {
    const b = String(p.birth_date || "").slice(5);
    if (!(b === md || (b === "02-29" && !leap && md === "02-28"))) continue;
    out.checked++;
    const e = norm(p.email);
    const first = ((await db.rest("GET", `subscriptions?email=eq.${db.q(e)}&select=created_at&order=created_at.asc&limit=1`).catch(() => [])) || [])[0];
    if (!first || String(first.created_at) > cutoff) continue;
    const act = (await db.rest("GET", `subscriptions?email=eq.${db.q(e)}&end_date=gte.${today}&select=id&limit=1`).catch(() => [])) || [];
    if (!act.length) continue;
    const r = await grant(e, "birthday", BDAY, "bday-" + e + "-" + yr, "Happy birthday from StreamX");
    if (r && r.ok !== false && !r.dup) out.paid++;
  }
  return out;
}

module.exports = { handle, info, codeFor, adminList, decide, referralPaid, streakRenewal, runDaily, AMOUNT, LABEL, CONST: { ONTIME_PCT, REFER_PCT, REFER_MAX, BDAY, STREAK_PCT, STREAK_MONTHS } };
