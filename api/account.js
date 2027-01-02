/* Customer account API (email code, passkey, Google/Microsoft, and an optional password).
   POST /api/account?a=login    {email}  -> emails a sign-in link to any valid email, so first-time visitors can create an account (rate limited to one per minute per email)
   POST /api/account?a=code     {email,code} -> exchanges the 6-digit emailed code for a session token (5 tries, 10 minutes, single use)
   POST /api/account?a=session  {token}  -> exchanges the link token for a 30-day session token
   GET  /api/account?a=me                -> the signed-in customer's subscriptions   (Authorization: Bearer <session>)
   GET  /api/account?a=list              -> the customer's wishlist and watched titles
   POST /api/account?a=list {k,id,s,t,p,y,v} -> sets one title's status: s = "wish" | "watched" | "" (remove)
   GET  /api/account?a=wallet            -> the customer's balance, recent history and manual top-up requests
   POST /api/account?a=autorenew {id,on} -> turns auto-renew from balance on/off for one subscription (on needs the balance to cover the renewal price)
   POST /api/account?a=topup {amount,method,trx,from} -> a manual top-up request ("I paid you"); it waits for approval in Admin, no balance is added yet
   GET  /api/account?a=gview&c=CODE      -> public preview of a gift link (no emails)
   POST /api/account?a=gclaim {c}        -> signed in: claims the gift into this account
   GET  /api/account?a=gmine             -> signed in: gifts this customer bought, with their codes
   POST /api/account?a=profile {name,picture} -> saves the customer's display name and profile photo (picture: small image data URL, or "" to remove) */
const crypto = require("crypto");
const db = require("./_db");
const { secret, sign, verify, bearer } = require("./_auth");
const { dhakaToday, normEmail } = require("./_subs");
const cred = require("./_cred");
const access = require("./_access");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const hashCode = (email, code) => crypto.createHmac("sha256", secret()).update("otp:" + email + ":" + code).digest("hex");
const MAX_TRIES = 5;

async function sendLink(req, email, link, code) {
  const mail = require("./_mail"), m = mail.signIn(req, link, code);
  await mail.send({ to: email, subject: m.subject, html: m.html, text: m.text });
}

// One row per successful sign-in (email, method, time). Best effort: a missing table never blocks signing in.
async function logLogin(email, method, name) {
  const row = { email: normEmail(email), method: String(method).slice(0, 20) };
  const nm = String(name || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);
  try { await db.rest("POST", "login_events", [nm ? { ...row, name: nm } : row], "return=minimal"); }
  catch (e) { // the name column may not exist yet: log without it
    try { await db.rest("POST", "login_events", [row], "return=minimal"); } catch (e2) { console.error("login not logged", e2 && e2.message); }
  }
}

// Mobile number: Bangladesh numbers are saved as 01XXXXXXXXX; other countries as +<digits> (8 to 15 digits).
const { cleanPhone } = require("./_phone");


