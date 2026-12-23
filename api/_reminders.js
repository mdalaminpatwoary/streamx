/* Renewal reminders: who is due, the editable message texts, and what was already sent (WhatsApp, email, bell).
   Tables (supabase/schema.sql): reminder_templates (edited texts), reminder_log (one row per customer + expiry + stage + channel).
   Without the tables everything still works: default texts, nothing remembered. */
const db = require("./_db");
const subs = require("./_subs");

const STAGES = { d7: { days: 7, label: "4 to 7 days before" }, d3: { days: 3, label: "2 to 3 days before" }, d1: { days: 1, label: "1 day before" }, d0: { days: 0, label: "Due today" }, dm1: { days: -1, label: "1 day after" } };   // the list shows everyone ending within 7 days; the automatic mail goes at about 7 days and at 1 day before
const DEFAULTS = {
  d7: "Hi {name},\n\nYour {services} subscription expires on {date} ({left}). Renewal price: {price}.\n\nTo renew and keep your access without any break, pay here: {paylink} or pay from your StreamX account. You can also add balance there and switch on auto-renew.\n\nThank you for choosing StreamX!",
  d3: "Hi {name},\n\nYour {services} subscription expires on {date} ({left}). Renewal price: {price}.\n\nPlease renew soon to avoid any interruption: pay here: {paylink} or pay from your StreamX account.\n\nThank you for choosing StreamX!",
  d1: "Hi {name},\n\nYour {services} subscription expires tomorrow ({date}), and access will pause after that. Renewal price: {price}.\n\nRenew now to keep it running: pay here: {paylink} or pay from your StreamX account. You can also add balance there and switch on auto-renew.\n\nThank you for choosing StreamX!",
  d0: "Hi {name},\n\nYour {services} subscription expires today ({date}), and access will pause after today. Renewal price: {price}.\n\nWant to continue? Just reply to this message, pay here: {paylink} or pay from your StreamX account.\n\nThank you for choosing StreamX!",
  bal: "Hi {name},\n\nYour {services} subscription expires on {date} ({left}). Renewal price: {price}.\n\nGood news: your StreamX balance (৳{balance}) already covers it. Turn on auto-renew and it will renew by itself, with nothing to pay and no interruption: www.streamx.bd/account (My account → Balance → Auto-renew).\n\nThank you for choosing StreamX!",
  dm1: "Hi {name},\n\nYour {services} subscription expired on {date} ({left}). Renewal price: {price}.\n\nWe will be closing your account soon. Want to continue? Just reply to this message to renew, pay here: {paylink} or pay from your StreamX account.\n\nThank you for choosing StreamX!"
};
/* Expired plans stay on the list this many days (not renewed yet), so nobody is forgotten. Only yesterday's expiries get the automatic bell. */
const OVERDUE_DAYS = 30;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = (iso) => { const d = new Date(iso + "T00:00:00Z"); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear(); };
const diff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const norm = (e) => String(e || "").trim().toLowerCase();
const missing = (e) => /42P01|does not exist|schema cache|PGRST205/.test(String((e && e.message) || e));

async function templates() {
  const out = Object.assign({}, DEFAULTS), custom = {};
  try { ((await db.rest("GET", "reminder_templates?select=stage,body")) || []).forEach((r) => { if ((STAGES[r.stage] || r.stage === "bal") && r.body) { out[r.stage] = r.body; custom[r.stage] = true; } }); } catch (e) { /* table not created yet */ }
  return { text: out, custom };
}

