/* Feeds the Netflix code forwarder (Google Apps Script on the shared inbox).
   The script fetches the live list of active Netflix customers, so adding someone here adds their rule, and deleting them or letting the plan end removes it. */
const crypto = require("crypto");
const db = require("./_db");
const { devicesOf } = require("./_access");

const key = () => crypto.createHmac("sha256", String(process.env.ADMIN_KEY || "")).update("streamx-forwarder-v1").digest("hex").slice(0, 40);
const keyOk = (k) => { const a = Buffer.from(String(k || "")), b = Buffer.from(key()); return !!process.env.ADMIN_KEY && a.length === b.length && crypto.timingSafeEqual(a, b); };
const today = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
const COLS = "id,email,name,service,plan,end_date,acct_email,acct_profile";

/* Same plans as the Track Accounts sheet: Signature, Private and Shared profiles, and Entertainment Combo packs 1, 2 and 4. Single Slot and Prime-only combos are not forwarded. */
function forwarded(r) {
  const svc = String(r.service || "").trim().toLowerCase(), plan = String(r.plan || "").trim().toLowerCase();
  if (/single/.test(plan)) return false;
  if (svc === "netflix") return /signature|private|share/.test(plan);
  if (svc === "entertainment combo") return !/prime/.test(plan) && /pack\s*[124]\b/.test(plan);
  return false;
}

async function rules() {
  const t = today(), svc = "service=in.(Netflix,%22Entertainment%20Combo%22)";
  let rows;
  try { rows = await db.rest("GET", `subscriptions?select=${COLS},acct_devices&${svc}&end_date=gte.${t}&order=id.asc&limit=1000`); }
  catch (e) { rows = await db.rest("GET", `subscriptions?select=${COLS}&${svc}&end_date=gte.${t}&order=id.asc&limit=1000`); } // older database without the devices column
  rows = (rows || []).filter(forwarded); // profile plans and combo packs 1, 2, 4 only; Single Slot is left out
  const emails = [...new Set(rows.map((r) => String(r.email || "").toLowerCase()).filter(Boolean))];
  let names = {};
  if (emails.length) {
    try { (await db.rest("GET", `profiles?select=email,name&email=in.(${emails.map((e) => db.q(e)).join(",")})&limit=1000`) || []).forEach((p) => { if (p.name) names[String(p.email).toLowerCase()] = p.name; }); } catch (e) { /* names are optional */ }
  }
  return rows.map((r) => ({
    id: r.id,
    userName: String(r.name || names[String(r.email || "").toLowerCase()] || "").trim(),
    recipient: String(r.email || "").trim().toLowerCase(),
    account: String(r.acct_email || "").trim().toLowerCase(),
    profile: String(r.acct_profile || "").trim(),
    devices: devicesOf(r.acct_devices).items.map((d) => d.name).filter(Boolean),
    expires: r.end_date,
  })).filter((r) => r.recipient);
}
module.exports = { key, keyOk, rules };
