/* Auto-renew from balance. A customer turns it on for a subscription (My account → Balance); the daily job
   (/api/cron-renew) renews it from their balance on its last day when the balance covers the price. Nothing is charged otherwise.
   Needs the SQL "auto_renew" column (supabase/schema.sql). Each renewal is posted to the ledger once (ref "ar-<subscription id>"). */
const db = require("./_db");
const eps = require("./_eps");
const wallet = require("./_wallet");
const subs = require("./_subs");

/* The catalogue plan a subscription renews as, and its price. null = not renewable here (gift cards, one-off durations, removed plans). */
function priceOf(s) {
  try {
    const P = eps.products(), p = P.find((x) => x.name === s.service);
    if (!p || p.gift) return null;
    const label = String(s.plan || "").indexOf(" · ") > -1 ? String(s.plan).split(" · ")[0] : "";
    let vr = label ? p.variants.find((v) => v.n === label || (v.al || []).includes(label)) : p.variants[0], pl = vr && vr.plans.find((x) => x.m === s.months);
    if (p.packs) { const pk = (label || String(s.plan)).trim(); vr = p.variants[0]; pl = vr.plans.find((x) => x.v === pk) || pl; }
    if (!pl) return null;
    const item = { name: p.name, vr: p.variants.length > 1 && vr ? vr.n : undefined, v: pl.v, q: 1 };
    const line = eps.priceCart([item], { ignoreOff: true })[0];
    if (!(line && line.months)) return null;
    // A reseller's plan renews at the price it was sold at (kept on the subscription), not the website price.
    if (s.reseller_email && Number(s.price) > 0) return { item, line: Object.assign({}, line, { price: Number(s.price) }) };
    return { item, line };
  } catch (e) { return null; }
}
/* The second account of a combo (Prime Video) renews together with the first (Netflix), so only one row of the pair is used. */
const isSecond = (s) => s.service === "Entertainment Combo" && /Prime Video$/i.test(String(s.plan || ""));

async function mailTo(req, to, subject, o) {
  if (!process.env.RESEND_API_KEY || !to) return;
  try {
    const mail = require("./_mail"), S = mail.site(req);
    const html = mail.layout({ req, preheader: o.pre, eyebrow: "Auto-renew", title: o.title, intro: o.intro, body: "", cta: [S + "/account/#balance", o.cta] });
    await mail.send({ to, subject, html, text: o.title + "\n" + o.intro + "\n" + S + "/account/#balance", idem: o.idem });
  } catch (e) { console.error("auto-renew email failed", e && e.message); }
}

/* Renews one subscription from the customer's balance. Returns "renewed" | "low" | "skip" | "failed". */
async function renewOne(s, req, today) {
  await require("./_overrides").load();
  if (isSecond(s)) return "skip";
  const pr = priceOf(s); if (!pr) return "skip";
  // already renewed by hand (or by an earlier run): a later period exists for this service
  const later = await db.rest("GET", `subscriptions?email=eq.${db.q(s.email)}&service=eq.${db.q(s.service)}&end_date=gt.${s.end_date}&select=id&limit=1`);
  if (later && later[0]) return "skip";
  const price = pr.line.price, label = pr.line.name + " (" + pr.line.plan + ") · auto-renew";
  const mtid = Date.now().toString() + Math.floor(1000 + Math.random() * 9000);
  const sp = await wallet.post(s.email, -price, "spend", "ar-" + s.id, label);
  if (sp.dup) return "skip";
  if (!sp.ok) {
    if (s.end_date <= today) await mailTo(req, s.email, "Your " + s.service + " could not renew automatically", { idem: "ar-low-" + s.id + "-" + today, pre: "Your balance is too low to renew.", title: "We could not renew " + s.service, intro: "Your balance is ৳" + sp.balance + ", and the renewal is ৳" + price + ". Add balance or renew in My account to keep your plan running.", cta: "Add balance" });
    return "low";
  }
  try {
    await db.rest("POST", "orders?on_conflict=mtid", [{ mtid, email: s.email, name: s.name || "", phone: s.phone || "", lines: [{ name: pr.line.name, plan: pr.line.plan, months: pr.line.months, q: 1, price }], paid: true, paid_at: new Date().toISOString(), paid_with: "autorenew" }], "resolution=ignore-duplicates");
  } catch (e) {
    console.error("auto-renew order not saved, refunding", e && e.message);
    try { await wallet.post(s.email, price, "refund", "ar-" + s.id, "Auto-renew could not be completed"); } catch (e2) { console.error("refund failed", e2 && e2.message); }
    return "failed";
  }
  try { await subs.activateOrder(mtid); } catch (e) { console.error("auto-renew activate failed", e && e.message); }
  try { await db.rest("PATCH", `subscriptions?order_ref=eq.${db.q(mtid)}`, { auto_renew: true }); } catch (e) { /* keep going: the customer can switch it on again */ }
  await mailTo(req, s.email, "Your " + s.service + " was renewed", { idem: "ar-ok-" + s.id, pre: "Renewed from your balance.", title: s.service + " renewed", intro: "We renewed " + pr.line.plan + " from your balance (৳" + price + "). Your balance is now ৳" + sp.balance + "." + (s.end_date >= today && price > 0 ? " As an on-time renewal, 1% (৳" + (Math.round(price) / 100).toFixed(2).replace(/\.00$/, "") + ") is added back to your balance." : "") + " You can switch auto-renew off any time in My account → Balance.", cta: "Open my account" });
  try {
    const mail = require("./_mail");
    if (process.env.RESEND_API_KEY) { const m = mail.orderCopy(req, { ref: mtid, paid: true, amount: price, method: "Auto-renew from balance", name: s.name, phone: s.phone, email: s.email, items: label, env: "", date: new Date(Date.now() + 6 * 3600000).toISOString().replace("T", " ").slice(0, 16) }); await mail.send({ to: process.env.ORDER_EMAIL_TO || "streamx.com.bd@gmail.com", subject: m.subject, html: m.html, text: m.text, idem: "order-" + mtid }); }
  } catch (e) { console.error("owner copy failed", e && e.message); }
  return "renewed";
}

/* Subscriptions to try today: auto-renew on, ending tomorrow or earlier (up to 3 days ago, in case a run was missed). */
async function run(req) {
  const today = subs.dhakaToday(), hi = new Date(Date.parse(today + "T00:00:00Z") + 86400000).toISOString().slice(0, 10), lo = new Date(Date.parse(today + "T00:00:00Z") - 3 * 86400000).toISOString().slice(0, 10);
  const q0 = `subscriptions?auto_renew=eq.true&end_date=lte.${hi}&end_date=gte.${lo}&select=id,email,name,phone,service,plan,months,end_date`, q1 = "&order=end_date.asc&limit=200";
  let rows;
  try { rows = (await db.rest("GET", q0 + ",price,reseller_email" + q1)) || []; }
  catch (e) { rows = (await db.rest("GET", q0 + q1)) || []; }   // reseller columns not added yet
  const out = { checked: rows.length, renewed: 0, low: 0, skipped: 0, failed: 0 };
  for (const s of rows) {
    try { const r = await renewOne(s, req, today); if (r === "renewed") out.renewed++; else if (r === "low") out.low++; else if (r === "failed") out.failed++; else out.skipped++; }
    catch (e) { console.error("auto-renew error", s.id, e && e.message); out.failed++; }
  }
  return out;
}
module.exports = { priceOf, isSecond, renewOne, run };