/* The on-time renewal bonus: 2% cashback goes back to the customer's balance when they renew before the plan ends or on its last day. */
/* Every reminder points to the account page. Texts saved in the admin before this was added get the link after "from your StreamX account". */
const ACCT = "www.streamx.bd/account";
const withAcct = (t) => (/streamx\.bd\/account/i.test(t) ? t : String(t).replace(/(from your StreamX account)(?!:)/i, "$1: " + ACCT));
function fill(tpl, r) {
  const bonus = !r.canAuto && (r.stage === "d7" || r.stage === "d3" || r.stage === "d1" || r.stage === "d0") && r.price > 0 ? "Pay online or from your balance on time and get cashback rewards." : "";
  const low = r.auto && !r.covered && r.price > 0 ? "\n\nAuto-renew is on for your account, but your balance (৳" + Number(Math.round(r.balance || 0)).toLocaleString("en-US") + ") is lower than the renewal price. Add balance in My account → Balance and we will renew it for you automatically." : "";
  const pay = "www.streamx.bd/pay?" + (r.price > 0 ? "amt=" + Math.round(r.price) + "&" : "") + "for=" + encodeURIComponent(r.services) + (r.name ? "&name=" + encodeURIComponent(r.name) : "");
  let out = (String(tpl)
    .split("{name}").join(r.name || "there").split("{services}").join(r.services).split("{date}").join(fmt(r.end)).split("{left}").join(r.days === 0 ? "today" : r.days === 1 ? "tomorrow" : r.days > 1 ? "in " + r.days + " days" : r.days === -1 ? "yesterday" : r.days < -1 ? (-r.days) + " days ago" : "")
    .split("{balance}").join(Math.round(r.balance || 0).toLocaleString("en-US")).split("{price}").join(r.price > 0 ? "৳" + Number(Math.round(r.price)).toLocaleString("en-US") : "the same as your current plan").split("{paylink}").join(pay));
  out = withAcct(out).split("\n").filter((ln) => !/\d+(\.\d+)?\s*%\s*cash\s?back/i.test(ln)).join("\n").replace(/\n{3,}/g, "\n\n").trim();   // old saved texts mention an outdated cashback %: the one current line is added below
  // the bonus line goes before the sign-off ("Thank you for choosing StreamX!") when the text has one
  if (bonus) { const ps = out.split(/\n{2,}/), last = ps.length > 1 && /^Thank you/i.test(ps[ps.length - 1]) ? ps.pop() : ""; ps.push(bonus); if (last) ps.push(last); out = ps.join("\n\n"); }
  return out + low;
}

/* Customers whose plan ends within 7 days, today, or has already ended (up to 30 days ago), and who have not renewed. One row per customer + expiry date. */
async function due() {
  const today = subs.dhakaToday(), renew = require("./_renew"), eps = require("./_eps");
  await require("./_overrides").load();
  const since = `subscriptions?end_date=gte.${addDays(today, -OVERDUE_DAYS)}&select=id,email,name,phone,service,plan,months,end_date`, tail = "&order=end_date.asc&limit=3000";
  let rows;
  try { rows = (await db.rest("GET", since + ",auto_renew,price,reseller_email" + tail)) || []; }
  catch (e) {
    try { rows = (await db.rest("GET", since + ",auto_renew" + tail)) || []; }
    catch (e2) { rows = (await db.rest("GET", since + tail)) || []; }   // auto_renew / reseller columns not added yet
  }
  let profiles = [];
  try { profiles = (await db.rest("GET", "profiles?select=email,name,phone&limit=5000")) || []; } catch (e) { /* optional */ }
  const prof = {}; profiles.forEach((p) => { prof[norm(p.email)] = p; });
  const prod = eps.products(), gift = (n) => { const p = prod.find((x) => x.name === n); return !!(p && p.gift); };
  const later = {}; // email|service -> latest end date
  rows.forEach((r) => { const k = norm(r.email) + "|" + r.service; if (!later[k] || r.end_date > later[k]) later[k] = r.end_date; });
  const groups = {};
  rows.forEach((r) => {
    const days = diff(today, r.end_date), stage = days >= 4 && days <= 7 ? "d7" : days >= 2 && days <= 3 ? "d3" : days === 1 ? "d1" : days === 0 ? "d0" : days <= -1 && days >= -OVERDUE_DAYS ? "dm1" : null;   // everything already expired (up to 30 days) uses the "after expiry" message
    if (!stage || !r.email || gift(r.service)) return;
    if (later[norm(r.email) + "|" + r.service] > r.end_date) return; // already renewed
    const key = norm(r.email) + "|" + r.end_date + "|" + stage, g = groups[key] || (groups[key] = { key, stage, label: STAGES[stage].label, days, email: norm(r.email), end: r.end_date, services: [], price: 0, name: "", phone: "", ids: [] });
    if (g.services.indexOf(r.service) < 0) g.services.push(r.service);
    g.ids.push(r.id);
    if (!renew.isSecond(r)) { const pr = renew.priceOf(r); if (pr && pr.line) { g.price += pr.line.price; if (r.auto_renew) g.auto = true; } }
    if (r.reseller_email) g.reseller = true;
    const p = prof[norm(r.email)] || {};
    if (!g.name) g.name = String(p.name || r.name || "").trim();
    if (!g.phone) g.phone = String(p.phone || r.phone || "").trim();
  });
  const list = Object.values(groups);
  // Customers with auto-renew on: look up their balance, so the list can show whether it covers the renewal.
  const wallet = require("./_wallet"), bal = await wallet.balances([...new Set(list.filter((g) => g.auto || (g.price > 0 && g.stage !== "dm1")).map((g) => g.email))]);
  list.forEach((g) => { if (!g.auto && !(g.price > 0 && g.stage !== "dm1")) return; g.balance = bal[g.email]; g.covered = g.balance !== null && g.balance >= g.price; g.canAuto = !g.auto && g.price > 0 && g.stage !== "dm1" && g.covered; });
  return list.map((g) => Object.assign(g, { services: g.services.join(" + ") })).sort((a, b) => a.days - b.days || a.email.localeCompare(b.email));
}

