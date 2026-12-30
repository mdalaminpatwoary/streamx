/* Gifts: a customer pays for a plan and gets a private link; the person they send it to claims it in their own account.
   Flow: checkout (b.gift) -> create() saves a "pending" gift tied to the order -> when the payment is confirmed activateOrder calls paid() ("ready")
   -> the recipient opens /gift/?c=CODE, signs in and claim() adds the subscription to THEIR account (admin delivers it as usual).
   The browser never sets a price or a status: the plan is priced by the server, and only a paid order makes a gift claimable. */
const crypto = require("crypto");
const db = require("./_db");
const { dhakaToday, normEmail, addSub, carryAccount } = require("./_subs");

const OCC = ["gift", "birthday", "eid", "anniversary", "thanks", "parents", "congrats", "love"];
const AL = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // no 0/O/1/I/L
const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const CODE = /^[A-HJKMNP-Z2-9]{12}$/;
const newCode = () => { const b = crypto.randomBytes(12); let s = ""; for (let i = 0; i < 12; i++) s += AL[b[i] % AL.length]; return s; };

/* Checks the buyer's gift details and the cart. Throws a message safe to show. Returns the cleaned details. */
function parse(g, lines) {
  if (!g || typeof g !== "object") throw new Error("Gift details are missing.");
  if (!Array.isArray(lines) || lines.length !== 1 || lines[0].q !== 1 || !(lines[0].months > 0)) throw new Error("A gift is one subscription plan. Please pick a single plan.");
  const occasion = OCC.includes(g.occasion) ? g.occasion : "gift";
  const message = clean(g.message, 300), to = clean(g.to, 40);
  let sendOn = null;
  if (g.sendOn) {
    const d = String(g.sendOn);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d + "T00:00:00Z"))) throw new Error("Pick a valid delivery date.");
    const days = Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(dhakaToday() + "T00:00:00Z")) / 86400000);
    if (days < 0) throw new Error("The delivery date can't be in the past.");
    if (days > 365) throw new Error("Pick a date within the next year.");
    if (days > 0) sendOn = d;
  }
  return { occasion, message, to, sendOn };
}

async function create(g, line, order) {
  const code = CODE.test(String(line.gift_code || "")) ? line.gift_code : newCode();   // the order line already carries this code: paid() finds the gift by it
  await db.rest("POST", "gifts", [{ code, order_ref: order.mtid, buyer_email: normEmail(order.email), buyer_name: clean(order.name, 60), service: line.name, plan: line.plan, months: line.months, price: line.price, occasion: g.occasion, message: g.message, to_name: g.to, send_on: g.sendOn, status: "pending" }], "return=minimal");
  return code;
}

/* Called when the payment is confirmed (safe to repeat). */
async function paid(code, mtid) {
  if (!CODE.test(String(code))) return;
  const r = await db.rest("PATCH", `gifts?code=eq.${db.q(code)}&order_ref=eq.${db.q(mtid)}&status=eq.pending`, { status: "ready" }, "return=representation");
  if (r && r[0]) {
    try {   // the buyer gets the link by email too (once: the status only moves pending -> ready one time)
      if (process.env.RESEND_API_KEY) { const mail = require("./_mail"), m = mail.giftReady(null, r[0], r[0].buyer_name); await mail.send({ to: r[0].buyer_email, subject: m.subject, html: m.html, text: m.text, idem: "gift-" + code }); }
    } catch (e) { console.error("gift email failed", e && e.message); }
    try { await require("./_activity").log("Gift paid", { email: r[0].buyer_email, name: r[0].buyer_name, service: r[0].service, detail: r[0].plan + (r[0].send_on ? " · opens " + r[0].send_on : "") + " · code " + code }); } catch (e) { /* optional */ }
  }
}

const pub = (r) => ({ occasion: r.occasion, message: r.message, from: r.buyer_name, to: r.to_name, service: r.service, plan: r.plan, months: r.months, sendOn: r.send_on, status: r.status, locked: !!(r.send_on && r.send_on > dhakaToday()) });

async function get(code) {
  if (!CODE.test(String(code || ""))) return null;
  const r = await db.rest("GET", `gifts?code=eq.${db.q(code)}&select=*&limit=1`);
  return (r && r[0]) || null;
}

/* Public preview for the recipient's gift page: no emails, no order numbers. */
async function view(code) {
  const r = await get(code);
  return r && r.status !== "pending" && r.status !== "cancelled" ? pub(r) : null;
}

