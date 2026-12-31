/* POST /api/checkout  ->  { redirectUrl }
   Creates an EPS payment session for the cart and returns the EPS payment page link. */
const { config, xhash, epsFetch, getToken, priceCart, clean, stage } = require("./_eps");
const db = require("./_db");
const coupons = require("./_coupon");
const auth = require("./_auth");
const profreq = require("./_profreq");

const PHONE = /^(?:(?:\+?88)?01[3-9]\d{8}|\+[1-9]\d{7,14})$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* Plan types ("Netflix|Single Slot") this customer already has (or the family member being renewed for): only they get the renewal price, and only on a renewal order. */
async function renewalServices(b, sess) {
  if (!b.renew || !sess || !db.enabled()) return null;
  const owner = String(b.for ? b.for : sess.e || "").trim().toLowerCase();
  if (!/^\S+@\S+$/.test(owner)) return null;
  try { return new Set(((await db.rest("GET", `subscriptions?email=eq.${db.q(owner)}&select=service,plan&limit=300`)) || []).map((r) => require("./_eps").ownKey(r.service, r.plan))); } catch (e) { return null; }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    if (!b.check) { const th = require("./_throttle"), wait = await th.hit("checkout:" + th.ipOf(req), 30, 600000); if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many orders from your connection. Please wait a few minutes and try again." }); } }
    // Payment-link payment (/pay?amt=): no cart. The customer pays the amount they were sent and submits the Transaction ID; it lands in Admin > Payments to approve (nothing is delivered automatically).
    if (b.linkpay) {
      const lm = b.manual || {}, lMethod = clean(lm.method, 40), lTx = clean(lm.tx, 40).replace(/\s+/g, ""), lAmt = Math.round(Number(b.amount) || 0);
      const lSess = auth.verify(auth.bearer(req), "sess"), lName = clean(b.name, 60), lPhone = clean(b.phone, 20).replace(/[^0-9+]/g, ""), lEmail = (lSess && lSess.e ? String(lSess.e) : clean(b.email, 120)).toLowerCase(), lFor = clean(b.for, 140);
      if (!db.enabled()) return res.status(503).json({ error: "Please confirm your payment on WhatsApp for now." });
      if (!(lAmt >= 1 && lAmt <= 1000000)) return res.status(400).json({ error: "This payment link has no amount. Please confirm on WhatsApp." });
      if (lName.length < 2 || lPhone.replace(/\D/g, "").length < 10) return res.status(400).json({ error: "Enter your name and a valid mobile number." });
      if (!EMAIL.test(lEmail)) return res.status(400).json({ error: "Enter a valid email. Your StreamX account opens with it." });
      if (!lMethod || lTx.length < 4) return res.status(400).json({ error: "Enter how you paid and your Transaction ID." });
      const th2 = require("./_throttle"), w2 = await th2.hit("manualpay:" + th2.ipOf(req), 12, 3600000);
      if (w2) { res.setHeader("Retry-After", String(w2)); return res.status(429).json({ error: "Too many submissions. Please wait a little or message us on WhatsApp." }); }
      const same = ((await db.rest("GET", `orders?manual->>txn=eq.${db.q(lTx.toUpperCase())}&manual->>status=eq.pending&email=eq.${db.q(lEmail)}&select=mtid&limit=1`).catch(() => [])) || [])[0];
      if (same) return res.status(200).json({ manual: true, ref: same.mtid, total: lAmt, again: true });
      const lref = Date.now().toString() + Math.floor(1000 + Math.random() * 9000);
      const man = { status: "pending", kind: "link", method: lMethod, tx: lTx, txn: lTx.toUpperCase(), amt: lAmt, total: lAmt, by: lName, for: lFor, at: new Date().toISOString() };
      try { await db.rest("POST", "orders?on_conflict=mtid", [{ mtid: lref, email: lEmail, name: lName, phone: lPhone, lines: [{ name: "Payment link", plan: lFor || ("৳" + lAmt), price: lAmt, q: 1, months: null }], manual: man, pay_method: ("Manual · " + lMethod).slice(0, 60) }], "resolution=ignore-duplicates"); }
      catch (e) { console.error("link payment not saved", e && e.message); return res.status(500).json({ error: "We could not save your payment just now. Please confirm it on WhatsApp." }); }
      try {
        const mail = require("./_mail");
        if (process.env.RESEND_API_KEY) {
          const m = mail.orderCopy(req, { ref: lref, paid: false, amount: lAmt, method: "MANUAL " + lMethod + " · " + lTx, name: lName, phone: lPhone, email: lEmail, items: "PAYMENT LINK TO CHECK" + (lFor ? ": " + lFor : ""), note: "", tip: "", env: "", date: new Date(Date.now() + 6 * 3600000).toISOString().replace("T", " ").slice(0, 16) + " (Dhaka)" });
          await mail.send({ to: process.env.ORDER_EMAIL_TO || "streamx.com.bd@gmail.com", subject: "Payment to check · " + m.subject, html: m.html, text: m.text, replyTo: lEmail, idem: "manual-" + lref });
        }
      } catch (e) { console.error("link payment email failed", e && e.message); }
      try { if (process.env.RESEND_API_KEY) { const mail = require("./_mail"), m = mail.paymentReceived(req, { name: lName, ref: lref, total: lAmt, method: lMethod, tx: lTx, for: lFor }); await mail.send({ to: lEmail, subject: m.subject, html: m.html, text: m.text, idem: "manual-cust-" + lref }); } } catch (e) { console.error("customer payment mail failed", e && e.message); }
      try { await require("./_activity").log("Manual payment submitted", { email: lEmail, name: lName, detail: "৳" + lAmt + " · " + lMethod + " · " + lTx + " · payment link" + (lFor ? " · " + lFor : "") + " · ref " + lref }); } catch (e) { /* optional */ }
      return res.status(200).json({ manual: true, ref: lref, total: lAmt });
    }
    // A signed-in customer (checkout or renewal): the email always comes from their verified session, never from the request.
    const sess = auth.verify(auth.bearer(req), "sess");
    if (b.renew && !sess) return res.status(401).json({ error: "Please sign in again." });
    const name = clean(b.name, 60), email = sess ? sess.e : clean(b.email, 100), phone = clean(b.phone, 20).replace(/[\s\-()]/g, "");
    if (!b.check && name.length < 2) return res.status(400).json({ error: "Please enter your name." });
    if (!b.check && !EMAIL.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });
    if (!b.check && !PHONE.test(phone)) return res.status(400).json({ error: "Please enter a valid mobile number (01XXXXXXXXX, or with country code like +358442354993)." });

    // Pay page (shared link): a plain amount instead of a cart. Creates no subscription by itself, so the order is delivered by hand after you match it on WhatsApp.
    // Balance top-up (online): a single "Balance top-up" line for the amount the signed-in customer chose. A confirmed payment adds it to their balance (see _subs.activateOrder).
    const topup = b.topup ? Math.floor(Number(b.topup)) : 0;
    if (b.topup) {
      if (!sess) return res.status(401).json({ error: "Please sign in again." });
      if (!(topup >= 50 && topup <= 20000)) return res.status(400).json({ error: "Enter an amount between ৳50 and ৳20,000." });
    }
    // Payment due (pay later): the customer pays what they owe. The amount always comes from their own unpaid subscriptions on the server, never from the request.
    let dueLine = null;
    if (b.duepay) {
      if (!sess) return res.status(401).json({ error: "Please sign in again." });
      const rowsD = (await db.rest("GET", `subscriptions?email=eq.${db.q(String(sess.e).toLowerCase())}&unpaid=eq.true&select=id,service,plan,price,due_amount&limit=100`)) || [];
      const want = Array.isArray(b.subs) && b.subs.length ? b.subs.map(Number) : null, pick = rowsD.filter((r) => !want || want.includes(Number(r.id)));
      const amt = pick.reduce((t, r) => t + (Number(r.due_amount) > 0 ? Number(r.due_amount) : Number(r.price) || 0), 0);
      if (!pick.length || !(amt >= 1)) return res.status(400).json({ error: "You have no payment due right now." });
      dueLine = { name: "Payment due", plan: pick.map((r) => r.service).filter((v, i, a) => a.indexOf(v) === i).join(" + "), price: Math.round(amt), q: 1, months: null, subs: pick.map((r) => r.id) };
    }
    const special = !!(topup || dueLine);
    let lines = dueLine ? [dueLine] : topup ? [{ name: "Balance top-up", plan: "৳" + topup, price: topup, q: 1, months: null }] : (await require("./_overrides").load(), priceCart(b.items, { deal: b.deal, renewFor: await renewalServices(b, sess) }));
    // Family: a linked payer renews a plan on a member's account. The plan extends on the MEMBER's account (the order is saved on their email); the payer pays and gets the receipt.
    let fam = null;
    if (b.for && !special) {
      if (!sess || !b.renew || b.gift) return res.status(400).json({ error: "A family renewal needs you to be signed in." });
      try { fam = await require("./_family").authorize(String(sess.e).toLowerCase(), b.for, lines.map((l) => l.name)); } catch (e) { return res.status(403).json({ error: (e && e.message) || "This family link is not active." }); }
    }
    const ordEmail = fam ? fam.email : email, famTag = (x) => (fam ? Object.assign({}, x, { paid_by: String(email).toLowerCase() }) : x);
    // Gift: one plan bought for someone else. The recipient claims it later with a private link (api/_gift.js); the buyer gets no subscription from this order.
    let gift = null;
    if (b.gift && !b.check) {
      if (!sess) return res.status(401).json({ error: "Please sign in to send a gift, so your gift link is saved to your account." });
      if (special || b.renew) return res.status(400).json({ error: "A gift can't be combined with this kind of payment." });
      try { gift = require("./_gift").parse(b.gift, lines); } catch (e) { return res.status(400).json({ error: e.message }); }
      lines[0].gift_code = require("./_gift").newCode();
    }
    // A reseller pays the price each plan was sold to them at, or the reseller list (never the server's catalog price). Everyone else is unchanged.
    if (!special && !b.gift && EMAIL.test(ordEmail)) { try { lines = await require("./_resellers").applyPrices(ordEmail, lines); } catch (e) { console.error("reseller prices skipped", e && e.message); } }
    // Coupon: re-checked here every time. {check:true} only previews the discount (no order is created).
    let cp = null;
    if (b.coupon && !special) {
      try { cp = await coupons.apply(b.coupon, lines, email); }
      catch (e) { if (e instanceof coupons.CouponError) return res.status(400).json({ error: e.message, coupon: true }); throw e; }
    }
    if (b.check) { if (!cp) return res.status(400).json({ error: "Enter a coupon code.", coupon: true }); const st = lines.reduce((s, l) => s + l.price * l.q, 0); return res.status(200).json({ coupon: cp.code, label: cp.label, discount: cp.discount, cashback: cp.cashback || 0, subtotal: st, total: st - cp.discount }); }
    // Private profile: the name and 4-digit PIN the customer chose while ordering (saved with the order; the PIN is encrypted)
    let prof = null;
    if (!special && b.profile) { try { prof = profreq.parse(b.profile); } catch (e) { return res.status(400).json({ error: e.message }); } }
    const tip = special ? 0 : Math.max(0, Math.min(5000, Math.floor(Number(b.tip) || 0)));
    const comment = clean(b.comment, 300);
    const subtotal = lines.reduce((s, l) => s + l.price * l.q, 0);
    const discount = cp ? cp.discount : 0, total = subtotal - discount + tip;
    if (!(total >= 1)) return res.status(400).json({ error: "Invalid total." });

    if (b.manual && (gift || b.wallet)) return res.status(400).json({ error: "A gift or a balance payment can't be submitted this way. Please pay online or confirm on WhatsApp." });
    if (b.manual) { const th = require("./_throttle"), wait = await th.hit("manualpay:" + th.ipOf(req), 12, 3600000); if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many submissions. Please wait a little or message us on WhatsApp." }); } }
    if (b.manual) {
      const dTx = clean((b.manual || {}).tx, 40).replace(/\s+/g, "");
      if (!clean((b.manual || {}).method, 40) || dTx.length < 4) return res.status(400).json({ error: "Enter how you paid and your Transaction ID." });
      // The same Transaction ID twice is not refused (a bank or number reference can be reused): Admin > Payments warns you instead. Only an exact repeat from the same customer (a double tap) returns the first submission.
      if (db.enabled()) { const same = ((await db.rest("GET", `orders?manual->>txn=eq.${db.q(dTx.toUpperCase())}&manual->>status=eq.pending&email=eq.${db.q(ordEmail.toLowerCase())}&select=mtid&limit=1`).catch(() => [])) || [])[0]; if (same) return res.status(200).json({ manual: true, ref: same.mtid, total, again: true }); }
    }
    // Pay with balance: the amount is taken from the customer's balance in one safe step, then the order is saved as paid and the subscription is created.
    if (b.wallet && !topup && !b.manual) {   // also pays a due from the balance
      if (!sess) return res.status(401).json({ error: "Please sign in again." });
      const wallet = require("./_wallet"), subs = require("./_subs");
      const wm = Date.now().toString() + Math.floor(1000 + Math.random() * 9000);
      const wsum = lines.map((l) => `${l.name} (${l.plan}) x${l.q}`).join("; ") + (cp ? (cp.cashback ? ` | Coupon ${cp.code} (cashback)` : ` | Coupon ${cp.code} -৳${cp.discount}`) : "");
      let sp;
      try { sp = await wallet.post(email, -total, "spend", wm, wsum.slice(0, 120)); }
      catch (e) { console.error("wallet spend failed", e && e.message); return res.status(503).json({ error: "Balance is not available right now. Please pay another way." }); }
      if (!sp.ok) return res.status(402).json({ error: "Your balance is ৳" + sp.balance + ", and this order is ৳" + total + ". Add balance or pay another way.", balance: sp.balance });
      const wrow = { mtid: wm, email: ordEmail.toLowerCase(), name: fam ? fam.name : name, phone: fam ? fam.phone : phone, lines: profreq.attach(lines.map((l) => (l.subs ? { name: l.name, plan: l.plan, months: l.months, q: l.q, price: l.price, subs: l.subs } : { name: l.name, plan: l.plan, months: l.months, q: l.q, price: l.price, ...(l.gift_code ? { gift_code: l.gift_code } : {}) })).map(famTag), prof), paid: true, paid_at: new Date().toISOString(), paid_with: "balance" };
      try { await db.rest("POST", "orders?on_conflict=mtid", [cp ? { ...wrow, coupon: cp.code, discount: cp.discount } : wrow], "resolution=ignore-duplicates"); }
      catch (e) {
        console.error("wallet order save failed, refunding", e && e.message);
        try { await wallet.post(email, total, "refund", wm, "Order could not be saved"); } catch (e2) { console.error("refund failed", e2 && e2.message); }
        return res.status(500).json({ error: "Something went wrong and nothing was charged. Please try again." });
      }
      if (gift) { try { await require("./_gift").create(gift, lines[0], { mtid: wm, email, name }); } catch (e) { console.error("gift save failed, refunding", e && e.message); try { await wallet.post(email, total, "refund", wm, "Gift could not be saved"); } catch (e2) { console.error("refund failed", e2 && e2.message); } return res.status(500).json({ error: "Something went wrong and nothing was charged. Please try again." }); } }
      try { await subs.activateOrder(wm); } catch (e) { console.error("activate failed (retried on the result page)", e && e.message); }
      if (fam) { try { await require("./_family").notifyPaid(req, fam.email, email, lines.map((l) => l.name).join(", "), "", wm); } catch (e) { console.error("family notice failed", e && e.message); } }
      try {
        const mail = require("./_mail");
        if (process.env.RESEND_API_KEY) {
          const m = mail.orderCopy(req, { ref: wm, paid: true, amount: total, method: "StreamX balance", name, phone, email, items: wsum, note: comment, tip: tip ? "৳" + tip : "", env: "", date: new Date(Date.now() + 6 * 3600000).toISOString().replace("T", " ").slice(0, 16) });
          await mail.send({ to: process.env.ORDER_EMAIL_TO || "streamx.com.bd@gmail.com", subject: m.subject, html: m.html, text: m.text, replyTo: email, idem: "order-" + wm });
        }
      } catch (e) { console.error("order email failed", e && e.message); }
      const wsite = (process.env.SITE_URL || "https://" + (req.headers["x-forwarded-host"] || req.headers.host)).replace(/\/$/, "");
      return res.status(200).json({ paid: true, balance: sp.balance, redirectUrl: `${wsite}/payment-result.html?s=success&t=${wm}` });
    }

    const c = b.manual ? {} : config();   // a manual payment needs no EPS settings
    const site = (process.env.SITE_URL || "https://" + (req.headers["x-forwarded-host"] || req.headers.host)).replace(/\/$/, "");
    const stamp = Date.now().toString() + Math.floor(1000 + Math.random() * 9000);
    const mtid = stamp; // unique, 10+ digits
    const ret = (s) => `${site}/payment-result.html?s=${s}&t=${mtid}&k=${auth.rkey(mtid)}`;   // k lets the customer (and only them) open a receipt with their details
    const itemName = (l) => `${l.name} (${l.plan}) ×${l.q}`;
    const summary = lines.map((l) => `${l.name} (${l.plan}) x${l.q}`).join("; ") + (cp ? (cp.cashback ? ` | Coupon ${cp.code} (cashback)` : ` | Coupon ${cp.code} -৳${cp.discount}`) : "");
    const ip = clean((req.headers["x-forwarded-for"] || "").split(",")[0], 45) || "0.0.0.0";

    // Remember what was ordered so a confirmed payment can create the customer's subscription records. Never blocks checkout.
    if (db.enabled()) {
      const row = { mtid, email: ordEmail.toLowerCase(), name: fam ? fam.name : name, phone: fam ? fam.phone : phone, lines: profreq.attach(lines.map((l) => (l.subs ? { name: l.name, plan: l.plan, months: l.months, q: l.q, price: l.price, subs: l.subs } : { name: l.name, plan: l.plan, months: l.months, q: l.q, price: l.price, ...(l.gift_code ? { gift_code: l.gift_code } : {}) })).map(famTag), prof) };
      try { await db.rest("POST", "orders?on_conflict=mtid", [cp ? { ...row, coupon: cp.code, discount: cp.discount } : row], "resolution=ignore-duplicates"); }
      catch (e) {
        console.error("order save failed", e && e.message);
        if (cp) { try { await db.rest("POST", "orders?on_conflict=mtid", [row], "resolution=ignore-duplicates"); } catch (e2) { console.error("order save retry failed", e2 && e2.message); } }
      }
    }

    // Manual payment: the customer paid by bKash / Nagad / bank etc. and submitted the Transaction ID. The order stays unpaid and appears in Admin > Payments to approve (approving delivers it like an online payment).
    if (b.manual) {
      const mm = b.manual || {}, mMethod = clean(mm.method, 40), mTx = clean(mm.tx, 40).replace(/\s+/g, "");
      if (!db.enabled()) return res.status(503).json({ error: "Please confirm your payment on WhatsApp for now." });
      if (!mMethod || mTx.length < 4) return res.status(400).json({ error: "Enter how you paid and your Transaction ID." });
      const man = { status: "pending", method: mMethod, tx: mTx, txn: mTx.toUpperCase(), amt: Math.max(0, Math.round(Number(mm.amt) || 0)), total, from: clean(mm.from, 30), by: clean(mm.name, 60) || name, at: new Date().toISOString() };
      try { const saved = await db.rest("PATCH", `orders?mtid=eq.${db.q(mtid)}`, { manual: man, pay_method: ("Manual · " + mMethod).slice(0, 60) }, "return=representation"); if (!saved || !saved[0]) throw new Error("order row missing"); }
      catch (e) { console.error("manual payment not saved", e && e.message); return res.status(500).json({ error: "We could not save your payment just now. Please confirm it on WhatsApp." }); }
      try {
        const mail = require("./_mail");
        if (process.env.RESEND_API_KEY) {
          const m = mail.orderCopy(req, { ref: mtid, paid: false, amount: total, method: "MANUAL " + mMethod + " · " + mTx, name, phone, email, items: "MANUAL PAYMENT TO CHECK: " + summary, note: comment, tip: tip ? "৳" + tip : "", env: "", date: new Date(Date.now() + 6 * 3600000).toISOString().replace("T", " ").slice(0, 16) + " (Dhaka)" });
          await mail.send({ to: process.env.ORDER_EMAIL_TO || "streamx.com.bd@gmail.com", subject: "Payment to check · " + m.subject, html: m.html, text: m.text, replyTo: email, idem: "manual-" + mtid });
        }
      } catch (e) { console.error("manual payment email failed", e && e.message); }
      try { if (process.env.RESEND_API_KEY && EMAIL.test(ordEmail)) { const mail = require("./_mail"), m = mail.paymentReceived(req, { name, ref: mtid, total, method: mMethod, tx: mTx, for: lines.map((l) => l.name).join(", ") }); await mail.send({ to: ordEmail, subject: m.subject, html: m.html, text: m.text, idem: "manual-cust-" + mtid }); } } catch (e) { console.error("customer payment mail failed", e && e.message); }
      try { await require("./_activity").log("Manual payment submitted", { email: ordEmail, name, service: lines.map((l) => l.name).join(", "), detail: "৳" + total + " · " + mMethod + " · " + mTx + " · order " + mtid }); } catch (e) { /* optional */ }
      return res.status(200).json({ manual: true, ref: mtid, total });
    }

    if (gift) { try { await require("./_gift").create(gift, lines[0], { mtid, email, name }); } catch (e) { console.error("gift save failed", e && e.message); return res.status(500).json({ error: "Something went wrong and nothing was charged. Please try again." }); } }

    const token = await getToken(c);
    const body = (txnType) => ({
      merchantId: c.merchantId,
      storeId: c.storeId,
      CustomerOrderId: "SX" + stamp,
      merchantTransactionId: mtid,
      transactionTypeId: txnType,
      financialEntityId: 0,
      transitionStatusId: 0,
      totalAmount: total,
      ipAddress: ip,
      version: "1",
      successUrl: ret("success"),
      failUrl: ret("fail"),
      cancelUrl: ret("cancel"),
      customerName: name,
      customerEmail: email,
      customerAddress: "Dhaka",
      customerAddress2: "",
      customerCity: "Dhaka",
      customerState: "Dhaka",
      customerPostcode: "1361",
      customerCountry: "BD",
      customerPhone: phone,
      shipmentName: name,
      shipmentAddress: "Digital delivery",
      shipmentAddress2: "",
      shipmentCity: "Dhaka",
      shipmentState: "Dhaka",
      shipmentPostcode: "1361",
      shipmentCountry: "BD",
      valueA: comment,
      valueB: tip ? "Tip " + tip : "",
      valueC: ((b.renew && !special ? "Renewal | " : "") + summary).slice(0, 250),   // "Renewal | " lets the payment result page say "renewal received" instead of "delivery in 30 minutes"
      valueD: cp ? (cp.cashback ? "Coupon " + cp.code + " (cashback)" : "Coupon " + cp.code + " -" + cp.discount) : "",
      shippingMethod: "NO",
      noOfItem: String(lines.reduce((s, l) => s + l.q, 0)),
      productName: clean(lines.map(itemName).join(", "), 100),
      productProfile: "digital-subscription",
      productCategory: "Subscription",
      ProductList: lines.map((l) => ({
        ProductName: clean(itemName(l), 100),   // e.g. "Netflix (Share Profile · 1 Month) ×1": what the customer sees on the EPS receipt
        NoOfItem: String(l.q),
        ProductProfile: l.plan,
        ProductCategory: "Subscription",
        ProductPrice: String(l.price),
      })),
    });

    const send = (t) =>
      epsFetch(c.base + "/EPSEngine/InitializeEPS", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, "x-hash": xhash(c.hashKey, mtid) },
        body: JSON.stringify(body(t)),
      });

    let r = await send(c.txnType);
    // The guide shows both 1 (Web) and 10 in samples; retry once with the other if EPS rejects the type.
    if (!(r.json && r.json.RedirectURL)) r = await send(c.txnType === 1 ? 10 : 1);
    if (!(r.json && r.json.RedirectURL)) {
      console.error("EPS initialize failed", r.status, r.text && r.text.slice(0, 400));
      return res.status(424).json({ error: "The payment page could not be opened. Please try again or order on WhatsApp." });   // the technical detail stays in the server log, never on the customer's screen
    }
    // Copy of the order to the shop mailbox right away (payment still pending). Never blocks the customer.
    try {
      const mail = require("./_mail");
      if (process.env.RESEND_API_KEY) {
        const m = mail.orderCopy(req, { ref: mtid, paid: false, amount: total, name, phone, email, items: (b.renew && !special ? "RENEWAL: " : "") + summary, note: comment, tip: tip ? "৳" + tip : "", env: c.env, date: new Date(Date.now() + 6 * 3600000).toISOString().replace("T", " ").slice(0, 16) + " (BD time)" });
        await mail.send({ to: process.env.ORDER_EMAIL_TO || "streamx.com.bd@gmail.com", subject: m.subject, html: m.html, text: m.text, replyTo: email, idem: "placed-" + mtid });
      }
    } catch (e) { console.error("order-placed email failed", e && e.message); }
    return res.status(200).json({ redirectUrl: r.json.RedirectURL });
  } catch (e) {
    const msg = (e && e.message) || "";
    console.error("checkout error", (e && e.stage) || "", msg);
    if (/Your cart|no longer available|not configured/.test(msg)) return res.status(/not configured/.test(msg) ? 424 : 400).json({ error: msg });
    return res.status(424).json({ error: "Something went wrong. Please try again or order on WhatsApp." });   // the technical detail is in the server log above, never on the customer's screen
  }
};