/* Auto-renew on and the balance covers the price: the daily renew job will handle it, so the "3 days before" bell/email is not sent automatically.
   Anything still due on the day or after (renewal failed) is reminded as usual. */
const autoHandled = (r) => (r.stage === "d7" || r.stage === "d1" || r.stage === "d0") && r.auto && r.covered;
const tplOf = (t, r) => (r.canAuto && t.text.bal ? t.text.bal : t.text[r.stage]);   // enough balance but auto-renew is off: ask them to turn it on
const stageTag = (r) => (r.canAuto ? r.stage + "b" : r.stage);
/* What the daily job sends by itself: the 7-day mail goes out from 7 days before (a missed morning is caught up to 5 days before), then 1 day before and the day itself (nothing automatic after expiry). Anyone else in the list gets a manual WhatsApp. */
const autoDue = (r) => (r.stage === "d7" && r.days >= 5) || r.stage === "d1" || r.stage === "d0";

const waLink = (phone, msg) => {
  const dig = String(phone || "").replace(/[^0-9]/g, ""), num = dig.startsWith("0") ? "88" + dig : dig;
  return num ? "https://wa.me/" + num + "?text=" + encodeURIComponent(msg) : "";
};

async function sentMap(today) {
  const m = {};
  try { ((await db.rest("GET", `reminder_log?end_date=gte.${addDays(today, -OVERDUE_DAYS - 1)}&select=key,channel,sent_at&limit=5000`)) || []).forEach((r) => { (m[r.key] = m[r.key] || {})[r.channel] = r.sent_at; }); return { m, ok: true }; }
  catch (e) { return { m, ok: false }; }
}

/* "Will pay later": the promised pay-by date is kept in reminder_log (channel "later", sent_at = that day), so no new SQL is needed. */
const payBy = (m) => (m && m.later ? new Date(Date.parse(m.later) + 6 * 3600 * 1000).toISOString().slice(0, 10) : null);
/* The promise belongs to the customer + expiry date, not to the stage (the stage changes every day), so look it up under every stage key. */
const laterOf = (m, r) => { let best = null; Object.keys(STAGES).forEach((st) => { const e = m[r.email + "|" + r.end + "|" + st]; if (e && e.later && (!best || e.later > best)) best = e.later; }); return best ? { later: best } : null; };

