/* GET /api/verify?t=<merchantTransactionId>  ->  { status, amount, ... }
   Asks EPS directly whether the payment succeeded. The page never trusts the URL alone. */
const { config, xhash, epsFetch, getToken } = require("./_eps");
const db = require("./_db");
const subs = require("./_subs");
const auth = require("./_auth");

const esc = (v) => String(v == null ? "" : v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Sends the owner a copy of a PAID order (via Resend). Safe to call many times:
// the idempotency key makes Resend ignore repeats, so refreshing the result page never sends duplicates.
async function mailOrder(j, mtid, env, req) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const mail = require("./_mail");
    const m = mail.orderCopy(req, { ref: mtid, paid: true, amount: j.TotalAmount, method: j.FinancialEntity, eps: j.EpsTransactionId, date: j.TransactionDate, name: j.CustomerName, phone: j.CustomerPhone, email: j.CustomerEmail, items: j.ValueC || j.ProductName, note: j.ValueA, tip: j.ValueB, env });
    await mail.send({ to: process.env.ORDER_EMAIL_TO || "streamx.com.bd@gmail.com", subject: m.subject, html: m.html, text: m.text, replyTo: j.CustomerEmail || undefined, idem: "order-" + mtid });
  } catch (e) { console.error("order email error", e && e.message); }
}

/* True when every plan this paid order created continues one the customer already had (they bought the same service again on the site, which is a renewal). The result page then says "Renewed" instead of showing the new-order delivery notice. */
async function renewedOrder(t) {
  if (!db.enabled()) return { renewed: false };
  try {
    const rows = (await db.rest("GET", `subscriptions?order_ref=eq.${db.q(t)}&select=id,email,service,plan,end_date&order=id.asc&limit=20`)) || [];
    if (!rows.length) return { renewed: false };
    const flags = await Promise.all(rows.map(async (r) => {
      if (!r.email || !r.service) return false;
      const prev = (await db.rest("GET", `subscriptions?email=eq.${db.q(r.email)}&service=eq.${db.q(r.service)}&id=lt.${Number(r.id)}&select=id&limit=1`).catch(() => [])) || [];
      return prev.length > 0;
    }));
    return { renewed: flags.every(Boolean), rows };
  } catch (e) { return { renewed: false }; }
}

/* True when every plan this paid order created already has its login (a ready account was handed over from the vault, or a renewal kept its account). The result page then says "Delivered" instead of the 30 minutes to 3 hours notice. Only a yes/no goes back to the browser, never the login. */
async function deliveredOrder(t) {
  if (!db.enabled()) return false;
  try {
    const rows = (await db.rest("GET", `subscriptions?order_ref=eq.${db.q(t)}&select=id,service,acct_email,acct_phone,acct_family&limit=20`)) || [];
    return rows.length > 0 && rows.every((r) => r.acct_email || r.acct_phone || r.acct_family);
  } catch (e) { return false; }
}

