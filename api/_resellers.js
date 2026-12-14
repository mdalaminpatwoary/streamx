/* Resellers. A reseller is a normal account (profiles.reseller = true) that you add by hand in the admin.
   - Reseller price list: one price per service plan (table reseller_prices). email '' = the list for all resellers; a row with a reseller's email overrides it for that reseller.
   - A subscription sold to a reseller keeps the price it was sold at (subscriptions.price) and the reseller's email (subscriptions.reseller_email). Renewals charge that stored price.
   Needs the SQL block "Resellers" in supabase/schema.sql. Plan key = the plan text stored on the subscription (e.g. "Private · 1 Month"). */
const db = require("./_db");
const eps = require("./_eps");

const norm = (e) => String(e || "").trim().toLowerCase();
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
const missing = (e) => /42P01|42703|does not exist|schema cache|PGRST205|PGRST204/.test(String((e && e.message) || e));
const SQL_MSG = "Run the latest SQL in Supabase first (Resellers block).";

/* The plan text exactly as a subscription stores it, with a combo's " · Netflix" / " · Prime Video" part removed. */
const planKey = (plan) => String(plan || "").replace(/ · (Netflix|Prime Video)$/i, "").trim();

/* Every plan on the site that can be resold: [{service, plan, price (catalog), months}]. Gift cards are left out. */
function catalog() {
  const out = [];
  eps.products().forEach((p) => {
    if (p.gift) return;
    p.variants.forEach((vr) => (vr.plans || []).forEach((pl) => {
      if (!(pl.p > 0)) return;
      out.push({ service: p.name, plan: (p.variants.length > 1 ? vr.n + " · " : "") + pl.v, vr: vr.n, v: pl.v, catalog: pl.p, months: pl.m || null });
    }));
  });
  return out;
}

async function isReseller(email) {
  try { const r = await db.rest("GET", `profiles?email=eq.${db.q(norm(email))}&reseller=eq.true&select=email&limit=1`); return !!(r && r[0]); }
  catch (e) { return false; }
}

async function list() {
  let rows;
  try { rows = (await db.rest("GET", "profiles?reseller=eq.true&select=email,name,phone,wa_name&order=name.asc&limit=500")) || []; }
  catch (e) {
    try { rows = (await db.rest("GET", "profiles?reseller=eq.true&select=email,name,phone&order=name.asc&limit=500")) || []; }   // wa_name column not added yet
    catch (e2) { if (missing(e2)) return { rows: [], needSql: true }; throw e2; }
  }
  let subs = [];
  try { subs = (await db.rest("GET", "subscriptions?reseller_email=not.is.null&select=reseller_email,end_date&limit=5000")) || []; } catch (e) { /* column not added yet */ }
  const today = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10), n = {}, act = {};
  subs.forEach((s) => { const k = norm(s.reseller_email); n[k] = (n[k] || 0) + 1; if (s.end_date >= today) act[k] = (act[k] || 0) + 1; });
  return { rows: rows.map((r) => ({ email: norm(r.email), name: r.name || "", phone: r.phone || "", wa_name: r.wa_name || "", total: n[norm(r.email)] || 0, active: act[norm(r.email)] || 0 })) };
}

async function add(body) {
  const email = norm(body.email);
  if (!isEmail(email)) throw new Error("Enter a valid email.");
  const row = { email, reseller: true, updated_at: new Date().toISOString() };
  const name = clean(body.name, 60), phone = clean(body.phone, 20);
  if (name) row.name = name; if (phone) row.phone = phone;
  const wa = clean(body.wa_name, 60).replace(/\s+/g, " ");
  try {
    try { await db.rest("POST", "profiles?on_conflict=email", [wa ? Object.assign({}, row, { wa_name: wa }) : row], "resolution=merge-duplicates,return=minimal"); }
    catch (e0) { if (!wa) throw e0; await db.rest("POST", "profiles?on_conflict=email", [row], "resolution=merge-duplicates,return=minimal"); }   // wa_name column not added yet: the reseller is still added
  }
  catch (e) { throw new Error(missing(e) ? SQL_MSG : String(e.message || "Could not save.").slice(0, 160)); }
  return { ok: true, email };
}

async function remove(email) {
  try { await db.rest("PATCH", `profiles?email=eq.${db.q(norm(email))}`, { reseller: false }); }
  catch (e) { throw new Error(missing(e) ? SQL_MSG : String(e.message || "Could not save.").slice(0, 160)); }
  return { ok: true };
}

/* Price rows for one scope: email '' = all resellers, or one reseller's own overrides. */
async function priceRows(email) {
  try { return (await db.rest("GET", `reseller_prices?email=eq.${db.q(norm(email))}&select=service,plan,price&limit=2000`)) || []; }
  catch (e) { if (missing(e)) return []; throw e; }
}