/* Customers given access with "Pay later" in Add user: access is running, the money is due by pay_due. Listed so you can ask for it. */
async function payDue(today) {
  let rows = [];
  try { rows = (await db.rest("GET", "subscriptions?unpaid=eq.true&select=id,email,name,phone,service,plan,price,due_amount,pay_due,end_date,reseller_email&order=pay_due.asc.nullslast&limit=500")) || []; } catch (e) { return []; }   // pay-later columns not added yet
  const profiles = {};
  try { ((await db.rest("GET", "profiles?select=email,name,phone&limit=5000")) || []).forEach((p) => { profiles[norm(p.email)] = p; }); } catch (e) { /* optional */ }
  return rows.map((r) => {
    const p = profiles[norm(r.email)] || {}, name = String(p.name || r.name || "").trim(), phone = String(p.phone || r.phone || "").trim(), days = r.pay_due ? diff(today, r.pay_due) : null, agreed = Number(r.price) || 0, nm = Number(r.due_amount) > 0, price = nm ? Number(r.due_amount) : agreed;
    const pay = "www.streamx.bd/pay?" + (price > 0 ? "amt=" + Math.round(price) + "&" : "") + "for=" + encodeURIComponent(r.service) + (name ? "&name=" + encodeURIComponent(name) : "");
    const msg = "Hi " + (name || "there") + ",\n\nA friendly reminder: the payment for your " + r.service + (r.plan ? " (" + r.plan + ")" : "") + (price > 0 ? " (৳" + Number(Math.round(price)).toLocaleString("en-US") + ")" : "") + (days == null ? " is still unpaid" : days < 0 ? " was due on " + fmt(r.pay_due) : days === 0 ? " is due today" : " is due on " + fmt(r.pay_due)) + ".\n\nYou can pay here: " + pay + " or from your StreamX account.\n\nThank you for choosing StreamX!";
    return { id: r.id, name, email: norm(r.email), phone, service: r.service, plan: r.plan || "", price, agreed, nm, due: r.pay_due, days, end: r.end_date, reseller: r.reseller_email || "", msg, wa: waLink(phone, msg) };
  }).sort((a, b) => (a.days == null ? 9999 : a.days) - (b.days == null ? 9999 : b.days));
}

/* Expired 7 or more days ago and not renewed (nothing newer for the same service), not owing money: ready to be removed in Admin. */
const READY_DAYS = 3;
async function readyDelete(today) {
  try {
    const cutoff = addDays(today, -READY_DAYS);
    const old = (await db.rest("GET", `subscriptions?end_date=lte.${cutoff}&select=id,email,name,service,plan,end_date,unpaid&order=end_date.desc&limit=600`)) || [];
    if (!old.length) return [];
    const live = (await db.rest("GET", `subscriptions?end_date=gt.${cutoff}&select=email,service&limit=10000`)) || [];
    const keep = new Set(live.map((x) => norm(x.email) + "|" + x.service));
    // Customers who promised to renew by a date ("Will renew later") are left alone until that date has passed.
    const promised = new Set();
    try { ((await db.rest("GET", "reminder_log?channel=eq.later&select=email,end_date,sent_at&limit=5000")) || []).forEach((l) => { if (payBy({ later: l.sent_at }) >= today) promised.add(norm(l.email) + "|" + l.end_date); }); } catch (e) { /* log table missing: nothing promised */ }
    return old.filter((x) => x.email && !x.unpaid && !keep.has(norm(x.email) + "|" + x.service) && !promised.has(norm(x.email) + "|" + x.end_date))
      .map((x) => ({ id: x.id, name: String(x.name || "").trim(), email: norm(x.email), service: x.service, plan: x.plan || "", end: x.end_date, days: diff(today, x.end_date) }));
  } catch (e) { return []; }
}

async function list() {
  const today = subs.dhakaToday(), [t, d, s, pd, cm, ready] = await Promise.all([templates(), due(), sentMap(today), payDue(subs.dhakaToday()), require("./_chat").map(), readyDelete(subs.dhakaToday())]);
  const cp = require("./_chat").put;
  return {
    today, ready, payDue: pd.map((r) => cp(r, cm)), logOk: s.ok, templates: t.text, custom: t.custom, defaults: DEFAULTS,
    rows: d.map((r) => { const msg = fill(tplOf(t, r), r); return cp({ key: r.key, stage: r.stage, label: r.label, days: r.days, name: r.name, email: r.email, phone: r.phone, services: r.services, end: r.end, price: r.price, msg, wa: waLink(r.phone, msg), sent: s.m[r.key] || {}, later: payBy(laterOf(s.m, r)), reseller: !!r.reseller, auto: !!r.auto, balance: r.auto || r.canAuto ? r.balance : null, covered: !!r.covered, canAuto: !!r.canAuto }, cm); }),
  };
}

async function saveTemplate(stage, body) {
  if (!STAGES[stage] && stage !== "bal") throw new Error("Unknown message.");
  const text = String(body || "").replace(/\r/g, "").trim().slice(0, 1500);
  try {
    if (!text) { await db.rest("DELETE", `reminder_templates?stage=eq.${db.q(stage)}`); return { ok: true, reset: true, text: DEFAULTS[stage] }; }
    await db.rest("POST", "reminder_templates?on_conflict=stage", [{ stage, body: text, updated_at: new Date().toISOString() }], "resolution=merge-duplicates");
    return { ok: true, text };
  } catch (e) { throw new Error(missing(e) ? "Run the latest SQL in Supabase first (reminder tables)." : String(e.message || "Could not save.").slice(0, 160)); }
}

