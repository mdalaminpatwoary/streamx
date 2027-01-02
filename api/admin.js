/* Owner-only API for the /admin/ page. Every call needs the x-admin-key header (env ADMIN_KEY).
   GET    /api/admin?q=<text>       list / search subscriptions
   POST   /api/admin                add one  {email,name,phone,service,plan,months,start?,notes?}
   GET/POST /api/admin?replace_account=<old email>   list the customers on one account / move them all to a new account
   POST   /api/admin?replace=<id>   replace the account behind a subscription {login details, reason, note}; GET gives its replacement history
   PATCH  /api/admin?id=<n>         change any purchase detail {name,email,phone,service,plan,months,start_date,end_date,price,pay_method,txn_id,channel,notes,source} and/or login details {acct_email, acct_pass, acct_otp, acct_profile, acct_pin}
   PATCH  also takes {refund_amount, refund_method, refund_note} to record a partial refund (empty amount clears it)
   DELETE /api/admin?id=<n>         remove one (also needs header x-admin-confirm = the admin password)
   POST   /api/admin?reconcile=1    check unpaid orders (last 7 days) with EPS and activate the ones EPS says are paid
   POST   /api/admin?sheetsync=1[&only=Netflix|Netflix Single Slot|Amazon Prime Video|Crunchyroll|Spotify|HBO Max|Hoichoi|ChatGPT|active]   send purchases to the Google Sheets (one tab, or all)
   GET/POST /api/admin?remind=1 | tpl | mark | bell | email   renewal reminders (due list, message texts, sent marks)
   GET    /api/admin?view=orders    list paid orders (newest first) with delivery status
   PATCH  /api/admin?review=<id>  feature or unfeature a review {popular:true|false}; or edit it {edit:true, name, body, … photo_img, photo_clear}
   PATCH  /api/admin?order=<mtid>   set delivery  {delivery:"pending"|"delivered"|"refunded"}
   GET    /api/admin?view=customers&q=<text>   list customers (profiles + purchase history)
   GET/POST/PATCH/DELETE /api/admin?view=coupons | ?coupon=new | ?coupon=<id>   coupon codes
   GET/POST/DELETE /api/admin?view=reviews | ?review=new | ?review=<id>   customer reviews
   GET    /api/admin?view=wallet[&q=<email>]  waiting top-up requests, recent balance history, and one customer's balance
   PATCH  /api/admin?wallet_req=<id> {action:"approve"|"reject", amount?}   approve adds the balance (once); reject frees the transaction ID
   POST   /api/admin?wallet=prepaid {email,name?,phone?,service,vr?,v,months,amount}   customer paid N months up front: balance in, order paid from it, subscription created for N months
   POST   /api/admin?wallet=adjust {email, amount, note}   add (+) or take away (-) balance by hand
   PATCH  /api/admin?customer=<email>          change name / mobile / remove photo {name, phone, remove_photo, notify}. The email can never be changed. */
const crypto = require("crypto");
const db = require("./_db");
/* Months as typed: whole months, or a part month (0.5 = 14 days, 0.25 = 1 week) kept to two decimals. */
const monthsOf = (v) => { const n = Number(v); return n > 0 && n < 1 ? Math.round(n * 100) / 100 : Math.floor(n); };
const { addSub, validDate, normEmail } = require("./_subs");
const activity = require("./_activity");
const access = require("./_access");
const sheet = require("./_sheet");
const throttle = require("./_throttle");
const { cleanPhone } = require("./_phone");

const h = (s) => crypto.createHash("sha256").update(String(s)).digest();
const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

/* A WhatsApp username typed or pasted in a search box: "@shatila_chowdhury", "wa.me/@shatila_chowdhury", "shatila.chowdhury".
   Returns the ways it may be stored: as typed, with spaces for _ . - (how a name is written) and with the separators removed. */
