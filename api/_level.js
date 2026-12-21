/* Customer levels: what a customer has spent on StreamX in the last 365 days (purchases and renewals) sets their on-time renewal cashback.
   Starter 2% · Pro 3% (from 5,000 in 365 days) · Elite 5% (from 10,000 in 365 days). See total() below for exactly what counts.
   Nothing is stored: the level is worked out from the orders every time. If anything fails the callers fall back to 2%. */
const db = require("./_db");
const norm = (e) => String(e || "").trim().toLowerCase();
const LEVELS = [
  { key: "starter", name: "Starter", min: 0, pct: 2 },
  { key: "pro", name: "Pro", min: 5000, pct: 3 },
  { key: "elite", name: "Elite", min: 10000, pct: 5 },
];
const pick = (spend) => LEVELS.reduce((a, l) => (spend >= l.min ? l : a), LEVELS[0]);

/* Last-365-days spend. The level comes from everything a customer has paid StreamX in the last 365 days: new purchases and renewals alike, no once-per-service rule. Each payment counts for 365 days after it was made, so the level moves gradually and never resets on one date.
   Sources: online orders (paid, not refunded, balance top-ups counted when the money is added (orders paid from the balance are left out so nothing counts twice), the coupon discount taken off in proportion) and purchases the admin added by hand
   (the price saved on the subscription; rows waiting for payment are skipped, a refund is taken off). Rows saved without a price count as nothing. */
async function total(email, exclude) {
  const e = db.q(norm(email));
  const since = Date.now() - 365 * 86400000, inYear = (t) => Number.isFinite(t) && t >= since && t <= Date.now() + 86400000, sinceIso = new Date(since).toISOString();
  const [orders, subs, led] = (await Promise.all([   // the three lookups run together
    db.rest("GET", `orders?email=eq.${e}&paid=eq.true&or=(paid_at.gte.${db.q(sinceIso)},created_at.gte.${db.q(sinceIso)})&select=mtid,lines,discount,delivery,paid_at,created_at&limit=5000`).catch(() => []),
    db.rest("GET", `subscriptions?email=eq.${e}&source=eq.admin&price=gt.0&created_at=gte.${db.q(sinceIso)}&select=price,refund_amount,unpaid,created_at&limit=5000`).catch(() => []),
    db.rest("GET", `wallet_ledger?email=eq.${e}&kind=in.(topup,spend)&created_at=gte.${db.q(sinceIso)}&select=amount,kind,ref&limit=5000`).catch(() => []),
  ])).map((x) => x || []);
  const paidFromBalance = new Set(led.filter((x) => x.kind === "spend").map((x) => String(x.ref)));   // paid with balance that was already counted when it was added
  let sum = 0;
  led.forEach((x) => { if (x.kind === "topup" && Number(x.amount) > 0) sum += Number(x.amount); });
  orders.forEach((o) => {
    if ((exclude && o.mtid === exclude) || o.delivery === "refunded" || paidFromBalance.has(String(o.mtid)) || !inYear(Date.parse(o.paid_at || o.created_at))) return;
    const lines = (Array.isArray(o.lines) ? o.lines : []).filter((l) => l && l.name !== "Balance top-up");
    const gross = lines.reduce((t, l) => t + (Number(l.price) || 0) * (Number(l.q) || 1), 0);
    if (gross > 0) sum += Math.max(0, gross - (Number(o.discount) || 0));
  });
  subs.forEach((r) => { if (!r.unpaid && inYear(Date.parse(r.created_at))) sum += Math.max(0, (Number(r.price) || 0) - (Number(r.refund_amount) || 0)); });
  return sum;
}

/* { spend, key, name, pct, next: {name, min, pct, need} | null, keep: null, levels } */
async function of(email, opt) {
  const spend = Math.round((await total(email, opt && opt.exclude)) * 100) / 100, cur = pick(spend), nx = LEVELS[LEVELS.indexOf(cur) + 1] || null;
  return { spend, key: cur.key, name: cur.name, pct: cur.pct, next: nx ? { name: nx.name, min: nx.min, pct: nx.pct, need: Math.max(0, Math.ceil(nx.min - spend)) } : null, keep: null, levels: LEVELS };
}

/* The cashback percent for a customer, 2 when it cannot be worked out. */
async function pctFor(email, opt) { try { return (await of(email, opt)).pct || 2; } catch (e) { return 2; } }
module.exports = { of, pctFor, LEVELS, pick };
