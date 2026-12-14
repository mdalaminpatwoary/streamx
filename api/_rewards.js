/* Rewards: every reward is paid as store credit through the balance ledger (api/_wallet.js), so each one is counted once (the ledger ignores a repeated kind+ref).
   - Facebook review 50 and video review 200: the customer sends a link, the admin approves it (Admin -> Reviews).
   - Refer a friend: 5% of the friend's first paid order, up to 50, to the person who referred.
   - Birthday gift 100: customers who have been with us 11+ months and have a running plan (daily job).
   - Renewal streak: on-time renewals that add up to 6 months in a row pay 5% of that renewal, again at 12 months (twice a year).
   Needs the SQL block "Rewards" in supabase/schema.sql; until it is run every call here fails quietly and the site works as before. */
const crypto = require("crypto");
const db = require("./_db");
const wallet = require("./_wallet");
const norm = (e) => String(e || "").trim().toLowerCase();

const AMOUNT = { fb_review: 50, video_review: 200 };
const LABEL = { fb_review: "Facebook review", video_review: "Video review" };
const REFER_PCT = 5, REFER_MAX = 50, BDAY = 100, STREAK_PCT = 5, STREAK_EVERY = 6;
const AB = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const dhakaToday = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const money = (n) => Math.round(Number(n) * 100) / 100;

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
  const e = norm(email), out = { code: "", claims: [], referred_by: "", friends: 0, friends_paid: 0, earned: 0, amounts: AMOUNT, refer: { pct: REFER_PCT, max: REFER_MAX }, total: 0, birthday: BDAY, streak: { pct: STREAK_PCT, months: STREAK_EVERY }, can_refer: false };
  out.code = await codeFor(e);
  try { out.total = money(((await db.rest("GET", `wallet_ledger?email=eq.${db.q(e)}&kind=eq.reward&select=amount&limit=1000`)) || []).reduce((t, x) => t + (Number(x.amount) || 0), 0)); } catch (er) { out.total = 0; }   // everything earned so far
  out.claims = ((await db.rest("GET", `reward_claims?email=eq.${db.q(e)}&select=id,kind,link,status,amount,created_at&order=id.desc&limit=20`).catch(() => [])) || []);
  const fr = (await db.rest("GET", `referrals?referrer_email=eq.${db.q(e)}&select=paid,reward&limit=500`).catch(() => [])) || [];
  out.friends = fr.length; out.friends_paid = fr.filter((x) => x.paid).length; out.earned = money(fr.reduce((s, x) => s + (Number(x.reward) || 0), 0));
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
    if (a === "rw-ref") {
      const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length < 6) return res.status(400).json({ error: "Enter the referral code." });
      const own = ((await db.rest("GET", `reward_codes?code=eq.${db.q(code)}&select=email&limit=1`)) || [])[0];
      if (!own) return res.status(404).json({ error: "That code was not found." });
      if (norm(own.email) === email) return res.status(400).json({ error: "You cannot use your own code." });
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
    const amt = money(Math.min(REFER_MAX, t * REFER_PCT / 100));
    if (!(amt > 0)) return null;
    const p = await wallet.post(r.referrer_email, amt, "reward", "refer-" + e, "Referral reward: your friend's first order");
    if (p && p.ok !== false) await db.rest("PATCH", `referrals?friend_email=eq.${db.q(e)}`, { paid: true, reward: amt });
    return amt;
  } catch (err) { console.error("referral reward skipped", err && err.message); return null; }
}

/* On-time renewals in an unbroken run: each time they add up to another 6 months, pay 5% of this renewal (so at 6 and 12 months, twice a year). */
async function streakBonus(email, service, price, mtid) {
  try {
    const e = norm(email), p = Number(price) || 0;
    if (!(p > 0)) return null;
    const rows = (await db.rest("GET", `subscriptions?email=eq.${db.q(e)}&service=eq.${db.q(service)}&select=start_date,end_date,months&order=start_date.asc&limit=200`)) || [];
    if (rows.length < 2) return null;
    const day = (s) => Date.parse(String(s).slice(0, 10) + "T00:00:00Z");
    let i = rows.length - 1;
    while (i > 0 && day(rows[i].start_date) <= day(rows[i - 1].end_date) + 86400000) i--;
    const chain = rows.slice(i), cur = chain[chain.length - 1];
    if (chain.length < 2) return null;
    const M = chain.slice(1).reduce((s, r) => s + (Number(r.months) || 0), 0), prev = M - (Number(cur.months) || 0);
    const k = Math.floor(M / STREAK_EVERY);
    if (!(k > Math.floor(prev / STREAK_EVERY))) return null;
    const amt = money(p * STREAK_PCT / 100);
    if (!(amt > 0)) return null;
    await wallet.post(e, amt, "reward", "streak-" + e + "-" + service + "-" + String(chain[0].start_date).slice(0, 10) + "-" + k, STREAK_PCT + "% extra: " + (k * STREAK_EVERY) + " months of on-time renewals");
    return amt;
  } catch (err) { console.error("streak reward skipped", err && err.message); return null; }
}

/* Daily job: birthday gift for customers who have stayed 11+ months and still have a running plan. */
async function runDaily() {
  const today = dhakaToday(), md = today.slice(5), yr = today.slice(0, 4), leap = (+yr % 4 === 0 && +yr % 100 !== 0) || +yr % 400 === 0;
  const cutoff = new Date(Date.now() - 335 * 86400000).toISOString();
  const out = { checked: 0, paid: 0 };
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
    const r = await wallet.post(e, BDAY, "reward", "bday-" + e + "-" + yr, "Happy birthday from StreamX");
    if (r && r.ok !== false && !r.dup) out.paid++;
  }
  return out;
}

module.exports = { handle, info, codeFor, adminList, decide, referralPaid, streakBonus, runDaily, AMOUNT, LABEL, CONST: { REFER_PCT, REFER_MAX, BDAY, STREAK_PCT, STREAK_EVERY } };