/* Mark one channel as sent (on:true) or undo it (on:false). The row is looked up here, so only real due reminders can be logged. */
async function mark(key, channel, on, rowsIn, date) {
  if (!["wa", "email", "bell", "later"].includes(channel)) throw new Error("Unknown channel.");
  const r = (rowsIn || await due()).find((x) => x.key === key);
  if (!r) throw new Error("That reminder is no longer due.");
  try {
    const clearLater = () => db.rest("DELETE", `reminder_log?channel=eq.later&email=eq.${db.q(r.email)}&end_date=eq.${r.end}`);
    if (on === false) { if (channel === "later") await clearLater(); else await db.rest("DELETE", `reminder_log?key=eq.${db.q(key)}&channel=eq.${channel}`); }
    else {
      let at = new Date().toISOString();
      if (channel === "later") {
        const today = subs.dhakaToday();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || "")) || date < today || date > addDays(today, 60)) throw new Error("Pick a pay-by date from today up to 60 days ahead.");
        at = date + "T12:00:00+06:00";   // midday Dhaka time on the promised day
        await clearLater();
      }
      await db.rest("POST", "reminder_log?on_conflict=key,channel", [{ key, channel, email: r.email, end_date: r.end, stage: stageTag(r), services: r.services, price: r.price > 0 ? r.price : null, sent_at: at }], "resolution=merge-duplicates");
    }
  } catch (e) { throw new Error(missing(e) ? "Run the latest SQL in Supabase first (reminder tables)." : String(e.message || "Could not save.").slice(0, 160)); }
  return { ok: true };
}

/* Bell for everyone due that does not have it yet. */
async function bellAll() {
  const d = await due(), s = await sentMap(subs.dhakaToday());
  if (!s.ok) throw new Error("Run the latest SQL in Supabase first (reminder tables).");
  const today = subs.dhakaToday(), todo = d.filter((r) => autoDue(r) && !autoHandled(r) && !(s.m[r.key] && s.m[r.key].bell) && !(payBy(laterOf(s.m, r)) >= today));   // not for customers who promised to pay later   // the bell is for 3 days before, today and yesterday; older expiries are handled by hand
  if (!todo.length) return { ok: true, sent: 0 };
  const now = new Date().toISOString();
  try { await db.rest("POST", "reminder_log?on_conflict=key,channel", todo.map((r) => ({ key: r.key, channel: "bell", email: r.email, end_date: r.end, stage: stageTag(r), services: r.services, price: r.price > 0 ? r.price : null, sent_at: now })), "resolution=merge-duplicates"); }
  catch (e) { throw new Error(String(e.message || "Could not save.").slice(0, 160)); }
  return { ok: true, sent: todo.length };
}

async function emailOne(req, key) {
  const d = await due(), r = d.find((x) => x.key === key);
  if (!r) throw new Error("That reminder is no longer due.");
  if (!process.env.RESEND_API_KEY) throw new Error("Email is not set up (RESEND_API_KEY).");
  await sendEmailRow(req, r, await templates());
  await mark(key, "email", true, d);
  return { ok: true };
}

async function sendEmailRow(req, r, t) {
  const mail = require("./_mail"), key = r.key, msg = fill(tplOf(t, r), r), S = mail.site(req), first = (r.name || "").split(/\s+/)[0];
  const paras = msg.split(/\n{2,}/).map((p) => mail.esc(p).replace(/\n/g, "<br>"));
  const title = r.stage === "dm1" ? "Your plan has ended" : r.stage === "d0" ? "Your plan ends today" : r.stage === "d1" ? "Your plan ends tomorrow" : r.days > 1 ? "Your plan ends in " + r.days + " days" : "Your plan ends soon";
  const ttl = r.canAuto ? "Turn on auto-renew to stay covered" : title;
  const html = mail.layout({ req, preheader: r.canAuto ? "Your balance already covers the renewal. Turn on auto-renew in My account." : "Renew " + r.services + " to keep your access.", eyebrow: r.canAuto ? "Auto-renew" : "Renewal", title: first ? mail.esc(first) + ", " + ttl.charAt(0).toLowerCase() + ttl.slice(1) : ttl, intro: paras.join("<br><br>"), body: "", cta: [S + "/account/", r.canAuto ? "Turn on auto-renew" : "Open my account"] });
  await mail.send({ to: r.email, subject: (r.canAuto ? "Turn on auto-renew" : title) + ": " + r.services, html, text: msg, idem: "remind-" + key.replace(/[^a-z0-9]/gi, "-") });
}