async function claim(code, email, name) {
  const r = await get(code);
  if (!r || r.status === "pending" || r.status === "cancelled") throw Object.assign(new Error("This gift link isn't valid."), { status: 404 });
  if (r.status === "claimed") throw Object.assign(new Error(normEmail(r.claimed_by) === normEmail(email) ? "You've already claimed this gift. Find it in My account." : "This gift has already been claimed."), { status: 409 });
  if (r.send_on && r.send_on > dhakaToday()) throw Object.assign(new Error("This gift opens on " + r.send_on + "."), { status: 425 });
  // Only one request can move ready -> claimed, so a double tap or two devices never gives two subscriptions.
  const w = await db.rest("PATCH", `gifts?code=eq.${db.q(code)}&status=eq.ready`, { status: "claimed", claimed_by: normEmail(email), claimed_at: new Date().toISOString() }, "return=representation");
  if (!w || !w[0]) throw Object.assign(new Error("This gift has already been claimed."), { status: 409 });
  let row;
  try {
    row = await addSub({ email, name: clean(name, 60) || r.to_name || null, service: r.service, plan: r.plan, months: r.months, source: "online", order_ref: "gift-" + code, line_idx: 0, price: 0, notes: "Gift from " + (r.buyer_name || "a friend") });
  } catch (e) {
    try { await db.rest("PATCH", `gifts?code=eq.${db.q(code)}&status=eq.claimed`, { status: "ready", claimed_by: null, claimed_at: null }, "return=minimal"); } catch (e2) { console.error("gift unclaim failed", e2 && e2.message); }
    throw e;
  }
  if (row && row.id) {
    try { await db.rest("PATCH", `gifts?code=eq.${db.q(code)}`, { sub_id: row.id }, "return=minimal"); } catch (e) { /* optional */ }
    try { await require("./_sheet").syncSub(row.id); } catch (e) { /* the sheet is optional */ }
  }
  // A single-slot plan: hand over a ready account from the vault right now. With none ready (or a hiccup) the gift is delivered by hand, as before.
  let delivered = false, kept = false;
  if (row && row.id) {
    // The recipient already has a running plan of this kind: the gift extends it and they keep the same login (no second account from the vault).
    try { kept = await carryAccount(row, email, null, { active: true }); } catch (e) { kept = false; }
    if (kept) { delivered = true; try { await require("./_sheet").syncSub(row.id); } catch (e) { /* the sheet is optional */ } }
    else try {
      const v = require("./_vault");
      if (v.isSingle(r.plan)) { const a = await v.claim({ service: r.service, plan: r.plan, subId: row.id, email, mtid: "gift-" + code }); delivered = !!a; }
    } catch (e) { console.error("gift vault delivery skipped", e && e.message); }
    if (delivered) { try { await require("./_sheet").syncSub(row.id); } catch (e) { /* the sheet is optional */ } }
  }
  try { await require("./_activity").log("Gift claimed", { email, name, service: r.service, sub_id: row && row.id, detail: r.plan + " from " + (r.buyer_name || r.buyer_email) + (kept ? " · extends their running plan, same login kept" : delivered ? " · account handed over from the vault" : " · deliver this one") }); } catch (e) { /* optional */ }
  return { service: r.service, plan: r.plan, delivered };
}

/* Gifts the signed-in customer has bought (with their links). */
async function mine(email) {
  const rows = (await db.rest("GET", `gifts?buyer_email=eq.${db.q(normEmail(email))}&status=in.(ready,claimed)&select=code,order_ref,service,plan,months,occasion,to_name,send_on,status,claimed_at,created_at&order=created_at.desc&limit=50`)) || [];
  return rows;
}

/* Buy 1 get 1 free (see BOGO in _sale.js): when an order is paid, every qualifying paid plan earns one free gift of the same plan, ready to share.
   Safe to run again for the same order: gifts already made for it are counted first. */
async function bonus(ord, lines, mtid) {
  const B = require("./_sale").bogo(); if (!B) return 0;
  let want = 0, plan = "";
  (lines || []).forEach((l) => { if (l && !l.gift_code && l.name === B.service && l.months === B.months && l.price > 0 && !l.subs) { want += Math.max(1, Math.min(10, l.q || 1)); plan = l.plan; } });
  if (!want) return 0;
  const have = (await db.rest("GET", `gifts?order_ref=eq.${db.q(mtid)}&occasion=eq.newyear&select=code`)) || [];
  let made = 0;
  for (let i = have.length; i < want; i++) {
    const code = newCode();
    const r = await db.rest("POST", "gifts", [{ code, order_ref: mtid, buyer_email: normEmail(ord.email), buyer_name: clean(ord.name, 60), service: B.service, plan, months: B.months, price: 0, occasion: "newyear", message: "Happy New Year 2027! This one is on us.", to_name: "", send_on: null, status: "ready" }], "return=representation");
    made++;
    const g = r && r[0];
    if (g) {
      try { if (process.env.RESEND_API_KEY) { const mail = require("./_mail"), m = mail.giftReady(null, g, g.buyer_name); await mail.send({ to: g.buyer_email, subject: m.subject, html: m.html, text: m.text, idem: "gift-" + code }); } } catch (e) { console.error("bonus gift email failed", e && e.message); }
      try { await require("./_activity").log("Free gift", { email: g.buyer_email, name: g.buyer_name, service: g.service, detail: "New Year buy 1 get 1 free \u00b7 " + g.plan + " \u00b7 code " + code }); } catch (e) { /* optional */ }
    }
  }
  return made;
}

module.exports = { bonus, newCode, OCC, CODE, parse, create, paid, view, claim, mine, get };
