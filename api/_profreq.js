/* Private-profile orders: the customer picks the profile name and a 4-digit PIN while ordering, so nobody has to ask on WhatsApp.
   The name is saved with the order line; the PIN is encrypted (same key as account passwords). When the order is paid, both are copied onto the subscription's
   profile fields, so the delivery screen already has them. The PIN never goes into emails, the sheet, the activity log or any customer-facing order list. */
const cred = require("./_cred");

/* Which plans get their own profile: any "Private Profile" / "Signature" plan, services whose only plan is a PIN-protected profile (Crunchyroll, SonyLIV, Amazon Prime Video, Chorki)
   and every Entertainment Combo pack (each has a private Prime Video profile; packs 2 and 4 also a private Netflix profile).
   Single Slot plans are a whole account, so they are left out. (The cart script has the same rule.) */
const PRIVATE_ONLY = ["Crunchyroll", "SonyLIV", "Amazon Prime Video", "Chorki"];
function needs(name, plan) {
  const p = String(plan || "");
  if (/single/i.test(p)) return false;
  if (name === "Entertainment Combo") return true;
  return PRIVATE_ONLY.includes(name) || /private|signature/i.test(p);
}
const clean = (v) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();

/* Request body {profile:{name, pin}} -> {n, pin}, or null when none was sent. A bad value throws a message fit to show the customer. */
function parse(p) {
  if (!p || typeof p !== "object") return null;
  const n = clean(p.name).slice(0, 40), pin = String(p.pin == null ? "" : p.pin).trim();
  if (!n && !pin) return null;
  if (n.length < 2 || n.length > 20) throw new Error("Profile name must be 2 to 20 characters.");
  if (!/^\d{4}$/.test(pin)) throw new Error("Profile PIN must be exactly 4 digits.");
  return { n, pin };
}

/* Adds {prof:{n, p}} (p = encrypted PIN) to the lines that need a profile. Returns new line objects; the input is not changed. */
function attach(lines, prof) {
  if (!prof) return lines;
  return lines.map((l) => (needs(l.name, l.plan) && cred.ready() ? Object.assign({}, l, { prof: { n: prof.n, p: cred.enc(prof.pin) } }) : l));
}
/* Customer-facing copy of order lines: no profile data at all. */
const strip = (lines) => (Array.isArray(lines) ? lines.map((l) => { if (l && l.prof) { const c = Object.assign({}, l); delete c.prof; return c; } return l; }) : lines);
/* Admin copy: the profile name and the PIN in plain text (the owner already sees PINs in the login editor). */
const reveal = (lines) => (Array.isArray(lines) ? lines.map((l) => (l && l.prof ? Object.assign({}, l, { prof: { n: l.prof.n, pin: cred.dec(l.prof.p) } }) : l)) : lines);

module.exports = { needs, parse, attach, strip, reveal };