/* Payment-due reminders (pay later): a bell notice and one email per customer at 2 days before, on the day, and once when it is overdue.
   Each row + stage is sent once (the log remembers it). Never touches the renewal reminders. */
const PD_STAGES = { p2: "Payment due soon", p0: "Payment due today", pm1: "Payment overdue" };
const pdStage = (days) => (days == null ? null : days <= -1 ? "pm1" : days === 0 ? "p0" : days <= 2 ? "p2" : null);
async function dueAuto(req, today) {
  const out = { bell: 0, email: 0, failed: 0 };
  let rows = []; try { rows = (await payDue(today)).filter((x) => pdStage(x.days) && x.email); } catch (e) { return out; }
  if (!rows.length) return out;
  let logs = []; try { logs = (await db.rest("GET", "reminder_log?key=like.pd:*&select=key,channel&limit=5000")) || []; } catch (e) { return out; }
  const sent = new Set(logs.map((l) => l.channel + "|" + l.key)), now = new Date().toISOString();
  const keyOf = (x) => "pd:" + x.id + ":" + pdStage(x.days);
  const bell = rows.filter((x) => !sent.has("bell|" + keyOf(x)));
  if (bell.length) {
    try { await db.rest("POST", "reminder_log?on_conflict=key,channel", bell.map((x) => ({ key: keyOf(x), channel: "bell", email: x.email, end_date: x.due, stage: "pd-" + pdStage(x.days), services: x.service, price: x.price > 0 ? x.price : null, sent_at: now })), "resolution=merge-duplicates"); out.bell = bell.length; }
    catch (e) { out.failed++; console.error("due bell failed", e && e.message); }
  }
  if (process.env.RESEND_API_KEY) {
    const by = {};
    rows.filter((x) => !sent.has("email|" + keyOf(x))).forEach((x) => { (by[x.email + "|" + pdStage(x.days)] = by[x.email + "|" + pdStage(x.days)] || []).push(x); });
    for (const g of Object.values(by).slice(0, 40)) {
      try {
        const mail = require("./_mail"), st = pdStage(g[0].days), m = mail.payDueReminder(req, { email: g[0].email, name: g[0].name, stage: st, items: g.map((x) => ({ service: x.service, plan: x.plan, amount: x.price, by: x.due })) });
        await mail.send({ to: g[0].email, subject: m.subject, html: m.html, text: m.text, idem: "pd-" + g.map((x) => x.id).join("-") + "-" + st });
        await db.rest("POST", "reminder_log?on_conflict=key,channel", g.map((x) => ({ key: keyOf(x), channel: "email", email: x.email, end_date: x.due, stage: "pd-" + st, services: x.service, price: x.price > 0 ? x.price : null, sent_at: now })), "resolution=merge-duplicates");
        out.email += g.length;
      } catch (e) { out.failed++; console.error("due email failed", g[0].email, e && e.message); }
    }
  }
  return out;
}

/* Automatic run (daily cron, or "Send now" in the admin): bell + email for everyone due 3 days before, today and yesterday.
   Each channel is sent once per customer + expiry (the log remembers it); customers who promised to pay later are skipped. */