/* The editor: every plan with its catalog price, the price for this scope (blank = not set) and, for a reseller, the all-resellers price it falls back to. */
async function editor(email) {
  const scope = norm(email), mine = await priceRows(scope), base = scope ? await priceRows("") : [];
  const m = {}, b = {};
  mine.forEach((r) => { m[r.service + "|" + r.plan] = Number(r.price); });
  base.forEach((r) => { b[r.service + "|" + r.plan] = Number(r.price); });
  return { email: scope, rows: catalog().map((c) => { const k = c.service + "|" + c.plan; return Object.assign({}, c, { price: k in m ? m[k] : null, fallback: k in b ? b[k] : null }); }) };
}

async function savePrices(email, rows) {
  const scope = norm(email);
  if (scope && !isEmail(scope)) throw new Error("Pick a reseller.");
  const valid = {}; catalog().forEach((c) => { valid[c.service + "|" + c.plan] = 1; });
  const set = [], clear = [];
  (Array.isArray(rows) ? rows : []).slice(0, 2000).forEach((r) => {
    const service = clean(r && r.service, 80), plan = clean(r && r.plan, 80);
    if (!valid[service + "|" + plan]) return;
    const raw = r.price === null || r.price === "" || r.price === undefined ? null : Number(String(r.price).replace(/[^0-9.]/g, ""));
    if (raw && raw > 0 && raw < 10000000) set.push({ email: scope, service, plan, price: Math.round(raw * 100) / 100, updated_at: new Date().toISOString() });
    else clear.push({ service, plan });
  });
  try {
    if (set.length) await db.rest("POST", "reseller_prices?on_conflict=email,service,plan", set, "resolution=merge-duplicates,return=minimal");
    for (const c of clear) await db.rest("DELETE", `reseller_prices?email=eq.${db.q(scope)}&service=eq.${db.q(c.service)}&plan=eq.${db.q(c.plan)}`);
  } catch (e) { throw new Error(missing(e) ? SQL_MSG : String(e.message || "Could not save.").slice(0, 160)); }
  return { ok: true, saved: set.length, cleared: clear.length };
}

/* Price for one plan for this reseller: their own row, else the all-resellers row, else null. */
async function priceFor(email, service, plan) {
  const k = planKey(plan);
  for (const scope of [norm(email), ""]) {
    try {
      const r = await db.rest("GET", `reseller_prices?email=eq.${db.q(scope)}&service=eq.${db.q(service)}&plan=eq.${db.q(k)}&select=price&limit=1`);
      if (r && r[0] && Number(r[0].price) > 0) return Number(r[0].price);
    } catch (e) { return null; }
  }
  return null;
}

/* All prices a reseller sees, merged (own row over the shared list): { "Service|Plan": price }. Used by the Add user form. */
async function priceMap(email) {
  const base = await priceRows(""), own = norm(email) ? await priceRows(email) : [], m = {};
  base.concat(own).forEach((r) => { m[r.service + "|" + r.plan] = Number(r.price); });
  return m;
}

/* The prices a reseller pays, as the catalogue override map the account page already understands ("Service|Variant|Plan" -> {p}):
   the reseller list, then the price each plan was last sold at. null when the account is not a reseller. */
async function ovFor(email) {
  if (!(await isReseller(email))) return null;
  const idx = {}; catalog().forEach((c) => { idx[c.service + "|" + c.plan] = c; });
  const prices = await priceMap(email);
  let stored = [];
  try { stored = (await db.rest("GET", `subscriptions?email=eq.${db.q(norm(email))}&reseller_email=not.is.null&price=gt.0&select=service,plan,price&order=end_date.asc&limit=500`)) || []; } catch (e) { /* column not added yet */ }
  stored.forEach((x) => { prices[x.service + "|" + planKey(x.plan)] = Number(x.price); });   // oldest first, so the latest period wins
  const ov = {};
  Object.keys(prices).forEach((k) => { const c = idx[k]; if (c && prices[k] > 0) ov[c.service + "|" + c.vr + "|" + c.v] = { p: prices[k], off: false }; });
  return ov;
}

/* Checkout for a reseller: each line costs what that plan was last sold to them at, else the reseller list, else the normal price. */
async function applyPrices(email, lines) {
  if (!(await isReseller(email))) return lines;
  const out = [];
  for (const l of lines) {
    let price = null;
    try {
      const r = (await db.rest("GET", `subscriptions?email=eq.${db.q(norm(email))}&service=eq.${db.q(l.name)}&reseller_email=not.is.null&price=gt.0&select=plan,price&order=end_date.desc&limit=10`)) || [];
      const hit = r.find((x) => planKey(x.plan) === planKey(l.plan)); if (hit) price = Number(hit.price);
    } catch (e) { /* column not added yet */ }
    if (!(price > 0)) price = await priceFor(email, l.name, l.plan);
    out.push(price > 0 ? Object.assign({}, l, { price }) : l);
  }
  return out;
}

module.exports = { ovFor, applyPrices, isReseller, list, add, remove, editor, savePrices, priceFor, priceMap, planKey, catalog, norm };