/* A combo order whose Netflix half was handed over from the vault right away while the Prime Video half is still to be added by hand. Only a yes/no goes back to the browser. */
async function comboNetflixReady(t) {
  if (!db.enabled()) return false;
  try {
    const rows = (await db.rest("GET", `subscriptions?order_ref=eq.${db.q(t)}&service=eq.Entertainment%20Combo&select=plan,acct_email&limit=20`)) || [];
    return rows.some((r) => /netflix/i.test(String(r.plan || "")) && String(r.acct_email || "").trim());
  } catch (e) { return false; }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  // Receipt for an extension made in Admin: the signed payload carries the payment details, the customer's contact details come from the database.
  if (req.query && req.query.x) {
    try {
      const x = String(req.query.x).slice(0, 600);
      if (!auth.rok("x|" + x, req.query.k)) return res.status(403).json({ status: "Unknown" });
      const p = JSON.parse(Buffer.from(x, "base64url").toString("utf8"));
      const sub = db.enabled() ? (((await db.rest("GET", `subscriptions?id=eq.${db.q(Number(p.i))}&select=name,email,phone,service,plan&limit=1`)) || [])[0] || null) : null;
      if (!sub) return res.status(200).json({ status: "Unknown" });
      const nm = String(sub.service || "Subscription"), pl = String(sub.plan || "");
      return res.status(200).json({ status: "Success", amount: Number(p.a) || 0, date: String(p.d || ""), method: String(p.m || ""), epsTransactionId: String(p.x || ""), reference: "EXT-" + Number(p.i),
        items: "Renewal | " + nm + (pl ? " (" + pl + ")" : "") + " x1", rewards: Number(p.c) > 0 ? [{ a: Number(p.c), k: "cashback", n: "Cashback for renewing on time" }] : [],
        renewedUntil: p.e ? [{ service: nm, plan: pl, end: String(p.e).slice(0, 10) }] : undefined, customer: { name: sub.name || "", email: sub.email || "", phone: sub.phone || "" } });
    } catch (e) { return res.status(200).json({ status: "Unknown" }); }
  }
  const t = String((req.query && req.query.t) || "");
  if (!/^\d{10,24}$/.test(t)) return res.status(400).json({ error: "Invalid reference." });
  try {
    // Paid from the customer's balance: there is no EPS payment, so answer from our own records.
    if (db.enabled()) {
      let wo = null; try { wo = await db.rest("GET", `orders?mtid=eq.${db.q(t)}&paid_with=eq.balance&select=paid,paid_at,lines`); } catch (e) { /* column not added yet */ }
      if (wo && wo[0] && wo[0].paid) {
        try { await subs.activateOrder(t); } catch (e) { console.error("activate failed", e && e.message); }
        let amt = 0; try { const lg = await db.rest("GET", `wallet_ledger?kind=eq.spend&ref=eq.${db.q(t)}&select=amount`); amt = lg && lg[0] ? -lg[0].amount : 0; } catch (e) { /* ignore */ }
        const L = Array.isArray(wo[0].lines) ? wo[0].lines : [];
        const rn0 = await renewedOrder(t);
        return res.status(200).json({ status: "Success", renewed: rn0.renewed || undefined, delivered: (!rn0.renewed && await deliveredOrder(t)) || undefined, nfx: (!rn0.renewed && await comboNetflixReady(t)) || undefined, gift: L.some((l) => l && l.gift_code) || undefined, amount: amt, date: wo[0].paid_at, method: "StreamX balance", epsTransactionId: "", reference: t, items: L.map((l) => `${l.name} (${l.plan}) x${l.q}`).join("; ") });
      }
    }
    const c = config();
    // EPS is sometimes slow: if the first try times out, try once more before giving up (the result page keeps asking again too).
    let r;
    for (let attempt = 0; ; attempt++) {
      try {
        const token = await getToken(c);
        r = await epsFetch(`${c.base}/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(t)}`, {
          method: "GET",
          headers: { Authorization: "Bearer " + token, "x-hash": xhash(c.hashKey, t) },
        });
        break;
      } catch (e) {
        if (attempt >= 1 || !/abort/i.test(String(e && (e.name + e.message)))) throw e;
      }
    }
    const j = r.json || {};
    if (!j.MerchantTransactionId && !j.Status) return res.status(200).json({ status: "Unknown" });
    if (String(j.Status).toLowerCase() === "success") {
      await mailOrder(j, t, c.env, req);
      if (db.enabled()) { try { await subs.activateOrder(t, { method: j.FinancialEntity, txn: j.EpsTransactionId }); } catch (e) { console.error("activate failed", e && e.message); } }
    }
    // The signed key from the customer's own return link (or renewal email) unlocks their name, email and phone for the receipt. Without it none of that is sent.
    const paid = String(j.Status).toLowerCase() === "success", renewal = paid && /^Renewal \|/i.test(String(j.ValueC || "")), keyed = paid && auth.rok(t, req.query && req.query.k);
    const renewedSite = paid && !renewal ? (await renewedOrder(t)).renewed : false, rn = renewal || renewedSite;
    let ordRow = null, famPayer = "";
    if (paid && db.enabled()) { try { ordRow = ((await db.rest("GET", `orders?mtid=eq.${db.q(t)}&select=email,name,phone,lines&limit=1`)) || [])[0] || null; famPayer = ordRow && Array.isArray(ordRow.lines) ? String(((ordRow.lines.find((l) => l && l.paid_by) || {}).paid_by) || "") : ""; } catch (e) { /* receipt without contact details */ } }
    const ord = keyed ? ordRow : null;
    // A family payer paid for someone else's plan: the order sits on the member's email. The payer's receipt shows the payer's own details (never the member's); the member is told who paid.
    const cust = famPayer ? { name: j.CustomerName || "", email: j.CustomerEmail || famPayer, phone: j.CustomerPhone || "" } : ord ? { name: ord.name || "", email: ord.email || "", phone: ord.phone || "" } : null;
    // A paid renewal: what the customer earned from it (on-time cashback, streak reward), read from the balance ledger, so the result page can show it.
    let rewards;
    if (rn && db.enabled() && /^\d{10,24}$/.test(t)) {
      try {
        const rows = (await db.rest("GET", `wallet_ledger?or=(ref.like.ontime-${t}-*,ref.like.streak-*-${t}-*)&select=amount,kind,note&order=id.asc&limit=20`)) || [];
        rewards = rows.filter((r) => Number(r.amount) > 0).map((r) => ({ a: Number(r.amount), k: r.kind, n: String(r.note || "").slice(0, 120) }));
      } catch (e) { /* rewards not shown */ }
    }
    // The new expiry date(s) of what was renewed, read back from the subscriptions this order created.
    let until;
    if (rn && keyed && db.enabled()) {
      try {
        const sr = (await db.rest("GET", `subscriptions?order_ref=eq.${db.q(t)}&select=service,plan,end_date&order=id.asc&limit=20`)) || [];
        until = sr.filter((x) => x.end_date).map((x) => ({ service: String(x.service || ""), plan: String(x.plan || ""), end: String(x.end_date).slice(0, 10) }));
        if (!until.length) until = undefined;
      } catch (e) { /* expiry line left out */ }
    }
    // Online renewal: email the customer a receipt (same details, "Get receipt" button). Only from the customer's own signed link, and the idempotency key keeps it to one email per order.
    if (renewal && keyed && !famPayer && ord && ord.email && process.env.RESEND_API_KEY) {
      try {
        const mail = require("./_mail"), its = String(j.ValueC).replace(/^Renewal \|\s*/i, "").split(/\s*\|\s*Coupon/i)[0].split(/;\s*/).filter(Boolean).map((x) => { const m = /^(.*?)\s*\((.*)\)\s*x(\d+)$/.exec(x); return m ? { name: m[1], plan: m[2], q: Number(m[3]) } : { name: x, plan: "", q: 1 }; });
        const m = mail.renewalReceipt(req, { mtid: t, key: auth.rkey(t), email: ord.email, name: ord.name, phone: ord.phone, items: its, amount: j.TotalAmount, method: j.FinancialEntity, txn: j.EpsTransactionId, date: j.TransactionDate, cashback: (rewards || []).reduce((a, r) => a + r.a, 0), rewards, until });
        await mail.send({ to: ord.email, subject: m.subject, html: m.html, text: m.text, idem: "renewal-receipt-" + t });
      } catch (e) { console.error("renewal receipt email error", e && e.message); }
    }
    if (famPayer && ordRow && ordRow.email && process.env.RESEND_API_KEY) {
      try {
        const mail = require("./_mail"), svc = String(j.ValueC || "").replace(/^Renewal \|\s*/i, "").split(/\s*\|\s*Coupon/i)[0].replace(/\s*x\d+/g, "").replace(/;\s*/g, ", ");
        await require("./_family").notifyPaid(req, ordRow.email, famPayer, svc, until && until.length ? until.map((u) => u.end).join(", ") : "", t);
        if (keyed && j.CustomerEmail) { const m2 = mail.renewalReceipt(req, { mtid: t, key: auth.rkey(t), email: j.CustomerEmail, name: j.CustomerName, phone: j.CustomerPhone, items: String(j.ValueC).replace(/^Renewal \|\s*/i, "").split(/\s*\|\s*Coupon/i)[0].split(/;\s*/).filter(Boolean).map((x) => { const m = /^(.*?)\s*\((.*)\)\s*x(\d+)$/.exec(x); return m ? { name: m[1], plan: m[2], q: Number(m[3]) } : { name: x, plan: "", q: 1 }; }), amount: j.TotalAmount, method: j.FinancialEntity, txn: j.EpsTransactionId, date: j.TransactionDate, cashback: 0, rewards: [], until }); await mail.send({ to: j.CustomerEmail, subject: m2.subject, html: m2.html, text: m2.text, idem: "renewal-receipt-payer-" + t }); }
      } catch (e) { console.error("family notice error", e && e.message); }
    }
    // Only non-personal fields go back to the browser.
    return res.status(200).json({
      rewards,
      renewed: renewedSite || undefined,
      renewedUntil: until,
      delivered: (paid && !rn && await deliveredOrder(t)) || undefined,
      nfx: (paid && !rn && await comboNetflixReady(t)) || undefined,
      gift: (paid && ordRow && Array.isArray(ordRow.lines) && ordRow.lines.some((l) => l && l.gift_code)) || undefined,
      customer: cust || undefined,
      status: j.Status || "Unknown",
      amount: j.TotalAmount,
      date: j.TransactionDate,
      method: j.FinancialEntity,
      epsTransactionId: j.EpsTransactionId,
      reference: j.MerchantTransactionId,
      items: j.ValueC || j.ProductName || "",
    });
  } catch (e) {
    console.error("verify error", e && e.message);
    // 424 (not 5xx) so Cloudflare does not replace our JSON with its own error page.
    return res.status(424).json({ error: "Could not check the payment right now." });
  }
};
module.exports.mailOrder = mailOrder;