async function runAuto(req) {
  const today = subs.dhakaToday(), [d, s, t] = await Promise.all([due(), sentMap(subs.dhakaToday()), templates()]);
  if (!s.ok) throw new Error("Run the latest SQL in Supabase first (reminder tables).");
  const live = d.filter((r) => autoDue(r) && !autoHandled(r) && !(payBy(laterOf(s.m, r)) >= today)), out = { bell: 0, email: 0, failed: 0 };
  const bell = live.filter((r) => !(s.m[r.key] && s.m[r.key].bell)), now = new Date().toISOString();
  if (bell.length) {
    try { await db.rest("POST", "reminder_log?on_conflict=key,channel", bell.map((r) => ({ key: r.key, channel: "bell", email: r.email, end_date: r.end, stage: stageTag(r), services: r.services, price: r.price > 0 ? r.price : null, sent_at: now })), "resolution=merge-duplicates"); out.bell = bell.length; }
    catch (e) { out.failed++; console.error("auto bell failed", e && e.message); }
  }
  if (process.env.RESEND_API_KEY) {
    for (const r of live.filter((x) => !(s.m[x.key] && s.m[x.key].email)).slice(0, 60)) {
      try { await sendEmailRow(req, r, t); await mark(r.key, "email", true, d); out.email++; }
      catch (e) { out.failed++; console.error("auto reminder email failed", r.email, e && e.message); }
    }
  }
  try { const pd = await dueAuto(req, today); out.dueBell = pd.bell; out.dueEmail = pd.email; out.failed += pd.failed; if (pd.bell || pd.email) await require("./_activity").log("Payment due reminders", { detail: pd.bell + " bell, " + pd.email + " email" + (pd.failed ? ", " + pd.failed + " failed" : "") }); } catch (e) { console.error("due reminders skipped", e && e.message); }
  if (out.bell || out.email) await require("./_activity").log("Auto reminders", { detail: out.bell + " bell, " + out.email + " email" + (out.failed ? ", " + out.failed + " failed" : "") });
  return Object.assign({ ok: true }, out);
}

/* Bell notices for one customer (shown in My account): sent reminders for plans that have not been renewed since. */
async function bellFor(email, rows, today) {
  let logs = [];
  try { logs = (await db.rest("GET", `reminder_log?email=eq.${db.q(norm(email))}&channel=eq.bell&end_date=gte.${addDays(today, -9)}&select=key,stage,services,end_date,price,sent_at&order=sent_at.desc&limit=10`)) || []; } catch (e) { return []; }
  const out = [];
  logs.forEach((l) => {
    if (/^pd-/.test(l.stage)) {   // payment due (pay later): shown while that subscription is still unpaid
      const st = l.stage.slice(3), hit = rows.find((r) => r.unpaid && r.service === l.services);
      if (hit && PD_STAGES[st]) { const amt = Number(hit.due_amount) > 0 ? Number(hit.due_amount) : Number(hit.price) || 0; out.push({ id: "rm" + l.key, kind: "important", at: l.sent_at, link: hit.id, title: PD_STAGES[st] + ": " + l.services, message: (amt > 0 ? "\u09f3" + Math.round(amt).toLocaleString("en-US") + " " : "") + "to pay" + (hit.pay_due ? " by " + hit.pay_due : "") + ". Open Payment due on My account to pay online, from your balance or manually." }); }
      return;
    }
    const names = String(l.services || "").split(" + ").filter(Boolean);
    const renewed = names.length && names.every((n) => rows.some((r) => r.service === n && r.end_date > l.end_date));
    const bal = /b$/.test(l.stage), st0 = l.stage.replace(/b$/, "");
    if (renewed || !STAGES[st0]) return;
    const hit = rows.find((r) => names.indexOf(r.service) > -1 && r.end_date === l.end_date);
    const when = st0 === "d7" ? "ends within a week" : st0 === "d3" ? "ends in a few days" : st0 === "d1" ? "ends tomorrow" : st0 === "d0" ? "ends today" : "has ended";
    out.push({
      id: "rm" + l.key, kind: "important", at: l.sent_at, link: hit ? hit.id : null,
      title: "Your " + l.services + " " + when,
      message: bal ? "Your balance already covers the renewal. Turn on auto-renew in My account \u2192 Balance and it renews by itself." + (l.price > 0 ? " Renewal price: \u09f3" + Number(Math.round(l.price)).toLocaleString("en-US") + "." : "") : (st0 === "dm1" ? "Renew now to keep your account active." : "Renew to keep your access without a break.") + (l.price > 0 ? " Renewal price: ৳" + Number(Math.round(l.price)).toLocaleString("en-US") + "." : "") + (!bal && st0 !== "dm1" && l.price > 0 ? " Renew on time and get cashback rewards." : ""),
    });
  });
  return out;
}

module.exports = { list, saveTemplate, mark, bellAll, emailOne, runAuto, bellFor, dueAuto, DEFAULTS, STAGES };
