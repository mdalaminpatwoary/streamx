/* Customer levels: the amount a customer paid in the last 6 months sets their on-time renewal cashback.
   Starter 2% · Pro 3% (from 5,000) · Elite 5% (from 10,000). Counted: paid online orders (including auto-renew from balance) and purchases the admin added by hand.
   Counted on a monthly basis: a plan longer than 6 months counts only 6 of its months (a 12-month plan counts half its price, an 18-month plan a third), so one big yearly payment cannot jump a level.
   Not counted: balance top-ups, cashback itself, and the discount on a coupon. The window rolls, so a level can go down when old orders pass 6 months.
   Nothing is stored: the level is worked out from the orders every time. If anything fails the callers fall back to 2%. */
const db = require("./_db");
const norm = (e) => String(e || "").trim().toLowerCase();
const LEVELS = [
  { key: "starter", name: "Starter", min: 0, pct: 2 },
  { key: "pro", name: "Pro", min: 5000, pct: 3 },
  { key: "elite", name: "Elite", min: 10000, pct: 5 },
];
const WINDOW_MONTHS = 6;
const plusMonths = (d, n) => { const x = new Date(d.getTime()); x.setUTCMonth(x.getUTCMonth() + n); return x; };
const dayStr = (d) => new Date(d.getTime() + 6 * 3600000).toISOString().slice(0, 10);   // Dhaka date
/* Share of a price that counts: months up to the 6-month window count in full, the rest of a longer plan does not. */
const share = (months) => { const m = Number(months) || 0; return m > WINDOW_MONTHS ? WINDOW_MONTHS / m : 1; };
const pick = (spend) => LEVELS.reduce((a, l) => (spend >= l.min ? l : a), LEVELS[0]);

/* A line is an on-time renewal when the customer already had this service from an earlier order and it was still running (or ended today) on the day they paid.
   That is the same test the cashback uses. First purchases, late renewals and gift cards do not count. */
async function events(email, exclude) {
  const e = db.q(norm(email)), cut = plusMonths(new Date(), -WINDOW_MONTHS).toISOString(), ev = [];
  const orders = (await db.rest("GET", `orders?email=eq.${e}&paid=eq.true&paid_at=gte.${encodeURIComponent(cut)}&select=mtid,lines,discount,paid_at,delivery&limit=1000`).catch(() => [])) || [];
  if (!orders.length) return ev;
  const subs = (await db.rest("GET", `subscriptions?email=eq.${e}&select=service,end_date,order_ref,created_at&limit=3000`).catch(() => [])) || [];
  orders.forEach((o) => {
    if ((exclude && o.mtid === exclude) || o.delivery === "refunded" || !o.paid_at) return;   // a refunded order does not count
    const paidAt = Date.parse(o.paid_at), day = dayStr(new Date(paidAt)), lines = Array.isArray(o.lines) ? o.lines : [];
    const real = lines.filter((l) => l && l.name !== "Balance top-up");
    const gross = real.reduce((t, l) => t + (Number(l.price) || 0) * (Number(l.q) || 1), 0);
    const off = gross > 0 ? Math.min(1, (Number(o.discount) || 0) / gross) : 0;   // the coupon comes off every line in the same proportion
    let amt = 0;
    real.forEach((l) => {
      if (!(Number(l.months) > 0) || /gift card$/i.test(String(l.name || "")) || !(Number(l.price) > 0)) return;
      const prior = subs.filter((r) => r.service === l.name && r.order_ref !== o.mtid && Date.parse(r.created_at) < paidAt);
      const ontime = prior.some((r) => String(r.end_date).slice(0, 10) >= day);
      if (ontime) amt += (Number(l.price) || 0) * (Number(l.q) || 1) * share(l.months) * (1 - off);
    });
    if (amt > 0) ev.push({ t: paidAt, amt });
  });
  return ev.filter((x) => Number.isFinite(x.t)).sort((a, b) => a.t - b.t);
}

/* { spend, key, name, pct, next: {name, min, pct, need} | null, keep: {until, need} | null, levels } */
async function of(email, opt) {
  const ev = await events(email, opt && opt.exclude);
  const spend = Math.round(ev.reduce((s, x) => s + x.amt, 0) * 100) / 100, cur = pick(spend);
  const nx = LEVELS[LEVELS.indexOf(cur) + 1] || null;
  let keep = null;
  if (cur.min > 0) {   // the day the oldest orders leave the window and the level would drop, and what must be spent by then to keep it
    let left = spend;
    for (const x of ev) {
      left -= x.amt;
      if (left < cur.min) { keep = { until: dayStr(plusMonths(new Date(x.t), WINDOW_MONTHS)), need: Math.ceil(cur.min - left) }; break; }
    }
  }
  return { spend, key: cur.key, name: cur.name, pct: cur.pct, next: nx ? { name: nx.name, min: nx.min, pct: nx.pct, need: Math.ceil(nx.min - spend) } : null, keep, months: WINDOW_MONTHS, levels: LEVELS };
}
/* The cashback percent for a customer, 2 when it cannot be worked out. */
async function pctFor(email, opt) { try { return (await of(email, opt)).pct || 2; } catch (e) { return 2; } }
module.exports = { of, pctFor, LEVELS, pick };