const USDT_BDT = 120; /* 1 USDT = 120 BDT */
/* A renewal is its own record that starts the day the earlier one ends. The customer sees one plan (the latest period), so the old period is never counted or listed as a second plan (same rule as the admin). */
function collapseRenewed(all) {
  const d10 = (v) => String(v || "").slice(0, 10);
  return all.filter((r) => !all.some((o) => o !== r && o.service === r.service && d10(o.start_date) && d10(o.start_date) === d10(r.end_date) && d10(o.end_date) > d10(r.end_date)));
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const a = String((req.query && req.query.a) || "");
  try {
    if (!db.enabled() || !secret()) return res.status(503).json({ error: "Accounts are not available yet." });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

    if (a.indexOf("rw-") === 0) { const o = verify(bearer(req), "sess"); if (!o) return res.status(401).json({ error: "Please sign in again." }); return require("./_rewards").handle(a, res, body, normEmail(o.e)); }   // rewards: review links, referral code
    // Gifts: gview (public preview of a gift link), gclaim (signed in: adds the gift to this account), gmine (signed in: gifts this customer bought)
    if (a === "gview" || a === "gclaim" || a === "gmine") {
      const G = require("./_gift");
      try {
        if (a === "gview") {
          const th = require("./_throttle"), wait = await th.hit("gview:" + th.ipOf(req), 60, 600000);
          if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many tries. Please wait a few minutes." }); }
          const g = await G.view(String(req.query.c || "").toUpperCase());
          return g ? res.status(200).json({ gift: g }) : res.status(404).json({ error: "This gift link isn't valid." });
        }
        const o = verify(bearer(req), "sess");
        if (!o) return res.status(401).json({ error: "Please sign in again." });
        if (a === "gmine") return res.status(200).json({ gifts: await G.mine(normEmail(o.e)) });
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
        const th = require("./_throttle"), wait = await th.hit("gclaim:" + th.ipOf(req), 20, 3600000);
        if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many tries. Please wait a few minutes." }); }
        const code = String(body.c || "").toUpperCase();
        if (!G.CODE.test(code)) return res.status(404).json({ error: "This gift link isn't valid." });
        const r = await G.claim(code, normEmail(o.e), String(body.name || ""));
        return res.status(200).json({ ok: true, service: r.service, plan: r.plan, delivered: !!r.delivered });
      } catch (e) {
        if (e && e.status) return res.status(e.status).json({ error: e.message });
        console.error("gift error", e && e.message);
        return res.status(500).json({ error: "Something went wrong. Please try again." });
      }
    }
    if (a.indexOf("pw-") === 0) return require("./_custpw").handle(a, req, res, body, logLogin);   // optional password sign-in
    if (a.indexOf("pk-") === 0) return require("./_custpasskey").handle(a, req, res, body, logLogin);   // fingerprint / Face ID sign-in
    if ((a === "login" || a === "code" || a === "topup") && req.method === "POST") {
      const th = require("./_throttle"), ip = th.ipOf(req);
      const wait = a === "login" ? await th.hit("login:" + ip, 15, 3600000) : a === "code" ? await th.hit("code:" + ip, 40, 900000) : await th.hit("topup:" + ip, 20, 3600000);
      if (wait) { res.setHeader("Retry-After", String(wait)); return res.status(429).json({ error: "Too many tries from your connection. Please wait " + Math.ceil(wait / 60) + " minute(s) and try again." }); }
    }
    if (a === "login" && req.method === "POST") {
      const email = normEmail(body.email);
      if (!EMAIL.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });
      {
        const last = await db.rest("GET", `login_links?email=eq.${db.q(email)}&select=sent_at`);
        const ago = last && last[0] ? Date.now() - Date.parse(last[0].sent_at) : Infinity;
        if (ago < 60000) return res.status(200).json({ ok: true, wait: Math.max(1, Math.ceil((60000 - ago) / 1000)) });   // a code went out a moment ago: tell the page how long to wait
        {
          await db.rest("POST", "login_links?on_conflict=email", [{ email, sent_at: new Date().toISOString() }], "resolution=merge-duplicates");
          const site = (process.env.SITE_URL || "https://" + (req.headers["x-forwarded-host"] || req.headers.host)).replace(/\/$/, "");
          // 6-digit one-time code, stored only as a keyed hash. If the login_codes table is not set up yet, the email still carries the link.
          let code = "";
          try {
            code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
            await db.rest("POST", "login_codes?on_conflict=email", [{ email, code_hash: hashCode(email, code), expires_at: new Date(Date.now() + 10 * 60000).toISOString(), tries: 0, sent_at: new Date().toISOString() }], "resolution=merge-duplicates");
          } catch (e) { code = ""; console.error("login code", e && e.message); }
          await sendLink(req, email, `${site}/account/#t=${sign({ t: "link", e: email, exp: Date.now() + 20 * 60000 })}`, code);
        }
      }
      return res.status(200).json({ ok: true });
    }
    if (a === "code" && req.method === "POST") {
      const email = normEmail(body.email), code = String(body.code || "").replace(/\D/g, "");
      if (!EMAIL.test(email) || code.length !== 6) return res.status(400).json({ error: "Enter the 6-digit code from your email." });
      const bad = () => res.status(401).json({ error: "That code is not right or has expired. Check the latest email, or request a new code." });
      const rows = await db.rest("GET", `login_codes?email=eq.${db.q(email)}&select=code_hash,expires_at,tries`);
      const row = rows && rows[0];
      if (!row || Date.parse(row.expires_at) < Date.now()) return bad();
      if (row.tries >= MAX_TRIES) return res.status(429).json({ error: "Too many wrong attempts. Please request a new code." });
      // Count the attempt first, so parallel guesses cannot beat the limit.
      await db.rest("PATCH", `login_codes?email=eq.${db.q(email)}`, { tries: row.tries + 1 });
      const want = Buffer.from(row.code_hash), got = Buffer.from(hashCode(email, code));
      if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return bad();
      await db.rest("DELETE", `login_codes?email=eq.${db.q(email)}`);
      await logLogin(email, "email-code");
      return res.status(200).json({ session: sign({ t: "sess", e: email, n: "", pic: "", pv: "", exp: Date.now() + 30 * 86400000 }), email });
    }
    if (a === "session" && req.method === "POST") {
      const o = verify(body.token, "link");
      if (!o) return res.status(401).json({ error: "This link has expired. Please request a new one." });
      await logLogin(o.e, o.pv || "email-link", o.n);
      return res.status(200).json({ session: sign({ t: "sess", e: o.e, n: o.n || "", pic: o.pic || "", pv: o.pv || "", exp: Date.now() + 30 * 86400000 }), email: o.e });
    }
    if (a === "sendbal" && req.method === "POST") { // send balance as a gift to another customer (see _sendbal.js)
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      let r; try { r = await require("./_sendbal").handle(normEmail(o.e), body, req); } catch (e) { console.error("sendbal", e && e.message); return res.status(424).json({ error: "Balance gifts are not available right now." }); }
      if (r && r.error) return res.status(r.status || 400).json({ error: r.error });
      return res.status(200).json(r);
    }
    if (a === "fam" && req.method === "POST") { // family links: invite / accept / remove (see _family.js)
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      const F = require("./_family"), me = normEmail(o.e);
      let r; try { r = await F.handle(me, body, req); } catch (e) { console.error("family op", e && e.message); return res.status(424).json({ error: "Family is not available right now." }); }
      if (r && r.error) return res.status(r.status || 400).json({ error: r.error });
      return res.status(200).json({ ok: true, family: await F.overview(me) });
    }
    if (a === "hide" && req.method === "POST") { // the member hides (or shows again) a plan from their family payers; the owner's own list always shows everything
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      const key = String(body.key || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 90);
      if (!key) return res.status(400).json({ error: "Nothing to hide." });
      const em = normEmail(o.e);
      let cur = [];
      try { const r0 = ((await db.rest("GET", `profiles?email=eq.${db.q(em)}&select=hidden_plans&limit=1`)) || [])[0]; cur = JSON.parse((r0 && r0.hidden_plans) || "[]"); if (!Array.isArray(cur)) cur = []; }
      catch (e) { return res.status(424).json({ error: "Saved on this device only.", local: true }); }
      cur = cur.filter((k) => k !== key); if (body.hide !== false) cur.push(key);
      cur = cur.slice(-40);
      try { await db.rest("POST", "profiles?on_conflict=email", [{ email: em, hidden_plans: JSON.stringify(cur), updated_at: new Date().toISOString() }], "resolution=merge-duplicates,return=minimal"); }
      catch (e) { return res.status(424).json({ error: "Saved on this device only.", local: true }); }
      return res.status(200).json({ ok: true, hidden: cur });
    }
    if (a === "seen" && req.method === "POST") { // the customer has read the "your login details changed" notice
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      const ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => parseInt(x, 10)).filter((x) => x > 0).slice(0, 50);
      if (ids.length) { try { await db.rest("PATCH", `subscriptions?email=eq.${db.q(o.e)}&id=in.(${ids.join(",")})`, { acct_seen_at: new Date().toISOString() }); } catch (e) { console.error("seen not saved", e && e.message); } }
      return res.status(200).json({ ok: true });
    }
    if (a === "profile" && req.method === "POST") {
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      const name = String(body.name || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (name && name.length < 2) return res.status(400).json({ error: "Your name needs at least 2 letters." });
      const phone = String(body.phone || "").trim() ? cleanPhone(body.phone) : ""; // the mobile number is optional
      if (String(body.phone || "").trim() && !phone) return res.status(400).json({ error: "That mobile number does not look right. Check the country and the digits." });
      const row = { email: normEmail(o.e), name: name || null, phone: phone || null, updated_at: new Date().toISOString() };
      const waGiven = body.wa_name !== undefined, wa = String(body.wa_name || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (waGiven) row.wa_name = wa || null;   // the customer's own WhatsApp username replaces the one on file
      // Optional gender and birth date (own columns: if they are not added yet, the rest still saves)
      const gdGiven = body.gender !== undefined || body.birth_date !== undefined;
      if (body.gender !== undefined) { const g = String(body.gender || "").toLowerCase(); if (g && !["male", "female", "other"].includes(g)) return res.status(400).json({ error: "Please choose a gender from the list." }); row.gender = g || null; }
      if (body.birth_date !== undefined) {
        const bd = String(body.birth_date || "").trim();
        if (bd) { const t = Date.parse(bd + "T00:00:00Z"); if (!/^\d{4}-\d{2}-\d{2}$/.test(bd) || isNaN(t) || new Date(t).toISOString().slice(0, 10) !== bd || bd < "1920-01-01" || bd > dhakaToday()) return res.status(400).json({ error: "Please check your birth date." }); }
        row.birth_date = bd || null;
      }
      if (body.picture !== undefined) {
        const pic = String(body.picture || "");
        if (pic && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(pic)) return res.status(400).json({ error: "That image could not be used. Please choose a JPG or PNG photo." });
        if (pic.length > 60000) return res.status(400).json({ error: "That photo is too large. Please choose a smaller one." });
        row.picture = pic;
      }
      let waWarn = "", prevWa = "";
      if (waGiven) { try { prevWa = (((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=wa_name&limit=1`)) || [])[0] || {}).wa_name || ""; } catch (e) { prevWa = ""; } }
      try { await db.rest("POST", "profiles?on_conflict=email", [row], "resolution=merge-duplicates,return=minimal"); }
      catch (e) {
        if (!waGiven && !gdGiven) { console.error("profile not saved", e && e.message); return res.status(424).json({ error: "Profile editing is not available yet. Please try again later." }); }
        delete row.wa_name; delete row.gender; delete row.birth_date; waWarn = "wa";   // a newer column is not added yet: save the rest
        try { await db.rest("POST", "profiles?on_conflict=email", [row], "resolution=merge-duplicates,return=minimal"); }
        catch (e2) { console.error("profile not saved", e2 && e2.message); return res.status(424).json({ error: "Profile editing is not available yet. Please try again later." }); }
      }
      // Re-sync the sheet rows only when the WhatsApp name really changed, all at once and never longer than 6 s (one slow Google call must not hold up the save)
      if (waGiven && !waWarn && wa !== prevWa) {
        try {
          const sh = require("./_sheet"), ids = ((await db.rest("GET", `subscriptions?email=eq.${db.q(normEmail(o.e))}&select=id&order=id.desc&limit=30`)) || []).map((x) => x.id);
          await Promise.race([Promise.all(ids.map((id) => sh.syncSub(id).catch(() => {}))), new Promise((r) => setTimeout(r, 6000))]);
        } catch (e) { /* sheet sync is best effort */ }
      }
      // Chat channels (own columns, saved on their own so the rest of the profile never depends on them)
      let chatOut;
      if (body.fb_name !== undefined || body.ig_name !== undefined || body.chat_pref !== undefined) {
        const h = (v) => String(v || "").trim().replace(/^https?:\/\//i, "").replace(/^(www\.|m\.|web\.)?(facebook\.com|fb\.com|fb\.me|m\.me|instagram\.com|ig\.me)\//i, "").replace(/^(profile\.php\?id=)/i, "").replace(/^m\//, "").replace(/[?#/].*$/, "").replace(/^@+/, "").trim();
        const nm = (v) => { const t = h(v); return t ? t.replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) : ""; };
        const fb = nm(body.fb_name), ig = nm(body.ig_name), pref = String(body.chat_pref || "").toLowerCase();
        if (fb && fb.length < 2) return res.status(400).json({ error: "Enter your Facebook name or username." });
        if (ig && ig.length < 2) return res.status(400).json({ error: "Enter your Instagram name or username." });
        if (pref && !["whatsapp", "messenger", "instagram"].includes(pref)) return res.status(400).json({ error: "Please choose a chat channel from the list." });
        if (pref === "messenger" && !fb) return res.status(400).json({ error: "Add your Facebook name or username to choose Messenger." });
        if (pref === "instagram" && !ig) return res.status(400).json({ error: "Add your Instagram name or username to choose Instagram." });
        try { await db.rest("POST", "profiles?on_conflict=email", [{ email: normEmail(o.e), fb_name: fb || null, ig_name: ig || null, chat_pref: pref || null, updated_at: new Date().toISOString() }], "resolution=merge-duplicates,return=minimal"); chatOut = { fb, ig, pref }; }
        catch (e) { console.error("chat channels not saved", e && e.message); return res.status(424).json({ error: "Chat channels are not available yet. Please try again later." }); }
      }
      return res.status(200).json({ ok: true, chat: chatOut, profile: { name, phone, wa_name: waGiven && !waWarn ? wa : undefined, gender: row.gender, birth_date: row.birth_date, picture: row.picture !== undefined ? row.picture : undefined } });
    }
    if (a === "list") {
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in to use your lists." });
      const email = normEmail(o.e);
      if (req.method === "GET") {
        try {
          const rows = await db.rest("GET", `watchlist?email=eq.${db.q(email)}&select=kind,tmdb_id,status,title,poster,year,rating,added_at&order=added_at.desc&limit=500`) || [];
          return res.status(200).json({ items: rows.map((r) => ({ k: r.kind, id: r.tmdb_id, s: r.status, t: r.title || "", p: r.poster || "", y: r.year || "", v: Number(r.rating) || 0, at: r.added_at })) });
        } catch (e) { console.error("watchlist read", e && e.message); return res.status(424).json({ error: "Lists are not available yet." }); }
      }
      if (req.method === "POST") {
        const k = body.k === "tv" ? "tv" : body.k === "movie" ? "movie" : "", id = String(body.id || ""), st = String(body.s || "");
        if (!k || !/^\d{1,9}$/.test(id) || !["wish", "watched", ""].includes(st)) return res.status(400).json({ error: "Bad request." });
        try {
          if (!st) { await db.rest("DELETE", `watchlist?email=eq.${db.q(email)}&kind=eq.${k}&tmdb_id=eq.${id}`); return res.status(200).json({ ok: true, s: "" }); }
          const poster = /^\/[A-Za-z0-9_-]{5,60}\.(jpg|png|webp)$/.test(String(body.p || "")) ? String(body.p) : "";
          const v = Math.max(0, Math.min(10, Number(body.v) || 0));
          const row = { email, kind: k, tmdb_id: Number(id), status: st, title: String(body.t || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 140), poster, year: /^\d{4}$/.test(String(body.y || "")) ? String(body.y) : "", rating: Math.round(v * 10) / 10, added_at: new Date().toISOString() };
          await db.rest("POST", "watchlist?on_conflict=email,kind,tmdb_id", [row], "resolution=merge-duplicates,return=minimal");
          return res.status(200).json({ ok: true, s: st });
        } catch (e) { console.error("watchlist write", e && e.message); return res.status(424).json({ error: "Lists are not available yet. Please try again later." }); }
      }
    }
    if (a === "wallet" || a === "topup" || a === "autorenew") {
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      const wallet = require("./_wallet");
      try {
        if (a === "wallet" && req.method === "GET") {
          // A top-up paid on EPS is added right away: ask EPS about this customer's own unpaid top-ups of the last 3 hours (the result page and the every-minute check do the same, this just removes the wait).
          try {
            const since = new Date(Date.now() - 3 * 3600000).toISOString();
            const pend = ((await db.rest("GET", `orders?email=eq.${db.q(o.e)}&paid=eq.false&created_at=gte.${db.q(since)}&select=mtid,lines&order=created_at.desc&limit=3`)) || []).filter((r) => Array.isArray(r.lines) && r.lines.some((l) => l && l.name === "Balance top-up"));
            if (pend.length) {
              const eps = require("./_eps"), c = eps.config(), token = await eps.getToken(c), subs = require("./_subs");
              await Promise.all(pend.map(async (r) => {
                try {
                  const x = await eps.epsFetch(`${c.base}/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(r.mtid)}`, { method: "GET", headers: { Authorization: "Bearer " + token, "x-hash": eps.xhash(c.hashKey, r.mtid) } });
                  if (String((x.json || {}).Status).toLowerCase() === "success") await subs.activateOrder(r.mtid, { method: (x.json || {}).FinancialEntity, txn: (x.json || {}).EpsTransactionId });   // safe to repeat: the ledger adds an order's top-up once
                } catch (e) { /* the next check tries again */ }
              }));
            }
          } catch (e) { /* EPS not reachable: the balance is shown as it is */ }
          const [bal, led, reqs] = await Promise.all([wallet.balance(o.e), wallet.ledger(o.e, 30), db.rest("GET", `wallet_requests?email=eq.${db.q(o.e)}&select=id,amount,method,status,created_at&order=id.desc&limit=10`).catch(() => [])]);
          // Plans paid up front by StreamX (Admin → Balance → Prepaid plan): what is covered and when it ends.
          let prepaid = [];
          try {
            const os = (await db.rest("GET", `orders?email=eq.${db.q(o.e)}&paid_with=eq.prepaid&select=mtid,lines&order=created_at.desc&limit=10`)) || [];
            for (const od of os) {
              const l = (Array.isArray(od.lines) && od.lines[0]) || {}, sb = (await db.rest("GET", `subscriptions?order_ref=eq.${db.q(od.mtid)}&select=start_date,end_date,months&order=id.asc&limit=1`).catch(() => []))[0];
              if (sb) prepaid.push({ service: l.name, plan: l.plan, months: sb.months, total: l.price, per: l.pm || Math.round(l.price / sb.months), start: sb.start_date, end: sb.end_date });
            }
          } catch (e) { prepaid = []; }
          // Auto-renew: the customer's running plans that can renew from balance (null when the auto_renew column is not added yet).
          let renewals = null;
          try {
            const rn = require("./_renew"), today = dhakaToday(); await require("./_overrides").load();
            const rq = `subscriptions?email=eq.${db.q(o.e)}&end_date=gte.${today}&select=id,service,plan,months,end_date,order_ref,auto_renew`;
            let rows; try { rows = (await db.rest("GET", rq + ",price,reseller_email&order=end_date.asc")) || []; } catch (e0) { rows = (await db.rest("GET", rq + "&order=end_date.asc")) || []; }   // reseller columns not added yet
            const ppo = new Set(((await db.rest("GET", `orders?email=eq.${db.q(o.e)}&paid_with=eq.prepaid&select=mtid`).catch(() => [])) || []).map((x) => x.mtid));
            renewals = [];
            for (const s of rows) {
              if (rn.isSecond(s) || rows.some((x) => x !== s && x.service === s.service && x.end_date > s.end_date)) continue; // only the latest period of each plan
              const pr = rn.priceOf(s); if (!pr) continue;
              renewals.push({ id: s.id, service: s.service, plan: s.plan, end: s.end_date, price: pr.line.price, on: !!s.auto_renew, locked: ppo.has(s.order_ref) });
            }
          } catch (e) { renewals = null; }
          return res.status(200).json({ enabled: true, balance: bal, ledger: led, requests: reqs || [], prepaid, renewals });
        }
        if (a === "autorenew" && req.method === "POST") {
          const rn = require("./_renew"), id = parseInt(body.id, 10), on = !!body.on;
          const sq = `subscriptions?id=eq.${id}&email=eq.${db.q(o.e)}&select=id,service,plan,months,end_date,order_ref`;
          let s; try { s = ((await db.rest("GET", sq + ",price,reseller_email")) || [])[0]; } catch (e0) { s = ((await db.rest("GET", sq)) || [])[0]; }   // reseller columns not added yet
          if (!s) return res.status(404).json({ error: "Subscription not found." });
          if (on) {
            await require("./_overrides").load();
            const pr = rn.priceOf(s); if (!pr) return res.status(400).json({ error: "This plan cannot renew automatically." });
            const pp = (await db.rest("GET", `orders?mtid=eq.${db.q(s.order_ref || "-")}&paid_with=eq.prepaid&select=mtid`).catch(() => [])) || [];
            if (pp.length) return res.status(409).json({ error: "This plan is prepaid, so it is already paid until it ends." });
            const bal = await wallet.balance(o.e);
            if (bal < pr.line.price) return res.status(402).json({ error: "Your balance is ৳" + bal + ". Auto-renew needs at least ৳" + pr.line.price + " (the renewal price). Add balance first.", need: pr.line.price, balance: bal });
          }
          await db.rest("PATCH", `subscriptions?id=eq.${id}`, { auto_renew: on });
          return res.status(200).json({ ok: true, on });
        }
        if (a === "topup" && req.method === "POST") {
          const amount = Math.floor(Number(body.amount)), method = String(body.method || "").toLowerCase(), trx = String(body.trx || "").trim().toUpperCase();
          if (!(amount >= 50 && amount <= 50000)) return res.status(400).json({ error: "Enter an amount between ৳50 and ৳50,000." });
          if (!["bkash", "nagad", "rocket", "upay", "tap"].includes(method)) return res.status(400).json({ error: "Choose how you paid." });
          if (!/^[A-Z0-9]{6,20}$/.test(trx)) return res.status(400).json({ error: "Enter the Transaction ID from your payment message (letters and numbers only)." });
          const from = cleanPhone(body.from);
          if (!from) return res.status(400).json({ error: "Enter the mobile number you paid from." });
          const open = await db.rest("GET", `wallet_requests?email=eq.${db.q(o.e)}&status=eq.pending&select=id`);
          if ((open || []).length >= 3) return res.status(429).json({ error: "You already have 3 requests waiting. We will approve them soon." });
          try { await db.rest("POST", "wallet_requests", [{ email: o.e, amount, method, trx_id: trx, from_number: from }], "return=minimal"); }
          catch (e) { if (/duplicate|unique|23505/i.test(e.message || "")) return res.status(409).json({ error: "That Transaction ID was already sent. If it is yours, message us on WhatsApp." }); throw e; }
          return res.status(200).json({ ok: true });
        }
      } catch (e) {
        console.error("wallet error", e && e.message);
        return res.status(503).json({ error: "Balance is not available yet.", enabled: false });
      }
    }

    if (a === "me" && req.method === "GET") {
      const o = verify(bearer(req), "sess");
      if (!o) return res.status(401).json({ error: "Please sign in again." });
      const pRows = (async () => {
      let rows;
      const DUEC = ",price,unpaid,pay_due,due_amount";   // pay-later columns; skipped when they do not exist yet
      outer: for (const cols of access.TIERS) { // newer columns may not exist yet
        for (const dc of [DUEC, ""]) {
          try { rows = await db.rest("GET", `subscriptions?email=eq.${db.q(o.e)}&select=${access.BASE}${cols}${dc}&order=end_date.desc`); break outer; } catch (e) { if (!cols && !dc) throw e; }
        }
      }
      return rows;
      })();
      const pOrders = (async () => {
      let orders = [];
      try {
        const oq = (cols) => db.rest("GET", `orders?email=eq.${db.q(o.e)}&paid=eq.true&select=${cols}&order=created_at.desc&limit=50`);
        let raw; try { raw = await oq("mtid,lines,paid_at,created_at,delivery,delivered_at,pay_method,eps_txn,paid_with"); } catch (e0) { raw = await oq("mtid,lines,paid_at,created_at,delivery,delivered_at"); }   // the receipt columns may not exist yet
        orders = (raw || []).map((od) => Object.assign({}, od, { lines: require("./_profreq").strip(od.lines) }));
        // When each order's plan starts and ends (shown on the receipt).
        try {
          if (orders.length) {
            const sb = (await db.rest("GET", `subscriptions?order_ref=in.(${orders.map((x) => db.q(x.mtid)).join(",")})&select=order_ref,start_date,end_date`)) || [], by = {};
            sb.forEach((x) => { const b = by[x.order_ref] || (by[x.order_ref] = { from: x.start_date, to: x.end_date, ends: {} }); if (x.start_date && String(x.start_date) < String(b.from)) b.from = x.start_date; if (x.end_date && String(x.end_date) > String(b.to)) b.to = x.end_date; if (x.end_date) b.ends[x.end_date] = 1; });
            orders.forEach((x) => { const b = by[x.mtid]; if (b && b.to && Object.keys(b.ends).length === 1) { x.valid_from = String(b.from).slice(0, 10); x.valid_to = String(b.to).slice(0, 10); } });   // one date only: orders whose plans end on different days show none
          }
        } catch (e1) { /* receipt without validity dates */ }
      } catch (e) { console.error("orders history", e && e.message); }
      return orders;
      })();
      const pOffline = (async () => {
      let offline = [];
      try {
        let adm;
        try { adm = await db.rest("GET", `subscriptions?email=eq.${db.q(o.e)}&source=eq.admin&select=id,service,plan,start_date,end_date,order_ref,created_at,price,pay_method,txn_id,channel&order=created_at.desc&limit=100`); }
        catch (e) { adm = await db.rest("GET", `subscriptions?email=eq.${db.q(o.e)}&source=eq.admin&select=id,service,plan,start_date,end_date,order_ref,created_at&order=created_at.desc&limit=100`); } // payment columns not added yet
        const g = new Map();
        (adm || []).forEach((r) => { const k = r.order_ref || "ADM" + r.id; if (!g.has(k)) g.set(k, { id: k, date: r.created_at, kind: "offline", delivery: "delivered", delivered_at: r.created_at, pay_method: r.pay_method || "", txn_id: r.txn_id || "", channel: r.channel || "", start: r.start_date, end: r.end_date, lines: [] }); const x = g.get(k); x.lines.push({ name: r.service, plan: r.plan, q: 1, price: /^binance/i.test(r.pay_method || "") ? Math.round((Number(r.price) || 0) * USDT_BDT) : Number(r.price) || 0, usdt: /^binance/i.test(r.pay_method || "") ? Number(r.price) || 0 : 0 }); /* Binance amounts are stored in USDT; customers see taka at the fixed rate */ if (r.pay_method && !x.pay_method) x.pay_method = r.pay_method; if (r.txn_id && !x.txn_id) x.txn_id = r.txn_id; if (r.channel && !x.channel) x.channel = r.channel; });
        offline = [...g.values()];
      } catch (e) { console.error("offline purchases", e && e.message); }
      return offline;
      })();
      const pNotices = (async () => {
      let notices = [];
      try {
        notices = ((await db.rest("GET", "notices?select=id,title,message,kind,created_at,expires_at&order=created_at.desc&limit=20")) || [])
          .filter((n) => !n.expires_at || new Date(n.expires_at) > new Date()).map((n) => ({ id: n.id, title: n.title, message: n.message, kind: n.kind, at: n.created_at }));
      } catch (e) { /* notices table not created yet */ }
      return notices;
      })();
      const pCustom = (async () => {
      let custom = null, editable = true; // the customer's own name and photo (profiles table; may not exist yet)
      try { custom = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=name,picture,phone,wa_name,gender,birth_date,admin_changed_at,admin_change&limit=1`)) || [])[0] || null; }
      catch (e000) { try { custom = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=name,picture,phone,wa_name,admin_changed_at,admin_change&limit=1`)) || [])[0] || null; }
      catch (e00) { try { custom = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=name,picture,phone,admin_changed_at,admin_change&limit=1`)) || [])[0] || null; }
      catch (e0) { try { custom = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=name,picture,phone&limit=1`)) || [])[0] || null; }
      catch (e) { try { custom = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=name,picture&limit=1`)) || [])[0] || null; } catch (e2) { editable = false; } } } } }
      return { custom, editable };
      })();
      const pChat = (async () => {
      let chat = { fb: "", ig: "", pref: "" };
      try { const cr = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=fb_name,ig_name,chat_pref&limit=1`)) || [])[0]; if (cr) chat = { fb: cr.fb_name || "", ig: cr.ig_name || "", pref: cr.chat_pref || "" }; } catch (e) { /* chat columns not added yet */ }
      return chat;
      })();
      const pHid = (async () => { try { const r0 = ((await db.rest("GET", `profiles?email=eq.${db.q(normEmail(o.e))}&select=hidden_plans&limit=1`)) || [])[0]; const l = JSON.parse((r0 && r0.hidden_plans) || "[]"); return { ok: true, list: Array.isArray(l) ? l : [] }; } catch (e) { return { ok: false, list: [] }; } })();   // the column may not exist yet: the page then keeps the choice on the device
      const pFam = require("./_family").overview(normEmail(o.e)).catch(() => null);
      const pRepl = require("./_replace").forCustomer(o.e).catch(() => []);
      const pLevel = require("./_level").of(o.e).catch(() => null);   // Starter / Pro / Elite and the on-time cashback rate
      const pAlerts = require("./_alerts").forEmail(o.e).catch(() => []);
      const pBell = pRows.then((r0) => require("./_reminders").bellFor(o.e, r0 || [], dhakaToday())).catch(() => []); // reminder tables may not exist yet
      const pOv = (async () => {
      const ov = {};
      try { const OV = await require("./_overrides").load(); Object.keys(OV).forEach((k) => { const x = OV[k]; if (x && (x.off || x.p > 0)) ov[k] = { p: x.p > 0 ? x.p : 0, off: !!x.off }; }); } catch (e) { /* catalog defaults apply */ }
      let isRsl = false;   // a reseller sees the reseller prices (and the price each plan was sold at) everywhere the page shows a price
      try { const ro = await require("./_resellers").ovFor(o.e); if (ro) { isRsl = true; Object.assign(ov, ro); } } catch (e) { /* reseller tables not created yet */ }
      return { ov, isRsl };
      })();
      // Plans StreamX moved the customer to (shown on the card and in the bell for a while). Empty if the columns are not added yet.
      const pPlan = db.rest("GET", `subscriptions?email=eq.${db.q(o.e)}&plan_changed_at=not.is.null&select=id,service,plan,plan_was,plan_changed_at,plan_change_paid&order=plan_changed_at.desc&limit=30`).then((x) => x || []).catch(() => []);
      // All the lookups above run at the same time; the page only waits for the slowest one.
      const [rows, orders, offline, notices, cu, chat, ovr, replacements, bell, level, planCh, hid, family, alerts] = await Promise.all([pRows, pOrders, pOffline, pNotices, pCustom, pChat, pOv, pRepl, pBell, pLevel, pPlan, pHid, pFam, pAlerts]);
      const planBy = {}; planCh.forEach((x) => { planBy[x.id] = x; });
      const { custom, editable } = cu, { ov, isRsl } = ovr;
      const c = (rows || []).find((r) => r.phone) || (rows || [])[0] || {};
      // StreamX support changed the customer's details: show it in the bell for 30 days
      if (custom && custom.admin_changed_at && Date.now() - Date.parse(custom.admin_changed_at) < 30 * 86400000)
        notices.unshift({ id: "pf" + Date.parse(custom.admin_changed_at), title: "StreamX updated your profile", message: String(custom.admin_change || "").split("\n").filter(Boolean).join(" · "), kind: "important", at: custom.admin_changed_at });
      bell.forEach((n) => notices.unshift(n));
      (alerts || []).forEach((n) => notices.unshift(n));
      const basePlan = (t) => String(t || "").replace(/\s\u00b7\s(Netflix|Prime Video)$/, "");   // a combo moves as two lines: they show once
      const seenPc = {}, planChanges = [];
      planCh.forEach((x) => {
        const k = x.service + "|" + basePlan(x.plan_was) + "|" + basePlan(x.plan) + "|" + String(x.plan_changed_at).slice(0, 16); if (seenPc[k]) return; seenPc[k] = 1;
        const combo = x.service === "Entertainment Combo";
        planChanges.push({ id: x.id, at: x.plan_changed_at, service: x.service, from: combo ? basePlan(x.plan_was) : x.plan_was, to: combo ? basePlan(x.plan) : x.plan, paid: Number(x.plan_change_paid) > 0 ? Number(x.plan_change_paid) : 0 });
      });
      planChanges.filter((x) => Date.now() - Date.parse(x.at) < 30 * 86400000).forEach((x) => notices.unshift({ id: "pc" + x.id + "-" + Date.parse(x.at), title: "Your plan was changed", message: x.service + ": " + x.from + " \u2192 " + x.to + (x.paid ? " (\u09f3" + x.paid + " paid for the change)" : "") + ".", kind: "important", at: x.at }));
      return res.status(200).json({
        reseller: isRsl, level, ov, notices, replacements, hidden: hid.list, hidden_ok: hid.ok, family, email: o.e, today: dhakaToday(), geo: String(req.headers["x-vercel-ip-country"] || "").toLowerCase().slice(0, 2), contact: { name: c.name || "", phone: c.phone || "" },
        chat, profile: { name: (custom && custom.name) || o.n || c.name || "", phone: (custom && custom.phone) || c.phone || "", wa_name: (custom && custom.wa_name) || "", gender: (custom && custom.gender) || "", birth_date: (custom && custom.birth_date) || "", picture: custom && custom.picture !== null && custom.picture !== undefined ? custom.picture : (o.pic || ""), provider: o.pv || "", editable, custom: !!(custom && custom.picture) },
        subscriptions: collapseRenewed(rows || []).map((r) => ({ id: r.id, service: r.service, plan: r.plan, plan_change: planBy[r.id] ? { was: planBy[r.id].plan_was, at: planBy[r.id].plan_changed_at, paid: Number(planBy[r.id].plan_change_paid) > 0 ? Number(planBy[r.id].plan_change_paid) : 0 } : null, months: r.months, start_date: r.start_date, end_date: r.end_date, order_ref: r.order_ref || null, due: r.unpaid ? { amount: Number(r.due_amount) > 0 ? Number(r.due_amount) : (Number(r.price) || 0), by: r.pay_due || null } : null, login: access.fromRow(r) })),
        plan_changes: planChanges.map((x) => ({ at: x.at, service: x.service, from: x.from, to: x.to, paid: x.paid })),
        orders: orders.map((r) => ({ id: r.mtid, date: r.paid_at || r.created_at, kind: "online", delivery: r.delivery || "pending", delivered_at: r.delivered_at || null, pay_method: r.paid_with === "balance" || r.paid_with === "autorenew" || r.paid_with === "prepaid" ? "StreamX balance" : (r.pay_method || ""), txn_id: r.eps_txn || "", valid_from: r.valid_from || "", valid_to: r.valid_to || "", lines: Array.isArray(r.lines) ? r.lines : [] })).concat(offline).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
      });
    }
    return res.status(404).json({ error: "Not found" });
  } catch (e) {
    console.error("account error", a, e && e.message);
    return res.status(424).json({ error: "Something went wrong. Please try again." });
  }
};
