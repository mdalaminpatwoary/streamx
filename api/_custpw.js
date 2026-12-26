/* Optional password sign-in for customers. The email code, passkey, Google and Microsoft sign-in keep working; a password is one more way in.
   Only a salted scrypt hash is stored (table customer_passwords), never the password itself.
   Routes (called from api/account.js as ?a=pw-...):
     pw-login  POST {email,password}   -> checks the password and returns a normal session
     pw-state  GET  (signed in)        -> {set, updated} whether this customer has a password
     pw-set    POST (signed in) {password} -> sets or changes the password and emails a security notice
     pw-del    POST (signed in)        -> removes the password
   Brute force: 10 tries per email and 30 per connection in 15 minutes. A forgotten password is recovered by signing in with an email code and setting a new one. */
const crypto = require("crypto");
const db = require("./_db");
const { sign, verify, bearer } = require("./_auth");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normEmail = (e) => String(e || "").trim().toLowerCase();
const COMMON = new Set(["12345678", "123456789", "1234567890", "11111111", "00000000", "password", "password1", "password123", "qwertyui", "qwerty123", "iloveyou", "abcd1234", "streamx123", "streamx1234", "01234567", "bangladesh"]);

const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(String(pw).normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
async function hash(pw) { const salt = crypto.randomBytes(16); return "s1$" + salt.toString("base64url") + "$" + (await scrypt(pw, salt)).toString("base64url"); }
async function check(pw, stored) {
  try {
    const [v, s, h] = String(stored || "").split("$");
    if (v !== "s1" || !s || !h) return false;
    const want = Buffer.from(h, "base64url"), got = await scrypt(pw, Buffer.from(s, "base64url"));
    return want.length === got.length && crypto.timingSafeEqual(want, got);
  } catch (e) { return false; }
}
let dummy = null;   // an unknown email costs the same time as a wrong password, so the answer does not reveal which emails have accounts
const dummyCheck = async (pw) => { dummy = dummy || hash("not-a-real-password"); await check(pw, await dummy); };

/* Returns "" when the password is acceptable, otherwise the reason to show. */
function weak(pw, email) {
  const p = String(pw || "");
  if (p.length < 8) return "Your password needs at least 8 characters.";
  if (p.length > 128) return "That password is too long (128 characters at most).";
  const l = p.toLowerCase(), local = String(email || "").split("@")[0].toLowerCase();
  if (COMMON.has(l) || /^(.)\1+$/.test(p) || l === String(email || "").toLowerCase() || (local.length >= 5 && l === local)) return "That password is too easy to guess. Please choose a different one.";
  return "";
}

async function handle(a, req, res, body, logLogin) {
  const th = require("./_throttle"), ip = th.ipOf(req);
  if (a === "pw-login" && req.method === "POST") {
    const email = normEmail(body.email), pw = String(body.password || "");
    if (!EMAIL.test(email) || !pw) return res.status(400).json({ error: "Enter your email and password." });
    const slow = (await th.hit("pwi:" + ip, 30, 900000)) || (await th.hit("pwe:" + email, 10, 900000));
    if (slow) { res.setHeader("Retry-After", String(slow)); return res.status(429).json({ error: "Too many tries. Please wait " + Math.max(1, Math.ceil(slow / 60)) + " minute(s), or sign in with an email code instead." }); }
    let row = null;
    try { row = ((await db.rest("GET", `customer_passwords?email=eq.${db.q(email)}&select=pw_hash`)) || [])[0] || null; }
    catch (e) { console.error("password login", e && e.message); return res.status(424).json({ error: "Password sign-in is not available right now. Please use an email code." }); }
    const ok = row ? await check(pw, row.pw_hash) : (await dummyCheck(pw), false);
    if (!ok) return res.status(401).json({ error: "That email or password is not right. You can also sign in with an email code." });
    await th.clear("pwe:" + email);
    await logLogin(email, "password");
    return res.status(200).json({ session: sign({ t: "sess", e: email, n: "", pic: "", pv: "", exp: Date.now() + 30 * 86400000 }), email });
  }

  const o = verify(bearer(req), "sess");
  if (!o) return res.status(401).json({ error: "Please sign in again." });
  const email = normEmail(o.e);
  if (a === "pw-state" && req.method === "GET") {
    try { const r = ((await db.rest("GET", `customer_passwords?email=eq.${db.q(email)}&select=updated_at`)) || [])[0]; return res.status(200).json({ available: true, set: !!r, updated: r ? r.updated_at : null }); }
    catch (e) { return res.status(200).json({ available: false, set: false }); }   // table not created yet: the page hides the option
  }
  if (a === "pw-set" && req.method === "POST") {
    const pw = String(body.password || ""), why = weak(pw, email);
    if (why) return res.status(400).json({ error: why });
    const wait = await th.hit("pws:" + email, 10, 3600000);
    if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many changes. Please try again in a while." }); }
    let had = false;
    try { had = !!((await db.rest("GET", `customer_passwords?email=eq.${db.q(email)}&select=email`)) || [])[0]; } catch (e) { /* treated as new */ }
    try { await db.rest("POST", "customer_passwords?on_conflict=email", [{ email, pw_hash: await hash(pw), updated_at: new Date().toISOString() }], "resolution=merge-duplicates,return=minimal"); }
    catch (e) { console.error("password save", e && e.message); return res.status(424).json({ error: "Could not save your password. Please try again." }); }
    try { const mail = require("./_mail"), m = mail.passwordChanged(req, { email, what: had ? "changed" : "set" }); await mail.send({ to: email, subject: m.subject, html: m.html, text: m.text }); } catch (e) { console.error("password notice", e && e.message); }
    return res.status(200).json({ ok: true, set: true });
  }
  if (a === "pw-del" && req.method === "POST") {
    try { await db.rest("DELETE", `customer_passwords?email=eq.${db.q(email)}`); } catch (e) { return res.status(424).json({ error: "Could not remove your password. Please try again." }); }
    try { const mail = require("./_mail"), m = mail.passwordChanged(req, { email, what: "removed" }); await mail.send({ to: email, subject: m.subject, html: m.html, text: m.text }); } catch (e) { /* notice is best effort */ }
    return res.status(200).json({ ok: true, set: false });
  }
  return res.status(404).json({ error: "Not found" });
}
module.exports = { handle, hash, check, weak };
