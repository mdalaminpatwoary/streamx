/* Send balance as a gift: one customer gives store credit to another StreamX customer.
   POST /api/account?a=sendbal {to, amount, note?, preview?}  (signed in). preview:true only checks the recipient and returns who it is (name + masked email).
   Safe by design: whole taka ৳20 to ৳5,000, at most 5 gifts a day, the recipient must already have a StreamX account, the sender's balance is taken first
   and returned if crediting fails, and both people get an email. A gift is final (StreamX can reverse it in Admin → Balance if needed). */
const crypto = require("crypto");
const db = require("./_db");
const wallet = require("./_wallet");
const { normEmail } = require("./_subs");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN = 20, MAX = 5000, PER_DAY = 5;
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mask = (e) => { const [l, d] = String(e).split("@"); return (l.slice(0, 1) || "?") + "•••@" + d; };
const short = (e) => { const l = String(e).split("@")[0]; return l ? l.charAt(0).toUpperCase() + l.slice(1) : "A friend"; };

async function nameOf(email) {
  try { const p = ((await db.rest("GET", `profiles?email=eq.${db.q(email)}&select=name&limit=1`)) || [])[0]; if (p && p.name) return String(p.name).trim().split(/\s+/)[0]; } catch (e) { /* no profile */ }
  try { const s = ((await db.rest("GET", `subscriptions?email=eq.${db.q(email)}&select=name&order=id.desc&limit=1`)) || [])[0]; if (s && s.name) return String(s.name).trim().split(/\s+/)[0]; } catch (e) { /* none */ }
  return short(email);
}
async function exists(email) {
  for (const q of [`profiles?email=eq.${db.q(email)}&select=email&limit=1`, `subscriptions?email=eq.${db.q(email)}&select=email&limit=1`, `wallet_ledger?email=eq.${db.q(email)}&select=email&limit=1`]) {
    try { if ((await db.rest("GET", q) || []).length) return true; } catch (e) { /* table missing: try the next */ }
  }
  return false;
}
async function mailTo(req, to, subject, title, intro, idem) {
  if (!process.env.RESEND_API_KEY || !to) return;
  try {
    const mail = require("./_mail"), S = mail.site(req);
    await mail.send({ to, subject, html: mail.layout({ req, preheader: title, eyebrow: "Balance gift", title, intro, body: "", cta: [S + "/account/#balance", "Open my balance"] }), text: title + "\n" + intro.replace(/<[^>]+>/g, "") + "\n" + S + "/account/#balance", idem });
  } catch (e) { console.error("gift email failed", e && e.message); }
}

async function handle(me, body, req) {
  const th = require("./_throttle");
  const to = normEmail(body.to || ""), amt = Math.floor(Number(body.amount)), note = String(body.note || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 80);
  if (!EMAIL.test(to)) return { status: 400, error: "Enter their email address." };
  if (to === me) return { status: 400, error: "You can't send a gift to yourself." };
  if (!(amt >= MIN && amt <= MAX)) return { status: 400, error: "Enter a whole amount between ৳" + MIN + " and ৳" + MAX.toLocaleString("en-US") + "." };
  if (body.preview) {
    const w = await th.hit("giftlook:" + me, 20, 3600000); if (w) return { status: 429, error: "Too many lookups. Please try again later." };
    if (!(await exists(to))) return { status: 404, error: "We couldn't find a StreamX account with that email. They need to sign in to StreamX once first." };
    return { ok: true, to: { name: await nameOf(to), email: mask(to) }, amount: amt };
  }
  const w2 = await th.hit("gift:" + me, PER_DAY, 86400000); if (w2) return { status: 429, error: "You can send up to " + PER_DAY + " gifts a day. Please try again tomorrow." };
  if (!(await exists(to))) return { status: 404, error: "We couldn't find a StreamX account with that email." };
  const ref = "g" + Date.now().toString(36) + crypto.randomBytes(4).toString("hex"), mine = await nameOf(me), theirs = await nameOf(to);
  const out = await wallet.post(me, -amt, "gift-out", ref, ("Gift to " + theirs + " (" + mask(to) + ")").slice(0, 160));
  if (!out.ok) return { status: 402, error: "Your balance is ৳" + Number(out.balance || 0).toLocaleString("en-US") + ", which is not enough for this gift." };
  let inn;
  try { inn = await wallet.post(to, amt, "gift-in", ref, ("Gift from " + mine + (note ? ": " + note : "")).slice(0, 160)); } catch (e) { inn = null; }
  if (!inn || !inn.ok) {
    try { await wallet.post(me, amt, "refund", "gift-" + ref, "Gift could not be sent"); } catch (e) { console.error("gift refund failed", e && e.message); }
    return { status: 424, error: "The gift could not be sent. Nothing was taken from your balance." };
  }
  try { await require("./_activity").log("Balance gift", { email: me, name: mine, service: "Balance", detail: "\u09f3" + amt + " sent to " + to + " \u00b7 ref " + ref }); } catch (e) { /* optional */ }
  await mailTo(req, to, mine + " sent you ৳" + amt + " of StreamX balance", "You received a gift", "<b>" + esc(mine) + "</b> (" + esc(me) + ") sent you <b>৳" + amt + "</b> of StreamX balance." + (note ? " They wrote: &ldquo;" + esc(note) + "&rdquo;" : "") + " Use it at checkout, or to renew your plans.", "gift-in-" + ref);
  await mailTo(req, me, "Your gift of ৳" + amt + " was sent", "Gift sent", "You sent <b>৳" + amt + "</b> to " + esc(theirs) + " (" + esc(mask(to)) + "). Your balance is now ৳" + Number(out.balance).toLocaleString("en-US") + ".", "gift-out-" + ref);
  return { ok: true, balance: out.balance, to: { name: theirs, email: mask(to) }, amount: amt };
}
module.exports = { handle };