function waVariants(t) {
  let b = String(t || "").trim().replace(/^https?:\/\//i, "").replace(/^(www\.)?(wa\.me|api\.whatsapp\.com|whatsapp\.com|chat\.whatsapp\.com)\//i, "").replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^@+/, "").trim();
  if (b.length < 2) return [];
  const out = new Set([b]);
  if (/[_.\-]/.test(b)) { out.add(b.replace(/[_.\-]+/g, " ").trim()); out.add(b.replace(/[_.\-\s]+/g, "")); }
  return [...out].filter((x) => x.length >= 2);
}

// Optional payment details for hand-added purchases (price, method, transaction id). Returns a warning text if the columns are missing.
async function savePay(row, body) {
  const price = Number(String(body.price || "").replace(/[^0-9.]/g, "")), pay = {};
  if (price > 0 && price < 10000000) pay.price = Math.round(price * 100) / 100;
  const pm = clean(body.pay_method, 30); if (pm) pay.pay_method = pm;
  const tx = clean(body.txn_id, 60); if (tx) pay.txn_id = tx;
  const ch = clean(body.channel, 30); if (ch) pay.channel = ch;
  // Pay later: access is given now, the money comes by the due date. Method and transaction ID are filled in when it is marked paid.
  // Sold to a reseller: the row remembers the reseller, so renewals charge the price it was sold at and the sheet shows the reseller.
  const rsl = String(body.reseller || "").trim().toLowerCase();
  if (rsl && row && row.email === rsl && await require("./_resellers").isReseller(rsl)) pay.reseller_email = rsl;
  if (body.pay_later) { if (!validDate(body.pay_due)) return "the due date is not valid."; pay.unpaid = true; pay.pay_due = body.pay_due; delete pay.pay_method; delete pay.txn_id; }
  // Supplier (JioHotstar, or Spotify on the customer's own mail; admin-only): its own column, so a missing column never blocks the payment details
  let supWarn = "";
  const sup = clean(body.supplier, 60);
  if (sup && row && row.id && /^(jiohotstar|spotify)$/i.test(String(row.service || body.service || ""))) {
    try { await db.rest("PATCH", `subscriptions?id=eq.${row.id}`, { supplier: sup }); }
    catch (e) { console.error("supplier not saved", e && e.message); supWarn = "the supplier could not be saved. Run the latest SQL in Supabase (Supplier column)."; }
  }
  if (!Object.keys(pay).length || !row || !row.id) return supWarn;
  try { await db.rest("PATCH", `subscriptions?id=eq.${row.id}`, pay); return supWarn; }
  catch (e) { console.error("payment details not saved", e && e.message); return body.pay_later ? "the unpaid flag could not be saved. Run the latest SQL in Supabase (Pay later columns)." : "the payment details could not be saved. Run the latest SQL in Supabase."; }
}

/* Asks EPS about every unpaid order of the last 7 days and activates the ones EPS says are paid (shared by the admin button and the automatic check). */
async function reconcile(req, days, cap) {
  const eps = require("./_eps"), subs = require("./_subs"), verify = require("./verify");
  const since = new Date(Date.now() - (days || 7) * 86400000).toISOString();
  const rows = (await db.rest("GET", `orders?paid=eq.false&manual=is.null&created_at=gte.${db.q(since)}&select=mtid,email,name,created_at&order=created_at.desc&limit=${cap || 24}`)) || [];
  const found = [];
  // Paid orders that never got their purchase record (activation failed after the payment was marked paid): create it now. Safe to repeat, an order only ever creates its record once.
  try {
    const paid = (await db.rest("GET", `orders?paid=eq.true&created_at=gte.${db.q(new Date(Date.now() - 14 * 86400000).toISOString())}&select=mtid,email,name,lines&order=created_at.desc&limit=60`)) || [];
    const need = paid.filter((o) => Array.isArray(o.lines) && o.lines.some((l) => l && (l.months > 0 || /gift card$/i.test(String(l.name || "")))));
    if (need.length) {
      const have = new Set(((await db.rest("GET", `subscriptions?order_ref=in.(${need.map((o) => db.q(o.mtid)).join(",")})&select=order_ref&limit=500`)) || []).map((r) => String(r.order_ref)));
      for (const o of need.filter((x) => !have.has(String(x.mtid)))) {
        try { const n = await subs.activateOrder(o.mtid); if (n) found.push({ mtid: o.mtid, email: o.email, name: o.name, amount: "", subs: n, fixed: true }); } catch (e) { console.error("re-activate failed", o.mtid, e && e.message); }
      }
    }
  } catch (e) { console.error("missing-record check skipped", e && e.message); }
  if (!rows.length) return { checked: 0, found };
  const c = eps.config(), token = await eps.getToken(c);
  await Promise.all(rows.map(async (o) => {
    try {
      const r = await eps.epsFetch(`${c.base}/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(o.mtid)}`, { method: "GET", headers: { Authorization: "Bearer " + token, "x-hash": eps.xhash(c.hashKey, o.mtid) } });
      const j = r.json || {};
      if (String(j.Status).toLowerCase() === "success") {
        try { await verify.mailOrder(j, o.mtid, c.env, req); } catch (e) { /* the copy email is optional */ }
        const n = await subs.activateOrder(o.mtid, { method: j.FinancialEntity, txn: j.EpsTransactionId });
        found.push({ mtid: o.mtid, email: o.email, name: o.name, amount: j.TotalAmount, subs: n });
      }
    } catch (e) { console.error("reconcile skipped", o.mtid, e && e.message); }
  }));
  return { checked: rows.length, found };
}

const binAdd = (kind, label, subLabel, data) => db.rest("POST", "admin_bin", [{ kind, label: String(label || "").slice(0, 160), sub_label: String(subLabel || "").slice(0, 200), data }], "return=minimal");
const BINERR = "Could not save a copy to the bin, so nothing was deleted. Try again.";
const binRow = async (kind, table, id, label, sub) => {   // copy a row to the bin before it is deleted; false means it could not be saved
  const r = ((await db.rest("GET", `${table}?id=eq.${id}&select=*&limit=1`)) || [])[0]; if (!r) return true;
  try { await binAdd(kind, label(r), sub(r), r); return true; } catch (e) { console.error("bin copy failed", e && e.message); return false; }
};
const BIN_TABLE = { coupon: "coupons", notice: "notices", review: "reviews", plan: "custom_plans", share: "share_accounts", family: "family_links" };
const logRs = (action, detail) => activity.log(action, { detail: String(detail || "").slice(0, 200) });
/* The customer gets an email when the owner adds a subscription by hand (turn off with notify:false). Never blocks the sale; returns true when sent. */
async function mailAdded(req, rows, body, cashback) {
  try {
    if (body.notify === false || !process.env.RESEND_API_KEY) return false;
    const rs = (rows || []).filter((r) => r && r.id); if (!rs.length) return false;
    const mail = require("./_mail"), m = mail.activated(req, { email: rs[0].email, name: rs[0].name, cashback, payLater: !!body.pay_later, payBy: body.pay_due || "", payAmt: rs.reduce((t, r) => t + (Number(r.price) || 0), 0),
      items: rs.map((r) => ({ service: r.service, plan: r.plan, start: r.start_date, end: r.end_date })) });
    await mail.send({ to: rs[0].email, subject: m.subject, html: m.html, text: m.text, idem: "added-" + rs[0].id });
    return true;
  } catch (e) { console.error("added-subscription email failed", e && e.message); return false; }
}

const logAdd = (row, body, extra) => row ? activity.log(body.pay_later ? "Added (pay later)" : "Added", { email: row.email, name: row.name, service: row.service, sub_id: row.id, detail: (row.plan || "") + " \u00b7 until " + row.end_date + (Number(String(body.price || "").replace(/[^0-9.]/g, "")) > 0 ? " \u00b7 \u09f3" + String(body.price).replace(/[^0-9.]/g, "") : "") + (body.pay_later && body.pay_due ? " \u00b7 pay by " + body.pay_due : "") + (extra || "") }) : null;

/* After an extension the duration in the plan name shows the latest extension ("Pack 4 · 6 Months · Netflix" +1 month -> "Pack 4 · 1 Month · Netflix"). null = the plan name has no duration to change. */
function relabelDuration(plan, months) {
  const re = /\d+(?:\.\d+)?\s+Months?\b|\b1 Year\b|\b1 Week\b|\b14 Days\b/, n = Number(months);
  if (!plan || !re.test(String(plan)) || !(n > 0)) return null;
  const t = n === 0.25 ? "1 Week" : n === 0.5 ? "14 Days" : n === 12 ? "1 Year" : n + " Month" + (n === 1 ? "" : "s");
  return String(plan).replace(re, t);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const k = process.env.ADMIN_KEY;
    if (!k || !db.enabled()) return res.status(503).json({ error: "Admin is not configured." });
    const ip = throttle.ipOf(req), wait = await throttle.locked(ip);
    const pk = require("./_passkey"), pkq = req.query && req.query.pk;
    const tokenAuthed = !!req.headers["x-admin-token"] && pk.tokenOk(req.headers["x-admin-token"]);
    // Missed-payment check run by the Google script every minute (same signed key as the forwarder list): asks EPS about unpaid orders and activates paid ones
    if (req.query && req.query.autoreconcile !== undefined) {
      const fw = require("./_forwarder");
      if (wait) return res.status(429).json({ error: "Too many wrong attempts." });
      if (!fw.keyOk(req.headers["x-forwarder-key"])) { await throttle.fail(ip); return res.status(401).json({ error: "Wrong forwarder key." }); }
      try { const r = await reconcile(req, 2, 12); return res.status(200).json({ ok: true, checked: r.checked, found: r.found.length }); } catch (e) { return res.status(500).json({ error: String(e.message || "EPS check failed.").slice(0, 120) }); }
    }
    // Customer list for the Track Accounts "Search" tab (IMPORTDATA in the sheet): every customer, with or without a running subscription. Read-only, protected by its own key.
    if (req.query && req.query.sheetcust !== undefined) {
      const sk = String(process.env.SHEET_CUST_KEY || ""), given = String(req.query.k || "");
      if (wait) return res.status(429).send("Too many wrong attempts.");
      if (!sk || sk.length < 20 || given.length !== sk.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(sk))) { await throttle.fail(ip); return res.status(401).send("Wrong key."); }
      const pageAll = async (path) => { let out = [], off = 0; for (let i = 0; i < 10; i++) { const part = (await db.rest("GET", path + "&limit=1000&offset=" + off)) || []; out = out.concat(part); if (part.length < 1000) break; off += 1000; } return out; };
      const [subs, prof] = await Promise.all([
        pageAll("subscriptions?select=email,name,phone,service,plan,end_date,id&order=id.asc"),
        pageAll("profiles?select=email,name,phone,wa_name&order=email.asc").catch(() => pageAll("profiles?select=email,name,phone&order=email.asc")).catch(() => []),
      ]);
      const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10), m = new Map();
      const get = (e) => { e = normEmail(e); if (!e) return null; if (!m.has(e)) m.set(e, { email: e, name: "", phone: "", wa: "", active: 0, svc: "", plan: "", end: "" }); return m.get(e); };
      subs.forEach((r) => { const c = get(r.email); if (!c) return; c.name = r.name || c.name; c.phone = r.phone || c.phone; if (r.end_date >= today) c.active++; if (!c.end || r.end_date >= c.end) { c.end = r.end_date || c.end; c.svc = r.service || c.svc; c.plan = r.plan || c.plan; } });
      prof.forEach((r) => { const c = get(r.email); if (!c) return; if (r.name) c.name = r.name; if (r.phone) c.phone = r.phone; if (r.wa_name) c.wa = r.wa_name; });
      const cell = (v) => '"' + String(v == null ? "" : v).replace(/[\r\n]+/g, " ").replace(/"/g, '""') + '"';
      const intl = (p) => { const d = String(p || "").replace(/\D/g, ""); if (!d) return ""; if (/^880/.test(d)) return "+" + d; if (/^0/.test(d)) return "+88" + d; return "+880" + d; };
      const rows = [["Name", "Mobile", "WhatsApp name", "Customer mail", "Status", "Last service", "Last plan", "Last end date"]];
      [...m.values()].sort((x, y) => (x.name || x.email).localeCompare(y.name || y.email)).forEach((c) => rows.push([c.name, intl(c.phone), c.wa, c.email, c.active ? "Active subscription" : "No active subscription", c.svc, c.plan, c.end]));
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      return res.status(200).send(rows.map((r) => r.map(cell).join(",")).join("\n"));
    }
    // Netflix code forwarder (Apps Script): live list of active Netflix customers, signed with its own key (not the admin key)
    if (req.query && req.query.rules !== undefined) {
      const fw = require("./_forwarder");
      if (wait) return res.status(429).json({ error: "Too many wrong attempts." });
      if (!fw.keyOk(req.headers["x-forwarder-key"])) { await throttle.fail(ip); return res.status(401).json({ error: "Wrong forwarder key." }); }
      try { return res.status(200).json({ rules: await fw.rules() }); } catch (e) { return res.status(500).json({ error: "Could not read the list: " + String(e.message || "").slice(0, 120) }); }
    }
    // Netflix forwarder report: the script tells the site each time it sends (or skips) a code email, so Admin > Netflix Forwarder can list them. Never carries the code link.
    if (req.query && req.query.fwlog !== undefined && req.method === "POST") {
      const fw = require("./_forwarder");
      if (wait) return res.status(429).json({ error: "Too many wrong attempts." });
      if (!fw.keyOk(req.headers["x-forwarder-key"])) { await throttle.fail(ip); return res.status(401).json({ error: "Wrong forwarder key." }); }
      const b = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body || "{}"); } catch (e) { return {}; } })() : req.body || {};
      const sent = b.kind === "sent", c = (v, n) => String(v == null ? "" : v).replace(/https?:\/\/\S+/g, "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
      const bits = [c(b.type, 20) && "Netflix " + c(b.type, 20), c(b.account, 80) && "account " + c(b.account, 80), c(b.profile, 40) && "profile " + c(b.profile, 40), !sent && c(b.reason, 160), c(b.subject, 100) && "\u201c" + c(b.subject, 100) + "\u201d"].filter(Boolean);
      await require("./_activity").log(sent ? "Code forwarded" : "Code not forwarded", { email: c(b.to, 120), name: c(b.name, 80), service: "Netflix", detail: bits.join(" \u00b7 ") });
      return res.status(200).json({ ok: true });
    }
    // Fingerprint sign-in: asking for options and logging in need no key (the signed fingerprint is the proof); everything else needs a normal sign-in.
    if (pkq === "options" || pkq === "login") {
      if (wait) return res.status(429).json({ error: "Too many wrong attempts. Try again in " + Math.ceil(wait / 60) + " minute(s)." });
      const pb = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      try {
        if (pkq === "options") return res.status(200).json(await pk.loginOptions(req));
        return res.status(200).json(await pk.login(req, pb));
      } catch (e) { if (pkq === "login") { await throttle.fail(ip); await new Promise((r) => setTimeout(r, 600)); } return res.status(400).json({ error: String(e.message || "Fingerprint sign-in failed.") }); }
    }
    if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many wrong keys. Try again in " + Math.ceil(wait / 60) + " minute(s)." }); }
    if (!tokenAuthed && !crypto.timingSafeEqual(h(req.headers["x-admin-key"] || ""), h(k))) {
      // An empty key is just the page asking "am I signed in?", so only real wrong guesses count.
      if (req.headers["x-admin-key"]) { await throttle.fail(ip); await new Promise((r) => setTimeout(r, 600)); }
      return res.status(401).json({ error: "Wrong admin key." });
    }
    if (req.headers["x-admin-key"]) throttle.clear(ip).catch(() => {});
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    // Sign-in with the admin key: swap it for a signed token that expires, so the page never has to keep the key itself. Needs the key (a token cannot renew itself).
    if (req.query && req.query.session !== undefined && req.method === "POST") {
      if (!req.headers["x-admin-key"] || !crypto.timingSafeEqual(h(req.headers["x-admin-key"]), h(k))) { await throttle.fail(ip); return res.status(401).json({ error: "Wrong admin key." }); }
      return res.status(200).json({ token: pk._t.makeToken(), hours: 12 });
    }
    // Activity log: what was changed from this panel. GET ?activity=1&q=<search>&type=<action>
    if (req.query && req.query.activity !== undefined) {
      if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
      const t = clean(req.query.q, 60).replace(/[(),*%]/g, ""), ty = clean(req.query.type, 40).replace(/[(),*%]/g, "");
      const f = (t ? `&or=(email.ilike.*${db.q(t)}*,name.ilike.*${db.q(t)}*,service.ilike.*${db.q(t)}*,detail.ilike.*${db.q(t)}*)` : "") + (ty ? `&action=eq.${db.q(ty)}` : "");
      try {
        db.rest("DELETE", `admin_activity?at=lt.${encodeURIComponent(new Date(Date.now() - 90 * 864e5).toISOString())}`).catch(() => {});   // entries older than 90 days are dropped
        return res.status(200).json({ rows: (await db.rest("GET", `admin_activity?select=*&order=at.desc&limit=300${f}`)) || [] });
      }
      catch (e) { return res.status(200).json({ rows: [], setup: /admin_activity|relation|42P01/i.test(String(e && e.message)) }); }
    }
    // Netflix code emails (latest 100): GET ?fwlog=1
    if (req.query && req.query.fwlog !== undefined && req.method === "GET") {
      try { return res.status(200).json({ rows: (await db.rest("GET", "admin_activity?select=at,action,email,name,detail&action=in.(%22Code%20forwarded%22,%22Code%20not%20forwarded%22)&order=at.desc&limit=100")) || [] }); }
      catch (e) { return res.status(200).json({ rows: [] }); }
    }
    // Products: price / on-off / badge overrides on top of the catalog file (signed in)
    if (req.query && req.query.ovr !== undefined) {
      const ov = require("./_overrides");
      if (req.method === "GET") { try { return res.status(200).json({ rows: (await db.rest("GET", "catalog_overrides?select=key,price,off,badge,updated_at&limit=2000")) || [] }); } catch (e) { return res.status(400).json({ error: /42P01|does not exist|schema cache|404/.test(String(e.message)) ? "One-time setup: run the newest SQL (catalog_overrides) in Supabase." : String(e.message).slice(0, 160) }); } }
      if (req.method === "POST") {
        const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {}, key = String(b.key || "").slice(0, 200);
        if (key.split("|").length !== 3) return res.status(400).json({ error: "Unknown plan." });
        if (b.reset) { await db.rest("DELETE", `catalog_overrides?key=eq.${db.q(key)}`); ov.bust(); return res.status(200).json({ ok: true }); }
        const price = b.price == null || b.price === "" ? null : Math.round(Number(b.price));
        if (price != null && !(price >= 1 && price <= 1000000)) return res.status(400).json({ error: "Enter a price between 1 and 1,000,000." });
        const row = { key, price, off: !!b.off, badge: String(b.badge || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 30) || null, updated_at: new Date().toISOString() };
        if (row.price == null && !row.off && !row.badge) { await db.rest("DELETE", `catalog_overrides?key=eq.${db.q(key)}`); ov.bust(); return res.status(200).json({ ok: true, cleared: true }); }
        try { await db.rest("POST", "catalog_overrides?on_conflict=key", [row], "resolution=merge-duplicates"); } catch (e) { return res.status(400).json({ error: /42P01|does not exist|schema cache/.test(String(e.message)) ? "One-time setup: run the newest SQL (catalog_overrides) in Supabase." : String(e.message).slice(0, 160) }); }
        ov.bust(); return res.status(200).json({ ok: true });
      }
    }
    // Products > "Add a plan": plans added on top of the catalog file. Drafts are only visible here; Publish makes them live (GET ?cplans=1 | POST ?cplan=new | PATCH/DELETE ?cplan=<id>)
    if (req.query && (req.query.cplans !== undefined || req.query.cplan !== undefined)) {
      const cu = require("./_custom"), eps = require("./_eps"), ov = require("./_overrides");
      const setup = (e) => /42P01|does not exist|schema cache|404/.test(String(e && e.message)) ? "One-time setup: run the newest SQL (custom_plans) in Supabase." : String((e && e.message) || "Could not save.").slice(0, 160);
      const line = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
      const list = (v, n, m) => (Array.isArray(v) ? v : String(v || "").split("\n")).map((x) => line(x, n)).filter(Boolean).slice(0, m);
      if (req.method === "GET") {
        try { const rows = (await db.rest("GET", "custom_plans?select=id,product,name,tag,line,features,notes,prices,status,updated_at&order=id.desc&limit=500")) || []; return res.status(200).json({ rows, durations: cu.DUR }); }
        catch (e) { return res.status(400).json({ error: setup(e) }); }
      }
      const b = body;
      /* Checks the fields and builds the row. A plan name can only be chosen while it is a draft: customers' purchases and renewals are matched by name. */
      const parse = async (cur) => {
        const prices = {};
        Object.keys(b.prices || {}).forEach((m) => { const mm = Number(m), pr = Math.round(Number(b.prices[m])); if (cu.DUR[mm] && pr >= 1 && pr <= 1000000) prices[String(mm)] = pr; });
        if (!Object.keys(prices).length) return { error: "Add a price for at least one duration." };
        const row = { tag: line(b.tag, 30), line: line(b.line, 220), features: list(b.features, 110, 14), notes: list(b.notes, 110, 6), prices, updated_at: new Date().toISOString() };
        if (!row.features.length) return { error: "Add at least one feature (one per line)." };
        if (!cur || cur.status === "draft") {
          const product = line(b.product, 60), name = line(b.name, 60), P = eps.products();
          const p = P.find((x) => x.name === product);
          if (!p || p.gift || p.ask || p.name === "Entertainment Combo") return { error: "Choose a service from the list." };
          if (name.length < 2) return { error: "Give the plan a name (at least 2 letters)." };
          if (/[|]/.test(name)) return { error: "The plan name cannot contain the | sign." };
          const taken = p.variants.some((v) => v.n.toLowerCase() === name.toLowerCase() && !(cur && cur.product === p.name && cur.name.toLowerCase() === name.toLowerCase()));
          if (taken) return { error: "This service already has a plan called \u201c" + name + "\u201d. Choose another name." };
          row.product = p.name; row.name = name;
        }
        return { row };
      };
      try {
        await cu.load(true);
        if (req.method === "POST") {
          const r = await parse(null); if (r.error) return res.status(400).json({ error: r.error });
          r.row.status = "draft";
          const made = await db.rest("POST", "custom_plans", [r.row], "return=representation");
          ov.bust(); return res.status(200).json({ ok: true, id: made && made[0] && made[0].id });
        }
        const id = parseInt(req.query.cplan, 10); if (!(id > 0)) return res.status(400).json({ error: "Unknown plan." });
        const cur = ((await db.rest("GET", `custom_plans?id=eq.${id}&select=id,product,name,status`)) || [])[0];
        if (!cur) return res.status(404).json({ error: "This plan no longer exists." });
        if (req.method === "DELETE") {
          if (cur.status !== "draft") return res.status(400).json({ error: "Only a draft can be deleted. Hide a plan that was live: customers who bought it still renew at its price." });
          if (!(await binRow("plan", "custom_plans", id, (r) => r.name || "Draft plan", (r) => [r.product, "draft plan"].filter(Boolean).join(" \u00b7 ")))) return res.status(500).json({ error: BINERR });
          await db.rest("DELETE", `custom_plans?id=eq.${id}`); ov.bust(); return res.status(200).json({ ok: true });
        }
        if (req.method === "PATCH") {
          if (b.status !== undefined && !b.edit) {
            if (!["draft", "live", "hidden"].includes(b.status)) return res.status(400).json({ error: "Unknown status." });
            if (b.status === "draft" && cur.status !== "draft") return res.status(400).json({ error: "A plan that was live cannot go back to draft. Hide it instead." });
            await db.rest("PATCH", `custom_plans?id=eq.${id}`, { status: b.status, updated_at: new Date().toISOString() });
            try { await require("./_activity").log("Plan " + (b.status === "live" ? "published" : b.status === "hidden" ? "hidden" : "set to draft"), { service: cur.product, detail: cur.name }); } catch (e) {}
            ov.bust(); return res.status(200).json({ ok: true });
          }
          const r = await parse(cur); if (r.error) return res.status(400).json({ error: r.error });
          await db.rest("PATCH", `custom_plans?id=eq.${id}`, r.row); ov.bust(); return res.status(200).json({ ok: true });
        }
      } catch (e) {
        return res.status(400).json({ error: /23505|duplicate key/.test(String(e && e.message)) ? "This service already has a plan with that name." : setup(e) });
      }
      return res.status(405).json({ error: "Method not allowed" });
    }
    // Forwarder key + preview of who is forwarded (signed in)
    if (req.query && req.query.forwarder !== undefined) {
      const fw = require("./_forwarder");
      try { return res.status(200).json({ key: fw.key(), rules: await fw.rules() }); } catch (e) { return res.status(400).json({ error: String(e.message || "Could not load.").slice(0, 160) }); }
    }
    // Manage fingerprint devices (signed in already)
    if (pkq) {
      try {
        if (pkq === "reg-options") return res.status(200).json(pk.regOptions(req));
        if (pkq === "register" && req.method === "POST") return res.status(200).json(await pk.register(req, body));
        if (pkq === "list") return res.status(200).json(await pk.list());
        if (pkq === "rename" && req.method === "POST") return res.status(200).json(await pk.rename(body.id, body.name));
        if (pkq === "remove" && req.method === "POST") return res.status(200).json(await pk.remove(body.id));
      } catch (e) { return res.status(400).json({ error: String(e.message || "Fingerprint request failed.") }); }
      return res.status(404).json({ error: "Not found." });
    }
    const id = parseInt((req.query && req.query.id) || "", 10);

    // Renewal reminders: who is due, edit the message texts, mark WhatsApp / email / bell as sent
    if (req.query && req.query.remind !== undefined) {
      const rm = require("./_reminders"), a = String(req.query.remind);
      try {
        if (req.method === "GET") return res.status(200).json(await rm.list());
        if (a === "tpl") return res.status(200).json(await rm.saveTemplate(body.stage, body.body));
        if (a === "mark") return res.status(200).json(await rm.mark(String(body.key || ""), String(body.channel || ""), body.on !== false, undefined, String(body.date || "")));
        if (a === "bell") return res.status(200).json(await rm.bellAll());
        if (a === "auto") return res.status(200).json(await rm.runAuto(req));
        if (a === "email") return res.status(200).json(await rm.emailOne(req, String(body.key || "")));
      } catch (e) { return res.status(400).json({ error: String(e.message || "Could not do that.").slice(0, 200) }); }
      return res.status(404).json({ error: "Not found." });
    }

    // Customer fingerprint / Face ID devices: POST ?cpk=reset {email} removes every saved device of that customer (lost phone, shared phone)
    if (req.query && req.query.cpk !== undefined && req.method === "POST") {
      const em = String((req.body && (typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body).email) || "").trim().toLowerCase();
      if (!em) return res.status(400).json({ error: "Email is missing." });
      try {
        const had = (await db.rest("GET", `passkeys?email=eq.${db.q(em)}&select=id`)) || [];
        if (had.length) await db.rest("DELETE", `passkeys?email=eq.${db.q(em)}`);
        logRs("Fingerprint sign-in reset", em + " \u00b7 " + had.length + " device(s) removed");
        return res.status(200).json({ ok: true, removed: had.length });
      } catch (e) { return res.status(424).json({ error: "Fingerprint sign-in is not set up yet (run the passkeys SQL)." }); }
    }
    // Gifts bought by customers: GET ?gifts=1 (newest first). Read only; paid ones only.
    if (req.query && req.query.gifts !== undefined && req.method === "GET") {
      const rows = (await db.rest("GET", "gifts?status=in.(ready,claimed)&select=code,buyer_email,buyer_name,service,plan,price,occasion,to_name,send_on,status,claimed_by,created_at&order=created_at.desc&limit=200")) || [];
      return res.status(200).json({ rows: rows.map((r) => { const o = Object.assign({}, r); delete o.code; return o; }) });   // the claim code stays private to the buyer and the recipient
    }
    // Manual payments (customers who paid by bKash / Nagad / bank and submitted their Transaction ID): GET ?manualpay=1 lists them (pending first),
    //   PATCH ?manualpay=<order> {action:"approve"|"reject", note}. Approving marks the order paid and delivers it exactly like an online payment.
    if (req.query && req.query.manualpay !== undefined) {
      const mt = clean(req.query.manualpay, 40).replace(/[^0-9A-Za-z]/g, "");
      if (req.method === "GET") {
        const rows = (await db.rest("GET", "orders?manual=not.is.null&select=mtid,email,name,phone,lines,coupon,discount,created_at,paid,manual&order=created_at.desc&limit=200")) || [];
        const out = rows.map((o) => ({ mtid: o.mtid, email: o.email, name: o.name, phone: o.phone, created_at: o.created_at, paid: o.paid, manual: o.manual, coupon: o.coupon, discount: o.discount,
          items: (Array.isArray(o.lines) ? o.lines : []).map((l) => ({ name: l && l.name, plan: l && l.plan, q: l && l.q, price: l && l.price })) }));
        // Same Transaction ID on more than one submission: flag every one of them (a phone-style reference is only a soft warning).
        const key = (x) => String((x.manual && (x.manual.txn || x.manual.tx)) || "").replace(/\s+/g, "").toUpperCase(), by = {};
        out.forEach((x) => { const k = key(x); if (k) (by[k] = by[k] || []).push(x); });
        out.forEach((x) => { const k = key(x), others = (by[k] || []).filter((y) => y.mtid !== x.mtid); if (others.length) x.dups = { soft: /^\+?\d{10,14}$/.test(k), list: others.map((y) => ({ mtid: y.mtid, name: y.name, email: y.email, status: y.manual.status, at: y.manual.at || y.created_at, total: y.manual.total })) }; });
        // The customer's purchases (summary only, no login details), so a verified payment can be turned into an extension right from this list.
        try {
          const ems = [...new Set(out.map((x) => normEmail(x.email)).filter(Boolean))].slice(0, 200);
          if (ems.length) {
            const sb = (await db.rest("GET", `subscriptions?email=in.(${ems.map((e) => db.q(e)).join(",")})&select=id,email,name,phone,service,plan,months,price,end_date,unpaid&order=end_date.desc&limit=2000`)) || [], by2 = {};   // only what the list shows: the Extend button loads the full, current row when tapped
            sb.forEach((r) => { const e = normEmail(r.email); (by2[e] = by2[e] || []).push(r); });
            out.forEach((x) => { x.subs = (by2[normEmail(x.email)] || []).slice(0, 12); });
          }
        } catch (e) { /* the list still works without the subscriptions */ }
        out.sort((a, b) => (a.manual.status === "pending" ? 0 : 1) - (b.manual.status === "pending" ? 0 : 1));
        return res.status(200).json({ rows: out, pending: out.filter((x) => x.manual.status === "pending").length });
      }
      if (req.method === "PATCH" && mt) {
        const o = ((await db.rest("GET", `orders?mtid=eq.${db.q(mt)}&select=*`)) || [])[0];
        if (!o || !o.manual) return res.status(404).json({ error: "Payment not found." });
        // An approved payment that was turned into an extension from the Payments list: remember which purchase, so it cannot be extended twice from the same payment.
        if (body.action === "used") {
          if (o.manual.status !== "approved") return res.status(409).json({ error: "Only an approved payment can be marked." });
          const sid = Number(body.sub) || 0; if (!sid) return res.status(400).json({ error: "Missing purchase." });
          const used = (Array.isArray(o.manual.used) ? o.manual.used : []).filter((u) => u && Number(u.sub) !== sid).concat([{ sub: sid, months: Number(body.months) || 0, at: new Date().toISOString() }]).slice(-12);
          await db.rest("PATCH", `orders?mtid=eq.${db.q(mt)}`, { manual: Object.assign({}, o.manual, { used }) });
          return res.status(200).json({ ok: true });
        }
        if (o.manual.status !== "pending") return res.status(409).json({ error: "This payment was already " + o.manual.status + "." });
        const action = body.action === "approve" ? "approve" : body.action === "reject" ? "reject" : "";
        if (!action) return res.status(400).json({ error: "Invalid action." });
        const man = Object.assign({}, o.manual, { status: action === "approve" ? "approved" : "rejected", decided_at: new Date().toISOString(), note: clean(body.note, 160) });
        const claimed = await db.rest("PATCH", `orders?mtid=eq.${db.q(mt)}&manual->>status=eq.pending`, { manual: man }, "return=representation");
        if (!claimed || !claimed[0]) return res.status(409).json({ error: "This payment was just handled." });
        if (action === "approve" && o.manual.kind === "link") {
          // Payment-link payment: nothing to deliver automatically. Mark it paid so it shows in the books; the person adds the subscription by hand if one is needed.
          await db.rest("PATCH", `orders?mtid=eq.${db.q(mt)}`, { paid: true, paid_at: new Date().toISOString(), delivery: "delivered", delivered_at: new Date().toISOString(), eps_txn: String(o.manual.tx || "").slice(0, 60) }, "return=minimal").catch((e) => console.error("link payment mark paid failed", e && e.message));
          try { await require("./_activity").log("Manual payment approved", { email: o.email, name: o.name, detail: "৳" + (o.manual.total || "") + " · " + o.manual.method + " · " + o.manual.tx + " · payment link · ref " + mt }); } catch (e) { /* optional */ }
          return res.status(200).json({ ok: true, status: "approved", subs: 0 });
        }
        if (action === "approve") {
          let n = 0;
          try { n = await require("./_subs").activateOrder(mt, { method: "Manual · " + o.manual.method, txn: o.manual.tx }); }
          catch (e) { console.error("manual payment activation failed", e && e.message); await db.rest("PATCH", `orders?mtid=eq.${db.q(mt)}`, { manual: o.manual }, "return=minimal").catch(() => {}); return res.status(500).json({ error: "Could not deliver the order, so the payment is still pending. Try again." }); }
          try { await require("./_activity").log("Manual payment approved", { email: o.email, name: o.name, detail: "৳" + (o.manual.total || "") + " · " + o.manual.method + " · " + o.manual.tx + " · order " + mt }); } catch (e) { /* optional */ }
          return res.status(200).json({ ok: true, status: "approved", subs: n });
        }
        try { if (body.tell !== false && process.env.RESEND_API_KEY && /^[^\s@]+@[^\s@]+$/.test(o.email || "")) { const mail = require("./_mail"), m = mail.paymentRejected(req, { name: o.name, ref: mt, method: o.manual.method, tx: o.manual.tx, reason: man.note }); await mail.send({ to: o.email, subject: m.subject, html: m.html, text: m.text, idem: "manual-rej-" + mt }); } } catch (e) { console.error("reject mail failed", e && e.message); }
        try { await require("./_activity").log("Manual payment rejected", { email: o.email, name: o.name, detail: o.manual.method + " · " + o.manual.tx + " · order " + mt + (man.note ? " · " + man.note : "") }); } catch (e) { /* optional */ }
        return res.status(200).json({ ok: true, status: "rejected" });
      }
      return res.status(405).json({ error: "Method not allowed" });
    }
    // Resellers: GET ?resellers=1 lists them, ?resellers=prices[&email=] is the price editor, ?resellers=map&email= is the merged price map for the Add form.
    //            POST ?resellers=add {email,name,phone} | remove {email} | prices {email,rows:[{service,plan,price}]}
    if (req.query && req.query.resellers !== undefined) {
      const rs = require("./_resellers"), a = String(req.query.resellers);
      try {
        if (req.method === "GET") {
          if (a === "prices") return res.status(200).json(await rs.editor(String(req.query.email || "")));
          if (a === "map") return res.status(200).json({ map: await rs.priceMap(String(req.query.email || "")) });
          return res.status(200).json(await rs.list());
        }
        if (a === "add") { const r = await rs.add(body); await logRs("Reseller added", r.email); return res.status(200).json(r); }
        if (a === "remove") { const r = await rs.remove(body.email); await logRs("Reseller removed", String(body.email || "")); return res.status(200).json(r); }
        if (a === "prices") { const r = await rs.savePrices(String(body.email || ""), body.rows); await logRs("Reseller prices saved", (body.email || "all resellers") + " \u00b7 " + r.saved + " set, " + r.cleared + " cleared"); return res.status(200).json(r); }
      } catch (e) { return res.status(400).json({ error: String(e.message || "Could not do that.").slice(0, 200) }); }
      return res.status(404).json({ error: "Not found." });
    }

    // Replace whole account: GET ?replace_account=<old email or number> lists its customers, POST moves them all to the new account.
    if (req.query && req.query.replace_account !== undefined) {
      const rp = require("./_replace");
      try {
        if (req.method === "GET") return res.status(200).json({ members: await rp.members(req.query.replace_account) });
        if (req.method === "POST") {
          const r = await rp.replaceAccount(req, body, "admin");
          if (r.done) { let c0 = null; try { const m0 = Array.isArray(body.members) && body.members[0]; if (m0) c0 = ((await db.rest("GET", `subscriptions?id=eq.${parseInt(m0.id, 10) || 0}&select=email,name,service`)) || [])[0] || null; } catch (e) { c0 = null; }
            await activity.log("Whole account replaced", { email: c0 && c0.email, name: c0 && c0.name, service: [].concat(body.service || []).join(", "), detail: body.old + " \u2192 " + (body.acct_email || body.acct_phone || "?") + " \u00b7 " + r.done + " customer" + (r.done > 1 ? "s" : "") + " moved" }); }
          return res.status(r.done ? 200 : 400).json(r.done ? r : { error: (r.failed[0] && r.failed[0].error) || "Nothing was moved.", failed: r.failed }); }
      } catch (e) { return res.status(400).json({ error: String(e.message || "Could not replace the account.").slice(0, 240) }); }
      return res.status(405).json({ error: "Method not allowed." });
    }

    // Replace account: POST ?replace=<sub id> {new login details, reason, note}; GET ?replace=<sub id> gives that subscription's replacement history.
    if (req.query && req.query.replace) {
      const rp = require("./_replace"), rid = parseInt(req.query.replace, 10);
      if (!(rid > 0)) return res.status(400).json({ error: "Missing subscription." });
      try {
        if (req.method === "GET") { const cur = ((await db.rest("GET", `subscriptions?id=eq.${rid}&select=email,service`)) || [])[0]; return res.status(200).json({ history: await rp.history(cur) }); }
        if (req.method === "POST") {
          let was = null; try { was = ((await db.rest("GET", `subscriptions?id=eq.${rid}&select=acct_email,acct_phone,acct_pass,acct_pin,acct_profile,plan`)) || [])[0] || null; } catch (e) { was = null; }
          // A vault account picked in the box: take exactly that one (atomic) so no online order can hand it out too; give it back if the replace fails.
          let vc = null;
          if (body.vault_id) {
            const cs = ((await db.rest("GET", `subscriptions?id=eq.${rid}&select=email,service,plan`)) || [])[0] || {};
            vc = await require("./_vault").takeById(body.vault_id, { email: cs.email, service: "Netflix" });
            if (!vc) throw new Error("That vault account is no longer ready. Pick another one.");
            body.acct_mode = "email_pass"; body.acct_email = vc.acct_email; body.acct_pass = require("./_cred").dec(vc.acct_pass); body.acct_profile = vc.acct_profile || ""; body.acct_pin = require("./_cred").dec(vc.acct_pin);
          }
          let out; try { out = await rp.replace(req, rid, body, "admin"); } catch (e) { if (vc) await require("./_vault").giveBack(vc.id); throw e; }
          const r0 = out && out.row || {};
          // The old login goes back to the vault as "needs password" (it keeps its old password so you can sign in and fix it), unless it was banned or suspended or was never a vault account.
          if (was && was.acct_email && /netflix|entertainment/i.test(r0.service || "") && require("./_vault").isSlot(was.plan || r0.plan)) {
            try {
              const all = (await db.rest("GET", `vault_accounts?service=eq.Netflix&select=id,acct_email,status&limit=500`)) || [], wl = String(was.acct_email).trim().toLowerCase(), ov = all.find((v) => String(v.acct_email || "").trim().toLowerCase() === wl && v.status === "used");
              const fixNote = ("Needs fixing: " + (clean(body.reason, 80) || "replaced") + " (" + new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10) + ")").slice(0, 160);
              if (!ov && !all.some((v) => String(v.acct_email || "").trim().toLowerCase() === wl)) {   // typed in by hand, never in the vault: add it now with the old password, so it can be fixed and reused
                await db.rest("POST", "vault_accounts", [{ service: "Netflix", plan: "Single Slot", acct_email: was.acct_email, acct_pass: was.acct_pass || "", acct_pin: was.acct_pin || "", acct_profile: was.acct_profile || "", status: "needs_password", note: fixNote, prev_customer: String(r0.email || "").toLowerCase(), updated_at: new Date().toISOString() }], "return=minimal");
              }
              if (ov) await db.rest("PATCH", `vault_accounts?id=eq.${ov.id}&status=eq.used`, { status: "needs_password", note: ("Needs fixing: " + (clean(body.reason, 80) || "replaced") + " (" + new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10) + ")").slice(0, 160), prev_customer: String(r0.email || "").toLowerCase(), assigned_email: null, assigned_order: null, assigned_sub: null, assigned_at: null, updated_at: new Date().toISOString() });
            } catch (e) { console.error("old vault account not released", e && e.message); }
          }
          if (vc) { try { await db.rest("PATCH", `vault_accounts?id=eq.${vc.id}`, { assigned_sub: rid, updated_at: new Date().toISOString() }); } catch (e) { /* link is only for the vault list */ } }
          else if (r0.id && body.acct_email && /netflix|entertainment/i.test(r0.service || "")) { try { await require("./_vault").claimByLogin({ service: "Netflix", acctEmail: body.acct_email, email: r0.email, subId: r0.id }); } catch (e) { /* not in the vault */ } }
          await activity.log("Account replaced", { email: r0.email, name: r0.name, service: r0.service, sub_id: rid, detail: ((was && (was.acct_email || was.acct_phone)) || "?") + " \u2192 " + (body.acct_email || body.acct_phone || "?") + (body.reason ? " \u00b7 " + body.reason : "") });
          return res.status(200).json(out);
        }
      } catch (e) { return res.status(400).json({ error: String(e.message || "Could not replace the account.").slice(0, 240) }); }
      return res.status(405).json({ error: "Method not allowed." });
    }

    // Missed payments: EPS says "paid" but the customer's browser never came back to the result page, so the order was never marked paid.
    // This asks EPS about every unpaid order of the last 7 days and activates the ones that were really paid.
    if (req.query && req.query.reconcile && req.method === "POST") return res.status(200).json(Object.assign({ ok: true }, await reconcile(req)));

    // Send every hand-added purchase to the Google Sheet (button on the Active Users tab)
    if (req.query && req.query.sheetsync && req.method === "POST") {
      if (!sheet.enabled() && !sheet.trackOn()) return res.status(200).json({ ok: false, error: "The Google Sheet link is not set up yet (SHEETS_WEBHOOK_URL)." });
      const r = await sheet.syncAll(req.query.offset, req.query.size, String(req.query.only || ""));
      return res.status(200).json(r);
    }

    // Notice board: announcements for every customer (they only raise the bell count)
    if (req.query && (req.query.view === "notices" || req.query.notice)) {
      if (req.method === "GET") return res.status(200).json({ rows: await db.rest("GET", "notices?select=*&order=created_at.desc&limit=100") });
      if (req.method === "POST") {
        const title = clean(body.title, 90), message = clean(body.message, 700);
        const kind = ["info", "price", "offer", "maintenance", "important"].includes(body.kind) ? body.kind : "info";
        if (!title) return res.status(400).json({ error: "Please add a title." });
        let exp = null;
        if (body.expires_at) { const d = new Date(body.expires_at); if (isNaN(d)) return res.status(400).json({ error: "Invalid expiry date." }); exp = d.toISOString(); }
        let link = clean(body.link, 300); if (link && !/^(https?:\/\/|\/)/i.test(link)) return res.status(400).json({ error: "The link must start with https:// or /" });
        const base = { title, message, kind, expires_at: exp }, extra = { pinned: !!body.pinned, link, link_label: clean(body.link_label, 30) };
        let row; try { row = (await db.rest("POST", "notices", { ...base, ...extra }, "return=representation"))[0]; }
        catch (e) { if (!extra.pinned && !link) row = (await db.rest("POST", "notices", base, "return=representation"))[0]; else throw new Error("The notice board needs the latest SQL in Supabase (pinned and link)."); }
        return res.status(200).json({ row });
      }
      if (req.method === "DELETE") {
        const nid = parseInt(req.query.notice, 10);
        if (!(nid > 0)) return res.status(400).json({ error: "Invalid notice." });
        if (!(await binRow("notice", "notices", nid, (r) => r.title || "Announcement", (r) => r.kind || "update"))) return res.status(500).json({ error: BINERR });
        await db.rest("DELETE", `notices?id=eq.${nid}`);
        return res.status(200).json({ ok: true });
      }
    }
    // Reward claims (Facebook / video review links) waiting for approval: GET ?rewards=list, POST ?rewards=decide {id, approve}
    if (req.query && req.query.rewards) {
      const rw = require("./_rewards");
      try {
        if (req.method === "GET") return res.status(200).json({ rows: await rw.adminList() });
        if (req.method === "POST") {
          const r = await rw.decide(body.id, !!body.approve);
          if (r.error) return res.status(r.code || 400).json({ error: r.error });
          await activity.log(r.status === "approved" ? "Reward approved" : "Reward rejected", { email: r.email, detail: r.status === "approved" ? "\u09f3" + r.amount : "" });
          return res.status(200).json(r);
        }
      } catch (e) { console.error("rewards admin", e && e.message); return res.status(503).json({ error: "Rewards are not set up yet. Run the Rewards SQL in Supabase." }); }
    }
    // Reviews: post and delete customer reviews (shown on the site; proof = screenshot or link to the original review)
    if (req.query && (req.query.view === "reviews" || req.query.review)) {
      const RV = "id,name,role,company,loc,services,rating,body,photo,proof_kind,proof_url,has_img,popular,created_at,kind,institution,country,expat,has_photo";
      if (req.method === "GET") {
        let rows; try { rows = await db.rest("GET", `reviews?select=${RV},source,approved,contact,feat_order&order=created_at.desc&limit=200`); }
        catch (e0) {
          try { rows = await db.rest("GET", `reviews?select=${RV},source,approved,contact&order=created_at.desc&limit=200`); }
          catch (e) { rows = await db.rest("GET", `reviews?select=${RV}&order=created_at.desc&limit=200`); } // new columns not added yet
        }
        return res.status(200).json({ rows });
      }
      /* Shared by "post" and "edit": checks the fields and builds the row. photoV is a short version token so a changed photo is never served from an old cache. */
      const parseReview = (edit) => {
        const name = clean(body.name, 60), text = clean(body.body, 600);
        if (!name || !text) return { error: "Please add the customer's name and the review text." };
        const services = (Array.isArray(body.services) ? body.services : []).map((x) => clean(x, 60)).filter(Boolean).slice(0, 6);
        const rating = Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5));
        let kind = ["image", "link"].includes(body.proof_kind) ? body.proof_kind : "", purl = "", pimg = "";
        if (kind === "link") { purl = clean(body.proof_url, 400); if (!/^https?:\/\//i.test(purl)) return { error: "The review link must start with https://" }; }
        if (kind === "image") { pimg = String(body.proof_img || ""); if (pimg && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(pimg) || pimg.length > 400000)) return { error: "The screenshot must be a JPEG, PNG or WebP image under 300 KB." }; if (!pimg && !edit) return { error: "The screenshot must be a JPEG, PNG or WebP image under 300 KB." }; }
        let photo = clean(body.photo, 400); if (photo && !/^https?:\/\//i.test(photo)) photo = "";
        const student = body.kind === "student", country = /^[A-Za-z]{2}$/.test(String(body.country || "")) ? String(body.country).toUpperCase() : "";
        let phimg = String(body.photo_img || ""); if (phimg && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(phimg) || phimg.length > 150000)) return { error: "The customer photo must be a JPEG, PNG or WebP image." };
        const row = { name, role: clean(body.role, 60) || (student ? "Student" : ""), company: student ? "" : clean(body.company, 80), loc: clean(body.loc, 60), services, rating, body: text, popular: !!body.popular, kind: student ? "student" : "pro", institution: student ? clean(body.institution, 100) : "", country, expat: !!body.expat && country !== "BD" };
        if (!edit) Object.assign(row, { photo: phimg ? "" : photo, photo_img: phimg, has_photo: !!phimg, proof_kind: kind, proof_url: purl, proof_img: pimg, has_img: !!pimg });
        else {
          // Edit: the saved photo / screenshot stay unless a new one is sent (or removal is asked for)
          if (phimg) Object.assign(row, { photo_img: phimg, has_photo: true, photo: Date.now().toString(36) });
          else if (body.photo_clear) Object.assign(row, { photo_img: "", has_photo: false, photo });
          if (kind === "image") { row.proof_kind = "image"; row.proof_url = ""; if (pimg) Object.assign(row, { proof_img: pimg, has_img: true }); }
          else Object.assign(row, { proof_kind: kind, proof_url: purl, proof_img: "", has_img: false });
        }
        if (!edit && phimg) row.photo = Date.now().toString(36);
        return { row };
      };
      if (req.method === "POST") {
        const r = parseReview(false); if (r.error) return res.status(400).json({ error: r.error });
        const out = (await db.rest("POST", "reviews", r.row, "return=representation"))[0];
        delete out.proof_img; delete out.photo_img; return res.status(200).json({ row: out });
      }
      if (req.method === "PATCH" && req.query.review === "order") {
        // Featured order: the full list of featured review ids, first = shown first in the spotlight
        const ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => parseInt(x, 10)).filter((x) => x > 0).slice(0, 100);
        if (!ids.length) return res.status(400).json({ error: "Nothing to order." });
        try { await Promise.all(ids.map((id, i) => db.rest("PATCH", `reviews?id=eq.${id}`, { feat_order: i + 1 }))); }
        catch (e) { return res.status(500).json({ error: /feat_order/.test(String(e && e.message)) ? "Ordering is not set up yet. Run the new SQL in Supabase first." : "Could not save the order." }); }
        return res.status(200).json({ ok: true });
      }
      if (req.method === "PATCH") {
        const rid = parseInt(req.query.review, 10);
        if (!(rid > 0)) return res.status(400).json({ error: "Invalid review." });
        if (body.edit) {
          const r = parseReview(true); if (r.error) return res.status(400).json({ error: r.error });
          if (r.row.proof_kind === "image" && !r.row.proof_img) { // keeping the old screenshot: it must exist
            const cur = ((await db.rest("GET", `reviews?id=eq.${rid}&select=has_img`)) || [])[0];
            if (!cur || !cur.has_img) return res.status(400).json({ error: "Choose the screenshot of the original review." });
          }
          await db.rest("PATCH", `reviews?id=eq.${rid}`, r.row);
          return res.status(200).json({ ok: true });
        }
        if (body.approved === undefined && body.popular === undefined) return res.status(400).json({ error: "Nothing to change." });
        await db.rest("PATCH", `reviews?id=eq.${rid}`, body.approved !== undefined ? { approved: !!body.approved } : { popular: !!body.popular, feat_order: null });
        return res.status(200).json({ ok: true });
      }
      if (req.method === "DELETE") {
        const rid = parseInt(req.query.review, 10);
        if (!(rid > 0)) return res.status(400).json({ error: "Invalid review." });
        if (!(await binRow("review", "reviews", rid, (r) => (r.name || "Review") + (r.company ? " \u00b7 " + r.company : ""), (r) => r.rating + " stars \u00b7 " + String(r.body || "").slice(0, 70)))) return res.status(500).json({ error: BINERR });
        await db.rest("DELETE", `reviews?id=eq.${rid}`);
        return res.status(200).json({ ok: true });
      }
    }
    // Shared inbox, read-only (see _inbox.js and scripts/mail-inbox.gs)
    if (req.query && req.query.view === "mail") {
      if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
      const inbox = require("./_inbox"), qs = (v) => String(v || "").slice(0, 200);
      const fresh = { fresh: req.query.fresh === "1" }, st = Math.min(200, Math.max(0, parseInt(req.query.start, 10) || 0));
      res.setHeader("Cache-Control", "private, no-store");
      const r = req.query.id ? await inbox.call({ action: "get", id: qs(req.query.id) }, fresh) : await inbox.call({ action: "list", q: qs(req.query.q), start: st, limit: 12 }, fresh);
      if (r.error) return res.status(500).json({ error: r.error });
      return res.status(200).json(r);
    }
    // Share Profile accounts: one Netflix account, several customers (see _vault.js)
    if (req.query && (req.query.view === "share" || req.query.share)) {
      const vault = require("./_vault"), cred = require("./_cred"), lc = (x) => String(x || "").trim().toLowerCase();
      if (req.method === "GET") return res.status(200).json({ rows: await vault.shareList(), waiting: await vault.shareWaiting() });
      const secret = (v) => { const t = clean(v, 120); if (t && !cred.ready()) throw new Error("AUTH_SECRET is not set, so passwords cannot be stored safely."); return cred.enc(t); };
      const slotsOf = (v) => Math.max(1, Math.min(20, parseInt(v, 10) || 6));
      if (req.method === "POST" && req.query.share === "new") {
        const svc = vault.shareSvc(clean(body.service, 40)), list = [...new Set(String(body.email || "").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];
        if (!list.length || list.some((x) => !/^\S+@\S+\.\S+$/.test(x))) return res.status(400).json({ error: "Enter the login email(s), one per line." });
        const have = ((await db.rest("GET", `share_accounts?service=eq.${db.q(svc)}&select=acct_email&limit=500`)) || []).map((v) => lc(v.acct_email));
        const fresh = list.filter((x) => !have.includes(lc(x))), pin = secret(body.pin);
        if (!fresh.length) return res.status(409).json({ error: list.length > 1 ? "Those accounts are already added." : "That account is already added." });
        const rows = fresh.map((email) => ({ service: svc, acct_email: email, acct_pass: "", acct_pin: pin, acct_profile: clean(body.profile, 60), slots: slotsOf(body.slots), note: clean(body.note, 160), active: true }));
        await db.rest("POST", "share_accounts", rows, "return=minimal");
        activity.log("Share account added", { service: svc, detail: fresh.length + " account(s) \u00b7 " + fresh.join(", ") }).catch(() => {});
        return res.status(200).json({ added: fresh.length, skipped: list.length - fresh.length });
      }
      const sid = parseInt(req.query.share, 10);
      if (!(sid > 0)) return res.status(400).json({ error: "Missing id." });
      const cur = ((await db.rest("GET", `share_accounts?id=eq.${sid}&select=*&limit=1`)) || [])[0];
      if (!cur) return res.status(404).json({ error: "Not found." });
      if (req.method === "POST") {   // deliver a waiting customer from the vault: { sub: <subscription id> }
        const sub = parseInt(body.sub, 10); if (!(sub > 0)) return res.status(400).json({ error: "Missing customer." });
        const r = await vault.deliverShare(sid, sub); if (r.error) return res.status(r.code || 400).json({ error: r.error });
        try { await activity.log("Account delivered", { sub_id: sub, service: cur.service, detail: "Share Profile account " + cur.acct_email + " (" + r.used + "/" + r.slots + ")" }); } catch (e) { /* log is optional */ }
        return res.status(200).json(r);
      }
      if (req.method === "PATCH") {
        const upd = {}, has = (k) => body[k] !== undefined;
        if (has("slots")) upd.slots = slotsOf(body.slots);
        if (has("active")) upd.active = !!body.active;
        if (has("note")) upd.note = clean(body.note, 160);
        if (has("profile")) upd.acct_profile = clean(body.profile, 60);
        if (has("pin")) upd.acct_pin = secret(body.pin);
        if (has("password")) { const pw = clean(body.password, 120); if (!pw) return res.status(400).json({ error: "Enter the new password." }); upd.acct_pass = secret(pw); }
        if (!Object.keys(upd).length) return res.status(400).json({ error: "Nothing to change." });
        const out = (await db.rest("PATCH", `share_accounts?id=eq.${sid}`, upd, "return=representation"))[0];
        { const did = []; if (upd.active !== undefined && upd.active !== (cur.active !== false)) did.push("auto-delivery " + (upd.active ? "on" : "off")); if (upd.slots !== undefined && upd.slots !== cur.slots) did.push("slots " + cur.slots + " to " + upd.slots); if (upd.note !== undefined) did.push("note"); if (upd.acct_profile !== undefined) did.push("profile"); if (upd.acct_pin !== undefined) did.push("PIN"); if (upd.acct_pass) did.push("password");
          activity.log("Share account changed", { email: cur.acct_email, service: cur.service, detail: (did.join(", ") || "saved") + " (values are never logged)" }).catch(() => {}); }
        // Customers already on this account keep working: carry a new password / PIN / profile to their running subscriptions.
        const carry = {}; if (upd.acct_pass) carry.acct_pass = upd.acct_pass; if (upd.acct_pin !== undefined) carry.acct_pin = upd.acct_pin; if (upd.acct_profile !== undefined) carry.acct_profile = upd.acct_profile;
        if (Object.keys(carry).length) { try { await db.rest("PATCH", `subscriptions?service=eq.${db.q(cur.service)}&acct_email=eq.${db.q(cur.acct_email)}&plan=ilike.*share*&end_date=gte.${require("./_subs").dhakaToday()}`, carry, "return=minimal"); } catch (e) { console.error("share details not carried", e && e.message); } }
        let notified = null;
        if (body.notify === true && upd.acct_pass) { const ls = require("./_loginsync"); notified = await ls.push(req, { service: cur.service, acctEmail: cur.acct_email, encPass: upd.acct_pass, share: true, key: "sh" + sid }); activity.log("Share account: password sent to customers", { email: cur.acct_email, service: cur.service, detail: ls.summary(notified) + " (password not logged)" }).catch(() => {}); }
        const used = (await vault.shareUsage(cur.service, 0))[lc(cur.acct_email)] || 0;
        return res.status(200).json({ row: vault.shareView(out, used), notified });
      }
      if (req.method === "DELETE") {
        const used = (await vault.shareUsage(cur.service, 0))[lc(cur.acct_email)] || 0;
        if (used > 0) return res.status(409).json({ error: "This account still has " + used + " running customer(s). Turn it off instead (no new customers), and delete it after they expire." });
        if (!(await binRow("share", "share_accounts", sid, (r) => r.acct_email, (r) => [r.service, "shared account", r.slots + " slots"].join(" \u00b7 ")))) return res.status(500).json({ error: BINERR });
        await db.rest("DELETE", `share_accounts?id=eq.${sid}`);
        activity.log("Share account deleted", { email: cur.acct_email, service: cur.service, detail: "in the Bin for 60 days" }).catch(() => {});
        return res.status(200).json({ ok: true });
      }
      return res.status(405).json({ error: "Method not allowed" });
    }
    // Bin: customers and vault accounts deleted in Admin, kept for 60 days so they can be restored
    if (req.query && (req.query.view === "bin" || req.query.bin)) {
      const lc = (x) => String(x || "").trim().toLowerCase();
      if (req.method === "GET") {
        try { await db.rest("DELETE", `admin_bin?deleted_at=lt.${encodeURIComponent(new Date(Date.now() - 60 * 864e5).toISOString())}`); } catch (e) { /* cleanup is best effort */ }
        const rows = (await db.rest("GET", "admin_bin?select=id,kind,label,sub_label,deleted_at&order=deleted_at.desc&limit=300")) || [];
        return res.status(200).json({ rows });
      }
      const bid = parseInt(req.query.bin, 10);
      if (!(bid > 0)) return res.status(400).json({ error: "Missing id." });
      const it = ((await db.rest("GET", `admin_bin?id=eq.${bid}&select=*&limit=1`)) || [])[0];
      if (!it) return res.status(404).json({ error: "That item is no longer in the bin." });
      if (req.method === "DELETE") { await db.rest("DELETE", `admin_bin?id=eq.${bid}`); return res.status(200).json({ ok: true }); }
      if (req.method === "POST") {   // restore
        const d = it.data || {};
        if (it.kind === "customer") {
          if (((await db.rest("GET", `subscriptions?id=eq.${Number(d.id)}&select=id&limit=1`)) || []).length) return res.status(409).json({ error: "A customer with this ID already exists. Nothing was restored." });
          await db.rest("POST", "subscriptions", [d], "return=minimal");
          let note = "";
          // Archiving put the login in the vault as "needs password": take it back out so it cannot be sold twice.
          try {
            if (d.acct_email && require("./_vault").isSlot(d.plan)) {
              const vs = (await db.rest("GET", `vault_accounts?select=id,acct_email,status,prev_customer,service&limit=500`)) || [], vm = vs.find((v) => lc(v.acct_email) === lc(d.acct_email));
              if (vm && vm.status === "needs_password" && lc(vm.prev_customer) === lc(d.email) && /chatgpt/i.test(vm.service || "")) { await db.rest("PATCH", `vault_accounts?id=eq.${vm.id}&status=eq.needs_password`, { status: "ready", note: "", prev_customer: "", updated_at: new Date().toISOString() }); note = " The sign-out flag on the ChatGPT account was cleared."; }
              else if (vm && vm.status === "needs_password" && lc(vm.prev_customer) === lc(d.email)) { await db.rest("DELETE", `vault_accounts?id=eq.${vm.id}&status=eq.needs_password`); note = " The login left the vault."; }
              else if (vm && vm.status !== "needs_password") note = " Check the Vault: this login is also listed there (" + vm.status + ").";
            }
          } catch (e) { console.error("bin restore: vault check failed", e && e.message); }
          try { await sheet.syncSub(Number(d.id)); } catch (e) { console.error("bin restore: sheet", e && e.message); }
          await db.rest("DELETE", `admin_bin?id=eq.${bid}`);
          await activity.log("Restored", { email: d.email, name: d.name, service: d.service, sub_id: d.id, detail: (d.plan || "") + " \u00b7 valid until " + d.end_date + " \u00b7 from the bin" });
          return res.status(200).json({ ok: true, message: "Customer restored." + note });
        }
        if (it.kind === "vault") {
          const all = (await db.rest("GET", `vault_accounts?service=eq.${db.q(d.service)}&select=acct_email&limit=500`)) || [];
          if (all.some((v) => lc(v.acct_email) === lc(d.acct_email))) return res.status(409).json({ error: "That account is already in the vault. Nothing was restored." });
          const row = Object.assign({}, d); delete row.id;
          await db.rest("POST", "vault_accounts", [row], "return=minimal");
          await db.rest("DELETE", `admin_bin?id=eq.${bid}`);
          return res.status(200).json({ ok: true, message: "Account is back in the vault." });
        }
        if (BIN_TABLE[it.kind]) {
          const tb = BIN_TABLE[it.kind];
          if (((await db.rest("GET", `${tb}?id=eq.${Number(d.id)}&select=id&limit=1`)) || []).length) return res.status(409).json({ error: "This item already exists again. Nothing was restored." });
          try { await db.rest("POST", tb, [d], "return=minimal"); } catch (e) { return res.status(409).json({ error: "Could not restore it. A matching item probably exists already." }); }
          if (it.kind === "plan") { try { require("./_overrides").bust(); } catch (e) { /* catalog refreshes within a minute anyway */ } }
          await db.rest("DELETE", `admin_bin?id=eq.${bid}`);
          return res.status(200).json({ ok: true, message: "Restored." });
        }
        return res.status(400).json({ error: "Unknown item." });
      }
      return res.status(405).json({ error: "Method not allowed" });
    }
    // ChatGPT accounts: Ready-made ones sign in with a password, Renewable ones with an emailed code (OTP). Read-only; built from the customers plus any account added by hand in the vault.
    /* Account tracker (Admin > Account log): the accounts you own, with password (encrypted), supplier, cost, expiry and the replace history. Nothing here touches customers. */
    if (req.query && (req.query.view === "acctlog" || req.query.acctlog)) {
      const cred = require("./_cred"), lc = (x) => String(x || "").trim().toLowerCase(), nowIso = () => new Date().toISOString();
      const dOk = (v) => { const t = String(v || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null; const d = new Date(t + "T00:00:00Z"); return !isNaN(d) && d.toISOString().slice(0, 10) === t ? t : null; };
      const fmt = (r, usage, usagePw) => ({ id: r.id, service: r.service, email: r.acct_email, has_pass: !!r.acct_pass, locked: !!(r.acct_pass && !cred.dec(r.acct_pass)), supplier: r.supplier || "", cost: Number(r.cost) || 0, bought_at: r.bought_at, expires_at: r.expires_at, warranty_until: r.warranty_until, status: r.status, replaces: r.replaces, replaced_by: r.replaced_by, replace_reason: r.replace_reason || "", replaced_at: r.replaced_at, note: r.note || "", history: Array.isArray(r.history) ? r.history : [], created_at: r.created_at, customers: usage ? (usage[lc(r.service) + "|" + lc(r.acct_email)] || 0) : 0, pw_customers: usagePw ? (usagePw[lc(r.service) + "|" + lc(r.acct_email)] || 0) : 0 });
      const log = (r, what, detail) => (Array.isArray(r.history) ? r.history : []).concat([{ at: nowIso(), what, detail: detail || "" }]).slice(-60);
      if (req.method === "GET" && req.query.members) { /* who would be told about a new password: running customers on this login */
        const mid = parseInt(req.query.acctlog, 10), mr = mid ? ((await db.rest("GET", `account_ledger?id=eq.${mid}&select=service,acct_email&limit=1`)) || [])[0] : null;
        if (!mr) return res.status(404).json({ error: "Account not found." });
        const today2 = require("./_subs").dhakaToday();
        const list = (await require("./_loginsync").members(mr.service, mr.acct_email, false)).map((r) => ({ name: r.name || "", plan: r.plan || "", days: Math.round((Date.parse(r.end_date + "T00:00:00Z") - Date.parse(today2 + "T00:00:00Z")) / 86400000) }));
        res.setHeader("Cache-Control", "private, no-store");
        return res.status(200).json({ members: list });
      }
      if (req.method === "GET" && req.query.reveal) { /* a password is sent only when you ask for it, one account at a time */
        const rid = parseInt(req.query.acctlog, 10), rr = rid ? ((await db.rest("GET", `account_ledger?id=eq.${rid}&select=acct_pass&limit=1`)) || [])[0] : null;
        if (!rr) return res.status(404).json({ error: "Account not found." });
        res.setHeader("Cache-Control", "private, no-store");
        return res.status(200).json({ password: rr.acct_pass ? cred.dec(rr.acct_pass) : "" });
      }
      if (req.method === "GET") {
        const today = nowIso().slice(0, 10), usage = {}, usagePw = {};
        ((await db.rest("GET", `subscriptions?acct_email=not.is.null&end_date=gte.${today}&select=service,acct_email,acct_mode,end_date&limit=5000`)) || []).forEach((r) => { { const k = lc(r.service) + "|" + lc(r.acct_email); usage[k] = (usage[k] || 0) + 1; if (r.acct_mode !== "email_otp") usagePw[k] = (usagePw[k] || 0) + 1; } });
        const rows = (await db.rest("GET", "account_ledger?select=*&order=id.desc&limit=2000")) || [];
        res.setHeader("Cache-Control", "private, no-store");
        return res.status(200).json({ rows: rows.map((r) => fmt(r, usage, usagePw)) });
      }
      const STATUS = ["active", "replaced", "expired", "banned", "retired"];
      const fields = (b, cur) => {
        const f = {};
        if (b.service !== undefined) { f.service = clean(b.service, 40); if (!f.service) throw new Error("Choose a service."); }
        if (b.email !== undefined) { f.acct_email = clean(b.email, 120); if (!/^\S+@\S+\.\S+$/.test(f.acct_email) && !/^\+?[\d\s-]{6,20}$/.test(f.acct_email)) throw new Error("Enter the account's login email (or number)."); }
        if (b.password !== undefined) { const t = clean(b.password, 120); if (t && !cred.ready()) throw new Error("AUTH_SECRET is not set, so passwords cannot be stored safely."); f.acct_pass = cred.enc(t); }
        if (b.pin !== undefined) f.acct_pin = cred.enc(clean(b.pin, 60));
        if (b.supplier !== undefined) f.supplier = clean(b.supplier, 80);
        if (b.cost !== undefined) { const c = Number(b.cost); if (!(c >= 0 && c <= 10000000)) throw new Error("Cost must be a number."); f.cost = c; }
        ["bought_at", "expires_at", "warranty_until"].forEach((k) => { if (b[k] !== undefined) { const d = b[k] === "" || b[k] === null ? null : dOk(b[k]); if (b[k] !== "" && b[k] !== null && !d) throw new Error("Check the dates: use the date picker."); f[k] = d; } });
        if (b.note !== undefined) f.note = clean(b.note, 400);
        if (b.status !== undefined) { if (!STATUS.includes(b.status)) throw new Error("Unknown status."); f.status = b.status; }
        return f;
      };
      try {
        if (req.method === "POST" && req.query.acctlog === "new") {
          const f = fields(Object.assign({ cost: 0 }, body)); if (!f.service || !f.acct_email) throw new Error("Service and login are required.");
          const row = Object.assign({ acct_pass: "", acct_pin: "", supplier: "", status: "active", note: "" }, f, { history: [{ at: nowIso(), what: "Added", detail: "" }] });
          const out = (await db.rest("POST", "account_ledger", [row], "return=representation"))[0];
          activity.log("Account log: added", { service: row.service, email: row.acct_email }).catch(() => {});
          return res.status(200).json({ row: fmt(out) });
        }
        const id = parseInt(req.query.acctlog, 10); if (!id) return res.status(400).json({ error: "Missing account." });
        const cur = ((await db.rest("GET", `account_ledger?id=eq.${id}&select=*&limit=1`)) || [])[0];
        if (!cur) return res.status(404).json({ error: "Account not found." });
        if (req.method === "DELETE") { await db.rest("DELETE", `account_ledger?id=eq.${id}`); activity.log("Account log: deleted", { service: cur.service, email: cur.acct_email }).catch(() => {}); return res.status(200).json({ ok: true }); }
        if (req.method === "POST" && req.query.swap) {
          const reason = clean(body.reason, 160); if (!reason) throw new Error("Say why it is being replaced.");
          const nf = body.new_email ? fields({ service: cur.service, email: body.new_email, password: body.new_password || "", supplier: body.supplier !== undefined ? body.supplier : cur.supplier, cost: body.cost !== undefined && body.cost !== "" ? body.cost : 0, expires_at: body.expires_at || "", bought_at: body.bought_at || nowIso().slice(0, 10), warranty_until: body.warranty_until || "" }) : null;
          let made = null;
          if (nf) { made = (await db.rest("POST", "account_ledger", [Object.assign({ acct_pin: "", note: "", status: "active", replaces: id, history: [{ at: nowIso(), what: "Added as a replacement", detail: "for " + cur.acct_email + " (" + reason + ")" }] }, nf)], "return=representation"))[0]; }
          try { await db.rest("PATCH", `account_ledger?id=eq.${id}`, { status: "replaced", replace_reason: reason, replaced_at: nowIso(), replaced_by: made ? made.id : null, updated_at: nowIso(), history: log(cur, "Replaced", reason + (made ? " \u2192 " + made.acct_email : "")) }); }
          catch (e2) { if (made) { try { await db.rest("DELETE", `account_ledger?id=eq.${made.id}`); } catch (e3) { /* best effort */ } } throw e2; }
          activity.log("Account log: replaced", { service: cur.service, email: cur.acct_email, detail: reason }).catch(() => {});
          return res.status(200).json({ ok: true, new_id: made ? made.id : null });
        }
        if (req.method === "PATCH") {
          if (body.password === "") delete body.password; /* an empty box means "keep the current one", never wipe it */
          const f = fields(body), notes = [];
          if (f.acct_pass !== undefined && cred.dec(cur.acct_pass || "") !== cred.dec(f.acct_pass)) notes.push(["Password changed", clean(body.why, 120)]);
          if (f.status && f.status !== cur.status) notes.push(["Status: " + cur.status + " \u2192 " + f.status, clean(body.why, 120)]);
          if (f.supplier !== undefined && f.supplier !== cur.supplier) notes.push(["Supplier: " + (f.supplier || "none"), ""]);
          if (f.expires_at !== undefined && String(f.expires_at || "") !== String(cur.expires_at || "")) notes.push(["Expiry: " + (f.expires_at || "none"), ""]);
          let h = cur; notes.forEach((n) => { h = { history: log(h, n[0], n[1]) }; });
          f.history = notes.length ? h.history : cur.history; f.updated_at = nowIso();
          let out = (await db.rest("PATCH", `account_ledger?id=eq.${id}`, f, "return=representation"))[0];
          /* Optional: pass the new password on to the customers running on this login (their My account login, an email without the password, and a bell notice). */
          let notified = null;
          if (body.notify === true && f.acct_pass !== undefined && cred.dec(f.acct_pass) && cred.dec(cur.acct_pass || "") !== cred.dec(f.acct_pass)) {
            const ls = require("./_loginsync");
            notified = await ls.push(req, { service: cur.service, acctEmail: cur.acct_email, encPass: f.acct_pass, key: "al" + id });
            try { out = (await db.rest("PATCH", `account_ledger?id=eq.${id}`, { history: log(out, "Password sent to customers", ls.summary(notified)), updated_at: nowIso() }, "return=representation"))[0] || out; } catch (e) { /* history note is optional */ }
            activity.log("Account log: password sent to customers", { service: cur.service, email: cur.acct_email, detail: notified.customers + " customer(s), " + notified.emailed + " emailed (password not logged)" }).catch(() => {});
          }
          return res.status(200).json({ row: fmt(out), notified });
        }
      } catch (e) { if (/AUTH_SECRET|Choose|Enter|Say why|Cost|Check the dates|status|required/i.test(String(e && e.message))) return res.status(400).json({ error: e.message }); throw e; }
      return res.status(405).json({ error: "Not allowed." });
    }
    /* ChatGPT auto-delivery switch for one account (by login email). Creates the account's vault row on first use, copying its password from a customer who already has it. */
    if (req.query && req.query.chatgpt_auto && req.method === "PATCH") {
      const em = String(req.query.chatgpt_auto).trim().toLowerCase(), on = body.on === true, cred = require("./_cred");
      if (!/^\S+@\S+\.\S+$/.test(em)) return res.status(400).json({ error: "Bad account email." });
      const all = (await db.rest("GET", "vault_accounts?service=ilike.chatgpt&select=id,acct_email,status&limit=500")) || [];
      const ex = all.find((v) => String(v.acct_email || "").trim().toLowerCase() === em);
      if (ex) { await db.rest("PATCH", `vault_accounts?id=eq.${ex.id}`, { auto_deliver: on, updated_at: new Date().toISOString() }); return res.status(200).json({ ok: true, on }); }
      if (!on) return res.status(200).json({ ok: true, on: false });
      const subs = (await db.rest("GET", "subscriptions?service=ilike.chatgpt&acct_email=not.is.null&select=plan,acct_email,acct_pass,acct_mode&limit=3000")) || [];
      const mine = subs.filter((r) => String(r.acct_email || "").trim().toLowerCase() === em);
      if (!mine.length) return res.status(404).json({ error: "No customers on that account." });
      const kind = require("./_vault").chatKind(mine[0].plan) === "renewable" || /otp/i.test(mine[0].acct_mode || "") ? "renewable" : "ready";
      const pw = kind === "ready" ? ((mine.find((r) => r.acct_pass) || {}).acct_pass || "") : "";
      if (kind === "ready" && !pw) return res.status(400).json({ error: "No password is saved for this account yet, so it can't be delivered. Add it with Add account first." });
      await db.rest("POST", "vault_accounts", [{ service: "ChatGPT", plan: kind === "ready" ? "Ready-made" : "Renewable", acct_email: mine[0].acct_email, acct_pass: pw, acct_pin: "", acct_profile: "", status: "ready", auto_deliver: true }], "return=minimal");
      activity.log("Vault: ChatGPT auto-delivery on", { email: em }).catch(() => {});
      return res.status(200).json({ ok: true, on: true });
    }
    if (req.query && req.query.view === "chatgpt" && req.method === "GET") {
      const cred = require("./_cred"), lc = (x) => String(x || "").trim().toLowerCase();
      const kindOf = (plan, mode) => (/ready-?made|non-?renew/i.test(plan || "") ? "ready" : /renew/i.test(plan || "") ? "renewable" : /otp/i.test(mode || "") ? "renewable" : "ready");
      const subs = (await db.rest("GET", "subscriptions?service=ilike.chatgpt&acct_email=not.is.null&select=id,email,name,plan,end_date,acct_email,acct_pass,acct_mode&order=end_date.asc&limit=3000")) || [];
      let stock = []; try { stock = (await db.rest("GET", "vault_accounts?service=ilike.chatgpt&select=*&limit=500")) || []; } catch (e) { /* vault table missing: customers only */ }
      const by = {};
      const get = (email) => { const k = lc(email); if (!/^\S+@\S+\.\S+$/.test(k)) return null; return (by[k] = by[k] || { key: k, email: String(email).trim(), kind: "", password: "", locked: false, customers: [], stock: null }); };
      subs.forEach((r) => {
        const a = get(r.acct_email); if (!a) return;
        const k = kindOf(r.plan, r.acct_mode); if (!a.kind) a.kind = k;
        const pw = r.acct_pass ? cred.dec(r.acct_pass) : ""; if (pw && !a.password) a.password = pw; if (r.acct_pass && !pw) a.locked = true;
        a.customers.push({ id: r.id, email: r.email, name: r.name || "", plan: r.plan, end_date: r.end_date });
      });
      stock.forEach((v) => {
        const a = get(v.acct_email); if (!a) return;
        const k = kindOf(v.plan, ""); a.kind = k;
        const pw = v.acct_pass ? cred.dec(v.acct_pass) : ""; if (pw) a.password = pw; if (v.acct_pass && !pw) a.locked = true;
        a.stock = { id: v.id, plan: v.plan, note: v.note || "", status: v.status, auto: v.auto_deliver === true };
      });
      const rows = Object.keys(by).map((k) => { const a = by[k]; a.kind = a.kind || "ready"; a.slots = 12; if (a.kind === "renewable") a.password = ""; return a; });
      rows.sort((x, y) => (x.kind === y.kind ? 0 : x.kind === "ready" ? -1 : 1) || x.email.localeCompare(y.email));
      res.setHeader("Cache-Control", "private, no-store");
      return res.status(200).json({ rows });
    }
    // Account vault: single-slot accounts waiting for their next customer (see _vault.js)
    if (req.query && (req.query.view === "vault" || req.query.vault)) {
      const vault = require("./_vault"), cred = require("./_cred"), lc = (x) => String(x || "").trim().toLowerCase();
      if (req.method === "GET") {
        const rows = (await db.rest("GET", "vault_accounts?select=*&order=updated_at.desc&limit=500")) || [];
        return res.status(200).json({ rows: rows.map(vault.view) });
      }
      const secret = (v) => { const t = clean(v, 120); if (t && !cred.ready()) throw new Error("AUTH_SECRET is not set, so passwords cannot be stored safely."); return cred.enc(t); };
      if (req.method === "POST") {
        const email = clean(body.email, 120), svc = clean(body.service, 40) || "Netflix", plan = clean(body.plan, 60) || "Single Slot", pw = clean(body.password, 120);
        if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: "Enter the account's login email." });
        if ((await db.rest("GET", `vault_accounts?service=eq.${db.q(svc)}&select=acct_email&limit=500`) || []).some((v) => lc(v.acct_email) === lc(email))) return res.status(409).json({ error: "That account is already in the vault." });
        const row = { service: svc, plan, acct_email: email, acct_pass: secret(pw), acct_pin: secret(body.pin), acct_profile: clean(body.profile, 60), note: clean(body.note, 160), status: (pw || (/chatgpt/i.test(svc) && /renew/i.test(plan))) && body.ready !== false ? "ready" : "needs_password" , auto_deliver: !/chatgpt/i.test(svc) };
        let out;
        try { out = (await db.rest("POST", "vault_accounts", [row], "return=representation"))[0]; }
        catch (e) { if (/23505|duplicate|vault_accounts_acct/i.test(String(e && e.message))) return res.status(409).json({ error: "That account is already in the vault." }); throw e; }
        activity.log("Vault: account added", { email, service: svc, detail: plan + " \u00b7 " + row.status.replace("_", " ") }).catch(() => {});
        return res.status(200).json({ row: vault.view(out) });
      }
      const vid = parseInt(req.query.vault, 10);
      if (!(vid > 0)) return res.status(400).json({ error: "Missing id." });
      if (req.method === "PATCH") {
        const cur = ((await db.rest("GET", `vault_accounts?id=eq.${vid}&select=*&limit=1`)) || [])[0];
        if (!cur) return res.status(404).json({ error: "Not found." });
        const upd = { updated_at: new Date().toISOString() }, has = (k) => body[k] !== undefined;
        if (has("email")) { const e = clean(body.email, 120); if (!/^\S+@\S+\.\S+$/.test(e)) return res.status(400).json({ error: "Enter a valid login email." }); upd.acct_email = e; }
        if (has("auto")) upd.auto_deliver = !!body.auto;
        if (body.signed_out === true && /chatgpt/i.test(cur.service || "")) { upd.status = "ready"; upd.note = ""; }   // ChatGPT account signed out on every device
        if (has("profile")) upd.acct_profile = clean(body.profile, 60);
        if (has("note")) upd.note = clean(body.note, 160);
        if (has("pin")) upd.acct_pin = secret(body.pin);
        if (has("password")) {
          const pw = clean(body.password, 120);
          if (!pw) return res.status(400).json({ error: "Enter the new password." });
          if (cur.status !== "used") {
            upd.acct_pass = secret(pw);
            // A new password on an account that was waiting for one makes it ready for the next customer.
            if (cur.status === "needs_password") { if (!upd.acct_email && pw === cred.dec(cur.acct_pass)) return res.status(400).json({ error: "That is the old password. Change it on Netflix first, then enter the new one here." }); upd.status = "ready"; if (!has("note")) upd.note = ""; }
          }
        }
        if (body.status === "needs_password" && cur.status === "ready") upd.status = "needs_password";
        if (body.status === "ready" && cur.status === "needs_password" && !has("password")) return res.status(400).json({ error: "Enter the new password to make it ready." });
        const out = (await db.rest("PATCH", `vault_accounts?id=eq.${vid}`, upd, "return=representation"))[0];
        const did = [upd.acct_pass !== undefined && "password", upd.acct_pin !== undefined && "PIN", upd.acct_profile !== undefined && "profile", upd.acct_email !== undefined && "login email", upd.auto_deliver !== undefined && "auto-delivery " + (upd.auto_deliver ? "on" : "off"), upd.note !== undefined && !upd.acct_pass && "note", upd.status && upd.status !== cur.status && "now " + upd.status.replace("_", " ")].filter(Boolean);
        activity.log("Vault: account changed", { email: upd.acct_email || cur.acct_email, service: cur.service, detail: (did.join(", ") || "saved") + " (values are never logged)" }).catch(() => {});
        return res.status(200).json({ row: vault.view(out) });
      }
      if (req.method === "DELETE") {
        const cur = ((await db.rest("GET", `vault_accounts?id=eq.${vid}&select=*&limit=1`)) || [])[0];
        if (cur) { try { await binAdd("vault", cur.acct_email, [cur.service, cur.plan, cur.status].filter(Boolean).join(" \u00b7 "), cur); } catch (e) { return res.status(500).json({ error: "Could not save it to the bin, so nothing was deleted. Try again." }); } }
        await db.rest("DELETE", `vault_accounts?id=eq.${vid}`);
        if (cur) activity.log("Vault: account deleted", { email: cur.acct_email, service: cur.service, detail: "was " + String(cur.status).replace("_", " ") + " \u00b7 in the Bin for 60 days" }).catch(() => {});
        return res.status(200).json({ ok: true });
      }
      return res.status(405).json({ error: "Method not allowed" });
    }
    // Coupon codes: create, pause and delete (the discount itself is always calculated at checkout, on the server)
    if (req.query && (req.query.view === "coupons" || req.query.coupon)) {
      if (req.method === "GET") {
        const rows = (await db.rest("GET", "coupons?select=*&order=created_at.desc&limit=200")) || [];
        let paid = []; try { paid = (await db.rest("GET", "orders?select=coupon,discount&coupon=not.is.null&paid=eq.true&limit=5000")) || []; } catch (e) { /* coupon columns not added yet */ }
        return res.status(200).json({ rows: rows.map((r) => { const u = paid.filter((o) => o.coupon === r.code); return { ...r, used: u.length, saved: u.reduce((s, o) => s + (o.discount || 0), 0) }; }) });
      }
      if (req.method === "POST") {
        const code = require("./_coupon").norm(body.code);
        if (code.length < 3) return res.status(400).json({ error: "The code needs at least 3 letters or numbers." });
        const kind = body.kind === "fixed" ? "fixed" : body.kind === "cashback" ? "cashback" : "percent", value = Math.floor(Number(body.value));
        if (!(value >= 1) || (kind !== "fixed" && value > 100) || value > 100000) return res.status(400).json({ error: kind !== "fixed" ? "Percent must be between 1 and 100." : "Enter the taka amount off." });
        const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
        let exp = null; if (body.expires_at) { const d = new Date(body.expires_at); if (isNaN(d)) return res.status(400).json({ error: "Invalid expiry date." }); exp = d.toISOString(); }
        const row = { code, kind, value, max_discount: kind !== "fixed" ? num(body.max_discount, 100000) : 0, min_order: num(body.min_order, 1000000), max_uses: num(body.max_uses, 1000000), per_email: body.per_email !== false, services: (Array.isArray(body.services) ? body.services : []).map((x) => clean(x, 60)).filter(Boolean).slice(0, 40), expires_at: exp, active: true, note: clean(body.note, 120) };
        try { const out = (await db.rest("POST", "coupons", row, "return=representation"))[0]; return res.status(200).json({ row: out }); }
        catch (e) { if (/duplicate|unique|23505/i.test(e.message || "")) return res.status(409).json({ error: "That code already exists." }); throw e; }
      }
      const cid = parseInt(req.query.coupon, 10);
      if (!(cid > 0)) return res.status(400).json({ error: "Invalid coupon." });
      if (req.method === "PATCH") { await db.rest("PATCH", `coupons?id=eq.${cid}`, { active: !!body.active }); return res.status(200).json({ ok: true }); }
      if (req.method === "DELETE") {
        if (!(await binRow("coupon", "coupons", cid, (r) => r.code, (r) => (r.kind === "cashback" ? r.value + "% cashback" : r.kind === "percent" ? r.value + "% off" : "\u09f3" + r.value + " off") + (r.active ? "" : " \u00b7 paused")))) return res.status(500).json({ error: BINERR });
        await db.rest("DELETE", `coupons?id=eq.${cid}`); return res.status(200).json({ ok: true });
      }
    }
    // Balance (store credit): approve manual top-up requests, adjust by hand, look a customer up.
    if (req.query && (req.query.view === "wallet" || req.query.wallet_req || req.query.wallet)) {
      const wallet = require("./_wallet");
      try {
        if (req.method === "GET") {
          const em = normEmail(req.query.q);
          const [pend, led] = await Promise.all([
            db.rest("GET", "wallet_requests?status=eq.pending&select=*&order=id.asc&limit=100"),
            db.rest("GET", "wallet_ledger?select=id,email,amount,kind,note,created_at&order=id.desc&limit=40"),
          ]);
          let look = null; if (/^[^\s@]+@[^\s@]+$/.test(em)) look = { email: em, balance: await wallet.balance(em), ledger: await wallet.ledger(em, 15) };
          // Everyone who holds balance: add up the ledger (paged, the database returns 1000 rows at a time), then attach names.
          let holders = [], total = 0;
          try {
            const sum = {};
            for (let off = 0; off < 60000; off += 1000) {
              const part = (await db.rest("GET", `wallet_ledger?select=email,amount&order=id.asc&limit=1000&offset=${off}`)) || [];
              part.forEach((r) => { const e = normEmail(r.email); sum[e] = Math.round(((sum[e] || 0) + Number(r.amount || 0)) * 100) / 100; });
              if (part.length < 1000) break;
            }
            const em = Object.keys(sum).filter((e) => Math.abs(sum[e]) >= 0.005), names = {};
            for (let i = 0; i < em.length; i += 80) {
              const rows = (await db.rest("GET", `profiles?select=email,name&email=in.(${em.slice(i, i + 80).map((e) => '"' + e.replace(/"/g, "") + '"').join(",")})`).catch(() => [])) || [];
              rows.forEach((r) => { if (r.name) names[normEmail(r.email)] = r.name; });
            }
            holders = em.map((e) => ({ email: e, name: names[e] || "", balance: sum[e] })).sort((a, b) => b.balance - a.balance);
            total = Math.round(holders.reduce((t, h) => t + (h.balance > 0 ? h.balance : 0), 0) * 100) / 100;
          } catch (e) { console.error("balance list failed", e && e.message); }
          let given = null;   // what the reward programs paid out this Dhaka month (kinds cashback and reward), and what customers added
          try {
            const ym = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 7), [yy, mm] = ym.split("-").map(Number), nx = mm === 12 ? (yy + 1) + "-01" : yy + "-" + String(mm + 1).padStart(2, "0");
            const gr = (await db.rest("GET", `wallet_ledger?kind=in.(cashback,reward,topup)&amount=gt.0&created_at=gte.${encodeURIComponent(ym + "-01T00:00:00+06:00")}&created_at=lt.${encodeURIComponent(nx + "-01T00:00:00+06:00")}&select=kind,amount&limit=20000`)) || [];
            given = { cashback: 0, reward: 0, topup: 0 };
            gr.forEach((r) => { given[r.kind] = Math.round((given[r.kind] + Number(r.amount || 0)) * 100) / 100; });
          } catch (e) { console.error("balance totals failed", e && e.message); }
          return res.status(200).json({ pending: pend || [], ledger: led || [], look, holders, total, given });
        }
        if (req.method === "PATCH" && req.query.wallet_req) {
          const rid = parseInt(req.query.wallet_req, 10);
          const r = (await db.rest("GET", `wallet_requests?id=eq.${rid}&select=*`))[0];
          if (!r) return res.status(404).json({ error: "Request not found." });
          if (r.status !== "pending") return res.status(409).json({ error: "This request was already " + r.status + "." });
          if (body.action === "reject") { await db.rest("PATCH", `wallet_requests?id=eq.${rid}&status=eq.pending`, { status: "rejected", note: clean(body.note, 120), decided_at: new Date().toISOString() }); return res.status(200).json({ ok: true }); }
          const amt = Math.floor(Number(body.amount) || r.amount);
          if (!(amt >= 1 && amt <= 100000)) return res.status(400).json({ error: "Enter the amount you received." });
          const out = await wallet.post(r.email, amt, "topup", "req-" + rid, r.method + " " + r.trx_id);
          await db.rest("PATCH", `wallet_requests?id=eq.${rid}`, { status: "approved", amount: amt, decided_at: new Date().toISOString() });
          return res.status(200).json({ ok: true, balance: out.balance });
        }
        if (req.method === "POST" && req.query.wallet === "prepaid") {
          const em = normEmail(body.email), months = Math.floor(Number(body.months));
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return res.status(400).json({ error: "Enter the customer's email." });
          if (!(months >= 1 && months <= 12)) return res.status(400).json({ error: "Months must be between 1 and 12." });
          let line; try { line = require("./_eps").priceCart([{ name: body.service, vr: body.vr || undefined, v: body.v, q: 1 }], { ignoreOff: true })[0]; } catch (e) { return res.status(400).json({ error: "Choose a plan." }); }
          if (line.months !== 1) return res.status(400).json({ error: "Choose the 1-month plan; the months are set separately." });
          const amt = Math.round(Number(body.amount) || line.price * months);
          if (!(amt >= 1 && amt <= 1000000)) return res.status(400).json({ error: "Enter the amount received." });
          const plan = /1 Month$/i.test(line.plan) ? line.plan.replace(/1 Month$/i, months + " Month" + (months > 1 ? "s" : "")) : line.plan + " · " + months + " Month" + (months > 1 ? "s" : "");
          const mtid = Date.now().toString() + Math.floor(1000 + Math.random() * 9000), label = line.name + " (" + plan + ")";
          const subs = require("./_subs");
          await wallet.post(em, amt, "topup", "pp-" + mtid, "Prepaid: " + label);
          try { await db.rest("POST", "orders?on_conflict=mtid", [{ mtid, email: em, name: clean(body.name, 60), phone: clean(body.phone, 20), lines: [{ name: line.name, plan, months, q: 1, price: amt, pm: line.price }], paid: true, paid_at: new Date().toISOString(), paid_with: "prepaid" }], "resolution=ignore-duplicates"); }
          catch (e) { await wallet.post(em, -amt, "adjust", "", "Prepaid undone (order not saved)"); throw e; }
          await wallet.post(em, -amt, "spend", mtid, label);
          const n = await subs.activateOrder(mtid);
          const sb = (await db.rest("GET", `subscriptions?order_ref=eq.${db.q(mtid)}&select=start_date,end_date&order=id.asc&limit=1`).catch((e) => { console.error("sb", e.message); return []; })) || [];
          return res.status(200).json({ ok: true, ref: mtid, made: n, start: sb[0] && sb[0].start_date, expiry: sb[0] && sb[0].end_date, label });
        }
        if (req.method === "POST" && req.query.wallet === "adjust") {
          const em = normEmail(body.email), amt = Math.round(Number(body.amount));
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return res.status(400).json({ error: "Enter the customer's email." });
          if (!amt || Math.abs(amt) > 100000) return res.status(400).json({ error: "Enter an amount (use a minus sign to take balance away)." });
          const note = clean(body.note, 120); if (!note) return res.status(400).json({ error: "Add a short note so the history makes sense." });
          const out = await wallet.post(em, amt, "adjust", "", note);
          if (!out.ok) return res.status(400).json({ error: "That would take the balance below zero (it is ৳" + out.balance + ")." });
          return res.status(200).json({ ok: true, balance: out.balance });
        }
      } catch (e) {
        if (/wallet|rpc|relation|DB 404|function/i.test(e.message || "")) return res.status(503).json({ error: "Balance is not set up yet. Run the new SQL block in Supabase." });
        throw e;
      }
    }
    // Customers: look one up and correct their name or mobile number (never the email). The customer is told in My account and by email.
    // Family links of one customer: GET ?family=<email> lists them, DELETE ?family_del=<id> removes one (support).
    if (req.query && (req.query.family || req.query.family_del)) {
      try {
        if (req.method === "DELETE" && req.query.family_del) {
          const id = parseInt(req.query.family_del, 10) || 0; if (!(id > 0)) return res.status(400).json({ error: "Invalid link." });
          if (!(await binRow("family", "family_links", id, (r) => r.member_email, (r) => "Family link \u00b7 payer " + r.payer_email))) return res.status(500).json({ error: BINERR });
          await db.rest("DELETE", `family_links?id=eq.${id}`, undefined, "return=minimal");
          try { await require("./_activity").log("Family link removed", { email: "", name: "", service: "Family", detail: "Link " + id + " removed by admin" }); } catch (e) { /* optional */ }
          return res.status(200).json({ ok: true });
        }
        const em = normEmail(req.query.family);
        if (req.method === "GET" && em) {
          const rows = (await db.rest("GET", `family_links?or=(payer_email.eq.${db.q(em)},member_email.eq.${db.q(em)})&select=id,payer_email,member_email,invited_by,status,created_at&order=id.asc&limit=40`)) || [];
          return res.status(200).json({ rows });
        }
      } catch (e) { return res.status(200).json({ rows: [], setup: true }); }   // table not created yet
      return res.status(400).json({ error: "Bad request." });
    }
    if (req.query && (req.query.view === "customers" || req.query.customer)) {
      if (req.method === "GET") {
        const t = clean(req.query.q, 60).replace(/[(),*%]/g, "");
        // a mobile number is matched by its digits only (any spacing, dashes, +880 or leading 0), so +8801959646565 finds 01959646565 and 880 1959-646565
        let dg = t.replace(/\D/g, ""); if (/^880/.test(dg) && dg.length > 10) dg = dg.slice(3); dg = dg.replace(/^0/, "");
        const phPat = dg.length >= 6 && dg.length >= t.replace(/[\s+()-]/g, "").length - 4 ? "*" + dg.split("").join("*") + "*" : db.q(t).replace(/^/, "*").replace(/$/, "*");
        const pq = t ? `&or=(email.ilike.*${db.q(t)}*,name.ilike.*${db.q(t)}*,phone.ilike.${phPat})` : "";
        const wv = waVariants(t);
        const pqw = t ? pq.replace(/\)$/, `${(wv.length ? wv : [t]).map((x) => `,wa_name.ilike.*${db.q(x)}*`).join("")}${wv.length > 1 ? wv.map((x) => `,name.ilike.*${db.q(x)}*`).join("") : ""})`) : "";
        const [pr, sb] = await Promise.all([
          db.rest("GET", `profiles?select=email,name,phone,wa_name&order=updated_at.desc&limit=300${pqw}`).catch(() => db.rest("GET", `profiles?select=email,name,phone&order=updated_at.desc&limit=300${pq}`)).catch(() => db.rest("GET", `profiles?select=email,name&order=updated_at.desc&limit=300${pq.replace(/,phone\.ilike\.\*[^)]*\*/, "")}`).catch(() => [])),
          db.rest("GET", `subscriptions?select=email,name,phone,end_date&order=created_at.desc&limit=1000${pq}`).catch(() => []),
        ]);
        const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10), m = new Map();
        const get = (e) => { e = normEmail(e); if (!m.has(e)) m.set(e, { email: e, name: "", phone: "", wa_name: "", subs: 0, active: 0, account: false }); return m.get(e); };
        (sb || []).forEach((r) => { const c = get(r.email); c.name = c.name || r.name || ""; c.phone = c.phone || r.phone || ""; c.subs++; if (r.end_date >= today) c.active++; });
        (pr || []).forEach((r) => { const c = get(r.email); c.account = true; if (r.name) c.name = r.name; if (r.phone) c.phone = r.phone; if (r.wa_name) c.wa_name = r.wa_name; });
        try { const ems = [...m.keys()].slice(0, 300); if (ems.length) ((await db.rest("GET", `profiles?select=email,fb_name,ig_name,chat_pref&or=(${ems.map((e) => `email.eq.${db.q(e)}`).join(",")})&limit=300`)) || []).forEach((r) => { const c = m.get(normEmail(r.email)); if (c && (r.fb_name || r.ig_name || r.chat_pref)) { c.fb = r.fb_name || ""; c.ig = r.ig_name || ""; c.pref = r.chat_pref || ""; } }); } catch (e) { /* chat columns not added yet */ }
        try { ((await db.rest("GET", "profiles?select=email,admin_flag,admin_note,admin_note_at&or=(admin_flag.not.is.null,admin_note.not.is.null)&limit=2000")) || []).forEach((r) => { const c = m.get(normEmail(r.email)); if (c) { c.flag = r.admin_flag || ""; c.note = r.admin_note || ""; c.note_at = r.admin_note_at || ""; } }); } catch (e) { /* staff note columns not added yet */ }
        try { ((await db.rest("GET", "profiles?reseller=eq.true&select=email&limit=500")) || []).forEach((r) => { const c = m.get(normEmail(r.email)); if (c) c.reseller = true; }); } catch (e) { /* reseller column not added yet */ }
        return res.status(200).json({ rows: [...m.values()].slice(0, 300) });
      }
      if (req.method === "PATCH") {
        const email = normEmail(req.query.customer);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ error: "Invalid customer." });
        if (body.new_email !== undefined) {   // change the customer's email for good: every record moves to the new address
          const ne = normEmail(body.new_email);
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ne)) return res.status(400).json({ error: "That email does not look right." });
          if (ne === email) return res.status(400).json({ error: "That is already the customer's email." });
          // a permanent change: the admin password (or fingerprint) is checked again here, not just at sign-in
          const fpOk2 = !!req.headers["x-admin-confirm-token"] && pk.confirmOk(req.headers["x-admin-confirm-token"]);
          if (!fpOk2 && !crypto.timingSafeEqual(h(req.headers["x-admin-confirm"] || ""), h(k))) return res.status(403).json({ error: "Wrong admin password. The email was not changed." });
          let clash = false;
          for (const t of ["profiles", "subscriptions", "orders"]) {
            let hit = []; try { hit = (await db.rest("GET", `${t}?email=eq.${db.q(ne)}&select=email&limit=1`)) || []; } catch (e) { /* table missing */ }
            if (hit.length) clash = true;
          }
          const wallet0 = require("./_wallet");
          const sumOf = async (e) => {
            const g = async (t) => { try { return (await db.rest("GET", `${t}?email=eq.${db.q(e)}&select=email&limit=500`)) || []; } catch (x) { return []; } };
            let name = "", bal = 0;
            try { const p0 = ((await db.rest("GET", `profiles?email=eq.${db.q(e)}&select=name&limit=1`)) || [])[0]; name = (p0 && p0.name) || ""; } catch (x) { /* no profile */ }
            const subs = await g("subscriptions");
            if (!name) { try { const s0 = ((await db.rest("GET", `subscriptions?email=eq.${db.q(e)}&select=name&order=created_at.desc&limit=1`)) || [])[0]; name = (s0 && s0.name) || ""; } catch (x) { /* none */ } }
            try { bal = Number(await wallet0.balance(e)) || 0; } catch (x) { /* balance unavailable */ }
            return { email: e, name, subs: subs.length, orders: (await g("orders")).length, balance: bal };
          };
          if (clash && body.merge !== true) {   // the new address is already a customer: show what is there and let the admin choose to merge
            return res.status(409).json({ error: ne + " already belongs to another customer.", exists: true, existing: await sumOf(ne), mine: await sumOf(email) });
          }
          const merging = clash;
          const failed = [], left = [];
          try { await db.rest("PATCH", `subscriptions?email=eq.${db.q(email)}`, { email: ne }); }
          catch (e) { console.error("email change failed", e && e.message); return res.status(424).json({ error: "Could not change the email. Nothing was changed." }); }
          if (merging) {
            // two customers become one: the new address keeps its own sign-in and profile, and the old one's records join it
            for (const t of ["orders", "wallet_ledger", "wallet_requests", "replacements", "renewal_streaks", "reward_claims"]) {
              try { await db.rest("PATCH", `${t}?email=eq.${db.q(email)}`, { email: ne }); } catch (e) { if (!/renewal_streaks|reward_claims/.test(t)) failed.push(t); else left.push(t); console.error("merge " + t, e && e.message); }
            }
            try {   // watchlist is one row per title: drop the old rows the new address already has, move the rest
              const have = new Set(((await db.rest("GET", `watchlist?email=eq.${db.q(ne)}&select=kind,tmdb_id&limit=2000`)) || []).map((r) => r.kind + ":" + r.tmdb_id));
              for (const r of (await db.rest("GET", `watchlist?email=eq.${db.q(email)}&select=kind,tmdb_id&limit=2000`)) || []) {
                const q = `watchlist?email=eq.${db.q(email)}&kind=eq.${r.kind}&tmdb_id=eq.${r.tmdb_id}`;
                if (have.has(r.kind + ":" + r.tmdb_id)) await db.rest("DELETE", q); else await db.rest("PATCH", q, { email: ne });
              }
            } catch (e) { failed.push("watchlist"); console.error("merge watchlist", e && e.message); }
            try {   // profile: keep the new address's details, fill any blanks from the old one, then retire the old profile row
              const po = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=*&limit=1`)) || [])[0], pn = ((await db.rest("GET", `profiles?email=eq.${db.q(ne)}&select=*&limit=1`)) || [])[0];
              if (po) {
                const fill = {};
                if (pn) { for (const c of ["name", "phone", "wa_name", "fb_name", "ig_name", "chat_pref", "picture", "admin_flag", "admin_note"]) if (po[c] && !pn[c]) fill[c] = po[c]; if (Object.keys(fill).length) await db.rest("PATCH", `profiles?email=eq.${db.q(ne)}`, fill); await db.rest("DELETE", `profiles?email=eq.${db.q(email)}`); }
                else await db.rest("PATCH", `profiles?email=eq.${db.q(email)}`, { email: ne });
              }
            } catch (e) { failed.push("profiles"); console.error("merge profile", e && e.message); }
          } else for (const t of ["orders", "profiles", "watchlist", "wallet_ledger", "wallet_requests", "replacements"]) {
            try { await db.rest("PATCH", `${t}?email=eq.${db.q(email)}`, { email: ne }); } catch (e) { failed.push(t); console.error("email change " + t, e && e.message); }
          }
          try {   // reminder history is keyed by email|end date|stage: move it too so reminders are not sent twice
            for (const r of (await db.rest("GET", `reminder_log?email=eq.${db.q(email)}&select=key,channel&limit=500`)) || []) {
              const nk = String(r.key).startsWith(email + "|") ? ne + String(r.key).slice(email.length) : r.key;
              await db.rest("PATCH", `reminder_log?key=eq.${db.q(r.key)}&channel=eq.${db.q(r.channel)}`, { email: ne, key: nk });
            }
          } catch (e) { failed.push("reminder_log"); }
          for (const col of ["payer_email", "member_email"]) {   // family links follow the customer; a link that would clash with an existing one (or point at itself) is dropped
            try { for (const r of (await db.rest("GET", `family_links?${col}=eq.${db.q(email)}&select=id,payer_email,member_email,invited_by`)) || []) {
              const np = r.payer_email === email ? ne : r.payer_email, nm = r.member_email === email ? ne : r.member_email;
              if (np === nm) { await db.rest("DELETE", `family_links?id=eq.${r.id}`, undefined, "return=minimal"); continue; }
              try { await db.rest("PATCH", `family_links?id=eq.${r.id}`, { payer_email: np, member_email: nm, invited_by: r.invited_by === email ? ne : r.invited_by }, "return=minimal"); } catch (e2) { await db.rest("DELETE", `family_links?id=eq.${r.id}`, undefined, "return=minimal"); }
            } } catch (e) { /* family table not created yet */ }
          }
          try { for (const x of (await db.rest("GET", `subscriptions?email=eq.${db.q(ne)}&select=id&order=id.desc&limit=60`)) || []) await sheet.syncSub(x.id); } catch (e) { console.error("sheet resync after email change", e && e.message); }
          let mailedOld = false, warn2 = failed.length ? (merging ? "Merged, but these could not be moved: " : "Email changed, but these could not be moved: ") + failed.join(", ") : "";
          if (left.length) warn2 = (warn2 ? warn2 + ". " : "") + "Not moved (streaks or reward claims, likely a clash with the new email's own): " + left.join(", ");
          try { await activity.log(merging ? "Customers merged" : "Email changed", { email: ne, detail: email + " \u2192 " + ne }); } catch (e) { /* log is best effort */ }
          if (process.env.RESEND_API_KEY) {   // tell the previous address what happened
            try { const mail = require("./_mail"), m = mail.emailChanged(req, { oldEmail: email, newEmail: ne }); await mail.send({ to: email, subject: m.subject, html: m.html, text: m.text, idem: "emailchg-" + email + "-" + Date.now() }); mailedOld = true; }
            catch (e) { console.error("email-change notice failed", e && e.message); warn2 = (warn2 ? warn2 + ". " : "") + "The notice to the old email could not be sent."; }
          } else warn2 = (warn2 ? warn2 + ". " : "") + "No notice was sent to the old email (mail is not set up).";
          return res.status(200).json({ ok: true, email: ne, mailedOld, merged: merging, warn: warn2 });
        }
        const name = clean(body.name, 60).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
        if (name && name.length < 2) return res.status(400).json({ error: "The name needs at least 2 letters." });
        const rawPhone = clean(body.phone, 25), phone = rawPhone ? cleanPhone(rawPhone) : "";
        if (rawPhone && !phone) return res.status(400).json({ error: "That mobile number does not look right. Use 01XXXXXXXXX or +<country code><number>." });
        // what the customer has now: their own profile first, else what the purchases say
        const waGiven = body.wa_name !== undefined, wa = clean(body.wa_name, 60).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
        let prof = null, waOk = true;
        try { prof = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=name,phone,wa_name&limit=1`)) || [])[0] || null; }
        catch (e0) { waOk = false; try { prof = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=name,phone&limit=1`)) || [])[0] || null; } catch (e) { try { prof = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=name&limit=1`)) || [])[0] || null; } catch (e2) { return res.status(424).json({ error: "Profiles are not set up in Supabase yet." }); } } }
        const sub = ((await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&select=name,phone&order=created_at.desc&limit=1`).catch(() => [])) || [])[0] || {};
        const was = { name: (prof && prof.name) || sub.name || "", phone: (prof && prof.phone) || sub.phone || "", wa: (prof && prof.wa_name) || "" };
        const changes = [], show = (v) => v || "not set";
        if (name !== was.name) changes.push(["Name", was.name ? `${was.name} → ${name || "removed"}` : `set to ${name || "empty"}`]);
        if (phone !== was.phone) changes.push(["Mobile number", was.phone ? `${was.phone} → ${phone || "removed"}` : `set to ${phone || "empty"}`]);
        if (body.remove_photo) changes.push(["Profile photo", "removed"]);
        const waChanged = waGiven && wa !== was.wa;   // internal note: the customer is never told about it
        if (waChanged && !waOk) return res.status(424).json({ error: "The WhatsApp name needs the new SQL in Supabase (profiles.wa_name)." });
        // Facebook / Instagram names and the preferred chat channel (internal: the customer is not told)
        const chatGiven = body.fb_name !== undefined || body.ig_name !== undefined || body.chat_pref !== undefined;
        let chatNew = null, chatChanged = false;
        if (chatGiven) {
          const cl = (v) => clean(v, 60).replace(/[<>]/g, "").replace(/^https?:\/\//i, "").replace(/^(www\.|m\.)?(facebook\.com|fb\.com|fb\.me|m\.me|instagram\.com|ig\.me)\//i, "").replace(/^m\//, "").replace(/[?#/].*$/, "").replace(/^@+/, "").replace(/\s+/g, " ").trim();
          chatNew = { fb: cl(body.fb_name), ig: cl(body.ig_name), pref: String(body.chat_pref || "").toLowerCase() };
          if (chatNew.pref && !["whatsapp", "messenger", "instagram"].includes(chatNew.pref)) return res.status(400).json({ error: "Choose WhatsApp, Messenger or Instagram." });
          if (chatNew.pref === "messenger" && !chatNew.fb) return res.status(400).json({ error: "Add the Facebook name to choose Messenger." });
          if (chatNew.pref === "instagram" && !chatNew.ig) return res.status(400).json({ error: "Add the Instagram name to choose Instagram." });
          let was2 = { fb: "", ig: "", pref: "" };
          try { const r0 = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=fb_name,ig_name,chat_pref&limit=1`)) || [])[0]; if (r0) was2 = { fb: r0.fb_name || "", ig: r0.ig_name || "", pref: r0.chat_pref || "" }; }
          catch (e) { return res.status(424).json({ error: "The chat channels need the new SQL in Supabase (profiles.fb_name, ig_name, chat_pref)." }); }
          chatChanged = chatNew.fb !== was2.fb || chatNew.ig !== was2.ig || chatNew.pref !== was2.pref;
        }
        // staff-only flag and note (never shown to the customer, no message sent)
        let staffNew = null, staffChanged = false;
        if (body.admin_flag !== undefined || body.admin_note !== undefined) {
          const fl = String(body.admin_flag || "").toLowerCase(), nt = clean(body.admin_note, 600).replace(/[<>]/g, "").replace(/[ \t]+/g, " ").trim();
          if (fl && !["watch", "problem"].includes(fl)) return res.status(400).json({ error: "Choose No flag, Yellow flag or Red flag." });
          let was3 = { flag: "", note: "" };
          try { const r0 = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=admin_flag,admin_note&limit=1`)) || [])[0]; if (r0) was3 = { flag: r0.admin_flag || "", note: r0.admin_note || "" }; }
          catch (e) { return res.status(424).json({ error: "The staff note needs the new SQL in Supabase (profiles.admin_flag, admin_note)." }); }
          staffNew = { flag: fl, note: nt }; staffChanged = fl !== was3.flag || nt !== was3.note;
        }
        if (!changes.length && !waChanged && !chatChanged && !staffChanged) return res.status(400).json({ error: "Nothing to change." });
        const notify = body.notify !== false && changes.length > 0, row = { email, name: name || null, phone: phone || null, updated_at: new Date().toISOString() };
        if (waGiven && waOk) row.wa_name = wa || null;
        if (body.remove_photo) row.picture = "";
        const stamp = { admin_changed_at: new Date().toISOString(), admin_change: changes.map((c) => c[0] + ": " + c[1]).join("\n") };
        let inapp = false, warn = "";
        const save = (r) => db.rest("POST", "profiles?on_conflict=email", [r], "resolution=merge-duplicates,return=minimal");
        try { if (notify) { await save(Object.assign({}, row, stamp)); inapp = true; } else await save(row); }
        catch (e) {
          try { await save(row); warn = notify ? "Saved, but the in-account notice needs the latest SQL in Supabase." : ""; }
          catch (e2) { console.error("customer not saved", e2 && e2.message); return res.status(424).json({ error: "Could not save. Run the latest SQL in Supabase (profiles.phone)." }); }
        }
        if (chatChanged) { try { await db.rest("POST", "profiles?on_conflict=email", [{ email, fb_name: chatNew.fb || null, ig_name: chatNew.ig || null, chat_pref: chatNew.pref || null, updated_at: new Date().toISOString() }], "resolution=merge-duplicates,return=minimal"); } catch (e) { console.error("chat channels not saved", e && e.message); warn = warn || "Saved, but the chat channels could not be saved."; } }
        if (staffChanged) { try { await db.rest("POST", "profiles?on_conflict=email", [{ email, admin_flag: staffNew.flag || null, admin_note: staffNew.note || null, admin_note_at: staffNew.flag || staffNew.note ? new Date().toISOString() : null }], "resolution=merge-duplicates,return=minimal"); } catch (e) { console.error("staff note not saved", e && e.message); warn = warn || "Saved, but the staff note could not be saved."; } }
        // keep the purchase rows in step so the admin list and sheets show the same details
        const sp = {}; if (name !== was.name && name) sp.name = name; if (phone !== was.phone && phone) sp.phone = phone;
        if (Object.keys(sp).length) { try { await db.rest("PATCH", `subscriptions?email=eq.${db.q(email)}`, sp); } catch (e) { console.error("subscriptions not synced", e && e.message); } }
        if (waChanged) { try { for (const x of (await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&select=id&order=id.desc&limit=30`)) || []) await sheet.syncSub(x.id); } catch (e) { console.error("sheet resync after WhatsApp name", e && e.message); } }   // the Track Accounts tabs show the WhatsApp name too
        let mailed = false;
        if (notify && process.env.RESEND_API_KEY) {
          try { const mail = require("./_mail"), m = mail.profileChanged(req, { email, name: name || was.name, changes }); await mail.send({ to: email, subject: m.subject, html: m.html, text: m.text, idem: "profile-" + email + "-" + Date.now() }); mailed = true; }
          catch (e) { console.error("profile email failed", e && e.message); warn = warn || "Saved, but the email could not be sent."; }
        }
        return res.status(200).json({ ok: true, customer: Object.assign({ email, name, phone, wa_name: waGiven ? wa : was.wa }, chatNew ? { fb: chatNew.fb, ig: chatNew.ig, pref: chatNew.pref } : {}), changes, inapp, mailed, warn });
      }
    }
    // Live overview: the same six numbers and the month's daily revenue the Google Sheet used to show, worked out straight from the database.
    if (req.method === "GET" && req.query && req.query.view === "overview") {
      const [od, sb, pr] = await Promise.all([
        db.rest("GET", "orders?select=lines,delivery,paid,paid_at,created_at&paid=eq.true&limit=5000").then((r) => r || []),
        db.rest("GET", "subscriptions?select=email,source,price,refund_amount,unpaid,created_at,end_date&limit=5000").then((r) => r || []),
        db.rest("GET", "profiles?select=email&limit=5000").then((r) => r || []).catch(() => []),
      ]);
      const dk = (t) => (t ? new Date(new Date(t).getTime() + 6 * 3600000).toISOString().slice(0, 10) : "");
      const today = dk(new Date().toISOString()), ym = today.slice(0, 7), dim = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
      const total = (o) => { let ls = o.lines; if (typeof ls === "string") { try { ls = JSON.parse(ls); } catch (e) { ls = []; } } return (Array.isArray(ls) ? ls : []).reduce((a, l) => a + (Number(l && l.price) || 0) * (Number(l && l.q) || 1), 0); };
      const days = []; for (let i = 1; i <= dim; i++) days.push({ d: ym + "-" + String(i).padStart(2, "0"), n: 0, v: 0 });
      const put = (day, amt) => { const x = days.find((y) => y.d === day); if (x) { x.n++; x.v += amt; } };
      let deliver = 0, delivered = 0, refunded = 0, rev = 0, paidN = 0;
      od.forEach((o) => {
        const dv = o.delivery || "pending";
        if (dv === "refunded") { refunded++; return; }
        if (dv === "delivered") delivered++; else deliver++;
        const amt = total(o); rev += amt; paidN++; put(dk(o.paid_at || o.created_at), amt);
      });
      // Hand-added sales: only real sales (price above zero; the many free/imported entries are not orders), less any partial refund.
      const man = sb.filter((r) => r.source === "admin" && !r.unpaid && Number(r.price) > 0);
      man.forEach((r) => { const amt = Math.max(0, (Number(r.price) || 0) - (Number(r.refund_amount) || 0)); rev += amt; paidN++; put(dk(r.created_at), amt); });
      const em = new Set(); sb.concat(pr).forEach((r) => { const e = normEmail(r.email); if (e) em.add(e); });
      const soon = sb.filter((r) => r.end_date && r.end_date >= today && r.end_date <= new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0, 10)).length;
      return res.status(200).json({ today, tiles: { deliver, delivered, refunded, paid: paidN, revenue: Math.round(rev), customers: em.size }, soon, unpaid: sb.filter((r) => r.unpaid).length, month: { ym, days: days.map((x) => ({ d: x.d, n: x.n, v: Math.round(x.v) })) } });
    }
    const ord = clean(req.query && req.query.order, 40).replace(/[^0-9A-Za-z]/g, "");
    if (req.method === "GET" && req.query && req.query.view === "orders")
    {
      const od = (await db.rest("GET", "orders?select=*&paid=eq.true&order=created_at.desc&limit=200")) || [];
      // A renewal = the customer already had that service before this order made its purchase record (nothing extra is stored on the order, so the sheet that reads the order lines stays untouched).
      const rn = new Set();
      try {
        const subs = (await db.rest("GET", `subscriptions?order_ref=in.(${od.map((o) => db.q(o.mtid)).join(",")})&select=id,email,service,order_ref&limit=1000`)) || [];
        if (subs.length) {
          const em = [...new Set(subs.map((x) => String(x.email || "").toLowerCase()).filter(Boolean))];
          const all = (await db.rest("GET", `subscriptions?email=in.(${em.map((e) => db.q(e)).join(",")})&select=id,email,service&limit=5000`)) || [];
          subs.forEach((x) => { const e = String(x.email || "").toLowerCase(); if (all.some((y) => String(y.email || "").toLowerCase() === e && y.service === x.service && y.id < x.id)) rn.add(String(x.order_ref)); });
        }
      } catch (e) { /* the Renewal tag is optional */ }
      return res.status(200).json({ rows: od.map((o) => Object.assign({}, o, { lines: require("./_profreq").reveal(o.lines), renew: rn.has(String(o.mtid)) })) });
    }
    // The purchases created by one paid order, with their login details, so access can be given right from the Paid orders list.
    if (req.method === "GET" && req.query && req.query.view === "ordersubs") {
      const mt = clean(req.query.order, 80);
      if (!mt) return res.status(400).json({ error: "Missing order id." });
      const rows = await db.rest("GET", `subscriptions?order_ref=eq.${db.q(mt)}&select=*&order=id.asc`);
      return res.status(200).json({ rows: (rows || []).map((r) => Object.assign({}, r, { acct_pass: undefined, acct_pin: undefined, gift_code: undefined, access: access.fromRow(r) })) });
    }
    if (req.method === "PATCH" && ord) {
      const dv = ["delivered", "pending", "refunded"].includes(body.delivery) ? body.delivery : "";
      if (!dv) return res.status(400).json({ error: "Invalid status." });
      const before = ((await db.rest("GET", `orders?mtid=eq.${db.q(ord)}&select=delivery`)) || [])[0];
      const row = (await db.rest("PATCH", `orders?mtid=eq.${db.q(ord)}`, { delivery: dv, delivered_at: dv === "delivered" ? new Date().toISOString() : null }, "return=representation"))[0];
      let mailed = false, mailNote = "";
      // First time it flips to "delivered": tell the customer by email.
      if (row && dv === "delivered" && !(before && before.delivery === "delivered")) {
        if (!row.email) mailNote = "No email address on this order, so no email was sent.";
        else if (!process.env.RESEND_API_KEY) mailNote = "Email is not configured (RESEND_API_KEY missing), so no email was sent.";
        else {
          try { const mail = require("./_mail"), m = mail.delivered(req, row); await mail.send({ to: row.email, subject: m.subject, html: m.html, text: m.text, idem: "delivered-" + row.mtid }); mailed = true; }
          catch (e) { console.error("delivered email failed", e && e.message); mailNote = "Email to the customer failed: " + String(e && e.message || "unknown error").slice(0, 120); }
        }
      } else if (row && dv === "delivered") mailNote = "Customer was already emailed earlier.";
      if (row && dv === "refunded" && !(before && before.delivery === "refunded")) {
        // A refunded gift order: the link stops working if it is not claimed yet (a claimed one is a delivered subscription: handle it in Subscriptions).
        try {
          const gc = (await db.rest("PATCH", `gifts?order_ref=eq.${db.q(ord)}&status=in.(pending,ready)`, { status: "cancelled" }, "return=representation")) || [];
          if (gc.length) await require("./_activity").log("Gift cancelled", { email: gc[0].buyer_email, name: gc[0].buyer_name, service: gc[0].service, detail: "Order refunded, the gift link no longer works" });
        } catch (e) { console.error("gift not cancelled", e && e.message); }
        const rf = body.refund && typeof body.refund === "object" ? body.refund : {};
        if (rf.notify === false) mailNote = "Customer was not emailed (you turned it off).";
        else if (!row.email) mailNote = "No email address on this order, so no email was sent.";
        else if (!process.env.RESEND_API_KEY) mailNote = "Email is not configured (RESEND_API_KEY missing), so no email was sent.";
        else {
          try {
            const mail = require("./_mail"), m = mail.refunded(req, row, { amount: Number(rf.amount) || 0, fee: Number(rf.fee) || 0, method: clean(rf.method, 40), account: clean(rf.account, 60), ref: clean(rf.ref, 60), note: clean(rf.note, 300) });
            await mail.send({ to: row.email, subject: m.subject, html: m.html, text: m.text, idem: "refunded-" + row.mtid }); mailed = true;
          } catch (e) { console.error("refund email failed", e && e.message); mailNote = "Email to the customer failed: " + String(e && e.message || "unknown error").slice(0, 120); }
        }
      }
      return res.status(200).json({ row, mailed, mailNote });
    }
    if (req.method === "GET") {
      const t = clean(req.query && req.query.q, 60).replace(/[(),*%]/g, "");
      // A WhatsApp name (with or without a leading @) also finds the customer's purchases.
      let waIn = "";
      const wv = waVariants(t);
      // Customers saved with a WhatsApp name, or whose name matches the username written with spaces (shatila_chowdhury -> Shatila Chowdhury)
      if (wv.length) { try { const pr = (await db.rest("GET", `profiles?select=email&or=(${wv.map((x) => `wa_name.ilike.*${db.q(x)}*`).concat(wv.slice(1).map((x) => `name.ilike.*${db.q(x)}*`)).join(",")})&limit=50`)) || []; if (pr.length) waIn = `,email.in.(${pr.map((x) => db.q(x.email)).join(",")})`; } catch (e) { waIn = ""; } }
      const nameVar = wv.length > 1 ? wv.slice(1).map((x) => `,name.ilike.*${db.q(x)}*`).join("") : "";
      const f = (withMid) => t ? `&or=(email.ilike.*${db.q(t)}*,phone.ilike.*${db.q(t)}*,name.ilike.*${db.q(t)}*${nameVar},service.ilike.*${db.q(t)}*${withMid ? `,manual_id.ilike.*${db.q(t)}*` : ""}${waIn})` : "";
      let rows;
      // A typed mobile number matches however it is stored (+880 1795-840362, 01795840362, 8801795840362)
      const dg = String(req.query && req.query.q || "").replace(/\D/g, "").replace(/^(880|0)/, "");
      if (t && /^[+\d\s().-]+$/.test(t) && dg.length >= 6) {
        const all = (await db.rest("GET", "subscriptions?select=*&order=created_at.desc&limit=3000")) || [];
        rows = all.filter((r) => String(r.phone || "").replace(/\D/g, "").replace(/^(880|0)/, "").includes(dg));
        return res.status(200).json({ rows: rows.map((r) => Object.assign({}, r, { acct_pass: undefined, acct_pin: undefined, gift_code: undefined, access: access.fromRow(r) })) });
      }
      try { rows = await db.rest("GET", `subscriptions?select=*&order=created_at.desc&limit=1500${f(true)}`); }
      catch (e) { rows = await db.rest("GET", `subscriptions?select=*&order=created_at.desc&limit=1500${f(false)}`); } // manual_id column not added yet
      const waBy = {}, pfBy = {};   // the customer's own profile fills in a mobile number or name the purchase row does not have
      const ems = [...new Set((rows || []).map((r) => r.email).filter(Boolean))];
      for (let i = 0; i < ems.length; i += 100) {   // look profiles up in small batches so a long list never makes the request too long
        const inq = `email=in.(${ems.slice(i, i + 100).map((e) => db.q(e)).join(",")})`;
        let pl = [];
        try { pl = (await db.rest("GET", `profiles?select=email,name,phone,wa_name&${inq}`)) || []; }
        catch (e) { try { pl = (await db.rest("GET", `profiles?select=email,name,phone&${inq}`)) || []; } catch (e2) { pl = []; } }   // wa_name column not added yet
        pl.forEach((p) => { pfBy[p.email] = p; if (p.wa_name) waBy[p.email] = p.wa_name; });
      }
      const staffBy = {}; try { ((await db.rest("GET", "profiles?select=email,admin_flag,admin_note&or=(admin_flag.not.is.null,admin_note.not.is.null)&limit=2000")) || []).forEach((p) => { staffBy[normEmail(p.email)] = p; }); } catch (e) { /* staff note columns not added yet */ }
      const chatM = await require("./_chat").map();
      return res.status(200).json({ rows: (rows || []).map((r) => Object.assign({}, r, chatM[String(r.email || "").trim().toLowerCase()] || {}, { flag: (staffBy[normEmail(r.email)] || {}).admin_flag || "", note: (staffBy[normEmail(r.email)] || {}).admin_note || "", phone: r.phone || (pfBy[r.email] && pfBy[r.email].phone) || r.phone, name: r.name || (pfBy[r.email] && pfBy[r.email].name) || r.name, wa_name: waBy[r.email] || "", acct_pass: undefined, acct_pin: undefined, gift_code: undefined, access: access.fromRow(r) })) });
    }
    if (req.method === "POST") {
      const svc = clean(body.service, 80), gift = /gift card$/i.test(svc), email = normEmail(body.email), months = gift ? 6 : monthsOf(body.months);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ error: "Enter a valid email." });
      if (body.start && !validDate(body.start)) return res.status(400).json({ error: "Start date is not valid." });
      const base = { email, name: clean(body.name, 60), phone: clean(body.phone, 20), service: svc, months, nostack: gift, start: body.start || null, notes: clean(body.notes, 200), source: "admin" };
      // Same purchase sent twice (a double click): same customer, service, plan and length, and the same start date (or added in the last 10 minutes when no start date was given).
      if (!gift) {
        const plan = clean(body.plan, 80);
        let prev = [];
        try { prev = await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&service=eq.${db.q(svc)}&source=eq.admin&select=id,plan,months,start_date,created_at,manual_id,acct_email,acct_phone&order=created_at.desc&limit=30`) || []; } catch (e) { try { prev = await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&service=eq.${db.q(svc)}&source=eq.admin&select=id,plan,months,start_date,created_at,manual_id&order=created_at.desc&limit=30`) || []; } catch (e2) { prev = []; } }
        // A second purchase on a different login (another Netflix account) is a new purchase, not a double click.
        const nl = (v) => String(v || "").trim().toLowerCase(), newAcct = nl(body.acct_email) || String(body.acct_phone || "").replace(/\D/g, "");
        const sameAcct = (r) => { const old = nl(r.acct_email) || String(r.acct_phone || "").replace(/\D/g, ""); return !newAcct || !old || newAcct === old; };
        const dup = prev.find((r) => sameAcct(r) && Number(r.months) === months && (r.plan === plan || String(r.plan || "").startsWith(plan + " · ")) && (body.start ? r.start_date === body.start : Date.now() - new Date(r.created_at).getTime() < 600000));
        if (dup) return res.status(409).json({ error: "Already added: " + email + " has this " + svc + " " + plan + " plan" + (dup.manual_id ? " (Manual ID " + dup.manual_id + ")" : "") + " with the same details. Nothing was saved twice." });
      }
      if (gift) {
        // One order can hold several cards of different amounts: each becomes its own subscription row, grouped by a shared order reference.
        const cards = (Array.isArray(body.gifts) ? body.gifts : [{ amount: body.gift_amount || body.plan, code: body.gift_code }]).slice(0, 20).map((g) => ({ amount: clean(g && g.amount, 20), code: clean(g && g.code, 120) })).filter((g) => g.amount);
        if (!svc || !cards.length) return res.status(400).json({ error: "Add at least one gift card with an amount." });
        const ref = "ADM" + Date.now().toString(36).toUpperCase(), rows = [];
        let warn = "";
        for (let i = 0; i < cards.length; i++) {
          const row = await addSub(Object.assign({}, base, { plan: cards[i].amount, order_ref: ref, line_idx: i, manual_id: i && rows[0] ? rows[0].manual_id : null }));
          rows.push(row);
          if (row && row.id) { try { const lg = access.toRow({ gift_code: cards[i].code, gift_region: body.gift_region || "US", gift_amount: cards[i].amount }); await db.rest("PATCH", `subscriptions?id=eq.${row.id}`, lg); } catch (e) { console.error("gift details not saved", e && e.message); warn = "Added, but the gift card details could not be saved. Run the latest SQL in Supabase."; } }
        }
        { const pw = await savePay(rows[0], body); if (pw) warn = warn || "Added, but " + pw; }
        for (let i = 0; i < rows.length; i++) await sheet.syncSub(rows[i] && rows[i].id);
        await logAdd(rows[0], body, rows.length > 1 ? " \u00b7 " + rows.length + " cards" : "");
        const em1 = await mailAdded(req, rows, body, 0);
        return res.status(200).json(Object.assign(warn ? { row: rows[0], rows, warn } : { row: rows[0], rows }, em1 ? { emailed: true } : {}));
      }
      if (!svc || !clean(body.plan, 80) || !(months > 0 && months <= 60)) return res.status(400).json({ error: "Choose a service and plan." });
      if (svc === "Entertainment Combo" && Array.isArray(body.parts) && body.parts.length === 2) {
        // The combo is two accounts (Netflix + Prime Video): one subscription row each, same dates, grouped by a shared order reference.
        const ref = "ADM" + Date.now().toString(36).toUpperCase(), names = ["Netflix", "Prime Video"], rows = [];
        let warn = "", vc = null;
        // Pack 3 carries a Netflix Single Slot: the admin may pick a ready account from the vault for the Netflix line.
        if (body.vault_id) {
          if (!/^pack\s*3\b/i.test(clean(body.plan, 60))) return res.status(400).json({ error: "A vault account can only be used for Pack 3 (Netflix Single Slot)." });
          vc = await require("./_vault").takeById(body.vault_id, { email, service: "Netflix" });
          if (!vc) return res.status(409).json({ error: "That vault account was just taken or is no longer ready. Pick another one and try again." });
        }
        try {
        for (let i = 0; i < 2; i++) {
          const row = await addSub(Object.assign({}, base, { plan: clean(body.plan, 60) + " · " + names[i], order_ref: ref, line_idx: i, start: i ? rows[0].start_date : base.start, nostack: i > 0, manual_id: i && rows[0] ? rows[0].manual_id : null }));
          rows.push(row);
          const lg = access.toRow(body.parts[i] || {});
          if (lg && row && row.id) { try { await db.rest("PATCH", `subscriptions?id=eq.${row.id}`, lg); } catch (e) { console.error("login details not saved", e && e.message); warn = "Added, but some login details could not be saved. Run the latest SQL in Supabase."; } }
          if (i === 0 && !vc && row && row.id && body.parts[0] && body.parts[0].acct_email) await require("./_vault").claimByLogin({ service: "Netflix", acctEmail: body.parts[0].acct_email, email, subId: row.id });
          if (i === 0 && vc && row && row.id) { if (!(await require("./_vault").deliver(vc, row.id))) warn = warn || "Added, but the vault login could not be saved on the customer. Copy it by hand (vault account " + vc.acct_email + ")."; }
        }
        } catch (e) { if (vc && !(rows[0] && rows[0].id)) await require("./_vault").giveBack(vc.id); throw e; }
        { const pw = await savePay(rows[0], body); if (pw) warn = warn || "Added, but " + pw; }
        { const rsl = String(body.reseller || "").trim().toLowerCase(); if (rsl && rows[1] && rows[1].id && rows[1].email === rsl && await require("./_resellers").isReseller(rsl)) { try { await db.rest("PATCH", `subscriptions?id=eq.${rows[1].id}`, { reseller_email: rsl }); } catch (e) { /* column not added yet: savePay already said so */ } } }
        for (let i = 0; i < rows.length; i++) await sheet.syncSub(rows[i] && rows[i].id);
        await logAdd(rows[0], body, " \u00b7 Netflix + Prime Video" + (vc ? " \u00b7 login from vault" : ""));
        const em2 = await mailAdded(req, rows, body, 0);
        return res.status(200).json(Object.assign(warn ? { row: rows[0], rows, warn } : { row: rows[0], rows }, em2 ? { emailed: true } : {}));
      }
      // A manual sale is a purchase made right now: no renewal cashback here (cashback goes to online renewals and to Extend on a plan that has not ended).
      // Netflix Single Slot: the admin may pick a ready account from the vault. It is taken first (atomic) and handed back if adding the user fails.
      let vc = null;
      if (body.vault_id) {
        if (!/^netflix$/i.test(svc) || !/single/i.test(clean(body.plan, 80))) return res.status(400).json({ error: "A vault account can only be used for Netflix Single Slot." });
        vc = await require("./_vault").takeById(body.vault_id, { email, service: svc });
        if (!vc) return res.status(409).json({ error: "That vault account was just taken or is no longer ready. Pick another one and try again." });
      }
      let row;
      try { row = await addSub(Object.assign({}, base, { plan: clean(body.plan, 80) })); } catch (e) { if (vc) await require("./_vault").giveBack(vc.id); throw e; }
      const cashback = 0;
      let fsWarn = "", waWarn = "";
      const waName = clean(body.wa_name, 60).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
      if (waName) { try { await db.rest("POST", "profiles?on_conflict=email", [{ email, wa_name: waName, updated_at: new Date().toISOString() }], "resolution=merge-duplicates,return=minimal"); } catch (e) { waWarn = "the WhatsApp name needs the new SQL in Supabase (profiles.wa_name)"; } }
      if (body.first_slot && /prime video|^spotify$/i.test(String(svc).trim()) && row && row.id) { try { await db.rest("PATCH", `subscriptions?id=eq.${row.id}`, { first_slot: true }); } catch (e) { fsWarn = "the first-slot tag needs the new SQL in Supabase"; } }
      const lg = access.toRow(body);
      if (lg && row && row.id) { try { await db.rest("PATCH", `subscriptions?id=eq.${row.id}`, lg); } catch (e) { console.error("login details not saved", e && e.message); if (vc && row && row.id) await require("./_vault").deliver(vc, row.id); return res.status(200).json({ row, warn: "Added, but the login details could not be saved. Run the latest SQL in Supabase." }); } }
      if (!vc && row && row.id && body.acct_email) await require("./_vault").claimByLogin({ service: svc, acctEmail: body.acct_email, email, subId: row.id });   // a login typed in by hand that is also in the vault leaves the vault
      let vWarn = "";
      if (vc && row && row.id && !(await require("./_vault").deliver(vc, row.id))) vWarn = "the vault login could not be saved on the customer (copy it by hand: " + vc.acct_email + ")";
      const payWarn = await savePay(row, body);
      { const pr = Number(String(body.price || "").replace(/[^0-9.]/g, "")); if (pr > 0 && !body.pay_later) await require("./_rewards").referralPaid(email, pr); }   // a referred friend's first paid sale
      await sheet.syncSub(row && row.id);
      await logAdd(row, body, vc ? " \u00b7 login from vault" : "");
      const w2 = vWarn ? "Added, but " + vWarn : payWarn ? "Added, but " + payWarn : fsWarn ? "Added, but " + fsWarn : waWarn ? "Added, but " + waWarn : "";
      const em3 = await mailAdded(req, [row], body, cashback);
      return res.status(200).json(Object.assign(w2 ? { row, warn: w2 } : { row }, cashback ? { cashback } : {}, vc ? { vaulted: true } : {}, em3 ? { emailed: true } : {}));
    }
    if (!(id > 0)) return res.status(400).json({ error: "Missing id." });
    if (req.method === "PATCH") {
      const upd = {};
      if (body.end_date !== undefined) { if (!validDate(body.end_date)) return res.status(400).json({ error: "Expiry date is not valid." }); upd.end_date = body.end_date; }
      // Purchase details: the admin can correct anything about the purchase itself.
      const has = (k) => body[k] !== undefined;
      if (has("name")) upd.name = clean(body.name, 60);
      if (has("email")) { const em = normEmail(body.email); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) || em.length > 120) return res.status(400).json({ error: "Enter a valid email address." }); upd.email = em; }
      if (has("phone")) { const raw = clean(body.phone, 25); upd.phone = raw ? cleanPhone(raw) || raw : ""; }
      if (has("service")) { const v = clean(body.service, 80); if (!v) return res.status(400).json({ error: "Service cannot be empty." }); upd.service = v; }
      if (has("plan")) { const v = clean(body.plan, 80); if (!v) return res.status(400).json({ error: "Plan cannot be empty." }); upd.plan = v; }
      if (has("months")) { const m = monthsOf(body.months); if (!(m > 0 && m <= 60)) return res.status(400).json({ error: "Months must be between 1 and 60." }); upd.months = m; }
      if (has("start_date")) { if (!validDate(body.start_date)) return res.status(400).json({ error: "Start date is not valid." }); upd.start_date = body.start_date; }
      if (has("price")) { const t = String(body.price).trim(); if (!t) upd.price = null; else { const n = Number(t.replace(/[^0-9.]/g, "")); if (!(n >= 0 && n < 10000000)) return res.status(400).json({ error: "Price is not valid." }); upd.price = Math.round(n * 100) / 100; } }
      if (has("pay_method")) upd.pay_method = clean(body.pay_method, 30) || null;
      if (has("txn_id")) upd.txn_id = clean(body.txn_id, 60) || null;
      if (has("channel")) upd.channel = clean(body.channel, 30) || null;
      if (has("notes")) upd.notes = clean(body.notes, 200) || null;
      if (has("first_slot")) upd.first_slot = !!body.first_slot;
      // Pay later: unpaid=true keeps the due date; marking it paid clears both.
      if (has("unpaid")) { upd.unpaid = !!body.unpaid; if (!upd.unpaid) upd.pay_due = null; }
      if (has("due_amount")) { const t = String(body.due_amount == null ? "" : body.due_amount).trim(); if (!t) upd.due_amount = null; else { const n = Number(t.replace(/[^0-9.]/g, "")); if (!(n >= 0 && n < 10000000)) return res.status(400).json({ error: "Amount due is not valid." }); upd.due_amount = n > 0 ? Math.round(n * 100) / 100 : null; } }
      if (upd.unpaid === false) upd.due_amount = null;
      if (has("pay_due") && upd.unpaid !== false) { if (body.pay_due && !validDate(body.pay_due)) return res.status(400).json({ error: "Due date is not valid." }); upd.pay_due = body.pay_due || null; }
      // Partial refund after delivery: the amount handed back to the customer (never more than they paid).
      if (has("refund_amount")) {
        const t = String(body.refund_amount).trim();
        if (!t) { upd.refund_amount = null; upd.refund_method = null; upd.refund_note = null; upd.refunded_at = null; }
        else {
          const n = Number(t.replace(/[^0-9.]/g, ""));
          if (!(n > 0 && n < 10000000)) return res.status(400).json({ error: "Refund amount is not valid." });
          let paid = upd.price;
          if (paid === undefined) { try { const cp = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=price`)) || [])[0]; paid = cp ? cp.price : null; } catch (e) { paid = null; } }
          if (paid != null && n > Number(paid)) return res.status(400).json({ error: "The refund cannot be more than the amount paid (৳" + paid + ")." });
          upd.refund_amount = Math.round(n * 100) / 100;
          if (has("refund_method")) upd.refund_method = clean(body.refund_method, 30) || null;
          if (has("refund_note")) upd.refund_note = clean(body.refund_note, 200) || null;
          upd.refunded_at = new Date().toISOString();
        }
      }
      if (has("supplier")) upd.supplier = clean(body.supplier, 60) || null;
      if (has("source")) { if (!["admin", "online"].includes(body.source)) return res.status(400).json({ error: "Source must be admin or online." }); upd.source = body.source; }
      if (upd.start_date && upd.end_date && upd.end_date < upd.start_date) return res.status(400).json({ error: "The expiry date is before the start date." });
      const lg = access.toRow(body);
      let stamp = null;
      if (lg) {
        Object.assign(upd, lg);
        // Tell the customer what changed the next time they open My account (never includes secrets).
        try { const cur = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=*`)) || [])[0], lines = cur ? access.describeChange(cur, body) : []; if (lines.length) stamp = { acct_changed_at: new Date().toISOString(), acct_change: lines.join("\n") }; } catch (e) { console.error("change notice skipped", e && e.message); }
      }
      const waGiven = has("wa_name");
      if (!Object.keys(upd).length && !waGiven && !body.add_line) return res.status(400).json({ error: "Nothing to change." });
      // An Entertainment Combo is two rows (Netflix + Prime Video) with the same dates: remember the pair before the change so both can move together.
      // A different service moves the customer to another Track Accounts tab: remember the old one so the stale row can be cleared.
      let svcWas = null;
      if (upd.service !== undefined) { try { const c0 = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=service&limit=1`)) || [])[0]; if (c0 && c0.service !== upd.service) svcWas = c0.service; } catch (e) { svcWas = null; } }
      let comboOld = null;
      if (upd.end_date !== undefined || upd.start_date !== undefined || upd.months !== undefined) {
        try { const c = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=id,email,service,plan,start_date,end_date&limit=1`)) || [])[0]; if (c && !body.solo && c.service === "Entertainment Combo" && /\s·\s(Netflix|Prime Video)$/.test(String(c.plan || ""))) comboOld = c; } catch (e) { comboOld = null; }
      }
      let before = null; try { before = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=*`)) || [])[0] || null; } catch (e) { before = null; }
      // Extend: the plan name shows the latest extension ("6 Months" then +1 month -> "1 Month"); the total stays in the months column. No "plan changed" notice for this.
      let extPlan = false;
      if (has("ext_months") && before && upd.months !== undefined && upd.plan === undefined && !body.solo) { const np = relabelDuration(before.plan, Number(body.ext_months)); if (np && np !== before.plan) { upd.plan = np; extPlan = true; } }
      // The plan changed: remember the old one so the customer sees "Changed from ... on ..." in My account (plan_paid = extra amount collected, if any).
      let planNote = null;
      if (!extPlan && upd.plan !== undefined && before && before.plan && before.plan !== upd.plan) {
        planNote = { plan_was: before.plan, plan_changed_at: new Date().toISOString(), plan_change_paid: has("plan_paid") && Number(body.plan_paid) > 0 ? Math.round(Number(body.plan_paid) * 100) / 100 : null };
        Object.assign(upd, planNote);
      }
      let out;
      if (!Object.keys(upd).length) out = await db.rest("GET", `subscriptions?id=eq.${id}&select=*`);
      else
      try { out = await db.rest("PATCH", `subscriptions?id=eq.${id}`, Object.assign({}, upd, stamp || {}), "return=representation"); }
      catch (e) {
        if (upd.refund_amount !== undefined && /refund/i.test(String(e && e.message))) return res.status(400).json({ error: "Refund columns are missing. Run the new lines at the bottom of supabase/schema.sql in Supabase (SQL Editor) once, then try again." });
        if (!stamp && !planNote) throw e;
        if (planNote) { for (const k of Object.keys(planNote)) delete upd[k]; }   // a notice column is not added yet: save the change itself without the notices
        out = await db.rest("PATCH", `subscriptions?id=eq.${id}`, upd, "return=representation"); }
      let both = false;
      if (comboOld) {
        try {
          const base = String(comboOld.plan).replace(/\s·\s(Netflix|Prime Video)$/, ""), other = /Netflix$/.test(comboOld.plan) ? "Prime Video" : "Netflix";
          const sib = ((await db.rest("GET", `subscriptions?email=eq.${db.q(comboOld.email)}&service=eq.${db.q("Entertainment Combo")}&plan=eq.${db.q(base + " · " + other)}&start_date=eq.${comboOld.start_date}&end_date=eq.${comboOld.end_date}&id=neq.${id}&select=id&limit=1`)) || [])[0];
          if (sib) {
            const dates = {}; for (const k of ["start_date", "end_date", "months"]) if (upd[k] !== undefined) dates[k] = upd[k];
            if (extPlan && upd.plan) dates.plan = String(upd.plan).replace(/\s·\s(Netflix|Prime Video)$/, "") + " · " + other;
            await db.rest("PATCH", `subscriptions?id=eq.${sib.id}`, dates); await sheet.syncSub(sib.id); both = true;
          }
        } catch (e) { console.error("combo partner not updated", e && e.message); }
      }
      { const d = activity.diff(before, upd); if (d.length) await activity.log(extPlan ? "Expiry extended" : activity.actionOf(before, upd, d), { email: (out && out[0] && out[0].email) || (before && before.email), name: (out && out[0] && out[0].name) || (before && before.name), service: [(out && out[0] && out[0].service) || (before && before.service), (out && out[0] && out[0].plan) || (before && before.plan)].filter(Boolean).join(" \u00b7 "), sub_id: id, detail: d.join(" \u00b7 ") }); }
      if (svcWas) { try { await sheet.removeSub(id); } catch (e) { /* the re-sync below still writes the row to its new tab */ } }
      await sheet.syncSub(id);
      if (waGiven && out && out[0] && out[0].email) {
        const wn = clean(body.wa_name, 60).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
        try { await db.rest("POST", "profiles?on_conflict=email", [{ email: out[0].email, wa_name: wn || null, updated_at: new Date().toISOString() }], "resolution=merge-duplicates,return=minimal"); await sheet.syncSub(id); }
        catch (e) { return res.status(200).json({ row: out[0], warn: "Saved, but the WhatsApp name needs the new SQL in Supabase (profiles.wa_name)." }); }
      }
      // Switched to an Entertainment Combo: add the missing Netflix line (same customer, dates and order), with a vault account or a typed login.
      let addedLine = null, lineWarn = "";
      if (body.add_line && typeof body.add_line === "object" && out && out[0] && out[0].service === "Entertainment Combo" && /\s\u00b7\s(Netflix|Prime Video)$/.test(String(out[0].plan || ""))) {
        const r0 = out[0], al = body.add_line, other = /Netflix$/.test(r0.plan) ? "Prime Video" : "Netflix", packBase = String(r0.plan).replace(/\s\u00b7\s(Netflix|Prime Video)$/, "");
        let vc = null;
        try {
          if (al.vault_id) {
            if (!/^pack\s*3\b/i.test(packBase)) throw new Error("A vault account can only be used for Pack 3 (Netflix Single Slot).");
            vc = await require("./_vault").takeById(al.vault_id, { email: r0.email, service: "Netflix" });
            if (!vc) throw new Error("That vault account was just taken or is no longer ready. Pick another one.");
          }
          const ref = r0.order_ref || ("ADM" + Date.now().toString(36).toUpperCase()), first = other === "Netflix";
          if (!r0.order_ref) await db.rest("PATCH", `subscriptions?id=eq.${r0.id}`, { order_ref: ref, line_idx: first ? 1 : 0 });
          const line = await addSub({ email: r0.email, name: r0.name, phone: r0.phone, service: "Entertainment Combo", months: r0.months, plan: packBase + " \u00b7 " + other, start: r0.start_date, nostack: true, order_ref: ref, line_idx: first ? 0 : 1, manual_id: r0.manual_id || null, source: "admin" });
          if (!line || !line.id) throw new Error("The " + other + " line could not be added (it may already exist).");
          await db.rest("PATCH", `subscriptions?id=eq.${line.id}`, { end_date: r0.end_date, months: r0.months });
          const lg = access.toRow(Object.assign({ acct_mode: "email_pass" }, { acct_email: al.acct_email, acct_pass: al.acct_pass, acct_profile: al.acct_profile, acct_pin: al.acct_pin }));
          if (!vc && lg && (al.acct_email || al.acct_pass)) { try { await db.rest("PATCH", `subscriptions?id=eq.${line.id}`, lg); } catch (e) { lineWarn = "the " + other + " login could not be saved"; } }
          if (vc && !(await require("./_vault").deliver(vc, line.id))) lineWarn = "the vault login could not be saved (copy it by hand: " + vc.acct_email + ")";
          if (!vc && other === "Netflix" && al.acct_email) { try { await require("./_vault").claimByLogin({ service: "Netflix", acctEmail: al.acct_email, email: r0.email, subId: line.id }); } catch (e) { /* not in the vault */ } }
          await sheet.syncSub(line.id); await sheet.syncSub(r0.id);
          addedLine = { id: line.id, plan: line.plan };
          try { await activity.log("Combo line added", { email: r0.email, name: r0.name, service: "Entertainment Combo", sub_id: line.id, detail: packBase + " \u00b7 " + other + (vc ? " \u00b7 login from vault" : "") }); } catch (e) { /* log is optional */ }
        } catch (e) { if (vc) { try { await require("./_vault").giveBack(vc.id); } catch (e2) { /* ignore */ } } lineWarn = String(e && e.message || "the other combo line was not added"); }
      }
      // Extend (the admin button): on-time cashback only when the money came through the online gateway (Online / EPS) or from the customer's StreamX balance (top-up). Cash, bKash, Nagad, bank and the rest earn none. ext_paid = the amount for this extension only.
      let cashback = 0;
      try {
        const paid = Number(String(body.ext_paid || "").replace(/[^0-9.]/g, "")) || 0, was = before && before.end_date, today = require("./_subs").dhakaToday();
        const cbOk = /^(online|eps|streamx balance|balance)/i.test(String(body.pay_method || "").trim());
        if (cbOk && paid > 0 && was && was >= today && upd.end_date && upd.end_date > was && before.email) {
          const pct = await require("./_level").pctFor(before.email), bonus = Math.round(paid * pct) / 100, em = normEmail(before.email);
          if (bonus > 0) { await require("./_wallet").post(em, bonus, "cashback", "ontime-ext-" + id + "-" + upd.end_date, pct + "% cashback for renewing " + before.service + " on time"); cashback = bonus; }
        }
        // Renewal streak: an extension by one month paid on time counts; a late one, or one that covers more than one month, resets it. Free extensions (no amount) do neither.
        if (paid > 0 && was && upd.end_date && upd.end_date > was && before.email) {
          const added = Math.round((Date.parse(upd.end_date) - Date.parse(was)) / (30.4375 * 86400000));
          try { await require("./_rewards").streakRenewal(normEmail(before.email), before.service, { months: added, onTime: was >= today, price: paid, ref: "ext-" + id + "-" + upd.end_date, end: upd.end_date }); } catch (e) { /* rewards not set up yet */ }
        }
      } catch (e) { console.error("extend cashback not added", e && e.message); }
      // Extend (the admin button): tell the customer by email what changed. Never blocks the extension; turn off with notify:false.
      let mailed = false;
      try {
        const em = before && before.email, was = before && before.end_date, nu = out && out[0] && out[0].end_date;
        if (has("ext_months") && body.notify !== false && process.env.RESEND_API_KEY && em && was && nu && nu > was) {
          const r0 = out[0], paidNow = Number(String(body.ext_paid || "").replace(/[^0-9.]/g, "")) || 0;
          // Signed receipt link for this extension (only when a payment amount was entered): the payload holds the payment details, the customer's name, email and phone are read from the database when the link is opened.
          let rcpt = null;
          if (paidNow > 0) { const au = require("./_auth"), x = Buffer.from(JSON.stringify({ i: Number(id), e: nu, a: paidNow, m: String(r0.pay_method || "").slice(0, 30), x: String(r0.txn_id || "").slice(0, 60), d: new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 16), c: Number(cashback) || 0 })).toString("base64url"); rcpt = { x, k: au.rkey("x|" + x) }; }
          const mail = require("./_mail"), m = mail.extended(req, { email: em, name: r0.name || before.name, phone: r0.phone || before.phone || "", service: r0.service, plan: r0.plan, months: Number(body.ext_months) || 0, was, end: nu,
            amount: Number(String(body.ext_paid || "").replace(/[^0-9.]/g, "")) || 0, method: r0.pay_method || "", txn: r0.txn_id || "", cashback, both, mtid: "EXT-" + id, rx: rcpt && rcpt.x, rk: rcpt && rcpt.k,
            dueAmt: out[0].unpaid ? (Number(out[0].due_amount) > 0 ? Number(out[0].due_amount) : 0) : 0, dueBy: out[0].unpaid ? out[0].pay_due : "" });
          await mail.send({ to: em, subject: m.subject, html: m.html, text: m.text, idem: "ext-" + id + "-" + nu });
          mailed = true;
        }
      } catch (e) { console.error("extension email failed", e && e.message); }
      return res.status(200).json(Object.assign(both ? { row: out[0], both: true } : { row: out[0] }, cashback ? { cashback } : {}, mailed ? { mailed: true } : {}, addedLine ? { added_line: addedLine } : {}, lineWarn ? { warn: "Saved, but " + lineWarn } : {}));
    }
    if (req.method === "DELETE") {
      // Deleting a user is permanent, so the admin password is checked again on the server (not just at sign-in).
      const fpOk = !!req.headers["x-admin-confirm-token"] && pk.confirmOk(req.headers["x-admin-confirm-token"]);
      if (!fpOk && !crypto.timingSafeEqual(h(req.headers["x-admin-confirm"] || ""), h(k))) return res.status(403).json({ error: "Wrong admin password. Nothing was deleted." });
      // The customer stays in Customers after their subscription is deleted: keep a profile row (never overwrites an existing one).
      try {
        const sr = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=email,name,phone&limit=1`)) || [])[0];
        if (sr && sr.email) {
          const keep = (r) => db.rest("POST", "profiles?on_conflict=email", [r], "resolution=ignore-duplicates,return=minimal");
          const base = { email: normEmail(sr.email), name: sr.name || null, updated_at: new Date().toISOString() };
          try { await keep(Object.assign({}, base, { phone: sr.phone || null })); } catch (e) { await keep(base); }
        }
      } catch (e) { console.error("customer kept? no", e && e.message); }
      // Single-slot accounts go to the vault (login kept, status "needs password") before the row is removed, so the account is never lost.
      let vaultState = "none", full = null;
      try { full = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=id,email,service,plan,end_date,acct_email,acct_pass,acct_pin,acct_profile&limit=1`)) || [])[0] || null; } catch (e) { /* older database without login columns: nothing to keep */ }
      if (full) {
        if (/chatgpt/i.test(full.service || "")) { const fo = await require("./_vault").flagSignout(full); if (fo.state !== "none") vaultState = fo.state; }
        try { vaultState = (await require("./_vault").archive(full)).state; }
        catch (e) {
          const missing = /vault_accounts|relation|42P01/i.test(String(e && e.message)), single = full.acct_email && require("./_vault").isSlot(full.plan);
          if (!missing || single) return res.status(missing ? 409 : 500).json({ error: missing ? "Set up the account vault first (run the vault SQL in Supabase), otherwise this account's login would be lost. Nothing was deleted." : "The account could not be saved to the vault, so nothing was deleted. Try again." });
        }
      }
      let gone = null; try { gone = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=email,name,service,plan,end_date`)) || [])[0] || null; } catch (e) { gone = null; }
      try {   // a full copy goes to the bin first, so the delete can be undone from Admin > Bin
        const whole = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=*&limit=1`)) || [])[0];
        if (whole) await binAdd("customer", (whole.name ? whole.name + " \u00b7 " : "") + whole.email, [whole.service, whole.plan, "until " + whole.end_date].filter(Boolean).join(" \u00b7 "), whole);
      } catch (e) { return res.status(500).json({ error: "Could not save a copy to the bin, so nothing was deleted. Try again." }); }
      await db.rest("DELETE", `subscriptions?id=eq.${id}`); await sheet.removeSub(id, gone);
      await activity.log("Deleted", { email: gone && gone.email, name: gone && gone.name, service: gone && gone.service, sub_id: id, detail: gone ? (gone.plan || "") + " \u00b7 was valid until " + gone.end_date + (vaultState && vaultState !== "none" ? " \u00b7 vault: " + vaultState : "") : "" });
      // Tell the customer their access has ended (untick "Email the customer" to skip). Skipped when they still have another running plan of the same service. Never blocks the delete.
      let mailedEnd = false;
      try {
        if (gone && gone.email && req.headers["x-notify"] !== "0" && process.env.RESEND_API_KEY) {
          const today0 = require("./_subs").dhakaToday();
          const still = (await db.rest("GET", `subscriptions?email=eq.${db.q(normEmail(gone.email))}&service=eq.${db.q(gone.service)}&end_date=gte.${today0}&select=id&limit=1`)) || [];
          if (!still.length) {
            const mail = require("./_mail"), m = mail.accessEnded(req, { email: gone.email, name: gone.name, service: gone.service, plan: gone.plan, end: gone.end_date, early: !!(gone.end_date && gone.end_date >= today0) });
            await mail.send({ to: gone.email, subject: m.subject, html: m.html, text: m.text, idem: "removed-" + id });
            mailedEnd = true;
          }
        }
      } catch (e) { console.error("access-ended email failed", e && e.message); }
      return res.status(200).json({ ok: true, vault: vaultState, mailed: mailedEnd });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("admin error", e && e.message);
    return res.status(424).json({ error: "Request failed: " + String((e && e.message) || "").slice(0, 120) });
  }
};
